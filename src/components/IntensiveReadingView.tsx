import React, { useState, useMemo, useRef, useEffect } from 'react';
import { useLiveQuery } from 'dexie-react-hooks';
import {
  Volume2,
  Microscope,
  Sparkles,
  Eye,
  EyeOff,
  AlertTriangle,
  Filter,
  CheckCircle2,
  HelpCircle,
  BookOpen,
  Compass,
  PenLine,
  Headphones,
  Play,
  Pause,
  SkipForward,
  Square,
  ChevronDown,
  ChevronUp,
} from 'lucide-react';
import { db, getAppSettings, updateAppSettings } from '@/db/database';
import { cleanWordToken, splitParagraphIntoSentences } from '@/services/lemmatizer';
import { lookupLocalVocab } from '@/services/vocabIndexService';
import { detectSignalWordKind, SIGNAL_WORD_CLASSES } from '@/services/signalWordDetector';
import {
  generateParagraphIntensiveNotes,
  generateFullPassageDeepBreakdown,
  generatePassageLogicSkeleton,
  imitateSentenceWithAi,
} from '@/services/deepseekService';
import {
  EDGE_TTS_VOICES,
  playSentencePronunciation,
  prefetchSentencePronunciation,
  stopAllSpeech,
} from '@/services/speechService';
import type { ExamCategory, ExamSection } from '@/types/exam';
import type { SentenceImitationResult, SentenceMasteryRecord } from '@/types/vocab';

interface IntensiveReadingViewProps {
  section: ExamSection;
  category: ExamCategory;
  blindMarkedLemmas: Set<string>;
  highlightSignals: boolean;
  fontSizePx: number;
  evidenceParaIndices: Set<number>;
  onTapWord: (payload: {
    word: string;
    lemma: string;
    sentence: string;
    paraIndex: number;
  }) => void;
  onRequestSentenceXray: (sentence: string) => void;
  onToast: (msg: string) => void;
}

const CLAUSE_COLOR_CLASSES: Record<string, string> = {
  blue: 'border-blue-600 bg-blue-500/15 text-blue-950 dark:border-blue-400 dark:bg-blue-500/20 dark:text-blue-100',
  amber: 'border-amber-600 bg-amber-500/15 text-amber-950 dark:border-amber-400 dark:bg-amber-500/20 dark:text-amber-100',
  emerald: 'border-emerald-600 bg-emerald-500/15 text-emerald-950 dark:border-emerald-400 dark:bg-emerald-500/20 dark:text-emerald-100',
  purple: 'border-purple-600 bg-purple-500/15 text-purple-950 dark:border-purple-400 dark:bg-purple-500/20 dark:text-purple-100',
  rose: 'border-rose-600 bg-rose-500/15 text-rose-950 dark:border-rose-400 dark:bg-rose-500/20 dark:text-rose-100',
};

const LOGIC_ROLE_STYLE: Record<string, string> = {
  段落主旨: 'bg-blue-500/15 text-blue-700 dark:text-blue-300',
  转折态度: 'bg-rose-500/15 text-rose-700 dark:text-rose-300',
  转折立论: 'bg-rose-500/15 text-rose-700 dark:text-rose-300',
  因果结论: 'bg-emerald-500/15 text-emerald-700 dark:text-emerald-300',
  总结呼吁: 'bg-emerald-500/15 text-emerald-700 dark:text-emerald-300',
  引用观点: 'bg-purple-500/15 text-purple-700 dark:text-purple-300',
  反方让步: 'bg-purple-500/15 text-purple-700 dark:text-purple-300',
  例证细节: 'bg-amber-500/15 text-amber-800 dark:text-amber-300',
  例证支撑: 'bg-amber-500/15 text-amber-800 dark:text-amber-300',
  背景引入: 'bg-stone-500/15 text-stone-700 dark:text-stone-300',
  抛出现象: 'bg-stone-500/15 text-stone-700 dark:text-stone-300',
};

export const IntensiveReadingView: React.FC<IntensiveReadingViewProps> = ({
  section,
  category,
  blindMarkedLemmas,
  highlightSignals,
  fontSizePx,
  evidenceParaIndices,
  onTapWord,
  onRequestSentenceXray,
  onToast,
}) => {
  const intensiveCache = useLiveQuery(
    () => db.intensiveCache.get(section.id),
    [section.id]
  );

  const structureCache = useLiveQuery(
    () => db.structureCache.get(section.id),
    [section.id]
  );

  const masteryRecords = useLiveQuery(
    () => db.sentenceMastery.where('sectionId').equals(section.id).toArray(),
    [section.id],
    [] as SentenceMasteryRecord[]
  );

  const masteryMap = useMemo(() => {
    const m = new Map<string, SentenceMasteryRecord['status']>();
    for (const r of masteryRecords || []) {
      m.set(r.id, r.status);
    }
    return m;
  }, [masteryRecords]);

  // Self-test mask & filters (default false so structure + translation show together immediately)
  const [maskTranslations, setMaskTranslations] = useState(false);
  const [revealedKeys, setRevealedKeys] = useState<Record<string, boolean>>({});
  const [onlyHardFilter, setOnlyHardFilter] = useState(false);
  const [generatingPara, setGeneratingPara] = useState<number | 'all' | null>(null);
  const [genProgress, setGenProgress] = useState<string>('');
  const [speakingKey, setSpeakingKey] = useState<string | null>(null);

  // Feature 2: Logic Skeleton State
  const [skeletonLoading, setSkeletonLoading] = useState(false);
  const [skeletonCollapsed, setSkeletonCollapsed] = useState(false);

  // Feature 4: Sentence Imitation State
  const [imitateOpenKey, setImitateOpenKey] = useState<string | null>(null);
  const [imitateTopic, setImitateTopic] = useState('');
  const [imitateLoadingKey, setImitateLoadingKey] = useState<string | null>(null);
  const [imitateResults, setImitateResults] = useState<Record<string, SentenceImitationResult>>({});

  // Feature 5: Full-Passage Sequential Audio "磨耳朵" Player
  const [seqPlaying, setSeqPlaying] = useState(false);
  const [seqIndex, setSeqIndex] = useState(0);
  const [seqRate, setSeqRate] = useState<0.85 | 1.0 | 1.15>(1.0);
  const [seqRepeatPerSent, setSeqRepeatPerSent] = useState<1 | 2>(1);
  const seqCancelRef = useRef(false);
  const sentenceCardRefs = useRef<Record<string, HTMLDivElement | null>>({});
  const appSettings = useLiveQuery(() => getAppSettings(), [], undefined);

  const parsedParagraphs = useMemo(() => {
    return section.paragraphs
      .map((para, pIdx) => ({
        pIdx,
        hasEnglish: /[A-Za-z]{2,}/.test(para),
        sentences: splitParagraphIntoSentences(para),
      }))
      .filter((p) => p.hasEnglish);
  }, [section.paragraphs]);

  const flatSentences = useMemo(() => {
    const list: { key: string; pIdx: number; sIdx: number; sentence: string }[] = [];
    for (const p of parsedParagraphs) {
      p.sentences.forEach((sentence, sIdx) => {
        list.push({ key: `${p.pIdx}-${sIdx}`, pIdx: p.pIdx, sIdx, sentence });
      });
    }
    return list;
  }, [parsedParagraphs]);

  useEffect(() => {
    return () => {
      seqCancelRef.current = true;
      stopAllSpeech();
    };
  }, [section.id]);

  const startSequentialListening = async (startFromIdx: number) => {
    if (flatSentences.length === 0) {
      onToast('当前段落暂无可朗读的英文句子');
      return;
    }
    seqCancelRef.current = false;
    setSeqPlaying(true);

    for (let i = startFromIdx; i < flatSentences.length; i++) {
      if (seqCancelRef.current) break;
      const item = flatSentences[i];
      setSeqIndex(i);
      setSpeakingKey(item.key);
      const cardEl = sentenceCardRefs.current[item.key];
      if (cardEl) {
        cardEl.scrollIntoView({ behavior: 'smooth', block: 'center' });
      }

      // Prefetch next sentence neural audio in background so transitions are gapless
      const nextItem = flatSentences[i + 1];
      if (nextItem) {
        void prefetchSentencePronunciation(nextItem.sentence, seqRate);
      }

      for (let rep = 0; rep < seqRepeatPerSent; rep++) {
        if (seqCancelRef.current) break;
        await playSentencePronunciation(item.sentence, seqRate);
      }
    }

    if (!seqCancelRef.current) {
      setSeqPlaying(false);
      setSpeakingKey(null);
      setSeqIndex(0);
    }
  };

  const stopSequentialListening = () => {
    seqCancelRef.current = true;
    setSeqPlaying(false);
    setSpeakingKey(null);
    stopAllSpeech();
  };

  const notesMap = intensiveCache?.notesBySentenceKey || {};

  const handleGenerateParagraph = async (pIdx: number, sentences: string[]) => {
    setGeneratingPara(pIdx);
    try {
      await generateParagraphIntensiveNotes({
        sectionId: section.id,
        paraIndex: pIdx,
        sentences,
        category,
      });
      onToast(`✅ 第 ${pIdx + 1} 段逐句精读已生成并缓存`);
    } catch (err) {
      onToast(err instanceof Error ? err.message : '生成精读失败');
    } finally {
      setGeneratingPara(null);
    }
  };

  const handleGenerateAll = async () => {
    setGeneratingPara('all');
    try {
      await generateFullPassageDeepBreakdown({
        sectionId: section.id,
        paragraphs: section.paragraphs,
        parsedParagraphs: parsedParagraphs.map((p) => ({
          pIdx: p.pIdx,
          sentences: p.sentences,
        })),
        category,
        existingNotes: notesMap,
        onProgress: (msg) => setGenProgress(msg),
      });
      setSkeletonCollapsed(false);
      onToast('🎉 全篇逻辑骨架 + 所有句子的结构色块与译文已一次拆完并缓存！');
    } catch (err) {
      onToast(err instanceof Error ? err.message : '全篇精拆中断（请检查 DeepSeek Key）');
    } finally {
      setGeneratingPara(null);
      setGenProgress('');
    }
  };

  const handleGenerateSkeleton = async () => {
    setSkeletonLoading(true);
    try {
      await generatePassageLogicSkeleton({
        sectionId: section.id,
        paragraphs: section.paragraphs,
        category,
      });
      setSkeletonCollapsed(false);
      onToast('🧭 全篇行文逻辑骨架图已生成并缓存');
    } catch (err) {
      onToast(err instanceof Error ? err.message : '生成逻辑骨架图失败');
    } finally {
      setSkeletonLoading(false);
    }
  };

  const handleImitateSentence = async (sKey: string, sentence: string) => {
    const topic = imitateTopic.trim() || '科技创新与年轻人的学习成长';
    setImitateLoadingKey(sKey);
    try {
      const res = await imitateSentenceWithAi({
        sourceSentence: sentence,
        userTopic: topic,
      });
      setImitateResults((prev) => ({ ...prev, [sKey]: res }));
    } catch (err) {
      onToast(err instanceof Error ? err.message : '句式仿写生成失败');
    } finally {
      setImitateLoadingKey(null);
    }
  };

  const setSentenceStatus = async (
    sKey: string,
    status: SentenceMasteryRecord['status']
  ) => {
    const id = `${section.id}::${sKey}`;
    const current = masteryMap.get(id);
    if (current === status) {
      await db.sentenceMastery.delete(id);
    } else {
      await db.sentenceMastery.put({
        id,
        sectionId: section.id,
        status,
        updatedAt: Date.now(),
      });
    }
  };

  const toggleSpeak = (sKey: string, sentence: string, rate = 0.92) => {
    if (seqPlaying) stopSequentialListening();
    if (speakingKey === sKey) {
      stopAllSpeech();
      setSpeakingKey(null);
      return;
    }
    setSpeakingKey(sKey);
    void playSentencePronunciation(sentence, rate).finally(() => {
      setSpeakingKey((prev) => (prev === sKey ? null : prev));
    });
  };

  return (
    <div className="space-y-4">
      {/* Control Strip */}
      <div className="flex flex-wrap items-center justify-between gap-2 rounded-2xl border border-indigo-500/25 bg-indigo-500/[0.06] p-3">
        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            disabled={generatingPara !== null}
            onClick={() => void handleGenerateAll()}
            className="inline-flex items-center gap-1.5 rounded-xl bg-gradient-to-r from-indigo-600 to-blue-600 px-3.5 py-1.5 text-xs font-bold text-white shadow-sm hover:from-indigo-700 hover:to-blue-700 disabled:opacity-55"
          >
            <Sparkles className="h-3.5 w-3.5" />
            <span>
              {generatingPara === 'all'
                ? genProgress || '正在并行精拆全篇…'
                : '✨ 一键全篇深度精拆（骨架 + 结构 + 译文）'}
            </span>
          </button>

          <button
            type="button"
            disabled={skeletonLoading}
            onClick={() => void handleGenerateSkeleton()}
            className="inline-flex items-center gap-1.5 rounded-xl border border-blue-500/35 bg-blue-500/12 px-3 py-1.5 text-xs font-bold text-blue-700 hover:bg-blue-500/20 dark:text-blue-300 disabled:opacity-55"
          >
            <Compass className="h-3.5 w-3.5" />
            <span>{skeletonLoading ? '提炼中…' : '🧭 文章逻辑骨架图'}</span>
          </button>

          <button
            type="button"
            onClick={() => setMaskTranslations((v) => !v)}
            className={`inline-flex items-center gap-1 rounded-xl border px-3 py-1.5 text-xs font-semibold ${
              maskTranslations
                ? 'border-amber-500/40 bg-amber-500/15 text-amber-800 dark:text-amber-300'
                : 'border-[var(--border-subtle)] bg-[var(--bg-panel)]'
            }`}
          >
            {maskTranslations ? <EyeOff className="h-3.5 w-3.5" /> : <Eye className="h-3.5 w-3.5" />}
            <span>{maskTranslations ? '盲译自测：隐藏译文' : '译文全展开'}</span>
          </button>

          <button
            type="button"
            onClick={() => setOnlyHardFilter((v) => !v)}
            className={`inline-flex items-center gap-1 rounded-xl border px-3 py-1.5 text-xs font-semibold ${
              onlyHardFilter
                ? 'border-rose-500/40 bg-rose-500/15 text-rose-700 dark:text-rose-300'
                : 'border-[var(--border-subtle)] bg-[var(--bg-panel)]'
            }`}
          >
            <Filter className="h-3.5 w-3.5" />
            <span>{onlyHardFilter ? '仅看卡壳句/出题段' : '全部句子'}</span>
          </button>

          {flatSentences.length > 0 && (() => {
            let masteredCnt = 0;
            let hardCnt = 0;
            for (const s of flatSentences) {
              const st = masteryMap.get(`${section.id}::${s.key}`);
              if (st === 'mastered') masteredCnt++;
              else if (st === 'vocab_hard' || st === 'syntax_hard') hardCnt++;
            }
            return (
              <span className="inline-flex items-center gap-1.5 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-panel)] px-2.5 py-1 text-[11px] font-semibold">
                <span className="text-emerald-700 dark:text-emerald-300">
                  已吃透 {masteredCnt}/{flatSentences.length}
                </span>
                {hardCnt > 0 && (
                  <span className="text-rose-700 dark:text-rose-300">· 卡壳 {hardCnt}</span>
                )}
              </span>
            );
          })()}
        </div>

        {/* Full-Passage Audio "磨耳朵" Bar */}
        <div className="flex flex-wrap items-center gap-1.5 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-panel)] px-2.5 py-1 text-xs">
          <Headphones className="h-3.5 w-3.5 text-blue-600" />
          <span className="font-bold">全篇磨耳朵</span>
          {!seqPlaying ? (
            <button
              type="button"
              onClick={() => void startSequentialListening(seqIndex)}
              className="inline-flex items-center gap-1 rounded-lg bg-blue-600 px-2 py-0.5 font-bold text-white"
            >
              <Play className="h-3 w-3" /> 播放
            </button>
          ) : (
            <>
              <button
                type="button"
                onClick={stopSequentialListening}
                className="inline-flex items-center gap-1 rounded-lg bg-amber-500 px-2 py-0.5 font-bold text-white"
              >
                <Pause className="h-3 w-3" /> 暂停
              </button>
              <button
                type="button"
                onClick={() => {
                  const next = Math.min(flatSentences.length - 1, seqIndex + 1);
                  stopSequentialListening();
                  void startSequentialListening(next);
                }}
                title="下一句"
                className="rounded-lg bg-[var(--bg-card)] p-1"
              >
                <SkipForward className="h-3 w-3" />
              </button>
              <button
                type="button"
                onClick={() => {
                  stopSequentialListening();
                  setSeqIndex(0);
                }}
                title="停止归零"
                className="rounded-lg bg-[var(--bg-card)] p-1"
              >
                <Square className="h-3 w-3" />
              </button>
            </>
          )}

          <button
            type="button"
            onClick={() => setSeqRepeatPerSent((r) => (r === 1 ? 2 : 1))}
            className="rounded-md bg-[var(--bg-card)] px-1.5 py-0.5 font-mono text-[11px] font-semibold"
          >
            {seqRepeatPerSent}遍/句
          </button>

          <button
            type="button"
            onClick={() =>
              setSeqRate((r) => (r === 1.0 ? 1.15 : r === 1.15 ? 0.85 : 1.0))
            }
            className="rounded-md bg-[var(--bg-card)] px-1.5 py-0.5 font-mono text-[11px] font-semibold"
          >
            {seqRate}x
          </button>

          <select
            aria-label="选择精读朗读音色"
            value={appSettings?.ttsVoice || 'auto'}
            onChange={(e) => {
              void updateAppSettings({ ttsVoice: e.target.value });
            }}
            className="rounded-md border border-[var(--border-subtle)] bg-[var(--bg-card)] px-1.5 py-0.5 text-[11px] font-medium"
          >
            {EDGE_TTS_VOICES.map((v) => (
              <option key={v.id} value={v.id}>
                {v.label}
              </option>
            ))}
          </select>

          {seqPlaying && flatSentences[seqIndex] && (
            <span className="font-mono text-[11px] text-blue-600">
              P{flatSentences[seqIndex].pIdx + 1}-S{flatSentences[seqIndex].sIdx + 1}
            </span>
          )}
        </div>
      </div>

      {/* Signal Words Legend when enabled */}
      {highlightSignals && (
        <div className="flex flex-wrap items-center gap-2 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-card)] px-3 py-1.5 text-[11px]">
          <span className="font-bold">🧭 路标词雷达：</span>
          <span className={`rounded px-1.5 py-0.5 ${SIGNAL_WORD_CLASSES.contrast}`}>转折让步</span>
          <span className={`rounded px-1.5 py-0.5 ${SIGNAL_WORD_CLASSES.cause}`}>因果结论</span>
          <span className={`rounded px-1.5 py-0.5 ${SIGNAL_WORD_CLASSES.positive}`}>正向态度</span>
          <span className={`rounded px-1.5 py-0.5 ${SIGNAL_WORD_CLASSES.negative}`}>批评/质疑态度</span>
        </div>
      )}

      {/* Feature 2: Passage Logic Skeleton Card */}
      {structureCache && (
        <div className="rounded-2xl border border-blue-500/30 bg-blue-500/[0.06] p-3.5 text-xs space-y-2.5">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2">
              <Compass className="h-4 w-4 text-blue-600" />
              <span className="text-sm font-extrabold text-blue-800 dark:text-blue-300">
                全篇行文逻辑骨架图（5 分钟结构复盘）
              </span>
            </div>
            <button
              type="button"
              onClick={() => setSkeletonCollapsed((v) => !v)}
              className="inline-flex items-center gap-1 rounded-lg bg-[var(--bg-panel)] px-2 py-1 font-semibold"
            >
              {skeletonCollapsed ? (
                <>
                  <ChevronDown className="h-3.5 w-3.5" /> 展开
                </>
              ) : (
                <>
                  <ChevronUp className="h-3.5 w-3.5" /> 收起
                </>
              )}
            </button>
          </div>

          {!skeletonCollapsed && (
            <div className="space-y-2">
              <div className="rounded-xl bg-[var(--bg-panel)] p-2.5 space-y-1">
                <div>
                  <b className="text-blue-700 dark:text-blue-300">🎯 中心主旨：</b>
                  {structureCache.mainIdea}
                </div>
                <div>
                  <b className="text-rose-700 dark:text-rose-300">🎭 作者态度：</b>
                  {structureCache.authorAttitude}
                </div>
                <div>
                  <b className="text-emerald-700 dark:text-emerald-300">🔗 行文脉络：</b>
                  {structureCache.logicArc}
                </div>
              </div>

              <div className="grid grid-cols-1 gap-1.5 sm:grid-cols-2">
                {structureCache.paraRoles.map((pr) => (
                  <div
                    key={pr.paraIndex}
                    className="flex items-start gap-2 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-panel)] px-2.5 py-2"
                  >
                    <span className="shrink-0 rounded bg-blue-600/15 px-1.5 py-0.5 font-mono font-bold text-blue-700 dark:text-blue-300">
                      P{pr.paraIndex + 1}
                    </span>
                    <div>
                      <span
                        className={`mr-1.5 inline-block rounded px-1.5 py-0.5 text-[10px] font-bold ${
                          LOGIC_ROLE_STYLE[pr.functionTag] || LOGIC_ROLE_STYLE['例证细节']
                        }`}
                      >
                        {pr.functionTag}
                      </span>
                      <span className="text-[var(--text-secondary)]">{pr.summary}</span>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>
      )}

      {/* Sentence Cards by Paragraph */}
      {parsedParagraphs.map(({ pIdx, sentences }) => {
        const isEvidencePara = evidenceParaIndices.has(pIdx);
        const paraAllCached = sentences.every((_, sIdx) => {
          const n = notesMap[`${pIdx}-${sIdx}`];
          return Boolean(n && n.clauses && n.clauses.length > 0);
        });

        const visibleSentences = sentences
          .map((sentence, sIdx) => ({ sentence, sIdx }))
          .filter(({ sentence, sIdx }) => {
            if (!onlyHardFilter) return true;
            const sKey = `${pIdx}-${sIdx}`;
            const status = masteryMap.get(`${section.id}::${sKey}`);
            if (status === 'vocab_hard' || status === 'syntax_hard') return true;
            if (isEvidencePara) return true;
            const toks = sentence.match(/[A-Za-z][A-Za-z'-]{2,}/g) || [];
            return toks.some((t) => blindMarkedLemmas.has(lookupLocalVocab(t).lemma));
          });

        if (onlyHardFilter && visibleSentences.length === 0) return null;

        return (
          <div key={pIdx} className="space-y-2.5">
            <div className="flex items-center justify-between border-b border-[var(--border-subtle)] pb-1.5">
              <div className="flex items-center gap-2">
                <span className="rounded-lg bg-stone-500/15 px-2 py-0.5 text-xs font-extrabold">
                  第 {pIdx + 1} 段（共 {sentences.length} 句）
                </span>
                {isEvidencePara && (
                  <span className="rounded-full bg-amber-500/15 px-2.5 py-0.5 text-[11px] font-bold text-amber-800 dark:text-amber-300">
                    🎯 本段含真题出题定位句
                  </span>
                )}
              </div>

              {!paraAllCached && (
                <button
                  type="button"
                  disabled={generatingPara !== null}
                  onClick={() => void handleGenerateParagraph(pIdx, sentences)}
                  className="inline-flex items-center gap-1 rounded-lg border border-indigo-400/40 bg-indigo-500/10 px-2.5 py-1 text-[11px] font-bold text-indigo-700 hover:bg-indigo-500/20 dark:text-indigo-300 disabled:opacity-50"
                >
                  <Sparkles className="h-3 w-3" />
                  <span>{generatingPara === pIdx ? '精析中…' : 'AI 精读本段'}</span>
                </button>
              )}
            </div>

            {visibleSentences.map(({ sentence, sIdx }) => {
              const sKey = `${pIdx}-${sIdx}`;
              const note = notesMap[sKey];
              const mastery = masteryMap.get(`${section.id}::${sKey}`);
              const isRevealed = !maskTranslations || Boolean(revealedKeys[sKey]);
              const isCurrentlySpeaking = speakingKey === sKey;
              const imResult = imitateResults[sKey];

              const detectedTraps: { word: string; lemma: string; badge: string }[] = [];
              const seenTrap = new Set<string>();
              const tokens = sentence.split(/(\s+)/);
              for (const tok of tokens) {
                const cleaned = cleanWordToken(tok);
                if (!cleaned || cleaned.length < 3) continue;
                const { lemma, entry } = lookupLocalVocab(cleaned);
                if (seenTrap.has(lemma)) continue;
                if (blindMarkedLemmas.has(lemma)) {
                  seenTrap.add(lemma);
                  detectedTraps.push({ word: cleaned, lemma, badge: '⭐ 盲标生词' });
                } else if (entry?.polysemy) {
                  seenTrap.add(lemma);
                  detectedTraps.push({
                    word: cleaned,
                    lemma,
                    badge: `⚠️ 熟词僻义: ${entry.polysemy.examMeaning.slice(0, 14)}`,
                  });
                } else if (entry?.confusables?.length) {
                  seenTrap.add(lemma);
                  detectedTraps.push({
                    word: cleaned,
                    lemma,
                    badge: `⚡ 易混词(${entry.confusables[0].word})`,
                  });
                }
              }

              return (
                <div
                  key={sKey}
                  ref={(el) => {
                    sentenceCardRefs.current[sKey] = el;
                  }}
                  className={`rounded-2xl border p-3.5 transition-colors ${
                    isCurrentlySpeaking
                      ? 'border-blue-500 bg-blue-500/10 ring-2 ring-blue-500/35'
                      : mastery === 'syntax_hard'
                      ? 'border-rose-400/50 bg-rose-500/[0.04]'
                      : mastery === 'vocab_hard'
                      ? 'border-amber-400/50 bg-amber-500/[0.04]'
                      : mastery === 'mastered'
                      ? 'border-emerald-400/40 bg-emerald-500/[0.04]'
                      : 'border-[var(--border-subtle)] bg-[var(--bg-card)]/45'
                  }`}
                >
                  {/* Top meta bar */}
                  <div className="mb-2 flex flex-wrap items-center justify-between gap-2">
                    <div className="flex flex-wrap items-center gap-1.5">
                      <span className="font-mono text-[11px] font-bold text-[var(--text-secondary)]">
                        P{pIdx + 1}-S{sIdx + 1}
                      </span>
                      {note?.logicRole && (
                        <span
                          className={`rounded-full px-2 py-0.5 text-[11px] font-bold ${
                            LOGIC_ROLE_STYLE[note.logicRole] || LOGIC_ROLE_STYLE['例证细节']
                          }`}
                        >
                          {note.logicRole}
                        </span>
                      )}
                    </div>

                    {/* Sentence Actions */}
                    <div className="flex flex-wrap items-center gap-1">
                      <button
                        type="button"
                        onClick={() => toggleSpeak(sKey, sentence, 0.92)}
                        className={`inline-flex items-center gap-1 rounded-lg px-2 py-1 text-[11px] font-semibold ${
                          isCurrentlySpeaking
                            ? 'bg-blue-600 text-white'
                            : 'bg-[var(--bg-panel)] hover:bg-stone-500/15'
                        }`}
                      >
                        <Volume2 className="h-3 w-3" />
                        <span>{isCurrentlySpeaking ? '停止' : '朗读'}</span>
                      </button>

                      <button
                        type="button"
                        onClick={() => onRequestSentenceXray(sentence)}
                        className="inline-flex items-center gap-1 rounded-lg bg-indigo-500/10 px-2 py-1 text-[11px] font-semibold text-indigo-700 hover:bg-indigo-500/20 dark:text-indigo-300"
                      >
                        <Microscope className="h-3 w-3" />
                        <span>X光拆句</span>
                      </button>

                      <button
                        type="button"
                        onClick={() =>
                          setImitateOpenKey((prev) => (prev === sKey ? null : sKey))
                        }
                        className={`inline-flex items-center gap-1 rounded-lg px-2 py-1 text-[11px] font-semibold ${
                          imitateOpenKey === sKey
                            ? 'bg-emerald-600 text-white'
                            : 'bg-emerald-500/10 text-emerald-700 hover:bg-emerald-500/20 dark:text-emerald-300'
                        }`}
                      >
                        <PenLine className="h-3 w-3" />
                        <span>仿写</span>
                      </button>

                      <button
                        type="button"
                        title="已吃透"
                        onClick={() => void setSentenceStatus(sKey, 'mastered')}
                        className={`inline-flex items-center gap-0.5 rounded-lg px-2 py-1 text-[11px] font-semibold ${
                          mastery === 'mastered'
                            ? 'bg-emerald-600 text-white'
                            : 'bg-[var(--bg-panel)] text-[var(--text-secondary)]'
                        }`}
                      >
                        <CheckCircle2 className="h-3 w-3" />
                        <span>吃透</span>
                      </button>

                      <button
                        type="button"
                        title="生词卡壳"
                        onClick={() => void setSentenceStatus(sKey, 'vocab_hard')}
                        className={`inline-flex items-center gap-0.5 rounded-lg px-2 py-1 text-[11px] font-semibold ${
                          mastery === 'vocab_hard'
                            ? 'bg-amber-500 text-white'
                            : 'bg-[var(--bg-panel)] text-[var(--text-secondary)]'
                        }`}
                      >
                        <BookOpen className="h-3 w-3" />
                        <span>生词</span>
                      </button>

                      <button
                        type="button"
                        title="长难句卡壳"
                        onClick={() => void setSentenceStatus(sKey, 'syntax_hard')}
                        className={`inline-flex items-center gap-0.5 rounded-lg px-2 py-1 text-[11px] font-semibold ${
                          mastery === 'syntax_hard'
                            ? 'bg-rose-600 text-white'
                            : 'bg-[var(--bg-panel)] text-[var(--text-secondary)]'
                        }`}
                      >
                        <HelpCircle className="h-3 w-3" />
                        <span>难句</span>
                      </button>
                    </div>
                  </div>

                  {/* Clickable English Sentence */}
                  <div
                    style={{ fontSize: `${fontSizePx}px`, lineHeight: 1.75 }}
                    className="font-medium"
                  >
                    {tokens.map((tok, tIdx) => {
                      if (/^\s+$/.test(tok)) return <span key={tIdx}>{tok}</span>;
                      const cleaned = cleanWordToken(tok);
                      if (!cleaned || cleaned.length < 2) return <span key={tIdx}>{tok}</span>;
                      const { lemma } = lookupLocalVocab(cleaned);
                      const isBlind = blindMarkedLemmas.has(lemma);
                      const signalKind = highlightSignals ? detectSignalWordKind(cleaned) : null;
                      return (
                        <span
                          key={tIdx}
                          onClick={() =>
                            onTapWord({ word: cleaned, lemma, sentence, paraIndex: pIdx })
                          }
                          className={`cursor-pointer rounded px-0.5 hover:bg-blue-500/15 ${
                            isBlind
                              ? 'underline decoration-amber-500 decoration-wavy decoration-2 underline-offset-4 bg-amber-500/10'
                              : signalKind
                              ? SIGNAL_WORD_CLASSES[signalKind]
                              : ''
                          }`}
                        >
                          {tok}
                        </span>
                      );
                    })}
                  </div>

                  {/* Offline Auto-Detected Polysemy / Confusable / Blind Traps */}
                  {detectedTraps.length > 0 && (
                    <div className="mt-2 flex flex-wrap gap-1.5">
                      {detectedTraps.map((tr) => (
                        <button
                          key={tr.lemma}
                          type="button"
                          onClick={() =>
                            onTapWord({
                              word: tr.word,
                              lemma: tr.lemma,
                              sentence,
                              paraIndex: pIdx,
                            })
                          }
                          className="inline-flex items-center gap-1 rounded-lg border border-amber-500/30 bg-amber-500/10 px-2 py-0.5 text-[11px] font-semibold text-amber-800 hover:bg-amber-500/20 dark:text-amber-300"
                        >
                          <AlertTriangle className="h-3 w-3 shrink-0" />
                          <span>
                            <b>{tr.lemma}</b> · {tr.badge}
                          </span>
                        </button>
                      ))}
                    </div>
                  )}

                  {/* Feature 4: Sentence Imitation Mini-Drawer */}
                  {imitateOpenKey === sKey && (
                    <div className="mt-2.5 space-y-2 rounded-xl border border-emerald-500/30 bg-emerald-500/[0.06] p-3 text-xs">
                      <div className="font-bold text-emerald-800 dark:text-emerald-300">
                        ✍️ 句式仿写迁移（直接用于考研/六级写作提分）
                      </div>
                      <div className="flex gap-2">
                        <input
                          type="text"
                          value={imitateTopic}
                          onChange={(e) => setImitateTopic(e.target.value)}
                          placeholder="输入你想套用的作文主题，如：人工智能虽然提高了效率，但不能替代人类共情"
                          className="flex-1 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-panel)] px-2.5 py-1.5 text-xs focus:outline-none"
                        />
                        <button
                          type="button"
                          disabled={imitateLoadingKey === sKey}
                          onClick={() => void handleImitateSentence(sKey, sentence)}
                          className="shrink-0 rounded-lg bg-emerald-600 px-3 py-1.5 font-bold text-white"
                        >
                          {imitateLoadingKey === sKey ? '仿写中…' : '生成高分仿写'}
                        </button>
                      </div>

                      {imResult && (
                        <div className="space-y-1.5 rounded-lg bg-[var(--bg-panel)] p-2.5">
                          <div className="text-[11px] font-semibold text-indigo-600 dark:text-indigo-300">
                            📐 提炼公式：{imResult.formula}
                          </div>
                          <div className="text-sm font-bold leading-relaxed select-text">
                            {imResult.imitatedSentence}
                          </div>
                          <div className="text-[var(--text-secondary)]">
                            译：{imResult.chineseMeaning}
                          </div>
                          {imResult.highlightPhrases?.length > 0 && (
                            <div className="flex flex-wrap gap-1 pt-0.5">
                              {imResult.highlightPhrases.map((hp, i) => (
                                <span
                                  key={i}
                                  className="rounded bg-emerald-500/15 px-1.5 py-0.5 text-[11px] font-semibold text-emerald-700 dark:text-emerald-300"
                                >
                                  {hp}
                                </span>
                              ))}
                            </div>
                          )}
                        </div>
                      )}
                    </div>
                  )}

                  {/* AI Unified Structure + Translation + Highlights */}
                  {note && (
                    <div className="mt-2.5 space-y-2 border-t border-[var(--border-subtle)] pt-2.5 text-xs">
                      <div className="rounded-xl bg-[var(--bg-panel)] p-2.5 space-y-2">
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <div>
                            <span className="font-bold text-indigo-600 dark:text-indigo-300">
                              🎯 主干：
                            </span>
                            <span className="font-semibold">{note.mainTrunk}</span>
                          </div>
                        </div>

                        {/* Inline Color-Coded Syntax Structure Chunks */}
                        {note.clauses && note.clauses.length > 0 && (
                          <div className="space-y-1">
                            {note.clauses.map((cl, cIdx) => {
                              const cls =
                                CLAUSE_COLOR_CLASSES[cl.color] || CLAUSE_COLOR_CLASSES.blue;
                              return (
                                <div
                                  key={cIdx}
                                  className={`rounded-lg border-l-4 px-2.5 py-1.5 ${cls}`}
                                >
                                  <div className="flex flex-wrap items-baseline gap-1.5">
                                    <span className="rounded bg-white/80 px-1.5 py-0.5 text-[10px] font-bold text-stone-900 shadow-2xs dark:bg-black/40 dark:text-stone-100">
                                      {cl.role}
                                    </span>
                                    <span className="font-semibold">{cl.segment}</span>
                                    {cl.explanation && (
                                      <span className="text-[11px] opacity-80">
                                        （{cl.explanation}）
                                      </span>
                                    )}
                                  </div>
                                </div>
                              );
                            })}
                          </div>
                        )}

                        {isRevealed ? (
                          <div className="rounded-lg bg-emerald-500/10 px-2.5 py-2 leading-relaxed text-[var(--text-primary)]">
                            <span className="font-bold text-emerald-700 dark:text-emerald-300">
                              ✅ 译文：
                            </span>
                            <span>{note.translation}</span>
                          </div>
                        ) : (
                          <button
                            type="button"
                            onClick={() =>
                              setRevealedKeys((prev) => ({ ...prev, [sKey]: true }))
                            }
                            className="inline-flex items-center gap-1 rounded-lg bg-[var(--bg-card)] px-2.5 py-1 text-[11px] font-semibold text-blue-600 hover:bg-blue-500/10 dark:text-blue-300"
                          >
                            <Eye className="h-3 w-3" />
                            <span>先自己口译一遍，点此揭晓参考译文</span>
                          </button>
                        )}

                        {note.highlights && (
                          <div className="text-[11px] font-medium text-amber-700 dark:text-amber-300">
                            💡 精读提点：{note.highlights}
                          </div>
                        )}
                      </div>
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        );
      })}
    </div>
  );
};
