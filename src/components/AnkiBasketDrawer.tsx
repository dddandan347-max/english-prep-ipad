import React, { useMemo, useState } from 'react';
import { useLiveQuery } from 'dexie-react-hooks';
import {
  X,
  PackageCheck,
  Trash2,
  Send,
  Layers,
  CheckCircle2,
  Eye,
  GraduationCap,
  Volume2,
  FileText,
  Sparkles,
} from 'lucide-react';
import { db } from '@/db/database';
import {
  buildAnkiHtmlPair,
  exportBatchApkg,
  exportAnkiTextDeck,
  sendSingleCardViaAnkiUrlScheme,
} from '@/services/ankiService';
import { playSentencePronunciation } from '@/services/speechService';
import type { AnkiQueueItem } from '@/types/anki';

interface AnkiBasketDrawerProps {
  onClose: () => void;
}

export const AnkiBasketDrawer: React.FC<AnkiBasketDrawerProps> = ({ onClose }) => {
  const items = useLiveQuery(() => db.ankiQueue.orderBy('createdAt').reverse().toArray(), [], []);
  const [filterMode, setFilterMode] = useState<'pending' | 'all' | 'due'>('pending');
  const [exporting, setExporting] = useState(false);
  const [includeAudio, setIncludeAudio] = useState(false);
  const [msg, setMsg] = useState<string | null>(null);
  const [previewItem, setPreviewItem] = useState<AnkiQueueItem | null>(null);

  // #61 In-app SM-2 Flashcard Study Mode
  const [studyMode, setStudyMode] = useState(false);
  const [studyIndex, setStudyIndex] = useState(0);
  const [studyFlipped, setStudyFlipped] = useState(false);

  const now = Date.now();
  const dueItems = useMemo(
    () => (items || []).filter((x) => !x.srsDueAt || x.srsDueAt <= now),
    [items, now]
  );

  const displayList = useMemo(() => {
    const list = items || [];
    if (filterMode === 'pending') return list.filter((x) => !x.exportedToAnki);
    if (filterMode === 'due') return dueItems;
    return list;
  }, [items, filterMode, dueItems]);

  const studyDeck = dueItems.length > 0 ? dueItems : items || [];
  const activeStudyCard = studyDeck[studyIndex % Math.max(1, studyDeck.length)];

  const handleGradeSrs = async (card: AnkiQueueItem, grade: 'again' | 'hard' | 'good' | 'easy') => {
    const prevInterval = card.srsIntervalDays || 0;
    const prevEase = card.srsEase || 2.5;
    const prevReps = card.srsReps || 0;
    let nextIntervalDays = 1;
    let nextEase = prevEase;
    let nextReps = prevReps + 1;

    if (grade === 'again') {
      nextIntervalDays = 10 / (24 * 60); // 10 minutes
      nextEase = Math.max(1.3, prevEase - 0.2);
      nextReps = 0;
    } else if (grade === 'hard') {
      nextIntervalDays = Math.max(1, prevInterval ? Math.round(prevInterval * 1.2) : 1);
      nextEase = Math.max(1.3, prevEase - 0.15);
    } else if (grade === 'good') {
      nextIntervalDays = prevReps === 0 ? 1 : prevReps === 1 ? 3 : Math.max(1, Math.round(prevInterval * prevEase));
    } else {
      nextIntervalDays = Math.max(4, Math.round((prevInterval || 2) * prevEase * 1.3));
      nextEase = Math.min(3.2, prevEase + 0.15);
    }

    await db.ankiQueue.put({
      ...card,
      srsDueAt: Date.now() + Math.round(nextIntervalDays * 86400 * 1000),
      srsIntervalDays: nextIntervalDays,
      srsEase: nextEase,
      srsReps: nextReps,
    });
    setStudyFlipped(false);
    setStudyIndex((i) => i + 1);
  };

  const handleBatchApkg = async () => {
    if (!displayList.length) return;
    setExporting(true);
    setMsg(null);
    try {
      const target = displayList.slice(0, 120);
      const res = await exportBatchApkg(target, { includeAudio });
      setMsg(
        `✅ 已生成 ${res.filename}（共 ${res.count} 张真题卡${includeAudio ? '，已尝试内嵌语音' : ''}），请在 iPad 共享菜单中选择「用 Anki 打开」！`
      );
    } catch (err) {
      setMsg(`❌ 打包失败: ${err instanceof Error ? err.message : '未知错误'}`);
    } finally {
      setExporting(false);
    }
  };

  // #63 Convert vocab_context item into a cloze_sentence card
  const handleConvertToCloze = async (item: AnkiQueueItem) => {
    const sent = item.contextSentence || '';
    const targetWord = item.word || item.lemma || '';
    if (!sent || !targetWord) return;
    const escaped = targetWord.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    const clozeText = sent.replace(new RegExp(`\\b${escaped}\\b`, 'i'), (m) => `{{c1::${m}}}`);
    await db.ankiQueue.put({
      ...item,
      id: `anki_cloze_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
      kind: 'cloze_sentence',
      clozeText,
      tags: Array.from(new Set([...(item.tags || []), '语境挖空'])),
      exportedToAnki: false,
      createdAt: Date.now(),
    });
    setMsg(`🧩 已为 "${targetWord}" 新增一张「语境挖空卡」`);
  };

  const renderCardTitle = (item: AnkiQueueItem) => {
    if (item.kind === 'cloze_sentence') {
      return `🧩 挖空卡 · ${item.word || item.lemma || '语境填空'}`;
    }
    if (item.kind === 'synonym_pair') {
      return `🔄 ${item.questionStem || '同义替换对照卡'}`;
    }
    if (item.kind === 'sentence_xray') {
      return item.sentence || '长难句卡片';
    }
    return `${item.word || item.lemma} ${item.phonetic || ''}`;
  };

  const renderCardSubtitle = (item: AnkiQueueItem) => {
    if (item.kind === 'cloze_sentence') {
      return item.clozeText || '';
    }
    if (item.kind === 'synonym_pair') {
      return item.distractorTrap || '点击详情查看同义替换对照';
    }
    if (item.kind === 'sentence_xray') {
      return item.translation || '';
    }
    return `${item.contextMeaning || ''} | ${item.contextSentence || ''}`;
  };

  return (
    <div
      onClick={onClose}
      className="fixed inset-0 z-50 flex justify-end bg-black/40 backdrop-blur-[2px]"
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="flex h-full w-full max-w-lg flex-col bg-[var(--bg-panel)] text-[var(--text-primary)] shadow-2xl"
      >
        <div className="flex items-center justify-between border-b border-[var(--border-subtle)] bg-[var(--bg-card)] px-5 py-4">
          <div className="flex items-center gap-2">
            <Layers className="h-5 w-5 text-blue-600" />
            <div>
              <h3 className="text-base font-extrabold">Anki 制卡篮与抗遗忘复习</h3>
              <p className="text-xs text-[var(--text-secondary)]">
                待导出 {items?.filter((x) => !x.exportedToAnki).length || 0} 张 · 到期待复习{' '}
                {dueItems.length} 张 · 总计 {items?.length || 0} 张
              </p>
            </div>
          </div>
          <div className="flex items-center gap-1.5">
            <button
              type="button"
              onClick={() => {
                setStudyMode((s) => !s);
                setStudyIndex(0);
                setStudyFlipped(false);
              }}
              className={`inline-flex items-center gap-1 rounded-xl px-2.5 py-1.5 text-xs font-bold ${
                studyMode
                  ? 'bg-indigo-600 text-white'
                  : 'border border-indigo-500/35 bg-indigo-500/10 text-indigo-700 dark:text-indigo-300'
              }`}
            >
              <GraduationCap className="h-3.5 w-3.5" />
              <span>{studyMode ? '返回列表' : '应用内背卡'}</span>
            </button>
            <button
              type="button"
              onClick={onClose}
              className="rounded-xl p-1.5 text-[var(--text-secondary)] hover:bg-stone-500/15"
            >
              <X className="h-5 w-5" />
            </button>
          </div>
        </div>

        {/* #61 In-App SM-2 Flashcard Mode */}
        {studyMode ? (
          <div className="ipad-scroll flex-1 space-y-4 p-5 text-xs">
            {!activeStudyCard ? (
              <div className="rounded-2xl border border-dashed border-[var(--border-subtle)] p-8 text-center text-[var(--text-secondary)]">
                当前卡片篮为空，先在精读或查词弹窗点「加入 Anki」吧！
              </div>
            ) : (
              <div className="space-y-4">
                <div className="flex items-center justify-between text-[11px] font-bold text-[var(--text-secondary)]">
                  <span>
                    进度 {(studyIndex % studyDeck.length) + 1} / {studyDeck.length}（待复习{' '}
                    {dueItems.length} 张）
                  </span>
                  {(activeStudyCard.word || activeStudyCard.sentence) && (
                    <button
                      type="button"
                      onClick={() =>
                        void playSentencePronunciation(
                          activeStudyCard.word || activeStudyCard.sentence || ''
                        )
                      }
                      className="inline-flex items-center gap-1 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-card)] px-2 py-1"
                    >
                      <Volume2 className="h-3.5 w-3.5 text-blue-600" /> 朗读
                    </button>
                  )}
                </div>

                {(() => {
                  const { frontHtml, backHtml } = buildAnkiHtmlPair(activeStudyCard);
                  return (
                    <div className="rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-card)] p-4 space-y-3 shadow-xs">
                      <div
                        className="prose prose-sm max-w-none leading-relaxed dark:prose-invert"
                        dangerouslySetInnerHTML={{ __html: frontHtml }}
                      />
                      {!studyFlipped ? (
                        <button
                          type="button"
                          onClick={() => setStudyFlipped(true)}
                          className="w-full rounded-xl bg-blue-600 py-2.5 text-xs font-bold text-white shadow-xs active:scale-95"
                        >
                          点击显示答案与真题精解
                        </button>
                      ) : (
                        <>
                          <div className="border-t border-[var(--border-subtle)] pt-3">
                            <div
                              className="prose prose-sm max-w-none leading-relaxed dark:prose-invert"
                              dangerouslySetInnerHTML={{ __html: backHtml }}
                            />
                          </div>
                          <div className="grid grid-cols-4 gap-2 pt-2">
                            <button
                              type="button"
                              onClick={() => void handleGradeSrs(activeStudyCard, 'again')}
                              className="rounded-xl bg-rose-500/15 py-2 font-bold text-rose-700 dark:text-rose-300"
                            >
                              忘记 (10m)
                            </button>
                            <button
                              type="button"
                              onClick={() => void handleGradeSrs(activeStudyCard, 'hard')}
                              className="rounded-xl bg-amber-500/15 py-2 font-bold text-amber-800 dark:text-amber-300"
                            >
                              模糊 (1d)
                            </button>
                            <button
                              type="button"
                              onClick={() => void handleGradeSrs(activeStudyCard, 'good')}
                              className="rounded-xl bg-emerald-500/15 py-2 font-bold text-emerald-700 dark:text-emerald-300"
                            >
                              认识 (3d)
                            </button>
                            <button
                              type="button"
                              onClick={() => void handleGradeSrs(activeStudyCard, 'easy')}
                              className="rounded-xl bg-blue-500/15 py-2 font-bold text-blue-700 dark:text-blue-300"
                            >
                              极易 (7d+)
                            </button>
                          </div>
                        </>
                      )}
                    </div>
                  );
                })()}
              </div>
            )}
          </div>
        ) : (
          <>
            {/* Top Controls & Export Channels */}
            <div className="space-y-2.5 border-b border-[var(--border-subtle)] px-5 py-3">
              <div className="flex items-center justify-between gap-2 text-xs">
                <div className="flex gap-1.5">
                  {[
                    { k: 'pending', label: '未导出' },
                    { k: 'due', label: `到期待背 (${dueItems.length})` },
                    { k: 'all', label: '全部历史' },
                  ].map((f) => (
                    <button
                      key={f.k}
                      type="button"
                      onClick={() => setFilterMode(f.k as typeof filterMode)}
                      className={`rounded-lg px-2.5 py-1 font-semibold ${
                        filterMode === f.k
                          ? 'bg-blue-600 text-white'
                          : 'bg-[var(--bg-card)] text-[var(--text-secondary)]'
                      }`}
                    >
                      {f.label}
                    </button>
                  ))}
                </div>

                {/* #62 Include Edge TTS audio checkbox */}
                <label className="inline-flex cursor-pointer items-center gap-1 text-[11px] font-semibold text-[var(--text-secondary)]">
                  <input
                    type="checkbox"
                    checked={includeAudio}
                    onChange={(e) => setIncludeAudio(e.target.checked)}
                    className="h-3.5 w-3.5 accent-blue-600"
                  />
                  <span>内嵌语音 MP3</span>
                </label>
              </div>

              <div className="flex flex-wrap gap-1.5">
                <button
                  type="button"
                  disabled={exporting || displayList.length === 0}
                  onClick={() => void handleBatchApkg()}
                  className="inline-flex flex-1 items-center justify-center gap-1.5 rounded-xl bg-blue-600 px-3 py-2 text-xs font-bold text-white shadow-xs disabled:opacity-50"
                >
                  <PackageCheck className="h-3.5 w-3.5" />
                  <span>{exporting ? '打包中…' : `一键导出 .apkg (${displayList.length})`}</span>
                </button>
                {/* #69 TSV & Obsidian Markdown Export */}
                <button
                  type="button"
                  disabled={displayList.length === 0}
                  onClick={() =>
                    void exportAnkiTextDeck(displayList, 'tsv').then((f) =>
                      setMsg(`✅ 已导出表格卡包：${f}`)
                    )
                  }
                  className="inline-flex items-center gap-1 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-card)] px-2.5 py-2 text-xs font-semibold disabled:opacity-50"
                >
                  <FileText className="h-3.5 w-3.5" /> TSV
                </button>
                <button
                  type="button"
                  disabled={displayList.length === 0}
                  onClick={() =>
                    void exportAnkiTextDeck(displayList, 'obsidian_md').then((f) =>
                      setMsg(`✅ 已导出 Obsidian 卡片笔记：${f}`)
                    )
                  }
                  className="inline-flex items-center gap-1 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-card)] px-2.5 py-2 text-xs font-semibold disabled:opacity-50"
                >
                  Obsidian MD
                </button>
              </div>
            </div>

            {msg && (
              <div className="mx-5 mt-3 rounded-xl bg-emerald-500/15 p-3 text-xs font-medium text-emerald-800 dark:text-emerald-300">
                {msg}
              </div>
            )}

            <div className="ipad-scroll flex-1 space-y-2.5 p-5">
              {displayList.length === 0 ? (
                <div className="rounded-2xl border border-dashed border-[var(--border-subtle)] p-8 text-center text-xs text-[var(--text-secondary)]">
                  卡片篮空空如也。阅读时轻触任意生词或点击「🔬句法X光」即可加入真题语境卡片。
                </div>
              ) : (
                displayList.map((item) => (
                  <div
                    key={item.id}
                    className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-card)] p-3 text-xs"
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div className="flex-1 space-y-1">
                        <div className="flex flex-wrap items-center gap-1.5">
                          <span className="rounded bg-blue-500/15 px-1.5 py-0.5 text-[10px] font-bold text-blue-700 dark:text-blue-300">
                            {item.deckName}
                          </span>
                          {item.isPolysemy && (
                            <span className="rounded bg-red-500/15 px-1.5 py-0.5 text-[10px] font-bold text-red-600">
                              熟词僻义
                            </span>
                          )}
                          {item.exportedToAnki && (
                            <span className="inline-flex items-center gap-0.5 text-[10px] text-emerald-600">
                              <CheckCircle2 className="h-3 w-3" /> 已导出
                            </span>
                          )}
                        </div>

                        <div className="line-clamp-2 text-sm font-bold">
                          {renderCardTitle(item)}
                        </div>
                        <div className="line-clamp-2 text-[var(--text-secondary)]">
                          {renderCardSubtitle(item)}
                        </div>
                      </div>

                      <div className="flex shrink-0 flex-wrap gap-1">
                        {/* #67 Preview Front/Back */}
                        <button
                          type="button"
                          onClick={() => setPreviewItem(item)}
                          title="预览正反面卡片效果"
                          className="rounded-lg border border-[var(--border-subtle)] p-1.5 hover:bg-stone-500/15"
                        >
                          <Eye className="h-3.5 w-3.5" />
                        </button>
                        {/* #63 Convert vocab card to Cloze card */}
                        {item.kind === 'vocab_context' && item.contextSentence && (
                          <button
                            type="button"
                            onClick={() => void handleConvertToCloze(item)}
                            title="生成真题挖空填空卡"
                            className="rounded-lg border border-[var(--border-subtle)] p-1.5 text-indigo-600 hover:bg-indigo-500/15"
                          >
                            <Sparkles className="h-3.5 w-3.5" />
                          </button>
                        )}
                        <button
                          type="button"
                          onClick={() => void sendSingleCardViaAnkiUrlScheme(item)}
                          title="直接拉起 AnkiMobile 添加此卡"
                          className="rounded-lg border border-[var(--border-subtle)] p-1.5 text-blue-600 hover:bg-blue-500/15"
                        >
                          <Send className="h-3.5 w-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={() => void db.ankiQueue.delete(item.id)}
                          title="从篮中移除"
                          className="rounded-lg border border-[var(--border-subtle)] p-1.5 text-red-500 hover:bg-red-500/15"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </button>
                      </div>
                    </div>
                  </div>
                ))
              )}
            </div>
          </>
        )}

        {/* #67 Live Front/Back Preview Modal */}
        {previewItem && (() => {
          const { frontHtml, backHtml } = buildAnkiHtmlPair(previewItem);
          return (
            <div
              onClick={() => setPreviewItem(null)}
              className="fixed inset-0 z-[60] flex items-center justify-center bg-black/55 p-4 backdrop-blur-xs"
            >
              <div
                onClick={(e) => e.stopPropagation()}
                className="max-h-[85vh] w-full max-w-md space-y-3 overflow-auto rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-panel)] p-5 text-xs shadow-2xl"
              >
                <div className="flex items-center justify-between">
                  <span className="font-extrabold">🎴 Anki 卡片正反面效果预览</span>
                  <button
                    type="button"
                    onClick={() => setPreviewItem(null)}
                    className="rounded p-1 hover:bg-stone-500/15"
                  >
                    <X className="h-4 w-4" />
                  </button>
                </div>
                <div className="rounded-xl border border-blue-500/30 bg-[var(--bg-card)] p-3 space-y-1">
                  <div className="text-[10px] font-bold uppercase text-blue-600">正面 Front</div>
                  <div dangerouslySetInnerHTML={{ __html: frontHtml }} />
                </div>
                <div className="rounded-xl border border-emerald-500/30 bg-[var(--bg-card)] p-3 space-y-1">
                  <div className="text-[10px] font-bold uppercase text-emerald-600">背面 Back</div>
                  <div dangerouslySetInnerHTML={{ __html: backHtml }} />
                </div>
              </div>
            </div>
          );
        })()}
      </div>
    </div>
  );
};
