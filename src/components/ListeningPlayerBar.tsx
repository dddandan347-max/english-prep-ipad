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
} from 'lucide-react';
import { db } from '@/db/database';
import type { ListeningSegment } from '@/types/exam';

interface ListeningPlayerBarProps {
  sectionId: string;
  audioUrl?: string;
  hqAudioUrl?: string;
  segments?: ListeningSegment[];
  isReviewMode: boolean;
}

function normalizeRawGithubUrl(url: string): string {
  const match = /^https:\/\/cdn\.jsdelivr\.net\/gh\/([^/]+)\/([^@]+)@([^/]+)\/(.+)$/.exec(url);
  if (!match) return url;
  return `https://raw.githubusercontent.com/${match[1]}/${match[2]}/${match[3]}/${match[4]}`;
}

function buildProxiedAudioUrl(primaryUrl: string, fallbackUrl?: string): string {
  if (!primaryUrl || primaryUrl.endsWith('.m3u8') || primaryUrl.startsWith('data:')) {
    return primaryUrl;
  }
  const normalizedPrimary = normalizeRawGithubUrl(primaryUrl);
  const params = new URLSearchParams({ url: normalizedPrimary });
  if (fallbackUrl && !fallbackUrl.endsWith('.m3u8')) {
    params.set('fallback', normalizeRawGithubUrl(fallbackUrl));
  }
  return `./api/cet6-audio?${params.toString()}`;
}

export const ListeningPlayerBar: React.FC<ListeningPlayerBarProps> = ({
  sectionId,
  audioUrl,
  hqAudioUrl,
  segments = [],
  isReviewMode,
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
  const [showEnSub, setShowEnSub] = useState(true);
  const [showZhSub, setShowZhSub] = useState(true);
  const [preferHq, setPreferHq] = useState(true);
  const [proxyFailed, setProxyFailed] = useState(false);
  const [loadError, setLoadError] = useState<string | null>(null);

  useEffect(() => {
    setPlaying(false);
    setCurrentTime(0);
    setDuration(0);
    setLoopSegId(null);
    setProxyFailed(false);
    setLoadError(null);
    setCachedSrc(null);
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
    if (activeRemoteUrl.endsWith('.m3u8') || proxyFailed) {
      return activeRemoteUrl;
    }
    const fallback = activeRemoteUrl === hqAudioUrl ? audioUrl : undefined;
    return buildProxiedAudioUrl(activeRemoteUrl, fallback);
  }, [cachedSrc, activeRemoteUrl, hqAudioUrl, audioUrl, proxyFailed]);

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
    el.playbackRate = rate;
  }, [effectiveSrc]);

  useEffect(() => {
    if (audioRef.current) {
      audioRef.current.playbackRate = rate;
    }
  }, [rate]);

  const handleDownloadOffline = async () => {
    if (!activeRemoteUrl || activeRemoteUrl.endsWith('.m3u8')) {
      alert('HLS 流媒体套题暂不支持一键离线保存，可直接使用「导入本地 MP3」');
      return;
    }
    setDownloading(true);
    setLoadError(null);
    try {
      const fetchTarget = proxyFailed
        ? activeRemoteUrl
        : buildProxiedAudioUrl(
            activeRemoteUrl,
            activeRemoteUrl === hqAudioUrl ? audioUrl : undefined
          );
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
        el.playbackRate = rate;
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
    const next = rate === 1.0 ? 1.25 : rate === 1.25 ? 1.5 : rate === 1.5 ? 0.85 : 1.0;
    setRate(next);
    if (audioRef.current) audioRef.current.playbackRate = next;
  };

  const handleTimeUpdate = () => {
    const el = audioRef.current;
    if (!el) return;
    setCurrentTime(el.currentTime);

    if (loopSegId) {
      const seg = segments.find((s) => s.id === loopSegId);
      if (seg && el.currentTime >= seg.endSec) {
        el.currentTime = seg.startSec;
        void el.play();
      }
    }
  };

  const jumpToSegment = (seg: ListeningSegment, enableLoop = false) => {
    const el = audioRef.current;
    if (enableLoop) {
      setLoopSegId((prev) => (prev === seg.id ? null : seg.id));
    }
    if (el && effectiveSrc) {
      el.currentTime = seg.startSec;
      el.playbackRate = rate;
      void el.play();
      setPlaying(true);
    }
  };

  const fmtTime = (sec: number) => {
    const m = Math.floor(sec / 60);
    const s = Math.floor(sec % 60);
    return `${m}:${String(s).padStart(2, '0')}`;
  };

  return (
    <div className="space-y-3 rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-card)] p-3.5">
      <audio
        ref={audioRef}
        preload="metadata"
        onTimeUpdate={handleTimeUpdate}
        onLoadedMetadata={() => {
          const el = audioRef.current;
          if (!el) return;
          setDuration(el.duration || 0);
          el.playbackRate = rate;
          setLoadError(null);
        }}
        onEnded={() => setPlaying(false)}
        onError={() => {
          if (!proxyFailed && !cachedSrc && activeRemoteUrl && !activeRemoteUrl.endsWith('.m3u8')) {
            setProxyFailed(true);
            return;
          }
          setPlaying(false);
          setLoadError('音频加载失败，可点击「切换音源」或「导入本地 MP3」');
        }}
      />

      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2.5">
          <button
            type="button"
            disabled={!effectiveSrc}
            onClick={() => void togglePlay()}
            className="flex h-9 w-9 items-center justify-center rounded-full bg-blue-600 text-white shadow-xs disabled:opacity-40"
          >
            {playing ? <Pause className="h-4 w-4" /> : <Play className="h-4 w-4 ml-0.5" />}
          </button>

          <span className="font-mono text-xs text-[var(--text-secondary)]">
            {fmtTime(currentTime)} / {fmtTime(duration)}
          </span>

          <button
            type="button"
            onClick={cycleRate}
            className="rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-panel)] px-2 py-1 text-xs font-bold"
          >
            {rate}x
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
          ) : activeRemoteUrl && !activeRemoteUrl.endsWith('.m3u8') ? (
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
      )}

      {/* Review Mode: Sentence-by-sentence loop & subtitle mask */}
      {isReviewMode && segments.length > 0 && (
        <div className="mt-2 space-y-2 border-t border-[var(--border-subtle)] pt-3">
          <div className="flex items-center justify-between">
            <span className="text-xs font-bold text-[var(--text-secondary)]">
              🎧 六级精听原文（点击任意句跳转 · 点循环键无限单句磨耳朵）
            </span>
            <div className="flex items-center gap-2">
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
              const isCurrent = currentTime >= seg.startSec && currentTime < seg.endSec;
              const isLooping = loopSegId === seg.id;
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
                  <div className="space-y-1">
                    <div className={showEnSub ? 'font-medium' : 'blur-xs select-none'}>
                      {seg.en}
                    </div>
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
