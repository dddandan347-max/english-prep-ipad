import React, { useEffect, useMemo, useRef, useState } from 'react';
import { useLiveQuery } from 'dexie-react-hooks';
import {
  Volume2,
  X,
  Sparkles,
  AlertTriangle,
  Flame,
  Zap,
  BookmarkPlus,
  Check,
  ExternalLink,
  RefreshCw,
  NotebookPen,
  BookMarked,
  Trash2,
} from 'lucide-react';
import {
  lookupLocalVocab,
  preloadExamSentenceIndex,
  searchPastExamOccurrences,
} from '@/services/vocabIndexService';
import { analyzeWordMorphology } from '@/services/lemmatizer';
import { analyzeWordInContext } from '@/services/deepseekService';
import { playWordPronunciation } from '@/services/speechService';
import { SenseEditor } from './SenseEditor';
import { detectDiscourseRole, DISCOURSE_ROLE_TONE as ROLE_TONE } from '@/services/discourseRoles';
import {
  buildOccurrenceId,
  getWordNote,
  listOccurrences,
  normalizeSense,
  recordOccurrence,
  removeOccurrence,
  saveWordNote,
  setOccurrencePainPoint,
  updateOccurrenceSense,
} from '@/services/wordDossierService';
import {
  exportSingleCardApkg,
  sendSingleCardViaAnkiUrlScheme,
  upsertVocabAnkiCard,
} from '@/services/ankiService';
import { db, getAppSettings } from '@/db/database';
import { sendToKbInbox } from '@/services/kbBridgeService';
import type { ContextAiWordAnalysis, WordOccurrence, WordPainPoint } from '@/types/vocab';
import type { ExamCategory } from '@/types/exam';
import type { AnkiQueueItem } from '@/types/anki';

type TabKey = 'dict' | 'context' | 'dossier';

interface WordDetailPopoverProps {
  word: string;
  lemma: string;
  sentence: string;
  category: ExamCategory;
  sourceLabel: string; // e.g. "2023 考研英一 · Text 1"
  /** 词档需要：用来判断「这个词在这套卷的这篇里」出现过几次 */
  paperId?: string;
  sectionId?: string;
  onClose: () => void;
}

const PAIN_LABEL: Record<WordPainPoint, string> = {
  unknown: '不认识',
  misread: '读错',
  slow: '反应慢',
};

export const WordDetailPopover: React.FC<WordDetailPopoverProps> = ({
  word,
  lemma: initialLemma,
  sentence,
  category,
  sourceLabel,
  paperId,
  sectionId,
  onClose,
}) => {
  const localInfo = React.useMemo(() => lookupLocalVocab(word || initialLemma), [word, initialLemma]);
  const lemma = localInfo.lemma || initialLemma;
  const entry = localInfo.entry;

  const [examIndexRev, setExamIndexRev] = useState(0);
  useEffect(() => {
    let cancelled = false;
    void preloadExamSentenceIndex().then(() => {
      if (!cancelled) setExamIndexRev((r) => r + 1);
    });
    return () => {
      cancelled = true;
    };
  }, []);

  const pastOccurrences = React.useMemo(
    () => searchPastExamOccurrences(lemma, sentence),
    [lemma, sentence, examIndexRev]
  );

  const [aiData, setAiData] = useState<ContextAiWordAnalysis | null>(null);
  const [aiLoading, setAiLoading] = useState<boolean>(false);
  const [aiError, setAiError] = useState<string | null>(null);
  const [addedToBasket, setAddedToBasket] = useState<boolean>(false);
  const [mergedHint, setMergedHint] = useState(false);
  const [kbSaved, setKbSaved] = useState<'idle' | 'saving' | 'ok' | 'err'>('idle');

  const [tab, setTab] = useState<TabKey>('dict');
  const [noteDraft, setNoteDraft] = useState('');
  const [noteSavedAt, setNoteSavedAt] = useState<number | null>(null);
  const [recordHint, setRecordHint] = useState<string | null>(null);
  const savedTextRef = useRef('');

  const occurrences = useLiveQuery(
    () => listOccurrences(lemma),
    [lemma],
    [] as WordOccurrence[]
  );
  const occurrenceCount = occurrences?.length ?? 0;
  const currentOccurrenceId =
    paperId && sectionId ? buildOccurrenceId(lemma, paperId, sectionId, sentence) : null;
  const recordedHere = Boolean(
    currentOccurrenceId && (occurrences || []).some((o) => o.id === currentOccurrenceId)
  );

  const roleMeta = useMemo(() => detectDiscourseRole(lemma), [lemma]);

  const triggerAiAnalysis = React.useCallback(
    async (forceRefresh = false) => {
      setAiLoading(true);
      setAiError(null);
      try {
        const res = await analyzeWordInContext(word, lemma, sentence, { forceRefresh });
        setAiData(res);
      } catch (err) {
        setAiError(err instanceof Error ? err.message : 'DeepSeek 语境分析失败');
      } finally {
        setAiLoading(false);
      }
    },
    [word, lemma, sentence]
  );

  useEffect(() => {
    void playWordPronunciation(lemma);
    void triggerAiAnalysis(false);
  }, [lemma, triggerAiAnalysis]);

  useEffect(() => {
    let cancelled = false;
    setNoteSavedAt(null);
    setRecordHint(null);
    void getWordNote(lemma).then((n) => {
      if (cancelled) return;
      const text = n?.note ?? '';
      setNoteDraft(text);
      savedTextRef.current = text;
    });
    return () => {
      cancelled = true;
    };
  }, [lemma]);

  /** 当前这句能拿到的最优释义，作为语境实例的义项初值 */
  const currentSense = () =>
    (
      aiData?.contextMeaning ||
      entry?.polysemy?.examMeaning ||
      entry?.meanings?.[0]?.def ||
      ''
    ).replace(/^🎯\s*/, '');

  const writeOccurrence = async () => {
    if (!paperId || !sectionId) return null;
    return recordOccurrence({
      lemma,
      word,
      paperId,
      sectionId,
      sourceLabel,
      sentence,
      sense: currentSense(),
    });
  };

  /**
   * 静默补记：用户已经用行动表示「这个词我要记住」（写笔记、丢进 Anki 篮），
   * 就顺手把这句语境收进词档，不用再点一次「记入词档」。
   * 同一句同一个词只会落一条（id 由 lemma + 文章 + 句子哈希决定），重复调用不会堆垃圾。
   */
  const captureContext = () => {
    if (!paperId || !sectionId || recordedHere) return;
    void writeOccurrence();
  };

  const persistNote = async () => {
    if (noteDraft === savedTextRef.current) return;
    const rec = await saveWordNote(lemma, noteDraft);
    savedTextRef.current = noteDraft;
    setNoteSavedAt(rec?.updatedAt ?? Date.now());
    if (noteDraft.trim()) captureContext();
  };

  /** 关闭面板时兜底保存：iPad 上点遮罩关闭不一定会先触发 blur */
  const handleClose = () => {
    void persistNote();
    onClose();
  };

  const handleRecordOccurrence = async () => {
    if (!paperId || !sectionId) {
      setRecordHint('缺少文章信息，无法记入词档');
      return;
    }
    const res = await writeOccurrence();
    if (!res) return;
    setRecordHint(res.created ? '已记入词档' : '这条语境已在词档里，已更新释义');
    setTab('dossier');
  };

  const togglePain = async (occ: WordOccurrence, pain: WordPainPoint) => {
    await setOccurrencePainPoint(occ.id, occ.painPoint === pain ? undefined : pain);
  };

  const buildQueueItem = async (): Promise<AnkiQueueItem> => {
    const settings = await getAppSettings();
    const deckName =
      category === 'kaoyan1' ? settings.ankiKaoyanVocabDeck : settings.ankiCet6VocabDeck;
    const isPoly = Boolean(aiData?.isPolysemy || entry?.polysemy);
    const tagSafeSource = sourceLabel.replace(/\s+/g, '_').replace(/·/g, '');
    const tags = [tagSafeSource];
    if (isPoly) tags.push('熟词僻义');
    if (pastOccurrences.kaoyanCount + pastOccurrences.cet6Count >= 3) tags.push('高频重考词');

    const offlineMeanings = entry ? entry.meanings.map((m) => `${m.pos} ${m.def}`).join('；') : '';
    const aiAllMeaningsText = aiData?.allMeanings?.length
      ? aiData.allMeanings.map((m) => `${m.pos} ${m.defs.join('；')}`).join(' ｜ ')
      : '';
    const dictMeanings = offlineMeanings || aiAllMeaningsText;

    const confusablesHtml = entry?.confusables?.length
      ? entry.confusables
          .map(
            (c) =>
              `<div style="margin:3px 0;"><b>${c.word}</b> ${c.phonetic || ''} — ${c.meaning}</div>`
          )
          .join('')
      : aiData?.confusables?.length
      ? aiData.confusables
          .map(
            (c) =>
              `<div style="margin:3px 0;"><b>${c.word}</b> — ${c.meaning}${c.diff ? `（${c.diff}）` : ''}</div>`
          )
          .join('')
      : '';

    const pastExamExamplesHtml = pastOccurrences.examples.length
      ? pastOccurrences.examples
          .slice(0, 3)
          .map(
            (ex) =>
              `<div style="margin:4px 0;font-size:14px;"><span style="color:#2563eb;font-weight:600;">[${ex.sourceLabel}]</span> ${ex.sentence}</div>`
          )
          .join('')
      : '';

    return {
      id: `anki_vocab_${lemma}_${Date.now()}`,
      kind: 'vocab_context',
      deckName,
      tags,
      word,
      lemma,
      phonetic: entry?.usPhonetic || entry?.ukPhonetic || '',
      contextSentence: sentence,
      contextMeaning: aiData?.contextMeaning || entry?.polysemy?.examMeaning || dictMeanings,
      sentenceTranslation: aiData?.sentenceTranslation || '',
      isPolysemy: isPoly,
      polysemyNote:
        aiData?.polysemyNote ||
        (entry?.polysemy
          ? `熟义：${entry.polysemy.commonMeaning} → 考研常考僻义：${entry.polysemy.examMeaning}`
          : ''),
      dictMeanings,
      confusablesHtml,
      pastExamExamplesHtml,
      sourceLabel,
      exportedToAnki: false,
      createdAt: Date.now(),
    };
  };

  const morphology = analyzeWordMorphology(lemma);

  const handleAddToBasket = async () => {
    const item = await buildQueueItem();
    const res = await upsertVocabAnkiCard(item);
    setMergedHint(res.merged);
    setAddedToBasket(true);
    captureContext();
  };

  const handleDirectAnkiJump = async () => {
    const item = await buildQueueItem();
    await sendSingleCardViaAnkiUrlScheme(item);
    captureContext();
  };

  const handleSingleApkgShare = async () => {
    const item = await buildQueueItem();
    await exportSingleCardApkg(item);
    setAddedToBasket(true);
    captureContext();
  };

  const hasPolysemyWarning = Boolean(aiData?.isPolysemy || entry?.polysemy);

  const senseGroups = useMemo(() => {
    const map = new Map<string, { sense: string; count: number; sources: string[] }>();
    for (const occ of occurrences || []) {
      const key = normalizeSense(occ.sense);
      if (!key) continue;
      const hit = map.get(key);
      if (hit) {
        hit.count += 1;
        if (!hit.sources.includes(occ.sourceLabel)) hit.sources.push(occ.sourceLabel);
      } else {
        map.set(key, { sense: key, count: 1, sources: [occ.sourceLabel] });
      }
    }
    return [...map.values()].sort((a, b) => b.count - a.count);
  }, [occurrences]);

  const tabs: { key: TabKey; label: string; badge?: number }[] = [
    { key: 'dict', label: '释义' },
    { key: 'context', label: '语境', badge: occurrenceCount || undefined },
    { key: 'dossier', label: '我的档案' },
  ];

  return (
    <div
      onClick={handleClose}
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/35 p-4 backdrop-blur-[2px]"
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="flex max-h-[86vh] w-full max-w-2xl flex-col overflow-hidden rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-panel)] text-[var(--text-primary)] shadow-2xl"
      >
        {/* Header */}
        <div className="flex items-start justify-between border-b border-[var(--border-subtle)] bg-[var(--bg-card)] px-5 py-4">
          <div>
            <div className="flex flex-wrap items-baseline gap-2.5">
              <h3 className="text-2xl font-extrabold tracking-tight">{lemma}</h3>
              {word.toLowerCase() !== lemma.toLowerCase() && (
                <span className="rounded bg-stone-500/15 px-2 py-0.5 text-xs text-[var(--text-secondary)]">
                  文中词形: {word}
                </span>
              )}
              {roleMeta && (
                <span
                  className={`rounded-full px-2.5 py-0.5 text-xs font-bold ${ROLE_TONE[roleMeta.role]}`}
                >
                  {roleMeta.label}
                </span>
              )}
              {hasPolysemyWarning && (
                <span className="inline-flex items-center gap-1 rounded-full bg-red-500/15 px-2.5 py-0.5 text-xs font-bold text-red-600 dark:text-red-400">
                  <AlertTriangle className="h-3.5 w-3.5" />
                  熟词僻义高危考点
                </span>
              )}
            </div>

            <div className="mt-1.5 flex flex-wrap items-center gap-3 text-sm text-[var(--text-secondary)]">
              <button
                type="button"
                onClick={() => void playWordPronunciation(lemma, 'us')}
                className="inline-flex items-center gap-1 rounded-lg bg-blue-500/10 px-2.5 py-1 text-xs font-medium text-blue-700 active:scale-95 dark:text-blue-300"
              >
                <Volume2 className="h-3.5 w-3.5" />
                <span>美 {entry?.usPhonetic || aiData?.phonetic || '/发音/'}</span>
              </button>
              <button
                type="button"
                onClick={() => void playWordPronunciation(lemma, 'uk')}
                className="inline-flex items-center gap-1 rounded-lg bg-stone-500/10 px-2.5 py-1 text-xs font-medium active:scale-95"
              >
                <Volume2 className="h-3.5 w-3.5" />
                <span>英 {entry?.ukPhonetic || '/发音/'}</span>
              </button>

              <span className="inline-flex items-center gap-1 rounded-full bg-amber-500/15 px-2.5 py-0.5 text-xs font-semibold text-amber-700 dark:text-amber-300">
                <Flame className="h-3.5 w-3.5" />
                真题检出: 考研 {pastOccurrences.kaoyanCount} 次 · 六级 {pastOccurrences.cet6Count} 次
              </span>
              {occurrenceCount > 0 && (
                <span className="inline-flex items-center gap-1 rounded-full bg-emerald-500/15 px-2.5 py-0.5 text-xs font-semibold text-emerald-700 dark:text-emerald-300">
                  <BookMarked className="h-3.5 w-3.5" />
                  词档 {occurrenceCount} 条
                </span>
              )}
            </div>
          </div>

          <button
            type="button"
            onClick={handleClose}
            className="rounded-xl p-1.5 text-[var(--text-secondary)] hover:bg-stone-500/15"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        {/* Tabs */}
        <div className="flex items-center gap-5 border-b border-[var(--border-subtle)] bg-[var(--bg-card)] px-5 text-sm font-semibold">
          {tabs.map((t) => (
            <button
              key={t.key}
              type="button"
              onClick={() => setTab(t.key)}
              className={`-mb-px inline-flex items-center gap-1.5 border-b-2 py-2.5 ${
                tab === t.key
                  ? 'border-blue-600 text-blue-700 dark:text-blue-300'
                  : 'border-transparent text-[var(--text-secondary)]'
              }`}
            >
              {t.label}
              {typeof t.badge === 'number' && (
                <span className="rounded-full bg-blue-500/15 px-1.5 text-[10px] font-bold">
                  {t.badge}
                </span>
              )}
            </button>
          ))}
        </div>

        {/* Scrollable Content */}
        <div className="ipad-scroll flex-1 space-y-4 px-5 py-4">
          {tab === 'dict' && (
            <>
              {/* DeepSeek 词汇全义与真题考点精析 */}
              <div
                data-testid="ai-word-analysis-card"
                className="rounded-xl border border-blue-500/25 bg-blue-500/[0.06] p-3.5"
              >
                <div className="mb-2 flex flex-wrap items-center justify-between gap-2">
                  <span className="inline-flex items-center gap-1.5 text-xs font-bold text-blue-700 dark:text-blue-300">
                    <Sparkles className="h-3.5 w-3.5" />
                    DeepSeek 词汇全义与真题考点精析
                  </span>
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      data-testid="ai-word-refresh-btn"
                      disabled={aiLoading}
                      onClick={() => void triggerAiAnalysis(true)}
                      title="重新生成全义项与真题考点精析"
                      className="inline-flex items-center gap-1 rounded-lg border border-blue-500/30 bg-[var(--bg-panel)] px-2 py-1 text-xs font-semibold text-blue-700 hover:bg-blue-500/10 disabled:opacity-50 dark:text-blue-300"
                    >
                      <RefreshCw className={`h-3 w-3 ${aiLoading ? 'animate-spin' : ''}`} />
                      <span>{aiError ? '重试' : '重新精析'}</span>
                    </button>
                    <button
                      type="button"
                      disabled={!paperId || !sectionId}
                      onClick={() => void handleRecordOccurrence()}
                      className={`inline-flex items-center gap-1 rounded-lg px-2 py-1 text-xs font-bold active:scale-95 ${
                        recordedHere
                          ? 'bg-emerald-500/15 text-emerald-700 dark:text-emerald-300'
                          : 'bg-blue-600 text-white disabled:opacity-50'
                      }`}
                    >
                      <BookMarked className="h-3.5 w-3.5" />
                      {recordedHere ? '已在本篇词档' : '记入词档'}
                    </button>
                  </div>
                </div>

                {aiLoading ? (
                  <div className="animate-pulse space-y-2 py-1 text-sm text-[var(--text-secondary)]">
                    <div className="h-4 w-2/3 rounded bg-blue-400/20" />
                    <div className="h-3.5 w-full rounded bg-blue-400/15" />
                    <div className="h-3.5 w-5/6 rounded bg-blue-400/15" />
                  </div>
                ) : aiData ? (
                  <div className="space-y-3 text-sm">
                    {/* 1. 当前句中精准释义 + 熟词僻义预警 + 原句精译 */}
                    <div className="space-y-1.5">
                      <div className="text-base font-bold text-amber-700 dark:text-amber-300">
                        🎯 当前句中词义：{aiData.contextMeaning}
                      </div>
                      {aiData.polysemyNote && (
                        <div className="rounded-lg bg-red-500/10 px-2.5 py-1.5 text-xs font-medium text-red-700 dark:text-red-300">
                          ⚠️ 熟词僻义高危提示：{aiData.polysemyNote}
                        </div>
                      )}
                      {aiData.sentenceTranslation && (
                        <div className="text-xs leading-relaxed text-[var(--text-secondary)]">
                          <span className="font-semibold text-[var(--text-primary)]">原句精译：</span>
                          {aiData.sentenceTranslation}
                        </div>
                      )}
                    </div>

                    {/* 2. 全部词性与完整释义 */}
                    {aiData.allMeanings && aiData.allMeanings.length > 0 && (
                      <div
                        data-testid="ai-all-meanings"
                        className="space-y-1.5 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-panel)]/85 p-3"
                      >
                        <div className="text-xs font-extrabold text-[var(--text-primary)]">
                          📖 全部词性与完整释义
                        </div>
                        <div className="space-y-1.5 text-xs">
                          {aiData.allMeanings.map((m, idx) => (
                            <div key={idx} className="flex items-start gap-2 leading-relaxed">
                              <span className="mt-0.5 shrink-0 rounded bg-blue-500/12 px-1.5 py-0.5 font-mono text-[11px] font-bold text-blue-700 dark:text-blue-300">
                                {m.pos}
                              </span>
                              <div className="min-w-0 flex-1">
                                {m.isCurrent && (
                                  <span className="mr-1.5 inline-block rounded bg-amber-500/20 px-1.5 py-0.2 text-[10px] font-bold text-amber-800 dark:text-amber-300">
                                    本句义
                                  </span>
                                )}
                                <span className="text-[var(--text-primary)]">
                                  {m.defs.map((d, di) => (di > 0 ? `；${d}` : d)).join('')}
                                </span>
                              </div>
                            </div>
                          ))}
                        </div>
                      </div>
                    )}

                    {/* 3. 考研 / 六级核心考点 */}
                    {aiData.examPoints && aiData.examPoints.length > 0 && (
                      <div
                        data-testid="ai-exam-points"
                        className="space-y-1.5 rounded-xl border border-indigo-500/25 bg-indigo-500/[0.06] p-3"
                      >
                        <div className="text-xs font-extrabold text-indigo-700 dark:text-indigo-300">
                          🎓 考研 / 六级核心考点
                        </div>
                        <ul className="space-y-1 text-xs leading-relaxed text-[var(--text-primary)]">
                          {aiData.examPoints.map((pt, idx) => (
                            <li key={idx} className="flex gap-1.5">
                              <span className="font-bold text-indigo-600 dark:text-indigo-400">•</span>
                              <span>{pt}</span>
                            </li>
                          ))}
                        </ul>
                      </div>
                    )}

                    {/* 4. 搭配、语法与易错点 */}
                    {(aiData.grammarAndUsage ||
                      (aiData.collocations && aiData.collocations.length > 0) ||
                      aiData.pitfalls) && (
                      <div className="space-y-2 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-panel)]/70 p-3 text-xs">
                        {aiData.grammarAndUsage && (
                          <div className="leading-relaxed text-[var(--text-secondary)]">
                            <span className="font-semibold text-[var(--text-primary)]">🔗 搭配与语法：</span>
                            {aiData.grammarAndUsage}
                          </div>
                        )}
                        {aiData.collocations && aiData.collocations.length > 0 && (
                          <div className="flex flex-wrap gap-1.5">
                            {aiData.collocations.map((col, idx) => (
                              <span
                                key={idx}
                                className="rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-card)] px-2 py-1 text-[11px]"
                              >
                                <b className="text-[var(--text-primary)]">{col.phrase}</b>
                                {col.meaning && (
                                  <span className="ml-1 text-[var(--text-secondary)]">· {col.meaning}</span>
                                )}
                              </span>
                            ))}
                          </div>
                        )}
                        {aiData.pitfalls && (
                          <div className="leading-relaxed text-[var(--text-secondary)]">
                            <span className="font-semibold text-rose-700 dark:text-rose-300">
                              ⚡ 易错点拨：
                            </span>
                            {aiData.pitfalls}
                          </div>
                        )}
                      </div>
                    )}

                    {/* 5. 同义替换 & 同根词族 */}
                    {((aiData.synonyms && aiData.synonyms.length > 0) ||
                      (aiData.wordFamily && aiData.wordFamily.length > 0)) && (
                      <div className="space-y-1.5 text-xs">
                        {aiData.synonyms && aiData.synonyms.length > 0 && (
                          <div className="flex flex-wrap items-center gap-1.5">
                            <span className="font-bold text-[var(--text-secondary)]">🔄 阅读同义替换：</span>
                            {aiData.synonyms.map((syn, idx) => (
                              <span
                                key={idx}
                                className="rounded-md bg-emerald-500/12 px-2 py-0.5 text-[11px] font-medium text-emerald-800 dark:text-emerald-300"
                              >
                                {syn}
                              </span>
                            ))}
                          </div>
                        )}
                        {aiData.wordFamily && aiData.wordFamily.length > 0 && (
                          <div className="flex flex-wrap items-center gap-1.5">
                            <span className="font-bold text-[var(--text-secondary)]">🌱 同根词族：</span>
                            {aiData.wordFamily.map((wf, idx) => (
                              <span
                                key={idx}
                                className="rounded-md border border-[var(--border-subtle)] bg-[var(--bg-panel)] px-2 py-0.5 text-[11px]"
                              >
                                {wf}
                              </span>
                            ))}
                          </div>
                        )}
                      </div>
                    )}

                    {/* 6. 易混词 / 形近词辨析 */}
                    {aiData.confusables && aiData.confusables.length > 0 && (
                      <div className="space-y-1.5">
                        <div className="text-xs font-extrabold text-[var(--text-secondary)]">
                          ⚖️ 易混词 / 形近词辨析
                        </div>
                        <div className="grid grid-cols-1 gap-1.5 sm:grid-cols-2">
                          {aiData.confusables.map((c, idx) => (
                            <div
                              key={idx}
                              className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-panel)] px-2.5 py-2 text-xs"
                            >
                              <div className="font-bold text-indigo-700 dark:text-indigo-300">{c.word}</div>
                              {c.meaning && <div className="text-[var(--text-primary)]">{c.meaning}</div>}
                              {c.diff && (
                                <div className="mt-0.5 text-[11px] text-amber-700 dark:text-amber-300">
                                  {c.diff}
                                </div>
                              )}
                            </div>
                          ))}
                        </div>
                      </div>
                    )}
                  </div>
                ) : (
                  <div className="text-xs text-[var(--text-secondary)]">
                    {aiError || '配置 DeepSeek API Key 后自动显示当前真题原句专属语境义、全部词性与真题考点精析'}
                  </div>
                )}

                {recordHint && (
                  <div className="mt-2 text-xs font-semibold text-emerald-700 dark:text-emerald-300">
                    {recordHint}
                  </div>
                )}
              </div>

              {/* 词根词缀 */}
              {morphology && (
                <div className="flex flex-wrap items-center gap-1.5 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-card)]/70 px-3 py-2 text-xs">
                  <span className="font-bold text-[var(--text-secondary)]">🔬 词根词缀拆解：</span>
                  {morphology.prefix && (
                    <span className="rounded bg-amber-500/15 px-2 py-0.5 font-semibold text-amber-800 dark:text-amber-200">
                      {morphology.prefix.part} ({morphology.prefix.meaning})
                    </span>
                  )}
                  <span className="rounded bg-blue-500/15 px-2 py-0.5 font-mono font-bold text-blue-700 dark:text-blue-300">
                    {morphology.stem}
                  </span>
                  {morphology.suffix && (
                    <span className="rounded bg-purple-500/15 px-2 py-0.5 font-semibold text-purple-700 dark:text-purple-300">
                      {morphology.suffix.part} ({morphology.suffix.meaning})
                    </span>
                  )}
                </div>
              )}

              {/* 大纲核心释义 */}
              {entry && (
                <div className="space-y-2">
                  <h4 className="text-xs font-bold tracking-wider text-[var(--text-secondary)] uppercase">
                    📚 大纲核心释义（离线秒查）
                  </h4>
                  <div className="space-y-1 text-sm">
                    {entry.meanings.map((m, idx) => (
                      <div key={idx} className="flex gap-2">
                        <span className="w-10 shrink-0 font-mono text-xs font-bold text-blue-600 dark:text-blue-400">
                          {m.pos}
                        </span>
                        <span>{m.def}</span>
                      </div>
                    ))}
                  </div>

                  {entry.polysemy && !aiData?.polysemyNote && (
                    <div className="mt-2 rounded-xl border border-red-400/30 bg-red-500/10 p-3 text-xs">
                      <div className="font-bold text-red-600 dark:text-red-400">
                        ⚠️ 考研高频熟词僻义档案
                      </div>
                      <div className="mt-1">
                        平时熟义：
                        <span className="line-through opacity-75">{entry.polysemy.commonMeaning}</span>{' '}
                        → 真题常考：<b>{entry.polysemy.examMeaning}</b>
                      </div>
                      <div className="mt-1 text-[var(--text-secondary)]">
                        例：{entry.polysemy.exampleEn}（{entry.polysemy.exampleZh}）
                      </div>
                    </div>
                  )}

                  {entry.collocations && entry.collocations.length > 0 && (
                    <div className="flex flex-wrap gap-1.5 pt-1">
                      {entry.collocations.map((col, idx) => (
                        <span
                          key={idx}
                          className="rounded-md border border-[var(--border-subtle)] bg-[var(--bg-card)] px-2 py-0.5 text-xs"
                        >
                          {col}
                        </span>
                      ))}
                    </div>
                  )}
                </div>
              )}

              {/* 形近词 */}
              {entry?.confusables && entry.confusables.length > 0 && (
                <div className="space-y-2">
                  <h4 className="inline-flex items-center gap-1 text-xs font-bold tracking-wider text-[var(--text-secondary)] uppercase">
                    <Zap className="h-3.5 w-3.5 text-amber-500" />
                    易混形近词同屏辨析
                  </h4>
                  <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                    {entry.confusables.map((c, idx) => (
                      <div
                        key={idx}
                        className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-card)] px-3 py-2 text-xs"
                      >
                        <div className="flex items-center justify-between">
                          <span className="text-sm font-bold text-indigo-700 dark:text-indigo-300">
                            {c.word}
                          </span>
                          {c.phonetic && (
                            <span className="text-[11px] text-[var(--text-secondary)]">
                              {c.phonetic}
                            </span>
                          )}
                        </div>
                        <div className="mt-0.5 text-[var(--text-primary)]">{c.meaning}</div>
                        {c.tip && <div className="mt-0.5 text-[11px] text-amber-600">{c.tip}</div>}
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </>
          )}

          {tab === 'context' && (
            <>
              <div className="space-y-2">
                <h4 className="inline-flex items-center gap-1 text-xs font-bold tracking-wider text-[var(--text-secondary)] uppercase">
                  <BookMarked className="h-3.5 w-3.5 text-emerald-600" />
                  我在真题里见过的语境（{occurrenceCount}）
                </h4>
                {occurrenceCount === 0 ? (
                  <div className="rounded-xl border border-dashed border-[var(--border-subtle)] px-3 py-6 text-center text-xs text-[var(--text-secondary)]">
                    还没有语境实例。点「记入词档」会把这句存下来；写笔记或丢进 Anki 篮时也会自动存。
                  </div>
                ) : (
                  <div className="space-y-2">
                    {(occurrences || []).map((occ) => (
                      <div
                        key={occ.id}
                        className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-card)] p-3 text-xs leading-relaxed"
                      >
                        <div className="mb-1 flex flex-wrap items-center gap-1.5">
                          <span className="rounded bg-blue-500/15 px-1.5 py-0.5 font-semibold text-blue-700 dark:text-blue-300">
                            {occ.sourceLabel}
                          </span>
                          {occ.role && (
                            <span className={`rounded-full px-2 py-0.5 font-bold ${ROLE_TONE[occ.role]}`}>
                              {detectDiscourseRole(occ.lemma)?.label ?? occ.role}
                            </span>
                          )}
                          <span className="text-[10px] text-[var(--text-secondary)]">
                            {new Date(occ.createdAt).toLocaleDateString()}
                          </span>
                          <button
                            type="button"
                            onClick={() => void removeOccurrence(occ.id)}
                            className="ml-auto inline-flex items-center gap-0.5 rounded p-1 text-[var(--text-secondary)] hover:bg-red-500/10 hover:text-red-600"
                          >
                            <Trash2 className="h-3.5 w-3.5" />
                          </button>
                        </div>
                        <div className="text-[var(--text-primary)]">{occ.sentence}</div>
                        {occ.sense ? (
                          <div className="mt-1.5 font-semibold text-amber-700 dark:text-amber-300">
                            本句义：{occ.sense}
                          </div>
                        ) : (
                          <div className="mt-1.5">
                            <SenseEditor
                              value={occ.sense}
                              onCommit={(v) => updateOccurrenceSense(occ.id, v)}
                            />
                          </div>
                        )}
                        <div className="mt-1.5 flex flex-wrap items-center gap-1.5">
                          <span className="text-[10px] text-[var(--text-secondary)]">当时卡在：</span>
                          {(Object.keys(PAIN_LABEL) as WordPainPoint[]).map((p) => (
                            <button
                              key={p}
                              type="button"
                              onClick={() => void togglePain(occ, p)}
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

              {pastOccurrences.examples.length > 0 && (
                <div className="space-y-2">
                  <h4 className="text-xs font-bold tracking-wider text-[var(--text-secondary)] uppercase">
                    🔥 历年真题同源原句检索
                  </h4>
                  <div className="space-y-2">
                    {pastOccurrences.examples.map((ex, idx) => (
                      <div
                        key={idx}
                        className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-card)] p-2.5 text-xs leading-relaxed"
                      >
                        <span className="mr-1.5 inline-block rounded bg-blue-500/15 px-1.5 py-0.5 font-semibold text-blue-700 dark:text-blue-300">
                          {ex.sourceLabel}
                        </span>
                        <span>{ex.sentence}</span>
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </>
          )}

          {tab === 'dossier' && (
            <>
              {/* 篇章功能 */}
              {roleMeta ? (
                <div className="rounded-xl border border-indigo-500/25 bg-indigo-500/[0.06] p-3.5">
                  <div className="mb-1.5 flex items-center gap-2">
                    <span className="text-xs font-bold text-indigo-700 dark:text-indigo-300">
                      这个词在文章里起什么作用
                    </span>
                    <span className={`rounded-full px-2 py-0.5 text-[10px] font-bold ${ROLE_TONE[roleMeta.role]}`}>
                      {roleMeta.label}
                    </span>
                  </div>
                  <div className="text-xs leading-relaxed text-[var(--text-primary)]">
                    {roleMeta.effect}
                  </div>
                  <div className="mt-1.5 rounded-lg bg-[var(--bg-card)] px-2.5 py-1.5 text-xs leading-relaxed text-[var(--text-secondary)]">
                    <span className="font-semibold text-[var(--text-primary)]">做题怎么用：</span>
                    {roleMeta.tactic}
                  </div>
                </div>
              ) : (
                <div className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-card)] px-3 py-2.5 text-xs text-[var(--text-secondary)]">
                  这个词不属于八类功能词（逻辑转向 / 让步 / 因果 / 观点归属 / 指代 / 态度 / 程度 / 范围），
                  它在文章里主要承担实义，按普通词处理即可。
                </div>
              )}

              {/* 多义汇总 */}
              <div className="space-y-2">
                <h4 className="text-xs font-bold tracking-wider text-[var(--text-secondary)] uppercase">
                  我见过的 {senseGroups.length} 种意思
                </h4>
                {senseGroups.length > 0 ? (
                  <div className="space-y-1.5">
                    {senseGroups.map((g) => (
                      <div
                        key={g.sense}
                        className="flex items-start justify-between gap-3 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-card)] px-3 py-2"
                      >
                        <div className="text-sm">{g.sense}</div>
                        <div className="shrink-0 text-right text-[10px] text-[var(--text-secondary)]">
                          <div className="font-bold text-[var(--text-primary)]">{g.count} 次</div>
                          <div className="max-w-[160px] truncate">{g.sources.join(' / ')}</div>
                        </div>
                      </div>
                    ))}
                  </div>
                ) : occurrenceCount > 0 ? (
                  <button
                    type="button"
                    onClick={() => setTab('context')}
                    className="w-full rounded-xl border border-dashed border-amber-500/40 bg-amber-500/[0.06] px-3 py-3 text-left text-xs leading-relaxed text-[var(--text-secondary)]"
                  >
                    已经记了 <b className="text-[var(--text-primary)]">{occurrenceCount}</b> 条语境，
                    但都还没写这一句的词义，所以还分不出「同词多义」。
                    <span className="ml-1 font-bold text-amber-700 underline dark:text-amber-300">
                      去「语境」页补一句 →
                    </span>
                  </button>
                ) : (
                  <div className="rounded-xl border border-dashed border-[var(--border-subtle)] px-3 py-5 text-center text-xs text-[var(--text-secondary)]">
                    还没有记录。点「记入词档」、写一句笔记、或者把这个词丢进 Anki 篮，它在这篇里的意思都会自动归到这里。
                  </div>
                )}
              </div>

              {/* 我的笔记 */}
              <div className="space-y-2">
                <div className="flex items-center justify-between">
                  <h4 className="inline-flex items-center gap-1 text-xs font-bold tracking-wider text-[var(--text-secondary)] uppercase">
                    <NotebookPen className="h-3.5 w-3.5 text-blue-600" />
                    我的笔记
                  </h4>
                  <span className="text-[10px] text-[var(--text-secondary)]">
                    {noteSavedAt
                      ? `已保存 ${new Date(noteSavedAt).toLocaleTimeString()}`
                      : '点「保存笔记」保存，关闭面板也会自动存'}
                  </span>
                </div>
                <textarea
                  value={noteDraft}
                  onChange={(e) => setNoteDraft(e.target.value)}
                  onBlur={() => void persistNote()}
                  rows={5}
                  placeholder="用你自己的话写：这个词我总记成什么、选项里出现时通常是什么套路、怎么和形近词区分……"
                  className="w-full resize-y rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-card)] px-3 py-2 text-base leading-relaxed outline-none focus:border-blue-500/60"
                />
                <div className="flex items-center justify-between">
                  <span className="text-[10px] text-[var(--text-secondary)]">
                    笔记只存在你的设备上，并随自动同步回电脑
                  </span>
                  <button
                    type="button"
                    onClick={() => void persistNote()}
                    className="rounded-lg bg-blue-600 px-3 py-1 text-xs font-bold text-white active:scale-95"
                  >
                    保存笔记
                  </button>
                </div>
              </div>

              {/* 战绩 */}
              <div className="flex flex-wrap items-center gap-2 border-t border-[var(--border-subtle)] pt-3 text-[11px] text-[var(--text-secondary)]">
                <span>真题检出 考研 {pastOccurrences.kaoyanCount} · 六级 {pastOccurrences.cet6Count}</span>
                <span>·</span>
                <span>词档 {occurrenceCount} 条</span>
                {occurrenceCount > 0 && (
                  <>
                    <span>·</span>
                    <span>{senseGroups.length} 种义项</span>
                  </>
                )}
              </div>
            </>
          )}
        </div>

        {/* Footer */}
        <div className="flex flex-wrap items-center justify-between gap-2 border-t border-[var(--border-subtle)] bg-[var(--bg-card)] px-5 py-3">
          <span className="text-xs text-[var(--text-secondary)]">来源：{sourceLabel}</span>
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              disabled={kbSaved === 'saving' || kbSaved === 'ok'}
              onClick={() => {
                setKbSaved('saving');
                const meaning = aiData?.contextMeaning || (entry?.meanings || []).map((m) => `${m.pos} ${m.def}`).join('；') || '';
                const text = [
                  `英语生词【${lemma}${word && word !== lemma ? ` (${word})` : ''}】`,
                  meaning ? `释义：${meaning}` : '',
                  noteDraft?.trim() ? `笔记：${noteDraft.trim()}` : '',
                  sentence ? `例句：${sentence.trim()}` : '',
                  `来源：${sourceLabel}`,
                ].filter(Boolean).join('\n');
                void sendToKbInbox(text, '短短英语·词档')
                  .then(() => setKbSaved('ok'))
                  .catch(() => {
                    setKbSaved('err');
                    window.setTimeout(() => setKbSaved('idle'), 2400);
                  });
              }}
              className="inline-flex items-center gap-1 rounded-xl border border-emerald-500/35 bg-emerald-500/10 px-3 py-2 text-xs font-semibold text-emerald-700 hover:bg-emerald-500/20 active:scale-95 disabled:opacity-70 dark:text-emerald-300"
            >
              <span>
                {kbSaved === 'ok' ? '✓ 已存知识库' : kbSaved === 'saving' ? '发送中…' : kbSaved === 'err' ? '知识库未连' : '📥 存知识库'}
              </span>
            </button>

            <button
              type="button"
              disabled={addedToBasket}
              onClick={() => void handleAddToBasket()}
              className="inline-flex items-center gap-1.5 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-panel)] px-3 py-2 text-xs font-semibold shadow-xs active:scale-95 disabled:opacity-60"
            >
              {addedToBasket ? (
                <>
                  <Check className="h-4 w-4 text-emerald-600" />
                  <span>{mergedHint ? '已去重并合并例句' : '已入 .apkg 制卡篮'}</span>
                </>
              ) : (
                <>
                  <BookmarkPlus className="h-4 w-4 text-blue-600" />
                  <span>加入 .apkg 批量篮</span>
                </>
              )}
            </button>

            <button
              type="button"
              title="自动建好「考研英语一::阅读词汇」牌组，推荐首次使用"
              onClick={() => void handleSingleApkgShare()}
              className="inline-flex items-center gap-1.5 rounded-xl bg-emerald-600 px-3.5 py-2 text-xs font-bold text-white shadow-sm hover:bg-emerald-700 active:scale-95"
            >
              <span>导入 Anki (.apkg 自动建牌组)</span>
            </button>

            <button
              type="button"
              title="需先在 Anki 里建好同名牌组（可先导出一次 .apkg）"
              onClick={() => void handleDirectAnkiJump()}
              className="inline-flex items-center gap-1 rounded-xl bg-blue-600 px-3 py-2 text-xs font-bold text-white shadow-sm hover:bg-blue-700 active:scale-95"
            >
              <ExternalLink className="h-3.5 w-3.5" />
              <span>URL 秒送</span>
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
