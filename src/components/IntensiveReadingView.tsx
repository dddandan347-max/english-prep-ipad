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
  Download,
  PenTool,
  ArrowRightLeft,
  BookmarkPlus,
} from 'lucide-react';
import { db, getAppSettings, updateAppSettings } from '@/db/database';
import {
  cleanWordToken,
  splitParagraphIntoSentences,
  computePassageComplexity,
} from '@/services/lemmatizer';
import { lookupLocalVocab } from '@/services/vocabIndexService';
import { detectSignalWordKind, SIGNAL_WORD_CLASSES } from '@/services/signalWordDetector';
import { findMatchingGrammarTopics } from '@/services/grammarNotes';
import {
  loadPrebuiltSection,
  type PrebuiltSectionData,
} from '@/services/prebuiltIntensiveService';
import {
  analyzeSentenceXray,
  generateParagraphIntensiveNotes,
  generateFullPassageDeepBreakdown,
  generatePassageLogicSkeleton,
  imitateSentenceWithAi,
  gradeUserImitationWithAi,
} from '@/services/deepseekService';
import {
  EDGE_TTS_VOICES,
  playSentencePronunciation,
  prefetchSentencePronunciation,
  cachePassageTtsOffline,
  stopAllSpeech,
} from '@/services/speechService';
import {
  InkAnchorOverlay,
  type ActiveInkConfig,
  type InkHistoryAction,
} from './InkAnchorOverlay';
import { GrammarNoteModal } from './GrammarNoteModal';
import {
  matchChineseClauseSpan,
  SentenceStructureDiagram,
} from './SentenceStructureDiagram';
import type { ExamCategory, ExamSection } from '@/types/exam';
import type { InkStroke } from '@/types/ink';
import { resolveReadingFontCss, type ReadingFontKey } from '@/config/readingFonts';
import type {
  IntensiveSentenceNote,
  SentenceClausePart,
  SentenceImitationResult,
  SentenceMasteryRecord,
  SynonymPairExtraction,
} from '@/types/vocab';

interface IntensiveReadingViewProps {
  section: ExamSection;
  category: ExamCategory;
  paperId?: string;
  round?: number;
  inkConfig?: ActiveInkConfig;
  intensiveStrokes?: InkStroke[];
  onInkHistoryPush?: (action: InkHistoryAction) => void;
  blindMarkedLemmas: Set<string>;
  highlightSignals: boolean;
  fontSizePx: number;
  fontFamily?: ReadingFontKey;
  evidenceParaIndices: Set<number>;
  onTapWord: (payload: {
    word: string;
    lemma: string;
    sentence: string;
    paraIndex: number;
  }) => void;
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

function extractGrammarTags(note?: IntensiveSentenceNote): string[] {
  if (!note) return [];
  const text = `${note.highlights || ''} ${(note.clauses || []).map((c) => `${c.role} ${c.explanation}`).join(' ')}`;
  return findMatchingGrammarTopics(text).map((g) => g.shortTag);
}

export const IntensiveReadingView: React.FC<IntensiveReadingViewProps> = ({
  section,
  category,
  paperId,
  round = 1,
  inkConfig,
  intensiveStrokes = [],
  onInkHistoryPush,
  blindMarkedLemmas,
  highlightSignals,
  fontSizePx,
  fontFamily = 'serif',
  evidenceParaIndices,
  onTapWord,
  onToast,
}) => {
  const intensiveCache = useLiveQuery(() => db.intensiveCache.get(section.id), [section.id]);
  const structureCache = useLiveQuery(() => db.structureCache.get(section.id), [section.id]);
  const [prebuiltSection, setPrebuiltSection] = useState<PrebuiltSectionData | null>(null);
  useEffect(() => {
    let alive = true;
    setPrebuiltSection(null);
    void loadPrebuiltSection(category, section.id).then((sec) => {
      if (alive) setPrebuiltSection(sec);
    });
    return () => {
      alive = false;
    };
  }, [category, section.id]);
  const sectionSynonyms = useLiveQuery(
    () => db.synonymCache.where('sectionId').equals(section.id).toArray(),
    [section.id],
    [] as SynonymPairExtraction[]
  );
  const masteryRecords = useLiveQuery(
    () => db.sentenceMastery.where('sectionId').equals(section.id).toArray(),
    [section.id],
    [] as SentenceMasteryRecord[]
  );
  const persistedImitations = useLiveQuery(
    async () => {
      const rows = await db.sentenceXrayCache
        .where('cacheKey')
        .startsWith(`imitate::${section.id}::`)
        .toArray();
      const map: Record<string, SentenceImitationResult> = {};
      for (const r of rows) {
        const sKey = r.cacheKey.replace(`imitate::${section.id}::`, '');
        map[sKey] = {
          formula: r.mainTrunk,
          imitatedSentence: r.literalTranslation || '',
          chineseMeaning: r.translation,
          highlightPhrases: (r.keyPhrases || []).map((kp) => kp.phrase),
        };
      }
      return map;
    },
    [section.id],
    {} as Record<string, SentenceImitationResult>
  );
  const persistedImitationGrades = useLiveQuery(
    async () => {
      const rows = await db.sentenceXrayCache
        .where('cacheKey')
        .startsWith(`imitate_grade::${section.id}::`)
        .toArray();
      const map: Record<
        string,
        { draft: string; score: number; comment: string; polished: string }
      > = {};
      for (const r of rows) {
        const sKey = r.cacheKey.replace(`imitate_grade::${section.id}::`, '');
        map[sKey] = {
          draft: r.sentence || '',
          score: Number(r.mainTrunk) || 0,
          comment: r.literalTranslation || '',
          polished: r.translation || '',
        };
      }
      return map;
    },
    [section.id],
    {} as Record<string, { draft: string; score: number; comment: string; polished: string }>
  );

  const masteryMap = useMemo(() => {
    const m = new Map<string, SentenceMasteryRecord['status']>();
    for (const r of masteryRecords || []) {
      m.set(r.id, r.status);
    }
    return m;
  }, [masteryRecords]);

  const userNoteMap = useMemo(() => {
    const m = new Map<string, string>();
    for (const r of masteryRecords || []) {
      if (r.userNote) m.set(r.id, r.userNote);
    }
    return m;
  }, [masteryRecords]);

  const [hoveredClauseByKey, setHoveredClauseByKey] = useState<
    Record<string, SentenceClausePart | null>
  >({});
  const [userNoteDrafts, setUserNoteDrafts] = useState<Record<string, string>>({});

  // Self-test mask & filters
  const [maskMode, setMaskMode] = useState<'open' | 'hard_only' | 'all'>('open');
  const [revealedKeys, setRevealedKeys] = useState<Record<string, boolean>>({});
  const [onlyHardFilter, setOnlyHardFilter] = useState(false);
  const [trunkOnlyMode, setTrunkOnlyMode] = useState(false);
  const [collapseMastered, setCollapseMastered] = useState(false);
  const [grammarFilter, setGrammarFilter] = useState<string>('all');
  const [intensiveDrawEnabled, setIntensiveDrawEnabled] = useState(false);
  const [generatingPara, setGeneratingPara] = useState<number | 'all' | null>(null);
  const [genProgress, setGenProgress] = useState<string>('');
  const [genPct, setGenPct] = useState<number>(0);
  const [failedParas, setFailedParas] = useState<number[]>([]);
  const genAbortRef = useRef<AbortController | null>(null);
  const [speakingKey, setSpeakingKey] = useState<string | null>(null);
  const [highlightedParaIdx, setHighlightedParaIdx] = useState<number | null>(null);

  // Logic Skeleton State
  const [skeletonLoading, setSkeletonLoading] = useState(false);
  const [skeletonCollapsed, setSkeletonCollapsed] = useState(false);

  // Sentence Imitation & User Grade State
  const [imitateOpenKey, setImitateOpenKey] = useState<string | null>(null);
  const [imitateTopic, setImitateTopic] = useState('');
  const [imitateLoadingKey, setImitateLoadingKey] = useState<string | null>(null);
  const [imitateResults, setImitateResults] = useState<Record<string, SentenceImitationResult>>({});
  const [userImitationDrafts, setUserImitationDrafts] = useState<Record<string, string>>({});
  const [userImitationGrades, setUserImitationGrades] = useState<
    Record<string, { score: number; comment: string; polished: string }>
  >({});
  const [singleAnalyzeLoadingKey, setSingleAnalyzeLoadingKey] = useState<string | null>(null);
  const [addedAnkiKeys, setAddedAnkiKeys] = useState<Record<string, boolean>>({});
  const [activeGrammarRole, setActiveGrammarRole] = useState<{
    role: string;
    sentence: string;
  } | null>(null);

  // Full-Passage Sequential Audio "磨耳朵" Player
  const [seqPlaying, setSeqPlaying] = useState(false);
  const [seqIndex, setSeqIndex] = useState(0);
  const [seqRate, setSeqRate] = useState<0.85 | 1.0 | 1.15>(1.0);
  const [seqRepeatPerSent, setSeqRepeatPerSent] = useState<1 | 2>(1);
  const [seqScope, setSeqScope] = useState<'all' | 'para' | 'hard'>('all');
  const [offlineCachingTts, setOfflineCachingTts] = useState(false);
  const seqCancelRef = useRef(false);
  const sentenceCardRefs = useRef<Record<string, HTMLDivElement | null>>({});
  const paraBlockRefs = useRef<Record<number, HTMLDivElement | null>>({});
  const appSettings = useLiveQuery(() => getAppSettings(), [], undefined);

  const complexity = useMemo(
    () => computePassageComplexity(section.paragraphs),
    [section.paragraphs]
  );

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
      genAbortRef.current?.abort();
      stopAllSpeech();
    };
  }, [section.id]);

  // Media Session controls for sequential audio
  useEffect(() => {
    if (!('mediaSession' in navigator) || !seqPlaying) return;
    const item = flatSentences[seqIndex];
    if (item) {
      navigator.mediaSession.metadata = new MediaMetadata({
        title: `${section.title} · P${item.pIdx + 1}-S${item.sIdx + 1}`,
        artist: '短短英语 · 全篇磨耳朵',
      });
    }
    navigator.mediaSession.setActionHandler('pause', stopSequentialListening);
    navigator.mediaSession.setActionHandler('nexttrack', () => {
      const next = Math.min(flatSentences.length - 1, seqIndex + 1);
      stopSequentialListening();
      void startSequentialListening(next);
    });
    navigator.mediaSession.setActionHandler('previoustrack', () => {
      const prev = Math.max(0, seqIndex - 1);
      stopSequentialListening();
      void startSequentialListening(prev);
    });
  }, [seqPlaying, seqIndex, flatSentences, section.title]);

  const startSequentialListening = async (startFromIdx: number) => {
    if (flatSentences.length === 0) {
      onToast('当前段落暂无可朗读的英文句子');
      return;
    }

    const baseItem = flatSentences[startFromIdx] || flatSentences[0];
    const indicesToPlay = flatSentences
      .map((_, idx) => idx)
      .filter((idx) => {
        if (idx < startFromIdx && seqScope !== 'para') return false;
        const item = flatSentences[idx];
        if (seqScope === 'para') return item.pIdx === baseItem.pIdx;
        if (seqScope === 'hard') {
          const st = masteryMap.get(`${section.id}::${item.key}`);
          return st === 'vocab_hard' || st === 'syntax_hard';
        }
        return true;
      });

    if (indicesToPlay.length === 0) {
      onToast('当前范围暂无可播放句子（可在句子上先标「生词/难句」或切回「全篇」）');
      return;
    }

    seqCancelRef.current = false;
    setSeqPlaying(true);

    do {
      for (let pos = 0; pos < indicesToPlay.length; pos++) {
        if (seqCancelRef.current) break;
        const i = indicesToPlay[pos];
        const item = flatSentences[i];
        setSeqIndex(i);
        setSpeakingKey(item.key);
        const cardEl = sentenceCardRefs.current[item.key];
        if (cardEl) {
          cardEl.scrollIntoView({ behavior: 'smooth', block: 'center' });
        }

        const nextPosIdx = indicesToPlay[pos + 1];
        if (typeof nextPosIdx === 'number') {
          void prefetchSentencePronunciation(flatSentences[nextPosIdx].sentence, seqRate);
        }

        for (let rep = 0; rep < seqRepeatPerSent; rep++) {
          if (seqCancelRef.current) break;
          await playSentencePronunciation(item.sentence, seqRate);
        }
      }
    } while (seqScope === 'para' && !seqCancelRef.current);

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

  const notesMap = useMemo(
    () => ({
      ...(prebuiltSection?.notesBySentenceKey || {}),
      ...(intensiveCache?.notesBySentenceKey || {}),
    }),
    [prebuiltSection?.notesBySentenceKey, intensiveCache?.notesBySentenceKey]
  );
  const activeSkeleton = structureCache || prebuiltSection?.skeleton || null;

  const handleGenerateParagraph = async (pIdx: number, sentences: string[]) => {
    setGeneratingPara(pIdx);
    try {
      await generateParagraphIntensiveNotes({
        sectionId: section.id,
        paraIndex: pIdx,
        sentences,
        category,
      });
      setFailedParas((prev) => prev.filter((x) => x !== pIdx));
      onToast(`✅ 第 ${pIdx + 1} 段逐句精读已生成并缓存`);
    } catch (err) {
      onToast(err instanceof Error ? err.message : '生成精读失败');
    } finally {
      setGeneratingPara(null);
    }
  };

  const handleGenerateAll = async () => {
    const ctrl = new AbortController();
    genAbortRef.current = ctrl;
    setGeneratingPara('all');
    setGenPct(5);
    setFailedParas([]);
    try {
      const res = await generateFullPassageDeepBreakdown({
        sectionId: section.id,
        paragraphs: section.paragraphs,
        parsedParagraphs: parsedParagraphs.map((p) => ({
          pIdx: p.pIdx,
          sentences: p.sentences,
        })),
        category,
        existingNotes: notesMap,
        signal: ctrl.signal,
        onProgress: (msg, pct) => {
          setGenProgress(msg);
          if (typeof pct === 'number') setGenPct(pct);
        },
      });
      setFailedParas(res.failedParas);
      setSkeletonCollapsed(false);
      if (ctrl.signal.aborted) {
        onToast('⏹️ 已取消剩余段落拆解（已完成段落已保存）');
      } else if (res.failedParas.length > 0) {
        onToast(`⚠️ 部分段落超时（第 ${res.failedParas.map((i) => i + 1).join(',')} 段可单独点重试）`);
      } else {
        onToast('🎉 全篇逻辑骨架 + 所有句子的结构色块与译文已一次拆完并缓存！');
      }
    } catch (err) {
      onToast(err instanceof Error ? err.message : '全篇精拆中断（请检查 DeepSeek Key）');
    } finally {
      genAbortRef.current = null;
      setGeneratingPara(null);
      setGenProgress('');
      setGenPct(0);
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
        sectionId: section.id,
        sentenceKey: sKey,
      });
      setImitateResults((prev) => ({ ...prev, [sKey]: res }));
    } catch (err) {
      onToast(err instanceof Error ? err.message : '句式仿写生成失败');
    } finally {
      setImitateLoadingKey(null);
    }
  };

  const handleGradeOwnImitation = async (sKey: string, sentence: string) => {
    const draft = (
      userImitationDrafts[sKey] ??
      persistedImitationGrades?.[sKey]?.draft ??
      ''
    ).trim();
    if (!draft) {
      onToast('请先写下你的仿写英文句');
      return;
    }
    setImitateLoadingKey(sKey);
    try {
      const grade = await gradeUserImitationWithAi({
        sourceSentence: sentence,
        userImitation: draft,
      });
      setUserImitationGrades((prev) => ({ ...prev, [sKey]: grade }));
      await db.sentenceXrayCache.put({
        cacheKey: `imitate_grade::${section.id}::${sKey}`,
        sentence: draft,
        sourceLabel: `${section.title} · 自写点评`,
        mainTrunk: String(grade.score),
        translation: grade.polished,
        literalTranslation: grade.comment,
        clauses: [],
        keyPhrases: [],
        createdAt: Date.now(),
      });
    } catch (err) {
      onToast(err instanceof Error ? err.message : 'AI 点评失败');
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
    const existingNote = userNoteMap.get(id);
    if (current === status) {
      if (existingNote) {
        await db.sentenceMastery.put({
          id,
          sectionId: section.id,
          status: 'note_only',
          userNote: existingNote,
          updatedAt: Date.now(),
        });
      } else {
        await db.sentenceMastery.delete(id);
      }
    } else {
      await db.sentenceMastery.put({
        id,
        sectionId: section.id,
        status,
        userNote: existingNote,
        updatedAt: Date.now(),
      });
    }
  };

  const saveSentenceUserNote = async (sKey: string, rawText: string) => {
    const id = `${section.id}::${sKey}`;
    const trimmed = rawText.trim();
    const existingStatus = masteryMap.get(id);
    if (!trimmed) {
      if (!existingStatus || existingStatus === 'note_only') {
        await db.sentenceMastery.delete(id);
      } else {
        await db.sentenceMastery.put({
          id,
          sectionId: section.id,
          status: existingStatus,
          updatedAt: Date.now(),
        });
      }
      return;
    }
    await db.sentenceMastery.put({
      id,
      sectionId: section.id,
      status: existingStatus || 'note_only',
      userNote: trimmed,
      updatedAt: Date.now(),
    });
    onToast('📝 句子心得已保存');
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

  const availableGrammarTags = useMemo(() => {
    const set = new Set<string>();
    for (const n of Object.values(notesMap)) {
      for (const t of extractGrammarTags(n)) set.add(t);
    }
    return Array.from(set);
  }, [notesMap]);

  const matchedSynonymsBySentence = useMemo(() => {
    const allPairs = (sectionSynonyms || []).flatMap((rec) => rec.pairs || []);
    return (sentence: string) => {
      const lower = sentence.toLowerCase();
      return allPairs.filter(
        (p) => p.passagePhrase.length >= 4 && lower.includes(p.passagePhrase.toLowerCase())
      );
    };
  }, [sectionSynonyms]);

  const sentenceMetaByKey = useMemo(() => {
    const map = new Map<
      string,
      {
        tokens: string[];
        gTags: string[];
        matchedSyns: ReturnType<typeof matchedSynonymsBySentence>;
        detectedTraps: { word: string; lemma: string; badge: string }[];
        hasBlindWord: boolean;
      }
    >();
    for (const item of flatSentences) {
      const note = notesMap[item.key];
      const gTags = extractGrammarTags(note);
      const matchedSyns = matchedSynonymsBySentence(item.sentence);
      const detectedTraps: { word: string; lemma: string; badge: string }[] = [];
      const seenTrap = new Set<string>();
      let hasBlindWord = false;
      const tokens = item.sentence.split(/(\s+)/);
      for (const tok of tokens) {
        const cleaned = cleanWordToken(tok);
        if (!cleaned || cleaned.length < 3) continue;
        const { lemma, entry } = lookupLocalVocab(cleaned);
        const isBlind = blindMarkedLemmas.has(lemma);
        if (isBlind) hasBlindWord = true;
        if (seenTrap.has(lemma)) continue;
        if (isBlind) {
          seenTrap.add(lemma);
          detectedTraps.push({ word: cleaned, lemma, badge: '考场盲标生词' });
        } else if (entry?.polysemy) {
          seenTrap.add(lemma);
          detectedTraps.push({
            word: cleaned,
            lemma,
            badge: `熟词僻义：${entry.polysemy.examMeaning}`,
          });
        } else if (entry?.confusables && entry.confusables.length > 0) {
          seenTrap.add(lemma);
          detectedTraps.push({
            word: cleaned,
            lemma,
            badge: `易混：${entry.confusables.map((c) => c.word).slice(0, 2).join('/')}`,
          });
        }
      }
      map.set(item.key, { tokens, gTags, matchedSyns, detectedTraps, hasBlindWord });
    }
    return map;
  }, [flatSentences, notesMap, matchedSynonymsBySentence, blindMarkedLemmas]);

  const handleAnalyzeSingleSentence = async (sKey: string, sentence: string) => {
    setSingleAnalyzeLoadingKey(sKey);
    try {
      const res = await analyzeSentenceXray(sentence, section.title, section.id, category);
      const existing = await db.intensiveCache.get(section.id);
      const prevMap = existing?.notesBySentenceKey || {};
      const prevNote = prevMap[sKey];
      const nextNote: IntensiveSentenceNote = {
        sentenceKey: sKey,
        sentence,
        logicRole: prevNote?.logicRole || '核心句型',
        mainTrunk: res.mainTrunk,
        translation: res.translation,
        highlights:
          res.keyPhrases && res.keyPhrases.length > 0
            ? res.keyPhrases.map((k) => `${k.phrase}（${k.meaning}）`).join(' · ')
            : prevNote?.highlights || '',
        clauses: res.clauses,
      };
      await db.intensiveCache.put({
        sectionId: section.id,
        notesBySentenceKey: { ...prevMap, [sKey]: nextNote },
        updatedAt: Date.now(),
      });
    } catch (err) {
      onToast(err instanceof Error ? err.message : '单句拆解失败');
    } finally {
      setSingleAnalyzeLoadingKey((cur) => (cur === sKey ? null : cur));
    }
  };

  const handleAddSingleSentenceToAnki = async (
    sKey: string,
    sentence: string,
    note: IntensiveSentenceNote
  ) => {
    const appSettings = await getAppSettings();
    const deckName =
      category === 'cet6'
        ? appSettings.ankiCet6VocabDeck
        : appSettings.ankiKaoyanSentenceDeck;
    const clausesHtml = (note.clauses || [])
      .map(
        (c) =>
          `<div style="margin:5px 0;padding:6px 10px;border-left:3px solid #6366f1;background:rgba(99,102,241,0.08);border-radius:4px;"><b>[${c.role}]</b> ${c.segment}<br/><span style="font-size:13px;color:#6b7280;">${c.explanation}</span></div>`
      )
      .join('');
    await db.ankiQueue.put({
      id: `anki_sent_${section.id}_${sKey}_${Date.now()}`,
      kind: 'sentence_xray',
      deckName,
      tags: [section.title.replace(/\s+/g, '_'), '长难句拆解'],
      sentence,
      mainTrunk: note.mainTrunk || '',
      clausesHtml,
      translation: note.translation || '',
      keyPhrasesHtml: note.highlights || '',
      sourceLabel: section.title,
      exportedToAnki: false,
      createdAt: Date.now(),
    });
    setAddedAnkiKeys((prev) => ({ ...prev, [sKey]: true }));
    onToast('✅ 已将该长难句加入 Anki 制卡篮');
  };

  const handleBatchAddHardSentencesToAnki = async () => {
    const hardNotes = Object.values(notesMap).filter((n) => (n.clauses?.length || 0) > 0);
    if (hardNotes.length === 0) {
      onToast('尚无已拆解的长难句，请先点击「一键全篇深度精拆」');
      return;
    }
    const appSettings = await getAppSettings();
    const deckName =
      category === 'cet6'
        ? appSettings.ankiCet6VocabDeck
        : appSettings.ankiKaoyanSentenceDeck;
    const now = Date.now();
    const existing = await db.ankiQueue.toArray();
    const existingSents = new Set(existing.map((x) => (x.sentence || '').trim()));
    const toInsert = hardNotes
      .filter((n) => !existingSents.has(n.sentence.trim()))
      .map((n, idx) => ({
        id: `anki_hard_${section.id}_${idx}_${now}`,
        kind: 'sentence_xray' as const,
        deckName,
        tags: [section.title.replace(/\s+/g, '_'), '批量难句'],
        sentence: n.sentence,
        mainTrunk: n.mainTrunk,
        clausesHtml: (n.clauses || [])
          .map(
            (c) =>
              `<div class="ep-clause"><span class="ep-clause-role">${c.role}</span>: <b>${c.segment}</b>${c.explanation ? `<br/><span style="color:#4b5563">${c.explanation}</span>` : ''}</div>`
          )
          .join(''),
        translation: n.translation,
        keyPhrasesHtml: n.highlights ? `<div>${n.highlights}</div>` : '',
        sourceLabel: `${section.title} (${n.sentenceKey})`,
        exportedToAnki: false,
        createdAt: now + idx,
      }));
    if (toInsert.length > 0) {
      await db.ankiQueue.bulkPut(toInsert);
      onToast(`✅ 已批量加入 ${toInsert.length} 句长难句到 Anki 制卡篮`);
    } else {
      onToast('当前篇全部长难句已在 Anki 制卡篮中');
    }
  };

  const allSentencesHaveNotes =
    flatSentences.length > 0 &&
    flatSentences.every((item) => {
      const n = notesMap[item.key];
      return Boolean(n && n.clauses && n.clauses.length > 0);
    });

  const contentBody = (
    <div className="space-y-3.5">
      {/* Calm Two-Tier Studio Header */}
      <div className="space-y-2 rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-card)]/70 p-2.5">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex flex-wrap items-center gap-1.5">
            {(!allSentencesHaveNotes || failedParas.length > 0 || generatingPara === 'all') && (
              <button
                type="button"
                disabled={generatingPara !== null}
                onClick={() => void handleGenerateAll()}
                className="inline-flex items-center gap-1.5 rounded-lg bg-indigo-600 px-3 py-1 text-xs font-bold text-white hover:bg-indigo-700 disabled:opacity-65"
              >
                <Sparkles className="h-3.5 w-3.5" />
                <span>
                  {generatingPara === 'all'
                    ? `${genProgress || '精拆中…'} (${genPct}%)`
                    : 'AI 精拆全篇'}
                </span>
              </button>
            )}

            {generatingPara === 'all' && (
              <button
                type="button"
                onClick={() => genAbortRef.current?.abort()}
                className="rounded-lg bg-rose-500/12 px-2 py-1 text-xs font-bold text-rose-700"
              >
                取消
              </button>
            )}

            {!activeSkeleton && (
              <button
                type="button"
                disabled={skeletonLoading}
                onClick={() => void handleGenerateSkeleton()}
                className="inline-flex items-center gap-1 rounded-lg bg-[var(--bg-panel)] px-2.5 py-1 text-xs font-semibold text-[var(--text-primary)] hover:bg-blue-500/10 disabled:opacity-55"
              >
                <Compass className="h-3.5 w-3.5 text-blue-600" />
                <span>{skeletonLoading ? '提炼中…' : '逻辑骨架'}</span>
              </button>
            )}

            <button
              type="button"
              onClick={() =>
                setMaskMode((m) => (m === 'open' ? 'hard_only' : m === 'hard_only' ? 'all' : 'open'))
              }
              className={`inline-flex items-center gap-1 rounded-lg px-2.5 py-1 text-xs font-semibold ${
                maskMode !== 'open'
                  ? 'bg-amber-500/15 text-amber-800 dark:text-amber-300'
                  : 'bg-[var(--bg-panel)] text-[var(--text-secondary)]'
              }`}
            >
              {maskMode === 'open' ? <Eye className="h-3.5 w-3.5" /> : <EyeOff className="h-3.5 w-3.5" />}
              <span>
                {maskMode === 'open' ? '译文显' : maskMode === 'hard_only' ? '遮难句' : '全遮译'}
              </span>
            </button>

            <button
              type="button"
              onClick={() => setTrunkOnlyMode((v) => !v)}
              className={`rounded-lg px-2 py-1 text-xs font-semibold ${
                trunkOnlyMode
                  ? 'bg-indigo-600 text-white'
                  : 'bg-[var(--bg-panel)] text-[var(--text-secondary)]'
              }`}
            >
              只看主干
            </button>

            <button
              type="button"
              onClick={() => setCollapseMastered((v) => !v)}
              className={`rounded-lg px-2 py-1 text-xs font-semibold ${
                collapseMastered
                  ? 'bg-emerald-600 text-white'
                  : 'bg-[var(--bg-panel)] text-[var(--text-secondary)]'
              }`}
            >
              {collapseMastered ? '展开吃透' : '折叠吃透'}
            </button>

            <button
              type="button"
              onClick={() => setOnlyHardFilter((v) => !v)}
              className={`inline-flex items-center gap-1 rounded-lg px-2 py-1 text-xs font-semibold ${
                onlyHardFilter
                  ? 'bg-rose-500/15 text-rose-700 dark:text-rose-300'
                  : 'bg-[var(--bg-panel)] text-[var(--text-secondary)]'
              }`}
            >
              <Filter className="h-3 w-3" />
              <span>{onlyHardFilter ? '仅难句' : '全部句'}</span>
            </button>

            {availableGrammarTags.length > 0 && (
              <select
                value={grammarFilter}
                onChange={(e) => setGrammarFilter(e.target.value)}
                className="rounded-lg bg-[var(--bg-panel)] px-2 py-1 text-xs font-semibold text-[var(--text-secondary)]"
              >
                <option value="all">全部语法</option>
                {availableGrammarTags.map((t) => (
                  <option key={t} value={t}>
                    {t}
                  </option>
                ))}
              </select>
            )}

            {paperId && inkConfig && (
              <button
                type="button"
                onClick={() => setIntensiveDrawEnabled((v) => !v)}
                className={`inline-flex items-center gap-1 rounded-lg px-2 py-1 text-xs font-semibold ${
                  intensiveDrawEnabled
                    ? 'bg-blue-600 text-white'
                    : 'bg-[var(--bg-panel)] text-[var(--text-secondary)]'
                }`}
              >
                <PenTool className="h-3 w-3" />
                <span>{intensiveDrawEnabled ? '画线中' : '划斜杠'}</span>
              </button>
            )}

            {Object.keys(notesMap).length > 0 && (
              <button
                type="button"
                onClick={() => void handleBatchAddHardSentencesToAnki()}
                className="inline-flex items-center gap-1 rounded-lg bg-emerald-500/12 px-2 py-1 text-xs font-semibold text-emerald-700 dark:text-emerald-300"
              >
                <BookmarkPlus className="h-3 w-3" />
                <span>难句入库</span>
              </button>
            )}
          </div>

          {flatSentences.length > 0 && (
            <span className="text-[11px] font-medium text-[var(--text-secondary)]">
              {(() => {
                let masteredCnt = 0;
                let hardCnt = 0;
                for (const s of flatSentences) {
                  const st = masteryMap.get(`${section.id}::${s.key}`);
                  if (st === 'mastered') masteredCnt++;
                  else if (st === 'vocab_hard' || st === 'syntax_hard') hardCnt++;
                }
                return `吃透 ${masteredCnt}/${flatSentences.length}${hardCnt > 0 ? ` · 卡壳 ${hardCnt}` : ''} · 难词 ${complexity.hardWordRatio}%`;
              })()}
            </span>
          )}
        </div>

        {/* Slim Sequential Audio Bar */}
        <div className="flex flex-wrap items-center gap-1.5 border-t border-[var(--border-subtle)]/70 pt-2 text-xs">
          <Headphones className="h-3.5 w-3.5 text-blue-600" />
          <span className="font-semibold text-[var(--text-secondary)]">磨耳朵</span>
          {!seqPlaying ? (
            <button
              type="button"
              onClick={() => void startSequentialListening(seqIndex)}
              className="inline-flex items-center gap-1 rounded-md bg-blue-600 px-2 py-0.5 text-[11px] font-bold text-white"
            >
              <Play className="h-3 w-3" /> 播放
            </button>
          ) : (
            <>
              <button
                type="button"
                onClick={stopSequentialListening}
                className="inline-flex items-center gap-1 rounded-md bg-amber-500 px-2 py-0.5 text-[11px] font-bold text-white"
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
                className="rounded-md bg-[var(--bg-panel)] p-1"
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
                className="rounded-md bg-[var(--bg-panel)] p-1"
              >
                <Square className="h-3 w-3" />
              </button>
            </>
          )}

          <select
            value={seqScope}
            onChange={(e) => setSeqScope(e.target.value as 'all' | 'para' | 'hard')}
            className="rounded-md bg-[var(--bg-panel)] px-1.5 py-0.5 text-[11px] font-semibold"
          >
            <option value="all">顺序全篇</option>
            <option value="para">循环本段</option>
            <option value="hard">只听难句</option>
          </select>

          <button
            type="button"
            onClick={() => setSeqRepeatPerSent((r) => (r === 1 ? 2 : 1))}
            className="rounded-md bg-[var(--bg-panel)] px-1.5 py-0.5 font-mono text-[11px] font-semibold"
          >
            {seqRepeatPerSent}遍
          </button>

          <button
            type="button"
            onClick={() =>
              setSeqRate((r) => (r === 1.0 ? 1.15 : r === 1.15 ? 0.85 : 1.0))
            }
            className="rounded-md bg-[var(--bg-panel)] px-1.5 py-0.5 font-mono text-[11px] font-semibold"
          >
            {seqRate}x
          </button>

          <select
            aria-label="选择精读朗读音色"
            value={appSettings?.ttsVoice || 'auto'}
            onChange={(e) => {
              void updateAppSettings({ ttsVoice: e.target.value });
            }}
            className="rounded-md bg-[var(--bg-panel)] px-1.5 py-0.5 text-[11px] font-medium"
          >
            {EDGE_TTS_VOICES.map((v) => (
              <option key={v.id} value={v.id}>
                {v.label}
              </option>
            ))}
          </select>

          <button
            type="button"
            disabled={offlineCachingTts}
            title="把整篇 Edge 真人语音预先存进本地，无网地铁也能听"
            onClick={async () => {
              setOfflineCachingTts(true);
              try {
                const count = await cachePassageTtsOffline(
                  flatSentences.map((s) => s.sentence),
                  seqRate
                );
                onToast(`📥 已预缓存 ${count} 句神经网络语音`);
              } finally {
                setOfflineCachingTts(false);
              }
            }}
            className="inline-flex items-center gap-0.5 rounded-md bg-[var(--bg-panel)] px-1.5 py-0.5 text-[11px] font-semibold hover:bg-blue-500/15"
          >
            <Download className="h-3 w-3" />
            <span>{offlineCachingTts ? '离线中…' : '预下语音'}</span>
          </button>

          {seqPlaying && flatSentences[seqIndex] && (
            <span className="font-mono text-[11px] text-blue-600">
              P{flatSentences[seqIndex].pIdx + 1}-S{flatSentences[seqIndex].sIdx + 1}
            </span>
          )}
        </div>
      </div>

      {/* Signal Words Legend */}
      {highlightSignals && (
        <div className="flex flex-wrap items-center gap-2 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-card)] px-3 py-1.5 text-[11px]">
          <span className="font-bold">🧭 路标词雷达：</span>
          <span className={`rounded px-1.5 py-0.5 ${SIGNAL_WORD_CLASSES.contrast}`}>转折让步</span>
          <span className={`rounded px-1.5 py-0.5 ${SIGNAL_WORD_CLASSES.cause}`}>因果结论</span>
          <span className={`rounded px-1.5 py-0.5 ${SIGNAL_WORD_CLASSES.positive}`}>正向态度</span>
          <span className={`rounded px-1.5 py-0.5 ${SIGNAL_WORD_CLASSES.negative}`}>批评/质疑态度</span>
        </div>
      )}

      {/* Passage Logic Skeleton Card with Paragraph Jump */}
      {activeSkeleton && (
        <div className="rounded-2xl border border-blue-500/30 bg-blue-500/[0.06] p-3.5 text-xs space-y-2.5">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2">
              <Compass className="h-4 w-4 text-blue-600" />
              <span className="text-sm font-extrabold text-blue-800 dark:text-blue-300">
                全篇行文逻辑骨架图（点 P1/P2 可直跳对应段落）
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
                  {activeSkeleton.mainIdea}
                </div>
                <div>
                  <b className="text-rose-700 dark:text-rose-300">🎭 作者态度：</b>
                  {activeSkeleton.authorAttitude}
                </div>
                <div>
                  <b className="text-emerald-700 dark:text-emerald-300">🔗 行文脉络：</b>
                  {activeSkeleton.logicArc}
                </div>
              </div>

              <div className="grid grid-cols-1 gap-1.5 sm:grid-cols-2">
                {activeSkeleton.paraRoles.map((pr) => (
                  <button
                    key={pr.paraIndex}
                    type="button"
                    onClick={() => {
                      setHighlightedParaIdx(pr.paraIndex);
                      paraBlockRefs.current[pr.paraIndex]?.scrollIntoView({
                        behavior: 'smooth',
                        block: 'start',
                      });
                      window.setTimeout(() => setHighlightedParaIdx(null), 2200);
                    }}
                    className="flex items-start gap-2 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-panel)] px-2.5 py-2 text-left hover:border-blue-500 transition-colors"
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
                  </button>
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
        const isFailed = failedParas.includes(pIdx);

        const visibleSentences = sentences
          .map((sentence, sIdx) => ({ sentence, sIdx }))
          .filter(({ sentence, sIdx }) => {
            const sKey = `${pIdx}-${sIdx}`;
            const note = notesMap[sKey];
            if (grammarFilter !== 'all') {
              if (!extractGrammarTags(note).includes(grammarFilter)) return false;
            }
            if (!onlyHardFilter) return true;
            const status = masteryMap.get(`${section.id}::${sKey}`);
            if (status === 'vocab_hard' || status === 'syntax_hard') return true;
            if (isEvidencePara) return true;
            return Boolean(sentenceMetaByKey.get(sKey)?.hasBlindWord);
          });

        if ((onlyHardFilter || grammarFilter !== 'all') && visibleSentences.length === 0) {
          return null;
        }

        return (
          <div
            key={pIdx}
            ref={(el) => {
              paraBlockRefs.current[pIdx] = el;
            }}
            className={`space-y-2.5 rounded-2xl p-1 transition-all ${
              highlightedParaIdx === pIdx ? 'ring-2 ring-blue-500/70 bg-blue-500/[0.04]' : ''
            }`}
          >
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

              {(!paraAllCached || isFailed) && (
                <button
                  type="button"
                  disabled={generatingPara !== null}
                  onClick={() => void handleGenerateParagraph(pIdx, sentences)}
                  className={`inline-flex items-center gap-1 rounded-lg border px-2.5 py-1 text-[11px] font-bold disabled:opacity-50 ${
                    isFailed
                      ? 'border-rose-500/40 bg-rose-500/15 text-rose-700'
                      : 'border-indigo-400/40 bg-indigo-500/10 text-indigo-700 hover:bg-indigo-500/20 dark:text-indigo-300'
                  }`}
                >
                  <Sparkles className="h-3 w-3" />
                  <span>
                    {generatingPara === pIdx ? '精析中…' : isFailed ? '重试本段' : 'AI 精读本段'}
                  </span>
                </button>
              )}
            </div>

            {visibleSentences.map(({ sentence, sIdx }) => {
              const sKey = `${pIdx}-${sIdx}`;
              const note = notesMap[sKey];
              const mastery = masteryMap.get(`${section.id}::${sKey}`);
              const shouldMask =
                maskMode === 'all' || (maskMode === 'hard_only' && mastery === 'syntax_hard');
              const isRevealed = !shouldMask || Boolean(revealedKeys[sKey]);
              const isCurrentlySpeaking = speakingKey === sKey;
              const imResult = imitateResults[sKey] || persistedImitations?.[sKey];
              const meta = sentenceMetaByKey.get(sKey);
              const tokens = meta?.tokens || sentence.split(/(\s+)/);
              const gTags = meta?.gTags || [];
              const matchedSyns = meta?.matchedSyns || [];
              const detectedTraps = meta?.detectedTraps || [];

              const cardBorder = isCurrentlySpeaking
                ? 'border-blue-500 ring-2 ring-blue-500/35 bg-blue-500/[0.06]'
                : mastery === 'mastered'
                ? 'border-emerald-500/40 bg-emerald-500/[0.04]'
                : mastery === 'syntax_hard'
                ? 'border-rose-500/45 bg-rose-500/[0.04]'
                : mastery === 'vocab_hard'
                ? 'border-amber-500/45 bg-amber-500/[0.04]'
                : 'border-[var(--border-subtle)] bg-[var(--bg-card)]';

              return (
                <div
                  key={sKey}
                  ref={(el) => {
                    sentenceCardRefs.current[sKey] = el;
                  }}
                  className={`rounded-2xl border p-3.5 transition-all ${cardBorder}`}
                >
                  {/* Sentence Header */}
                  <div className="mb-2 flex flex-wrap items-center justify-between gap-2">
                    <div className="flex flex-wrap items-center gap-1.5">
                      <span className="rounded-md bg-stone-500/15 px-1.5 py-0.5 font-mono text-[11px] font-bold">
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
                      {gTags.map((gt) => (
                        <button
                          key={gt}
                          type="button"
                          title={`点击打开「${gt}」语法笔记`}
                          onClick={() => setActiveGrammarRole({ role: gt, sentence })}
                          className="rounded-md bg-indigo-500/12 px-1.5 py-0.5 text-[10px] font-semibold text-indigo-700 underline decoration-indigo-400/50 decoration-dotted underline-offset-2 hover:bg-indigo-500/20 dark:text-indigo-300"
                        >
                          #{gt}
                        </button>
                      ))}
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

                      {!note && (
                        <button
                          type="button"
                          disabled={singleAnalyzeLoadingKey === sKey}
                          onClick={() => void handleAnalyzeSingleSentence(sKey, sentence)}
                          className="inline-flex items-center gap-1 rounded-lg bg-indigo-500/12 px-2 py-1 text-[11px] font-semibold text-indigo-700 hover:bg-indigo-500/20 disabled:opacity-50 dark:text-indigo-300"
                        >
                          <Microscope className="h-3 w-3" />
                          <span>{singleAnalyzeLoadingKey === sKey ? '拆解中…' : '拆句'}</span>
                        </button>
                      )}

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
                        <span>仿写{imResult ? ' ✓' : ''}</span>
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

                  {/* #94 Collapse body when sentence is mastered & collapseMastered is enabled */}
                  {collapseMastered && mastery === 'mastered' ? (
                    <div className="truncate text-xs text-emerald-700/80 dark:text-emerald-300/80">
                      ✅ 已吃透：{sentence}
                    </div>
                  ) : (
                  <>
                  {/* Clickable English Sentence */}
                  <div
                    style={{
                      fontSize: `${fontSizePx}px`,
                      lineHeight: 1.75,
                      fontFamily: resolveReadingFontCss(fontFamily),
                    }}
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

                  {/* Synonym Matches Linked Directly to Sentence */}
                  {matchedSyns.length > 0 && (
                    <div className="mt-2 flex flex-wrap gap-1.5">
                      {matchedSyns.map((sp, spIdx) => (
                        <span
                          key={spIdx}
                          className="inline-flex items-center gap-1 rounded-lg border border-emerald-500/35 bg-emerald-500/12 px-2 py-0.5 text-[11px] font-semibold text-emerald-800 dark:text-emerald-200"
                        >
                          <ArrowRightLeft className="h-3 w-3" />
                          同义改写：{sp.passagePhrase} ↔ {sp.optionPhrase}
                        </span>
                      ))}
                    </div>
                  )}

                  {/* Offline Traps */}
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

                  {/* Sentence Imitation & AI Self-Attempt Grading */}
                  {imitateOpenKey === sKey && (
                    <div className="mt-2.5 space-y-2 rounded-xl border border-emerald-500/30 bg-emerald-500/[0.06] p-3 text-xs">
                      <div className="font-bold text-emerald-800 dark:text-emerald-300">
                        ✍️ 句式仿写迁移与自写 AI 精修（结果自动永久缓存）
                      </div>
                      <div className="flex gap-2">
                        <input
                          type="text"
                          value={imitateTopic}
                          onChange={(e) => setImitateTopic(e.target.value)}
                          placeholder="输入作文主题，如：人工智能提高了效率，但不能替代人类共情"
                          className="flex-1 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-panel)] px-2.5 py-1.5 text-xs focus:outline-none"
                        />
                        <button
                          type="button"
                          disabled={imitateLoadingKey === sKey}
                          onClick={() => void handleImitateSentence(sKey, sentence)}
                          className="shrink-0 rounded-lg bg-emerald-600 px-3 py-1.5 font-bold text-white"
                        >
                          {imitateLoadingKey === sKey ? '生成中…' : 'AI 示范仿写'}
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
                          <div className="text-[var(--text-secondary)]">译：{imResult.chineseMeaning}</div>
                        </div>
                      )}

                      <div className="flex gap-2 pt-1">
                        <input
                          type="text"
                          value={
                            userImitationDrafts[sKey] ??
                            persistedImitationGrades?.[sKey]?.draft ??
                            ''
                          }
                          onChange={(e) =>
                            setUserImitationDrafts((prev) => ({ ...prev, [sKey]: e.target.value }))
                          }
                          placeholder="自己试着仿写一句英文，点右侧让 DeepSeek 评分润色…"
                          className="flex-1 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-panel)] px-2.5 py-1.5 text-xs focus:outline-none"
                        />
                        <button
                          type="button"
                          disabled={imitateLoadingKey === sKey}
                          onClick={() => void handleGradeOwnImitation(sKey, sentence)}
                          className="shrink-0 rounded-lg bg-indigo-600 px-3 py-1.5 font-bold text-white"
                        >
                          点评我的仿写
                        </button>
                      </div>

                      {(() => {
                        const activeGrade =
                          userImitationGrades[sKey] || persistedImitationGrades?.[sKey];
                        if (!activeGrade) return null;
                        return (
                          <div className="rounded-lg border border-indigo-500/25 bg-[var(--bg-panel)] p-2.5 space-y-1">
                            <div className="font-bold text-indigo-700 dark:text-indigo-300">
                              得分：{activeGrade.score}/10 · {activeGrade.comment}
                            </div>
                            <div className="text-emerald-700 dark:text-emerald-300 font-semibold">
                              润色升级：{activeGrade.polished}
                            </div>
                          </div>
                        );
                      })()}
                    </div>
                  )}

                  {/* AI Unified Structure Diagram + Translation + Clause Click-to-Speak */}
                  {note && (
                    <div className="mt-2.5 space-y-2 border-t border-[var(--border-subtle)] pt-2.5 text-xs">
                      <div className="rounded-xl bg-[var(--bg-panel)] p-2.5 space-y-2">
                        <SentenceStructureDiagram
                          sentence={sentence}
                          translation={note.translation}
                          sourceLabel={`${section.title} (${sKey})`}
                          mainTrunk={note.mainTrunk}
                          clauses={note.clauses || []}
                          trunkOnlyMode={trunkOnlyMode}
                          onClickRole={(role) => setActiveGrammarRole({ role, sentence })}
                          onSpeakSegment={(seg, idx) => toggleSpeak(`${sKey}-cl-${idx}`, seg, 0.9)}
                          onHoverClause={(cl) =>
                            setHoveredClauseByKey((prev) =>
                              prev[sKey] === cl ? prev : { ...prev, [sKey]: cl }
                            )
                          }
                        />

                        {isRevealed ? (
                          <div className="rounded-lg bg-emerald-500/10 px-2.5 py-2 leading-relaxed text-[var(--text-primary)]">
                            <span className="font-bold text-emerald-700 dark:text-emerald-300">
                              ✅ 译文：
                            </span>
                            {(() => {
                              const span = matchChineseClauseSpan(
                                note.translation,
                                hoveredClauseByKey[sKey]
                              );
                              if (!span) return <span>{note.translation}</span>;
                              return (
                                <span>
                                  {note.translation.slice(0, span.start)}
                                  <mark className="rounded bg-amber-300/65 px-0.5 font-semibold text-stone-950 dark:bg-amber-400/35 dark:text-amber-100">
                                    {note.translation.slice(span.start, span.end)}
                                  </mark>
                                  {note.translation.slice(span.end)}
                                </span>
                              );
                            })()}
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

                        <div className="flex flex-wrap items-center justify-between gap-2 pt-0.5">
                          {note.highlights ? (
                            <div className="text-[11px] font-medium text-amber-700 dark:text-amber-300">
                              💡 精读提点：{note.highlights}
                            </div>
                          ) : (
                            <span />
                          )}
                          <button
                            type="button"
                            disabled={Boolean(addedAnkiKeys[sKey])}
                            onClick={() => void handleAddSingleSentenceToAnki(sKey, sentence, note)}
                            className="inline-flex items-center gap-1 rounded-lg border border-indigo-500/30 bg-indigo-500/10 px-2 py-1 text-[11px] font-bold text-indigo-700 hover:bg-indigo-500/20 disabled:opacity-60 dark:text-indigo-300"
                          >
                            <BookmarkPlus className="h-3 w-3" />
                            <span>{addedAnkiKeys[sKey] ? '已入 Anki 篮 ✓' : '加入长难句 Anki'}</span>
                          </button>
                        </div>

                        {/* #8 Per-sentence personal takeaway note */}
                        <div className="flex items-center gap-1.5 pt-0.5">
                          <span className="shrink-0 text-[11px] font-semibold text-[var(--text-secondary)]">
                            📝 心得
                          </span>
                          <input
                            type="text"
                            value={
                              userNoteDrafts[sKey] ??
                              userNoteMap.get(`${section.id}::${sKey}`) ??
                              ''
                            }
                            onChange={(e) =>
                              setUserNoteDrafts((prev) => ({ ...prev, [sKey]: e.target.value }))
                            }
                            onBlur={(e) => {
                              const saved = userNoteMap.get(`${section.id}::${sKey}`) || '';
                              if (e.target.value.trim() !== saved) {
                                void saveSentenceUserNote(sKey, e.target.value);
                              }
                            }}
                            onKeyDown={(e) => {
                              if (e.key === 'Enter') {
                                e.currentTarget.blur();
                              }
                            }}
                            placeholder="记一句自己的理解或易错提醒（回车/失焦自动保存）…"
                            className="flex-1 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-card)]/60 px-2.5 py-1 text-[11px] text-[var(--text-primary)] placeholder:text-[var(--text-secondary)]/60 focus:border-indigo-500 focus:outline-none"
                          />
                        </div>
                      </div>
                    </div>
                  )}
                  </>
                  )}
                </div>
              );
            })}
          </div>
        );
      })}

      {activeGrammarRole && (
        <GrammarNoteModal
          topicIdOrRole={activeGrammarRole.role}
          contextSentence={activeGrammarRole.sentence}
          onClose={() => setActiveGrammarRole(null)}
        />
      )}
    </div>
  );

  if (paperId && inkConfig && intensiveDrawEnabled) {
    return (
      <InkAnchorOverlay
        paperId={paperId}
        sectionId={section.id}
        anchorId="intensive-sheet"
        round={round}
        currentLayer="review"
        inkConfig={inkConfig}
        strokes={intensiveStrokes}
        onInkHistoryPush={onInkHistoryPush}
        className="rounded-2xl"
      >
        {contentBody}
      </InkAnchorOverlay>
    );
  }

  return contentBody;
};
