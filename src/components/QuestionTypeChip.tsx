import React, { useEffect, useRef, useState } from 'react';
import { useLiveQuery } from 'dexie-react-hooks';
import { BookOpen, ChevronDown, ChevronUp, Pencil, RotateCcw, StickyNote, X } from 'lucide-react';
import { db } from '@/db/database';
import {
  autoDetectType,
  loadTypeOverrides,
  setTypeOverride,
  type OverrideMap,
} from '@/services/questionTypeService';
import {
  getQuestionTypeMeta,
  QUESTION_TYPE_META,
  READING_TYPE_IDS,
  type QuestionTypeId,
} from '@/services/questionTypes';
import type { SectionType } from '@/types/exam';

/** 全库纠正表，一次订阅到处用 */
export function useTypeOverrides(): OverrideMap {
  return useLiveQuery(() => loadTypeOverrides(), [], {} as OverrideMap);
}

export function resolveFrom(
  questionId: string,
  stem: string,
  sectionType: SectionType,
  overrides: OverrideMap
): { type: QuestionTypeId; auto: QuestionTypeId; overridden: boolean } {
  const auto = autoDetectType(questionId, stem, sectionType).type;
  const manual = overrides[questionId];
  return { type: manual ?? auto, auto, overridden: Boolean(manual) };
}

/** 只读徽标，用在列表 / 错题本这类地方 */
export const QuestionTypeBadge: React.FC<{
  type: QuestionTypeId;
  className?: string;
}> = ({ type, className = '' }) => {
  const meta = getQuestionTypeMeta(type);
  return (
    <span
      className={`inline-flex shrink-0 items-center rounded-full px-2 py-0.5 text-[10px] font-bold ${meta.tone} ${className}`}
    >
      {meta.label}
    </span>
  );
};

interface QuestionTypeChipProps {
  questionId: string;
  stem: string;
  sectionType: SectionType;
  overrides: OverrideMap;
}

/**
 * 题干旁的题型 chip：
 * 1) 全 14 种题型均可直接点开，查看「怎么识别 + 怎么做 + 常见坑 + 考场口诀」；
 * 2) 内置「我的本题型笔记」，输入即防抖自动落库并随 iPad⇄电脑同步；
 * 3) 阅读 9 类底部保留折叠的「改题型 / 恢复自动判定」，不占主视图。
 */
export const QuestionTypeChip: React.FC<QuestionTypeChipProps> = ({
  questionId,
  stem,
  sectionType,
  overrides,
}) => {
  const [open, setOpen] = useState(false);
  const [pickerExpanded, setPickerExpanded] = useState(false);
  const [draft, setDraft] = useState('');
  const [saveState, setSaveState] = useState<'idle' | 'saving' | 'saved'>('idle');
  const timerRef = useRef<number | null>(null);

  const { type, auto, overridden } = resolveFrom(questionId, stem, sectionType, overrides);
  const meta = getQuestionTypeMeta(type);
  const editable = READING_TYPE_IDS.includes(type) || READING_TYPE_IDS.includes(auto);

  const savedNote = useLiveQuery(() => db.questionTypeNotes.get(type), [type]);
  const hasPersonalNote = Boolean(savedNote?.content?.trim());

  useEffect(() => {
    if (!open) return;
    setDraft(savedNote?.content || '');
    setSaveState('idle');
  }, [open, type, savedNote?.content]);

  useEffect(() => {
    return () => {
      if (timerRef.current !== null) window.clearTimeout(timerRef.current);
    };
  }, []);

  const persistNote = async (nextContent: string) => {
    setSaveState('saving');
    try {
      await db.questionTypeNotes.put({
        typeId: type,
        content: nextContent,
        updatedAt: Date.now(),
      });
      setSaveState('saved');
    } catch {
      setSaveState('idle');
    }
  };

  const handleNoteChange = (nextContent: string) => {
    setDraft(nextContent);
    setSaveState('saving');
    if (timerRef.current !== null) window.clearTimeout(timerRef.current);
    timerRef.current = window.setTimeout(() => {
      timerRef.current = null;
      void persistNote(nextContent);
    }, 450);
  };

  const flushNoteNow = () => {
    if (timerRef.current !== null) {
      window.clearTimeout(timerRef.current);
      timerRef.current = null;
      void persistNote(draft);
    }
  };

  const pick = async (next: QuestionTypeId | null) => {
    await setTypeOverride(questionId, next);
    setPickerExpanded(false);
  };

  return (
    <>
      <button
        type="button"
        onClick={(e) => {
          e.stopPropagation();
          setPickerExpanded(false);
          setOpen(true);
        }}
        title={`${meta.essence}\n点开查看做题攻略与个人笔记`}
        className={`inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[11px] font-bold transition-transform active:scale-95 ${meta.tone} ${
          overridden ? 'ring-1 ring-current/40' : ''
        }`}
      >
        <span>{meta.label}</span>
        {hasPersonalNote && (
          <StickyNote className="h-2.5 w-2.5 opacity-80" aria-label="有个人笔记" />
        )}
        {overridden && <Pencil className="h-2.5 w-2.5" />}
      </button>

      {open && (
        <div
          onClick={(e) => {
            e.stopPropagation();
            flushNoteNow();
            setOpen(false);
          }}
          className="fixed inset-0 z-[70] flex items-center justify-center bg-black/40 p-4 backdrop-blur-[2px]"
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="flex max-h-[86vh] w-full max-w-lg flex-col overflow-hidden rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-panel)] text-[var(--text-primary)] shadow-2xl"
          >
            {/* Header */}
            <div className="flex items-start justify-between gap-2 border-b border-[var(--border-subtle)] bg-[var(--bg-card)] px-4 py-3.5">
              <div className="min-w-0 flex-1 space-y-1">
                <div className="flex flex-wrap items-center gap-2">
                  <span className={`rounded-full px-2.5 py-0.5 text-xs font-extrabold ${meta.tone}`}>
                    {meta.label}
                  </span>
                  <span className="text-xs font-bold text-[var(--text-primary)]">
                    题型拆解攻略 &amp; 笔记
                  </span>
                </div>
                <p className="text-xs leading-relaxed text-[var(--text-secondary)]">
                  {meta.essence}
                </p>
              </div>
              <button
                type="button"
                onClick={() => {
                  flushNoteNow();
                  setOpen(false);
                }}
                className="rounded-lg p-1.5 text-[var(--text-secondary)] hover:bg-stone-500/15"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            {/* Body */}
            <div className="ipad-scroll flex-1 space-y-3.5 overflow-y-auto px-4 py-3.5 text-xs">
              {/* 口诀 */}
              <div className="rounded-xl border border-indigo-500/25 bg-indigo-500/10 px-3 py-2 font-bold text-indigo-800 dark:text-indigo-200">
                💡 考场口诀：{meta.mantra}
              </div>

              {/* 识别信号 */}
              <div className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-card)] p-3 space-y-1.5">
                <div className="font-extrabold text-[var(--text-primary)]">🔍 一眼识别信号</div>
                <ul className="space-y-1 text-[var(--text-secondary)] leading-relaxed">
                  {meta.signals.map((sig, i) => (
                    <li key={i} className="flex items-start gap-1.5">
                      <span className="mt-1 h-1.5 w-1.5 shrink-0 rounded-full bg-blue-500" />
                      <span>{sig}</span>
                    </li>
                  ))}
                </ul>
              </div>

              {/* 分步做法 */}
              <div className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-card)] p-3 space-y-2">
                <div className="flex items-center gap-1.5 font-extrabold text-[var(--text-primary)]">
                  <BookOpen className="h-3.5 w-3.5 text-blue-600" />
                  <span>🎯 考场怎么做（按顺序）</span>
                </div>
                <ol className="space-y-1.5 leading-relaxed">
                  {meta.tactic.map((step, i) => (
                    <li key={i} className="flex items-start gap-2">
                      <span className="mt-0.5 inline-flex h-4 w-4 shrink-0 items-center justify-center rounded-full bg-blue-600/15 font-mono text-[10px] font-bold text-blue-700 dark:text-blue-300">
                        {i + 1}
                      </span>
                      <span className="flex-1 text-[var(--text-primary)]">{step}</span>
                    </li>
                  ))}
                </ol>
              </div>

              {/* 常见坑 */}
              <div className="rounded-xl border border-amber-500/30 bg-amber-500/10 p-3 leading-relaxed">
                <div className="font-extrabold text-amber-800 dark:text-amber-200">
                  ⚠️ 高频设错陷阱
                </div>
                <p className="mt-1 text-amber-900/90 dark:text-amber-100/90">{meta.trap}</p>
              </div>

              {/* 扩展速查卡（态度词库 / 因果信号 / 作文万能结构骨架等） */}
              {meta.extraCards?.map((card, cIdx) => (
                <div
                  key={cIdx}
                  className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-card)] p-3 space-y-2"
                >
                  <div className="font-extrabold text-[var(--text-primary)]">{card.title}</div>
                  <div className="space-y-1.5">
                    {card.items.map((item, iIdx) => (
                      <div
                        key={iIdx}
                        className="rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-panel)] px-2.5 py-2 leading-relaxed whitespace-pre-wrap text-[11px] select-text"
                      >
                        {item}
                      </div>
                    ))}
                  </div>
                </div>
              ))}

              {/* 个人笔记 */}
              <div className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-card)] p-3 space-y-2">
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-1.5 font-extrabold text-[var(--text-primary)]">
                    <StickyNote className="h-3.5 w-3.5 text-emerald-600" />
                    <span>📝 我的「{meta.label}」笔记</span>
                  </div>
                  <span className="text-[11px] text-[var(--text-secondary)]">
                    {saveState === 'saving'
                      ? '保存中…'
                      : saveState === 'saved'
                      ? '已自动保存 ✓'
                      : '本地自动保存 · 同步电脑'}
                  </span>
                </div>
                <textarea
                  value={draft}
                  onChange={(e) => handleNoteChange(e.target.value)}
                  onBlur={flushNoteNow}
                  rows={4}
                  placeholder={`记下你总结的「${meta.label}」专属踩坑规律、顺口溜或注意事项…`}
                  className="w-full resize-y rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-panel)] p-2.5 text-xs leading-relaxed text-[var(--text-primary)] focus:border-blue-500 focus:outline-none select-text"
                />
              </div>

              {/* 改题型折叠区（仅阅读 9 类可改） */}
              {editable && (
                <div className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-card)] overflow-hidden">
                  <button
                    type="button"
                    onClick={() => setPickerExpanded((v) => !v)}
                    className="flex w-full items-center justify-between px-3 py-2 text-left text-[11px] font-semibold text-[var(--text-secondary)] hover:bg-stone-500/10"
                  >
                    <span>
                      觉得这道题标错了？点击手动切换题型（自动判定：{getQuestionTypeMeta(auto).label}）
                    </span>
                    {pickerExpanded ? (
                      <ChevronUp className="h-3.5 w-3.5 shrink-0" />
                    ) : (
                      <ChevronDown className="h-3.5 w-3.5 shrink-0" />
                    )}
                  </button>

                  {pickerExpanded && (
                    <div className="space-y-1.5 border-t border-[var(--border-subtle)] p-2.5">
                      <div className="grid grid-cols-2 gap-1.5 sm:grid-cols-3">
                        {READING_TYPE_IDS.map((id) => {
                          const m = QUESTION_TYPE_META[id];
                          const active = id === type;
                          return (
                            <button
                              key={id}
                              type="button"
                              onClick={() => void pick(id)}
                              className={`flex items-center gap-1.5 rounded-lg border px-2 py-1.5 text-left text-[11px] font-bold active:scale-95 ${
                                active
                                  ? 'border-blue-500 bg-blue-500/12 text-blue-700 dark:text-blue-300'
                                  : 'border-[var(--border-subtle)] bg-[var(--bg-panel)]'
                              }`}
                            >
                              <span className={`rounded-full px-1.5 py-0.5 text-[10px] ${m.tone}`}>
                                {m.mark}
                              </span>
                              <span className="truncate">{m.label}</span>
                            </button>
                          );
                        })}
                      </div>
                      {overridden && (
                        <div className="flex justify-end pt-1">
                          <button
                            type="button"
                            onClick={() => void pick(null)}
                            className="inline-flex items-center gap-1 rounded-lg bg-[var(--bg-panel)] px-2.5 py-1 text-[11px] font-bold text-[var(--text-secondary)] hover:bg-stone-500/15"
                          >
                            <RotateCcw className="h-3 w-3" />
                            <span>恢复自动判定</span>
                          </button>
                        </div>
                      )}
                    </div>
                  )}
                </div>
              )}
            </div>
          </div>
        </div>
      )}
    </>
  );
};
