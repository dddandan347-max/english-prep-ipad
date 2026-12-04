import React, { useEffect, useState } from 'react';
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
} from 'lucide-react';
import { lookupLocalVocab, searchPastExamOccurrences } from '@/services/vocabIndexService';
import { analyzeWordMorphology } from '@/services/lemmatizer';
import { analyzeWordInContext } from '@/services/deepseekService';
import { playWordPronunciation } from '@/services/speechService';
import {
  exportSingleCardApkg,
  sendSingleCardViaAnkiUrlScheme,
  upsertVocabAnkiCard,
} from '@/services/ankiService';
import { db, getAppSettings } from '@/db/database';
import type { ContextAiWordAnalysis } from '@/types/vocab';
import type { ExamCategory } from '@/types/exam';
import type { AnkiQueueItem } from '@/types/anki';

interface WordDetailPopoverProps {
  word: string;
  lemma: string;
  sentence: string;
  category: ExamCategory;
  sourceLabel: string; // e.g. "2023 考研英一 · Text 1"
  onClose: () => void;
}

export const WordDetailPopover: React.FC<WordDetailPopoverProps> = ({
  word,
  lemma: initialLemma,
  sentence,
  category,
  sourceLabel,
  onClose,
}) => {
  const localInfo = React.useMemo(() => lookupLocalVocab(word || initialLemma), [word, initialLemma]);
  const lemma = localInfo.lemma || initialLemma;
  const entry = localInfo.entry;

  const pastOccurrences = React.useMemo(
    () => searchPastExamOccurrences(lemma, sentence),
    [lemma, sentence]
  );

  const [aiData, setAiData] = useState<ContextAiWordAnalysis | null>(null);
  const [aiLoading, setAiLoading] = useState<boolean>(false);
  const [aiError, setAiError] = useState<string | null>(null);
  const [addedToBasket, setAddedToBasket] = useState<boolean>(false);

  const triggerAiAnalysis = React.useCallback(async () => {
    setAiLoading(true);
    setAiError(null);
    try {
      const res = await analyzeWordInContext(word, lemma, sentence);
      setAiData(res);
    } catch (err) {
      setAiError(err instanceof Error ? err.message : 'DeepSeek 语境分析失败');
    } finally {
      setAiLoading(false);
    }
  }, [word, lemma, sentence]);

  useEffect(() => {
    void playWordPronunciation(lemma);
    void triggerAiAnalysis();
  }, [lemma, triggerAiAnalysis]);

  const buildQueueItem = async (): Promise<AnkiQueueItem> => {
    const settings = await getAppSettings();
    const deckName =
      category === 'kaoyan1' ? settings.ankiKaoyanVocabDeck : settings.ankiCet6VocabDeck;
    const isPoly = Boolean(aiData?.isPolysemy || entry?.polysemy);
    const tagSafeSource = sourceLabel.replace(/\s+/g, '_').replace(/·/g, '');
    const tags = [tagSafeSource];
    if (isPoly) tags.push('熟词僻义');
    if ((pastOccurrences.kaoyanCount + pastOccurrences.cet6Count) >= 3) tags.push('高频重考词');

    const dictMeanings = entry
      ? entry.meanings.map((m) => `${m.pos} ${m.def}`).join('；')
      : '';

    const confusablesHtml = entry?.confusables?.length
      ? entry.confusables
          .map(
            (c) =>
              `<div style="margin:3px 0;"><b>${c.word}</b> ${c.phonetic || ''} — ${c.meaning}</div>`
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

  const [mergedHint, setMergedHint] = useState(false);

  const morphology = analyzeWordMorphology(lemma);

  const handleAddToBasket = async () => {
    const item = await buildQueueItem();
    const res = await upsertVocabAnkiCard(item);
    setMergedHint(res.merged);
    setAddedToBasket(true);
  };

  const handleAddClozeCard = async () => {
    const base = await buildQueueItem();
    const escaped = word.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    const clozeText = sentence.replace(new RegExp(`\\b${escaped}\\b`, 'i'), (m) => `{{c1::${m}}}`);
    await db.ankiQueue.put({
      ...base,
      id: `anki_cloze_${lemma}_${Date.now()}`,
      kind: 'cloze_sentence',
      clozeText,
      tags: Array.from(new Set([...base.tags, '语境挖空'])),
    });
    setAddedToBasket(true);
  };

  const handleDirectAnkiJump = async () => {
    const item = await buildQueueItem();
    await sendSingleCardViaAnkiUrlScheme(item);
  };

  const handleSingleApkgShare = async () => {
    const item = await buildQueueItem();
    await exportSingleCardApkg(item);
    setAddedToBasket(true);
  };

  const hasPolysemyWarning = Boolean(aiData?.isPolysemy || entry?.polysemy);

  return (
    <div
      onClick={onClose}
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/35 p-4 backdrop-blur-[2px]"
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="flex max-h-[86vh] w-full max-w-2xl flex-col overflow-hidden rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-panel)] text-[var(--text-primary)] shadow-2xl"
      >
        {/* Header: Word, Phonetics, Pronounce, Close */}
        <div className="flex items-start justify-between border-b border-[var(--border-subtle)] bg-[var(--bg-card)] px-5 py-4">
          <div>
            <div className="flex flex-wrap items-baseline gap-2.5">
              <h3 className="text-2xl font-extrabold tracking-tight">{lemma}</h3>
              {word.toLowerCase() !== lemma.toLowerCase() && (
                <span className="rounded bg-stone-500/15 px-2 py-0.5 text-xs text-[var(--text-secondary)]">
                  文中词形: {word}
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
                <span>美 {entry?.usPhonetic || '/发音/'}</span>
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
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            className="rounded-xl p-1.5 text-[var(--text-secondary)] hover:bg-stone-500/15"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        {/* Scrollable Content */}
        <div className="ipad-scroll flex-1 space-y-4 px-5 py-4">
          {/* Layer 2: DeepSeek Real-Time Context Analysis */}
          <div className="rounded-xl border border-blue-500/25 bg-blue-500/[0.06] p-3.5">
            <div className="mb-1.5 flex items-center justify-between">
              <span className="inline-flex items-center gap-1.5 text-xs font-bold text-blue-700 dark:text-blue-300">
                <Sparkles className="h-3.5 w-3.5" />
                DeepSeek 本句精准语境精析
              </span>
              {aiError && (
                <button
                  type="button"
                  onClick={() => void triggerAiAnalysis()}
                  className="inline-flex items-center gap-1 text-xs text-blue-600 underline"
                >
                  <RefreshCw className="h-3 w-3" /> 重试
                </button>
              )}
            </div>

            {aiLoading ? (
              <div className="animate-pulse space-y-2 py-1 text-sm text-[var(--text-secondary)]">
                <div className="h-4 w-2/3 rounded bg-blue-400/20" />
                <div className="h-3.5 w-full rounded bg-blue-400/15" />
              </div>
            ) : aiData ? (
              <div className="space-y-1.5 text-sm">
                <div className="text-base font-bold text-amber-700 dark:text-amber-300">
                  🎯 本句词义：{aiData.contextMeaning}
                </div>
                {aiData.polysemyNote && (
                  <div className="rounded-lg bg-red-500/10 px-2.5 py-1.5 text-xs font-medium text-red-700 dark:text-red-300">
                    ⚠️ 熟词僻义提示：{aiData.polysemyNote}
                  </div>
                )}
                <div className="text-xs leading-relaxed text-[var(--text-secondary)]">
                  <span className="font-semibold text-[var(--text-primary)]">原句精译：</span>
                  {aiData.sentenceTranslation}
                </div>
                {aiData.grammarAndUsage && (
                  <div className="text-xs leading-relaxed text-[var(--text-secondary)]">
                    <span className="font-semibold text-[var(--text-primary)]">搭配与语法：</span>
                    {aiData.grammarAndUsage}
                  </div>
                )}
                {aiData.pitfalls && (
                  <div className="text-xs leading-relaxed text-[var(--text-secondary)]">
                    <span className="font-semibold text-[var(--text-primary)]">易错点拨：</span>
                    {aiData.pitfalls}
                  </div>
                )}
              </div>
            ) : (
              <div className="text-xs text-[var(--text-secondary)]">
                {aiError || '配置 DeepSeek API Key 后自动显示当前真题原句专属语境义与熟词僻义解析'}
              </div>
            )}
          </div>

          {/* #65 Morphological Prefix/Root/Suffix Breakdown */}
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

          {/* Layer 1A: Offline Core Dictionary & Built-in Polysemy */}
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
                    平时熟义：<span className="line-through opacity-75">{entry.polysemy.commonMeaning}</span>{' '}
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

          {/* Layer 1B: Confusable Words Comparison */}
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

          {/* Layer 1C: Verbatim Past Exam Occurrences */}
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
        </div>

        {/* Footer: Dual Anki Channels */}
        <div className="flex flex-wrap items-center justify-between gap-2 border-t border-[var(--border-subtle)] bg-[var(--bg-card)] px-5 py-3">
          <span className="text-xs text-[var(--text-secondary)]">
            来源：{sourceLabel}
          </span>
          <div className="flex flex-wrap items-center gap-2">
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
              onClick={() => void handleAddClozeCard()}
              className="inline-flex items-center gap-1 rounded-xl border border-indigo-500/35 bg-indigo-500/10 px-2.5 py-2 text-xs font-bold text-indigo-700 hover:bg-indigo-500/20 active:scale-95 dark:text-indigo-300"
            >
              <span>🧩 存为挖空卡</span>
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
