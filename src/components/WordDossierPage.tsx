import React, { useMemo, useState } from 'react';
import { useLiveQuery } from 'dexie-react-hooks';
import {
  ArrowLeft,
  Search,
  NotebookPen,
  BookMarked,
  Trash2,
  ChevronDown,
  ChevronRight,
} from 'lucide-react';
import { db } from '@/db/database';
import {
  buildLemmaSummaries,
  removeOccurrence,
  saveWordNote,
  setOccurrencePainPoint,
  updateOccurrenceSense,
  type LemmaSummary,
} from '@/services/wordDossierService';
import { detectDiscourseRole, DISCOURSE_ROLE_TONE } from '@/services/discourseRoles';
import { SenseEditor } from './SenseEditor';
import type { WordNote, WordOccurrence, WordPainPoint } from '@/types/vocab';

const PAIN_LABEL: Record<WordPainPoint, string> = {
  unknown: '不认识',
  misread: '读错',
  slow: '反应慢',
};

type FilterKey = 'all' | 'noted' | 'polysemy' | 'pain';

const FILTERS: { key: FilterKey; label: string }[] = [
  { key: 'all', label: '全部' },
  { key: 'noted', label: '有笔记' },
  { key: 'polysemy', label: '多种意思' },
  { key: 'pain', label: '卡过' },
];

interface WordDossierPageProps {
  initialQuery?: string;
  onJumpToSource?: (sourceLabel: string, paperId?: string, sectionId?: string) => void;
  onBack: () => void;
}

export const WordDossierPage: React.FC<WordDossierPageProps> = ({
  initialQuery = '',
  onJumpToSource,
  onBack,
}) => {
  const notes = useLiveQuery(() => db.wordNotes.toArray(), [], [] as WordNote[]);
  const occurrences = useLiveQuery(() => db.wordOccurrences.toArray(), [], [] as WordOccurrence[]);

  const summaries = useMemo(
    () => buildLemmaSummaries(notes || [], occurrences || []),
    [notes, occurrences]
  );

  const [query, setQuery] = useState(initialQuery);
  const [filter, setFilter] = useState<FilterKey>('all');
  const [expanded, setExpanded] = useState<string | null>(null);
  const [drafts, setDrafts] = useState<Record<string, string>>({});
  const [saveMsg, setSaveMsg] = useState<string | null>(null);

  const counts = useMemo(
    () => ({
      all: summaries.length,
      noted: summaries.filter((s) => (s.note?.note?.trim().length || 0) > 0).length,
      polysemy: summaries.filter((s) => s.senses.length >= 2).length,
      pain: summaries.filter((s) => s.painCount > 0).length,
    }),
    [summaries]
  );

  const visible = useMemo(() => {
    const q = query.trim().toLowerCase();
    return summaries.filter((item) => {
      if (filter === 'noted' && !item.note?.note?.trim()) return false;
      if (filter === 'polysemy' && item.senses.length < 2) return false;
      if (filter === 'pain' && item.painCount === 0) return false;
      if (!q) return true;
      if (item.lemma.includes(q)) return true;
      if (item.note?.note?.toLowerCase().includes(q)) return true;
      return item.senses.some((s) => s.sense.toLowerCase().includes(q));
    });
  }, [summaries, filter, query]);

  const persist = async (lemma: string) => {
    const text = drafts[lemma];
    if (text === undefined) {
      setSaveMsg('没有改动需要保存');
      return;
    }
    try {
      const rec = await saveWordNote(lemma, text);
      setSaveMsg(rec ? '已保存' : '笔记已清空');
    } catch (err) {
      setSaveMsg(`保存失败：${err instanceof Error ? err.message : String(err)}`);
    }
  };

  const toggle = (item: LemmaSummary) => {
    const next = expanded === item.lemma ? null : item.lemma;
    // 收起前先落盘：iPad 上点其它区域不一定触发 blur
    if (next === null && drafts[item.lemma] !== undefined) {
      void persist(item.lemma);
    }
    setExpanded(next);
    if (next && drafts[next] === undefined) {
      setDrafts((prev) => ({ ...prev, [next]: item.note?.note ?? '' }));
    }
  };

  return (
    <div className="flex h-full w-full flex-col safe-area-bottom">
      <header className="safe-area-top flex flex-wrap items-center justify-between gap-3 border-b border-[var(--border-subtle)] bg-[var(--bg-panel)] px-5 py-3">
        <div className="flex items-center gap-3">
          <button
            type="button"
            onClick={onBack}
            className="inline-flex items-center gap-1 rounded-xl bg-[var(--bg-card)] px-3 py-1.5 text-xs font-semibold active:scale-95"
          >
            <ArrowLeft className="h-3.5 w-3.5" />
            <span>书架</span>
          </button>
          <div>
            <h1 className="text-base font-extrabold tracking-tight">词档</h1>
            <p className="text-[11px] text-[var(--text-secondary)]">
              {counts.all} 个词 · 有笔记 {counts.noted} · 多义 {counts.polysemy} · 卡过 {counts.pain}
            </p>
          </div>
        </div>

        <div className="relative w-full max-w-xs">
          <Search className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-[var(--text-secondary)]" />
          <input
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="搜单词、笔记或义项"
            className="w-full rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-card)] py-1.5 pl-8 pr-3 text-sm outline-none focus:border-blue-500/60"
          />
        </div>
      </header>

      <div className="flex flex-wrap items-center gap-1.5 border-b border-[var(--border-subtle)] bg-[var(--bg-card)]/65 px-5 py-2">
        {FILTERS.map((f) => (
          <button
            key={f.key}
            type="button"
            onClick={() => setFilter(f.key)}
            className={`rounded-full px-3 py-1 text-xs font-semibold active:scale-95 ${
              filter === f.key
                ? 'bg-blue-600 text-white'
                : 'bg-[var(--bg-panel)] text-[var(--text-secondary)]'
            }`}
          >
            {f.label}
            <span className="ml-1 opacity-70">{counts[f.key]}</span>
          </button>
        ))}
      </div>

      <div className="ipad-scroll flex-1 overflow-y-auto px-5 py-4">
        {visible.length === 0 ? (
          <div className="mx-auto mt-16 max-w-md rounded-2xl border border-dashed border-[var(--border-subtle)] px-6 py-10 text-center">
            <BookMarked className="mx-auto mb-3 h-8 w-8 text-[var(--text-secondary)] opacity-60" />
            <p className="text-sm font-semibold">
              {summaries.length === 0 ? '词档还是空的' : '没有符合条件的词'}
            </p>
            <p className="mt-1.5 text-xs leading-relaxed text-[var(--text-secondary)]">
              阅读时点任意单词，点右上角「记入词档」——写笔记、丢进 Anki 篮也会自动记。
              这个词在这篇里的意思、以及它在文章里起的作用，都会存到这里。
            </p>
          </div>
        ) : (
          <div className="space-y-2.5">
            {visible.map((item) => {
              const role = detectDiscourseRole(item.lemma);
              const isOpen = expanded === item.lemma;
              const noteText = item.note?.note ?? '';
              return (
                <div
                  key={item.lemma}
                  className="overflow-hidden rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-card)]"
                >
                  <div
                    onClick={() => toggle(item)}
                    className="flex cursor-pointer items-start justify-between gap-3 px-4 py-3 active:bg-stone-500/5"
                  >
                    <div className="min-w-0">
                      <div className="flex flex-wrap items-baseline gap-2">
                        <span className="text-lg font-extrabold tracking-tight">{item.lemma}</span>
                        {role && (
                          <span
                            className={`rounded-full px-2 py-0.5 text-[10px] font-bold ${DISCOURSE_ROLE_TONE[role.role]}`}
                          >
                            {role.label}
                          </span>
                        )}
                        <span className="text-[10px] text-[var(--text-secondary)]">
                          {item.total > 0 ? `${item.senses.length} 种意思 · ${item.total} 次` : '仅笔记'}
                        </span>
                      </div>
                      {noteText ? (
                        <p className="mt-1 line-clamp-2 text-xs leading-relaxed text-[var(--text-secondary)]">
                          {noteText}
                        </p>
                      ) : (
                        <p className="mt-1 text-xs text-[var(--text-secondary)] opacity-70">
                          还没有笔记
                        </p>
                      )}
                      {item.occurrences[0] && (
                        <p className="mt-1 truncate text-[10px] text-[var(--text-secondary)]">
                          最近：{item.occurrences[0].sourceLabel}
                        </p>
                      )}
                    </div>
                    <div className="flex shrink-0 items-center gap-1 pt-1 text-[var(--text-secondary)]">
                      {item.painCount > 0 && (
                        <span className="rounded-full bg-amber-500/15 px-1.5 py-0.5 text-[10px] font-bold text-amber-700 dark:text-amber-300">
                          卡 {item.painCount}
                        </span>
                      )}
                      {isOpen ? (
                        <ChevronDown className="h-4 w-4" />
                      ) : (
                        <ChevronRight className="h-4 w-4" />
                      )}
                    </div>
                  </div>

                  {isOpen && (
                    <div className="space-y-4 border-t border-[var(--border-subtle)] px-4 py-4">
                      {role && (
                        <div className="rounded-xl border border-indigo-500/25 bg-indigo-500/[0.06] p-3">
                          <div className="mb-1 text-xs font-bold text-indigo-700 dark:text-indigo-300">
                            在文章里起什么作用
                          </div>
                          <p className="text-xs leading-relaxed">{role.effect}</p>
                          <p className="mt-1.5 rounded-lg bg-[var(--bg-card)] px-2.5 py-1.5 text-xs leading-relaxed text-[var(--text-secondary)]">
                            <span className="font-semibold text-[var(--text-primary)]">做题怎么用：</span>
                            {role.tactic}
                          </p>
                        </div>
                      )}

                      {item.senses.length > 0 ? (
                        <div>
                          <div className="mb-1.5 text-xs font-bold text-[var(--text-secondary)]">
                            我见过的 {item.senses.length} 种意思
                          </div>
                          <div className="space-y-1.5">
                            {item.senses.map((s) => (
                              <div
                                key={s.sense}
                                className="flex items-start justify-between gap-3 rounded-lg bg-[var(--bg-panel)] px-3 py-2"
                              >
                                <span className="text-sm">{s.sense}</span>
                                <span className="shrink-0 text-[10px] text-[var(--text-secondary)]">
                                  {s.count} 次
                                </span>
                              </div>
                            ))}
                          </div>
                        </div>
                      ) : item.total > 0 ? (
                        <div className="rounded-xl border border-dashed border-amber-500/40 bg-amber-500/[0.06] px-3 py-2.5 text-xs leading-relaxed text-[var(--text-secondary)]">
                          记了 {item.total} 条语境，但都没写这一句的词义，还分不出同词多义。
                          在下面的语境实例里补一句就行。
                        </div>
                      ) : null}

                      <div>
                        <div className="mb-1.5 flex items-center justify-between">
                          <span className="inline-flex items-center gap-1 text-xs font-bold text-[var(--text-secondary)]">
                            <NotebookPen className="h-3.5 w-3.5" />
                            我的笔记
                          </span>
                          <span className="text-[10px] text-[var(--text-secondary)]">
                            {saveMsg || (item.note ? `更新于 ${new Date(item.note.updatedAt).toLocaleDateString()}` : '点「保存笔记」保存')}
                          </span>
                        </div>
                        <textarea
                          value={drafts[item.lemma] ?? noteText}
                          onChange={(e) =>
                            setDrafts((prev) => ({ ...prev, [item.lemma]: e.target.value }))
                          }
                          onBlur={() => void persist(item.lemma)}
                          rows={4}
                          placeholder="用你自己的话写：总记成什么、选项里怎么设套、怎么和形近词区分……"
                          className="w-full resize-y rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-panel)] px-3 py-2 text-base leading-relaxed outline-none focus:border-blue-500/60"
                        />
                        <div className="mt-1.5 flex justify-end">
                          <button
                            type="button"
                            onClick={() => void persist(item.lemma)}
                            className="rounded-lg bg-blue-600 px-3 py-1 text-xs font-bold text-white active:scale-95"
                          >
                            保存笔记
                          </button>
                        </div>
                      </div>

                      <div>
                        <div className="mb-1.5 text-xs font-bold text-[var(--text-secondary)]">
                          语境实例（{item.occurrences.length}）
                        </div>
                        {item.occurrences.length === 0 ? (
                          <p className="text-xs text-[var(--text-secondary)] opacity-70">
                            还没有语境实例。
                          </p>
                        ) : (
                          <div className="space-y-2">
                            {item.occurrences.map((occ) => (
                              <div
                                key={occ.id}
                                className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-panel)] p-2.5 text-xs leading-relaxed"
                              >
                                <div className="mb-1 flex items-center gap-1.5">
                                  {onJumpToSource ? (
                                    <button
                                      type="button"
                                      onClick={() => onJumpToSource(occ.sourceLabel, occ.paperId, occ.sectionId)}
                                      title="点击跳回该外刊或真题原句"
                                      className="rounded bg-blue-500/15 px-1.5 py-0.5 font-semibold text-blue-700 hover:bg-blue-500/25 hover:underline dark:text-blue-300"
                                    >
                                      {occ.sourceLabel} ↗
                                    </button>
                                  ) : (
                                    <span className="rounded bg-blue-500/15 px-1.5 py-0.5 font-semibold text-blue-700 dark:text-blue-300">
                                      {occ.sourceLabel}
                                    </span>
                                  )}
                                  <button
                                    type="button"
                                    onClick={() => void removeOccurrence(occ.id)}
                                    className="ml-auto rounded p-1 text-[var(--text-secondary)] hover:bg-red-500/10 hover:text-red-600"
                                  >
                                    <Trash2 className="h-3.5 w-3.5" />
                                  </button>
                                </div>
                                <div>{occ.sentence}</div>
                                {occ.sense ? (
                                  <div className="mt-1 font-semibold text-amber-700 dark:text-amber-300">
                                    本句义：{occ.sense}
                                  </div>
                                ) : (
                                  <div className="mt-1">
                                    <SenseEditor
                                      value={occ.sense}
                                      placeholder="补一句本句义，词档才能把同词多义分开"
                                      onCommit={(v) => updateOccurrenceSense(occ.id, v)}
                                    />
                                  </div>
                                )}
                                <div className="mt-1.5 flex flex-wrap items-center gap-1.5">
                                  <span className="text-[10px] text-[var(--text-secondary)]">
                                    当时卡在：
                                  </span>
                                  {(Object.keys(PAIN_LABEL) as WordPainPoint[]).map((p) => (
                                    <button
                                      key={p}
                                      type="button"
                                      onClick={() =>
                                        void setOccurrencePainPoint(
                                          occ.id,
                                          occ.painPoint === p ? undefined : p
                                        )
                                      }
                                      className={`rounded-full px-2 py-0.5 text-[10px] font-semibold ${
                                        occ.painPoint === p
                                          ? 'bg-amber-500/20 text-amber-800 dark:text-amber-300'
                                          : 'bg-stone-500/10 text-[var(--text-secondary)]'
                                      }`}
                                    >
                                      {PAIN_LABEL[p]}
                                    </button>
                                  ))}
                                </div>
                              </div>
                            ))}
                          </div>
                        )}
                      </div>
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
};
