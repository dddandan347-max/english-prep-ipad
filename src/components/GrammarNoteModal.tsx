import React, { useEffect, useRef, useState } from 'react';
import { useLiveQuery } from 'dexie-react-hooks';
import { BookMarked, Compass, Scissors, StickyNote, X } from 'lucide-react';
import { db } from '@/db/database';
import { GRAMMAR_TOPIC_BY_ID, resolveGrammarTopic } from '@/services/grammarNotes';
import type { GrammarNoteRecord } from '@/types/vocab';

interface GrammarNoteModalProps {
  /** 可传内置 id（如 'attributive_clause'）、custom id（'custom_...'）、#标签或任意 cl.role 名称 */
  topicIdOrRole: string;
  contextSentence?: string;
  onClose: () => void;
  onOpenFullNotebook?: (initialGrammarId?: string) => void;
}

const CORE_TRUNK_GUIDE = {
  title: '核心主干识别（主谓宾 / 主系表）',
  shortTag: '核心主干',
  signals: [
    '剥掉句首状语、双逗号/双破折号插入语、名词后的定语与介词链后，真正剩下能独立成句的骨架',
    '核心谓语必须是有限动词（带时态/单复数/情态动词/be），而不是 -ing / -ed / to do',
  ],
  howToSplit: [
    '先在全文从左往右圈出「第一个没被从句连词或介词管辖的名词」作为主语。',
    '跳过它后面紧跟的定语从句、介词短语、同位语，找到真正与之配套的有谓语动词。',
    '顺出「谁 → 做了什么 → 对谁做（或是什么）」，其余全是修饰挂件。',
  ],
  translationRule: '主干永远是最稳的中文骨架，先确保主谓宾不翻错、不丢主语，再往上挂修饰成分。',
};

export const GrammarNoteModal: React.FC<GrammarNoteModalProps> = ({
  topicIdOrRole,
  contextSentence,
  onClose,
  onOpenFullNotebook,
}) => {
  const matchedBuiltin = resolveGrammarTopic(topicIdOrRole);
  const customOrExactRecord = useLiveQuery(
    () => db.grammarNotes.get(matchedBuiltin ? matchedBuiltin.id : topicIdOrRole),
    [matchedBuiltin?.id, topicIdOrRole]
  );

  // 如果是「核心主干」且没匹配到 14 大语法点之一，把笔记存到固定 id `'core_trunk'` 下；
  // 如果本身传的是 `'custom_...'` 则是自定义笔记；其他未知 role 名也独立存表以便沉淀。
  const isTrunkRole = !matchedBuiltin && /主干|主谓宾|主系表/.test(topicIdOrRole);
  const noteId = matchedBuiltin
    ? matchedBuiltin.id
    : customOrExactRecord?.id || (isTrunkRole ? 'core_trunk' : `role_${topicIdOrRole.trim()}`);

  const savedNote = useLiveQuery(() => db.grammarNotes.get(noteId), [noteId]);

  const [draft, setDraft] = useState('');
  const [saveState, setSaveState] = useState<'idle' | 'saving' | 'saved'>('idle');
  const timerRef = useRef<number | null>(null);

  useEffect(() => {
    setDraft(savedNote?.content || '');
    setSaveState('idle');
  }, [noteId, savedNote?.content]);

  useEffect(() => {
    return () => {
      if (timerRef.current !== null) window.clearTimeout(timerRef.current);
    };
  }, []);

  const displayTitle =
    matchedBuiltin?.title ||
    savedNote?.title ||
    (isTrunkRole ? CORE_TRUNK_GUIDE.title : topicIdOrRole);
  const displayTag =
    matchedBuiltin?.shortTag ||
    savedNote?.shortTag ||
    (isTrunkRole ? CORE_TRUNK_GUIDE.shortTag : topicIdOrRole);
  const isCustomOnly = !matchedBuiltin && !isTrunkRole;

  const persistNote = async (nextContent: string) => {
    setSaveState('saving');
    try {
      const existing = await db.grammarNotes.get(noteId);
      const record: GrammarNoteRecord = {
        id: noteId,
        isCustom: existing?.isCustom ?? isCustomOnly,
        title: existing?.title || displayTitle,
        shortTag: existing?.shortTag || displayTag,
        signals: existing?.signals,
        howToSplit: existing?.howToSplit,
        translationRule: existing?.translationRule,
        content: nextContent,
        updatedAt: Date.now(),
      };
      await db.grammarNotes.put(record);
      setSaveState('saved');
    } catch {
      setSaveState('idle');
    }
  };

  const handleChange = (nextContent: string) => {
    setDraft(nextContent);
    setSaveState('saving');
    if (timerRef.current !== null) window.clearTimeout(timerRef.current);
    timerRef.current = window.setTimeout(() => {
      timerRef.current = null;
      void persistNote(nextContent);
    }, 450);
  };

  const flushNow = () => {
    if (timerRef.current !== null) {
      window.clearTimeout(timerRef.current);
      timerRef.current = null;
      void persistNote(draft);
    }
  };

  const signals = matchedBuiltin?.signals || (isTrunkRole ? CORE_TRUNK_GUIDE.signals : []);
  const howToSplit = matchedBuiltin?.howToSplit || (isTrunkRole ? CORE_TRUNK_GUIDE.howToSplit : []);
  const translationRule =
    matchedBuiltin?.translationRule ||
    (isTrunkRole ? CORE_TRUNK_GUIDE.translationRule : savedNote?.translationRule || '');
  const builtinTopicRef = matchedBuiltin ? GRAMMAR_TOPIC_BY_ID[matchedBuiltin.id] : null;

  return (
    <div
      onClick={(e) => {
        e.stopPropagation();
        flushNow();
        onClose();
      }}
      className="fixed inset-0 z-[75] flex items-center justify-center bg-black/45 p-4 backdrop-blur-[2px]"
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="flex max-h-[88vh] w-full max-w-lg flex-col overflow-hidden rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-panel)] text-[var(--text-primary)] shadow-2xl"
      >
        {/* Header */}
        <div className="flex items-start justify-between gap-2 border-b border-[var(--border-subtle)] bg-[var(--bg-card)] px-4 py-3.5">
          <div className="min-w-0 flex-1 space-y-1">
            <div className="flex flex-wrap items-center gap-2">
              <span className="inline-flex items-center gap-1 rounded-full bg-indigo-500/15 px-2.5 py-0.5 text-[11px] font-extrabold text-indigo-700 dark:text-indigo-300">
                <BookMarked className="h-3 w-3" />
                {displayTag}
              </span>
              {matchedBuiltin && (
                <span className="rounded-full bg-stone-500/12 px-2 py-0.5 text-[10px] font-semibold text-[var(--text-secondary)]">
                  {matchedBuiltin.category}
                </span>
              )}
              {topicIdOrRole !== displayTag && (
                <span className="text-[11px] text-[var(--text-secondary)]">
                  来自：{topicIdOrRole}
                </span>
              )}
            </div>
            <h3 className="text-sm font-extrabold leading-snug">{displayTitle}</h3>
          </div>
          <button
            type="button"
            onClick={() => {
              flushNow();
              onClose();
            }}
            className="rounded-lg p-1.5 text-[var(--text-secondary)] hover:bg-stone-500/15"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {/* Body */}
        <div className="ipad-scroll flex-1 space-y-3 overflow-y-auto px-4 py-3.5 text-xs">
          {contextSentence && (
            <div className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-card)] px-3 py-2 text-[11px] leading-relaxed text-[var(--text-secondary)]">
              <span className="font-bold text-[var(--text-primary)]">当前拆解句：</span>
              {contextSentence}
            </div>
          )}

          {signals.length > 0 && (
            <div className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-card)] p-3 space-y-1.5">
              <div className="flex items-center gap-1.5 font-extrabold">
                <Compass className="h-3.5 w-3.5 text-blue-600" />
                <span>🔍 一眼识别信号</span>
              </div>
              <ul className="space-y-1 text-[var(--text-secondary)] leading-relaxed">
                {signals.map((sig, i) => (
                  <li key={i} className="flex items-start gap-1.5">
                    <span className="mt-1.5 h-1.5 w-1.5 shrink-0 rounded-full bg-blue-500" />
                    <span>{sig}</span>
                  </li>
                ))}
              </ul>
            </div>
          )}

          {howToSplit.length > 0 && (
            <div className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-card)] p-3 space-y-2">
              <div className="flex items-center gap-1.5 font-extrabold">
                <Scissors className="h-3.5 w-3.5 text-indigo-600" />
                <span>✂️ 考场拆句与抓主干步骤</span>
              </div>
              <ol className="space-y-1.5 leading-relaxed">
                {howToSplit.map((step, i) => (
                  <li key={i} className="flex items-start gap-2">
                    <span className="mt-0.5 inline-flex h-4 w-4 shrink-0 items-center justify-center rounded-full bg-indigo-500/15 font-mono text-[10px] font-bold text-indigo-700 dark:text-indigo-300">
                      {i + 1}
                    </span>
                    <span className="flex-1">{step}</span>
                  </li>
                ))}
              </ol>
            </div>
          )}

          {translationRule && (
            <div className="rounded-xl border border-emerald-500/30 bg-emerald-500/10 p-3 leading-relaxed">
              <div className="font-extrabold text-emerald-800 dark:text-emerald-200">
                ✅ 考研英一翻译套路
              </div>
              <p className="mt-1 text-emerald-950/90 dark:text-emerald-100/90">
                {translationRule}
              </p>
            </div>
          )}

          {builtinTopicRef && (
            <div className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-card)] p-3 space-y-1 leading-relaxed">
              <div className="text-[11px] font-bold text-[var(--text-secondary)]">📌 典型例句</div>
              <div className="font-semibold text-[var(--text-primary)] select-text">
                {builtinTopicRef.exampleEn}
              </div>
              <div className="text-[var(--text-secondary)]">{builtinTopicRef.exampleZh}</div>
            </div>
          )}

          {savedNote?.signals && !matchedBuiltin && (
            <div className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-card)] p-3 space-y-1">
              <div className="font-bold">识别特征 / 规则要点</div>
              <div className="whitespace-pre-wrap text-[var(--text-secondary)]">
                {savedNote.signals}
              </div>
            </div>
          )}

          {/* 个人语法笔记编辑区 */}
          <div className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-card)] p-3 space-y-2">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-1.5 font-extrabold">
                <StickyNote className="h-3.5 w-3.5 text-emerald-600" />
                <span>📝 我的「{displayTag}」语法笔记</span>
              </div>
              <span className="text-[11px] text-[var(--text-secondary)]">
                {saveState === 'saving'
                  ? '保存中…'
                  : saveState === 'saved'
                  ? '已自动保存 ✓'
                  : '自动保存 · 同步电脑'}
              </span>
            </div>
            <textarea
              value={draft}
              onChange={(e) => handleChange(e.target.value)}
              onBlur={flushNow}
              rows={4}
              placeholder={`记下你对「${displayTag}」的拆句心得、易混点或真题摘录…`}
              className="w-full resize-y rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-panel)] p-2.5 text-xs leading-relaxed text-[var(--text-primary)] focus:border-indigo-500 focus:outline-none select-text"
            />
          </div>
        </div>

        {onOpenFullNotebook && (
          <div className="flex items-center justify-end border-t border-[var(--border-subtle)] bg-[var(--bg-card)] px-4 py-2.5">
            <button
              type="button"
              onClick={() => {
                flushNow();
                onClose();
                onOpenFullNotebook(noteId);
              }}
              className="inline-flex items-center gap-1.5 rounded-xl bg-indigo-600 px-3 py-1.5 text-xs font-bold text-white shadow-xs active:scale-95"
            >
              <BookMarked className="h-3.5 w-3.5" />
              <span>打开「攻略笔记」全库</span>
            </button>
          </div>
        )}
      </div>
    </div>
  );
};
