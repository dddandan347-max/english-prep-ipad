import React from 'react';
import { AlertTriangle } from 'lucide-react';
import type { ExamAttempt, ExamSection } from '@/types/exam';

interface SubmitConfirmModalProps {
  currentRound: number;
  answeredCount: number;
  totalCount: number;
  elapsedClock: string;
  activeSections: ExamSection[];
  currentAttempt: ExamAttempt;
  photoPreviews: Record<string, string>;
  onCancel: () => void;
  onConfirm: () => void;
}

export const SubmitConfirmModal: React.FC<SubmitConfirmModalProps> = ({
  currentRound,
  answeredCount,
  totalCount,
  elapsedClock,
  activeSections,
  currentAttempt,
  photoPreviews,
  onCancel,
  onConfirm,
}) => {
  const unanswered = Math.max(0, totalCount - answeredCount);

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/45 p-4 backdrop-blur-xs">
      <div className="w-full max-w-md rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-panel)] p-5 shadow-2xl space-y-4">
        <div className="flex items-start gap-3">
          <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-blue-600/15 text-blue-600">
            <AlertTriangle className="h-5 w-5" />
          </div>
          <div>
            <h3 className="text-base font-extrabold">确认交卷并进入批改精读？</h3>
            <p className="mt-1 text-xs text-[var(--text-secondary)]">
              当前为 <b>第 {currentRound} 刷</b> · 已作答{' '}
              <b>
                {answeredCount} / {totalCount}
              </b>{' '}
              题 · 用时 {elapsedClock}
            </p>
          </div>
        </div>

        {activeSections.length > 1 && (
          <div className="max-h-36 space-y-1 overflow-auto rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-card)]/60 p-2.5 text-xs">
            {activeSections.map((sec) => {
              const secDone = sec.questions.filter(
                (q) =>
                  Boolean(currentAttempt.userAnswers[q.id]?.trim()) ||
                  Boolean(photoPreviews[q.id])
              ).length;
              const secComplete = secDone === sec.questions.length;
              return (
                <div key={sec.id} className="flex items-center justify-between">
                  <span className="truncate pr-2 font-medium">{sec.title}</span>
                  <span
                    className={`shrink-0 font-mono font-bold ${
                      secComplete ? 'text-emerald-600' : 'text-amber-600'
                    }`}
                  >
                    {secDone}/{sec.questions.length}
                  </span>
                </div>
              );
            })}
          </div>
        )}

        {unanswered > 0 && (
          <div className="rounded-xl border border-amber-500/35 bg-amber-500/10 px-3 py-2 text-xs font-medium text-amber-800 dark:text-amber-200">
            ⚠️ 检测到还有 <b>{unanswered}</b> 题尚未填写答案。如果是误触交卷，可点下方「继续做题」；若已写完手写纸上也可随时撤回重改。
          </div>
        )}

        <div className="flex justify-end gap-2 pt-1">
          <button
            type="button"
            onClick={onCancel}
            className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-card)] px-4 py-2 text-xs font-semibold"
          >
            继续做题
          </button>
          <button
            type="button"
            onClick={onConfirm}
            className="rounded-xl bg-blue-600 px-4 py-2 text-xs font-bold text-white shadow-xs hover:bg-blue-700"
          >
            确认交卷批改
          </button>
        </div>
      </div>
    </div>
  );
};
