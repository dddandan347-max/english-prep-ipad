import React, { useMemo, useState } from 'react';
import { useLiveQuery } from 'dexie-react-hooks';
import {
  ArrowLeft,
  BookOpen,
  ChevronDown,
  ChevronUp,
  Eye,
  EyeOff,
  Plus,
  Search,
  Trash2,
  Volume2,
  PenLine,
} from 'lucide-react';
import { db } from '@/db/database';
import {
  BUILTIN_WRITING_NOTES,
  WRITING_CATEGORY_LABELS,
  type WritingNoteCategory,
  type WritingReciteNote,
} from '@/data/writingNotes';
import { WritingNoteDetail } from '@/components/WritingNoteDetail';
import { playSentencePronunciation, stopAllSpeech } from '@/services/speechService';

interface WritingNotesModalProps {
  initialCategory?: 'all' | WritingNoteCategory;
  onClose: () => void;
}

const CUSTOM_PREFIX = 'writing::';

export const WritingNotesModal: React.FC<WritingNotesModalProps> = ({
  initialCategory = 'all',
  onClose,
}) => {
  const [activeCat, setActiveCat] = useState<'all' | WritingNoteCategory>(initialCategory);
  const [searchQuery, setSearchQuery] = useState('');
  const [reciteMask, setReciteMask] = useState(false);
  const [revealedSpans, setRevealedSpans] = useState<Record<string, boolean>>({});
  const [speakingId, setSpeakingId] = useState<string | null>(null);
  const [showAddForm, setShowAddForm] = useState(false);
  const [draftTitle, setDraftTitle] = useState('');
  const [draftTag, setDraftTag] = useState('个人背诵模板');
  const [draftEn, setDraftEn] = useState('');
  const [draftZh, setDraftZh] = useState('');
  const [draftTip, setDraftTip] = useState('');
  const [draftDetail, setDraftDetail] = useState('');
  const [expandAll, setExpandAll] = useState(false);
  const [detailOpen, setDetailOpen] = useState<Record<string, boolean>>({});

  const isDetailOpen = (id: string) => detailOpen[id] ?? expandAll;
  const toggleDetail = (id: string) =>
    setDetailOpen((prev) => ({ ...prev, [id]: !(prev[id] ?? expandAll) }));

  const storedCustomRows = useLiveQuery(
    () => db.grammarNotes.where('id').startsWith(CUSTOM_PREFIX).toArray(),
    [],
    []
  );

  const customNotes: WritingReciteNote[] = useMemo(() => {
    return (storedCustomRows || [])
      .slice()
      .sort((a, b) => (b.updatedAt || 0) - (a.updatedAt || 0))
      .map((row) => {
        try {
          const parsed = JSON.parse(row.content || '{}') as Partial<WritingReciteNote>;
          return {
            id: row.id,
            category: 'custom',
            title: parsed.title || '自定义作文笔记',
            tag: parsed.tag || '我的模板',
            enTemplate: parsed.enTemplate || '',
            zhMeaning: parsed.zhMeaning || '',
            usageTip: parsed.usageTip || '',
            detail: parsed.detail || '',
            source: parsed.source || '',
          };
        } catch {
          return {
            id: row.id,
            category: 'custom',
            title: '自定义作文笔记',
            tag: '我的模板',
            enTemplate: row.content || '',
            zhMeaning: '',
            usageTip: '',
          };
        }
      });
  }, [storedCustomRows]);

  const allNotes = useMemo(
    () => [...customNotes, ...BUILTIN_WRITING_NOTES],
    [customNotes]
  );

  const visibleNotes = useMemo(() => {
    const byCat = activeCat === 'all' ? allNotes : allNotes.filter((n) => n.category === activeCat);
    const q = searchQuery.trim().toLowerCase();
    if (!q) return byCat;
    return byCat.filter(
      (n) =>
        n.title.toLowerCase().includes(q) ||
        n.tag.toLowerCase().includes(q) ||
        n.enTemplate.toLowerCase().includes(q) ||
        n.zhMeaning.toLowerCase().includes(q) ||
        (n.detail || '').toLowerCase().includes(q) ||
        (n.source || '').toLowerCase().includes(q)
    );
  }, [allNotes, activeCat, searchQuery]);

  const handleSaveCustom = async () => {
    if (!draftTitle.trim() || !draftEn.trim()) return;
    const id = `${CUSTOM_PREFIX}${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
    const payload: Partial<WritingReciteNote> = {
      title: draftTitle.trim(),
      tag: draftTag.trim() || '我的模板',
      enTemplate: draftEn.trim(),
      zhMeaning: draftZh.trim(),
      usageTip: draftTip.trim(),
      detail: draftDetail.trim(),
    };
    await db.grammarNotes.put({
      id,
      content: JSON.stringify(payload),
      updatedAt: Date.now(),
    });
    setDraftTitle('');
    setDraftEn('');
    setDraftZh('');
    setDraftTip('');
    setDraftDetail('');
    setShowAddForm(false);
    setActiveCat('custom');
  };

  const handleDeleteCustom = async (id: string) => {
    await db.grammarNotes.delete(id);
  };

  const toggleSpeak = (id: string, rawText: string) => {
    if (speakingId === id) {
      stopAllSpeech();
      setSpeakingId(null);
      return;
    }
    const clean = rawText.replace(/\[\[(.*?)\]\]/g, '$1');
    setSpeakingId(id);
    void playSentencePronunciation(clean, 0.92).finally(() => {
      setSpeakingId((prev) => (prev === id ? null : prev));
    });
  };

  const renderClozeTemplate = (noteId: string, text: string) => {
    const parts = text.split(/(\[\[.*?\]\])/g);
    return parts.map((part, idx) => {
      const m = part.match(/^\[\[(.*)\]\]$/);
      if (!m) return <span key={idx}>{part}</span>;
      const phrase = m[1];
      const spanKey = `${noteId}::${idx}`;
      const isRevealed = !reciteMask || Boolean(revealedSpans[spanKey]);
      return (
        <button
          key={idx}
          type="button"
          onClick={() => {
            if (!reciteMask) return;
            setRevealedSpans((prev) => ({ ...prev, [spanKey]: !prev[spanKey] }));
          }}
          className={`mx-0.5 inline rounded px-1.5 py-0.5 font-bold transition-all ${
            isRevealed
              ? 'bg-indigo-500/15 text-indigo-800 dark:text-indigo-200'
              : 'cursor-pointer bg-amber-500/25 text-transparent ring-1 ring-amber-500/50 select-none hover:bg-amber-500/35'
          }`}
          title={reciteMask ? (isRevealed ? '点击重新遮住' : '点击揭晓高分表达') : undefined}
        >
          {phrase}
        </button>
      );
    });
  };

  return (
    <div className="fixed inset-0 z-50 flex h-full w-full flex-col bg-[var(--bg-app)] text-[var(--text-primary)] safe-area-bottom">
      {/* Full-Screen Top Header */}
      <header className="safe-area-top flex flex-wrap items-center justify-between gap-2 border-b border-[var(--border-subtle)] bg-[var(--bg-panel)] px-5 py-3">
        <div className="flex items-center gap-3">
          <button
            type="button"
            onClick={() => {
              stopAllSpeech();
              onClose();
            }}
            className="inline-flex items-center gap-1 rounded-xl bg-[var(--bg-card)] px-3 py-1.5 text-xs font-bold hover:bg-stone-500/15 active:scale-95"
          >
            <ArrowLeft className="h-4 w-4" />
            <span>返回</span>
          </button>
          <div>
            <h3 className="text-base font-extrabold">✍️ 作文高分背诵笔记本</h3>
            <p className="text-[11px] text-[var(--text-secondary)]">
              考研英一图画 / 英二图表 / 大小作文 / 六级高分句架 · 共 {visibleNotes.length} 条素材，支持挖空背诵、真人语音跟读与详解
            </p>
          </div>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => {
              setExpandAll((v) => !v);
              setDetailOpen({});
            }}
            className={`inline-flex items-center gap-1 rounded-xl px-3 py-1.5 text-xs font-bold transition-colors ${
              expandAll
                ? 'bg-indigo-600 text-white'
                : 'border border-[var(--border-subtle)] bg-[var(--bg-card)] text-[var(--text-primary)]'
            }`}
          >
            <BookOpen className="h-3.5 w-3.5" />
            <span>{expandAll ? '收起全部详解' : '展开全部详解'}</span>
          </button>
          <button
            type="button"
            onClick={() => {
              setReciteMask((v) => !v);
              setRevealedSpans({});
            }}
            className={`inline-flex items-center gap-1 rounded-xl px-3 py-1.5 text-xs font-bold transition-colors ${
              reciteMask
                ? 'bg-amber-600 text-white'
                : 'border border-[var(--border-subtle)] bg-[var(--bg-card)] text-[var(--text-primary)]'
            }`}
          >
            {reciteMask ? <EyeOff className="h-3.5 w-3.5" /> : <Eye className="h-3.5 w-3.5" />}
            <span>{reciteMask ? '背诵遮挡中（点词揭晓）' : '开启挖空背诵'}</span>
          </button>
          <button
            type="button"
            onClick={() => setShowAddForm((v) => !v)}
            className="inline-flex items-center gap-1 rounded-xl bg-indigo-600 px-3 py-1.5 text-xs font-bold text-white hover:bg-indigo-700"
          >
            <Plus className="h-3.5 w-3.5" />
            <span>记一条背诵模板</span>
          </button>
        </div>
      </header>

      {/* Category Tabs + Search */}
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[var(--border-subtle)] bg-[var(--bg-card)]/65 px-5 py-2.5">
        <div className="flex flex-wrap gap-1.5">
          {WRITING_CATEGORY_LABELS.map((c) => (
            <button
              key={c.key}
              type="button"
              onClick={() => setActiveCat(c.key)}
              className={`rounded-lg px-2.5 py-1 text-xs font-bold transition-colors ${
                activeCat === c.key
                  ? 'bg-indigo-600 text-white'
                  : 'bg-[var(--bg-panel)] text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
              }`}
            >
              {c.label}
              {c.key === 'custom' && customNotes.length > 0 ? ` (${customNotes.length})` : ''}
            </button>
          ))}
        </div>
        <div className="relative">
          <Search className="pointer-events-none absolute top-1/2 left-2.5 h-3.5 w-3.5 -translate-y-1/2 text-[var(--text-secondary)]" />
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="搜标题 / 句型 / 中文 / 详解内容…"
            className="w-56 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-panel)] py-1 pr-2.5 pl-7 text-xs focus:border-indigo-500 focus:outline-none"
          />
        </div>
      </div>

      <div className="ipad-scroll flex-1 p-5">
        <div className="mx-auto max-w-7xl space-y-4">
          {/* Custom Add Form */}
          {showAddForm && (
            <div className="space-y-2.5 rounded-2xl border border-indigo-500/35 bg-indigo-500/[0.06] p-4 text-xs">
              <div className="flex items-center gap-1.5 font-extrabold text-indigo-800 dark:text-indigo-200">
                <PenLine className="h-3.5 w-3.5" />
                <span>新增个人作文背诵笔记（用 [[双中括号]] 包住的短语会自动变成背诵遮挡空！）</span>
              </div>
              <div className="grid grid-cols-1 gap-2 sm:grid-cols-3">
                <input
                  type="text"
                  value={draftTitle}
                  onChange={(e) => setDraftTitle(e.target.value)}
                  placeholder="标题，如：英二图表万能结尾段"
                  className="sm:col-span-2 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-panel)] px-2.5 py-1.5 focus:outline-none"
                />
                <input
                  type="text"
                  value={draftTag}
                  onChange={(e) => setDraftTag(e.target.value)}
                  placeholder="标签，如：第3段"
                  className="rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-panel)] px-2.5 py-1.5 focus:outline-none"
                />
              </div>
              <textarea
                rows={3}
                value={draftEn}
                onChange={(e) => setDraftEn(e.target.value)}
                placeholder="英文模板或范文句架，例如：[[From my perspective]], we should [[attach great importance to]]..."
                className="w-full rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-panel)] px-2.5 py-1.5 focus:outline-none"
              />
              <input
                type="text"
                value={draftZh}
                onChange={(e) => setDraftZh(e.target.value)}
                placeholder="中文对照译文（可选）"
                className="w-full rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-panel)] px-2.5 py-1.5 focus:outline-none"
              />
              <input
                type="text"
                value={draftTip}
                onChange={(e) => setDraftTip(e.target.value)}
                placeholder="适用场景/注意事项（可选）"
                className="w-full rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-panel)] px-2.5 py-1.5 focus:outline-none"
              />
              <textarea
                rows={4}
                value={draftDetail}
                onChange={(e) => setDraftDetail(e.target.value)}
                placeholder="详解（可选，支持 Markdown：### 标题 / | 表格 | / > 引用 / - 列表 / ``` 英文范文 ```）"
                className="w-full rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-panel)] px-2.5 py-1.5 focus:outline-none"
              />
              <div className="flex justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setShowAddForm(false)}
                  className="rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-panel)] px-3 py-1 font-semibold"
                >
                  取消
                </button>
                <button
                  type="button"
                  onClick={() => void handleSaveCustom()}
                  className="rounded-lg bg-indigo-600 px-3 py-1 font-bold text-white"
                >
                  保存笔记
                </button>
              </div>
            </div>
          )}

          {visibleNotes.length === 0 ? (
            <div className="rounded-2xl border border-dashed border-[var(--border-subtle)] p-10 text-center text-xs text-[var(--text-secondary)]">
              暂无匹配的作文素材，点击右上角「记一条背诵模板」即可添加。
            </div>
          ) : (
            <div className="grid grid-cols-1 items-start gap-4 lg:grid-cols-2">
              {visibleNotes.map((note) => {
                const isCustom = note.id.startsWith(CUSTOM_PREFIX);
                const isSpeaking = speakingId === note.id;
                const hasDetail = Boolean(note.detail && note.detail.trim());
                const detailExpanded = hasDetail && isDetailOpen(note.id);
                return (
                  <div
                    key={note.id}
                    className="flex flex-col justify-between space-y-2.5 rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-panel)] p-4 text-xs shadow-2xs"
                  >
                    <div className="space-y-2">
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <div className="flex flex-wrap items-center gap-2">
                          <span className="rounded-md bg-indigo-500/15 px-2 py-0.5 text-[11px] font-bold text-indigo-700 dark:text-indigo-300">
                            {note.tag}
                          </span>
                          <h4 className="text-sm font-extrabold text-[var(--text-primary)]">
                            {note.title}
                          </h4>
                        </div>
                        <div className="flex items-center gap-1.5">
                          {hasDetail && (
                            <button
                              type="button"
                              onClick={() => toggleDetail(note.id)}
                              className={`inline-flex items-center gap-1 rounded-lg px-2.5 py-1 font-semibold ${
                                detailExpanded
                                  ? 'bg-indigo-600 text-white'
                                  : 'border border-indigo-500/35 bg-indigo-500/10 text-indigo-700 hover:bg-indigo-500/20 dark:text-indigo-300'
                              }`}
                              title={detailExpanded ? '收起详解' : '点开看方法论 / 范文详解'}
                            >
                              <BookOpen className="h-3.5 w-3.5" />
                              <span>{detailExpanded ? '收起详解' : '详解'}</span>
                              {detailExpanded ? (
                                <ChevronUp className="h-3 w-3" />
                              ) : (
                                <ChevronDown className="h-3 w-3" />
                              )}
                            </button>
                          )}
                          <button
                            type="button"
                            onClick={() => toggleSpeak(note.id, note.enTemplate)}
                            className={`inline-flex items-center gap-1 rounded-lg px-2.5 py-1 font-semibold ${
                              isSpeaking
                                ? 'bg-blue-600 text-white'
                                : 'bg-[var(--bg-card)] hover:bg-stone-500/15'
                            }`}
                          >
                            <Volume2 className="h-3.5 w-3.5" />
                            <span>{isSpeaking ? '停止' : '朗读背诵'}</span>
                          </button>
                          {isCustom && (
                            <button
                              type="button"
                              onClick={() => void handleDeleteCustom(note.id)}
                              className="inline-flex items-center gap-1 rounded-lg border border-rose-500/35 bg-rose-500/10 px-2 py-1 font-semibold text-rose-700 hover:bg-rose-500/20 dark:text-rose-300"
                            >
                              <Trash2 className="h-3 w-3" />
                            </button>
                          )}
                        </div>
                      </div>

                      <div className="rounded-xl bg-[var(--bg-card)]/75 p-3 font-serif text-[14px] leading-relaxed text-[var(--text-primary)] select-text">
                        {renderClozeTemplate(note.id, note.enTemplate)}
                      </div>
                    </div>

                    <div className="space-y-1">
                      {note.zhMeaning && (
                        <div className="text-[12px] leading-relaxed text-[var(--text-secondary)]">
                          <b className="text-emerald-700 dark:text-emerald-300">译：</b>
                          {note.zhMeaning}
                        </div>
                      )}

                      {note.usageTip && (
                        <div className="text-[11px] font-medium text-amber-700 dark:text-amber-300">
                          💡 用法提示：{note.usageTip}
                        </div>
                      )}
                    </div>

                    {detailExpanded && (
                      <div className="space-y-2 rounded-xl border border-indigo-500/25 bg-[var(--bg-card)]/55 p-3.5">
                        <div className="flex items-center justify-between gap-2">
                          <span className="text-[11px] font-extrabold text-indigo-700 dark:text-indigo-300">
                            📖 详解
                          </span>
                          {note.source && (
                            <span className="text-[10px] text-[var(--text-secondary)]">
                              来源：{note.source}
                            </span>
                          )}
                        </div>
                        <WritingNoteDetail text={note.detail || ''} />
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
