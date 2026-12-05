import React, { useEffect, useMemo, useRef, useState } from 'react';
import { useLiveQuery } from 'dexie-react-hooks';
import {
  BookMarked,
  BookOpen,
  Plus,
  Search,
  StickyNote,
  Trash2,
  X,
} from 'lucide-react';
import { db } from '@/db/database';
import {
  getQuestionTypeMeta,
  QUESTION_TYPE_ORDER,
  READING_METHODOLOGY_OVERVIEW,
  type QuestionTypeId,
} from '@/services/questionTypes';
import {
  BUILTIN_GRAMMAR_TOPICS,
  GRAMMAR_CATEGORIES,
  GRAMMAR_TOPIC_BY_ID,
  type GrammarTopicCategory,
} from '@/services/grammarNotes';
import { GrammarTopicDetailBody } from './GrammarTopicDetailBody';
import type { GrammarNoteRecord } from '@/types/vocab';

interface StudyNotesModalProps {
  initialTab?: 'question_types' | 'grammar';
  initialItemId?: string;
  onClose: () => void;
}

export const StudyNotesModal: React.FC<StudyNotesModalProps> = ({
  initialTab = 'question_types',
  initialItemId,
  onClose,
}) => {
  const [tab, setTab] = useState<'question_types' | 'grammar'>(initialTab);
  const [search, setSearch] = useState('');
  const [grammarCatFilter, setGrammarCatFilter] = useState<'all' | GrammarTopicCategory>('all');
  const [selectedQType, setSelectedQType] = useState<QuestionTypeId | 'reading_general'>(
    initialTab === 'question_types' && initialItemId
      ? initialItemId === 'reading_general' ||
        QUESTION_TYPE_ORDER.includes(initialItemId as QuestionTypeId)
        ? (initialItemId as QuestionTypeId | 'reading_general')
        : 'reading_general'
      : 'reading_general'
  );
  const [selectedGrammarId, setSelectedGrammarId] = useState<string>(
    initialTab === 'grammar' && initialItemId
      ? initialItemId
      : BUILTIN_GRAMMAR_TOPICS[0].id
  );

  const qTypeNotes = useLiveQuery(() => db.questionTypeNotes.toArray(), [], []);
  const grammarNotes = useLiveQuery(() => db.grammarNotes.toArray(), [], []);

  const qTypeNoteMap = useMemo(() => {
    const m = new Map<string, string>();
    for (const r of qTypeNotes || []) m.set(r.typeId, r.content);
    return m;
  }, [qTypeNotes]);

  const grammarNoteMap = useMemo(() => {
    const m = new Map<string, GrammarNoteRecord>();
    for (const r of grammarNotes || []) m.set(r.id, r);
    return m;
  }, [grammarNotes]);

  const customGrammarList = useMemo(
    () =>
      (grammarNotes || [])
        .filter((g) => g.isCustom && !GRAMMAR_TOPIC_BY_ID[g.id])
        .sort((a, b) => b.updatedAt - a.updatedAt),
    [grammarNotes]
  );

  // Drafting & auto-save for QuestionType note
  const [qDraft, setQDraft] = useState('');
  const [qSaveState, setQSaveState] = useState<'idle' | 'saving' | 'saved'>('idle');
  const qTimerRef = useRef<number | null>(null);

  useEffect(() => {
    setQDraft(qTypeNoteMap.get(selectedQType) || '');
    setQSaveState('idle');
  }, [selectedQType, qTypeNoteMap]);

  // Drafting & auto-save for Grammar note (supports custom title/signals + personal content)
  const [gTitleDraft, setGTitleDraft] = useState('');
  const [gSignalsDraft, setGSignalsDraft] = useState('');
  const [gContentDraft, setGContentDraft] = useState('');
  const [gSaveState, setGSaveState] = useState<'idle' | 'saving' | 'saved'>('idle');
  const gTimerRef = useRef<number | null>(null);

  useEffect(() => {
    const rec = grammarNoteMap.get(selectedGrammarId);
    const builtin = GRAMMAR_TOPIC_BY_ID[selectedGrammarId];
    setGTitleDraft(rec?.title || builtin?.title || '未命名语法笔记');
    setGSignalsDraft(rec?.signals || '');
    setGContentDraft(rec?.content || '');
    setGSaveState('idle');
  }, [selectedGrammarId, grammarNoteMap]);

  useEffect(() => {
    return () => {
      if (qTimerRef.current !== null) window.clearTimeout(qTimerRef.current);
      if (gTimerRef.current !== null) window.clearTimeout(gTimerRef.current);
    };
  }, []);

  const persistQTypeNote = async (
    typeId: QuestionTypeId | 'reading_general',
    content: string
  ) => {
    setQSaveState('saving');
    try {
      await db.questionTypeNotes.put({ typeId, content, updatedAt: Date.now() });
      setQSaveState('saved');
    } catch {
      setQSaveState('idle');
    }
  };

  const handleQDraftChange = (val: string) => {
    setQDraft(val);
    setQSaveState('saving');
    if (qTimerRef.current !== null) window.clearTimeout(qTimerRef.current);
    const targetType = selectedQType;
    qTimerRef.current = window.setTimeout(() => {
      qTimerRef.current = null;
      void persistQTypeNote(targetType, val);
    }, 400);
  };

  const persistGrammarNote = async (
    id: string,
    next: { title?: string; signals?: string; content: string }
  ) => {
    setGSaveState('saving');
    try {
      const builtin = GRAMMAR_TOPIC_BY_ID[id];
      const existing = await db.grammarNotes.get(id);
      const isCustom = !builtin && (existing?.isCustom ?? id.startsWith('custom_'));
      await db.grammarNotes.put({
        id,
        isCustom,
        title: builtin ? builtin.title : next.title?.trim() || existing?.title || '未命名语法笔记',
        shortTag: builtin ? builtin.shortTag : existing?.shortTag || next.title?.trim()?.slice(0, 8),
        signals: builtin ? undefined : next.signals ?? existing?.signals ?? '',
        howToSplit: existing?.howToSplit,
        translationRule: existing?.translationRule,
        content: next.content,
        updatedAt: Date.now(),
      });
      setGSaveState('saved');
    } catch {
      setGSaveState('idle');
    }
  };

  const scheduleGrammarSave = (next: { title?: string; signals?: string; content: string }) => {
    setGSaveState('saving');
    if (gTimerRef.current !== null) window.clearTimeout(gTimerRef.current);
    const targetId = selectedGrammarId;
    gTimerRef.current = window.setTimeout(() => {
      gTimerRef.current = null;
      void persistGrammarNote(targetId, next);
    }, 400);
  };

  const flushAll = () => {
    if (qTimerRef.current !== null) {
      window.clearTimeout(qTimerRef.current);
      qTimerRef.current = null;
      void persistQTypeNote(selectedQType, qDraft);
    }
    if (gTimerRef.current !== null) {
      window.clearTimeout(gTimerRef.current);
      gTimerRef.current = null;
      void persistGrammarNote(selectedGrammarId, {
        title: gTitleDraft,
        signals: gSignalsDraft,
        content: gContentDraft,
      });
    }
  };

  const handleCreateCustomGrammar = async () => {
    flushAll();
    const id = `custom_${Date.now()}`;
    await db.grammarNotes.put({
      id,
      isCustom: true,
      title: '新建语法笔记',
      shortTag: '自定义',
      signals: '',
      content: '',
      updatedAt: Date.now(),
    });
    setTab('grammar');
    setSearch('');
    setSelectedGrammarId(id);
  };

  const handleDeleteCustomGrammar = async (id: string) => {
    await db.grammarNotes.delete(id);
    if (selectedGrammarId === id) {
      setSelectedGrammarId(BUILTIN_GRAMMAR_TOPICS[0].id);
    }
  };

  const qKeyword = search.trim().toLowerCase();

  const filteredQTypes = useMemo(() => {
    if (!qKeyword) return QUESTION_TYPE_ORDER;
    return QUESTION_TYPE_ORDER.filter((id) => {
      const m = getQuestionTypeMeta(id);
      const personal = qTypeNoteMap.get(id) || '';
      return `${m.label} ${m.essence} ${m.mantra} ${personal}`.toLowerCase().includes(qKeyword);
    });
  }, [qKeyword, qTypeNoteMap]);

  const filteredBuiltinGrammar = useMemo(() => {
    return BUILTIN_GRAMMAR_TOPICS.filter((t) => {
      if (grammarCatFilter !== 'all' && t.category !== grammarCatFilter) return false;
      if (!qKeyword) return true;
      const personal = grammarNoteMap.get(t.id)?.content || '';
      const subtypesText = t.subtypes.map((s) => `${s.name} ${s.pattern} ${s.note}`).join(' ');
      const pitfallsText = t.pitfalls.join(' ');
      return `${t.title} ${t.shortTag} ${t.category} ${t.coreFormula} ${subtypesText} ${pitfallsText} ${t.translationRule} ${personal}`
        .toLowerCase()
        .includes(qKeyword);
    });
  }, [qKeyword, grammarCatFilter, grammarNoteMap]);

  const filteredCustomGrammar = useMemo(() => {
    if (!qKeyword) return customGrammarList;
    return customGrammarList.filter((g) =>
      `${g.title || ''} ${g.signals || ''} ${g.content || ''}`.toLowerCase().includes(qKeyword)
    );
  }, [qKeyword, customGrammarList]);

  const activeQMeta =
    selectedQType === 'reading_general' ? null : getQuestionTypeMeta(selectedQType);
  const activeBuiltinGrammar = GRAMMAR_TOPIC_BY_ID[selectedGrammarId];
  const activeCustomGrammar = !activeBuiltinGrammar ? grammarNoteMap.get(selectedGrammarId) : undefined;

  return (
    <div
      onClick={() => {
        flushAll();
        onClose();
      }}
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/45 p-3 sm:p-5 backdrop-blur-[2px]"
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="flex h-[88vh] w-full max-w-4xl flex-col overflow-hidden rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-panel)] text-[var(--text-primary)] shadow-2xl"
      >
        {/* Top Bar */}
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[var(--border-subtle)] bg-[var(--bg-card)] px-5 py-3.5">
          <div className="flex items-center gap-2.5">
            <BookMarked className="h-5 w-5 text-indigo-600" />
            <div>
              <h3 className="text-base font-extrabold">攻略笔记 · 题型做法与语法手册</h3>
              <p className="text-[11px] text-[var(--text-secondary)]">
                系统方法论随时查，个人心得自动保存并随 iPad⇄电脑同步
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2">
            <div className="flex rounded-xl bg-[var(--bg-panel)] p-0.5 text-xs font-bold">
              <button
                type="button"
                onClick={() => {
                  flushAll();
                  setTab('question_types');
                }}
                className={`rounded-lg px-3 py-1.5 transition-colors ${
                  tab === 'question_types'
                    ? 'bg-blue-600 text-white'
                    : 'text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
                }`}
              >
                题型笔记 ({QUESTION_TYPE_ORDER.length})
              </button>
              <button
                type="button"
                onClick={() => {
                  flushAll();
                  setTab('grammar');
                }}
                className={`rounded-lg px-3 py-1.5 transition-colors ${
                  tab === 'grammar'
                    ? 'bg-indigo-600 text-white'
                    : 'text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
                }`}
              >
                语法笔记 ({BUILTIN_GRAMMAR_TOPICS.length + customGrammarList.length})
              </button>
            </div>

            <button
              type="button"
              onClick={() => {
                flushAll();
                onClose();
              }}
              className="rounded-xl p-1.5 text-[var(--text-secondary)] hover:bg-stone-500/15"
            >
              <X className="h-5 w-5" />
            </button>
          </div>
        </div>

        {/* Main 2-Pane Split */}
        <div className="flex min-h-0 flex-1 flex-col md:flex-row">
          {/* Left Navigation List */}
          <aside className="flex w-full shrink-0 flex-col border-b border-[var(--border-subtle)] bg-[var(--bg-card)]/60 md:w-72 md:border-r md:border-b-0">
            <div className="space-y-2 border-b border-[var(--border-subtle)] p-3">
              <div className="relative">
                <Search className="pointer-events-none absolute top-1/2 left-2.5 h-3.5 w-3.5 -translate-y-1/2 text-[var(--text-secondary)]" />
                <input
                  type="text"
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                  placeholder={tab === 'question_types' ? '搜题型或笔记…' : '搜语法点或笔记…'}
                  className="w-full rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-panel)] py-1.5 pr-3 pl-8 text-xs focus:border-blue-500 focus:outline-none"
                />
              </div>

              {tab === 'grammar' && (
                <>
                  <button
                    type="button"
                    onClick={() => void handleCreateCustomGrammar()}
                    className="flex w-full items-center justify-center gap-1.5 rounded-xl border border-dashed border-indigo-500/50 bg-indigo-500/10 py-1.5 text-xs font-bold text-indigo-700 hover:bg-indigo-500/20 active:scale-[0.99] dark:text-indigo-300"
                  >
                    <Plus className="h-3.5 w-3.5" />
                    <span>新建自定义语法笔记</span>
                  </button>

                  <div className="flex flex-wrap gap-1">
                    <button
                      type="button"
                      onClick={() => setGrammarCatFilter('all')}
                      className={`rounded-lg px-2 py-0.5 text-[10px] font-bold ${
                        grammarCatFilter === 'all'
                          ? 'bg-indigo-600 text-white'
                          : 'bg-[var(--bg-panel)] text-[var(--text-secondary)]'
                      }`}
                    >
                      全部
                    </button>
                    {GRAMMAR_CATEGORIES.map((cat) => (
                      <button
                        key={cat}
                        type="button"
                        onClick={() => setGrammarCatFilter(cat)}
                        className={`rounded-lg px-2 py-0.5 text-[10px] font-bold ${
                          grammarCatFilter === cat
                            ? 'bg-indigo-600 text-white'
                            : 'bg-[var(--bg-panel)] text-[var(--text-secondary)]'
                        }`}
                      >
                        {cat}
                      </button>
                    ))}
                  </div>
                </>
              )}
            </div>

            <div className="ipad-scroll flex max-h-44 flex-row gap-1.5 overflow-x-auto p-2.5 md:max-h-none md:flex-1 md:flex-col md:overflow-y-auto">
              {tab === 'question_types' ? (
                <>
                  {(!qKeyword ||
                    `${READING_METHODOLOGY_OVERVIEW.title} ${READING_METHODOLOGY_OVERVIEW.mantra} 先题后文 标点 逻辑 干扰项 ${
                      qTypeNoteMap.get('reading_general') || ''
                    }`
                      .toLowerCase()
                      .includes(qKeyword)) && (
                    <button
                      type="button"
                      onClick={() => {
                        flushAll();
                        setSelectedQType('reading_general');
                      }}
                      className={`flex shrink-0 items-center justify-between gap-2 rounded-xl border px-3 py-2 text-left text-xs transition-all md:w-full ${
                        selectedQType === 'reading_general'
                          ? 'border-blue-500 bg-blue-500/12 font-bold'
                          : 'border-indigo-500/20 bg-indigo-500/[0.06] hover:bg-indigo-500/12'
                      }`}
                    >
                      <div className="flex min-w-0 items-center gap-2">
                        <span className="shrink-0 rounded-full bg-indigo-500/15 px-2 py-0.5 text-[10px] font-bold text-indigo-700 dark:text-indigo-300">
                          总
                        </span>
                        <span className="truncate">阅读方法论总纲</span>
                      </div>
                      {Boolean(qTypeNoteMap.get('reading_general')?.trim()) && (
                        <span
                          className="h-2 w-2 shrink-0 rounded-full bg-emerald-500"
                          title="已有个人笔记"
                        />
                      )}
                    </button>
                  )}

                  {filteredQTypes.map((id) => {
                  const m = getQuestionTypeMeta(id);
                  const active = id === selectedQType;
                  const hasNote = Boolean(qTypeNoteMap.get(id)?.trim());
                  return (
                    <button
                      key={id}
                      type="button"
                      onClick={() => {
                        flushAll();
                        setSelectedQType(id);
                      }}
                      className={`flex shrink-0 items-center justify-between gap-2 rounded-xl border px-3 py-2 text-left text-xs transition-all md:w-full ${
                        active
                          ? 'border-blue-500 bg-blue-500/12 font-bold'
                          : 'border-transparent bg-[var(--bg-panel)]/70 hover:bg-[var(--bg-panel)]'
                      }`}
                    >
                      <div className="flex min-w-0 items-center gap-2">
                        <span className={`shrink-0 rounded-full px-2 py-0.5 text-[10px] font-bold ${m.tone}`}>
                          {m.mark}
                        </span>
                        <span className="truncate">{m.label}</span>
                      </div>
                      {hasNote && (
                        <span
                          className="h-2 w-2 shrink-0 rounded-full bg-emerald-500"
                          title="已有个人笔记"
                        />
                      )}
                    </button>
                  );
                })}
                </>
              ) : (
                <>
                  {filteredCustomGrammar.map((cg) => {
                    const active = cg.id === selectedGrammarId;
                    return (
                      <button
                        key={cg.id}
                        type="button"
                        onClick={() => {
                          flushAll();
                          setSelectedGrammarId(cg.id);
                        }}
                        className={`flex shrink-0 items-center justify-between gap-2 rounded-xl border px-3 py-2 text-left text-xs transition-all md:w-full ${
                          active
                            ? 'border-indigo-500 bg-indigo-500/12 font-bold'
                            : 'border-transparent bg-[var(--bg-panel)]/70 hover:bg-[var(--bg-panel)]'
                        }`}
                      >
                        <div className="min-w-0">
                          <span className="mr-1.5 rounded bg-emerald-500/15 px-1.5 py-0.5 text-[10px] font-bold text-emerald-700 dark:text-emerald-300">
                            自建
                          </span>
                          <span className="truncate">{cg.title || '未命名语法'}</span>
                        </div>
                      </button>
                    );
                  })}

                  {filteredBuiltinGrammar.map((g) => {
                    const active = g.id === selectedGrammarId;
                    const hasNote = Boolean(grammarNoteMap.get(g.id)?.content?.trim());
                    return (
                      <button
                        key={g.id}
                        type="button"
                        onClick={() => {
                          flushAll();
                          setSelectedGrammarId(g.id);
                        }}
                        className={`flex shrink-0 items-center justify-between gap-2 rounded-xl border px-3 py-2 text-left text-xs transition-all md:w-full ${
                          active
                            ? 'border-indigo-500 bg-indigo-500/12 font-bold'
                            : 'border-transparent bg-[var(--bg-panel)]/70 hover:bg-[var(--bg-panel)]'
                        }`}
                      >
                        <div className="flex min-w-0 items-center gap-2">
                          <span className="shrink-0 rounded-full bg-indigo-500/15 px-2 py-0.5 text-[10px] font-bold text-indigo-700 dark:text-indigo-300">
                            {g.shortTag}
                          </span>
                          <span className="hidden truncate text-[11px] text-[var(--text-secondary)] md:inline">
                            {g.category}
                          </span>
                        </div>
                        {hasNote && (
                          <span
                            className="h-2 w-2 shrink-0 rounded-full bg-emerald-500"
                            title="已有个人笔记"
                          />
                        )}
                      </button>
                    );
                  })}
                </>
              )}
            </div>
          </aside>

          {/* Right Detail & Editor */}
          <main className="ipad-scroll flex-1 space-y-3.5 overflow-y-auto p-4 sm:p-5 text-xs">
            {tab === 'question_types' ? (
              selectedQType === 'reading_general' || !activeQMeta ? (
                <>
                  <div className="space-y-1">
                    <div className="flex items-center gap-2">
                      <span className="rounded-full bg-indigo-500/15 px-2.5 py-0.5 text-xs font-extrabold text-indigo-700 dark:text-indigo-300">
                        阅读全流程总纲
                      </span>
                      <span className="text-[11px] text-[var(--text-secondary)]">
                        适用考研英一 &amp; 六级阅读真题
                      </span>
                    </div>
                    <h4 className="text-sm font-extrabold">{READING_METHODOLOGY_OVERVIEW.title}</h4>
                  </div>

                  <div className="rounded-xl border border-indigo-500/25 bg-indigo-500/10 px-3 py-2 font-bold text-indigo-800 dark:text-indigo-200">
                    💡 核心铁律：{READING_METHODOLOGY_OVERVIEW.mantra}
                  </div>

                  {READING_METHODOLOGY_OVERVIEW.sections.map((sec, sIdx) => (
                    <div
                      key={sIdx}
                      className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-card)] p-3.5 space-y-2"
                    >
                      <div className="font-extrabold text-[var(--text-primary)]">{sec.heading}</div>
                      <ul className="space-y-1.5 leading-relaxed text-[var(--text-secondary)]">
                        {sec.items.map((item, iIdx) => (
                          <li key={iIdx} className="flex items-start gap-2">
                            <span className="mt-1.5 h-1.5 w-1.5 shrink-0 rounded-full bg-blue-500" />
                            <span className="text-[var(--text-primary)]">{item}</span>
                          </li>
                        ))}
                      </ul>
                    </div>
                  ))}

                  <div className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-card)] p-3.5 space-y-2">
                    <div className="flex items-center justify-between">
                      <div className="flex items-center gap-1.5 font-extrabold">
                        <StickyNote className="h-3.5 w-3.5 text-emerald-600" />
                        <span>📝 我的「阅读方法论总纲」笔记</span>
                      </div>
                      <span className="text-[11px] text-[var(--text-secondary)]">
                        {qSaveState === 'saving'
                          ? '保存中…'
                          : qSaveState === 'saved'
                          ? '已自动保存 ✓'
                          : '自动保存 · 同步电脑'}
                      </span>
                    </div>
                    <textarea
                      value={qDraft}
                      onChange={(e) => handleQDraftChange(e.target.value)}
                      onBlur={flushAll}
                      rows={5}
                      placeholder="写下你的阅读做题顺序、时间分配（如每篇 ≤18 分钟）和总体复盘心得…"
                      className="w-full resize-y rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-panel)] p-2.5 text-xs leading-relaxed focus:border-blue-500 focus:outline-none select-text"
                    />
                  </div>
                </>
              ) : (
              <>
                <div className="space-y-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className={`rounded-full px-2.5 py-0.5 text-xs font-extrabold ${activeQMeta.tone}`}>
                      {activeQMeta.label}
                    </span>
                    <span className="text-[11px] text-[var(--text-secondary)]">
                      模块：{activeQMeta.module === 'reading' ? '阅读 / 听力通用' : '专项模块'}
                    </span>
                  </div>
                  <p className="text-sm font-bold text-[var(--text-primary)]">{activeQMeta.essence}</p>
                </div>

                <div className="rounded-xl border border-indigo-500/25 bg-indigo-500/10 px-3 py-2 font-bold text-indigo-800 dark:text-indigo-200">
                  💡 考场口诀：{activeQMeta.mantra}
                </div>

                <div className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-card)] p-3.5 space-y-1.5">
                  <div className="font-extrabold">🔍 一眼识别信号</div>
                  <ul className="space-y-1 text-[var(--text-secondary)] leading-relaxed">
                    {activeQMeta.signals.map((sig, i) => (
                      <li key={i} className="flex items-start gap-1.5">
                        <span className="mt-1.5 h-1.5 w-1.5 shrink-0 rounded-full bg-blue-500" />
                        <span>{sig}</span>
                      </li>
                    ))}
                  </ul>
                </div>

                <div className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-card)] p-3.5 space-y-2">
                  <div className="flex items-center gap-1.5 font-extrabold">
                    <BookOpen className="h-3.5 w-3.5 text-blue-600" />
                    <span>🎯 考场怎么做（按顺序）</span>
                  </div>
                  <ol className="space-y-1.5 leading-relaxed">
                    {activeQMeta.tactic.map((step, i) => (
                      <li key={i} className="flex items-start gap-2">
                        <span className="mt-0.5 inline-flex h-4 w-4 shrink-0 items-center justify-center rounded-full bg-blue-600/15 font-mono text-[10px] font-bold text-blue-700 dark:text-blue-300">
                          {i + 1}
                        </span>
                        <span className="flex-1">{step}</span>
                      </li>
                    ))}
                  </ol>
                </div>

                <div className="rounded-xl border border-amber-500/30 bg-amber-500/10 p-3.5 leading-relaxed">
                  <div className="font-extrabold text-amber-800 dark:text-amber-200">
                    ⚠️ 高频设错陷阱
                  </div>
                  <p className="mt-1 text-amber-900/90 dark:text-amber-100/90">{activeQMeta.trap}</p>
                </div>

                {activeQMeta.extraCards?.map((card, cIdx) => (
                  <div
                    key={cIdx}
                    className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-card)] p-3.5 space-y-2"
                  >
                    <div className="font-extrabold">{card.title}</div>
                    <div className="space-y-1.5">
                      {card.items.map((item, iIdx) => (
                        <div
                          key={iIdx}
                          className="rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-panel)] px-3 py-2 leading-relaxed whitespace-pre-wrap text-[11px] select-text"
                        >
                          {item}
                        </div>
                      ))}
                    </div>
                  </div>
                ))}

                <div className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-card)] p-3.5 space-y-2">
                  <div className="flex items-center justify-between">
                    <div className="flex items-center gap-1.5 font-extrabold">
                      <StickyNote className="h-3.5 w-3.5 text-emerald-600" />
                      <span>📝 我的「{activeQMeta.label}」笔记</span>
                    </div>
                    <span className="text-[11px] text-[var(--text-secondary)]">
                      {qSaveState === 'saving'
                        ? '保存中…'
                        : qSaveState === 'saved'
                        ? '已自动保存 ✓'
                        : '自动保存 · 同步电脑'}
                    </span>
                  </div>
                  <textarea
                    value={qDraft}
                    onChange={(e) => handleQDraftChange(e.target.value)}
                    onBlur={flushAll}
                    rows={5}
                    placeholder={`写下你在刷「${activeQMeta.label}」时总结的定位套路、易错词或心态提醒…`}
                    className="w-full resize-y rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-panel)] p-2.5 text-xs leading-relaxed focus:border-blue-500 focus:outline-none select-text"
                  />
                </div>
              </>
              )
            ) : activeBuiltinGrammar ? (
              <>
                <div className="space-y-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="rounded-full bg-indigo-500/15 px-2.5 py-0.5 text-xs font-extrabold text-indigo-700 dark:text-indigo-300">
                      #{activeBuiltinGrammar.shortTag}
                    </span>
                    <span className="rounded-full bg-stone-500/12 px-2 py-0.5 text-[10px] font-semibold text-[var(--text-secondary)]">
                      {activeBuiltinGrammar.category}
                    </span>
                  </div>
                  <h4 className="text-sm font-extrabold">{activeBuiltinGrammar.title}</h4>
                </div>

                <GrammarTopicDetailBody topic={activeBuiltinGrammar} />

                <div className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-card)] p-3.5 space-y-2">
                  <div className="flex items-center justify-between">
                    <div className="flex items-center gap-1.5 font-extrabold">
                      <StickyNote className="h-3.5 w-3.5 text-emerald-600" />
                      <span>📝 我的「{activeBuiltinGrammar.shortTag}」语法笔记</span>
                    </div>
                    <span className="text-[11px] text-[var(--text-secondary)]">
                      {gSaveState === 'saving'
                        ? '保存中…'
                        : gSaveState === 'saved'
                        ? '已自动保存 ✓'
                        : '自动保存 · 同步电脑'}
                    </span>
                  </div>
                  <textarea
                    value={gContentDraft}
                    onChange={(e) => {
                      const val = e.target.value;
                      setGContentDraft(val);
                      scheduleGrammarSave({ content: val });
                    }}
                    onBlur={flushAll}
                    rows={5}
                    placeholder={`记下你对「${activeBuiltinGrammar.shortTag}」的理解、真题卡壳句或易错提醒…`}
                    className="w-full resize-y rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-panel)] p-2.5 text-xs leading-relaxed focus:border-indigo-500 focus:outline-none select-text"
                  />
                </div>
              </>
            ) : (
              /* Custom Grammar Entry */
              <div className="space-y-3.5">
                <div className="flex items-center justify-between gap-2">
                  <span className="rounded-full bg-emerald-500/15 px-2.5 py-0.5 text-xs font-bold text-emerald-700 dark:text-emerald-300">
                    自定义语法笔记
                  </span>
                  {activeCustomGrammar && (
                    <button
                      type="button"
                      onClick={() => void handleDeleteCustomGrammar(activeCustomGrammar.id)}
                      className="inline-flex items-center gap-1 rounded-lg bg-rose-500/10 px-2.5 py-1 text-[11px] font-bold text-rose-600 hover:bg-rose-500/20"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                      <span>删除此条</span>
                    </button>
                  )}
                </div>

                <div className="space-y-1">
                  <label className="font-bold text-[var(--text-secondary)]">语法标题</label>
                  <input
                    type="text"
                    value={gTitleDraft}
                    onChange={(e) => {
                      const val = e.target.value;
                      setGTitleDraft(val);
                      scheduleGrammarSave({
                        title: val,
                        signals: gSignalsDraft,
                        content: gContentDraft,
                      });
                    }}
                    onBlur={flushAll}
                    placeholder="例如：there be 变形句型 / what 引导定语还是名从辨析"
                    className="w-full rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-card)] px-3 py-2 text-sm font-bold focus:border-indigo-500 focus:outline-none"
                  />
                </div>

                <div className="space-y-1">
                  <label className="font-bold text-[var(--text-secondary)]">识别特征 / 结构公式</label>
                  <textarea
                    value={gSignalsDraft}
                    onChange={(e) => {
                      const val = e.target.value;
                      setGSignalsDraft(val);
                      scheduleGrammarSave({
                        title: gTitleDraft,
                        signals: val,
                        content: gContentDraft,
                      });
                    }}
                    onBlur={flushAll}
                    rows={3}
                    placeholder="一眼怎么认出它、主干和修饰怎么切…"
                    className="w-full resize-y rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-card)] p-2.5 text-xs leading-relaxed focus:border-indigo-500 focus:outline-none select-text"
                  />
                </div>

                <div className="space-y-1">
                  <div className="flex items-center justify-between">
                    <label className="font-bold text-[var(--text-secondary)]">
                      📝 我的笔记与真题例句
                    </label>
                    <span className="text-[11px] text-[var(--text-secondary)]">
                      {gSaveState === 'saving'
                        ? '保存中…'
                        : gSaveState === 'saved'
                        ? '已自动保存 ✓'
                        : '自动保存 · 同步电脑'}
                    </span>
                  </div>
                  <textarea
                    value={gContentDraft}
                    onChange={(e) => {
                      const val = e.target.value;
                      setGContentDraft(val);
                      scheduleGrammarSave({
                        title: gTitleDraft,
                        signals: gSignalsDraft,
                        content: val,
                      });
                    }}
                    onBlur={flushAll}
                    rows={8}
                    placeholder="贴进真题例句、翻译心得或自己容易错的地方…"
                    className="w-full resize-y rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-card)] p-2.5 text-xs leading-relaxed focus:border-indigo-500 focus:outline-none select-text"
                  />
                </div>
              </div>
            )}
          </main>
        </div>
      </div>
    </div>
  );
};
