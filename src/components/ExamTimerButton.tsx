import React, { useEffect, useState } from 'react';
import { Clock, Pause, Play } from 'lucide-react';
import { db } from '@/db/database';

interface ExamTimerButtonProps {
  attemptId: string;
  attemptStatus: string;
  initialElapsedSeconds: number;
  targetMinutes: number;
  timerPaused: boolean;
  isReviewMode: boolean;
  isCurrentPersisted: boolean;
  persistedIdsRef: React.MutableRefObject<Set<string>>;
  liveElapsedRef: React.MutableRefObject<number>;
  onTogglePause: () => void;
  onOvertime: () => void;
}

export const ExamTimerButton: React.FC<ExamTimerButtonProps> = ({
  attemptId,
  attemptStatus,
  initialElapsedSeconds,
  targetMinutes,
  timerPaused,
  isReviewMode,
  isCurrentPersisted,
  persistedIdsRef,
  liveElapsedRef,
  onTogglePause,
  onOvertime,
}) => {
  const [displaySec, setDisplaySec] = useState<number>(initialElapsedSeconds);

  useEffect(() => {
    setDisplaySec(initialElapsedSeconds);
  }, [attemptId, initialElapsedSeconds]);

  useEffect(() => {
    if (attemptStatus !== 'in_progress' || timerPaused || !isCurrentPersisted) return;
    let ticksSinceFlush = 0;
    const targetSec = targetMinutes * 60;

    const id = window.setInterval(() => {
      if (document.hidden) return;
      const next = liveElapsedRef.current + 1;
      liveElapsedRef.current = next;
      setDisplaySec(next);
      if (next > targetSec) {
        onOvertime();
      }
      ticksSinceFlush++;
      if (ticksSinceFlush >= 15) {
        ticksSinceFlush = 0;
        void db.attempts.update(attemptId, { elapsedSeconds: next });
      }
    }, 1000);

    return () => {
      window.clearInterval(id);
      if (ticksSinceFlush > 0 && persistedIdsRef.current.has(attemptId)) {
        void db.attempts.update(attemptId, { elapsedSeconds: liveElapsedRef.current });
      }
    };
  }, [attemptId, attemptStatus, timerPaused, isCurrentPersisted, targetMinutes]);

  const remainingSec = targetMinutes * 60 - displaySec;
  const elapsedClock = `${String(Math.floor(displaySec / 60)).padStart(2, '0')}:${String(displaySec % 60).padStart(2, '0')}`;

  return (
    <button
      type="button"
      disabled={isReviewMode}
      onClick={onTogglePause}
      title={isReviewMode ? '本轮用时' : timerPaused ? '点击开始计时 (快捷键 Space)' : '点击暂停计时 (快捷键 Space)'}
      className={`inline-flex items-center gap-1 rounded-lg px-2.5 py-1 font-mono text-xs font-semibold transition-colors ${
        isReviewMode
          ? 'bg-[var(--bg-card)] text-[var(--text-secondary)]'
          : remainingSec < 0
          ? 'bg-amber-500/12 text-amber-700 dark:text-amber-300'
          : timerPaused
          ? 'bg-blue-600/12 text-blue-700 ring-1 ring-blue-500/35 hover:bg-blue-600/20 dark:text-blue-300'
          : 'bg-emerald-500/10 text-emerald-700 dark:text-emerald-300'
      }`}
    >
      {isReviewMode ? (
        <Clock className="h-3.5 w-3.5" />
      ) : timerPaused ? (
        <Play className="h-3 w-3" />
      ) : (
        <Pause className="h-3 w-3" />
      )}
      <span>
        {isReviewMode
          ? elapsedClock
          : timerPaused
          ? `${displaySec === 0 && !isCurrentPersisted ? '开始 ' : '继续 '}${elapsedClock}`
          : `${elapsedClock} / ${targetMinutes}m`}
      </span>
    </button>
  );
};
