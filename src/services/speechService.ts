import { getAppSettings } from '@/db/database';

let activeAudio: HTMLAudioElement | null = null;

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

  try {
    if (activeAudio) {
      activeAudio.pause();
      activeAudio = null;
    }
    const audio = new Audio(url);
    activeAudio = audio;
    await audio.play();
    return;
  } catch {
    if ('speechSynthesis' in window) {
      window.speechSynthesis.cancel();
      const utter = new SpeechSynthesisUtterance(clean);
      utter.lang = accent === 'uk' ? 'en-GB' : 'en-US';
      utter.rate = 0.92;
      window.speechSynthesis.speak(utter);
    }
  }
}

export async function playSentencePronunciation(sentence: string, rate = 0.92): Promise<void> {
  const clean = sentence.replace(/\[\d+\]|\(\d+\)/g, '').trim();
  if (!clean || !('speechSynthesis' in window)) return;

  const settings = await getAppSettings();
  const accent = settings.pronunciationAccent || 'us';

  if (activeAudio) {
    activeAudio.pause();
    activeAudio = null;
  }
  window.speechSynthesis.cancel();
  const utter = new SpeechSynthesisUtterance(clean);
  utter.lang = accent === 'uk' ? 'en-GB' : 'en-US';
  utter.rate = rate;
  window.speechSynthesis.speak(utter);
}

export function stopAllSpeech(): void {
  if (activeAudio) {
    activeAudio.pause();
    activeAudio = null;
  }
  if ('speechSynthesis' in window) {
    window.speechSynthesis.cancel();
  }
}
