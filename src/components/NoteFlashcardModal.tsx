import React, { useEffect, useMemo, useState } from 'react';
import { ChevronLeft, ChevronRight, Eye, RotateCw, X } from 'lucide-react';
import { extractNoteFlashcards } from '@/services/vaultNoteTools';
import { VaultMarkdownRenderer } from './VaultMarkdownRenderer';

interface NoteFlashcardModalProps {
  title: string;
  markdown: string;
  onClose: () => void;
}

export const NoteFlashcardModal: React.FC<NoteFlashcardModalProps> = ({
  title,
  markdown,
  onClose,
}) => {
  const cards = useMemo(() => extractNoteFlashcards(markdown), [markdown]);
  const [idx, setIdx] = useState(0);
  const [flipped, setFlipped] = useState(false);
  const [knownCount, setKnownCount] = useState(0);

  const cur = cards[idx];

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
      else if (e.code === 'Space') {
        e.preventDefault();
        setFlipped((v) => !v);
      } else if (e.key === 'ArrowRight' && idx + 1 < cards.length) {
        setIdx((i) => i + 1);
        setFlipped(false);
      } else if (e.key === 'ArrowLeft' && idx > 0) {
        setIdx((i) => i - 1);
        setFlipped(false);
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [idx, cards.length, onClose]);

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/55 p-4 backdrop-blur-xs"
      onClick={onClose}
    >
      <div
        className="flex max-h-[88vh] w-full max-w-2xl flex-col rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-panel)] shadow-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between border-b border-[var(--border-subtle)] px-5 py-3.5 text-xs">
          <div>
            <h3 className="text-sm font-extrabold">🃏 笔记闪卡自测 · 《{title}》</h3>
            <p className="text-[11px] text-[var(--text-secondary)]">
              共提取 {cards.length} 张记忆卡 · 已会 {knownCount} 张 · 空格键翻面 · ←/→ 切卡
            </p>
          </div>
          <button type="button" onClick={onClose} className="rounded-lg p-1.5 hover:bg-[var(--bg-card)]">
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="ipad-scroll flex-1 p-5">
          {cards.length === 0 || !cur ? (
            <div className="rounded-2xl border border-dashed border-[var(--border-subtle)] p-8 text-center text-xs text-[var(--text-secondary)]">
              当前笔记中未发现 `==高亮==`、`**加粗重点**` 或 `&gt; [!question]` 自测块；可以先高亮几句关键定理再来抽背。
            </div>
          ) : (
            <div
              onClick={() => setFlipped((v) => !v)}
              className="min-h-[260px] cursor-pointer rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-card)]/65 p-5 transition-all hover:border-indigo-500"
            >
              <div className="mb-3 flex items-center justify-between text-[11px] text-[var(--text-secondary)]">
                <span className="rounded-md bg-indigo-500/15 px-2 py-0.5 font-bold text-indigo-700 dark:text-indigo-300">
                  {cur.tag}
                </span>
                <span className="font-mono font-bold">
                  {idx + 1} / {cards.length}
                </span>
              </div>

              <div className="text-sm leading-relaxed">
                <VaultMarkdownRenderer markdown={cur.prompt} />
              </div>

              {flipped ? (
                <div className="mt-4 border-t border-[var(--border-subtle)] pt-4">
                  <div className="mb-1 text-[11px] font-extrabold text-emerald-700 dark:text-emerald-300">
                    ✓ 参考答案 / 核心结论
                  </div>
                  <VaultMarkdownRenderer markdown={cur.answer} />
                </div>
              ) : (
                <div className="mt-8 flex items-center justify-center gap-1.5 text-xs font-semibold text-[var(--text-secondary)]">
                  <Eye className="h-4 w-4" />
                  <span>先回忆一下，点击卡片或按空格翻看答案</span>
                </div>
              )}
            </div>
          )}
        </div>

        {cards.length > 0 && (
          <div className="flex flex-wrap items-center justify-between gap-2 border-t border-[var(--border-subtle)] px-5 py-3 text-xs">
            <button
              type="button"
              disabled={idx === 0}
              onClick={() => {
                setIdx((i) => Math.max(0, i - 1));
                setFlipped(false);
              }}
              className="inline-flex items-center gap-1 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-card)] px-3 py-1.5 font-semibold disabled:opacity-40"
            >
              <ChevronLeft className="h-3.5 w-3.5" /> 上一张
            </button>

            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => setFlipped((v) => !v)}
                className="inline-flex items-center gap-1 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-card)] px-3 py-1.5 font-bold"
              >
                <RotateCw className="h-3.5 w-3.5" /> {flipped ? '合上答案' : '显示答案'}
              </button>
              <button
                type="button"
                onClick={() => {
                  setKnownCount((c) => c + 1);
                  if (idx + 1 < cards.length) {
                    setIdx((i) => i + 1);
                    setFlipped(false);
                  } else {
                    onClose();
                  }
                }}
                className="rounded-xl bg-emerald-600 px-3.5 py-1.5 font-bold text-white hover:bg-emerald-700"
              >
                记住了 · 下一张
              </button>
            </div>

            <button
              type="button"
              disabled={idx + 1 >= cards.length}
              onClick={() => {
                setIdx((i) => Math.min(cards.length - 1, i + 1));
                setFlipped(false);
              }}
              className="inline-flex items-center gap-1 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-card)] px-3 py-1.5 font-semibold disabled:opacity-40"
            >
              下一张 <ChevronRight className="h-3.5 w-3.5" />
            </button>
          </div>
        )}
      </div>
    </div>
  );
};
