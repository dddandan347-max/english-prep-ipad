import React, { useRef, useState, useEffect, useMemo } from 'react';
import Hls from 'hls.js';
import {
  Play,
  Pause,
  Download,
  Repeat,
  Eye,
  EyeOff,
  CheckCircle2,
  Sparkles,
  AlertCircle,
  RotateCcw,
  RotateCw,
  PenLine,
} from 'lucide-react';
import { db } from '@/db/database';
import type { ListeningSegment } from '@/types/exam';

interface ListeningPlayerBarProps {
  sectionId: string;
  audioUrl?: string;
  hqAudioUrl?: string;
  segments?: ListeningSegment[];
  isReviewMode: boolean;
  compactTranscript?: boolean;
  jumpRequest?: {
    startSec: number;
    endSec?: number;
    loopSegId?: string | null;
    autoPlay?: boolean;
    nonce: number;
  } | null;
  subOffsetSec?: number;
  onSubOffsetChange?: (next: number) => void;
  onTimeUpdate?: (timeSec: number, isPlaying: boolean) => void;
}

function normalizeRawGithubUrl(url: string): string {
  const match = /^https:\/\/cdn\.jsdelivr\.net\/gh\/([^/]+)\/([^@]+)@([^/]+)\/(.+)$/.exec(url);
  if (!match) return url;
  return `https://raw.githubusercontent.com/${match[1]}/${match[2]}/${match[3]}/${match[4]}`;
}

function buildProxiedAudioUrl(primaryUrl: string, fallbackUrl?: string): string {
  if (!primaryUrl || primaryUrl.startsWith('data:')) {
    return primaryUrl;
  }
  const normalizedPrimary = normalizeRawGithubUrl(primaryUrl);
  const params = new URLSearchParams({ url: normalizedPrimary });
  if (fallbackUrl && !fallbackUrl.endsWith('.m3u8')) {
    params.set('fallback', normalizeRawGithubUrl(fallbackUrl));
  }
  return `./api/cet6-audio?${params.toString()}`;
}

function extractDictationTarget(text: string): { masked: string; answer: string } | null {
  const words = text.match(/\b[a-zA-Z]{5,}\b/g);
  if (!words || words.length === 0) return null;
  const pick = words[Math.min(words.length - 1, Math.floor(words.length / 2))];
  return {
    masked: text.replace(new RegExp(`\\b${pick}\\b`), '______'),
    answer: pick,
  };
}

export const ListeningPlayerBar: React.FC<ListeningPlayerBarProps> = ({
  sectionId,
  audioUrl,
  hqAudioUrl,
  segments = [],
  isReviewMode,
  compactTranscript = false,
  jumpRequest,
  subOffsetSec: controlledOffset,
  onSubOffsetChange,
  onTimeUpdate,
}) => {
  const audioRef = useRef<HTMLAudioElement>(null);
  const hlsRef = useRef<Hls | null>(null);
  const [playing, setPlaying] = useState(false);
  const [rate, setRate] = useState(1.0);
  const [currentTime, setCurrentTime] = useState(0);
  const [duration, setDuration] = useState(0);
  const [cachedSrc, setCachedSrc] = useState<string | null>(null);
  const [downloading, setDownloading] = useState(false);
  const [loopSegId, setLoopSegId] = useState<string | null>(null);
  const [abStart, setAbStart] = useState<number | null>(null);
  const [abEnd, setAbEnd] = useState<number | null>(null);
  const [showEnSub, setShowEnSub] = useState(true);
  const [showZhSub, setShowZhSub] = useState(true);
  const [preferHq, setPreferHq] = useState(true);
  const [proxyFailed, setProxyFailed] = useState(false);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [internalOffsetSec, setInternalOffsetSec] = useState(0);
  const subOffsetSec = controlledOffset ?? internalOffsetSec;
  const setSubOffsetSec = (updater: number | ((prev: number) => number)) => {
    const next = typeof updater === 'function' ? updater(subOffsetSec) : updater;
    setInternalOffsetSec(next);
    onSubOffsetChange?.(next);
  };
  const [dictationMode, setDictationMode] = useState(false);
  const [dictInputs, setDictInputs] = useState<Record<string, string>>({});

  useEffect(() => {
    setPlaying(false);
    setCurrentTime(0);
    setDuration(0);
    setLoopSegId(null);
    setAbStart(null);
    setAbEnd(null);
    setProxyFailed(false);
    setLoadError(null);
    setCachedSrc(null);
    setInternalOffsetSec(0);
    onSubOffsetChange?.(0);
    void db.cachedAudios.get(sectionId).then((rec) => {
      if (rec?.base64DataUrl) setCachedSrc(rec.base64DataUrl);
    });
  }, [sectionId]);

  const activeRemoteUrl = useMemo(() => {
    if (hqAudioUrl && preferHq) return hqAudioUrl;
    return audioUrl || hqAudioUrl || '';
  }, [audioUrl, hqAudioUrl, preferHq]);

  const effectiveSrc = useMemo(() => {
    if (cachedSrc) return cachedSrc;
    if (!activeRemoteUrl) return '';
    if (proxyFailed) return activeRemoteUrl;
    const fallback = activeRemoteUrl === hqAudioUrl ? audioUrl : undefined;
    return buildProxiedAudioUrl(activeRemoteUrl, fallback);
  }, [cachedSrc, activeRemoteUrl, hqAudioUrl, audioUrl, proxyFailed]);

  const applyPitchPreserveRate = (el: HTMLAudioElement, nextRate: number) => {
    el.playbackRate = nextRate;
    const mediaEl = el as HTMLAudioElement & {
      preservesPitch?: boolean;
      mozPreservesPitch?: boolean;
      webkitPreservesPitch?: boolean;
    };
    mediaEl.preservesPitch = true;
    mediaEl.mozPreservesPitch = true;
    mediaEl.webkitPreservesPitch = true;
  };

  useEffect(() => {
    const el = audioRef.current;
    if (!el) return;

    if (hlsRef.current) {
      hlsRef.current.destroy();
      hlsRef.current = null;
    }

    setLoadError(null);
    if (!effectiveSrc) {
      el.removeAttribute('src');
      el.load();
      return;
    }

    if (effectiveSrc.endsWith('.m3u8') && !el.canPlayType('application/vnd.apple.mpegurl')) {
      if (Hls.isSupported()) {
        const hls = new Hls({ enableWorker: true });
        hlsRef.current = hls;
        hls.loadSource(effectiveSrc);
        hls.attachMedia(el);
        hls.on(Hls.Events.ERROR, (_evt, data) => {
          if (data.fatal) {
            setLoadError('当前流媒体音源暂不可用，可点击右侧「导入本地 MP3」');
            setPlaying(false);
          }
        });
      } else {
        setLoadError('当前浏览器不支持 HLS (.m3u8) 音频，请用 iPad Safari 或导入本地 MP3');
      }
      return () => {
        if (hlsRef.current) {
          hlsRef.current.destroy();
          hlsRef.current = null;
        }
      };
    }

    el.src = effectiveSrc;
    applyPitchPreserveRate(el, rate);
  }, [effectiveSrc]);

  useEffect(() => {
    if (audioRef.current) {
      applyPitchPreserveRate(audioRef.current, rate);
    }
  }, [rate]);

  // Media Session API for lockscreen & AirPods controls
  useEffect(() => {
    if (!('mediaSession' in navigator) || !effectiveSrc) return;
    navigator.mediaSession.metadata = new MediaMetadata({
      title: `CET-6 真题听力 · ${sectionId}`,
      artist: '研六精读 Pro',
    });
    navigator.mediaSession.setActionHandler('play', () => {
      void audioRef.current?.play();
      setPlaying(true);
    });
    navigator.mediaSession.setActionHandler('pause', () => {
      audioRef.current?.pause();
      setPlaying(false);
    });
    navigator.mediaSession.setActionHandler('seekbackward', () => seekBy(-5));
    navigator.mediaSession.setActionHandler('seekforward', () => seekBy(5));
  }, [effectiveSrc, sectionId]);

  const seekBy = (deltaSec: number) => {
    const el = audioRef.current;
    if (!el) return;
    const target = Math.max(0, Math.min(el.duration || duration || 3600, el.currentTime + deltaSec));
    el.currentTime = target;
    setCurrentTime(target);
  };

  const handleDownloadOffline = async () => {
    if (!activeRemoteUrl) return;
    setDownloading(true);
    setLoadError(null);
    try {
      const fetchTarget = proxyFailed
        ? activeRemoteUrl
        : buildProxiedAudioUrl(
            activeRemoteUrl,
            activeRemoteUrl === hqAudioUrl ? audioUrl : undefined
          );
      if (fetchTarget.endsWith('.m3u8')) {
        throw new Error('HLS needs proxy');
      }
      const resp = await fetch(fetchTarget);
      if (!resp.ok) throw new Error(`HTTP ${resp.status}`);
      const blob = await resp.blob();
      const dataUrl = await new Promise<string>((resolve, reject) => {
        const reader = new FileReader();
        reader.onload = () => resolve(String(reader.result));
        reader.onerror = reject;
        reader.readAsDataURL(blob);
      });
      await db.cachedAudios.put({
        sectionId,
        audioUrl: activeRemoteUrl,
        base64DataUrl: dataUrl,
        cachedAt: Date.now(),
      });
      setCachedSrc(dataUrl);
    } catch {
      alert('当前音频源暂无法下载，也可点击右侧「导入本地 MP3」绑定音频文件');
    } finally {
      setDownloading(false);
    }
  };

  const handleLocalFileBind = () => {
    const input = document.createElement('input');
    input.type = 'file';
    input.accept = 'audio/*';
    input.onchange = () => {
      const file = input.files?.[0];
      if (!file) return;
      const reader = new FileReader();
      reader.onload = async () => {
        const dataUrl = String(reader.result);
        await db.cachedAudios.put({
          sectionId,
          audioUrl: file.name,
          base64DataUrl: dataUrl,
          cachedAt: Date.now(),
        });
        setCachedSrc(dataUrl);
        setLoadError(null);
      };
      reader.readAsDataURL(file);
    };
    input.click();
  };

  const togglePlay = async () => {
    const el = audioRef.current;
    if (!el || !effectiveSrc) return;
    if (playing) {
      el.pause();
      setPlaying(false);
    } else {
      try {
        applyPitchPreserveRate(el, rate);
        await el.play();
        setPlaying(true);
        setLoadError(null);
      } catch {
        setPlaying(false);
        setLoadError('音频加载中或源异常，可稍候重试、切换音源或导入本地 MP3');
      }
    }
  };

  const cycleRate = () => {
    const steps = [0.75, 0.9, 1.0, 1.1, 1.25];
    const idx = steps.indexOf(rate);
    const next = steps[(idx + 1) % steps.length];
    setRate(next);
    if (audioRef.current) applyPitchPreserveRate(audioRef.current, next);
  };

  const handleTimeUpdate = () => {
    const el = audioRef.current;
    if (!el) return;
    setCurrentTime(el.currentTime);
    onTimeUpdate?.(el.currentTime, !el.paused);

    if (abStart !== null && abEnd !== null && abEnd > abStart + 0.4 && el.currentTime >= abEnd) {
      el.currentTime = abStart;
      void el.play();
      return;
    }

    if (loopSegId) {
      const seg = segments.find((s) => s.id === loopSegId);
      if (seg && el.currentTime >= seg.endSec + subOffsetSec) {
        el.currentTime = Math.max(0, seg.startSec + subOffsetSec);
        void el.play();
      }
    }
  };

  useEffect(() => {
    if (!jumpRequest) return;
    const el = audioRef.current;
    if (jumpRequest.loopSegId !== undefined) {
      setLoopSegId(jumpRequest.loopSegId);
    }
    if (!el || !effectiveSrc) return;
    el.currentTime = Math.max(0, jumpRequest.startSec);
    setCurrentTime(el.currentTime);
    if (jumpRequest.autoPlay !== false) {
      applyPitchPreserveRate(el, rate);
      void el.play().then(() => setPlaying(true)).catch(() => setPlaying(false));
    } else {
      el.pause();
      setPlaying(false);
    }
  }, [jumpRequest?.nonce]);

  const jumpToSegment = (seg: ListeningSegment, enableLoop = false) => {
    const el = audioRef.current;
    if (enableLoop) {
      setLoopSegId((prev) => (prev === seg.id ? null : seg.id));
    }
    if (el && effectiveSrc) {
      el.currentTime = Math.max(0, seg.startSec + subOffsetSec);
      applyPitchPreserveRate(el, rate);
      void el.play();
      setPlaying(true);
    }
  };

  const fmtTime = (sec: number) => {
    const m = Math.floor(sec / 60);
    const s = Math.floor(sec % 60);
    return `${m}:${String(s).padStart(2, '0')}`;
  };

  const anchorCues = useMemo(() => {
    if (segments.length < 4) return [];
    const pickIdx = [0, Math.floor(segments.length * 0.35), Math.floor(segments.length * 0.7)];
    const labels = ['Section A', 'Section B', 'Section C'];
    return pickIdx.map((sIdx, i) => ({
      label: labels[i],
      sec: Math.max(0, segments[sIdx].startSec + subOffsetSec),
    }));
  }, [segments, subOffsetSec]);

  return (
    <div className="space-y-2 rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-card)]/70 px-3.5 py-2.5">
      <audio
        ref={audioRef}
        preload="metadata"
        onTimeUpdate={handleTimeUpdate}
        onLoadedMetadata={() => {
          const el = audioRef.current;
          if (!el) return;
          setDuration(el.duration || 0);
          applyPitchPreserveRate(el, rate);
          setLoadError(null);
        }}
        onEnded={() => setPlaying(false)}
        onError={() => {
          if (!proxyFailed && !cachedSrc && activeRemoteUrl) {
            setProxyFailed(true);
            return;
          }
          setPlaying(false);
          setLoadError('音频加载失败，可点击「切换音源」或「导入本地 MP3」');
        }}
      />

      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            disabled={!effectiveSrc}
            onClick={() => void togglePlay()}
            className="flex h-9 w-9 items-center justify-center rounded-full bg-blue-600 text-white shadow-xs disabled:opacity-40"
          >
            {playing ? <Pause className="h-4 w-4" /> : <Play className="h-4 w-4 ml-0.5" />}
          </button>

          <button
            type="button"
            title="后退 2 秒精听"
            onClick={() => seekBy(-2)}
            className="inline-flex items-center gap-0.5 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-panel)] px-1.5 py-1 text-[11px] font-semibold"
          >
            <RotateCcw className="h-3 w-3" /> 2s
          </button>
          <button
            type="button"
            title="前进 2 秒"
            onClick={() => seekBy(2)}
            className="inline-flex items-center gap-0.5 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-panel)] px-1.5 py-1 text-[11px] font-semibold"
          >
            2s <RotateCw className="h-3 w-3" />
          </button>

          <span className="font-mono text-xs text-[var(--text-secondary)]">
            {fmtTime(currentTime)} / {fmtTime(duration)}
          </span>

          <button
            type="button"
            title="切换倍速（保持原音调不变形）"
            onClick={cycleRate}
            className="rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-panel)] px-2 py-1 text-xs font-bold"
          >
            {rate}x
          </button>

          {/* AB Loop Marker for intensive phonetic repetition */}
          <button
            type="button"
            title="点击先后设定 A 点与 B 点开启区间无限复读"
            onClick={() => {
              if (abStart === null) {
                setAbStart(currentTime);
                setAbEnd(null);
              } else if (abEnd === null) {
                if (currentTime > abStart + 0.5) {
                  setAbEnd(currentTime);
                  if (audioRef.current) audioRef.current.currentTime = abStart;
                } else {
                  setAbStart(currentTime);
                }
              } else {
                setAbStart(null);
                setAbEnd(null);
              }
            }}
            className={`rounded-lg border px-2 py-1 text-[11px] font-bold ${
              abStart !== null && abEnd !== null
                ? 'border-indigo-500 bg-indigo-600 text-white'
                : abStart !== null
                ? 'border-amber-500 bg-amber-500/15 text-amber-800 dark:text-amber-300'
                : 'border-[var(--border-subtle)] bg-[var(--bg-panel)] text-[var(--text-secondary)]'
            }`}
          >
            {abStart === null
              ? 'A-B复读'
              : abEnd === null
              ? `A:${fmtTime(abStart)} 点设B`
              : `🔁 ${fmtTime(abStart)}-${fmtTime(abEnd)}`}
          </button>

          {hqAudioUrl && audioUrl && !cachedSrc && (
            <button
              type="button"
              onClick={() => {
                setPlaying(false);
                setProxyFailed(false);
                setPreferHq((v) => !v);
              }}
              title="切换 192kbps 高清真题原声 / 轻量压缩对轴版"
              className={`inline-flex items-center gap-1 rounded-lg border px-2 py-1 text-[11px] font-semibold ${
                preferHq
                  ? 'border-emerald-500/40 bg-emerald-500/12 text-emerald-700 dark:text-emerald-300'
                  : 'border-[var(--border-subtle)] bg-[var(--bg-panel)] text-[var(--text-secondary)]'
              }`}
            >
              <Sparkles className="h-3 w-3" />
              <span>{preferHq ? '高清原声 (192k)' : '轻量压缩源'}</span>
            </button>
          )}
        </div>

        <div className="flex items-center gap-2">
          {cachedSrc ? (
            <span className="inline-flex items-center gap-1 text-xs font-semibold text-emerald-600">
              <CheckCircle2 className="h-3.5 w-3.5" /> 已离线缓存本套音频
            </span>
          ) : activeRemoteUrl ? (
            <button
              type="button"
              disabled={downloading}
              onClick={() => void handleDownloadOffline()}
              className="inline-flex items-center gap-1 rounded-lg bg-blue-500/15 px-2.5 py-1 text-xs font-semibold text-blue-700 dark:text-blue-300"
            >
              <Download className="h-3.5 w-3.5" />
              {downloading ? '缓存中…' : '按需下载离线 MP3'}
            </button>
          ) : null}

          <button
            type="button"
            onClick={handleLocalFileBind}
            className="rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-panel)] px-2.5 py-1 text-xs font-medium"
          >
            导入本地 MP3
          </button>
        </div>
      </div>

      {loadError && (
        <div className="flex items-center gap-1.5 rounded-xl bg-amber-500/12 px-3 py-1.5 text-xs font-medium text-amber-700 dark:text-amber-300">
          <AlertCircle className="h-3.5 w-3.5 shrink-0" />
          <span>{loadError}</span>
        </div>
      )}

      {effectiveSrc && (
        <div className="space-y-1">
          {anchorCues.length > 0 && (
            <div className="flex items-center gap-1.5 text-[10px]">
              <span className="text-[var(--text-secondary)] font-semibold">考场定位锚点:</span>
              {anchorCues.map((cue) => (
                <button
                  key={cue.label}
                  type="button"
                  onClick={() => {
                    if (audioRef.current) {
                      audioRef.current.currentTime = cue.sec;
                      setCurrentTime(cue.sec);
                    }
                  }}
                  className="rounded bg-[var(--bg-panel)] px-1.5 py-0.5 font-mono font-semibold hover:bg-blue-500/15"
                >
                  {cue.label} ({fmtTime(cue.sec)})
                </button>
              ))}
            </div>
          )}
          <input
            type="range"
            min={0}
            max={duration || 100}
            value={currentTime}
            onChange={(e) => {
              const val = Number(e.target.value);
              setCurrentTime(val);
              if (audioRef.current) audioRef.current.currentTime = val;
            }}
            className="h-1.5 w-full accent-blue-600"
          />
        </div>
      )}

      {/* Review Mode: Legacy mini list when compactTranscript is false */}
      {!compactTranscript && isReviewMode && segments.length > 0 && (
        <div className="mt-2 space-y-2 border-t border-[var(--border-subtle)] pt-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <span className="text-xs font-bold text-[var(--text-secondary)]">
              🎧 六级精听原文（点击任意句跳转 · 点循环键磨耳朵）
            </span>
            <div className="flex flex-wrap items-center gap-1.5">
              <div className="inline-flex items-center gap-1 rounded-md border border-[var(--border-subtle)] px-1.5 py-0.5 text-[10px]">
                <span>对齐:</span>
                <button type="button" onClick={() => setSubOffsetSec((v) => v - 1)} className="px-1 font-bold">-1s</button>
                <span className="font-mono">{subOffsetSec >= 0 ? `+${subOffsetSec}` : subOffsetSec}s</span>
                <button type="button" onClick={() => setSubOffsetSec((v) => v + 1)} className="px-1 font-bold">+1s</button>
              </div>
              <button
                type="button"
                onClick={() => setDictationMode((v) => !v)}
                className={`inline-flex items-center gap-1 rounded-md border px-2 py-0.5 text-xs font-semibold ${
                  dictationMode
                    ? 'border-indigo-500 bg-indigo-600 text-white'
                    : 'border-[var(--border-subtle)]'
                }`}
              >
                <PenLine className="h-3 w-3" /> 听写挖空
              </button>
              <button
                type="button"
                onClick={() => setShowEnSub((v) => !v)}
                className="inline-flex items-center gap-1 rounded-md border border-[var(--border-subtle)] px-2 py-0.5 text-xs"
              >
                {showEnSub ? <Eye className="h-3 w-3" /> : <EyeOff className="h-3 w-3" />} 英文
              </button>
              <button
                type="button"
                onClick={() => setShowZhSub((v) => !v)}
                className="inline-flex items-center gap-1 rounded-md border border-[var(--border-subtle)] px-2 py-0.5 text-xs"
              >
                {showZhSub ? <Eye className="h-3 w-3" /> : <EyeOff className="h-3 w-3" />} 译文
              </button>
            </div>
          </div>

          <div className="max-h-60 space-y-1.5 overflow-y-auto pr-1">
            {segments.map((seg) => {
              const adjStart = seg.startSec + subOffsetSec;
              const adjEnd = seg.endSec + subOffsetSec;
              const isCurrent = currentTime >= adjStart && currentTime < adjEnd;
              const isLooping = loopSegId === seg.id;
              const dict = dictationMode ? extractDictationTarget(seg.en) : null;
              const typed = (dictInputs[seg.id] || '').trim().toLowerCase();
              const dictRight = dict && typed === dict.answer.toLowerCase();

              return (
                <div
                  key={seg.id}
                  onClick={() => jumpToSegment(seg, false)}
                  className={`flex items-start justify-between gap-2 rounded-xl p-2.5 text-xs cursor-pointer transition-colors ${
                    isCurrent || isLooping
                      ? 'bg-blue-500/15 ring-1 ring-blue-500/40'
                      : 'bg-[var(--bg-panel)] hover:bg-stone-500/10'
                  }`}
                >
                  <div className="space-y-1 flex-1">
                    {dict ? (
                      <div className="font-medium space-y-1" onClick={(e) => e.stopPropagation()}>
                        <div>{dict.masked}</div>
                        <div className="flex items-center gap-1.5">
                          <input
                            type="text"
                            value={dictInputs[seg.id] || ''}
                            onChange={(e) =>
                              setDictInputs((prev) => ({ ...prev, [seg.id]: e.target.value }))
                            }
                            placeholder="听写填空词…"
                            className="w-36 rounded border border-[var(--border-subtle)] bg-[var(--bg-card)] px-2 py-0.5 text-[11px]"
                          />
                          {typed && (
                            <span
                              className={`text-[11px] font-bold ${
                                dictRight ? 'text-emerald-600' : 'text-rose-600'
                              }`}
                            >
                              {dictRight ? '✓ 正确' : `答案: ${dict.answer}`}
                            </span>
                          )}
                        </div>
                      </div>
                    ) : (
                      <div className={showEnSub ? 'font-medium' : 'blur-xs select-none'}>
                        {seg.en}
                      </div>
                    )}
                    {seg.zh && (
                      <div
                        className={`text-[var(--text-secondary)] ${
                          showZhSub ? '' : 'blur-xs select-none'
                        }`}
                      >
                        {seg.zh}
                      </div>
                    )}
                  </div>
                  <button
                    type="button"
                    title="单句循环精听"
                    onClick={(e) => {
                      e.stopPropagation();
                      jumpToSegment(seg, true);
                    }}
                    className={`shrink-0 rounded-lg p-1.5 ${
                      isLooping
                        ? 'bg-blue-600 text-white'
                        : 'text-[var(--text-secondary)] hover:bg-stone-500/15'
                    }`}
                  >
                    <Repeat className="h-3.5 w-3.5" />
                  </button>
                </div>
              );
            })}
          </div>
        </div>
      )}
    </div>
  );
};
