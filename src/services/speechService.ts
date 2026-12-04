import { db, getAppSettings } from '@/db/database';

export const EDGE_TTS_VOICES = [
  { id: 'auto', label: '自动匹配（随口音）' },
  { id: 'en-US-AriaNeural', label: '美式自然女声 · Aria' },
  { id: 'en-US-AndrewNeural', label: '美式新闻男声 · Andrew' },
  { id: 'en-US-JennyNeural', label: '美式清晰女声 · Jenny' },
  { id: 'en-GB-SoniaNeural', label: '英式自然女声 · Sonia' },
  { id: 'en-GB-RyanNeural', label: '英式播音男声 · Ryan' },
] as const;

let activeAudio: HTMLAudioElement | null = null;
let activeObjectUrl: string | null = null;
let activeFetchCtrl: AbortController | null = null;
let activePlaybackToken = 0;
let activeWaitResolver: (() => void) | null = null;

const MAX_CLIENT_TTS_CACHE = 64;
const ttsBlobCache = new Map<string, Blob>();

function touchClientCache(key: string, blob: Blob): void {
  if (ttsBlobCache.has(key)) ttsBlobCache.delete(key);
  ttsBlobCache.set(key, blob);
  if (ttsBlobCache.size > MAX_CLIENT_TTS_CACHE) {
    const oldest = ttsBlobCache.keys().next().value;
    if (oldest) ttsBlobCache.delete(oldest);
  }
}

function cleanupAudioState(): void {
  if (activeFetchCtrl) {
    activeFetchCtrl.abort();
    activeFetchCtrl = null;
  }
  if (activeAudio) {
    activeAudio.onended = null;
    activeAudio.onerror = null;
    activeAudio.pause();
    activeAudio.src = '';
    activeAudio = null;
  }
  if (activeObjectUrl) {
    URL.revokeObjectURL(activeObjectUrl);
    activeObjectUrl = null;
  }
  if (activeWaitResolver) {
    const resolve = activeWaitResolver;
    activeWaitResolver = null;
    resolve();
  }
}

async function getSpeechSynthesisVoices(): Promise<SpeechSynthesisVoice[]> {
  if (!('speechSynthesis' in window)) return [];
  const immediate = window.speechSynthesis.getVoices();
  if (immediate.length > 0) return immediate;

  return new Promise((resolve) => {
    let settled = false;
    const finish = () => {
      if (settled) return;
      settled = true;
      window.speechSynthesis.removeEventListener('voiceschanged', finish);
      resolve(window.speechSynthesis.getVoices());
    };
    window.speechSynthesis.addEventListener('voiceschanged', finish);
    window.setTimeout(finish, 450);
  });
}

function scoreEnglishVoice(v: SpeechSynthesisVoice, accent: 'us' | 'uk'): number {
  const lang = (v.lang || '').toLowerCase();
  if (!lang.startsWith('en')) return -9999;

  const name = `${v.name} ${v.voiceURI}`.toLowerCase();
  let score = 0;

  if (accent === 'uk') {
    if (lang.startsWith('en-gb')) score += 30;
    else if (lang.startsWith('en-au') || lang.startsWith('en-ie')) score += 12;
  } else {
    if (lang.startsWith('en-us')) score += 30;
    else if (lang.startsWith('en-ca')) score += 12;
  }

  if (/(natural|online|neural|siri|enhanced|premium)/i.test(name)) score += 60;
  if (/google us english|google uk english/i.test(name)) score += 45;
  if (/(aria|andrew|jenny|sonia|ryan|samantha|daniel|ava|allison|karen|serena)/i.test(name)) {
    score += 30;
  }
  // Old robotic Windows desktop SAPI5 voices
  if (/(zira|david|mark|george|hazel)/i.test(name) && !/natural|online/i.test(name)) {
    score -= 25;
  }
  if (!v.localService) score += 10;

  return score;
}

async function pickBestEnglishVoice(accent: 'us' | 'uk'): Promise<SpeechSynthesisVoice | null> {
  const voices = await getSpeechSynthesisVoices();
  const enVoices = voices
    .filter((v) => (v.lang || '').toLowerCase().startsWith('en'))
    .sort((a, b) => scoreEnglishVoice(b, accent) - scoreEnglishVoice(a, accent));
  return enVoices[0] || null;
}

async function speakWithSystemTts(
  clean: string,
  accent: 'us' | 'uk',
  rate: number,
  token: number
): Promise<void> {
  if (!('speechSynthesis' in window)) return;
  const bestVoice = await pickBestEnglishVoice(accent);
  if (token !== activePlaybackToken) return;

  return new Promise((resolve) => {
    window.speechSynthesis.cancel();
    const utter = new SpeechSynthesisUtterance(clean);
    if (bestVoice) {
      utter.voice = bestVoice;
      utter.lang = bestVoice.lang;
    } else {
      utter.lang = accent === 'uk' ? 'en-GB' : 'en-US';
    }
    utter.rate = rate;

    let done = false;
    const finish = () => {
      if (done) return;
      done = true;
      if (activeWaitResolver === finish) activeWaitResolver = null;
      resolve();
    };
    activeWaitResolver = finish;
    utter.onend = finish;
    utter.onerror = finish;
    window.speechSynthesis.speak(utter);
  });
}

function resolveDialogueSpeaker(
  clean: string,
  accent: 'us' | 'uk',
  configuredVoice: string
): { text: string; voice: string } {
  const mMatch = /^(?:M|Man)\s*[:：]\s*(.+)$/i.exec(clean);
  const wMatch = /^(?:W|Woman)\s*[:：]\s*(.+)$/i.exec(clean);
  if (mMatch) {
    const v =
      configuredVoice === 'auto'
        ? accent === 'uk'
          ? 'en-GB-RyanNeural'
          : 'en-US-AndrewNeural'
        : configuredVoice;
    return { text: mMatch[1].trim(), voice: v };
  }
  if (wMatch) {
    const v =
      configuredVoice === 'auto'
        ? accent === 'uk'
          ? 'en-GB-SoniaNeural'
          : 'en-US-AriaNeural'
        : configuredVoice;
    return { text: wMatch[1].trim(), voice: v };
  }
  return { text: clean, voice: configuredVoice };
}

function makeTtsStorageKey(clean: string, accent: 'us' | 'uk', voice: string, rate: number): string {
  return `tts::${voice}::${accent}::${rate.toFixed(2)}::${clean.slice(0, 120)}::${clean.length}`;
}

async function fetchNeuralTtsBlob(
  clean: string,
  accent: 'us' | 'uk',
  voice: string,
  rate: number,
  signal: AbortSignal
): Promise<Blob> {
  const cacheKey = `${voice}::${accent}::${rate.toFixed(2)}::${clean}`;
  const hit = ttsBlobCache.get(cacheKey);
  if (hit) {
    touchClientCache(cacheKey, hit);
    return hit;
  }

  // Check IndexedDB offline TTS cache first so subway/airplane offline works seamlessly
  const dbKey = makeTtsStorageKey(clean, accent, voice, rate);
  const offlineRec = await db.cachedAudios.get(dbKey).catch(() => undefined);
  if (offlineRec?.base64DataUrl) {
    const offlineResp = await fetch(offlineRec.base64DataUrl);
    const offlineBlob = await offlineResp.blob();
    touchClientCache(cacheKey, offlineBlob);
    return offlineBlob;
  }

  const params = new URLSearchParams({
    text: clean,
    accent,
    voice,
    rate: String(rate),
  });
  const resp = await fetch(`./api/tts?${params.toString()}`, {
    signal,
  });
  if (!resp.ok) {
    throw new Error(`TTS HTTP ${resp.status}`);
  }
  const ctype = resp.headers.get('content-type') || '';
  if (!ctype.includes('audio')) {
    throw new Error('Non-audio TTS response');
  }
  const blob = await resp.blob();
  if (blob.size < 128) {
    throw new Error('Empty TTS blob');
  }
  touchClientCache(cacheKey, blob);
  return blob;
}

export async function cachePassageTtsOffline(
  sentences: string[],
  rate = 1.0,
  onProgress?: (done: number, total: number) => void
): Promise<number> {
  const settings = await getAppSettings();
  const accent = settings.pronunciationAccent || 'us';
  const configuredVoice = settings.ttsVoice || 'auto';
  let saved = 0;

  for (let i = 0; i < sentences.length; i++) {
    const raw = sentences[i].replace(/\[\d+\]|\(\d+\)/g, '').replace(/\s+/g, ' ').trim();
    if (!raw) {
      onProgress?.(i + 1, sentences.length);
      continue;
    }
    const { text, voice } = resolveDialogueSpeaker(raw, accent, configuredVoice);
    const dbKey = makeTtsStorageKey(text, accent, voice, rate);
    const existing = await db.cachedAudios.get(dbKey);
    if (!existing) {
      try {
        const blob = await fetchNeuralTtsBlob(text, accent, voice, rate, AbortSignal.timeout(8000));
        const dataUrl = await new Promise<string>((resolve, reject) => {
          const reader = new FileReader();
          reader.onload = () => resolve(String(reader.result));
          reader.onerror = reject;
          reader.readAsDataURL(blob);
        });
        await db.cachedAudios.put({
          sectionId: dbKey,
          audioUrl: voice,
          base64DataUrl: dataUrl,
          cachedAt: Date.now(),
        });
        saved++;
      } catch {
        // skip individual error cleanly
      }
    }
    onProgress?.(i + 1, sentences.length);
  }
  return saved;
}

async function playAudioBlob(blob: Blob, token: number): Promise<void> {
  if (token !== activePlaybackToken) return;
  const objectUrl = URL.createObjectURL(blob);
  activeObjectUrl = objectUrl;
  const audio = new Audio(objectUrl);
  activeAudio = audio;

  return new Promise((resolve, reject) => {
    let settled = false;
    const finish = (err?: unknown) => {
      if (settled) return;
      settled = true;
      if (activeWaitResolver === resolveOnly) activeWaitResolver = null;
      if (activeAudio === audio) {
        activeAudio.onended = null;
        activeAudio.onerror = null;
        activeAudio = null;
      }
      if (activeObjectUrl === objectUrl) {
        URL.revokeObjectURL(objectUrl);
        activeObjectUrl = null;
      }
      if (err) reject(err);
      else resolve();
    };
    const resolveOnly = () => finish();

    activeWaitResolver = resolveOnly;
    audio.onended = () => finish();
    audio.onerror = () => finish(new Error('Audio element playback failed'));
    audio.play().catch((err) => finish(err));
  });
}

export async function prefetchSentencePronunciation(sentence: string, rate = 0.92): Promise<void> {
  const clean = sentence.replace(/\[\d+\]|\(\d+\)/g, '').replace(/\s+/g, ' ').trim();
  if (!clean || clean.length > 1500) return;
  const settings = await getAppSettings();
  const accent = settings.pronunciationAccent || 'us';
  const voice = settings.ttsVoice || 'auto';
  const ctrl = new AbortController();
  try {
    await fetchNeuralTtsBlob(clean, accent, voice, rate, ctrl.signal);
  } catch {
    // ignore prefetch failures
  }
}

export async function playWordPronunciation(
  word: string,
  overrideAccent?: 'us' | 'uk'
): Promise<void> {
  const clean = word.trim().replace(/[^a-zA-Z\s-]/g, '');
  if (!clean) return;

  const settings = await getAppSettings();
  const accent = overrideAccent || settings.pronunciationAccent || 'us';
  // Youdao type=2 is US English, type=1 is UK English
  const typeParam = accent === 'uk' ? 1 : 2;
  const url = `https://dict.youdao.com/dictvoice?type=${typeParam}&audio=${encodeURIComponent(clean)}`;

  const token = ++activePlaybackToken;
  cleanupAudioState();
  if ('speechSynthesis' in window) window.speechSynthesis.cancel();

  try {
    const audio = new Audio(url);
    activeAudio = audio;
    await audio.play();
    return;
  } catch {
    if (token !== activePlaybackToken) return;
    await playSentencePronunciation(clean, 0.92, accent);
  }
}

export async function playSentencePronunciation(
  sentence: string,
  rate = 0.92,
  overrideAccent?: 'us' | 'uk'
): Promise<void> {
  const clean = sentence.replace(/\[\d+\]|\(\d+\)/g, '').replace(/\s+/g, ' ').trim();
  if (!clean) return;

  const token = ++activePlaybackToken;
  cleanupAudioState();
  if ('speechSynthesis' in window) window.speechSynthesis.cancel();

  const settings = await getAppSettings();
  if (token !== activePlaybackToken) return;

  const accent = overrideAccent || settings.pronunciationAccent || 'us';
  const configuredVoice = settings.ttsVoice || 'auto';
  const { text: spokenText, voice } = resolveDialogueSpeaker(clean, accent, configuredVoice);

  const ctrl = new AbortController();
  activeFetchCtrl = ctrl;
  const timeout = window.setTimeout(() => ctrl.abort(), 7000);

  try {
    const blob = await fetchNeuralTtsBlob(spokenText, accent, voice, rate, ctrl.signal);
    window.clearTimeout(timeout);
    if (token !== activePlaybackToken) return;
    await playAudioBlob(blob, token);
    return;
  } catch {
    window.clearTimeout(timeout);
    if (token !== activePlaybackToken) return;
  }

  await speakWithSystemTts(spokenText, accent, rate, token);
}

export function stopAllSpeech(): void {
  ++activePlaybackToken;
  cleanupAudioState();
  if ('speechSynthesis' in window) {
    window.speechSynthesis.cancel();
  }
}
