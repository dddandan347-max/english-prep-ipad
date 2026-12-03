import React, { useRef, useState, useEffect } from 'react';
import { Play, Pause, Download, Repeat, Eye, EyeOff, CheckCircle2 } from 'lucide-react';
import { db } from '@/db/database';
import type { ListeningSegment } from '@/types/exam';

interface ListeningPlayerBarProps {
  sectionId: string;
  audioUrl?: string;
  segments?: ListeningSegment[];
  isReviewMode: boolean;
}

export const ListeningPlayerBar: React.FC<ListeningPlayerBarProps> = ({
  sectionId,
  audioUrl,
  segments = [],
  isReviewMode,
}) => {
  const audioRef = useRef<HTMLAudioElement>(null);
  const [playing, setPlaying] = useState(false);
  const [rate, setRate] = useState(1.0);
  const [currentTime, setCurrentTime] = useState(0);
  const [duration, setDuration] = useState(0);
  const [cachedSrc, setCachedSrc] = useState<string | null>(null);
  const [downloading, setDownloading] = useState(false);
  const [loopSegId, setLoopSegId] = useState<string | null>(null);
  const [showEnSub, setShowEnSub] = useState(true);
  const [showZhSub, setShowZhSub] = useState(true);

  useEffect(() => {
    void db.cachedAudios.get(sectionId).then((rec) => {
      if (rec?.base64DataUrl) setCachedSrc(rec.base64DataUrl);
    });
  }, [sectionId]);

  const effectiveSrc = cachedSrc || audioUrl || '';

  const handleDownloadOffline = async () => {
    if (!audioUrl) return;
    setDownloading(true);
    try {
      const resp = await fetch(audioUrl);
      const blob = await resp.blob();
      const dataUrl = await new Promise<string>((resolve, reject) => {
        const reader = new FileReader();
        reader.onload = () => resolve(String(reader.result));
        reader.onerror = reject;
        reader.readAsDataURL(blob);
      });
      await db.cachedAudios.put({
        sectionId,
        audioUrl,
        base64DataUrl: dataUrl,
        cachedAt: Date.now(),
      });
      setCachedSrc(dataUrl);
    } catch {
      alert('当前音频源暂无法下载，也可在设置或导入中绑定本地音频文件');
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
        await el.play();
        setPlaying(true);
      } catch {
        setPlaying(false);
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
        src={effectiveSrc || undefined}
        onTimeUpdate={handleTimeUpdate}
        onLoadedMetadata={() => setDuration(audioRef.current?.duration || 0)}
        onEnded={() => setPlaying(false)}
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
        </div>

        <div className="flex items-center gap-2">
          {cachedSrc ? (
            <span className="inline-flex items-center gap-1 text-xs font-semibold text-emerald-600">
              <CheckCircle2 className="h-3.5 w-3.5" /> 已离线缓存本套音频
            </span>
          ) : audioUrl ? (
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
