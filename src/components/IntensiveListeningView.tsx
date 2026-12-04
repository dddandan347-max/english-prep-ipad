import React, { useEffect, useMemo, useRef, useState } from 'react';
import { useLiveQuery } from 'dexie-react-hooks';
import {
  Play,
  Repeat,
  Volume2,
  Sparkles,
  Eye,
  EyeOff,
  CheckCircle2,
  Ear,
  BookOpen,
  Headphones,
  Square,
  PenLine,
  Mic,
  Target,
  FileText,
  Layers,
  Wand2,
} from 'lucide-react';
import { db } from '@/db/database';
import type { ExamSection, ListeningSegment } from '@/types/exam';
import type { InkStroke } from '@/types/ink';
import type { SentenceMasteryRecord } from '@/types/vocab';
import { InkAnchorOverlay, type ActiveInkConfig, type InkHistoryAction } from './InkAnchorOverlay';
import { cleanWordToken } from '@/services/lemmatizer';
import { lookupLocalVocab } from '@/services/vocabIndexService';
import { playSentencePronunciation, stopAllSpeech } from '@/services/speechService';
import { generateFullListeningBreakdown } from '@/services/deepseekService';

export type ListeningStepMode = 'blind' | 'dictation' | 'analyze' | 'grind';
export type DictationDifficulty = 'easy' | 'medium' | 'hard';
type MasteryStatus = SentenceMasteryRecord['status'];

interface EpisodeDef {
  id: string;
  label: string;
  qRange: [number, number]; // 1-based question range
}

const CET6_EPISODES: EpisodeDef[] = [
  { id: 'all', label: '全篇 (Q1–25)', qRange: [1, 25] },
  { id: 'conv1', label: '对话一 (Q1–4)', qRange: [1, 4] },
  { id: 'conv2', label: '对话二 (Q5–8)', qRange: [5, 8] },
  { id: 'pass1', label: '短文一 (Q9–11)', qRange: [9, 11] },
  { id: 'pass2', label: '短文二 (Q12–15)', qRange: [12, 15] },
  { id: 'lect1', label: '讲座一 (Q16–18)', qRange: [16, 18] },
  { id: 'lect2', label: '讲座二 (Q19–21)', qRange: [19, 21] },
  { id: 'lect3', label: '讲座三 (Q22–25)', qRange: [22, 25] },
];

interface IntensiveListeningViewProps {
  section: ExamSection;
  paperId: string;
  round: number;
  inkConfig: ActiveInkConfig;
  strokesByAnchor: Record<string, InkStroke[]>;
  onInkHistoryPush?: (action: InkHistoryAction) => void;
  onPencilToggleTool?: () => void;
  userAnswers: Record<string, string>;
  isReviewMode: boolean;
  blindMarkedLemmas: Set<string>;
  currentTimeSec: number;
  subOffsetSec: number;
  focusedSegId: string | null;
  questionJumpRequest?: { qNumber: number; nonce: number } | null;
  fontSizePx: number;
  onJumpAudio: (seg: ListeningSegment, loop?: boolean) => void;
  onSubOffsetChange: (next: number) => void;
  onTapWord: (payload: { word: string; lemma: string; sentence: string; paraIndex: number }) => void;
  onJumpToQuestion?: (qNumber: number) => void;
  onToast: (msg: string) => void;
}

const DICTATION_STOPWORDS = new Set([
  'about', 'after', 'again', 'could', 'every', 'first', 'found', 'great', 'might', 'never',
  'other', 'should', 'since', 'still', 'their', 'there', 'these', 'thing', 'think', 'those',
  'through', 'today', 'under', 'until', 'where', 'which', 'while', 'would', 'people', 'really',
]);

function buildDictationSlots(enText: string, diff: DictationDifficulty): {
  tokens: string[];
  slots: Array<{ tokenIdx: number; answer: string }>;
} {
  const tokens = enText.split(/(\s+)/);
  if (diff === 'hard') return { tokens, slots: [] };
  const targetCount = diff === 'easy' ? 1 : 3;
  const candidates: Array<{ tokenIdx: number; answer: string; score: number }> = [];
  tokens.forEach((tok, idx) => {
    const clean = cleanWordToken(tok);
    if (!clean || clean.length < 4) return;
    if (/^(w|m)$/i.test(clean) || DICTATION_STOPWORDS.has(clean)) return;
    candidates.push({ tokenIdx: idx, answer: clean, score: clean.length });
  });
  if (candidates.length === 0) return { tokens, slots: [] };
  const picked = [...candidates]
    .sort((a, b) => b.score - a.score)
    .slice(0, Math.min(targetCount, candidates.length))
    .sort((a, b) => a.tokenIdx - b.tokenIdx);
  return {
    tokens,
    slots: picked.map((p) => ({ tokenIdx: p.tokenIdx, answer: p.answer })),
  };
}

function detectSpeakerTag(text: string): { speaker: 'W' | 'M' | 'MIXED' | 'MONO'; display: string } {
  const hasW = /\bW:\s*/.test(text);
  const hasM = /\bM:\s*/.test(text);
  if (hasW && hasM) return { speaker: 'MIXED', display: '🎙️ 双人 W⇄M' };
  if (hasW) return { speaker: 'W', display: '👩 女声 W' };
  if (hasM) return { speaker: 'M', display: '👨 男声 M' };
  return { speaker: 'MONO', display: '🎧 原声句' };
}

function episodeForQuestionNum(qNum: number): string {
  if (qNum <= 4) return 'conv1';
  if (qNum <= 8) return 'conv2';
  if (qNum <= 11) return 'pass1';
  if (qNum <= 15) return 'pass2';
  if (qNum <= 18) return 'lect1';
  if (qNum <= 21) return 'lect2';
  return 'lect3';
}

function tokenizeContentWords(text: string): Set<string> {
  const stop = new Set(['that', 'this', 'with', 'from', 'have', 'they', 'been', 'what', 'when', 'were', 'will', 'your', 'about', 'there', 'which', 'into']);
  const set = new Set<string>();
  const words = text.toLowerCase().match(/[a-z]{4,}/g) || [];
  for (const w of words) {
    if (!stop.has(w)) set.add(w);
  }
  return set;
}

export const IntensiveListeningView: React.FC<IntensiveListeningViewProps> = ({
  section,
  paperId,
  round,
  inkConfig,
  strokesByAnchor,
  onInkHistoryPush,
  onPencilToggleTool,
  userAnswers,
  isReviewMode,
  blindMarkedLemmas,
  currentTimeSec,
  subOffsetSec,
  focusedSegId,
  questionJumpRequest,
  fontSizePx,
  onJumpAudio,
  onSubOffsetChange,
  onTapWord,
  onJumpToQuestion,
  onToast,
}) => {
  const legacySegments = section.transcriptSegments || [];
  const cacheKey = `listening::${section.id}`;
  const fullSegCacheKey = `full_segments::${section.id}`;

  const intensiveCache = useLiveQuery(() => db.intensiveCache.get(cacheKey), [cacheKey]);
  const storedFullTranscript = useLiveQuery(() => db.intensiveCache.get(fullSegCacheKey), [fullSegCacheKey]);
  const masteryRecords = useLiveQuery(
    () => db.sentenceMastery.where('sectionId').equals(section.id).toArray(),
    [section.id],
    [] as SentenceMasteryRecord[]
  );

  const [staticFullSegments, setStaticFullSegments] = useState<ListeningSegment[] | null>(null);
  const [transcribingFull, setTranscribingFull] = useState(false);

  const [episodeId, setEpisodeId] = useState<string>('all');
  const [stepMode, setStepMode] = useState<ListeningStepMode>(isReviewMode ? 'analyze' : 'blind');
  const [analyzeSubView, setAnalyzeSubView] = useState<'passage' | 'cards'>('passage');
  const [dictDiff, setDictDiff] = useState<DictationDifficulty>('medium');
  const [dictInputs, setDictInputs] = useState<Record<string, string>>(() => {
    try {
      const raw = localStorage.getItem(`engprep_l_dict_${section.id}`);
      return raw ? (JSON.parse(raw) as Record<string, string>) : {};
    } catch {
      return {};
    }
  });
  const [showZhMask, setShowZhMask] = useState<boolean>(false);
  const [showDirections, setShowDirections] = useState<boolean>(false);
  const [shadowingSegId, setShadowingSegId] = useState<string | null>(null);
  const [shadowCountdown, setShadowCountdown] = useState<number>(0);

  const [generatingAi, setGeneratingAi] = useState(false);
  const [genProgress, setGenProgress] = useState('');
  const [genPct, setGenPct] = useState(0);
  const genAbortRef = useRef<AbortController | null>(null);

  const [grindPlaying, setGrindPlaying] = useState(false);
  const [grindRepeat, setGrindRepeat] = useState<1 | 2>(1);
  const [grindPauseGap, setGrindPauseGap] = useState<boolean>(true);
  const [grindSource, setGrindSource] = useState<'original' | 'tts'>('original');
  const [grindOrigState, setGrindOrigState] = useState<{
    queue: ListeningSegment[];
    idx: number;
    repLeft: number;
  } | null>(null);
  const [activeGrindId, setActiveGrindId] = useState<string | null>(null);
  const grindCancelRef = useRef(false);

  const segRefs = useRef<Record<string, HTMLElement | null>>({});
  const shadowTimerRef = useRef<number | null>(null);

  useEffect(() => {
    if (isReviewMode) {
      setStepMode('analyze');
      setAnalyzeSubView('passage');
    }
  }, [isReviewMode]);

  useEffect(() => {
    return () => {
      grindCancelRef.current = true;
      if (shadowTimerRef.current) window.clearInterval(shadowTimerRef.current);
      stopAllSpeech();
    };
  }, []);

  // Load pre-baked static full transcript JSON (if present) on section mount
  useEffect(() => {
    setStaticFullSegments(null);
    let cancelled = false;
    void fetch(`./transcripts/${encodeURIComponent(section.id)}.json`)
      .then((r) => (r.ok ? r.json() : null))
      .then((d) => {
        if (cancelled || !d?.segments?.length) return;
        const mapped: ListeningSegment[] = d.segments.map((s: { startSec: number; endSec: number; en: string; episode?: string }, i: number) => ({
          id: `${section.id}-full-${i + 1}`,
          startSec: Number(s.startSec) || 0,
          endSec: Number(s.endSec) || 0,
          en: String(s.en || ''),
          episode: s.episode,
        }));
        setStaticFullSegments(mapped);
      })
      .catch(() => {});
    return () => {
      cancelled = true;
    };
  }, [section.id]);

  // Trigger on-demand local GPU full Whisper transcription if full transcript is missing
  const handleTranscribeFullOnServer = async (silentAuto = false) => {
    const primaryUrl = section.hqAudioUrl || section.audioUrl;
    if (!primaryUrl) {
      if (!silentAuto) onToast('本套题目没有关联远程 MP3 地址，无法自动识别原文');
      return;
    }
    setTranscribingFull(true);
    try {
      const qs = new URLSearchParams({ sectionId: section.id, url: primaryUrl });
      if (section.audioUrl && section.audioUrl !== primaryUrl) {
        qs.set('fallback', section.audioUrl);
      }
      const resp = await fetch(`./api/cet6-transcribe?${qs.toString()}`);
      if (!resp.ok) throw new Error(`HTTP ${resp.status}`);
      const d = await resp.json();
      if (Array.isArray(d?.segments) && d.segments.length > 0) {
        const mapped: ListeningSegment[] = d.segments.map(
          (s: { startSec: number; endSec: number; en: string; episode?: string }, i: number) => ({
            id: `${section.id}-full-${i + 1}`,
            startSec: Number(s.startSec) || 0,
            endSec: Number(s.endSec) || 0,
            en: String(s.en || ''),
            episode: s.episode,
          })
        );
        const notesObj: Record<string, { sentenceKey: string; sentence: string; logicRole: string; mainTrunk: string; translation: string; highlights: string }> = {};
        mapped.forEach((m) => {
          notesObj[m.id] = {
            sentenceKey: m.id,
            sentence: m.en,
            logicRole: m.episode || 'dir',
            mainTrunk: String(m.startSec),
            translation: '',
            highlights: String(m.endSec),
          };
        });
        await db.intensiveCache.put({
          sectionId: fullSegCacheKey,
          notesBySentenceKey: notesObj,
          updatedAt: Date.now(),
        });
        setStaticFullSegments(mapped);
        onToast(`✨ 已完成整篇音频完整转写：共 ${mapped.length} 句（无遗漏中间对话/段落）`);
      }
    } catch (err) {
      if (!silentAuto) {
        onToast(`本地语音转写失败（可先确认电脑 4173 服务在线）：${err instanceof Error ? err.message : ''}`);
      }
    } finally {
      setTranscribingFull(false);
    }
  };

  // Persist dictation drafts locally
  useEffect(() => {
    try {
      localStorage.setItem(`engprep_l_dict_${section.id}`, JSON.stringify(dictInputs));
    } catch {
      // ignore
    }
  }, [dictInputs, section.id]);

  useEffect(() => {
    if (!focusedSegId) return;
    segRefs.current[focusedSegId]?.scrollIntoView({ behavior: 'smooth', block: 'center' });
  }, [focusedSegId]);

  const dbFullSegments = useMemo<ListeningSegment[] | null>(() => {
    if (!storedFullTranscript?.notesBySentenceKey) return null;
    const entries = Object.values(storedFullTranscript.notesBySentenceKey);
    if (entries.length <= 35) return null;
    return entries
      .map((n) => ({
        id: n.sentenceKey,
        startSec: Number(n.mainTrunk) || 0,
        endSec: Number(n.highlights) || 0,
        en: n.sentence,
        episode: n.logicRole,
      }))
      .sort((a, b) => a.startSec - b.startSec);
  }, [storedFullTranscript]);

  const isFullVerbatim = Boolean(
    (staticFullSegments && staticFullSegments.length > 35) ||
      (dbFullSegments && dbFullSegments.length > 35) ||
      legacySegments.length > 40
  );

  // Build effective segments with matchedQNumbers & legacy zh enrichment
  const { segments, segIdByQuestionNum } = useMemo(() => {
    const rawList: ListeningSegment[] =
      staticFullSegments && staticFullSegments.length > 35
        ? staticFullSegments
        : dbFullSegments && dbFullSegments.length > 35
        ? dbFullSegments
        : legacySegments.map((s, i) => ({
            ...s,
            episode: s.episode || episodeForQuestionNum(i + 1),
          }));

    const qToSegId: Record<number, string> = {};
    const qTagsBySegId = new Map<string, number[]>();
    const zhBySegId = new Map<string, string>();

    if (!isFullVerbatim) {
      rawList.forEach((s, i) => {
        const q = section.questions[i];
        const qNum = q?.number ?? i + 1;
        qToSegId[qNum] = s.id;
        qTagsBySegId.set(s.id, [qNum]);
      });
    } else {
      // Match each legacy question answer excerpt (Q1..Q25) against verbatim full sentences
      section.questions.forEach((q, idx) => {
        const legacy = legacySegments[idx];
        const expectedEp = episodeForQuestionNum(q.number);
        const excerpt = legacy?.en || '';
        const qWords = tokenizeContentWords(excerpt);
        let bestId = '';
        let bestScore = -1;

        for (const s of rawList) {
          if (s.episode && s.episode !== 'dir' && s.episode !== expectedEp) continue;
          const sWords = tokenizeContentWords(s.en);
          let overlap = 0;
          for (const w of qWords) {
            if (sWords.has(w)) overlap++;
          }
          // Time proximity bonus
          if (legacy && Math.abs(s.startSec - legacy.startSec) < 12) {
            overlap += 1.5;
          }
          if (overlap > bestScore) {
            bestScore = overlap;
            bestId = s.id;
          }
        }
        if (bestId && bestScore >= 1.5) {
          qToSegId[q.number] = bestId;
          const arr = qTagsBySegId.get(bestId) || [];
          arr.push(q.number);
          qTagsBySegId.set(bestId, arr);
          if (legacy?.zh && !zhBySegId.has(bestId)) {
            zhBySegId.set(bestId, legacy.zh);
          }
        } else if (legacy) {
          // Fallback nearest timestamp inside expected episode
          let nearest = rawList[0];
          let minDiff = Infinity;
          for (const s of rawList) {
            const diff = Math.abs(s.startSec - legacy.startSec);
            if (diff < minDiff) {
              minDiff = diff;
              nearest = s;
            }
          }
          if (nearest) qToSegId[q.number] = nearest.id;
        }
      });
    }

    const enriched = rawList.map((s) => ({
      ...s,
      zh: s.zh || zhBySegId.get(s.id),
      matchedQNumbers: qTagsBySegId.get(s.id) || s.matchedQNumbers || [],
    }));

    return { segments: enriched, segIdByQuestionNum: qToSegId };
  }, [staticFullSegments, dbFullSegments, legacySegments, isFullVerbatim, section.questions]);

  useEffect(() => {
    if (!questionJumpRequest) return;
    const targetId = segIdByQuestionNum[questionJumpRequest.qNumber];
    if (!targetId) return;
    const matchedSeg = segments.find((s) => s.id === targetId);
    if (!matchedSeg) return;
    setStepMode((prev) => (prev === 'blind' ? 'analyze' : prev));
    if (episodeId !== 'all' && matchedSeg.episode && matchedSeg.episode !== episodeId) {
      setEpisodeId('all');
    }
    onJumpAudio(matchedSeg, false);
    window.setTimeout(() => {
      segRefs.current[matchedSeg.id]?.scrollIntoView({ behavior: 'smooth', block: 'center' });
    }, 60);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [questionJumpRequest?.nonce]);

  const masteryMap = useMemo(() => {
    const m = new Map<string, MasteryStatus>();
    for (const rec of masteryRecords || []) m.set(rec.id, rec.status);
    return m;
  }, [masteryRecords]);

  const questionByNum = useMemo(() => {
    const map = new Map<number, (typeof section.questions)[number]>();
    for (const q of section.questions) map.set(q.number, q);
    return map;
  }, [section.questions]);

  const fmtSec = (sec: number) => {
    const s = Math.max(0, Math.floor(sec));
    return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;
  };

  const filteredItems = useMemo(() => {
    return segments
      .map((seg, idx) => ({ seg, idx }))
      .filter(({ seg }) => {
        if (!showDirections && seg.episode === 'dir' && episodeId === 'all' && isFullVerbatim) {
          return false;
        }
        if (episodeId !== 'all' && seg.episode !== episodeId) return false;
        if (stepMode === 'grind') {
          const st = masteryMap.get(`${section.id}::${seg.id}`);
          const hasWrongQ =
            isReviewMode &&
            (seg.matchedQNumbers || []).some((qNum) => {
              const q = questionByNum.get(qNum);
              return q && (userAnswers[q.id] || '').trim().toUpperCase() !== q.answer.trim().toUpperCase();
            });
          return hasWrongQ || st === 'vocab_hard' || st === 'syntax_hard';
        }
        return true;
      });
  }, [segments, showDirections, episodeId, isFullVerbatim, stepMode, masteryMap, section.id, isReviewMode, questionByNum, userAnswers]);

  const episodeGroups = useMemo(() => {
    const order = CET6_EPISODES.filter((e) => e.id !== 'all');
    return order
      .map((ep) => ({
        ep,
        items: filteredItems.filter(({ seg }) => (seg.episode || 'conv1') === ep.id),
      }))
      .filter((g) => g.items.length > 0);
  }, [filteredItems]);

  const notesMap = intensiveCache?.notesBySentenceKey || {};

  const setSegMastery = async (segId: string, status: MasteryStatus) => {
    const id = `${section.id}::${segId}`;
    const cur = masteryMap.get(id);
    if (cur === status) {
      await db.sentenceMastery.delete(id);
    } else {
      await db.sentenceMastery.put({ id, sectionId: section.id, status, updatedAt: Date.now() });
    }
  };

  const handleGeneratePhonetics = async (targetItems = filteredItems) => {
    if (targetItems.length === 0) return;
    const ctrl = new AbortController();
    genAbortRef.current = ctrl;
    setGeneratingAi(true);
    setGenPct(5);
    setGenProgress(`正在调度 DeepSeek 翻译并解码 ${targetItems.length} 句…`);
    try {
      const payload = targetItems.map(({ seg, idx }) => ({
        id: seg.id,
        en: seg.en,
        zh: seg.zh,
        qNum: seg.matchedQNumbers?.[0] ?? idx + 1,
      }));
      const { failedBatches } = await generateFullListeningBreakdown({
        sectionId: section.id,
        segments: payload,
        existingNotes: notesMap,
        signal: ctrl.signal,
        onProgress: (msg, pct) => {
          setGenProgress(msg);
          setGenPct(pct);
        },
      });
      if (ctrl.signal.aborted) {
        onToast('⏹️ 已取消听力 AI 解码，已完成组别已保存');
      } else if (failedBatches > 0) {
        onToast(`⚠️ 部分分组失败 (${failedBatches} 组)，可再次点击补充`);
      } else {
        onToast('✨ 听力连读解码与整篇译文生成完成！');
      }
    } catch (err) {
      onToast(err instanceof Error ? err.message : 'DeepSeek 听力解码失败');
    } finally {
      setGeneratingAi(false);
    }
  };

  const handleStartShadowing = async (seg: ListeningSegment) => {
    if (shadowTimerRef.current) {
      window.clearInterval(shadowTimerRef.current);
      shadowTimerRef.current = null;
    }
    setShadowingSegId(seg.id);
    setShadowCountdown(0);
    await playSentencePronunciation(seg.en, 0.92);
    const wordLen = Math.max(4, seg.en.split(/\s+/).length);
    const windowSec = Math.min(10, Math.max(3, Math.round(wordLen * 0.42)));
    setShadowCountdown(windowSec);
    shadowTimerRef.current = window.setInterval(() => {
      setShadowCountdown((prev) => {
        if (prev <= 1) {
          if (shadowTimerRef.current) window.clearInterval(shadowTimerRef.current);
          shadowTimerRef.current = null;
          setShadowingSegId(null);
          return 0;
        }
        return prev - 1;
      });
    }, 1000);
  };

  useEffect(() => {
    if (!grindOrigState || !grindPlaying || grindSource !== 'original') return;
    const activeSeg = grindOrigState.queue[grindOrigState.idx];
    if (!activeSeg) {
      setGrindPlaying(false);
      setActiveGrindId(null);
      setGrindOrigState(null);
      return;
    }
    const endTarget = activeSeg.endSec + subOffsetSec - 0.12;
    if (currentTimeSec >= endTarget) {
      if (grindOrigState.repLeft > 1) {
        onJumpAudio(activeSeg, false);
        setGrindOrigState((prev) => (prev ? { ...prev, repLeft: prev.repLeft - 1 } : null));
      } else {
        const nextIdx = grindOrigState.idx + 1;
        if (nextIdx >= grindOrigState.queue.length) {
          setGrindPlaying(false);
          setActiveGrindId(null);
          setGrindOrigState(null);
        } else {
          const nextSeg = grindOrigState.queue[nextIdx];
          setActiveGrindId(nextSeg.id);
          segRefs.current[nextSeg.id]?.scrollIntoView({ behavior: 'smooth', block: 'center' });
          onJumpAudio(nextSeg, false);
          setGrindOrigState((prev) => (prev ? { ...prev, idx: nextIdx, repLeft: grindRepeat } : null));
        }
      }
    }
  }, [currentTimeSec, grindOrigState, grindPlaying, grindSource, subOffsetSec, grindRepeat]);

  const handleStartGrindLoop = async () => {
    const queue = filteredItems.map((x) => x.seg);
    if (queue.length === 0) {
      onToast('当前筛选没有待磨耳朵的句段，先在第③步标出「连读模糊」或「词汇卡壳」句吧');
      return;
    }
    if (grindSource === 'original') {
      setGrindPlaying(true);
      setActiveGrindId(queue[0].id);
      setGrindOrigState({ queue, idx: 0, repLeft: grindRepeat });
      segRefs.current[queue[0].id]?.scrollIntoView({ behavior: 'smooth', block: 'center' });
      onJumpAudio(queue[0], false);
      return;
    }

    grindCancelRef.current = false;
    setGrindPlaying(true);
    for (const seg of queue) {
      if (grindCancelRef.current) break;
      setActiveGrindId(seg.id);
      segRefs.current[seg.id]?.scrollIntoView({ behavior: 'smooth', block: 'center' });
      for (let rep = 0; rep < grindRepeat; rep++) {
        if (grindCancelRef.current) break;
        await playSentencePronunciation(seg.en, 0.95);
        if (grindPauseGap && !grindCancelRef.current) {
          await new Promise((r) => window.setTimeout(r, 1200));
        }
      }
    }
    if (!grindCancelRef.current) {
      setGrindPlaying(false);
      setActiveGrindId(null);
    }
  };

  const stopGrindLoop = () => {
    grindCancelRef.current = true;
    setGrindOrigState(null);
    setGrindPlaying(false);
    setActiveGrindId(null);
    stopAllSpeech();
  };

  const dictationSummary = useMemo(() => {
    let totalBlanks = 0;
    let correctBlanks = 0;
    for (const { seg } of filteredItems) {
      if (dictDiff === 'hard') {
        totalBlanks++;
        const cleanSent = seg.en.replace(/\b[WM]:\s*/g, '').toLowerCase().replace(/[^a-z0-9\s]/g, '').replace(/\s+/g, ' ').trim();
        const typedNorm = (dictInputs[`${seg.id}::full`] || '').toLowerCase().replace(/[^a-z0-9\s]/g, '').replace(/\s+/g, ' ').trim();
        if (typedNorm && typedNorm === cleanSent) correctBlanks++;
      } else {
        const { slots } = buildDictationSlots(seg.en, dictDiff);
        totalBlanks += slots.length;
        for (const sl of slots) {
          const val = (dictInputs[`${seg.id}::${sl.tokenIdx}`] || '').trim().toLowerCase();
          if (val && val === sl.answer.toLowerCase()) correctBlanks++;
        }
      }
    }
    return {
      totalBlanks,
      correctBlanks,
      pct: totalBlanks > 0 ? Math.round((correctBlanks / totalBlanks) * 100) : 0,
    };
  }, [filteredItems, dictDiff, dictInputs]);

  // Helper to render clickable English words inside any sentence
  const renderInteractiveWords = (seg: ListeningSegment, segIdx: number) =>
    seg.en.split(/(\s+)/).map((tok, tIdx) => {
      if (/^\s+$/.test(tok)) return <span key={tIdx}>{tok}</span>;
      const cleaned = cleanWordToken(tok);
      if (!cleaned || cleaned.length < 2) return <span key={tIdx}>{tok}</span>;
      const { lemma } = lookupLocalVocab(cleaned);
      const isBlind = blindMarkedLemmas.has(lemma);
      return (
        <span
          key={tIdx}
          onClick={(e) => {
            e.stopPropagation();
            onTapWord({ word: cleaned, lemma, sentence: seg.en, paraIndex: segIdx });
          }}
          className={`cursor-pointer rounded px-0.5 hover:bg-blue-500/20 ${
            isBlind ? 'bg-amber-500/18 underline decoration-amber-500 decoration-wavy underline-offset-4' : ''
          }`}
        >
          {tok}
        </span>
      );
    });

  void segIdByQuestionNum;

  return (
    <div className="space-y-3.5">
      {/* Full-Transcript Verbatim Status / One-Click GPU Completion Banner */}
      <div
        className={`flex flex-wrap items-center justify-between gap-2 rounded-2xl border px-3.5 py-2.5 text-xs ${
          isFullVerbatim
            ? 'border-emerald-500/35 bg-emerald-500/[0.07]'
            : 'border-amber-500/40 bg-amber-500/[0.08]'
        }`}
      >
        <div>
          {isFullVerbatim ? (
            <span className="font-bold text-emerald-800 dark:text-emerald-300">
              ✅ 已加载整套录音逐句全文（共 {segments.length} 句完整对话/短文/讲座，中间无缺句 · 精准时间轴）
            </span>
          ) : (
            <span className="font-semibold text-amber-900 dark:text-amber-200">
              ⚠️ 当前内置为 {segments.length} 句考点摘录（中间有省略）。点右侧可用本机 RTX GPU 一键还原整套 ~240 句完整原文：
            </span>
          )}
        </div>
        {!isFullVerbatim && (
          <button
            type="button"
            disabled={transcribingFull}
            onClick={() => void handleTranscribeFullOnServer(false)}
            className="inline-flex items-center gap-1 rounded-xl bg-amber-600 px-3 py-1.5 text-xs font-bold text-white shadow-xs hover:bg-amber-700 disabled:opacity-60"
          >
            <Wand2 className="h-3.5 w-3.5" />
            <span>{transcribingFull ? 'GPU 听音还原全文中 (约25秒)…' : '一键还原整套完整原文'}</span>
          </button>
        )}
      </div>

      {/* Episode Tabs */}
      <div className="space-y-2 rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-card)]/70 p-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <span className="text-[11px] font-extrabold text-[var(--text-secondary)]">
            🎙️ 六级听力分幕导航（自动识别 Conversation / Passage / Recording）：
          </span>
          <div className="flex items-center gap-2">
            {isFullVerbatim && (
              <button
                type="button"
                onClick={() => setShowDirections((v) => !v)}
                className="rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-panel)] px-2 py-0.5 text-[10px] font-semibold"
              >
                {showDirections ? '隐藏 Directions' : '显示 Directions'}
              </button>
            )}
            <div className="inline-flex items-center gap-1 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-panel)] px-2 py-0.5 text-[10px]">
              <span>对齐:</span>
              <button type="button" onClick={() => onSubOffsetChange(subOffsetSec - 1)} className="px-1 font-bold">-1s</button>
              <span className="font-mono font-bold">{subOffsetSec >= 0 ? `+${subOffsetSec}` : subOffsetSec}s</span>
              <button type="button" onClick={() => onSubOffsetChange(subOffsetSec + 1)} className="px-1 font-bold">+1s</button>
            </div>
          </div>
        </div>

        <div className="flex flex-wrap gap-1.5">
          {CET6_EPISODES.map((ep) => {
            const epSegCount =
              ep.id === 'all'
                ? segments.length
                : segments.filter((s) => s.episode === ep.id).length;
            if (ep.id !== 'all' && epSegCount === 0) return null;
            let wrongCnt = 0;
            if (isReviewMode) {
              for (let qn = ep.qRange[0]; qn <= ep.qRange[1]; qn++) {
                const q = questionByNum.get(qn);
                if (q && (userAnswers[q.id] || '').trim().toUpperCase() !== q.answer.trim().toUpperCase()) {
                  wrongCnt++;
                }
              }
            }
            return (
              <button
                key={ep.id}
                type="button"
                onClick={() => setEpisodeId(ep.id)}
                className={`inline-flex items-center gap-1 rounded-xl px-2.5 py-1 text-[11px] font-bold transition-colors ${
                  episodeId === ep.id
                    ? 'bg-blue-600 text-white shadow-xs'
                    : 'border border-[var(--border-subtle)] bg-[var(--bg-panel)] text-[var(--text-secondary)] hover:border-blue-400'
                }`}
              >
                <span>{ep.label}</span>
                <span className="opacity-70 text-[10px]">({epSegCount})</span>
                {isReviewMode && wrongCnt > 0 && (
                  <span
                    className={`rounded-full px-1.5 text-[10px] ${
                      episodeId === ep.id ? 'bg-rose-500 text-white' : 'bg-rose-500/15 text-rose-600'
                    }`}
                  >
                    错{wrongCnt}
                  </span>
                )}
              </button>
            );
          })}
        </div>
      </div>

      {/* 4-Step Mode Bar */}
      <div className="grid grid-cols-2 gap-1.5 sm:grid-cols-4">
        {[
          { k: 'blind' as const, title: '① 盲听抓核', desc: '整段纯手写速记' },
          { k: 'dictation' as const, title: '② 听写跟读', desc: '多档挖空+跟读' },
          { k: 'analyze' as const, title: '③ 全篇精读解码', desc: '完整全文+连读+Anki' },
          { k: 'grind' as const, title: '④ 磨耳朵连播', desc: '专攻错题/卡壳' },
        ].map((step) => (
          <button
            key={step.k}
            type="button"
            onClick={() => setStepMode(step.k)}
            className={`rounded-xl border px-3 py-2 text-left transition-all ${
              stepMode === step.k
                ? 'border-indigo-500 bg-indigo-600 text-white shadow-sm'
                : 'border-[var(--border-subtle)] bg-[var(--bg-panel)] hover:border-indigo-400'
            }`}
          >
            <div className="text-xs font-extrabold">{step.title}</div>
            <div className={`text-[10px] ${stepMode === step.k ? 'text-indigo-100' : 'text-[var(--text-secondary)]'}`}>
              {step.desc}
            </div>
          </button>
        ))}
      </div>

      {/* Step Toolbar */}
      <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-indigo-500/25 bg-indigo-500/[0.06] px-3 py-2 text-xs">
        {stepMode === 'blind' && (
          <div className="flex w-full flex-wrap items-center justify-between gap-2">
            <span className="font-semibold text-[var(--text-secondary)]">
              ✍️ 整段盲听手写区：按整篇隐藏原文听音，直接用 Apple Pencil 在整段画布手写速记（不转文字）。
            </span>
            <button
              type="button"
              onClick={() => {
                setStepMode('analyze');
                setAnalyzeSubView('passage');
              }}
              className="rounded-lg bg-blue-600 px-2.5 py-1 text-[11px] font-bold text-white"
            >
              听完进入全篇精读 →
            </button>
          </div>
        )}

        {stepMode === 'dictation' && (
          <div className="flex w-full flex-wrap items-center justify-between gap-2">
            <div className="flex flex-wrap items-center gap-1.5">
              <span className="font-bold text-[var(--text-secondary)]">难度:</span>
              {[
                { k: 'easy' as const, label: '1词热身' },
                { k: 'medium' as const, label: '3核心词' },
                { k: 'hard' as const, label: '整句听写' },
              ].map((d) => (
                <button
                  key={d.k}
                  type="button"
                  onClick={() => setDictDiff(d.k)}
                  className={`rounded-lg px-2 py-0.5 text-[11px] font-bold ${
                    dictDiff === d.k
                      ? 'bg-indigo-600 text-white'
                      : 'border border-[var(--border-subtle)] bg-[var(--bg-panel)]'
                  }`}
                >
                  {d.label}
                </button>
              ))}
            </div>
            <span className="font-mono text-[11px] font-extrabold text-emerald-700 dark:text-emerald-300">
              拼写命中 {dictationSummary.correctBlanks} / {dictationSummary.totalBlanks} ({dictationSummary.pct}%)
            </span>
          </div>
        )}

        {stepMode === 'analyze' && (
          <div className="flex w-full flex-wrap items-center justify-between gap-2">
            <div className="flex flex-wrap items-center gap-1.5">
              {/* Sub-view switcher: Full Cohesive Reading vs Card-by-Card */}
              <div className="flex overflow-hidden rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-panel)]">
                <button
                  type="button"
                  onClick={() => setAnalyzeSubView('passage')}
                  className={`inline-flex items-center gap-1 px-2.5 py-1.5 text-[11px] font-bold ${
                    analyzeSubView === 'passage' ? 'bg-blue-600 text-white' : 'text-[var(--text-secondary)]'
                  }`}
                >
                  <FileText className="h-3.5 w-3.5" /> 全篇连贯精读
                </button>
                <button
                  type="button"
                  onClick={() => setAnalyzeSubView('cards')}
                  className={`inline-flex items-center gap-1 px-2.5 py-1.5 text-[11px] font-bold ${
                    analyzeSubView === 'cards' ? 'bg-blue-600 text-white' : 'text-[var(--text-secondary)]'
                  }`}
                >
                  <Layers className="h-3.5 w-3.5" /> 逐句卡片解码
                </button>
              </div>

              <button
                type="button"
                disabled={generatingAi}
                onClick={() => void handleGeneratePhonetics(filteredItems)}
                className="inline-flex items-center gap-1 rounded-xl bg-gradient-to-r from-indigo-600 to-blue-600 px-3 py-1.5 text-xs font-bold text-white shadow-xs disabled:opacity-60"
              >
                <Sparkles className="h-3.5 w-3.5" />
                <span>
                  {generatingAi
                    ? `${genProgress || '解码中…'} (${genPct}%)`
                    : `✨ DeepSeek 翻译+语音解码 (${filteredItems.length}句)`}
                </span>
              </button>
              {generatingAi && (
                <button
                  type="button"
                  onClick={() => genAbortRef.current?.abort()}
                  className="rounded-lg bg-rose-500/15 px-2 py-1 text-[11px] font-bold text-rose-700"
                >
                  取消
                </button>
              )}
            </div>

            <button
              type="button"
              onClick={() => setShowZhMask((v) => !v)}
              className="inline-flex items-center gap-1 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-panel)] px-2.5 py-1 text-[11px] font-semibold"
            >
              {showZhMask ? <EyeOff className="h-3 w-3" /> : <Eye className="h-3 w-3" />}
              <span>{showZhMask ? '盲译：遮中文' : '中英全显'}</span>
            </button>
          </div>
        )}

        {stepMode === 'grind' && (
          <div className="flex w-full flex-wrap items-center justify-between gap-2">
            <div className="flex flex-wrap items-center gap-1.5">
              <button
                type="button"
                onClick={() => (grindPlaying ? stopGrindLoop() : void handleStartGrindLoop())}
                className={`inline-flex items-center gap-1 rounded-xl px-3 py-1.5 text-xs font-bold text-white shadow-xs ${
                  grindPlaying ? 'bg-rose-600' : 'bg-emerald-600'
                }`}
              >
                {grindPlaying ? <Square className="h-3 w-3" /> : <Headphones className="h-3.5 w-3.5" />}
                <span>{grindPlaying ? '停止磨耳朵' : `🎧 专攻连播 (${filteredItems.length}句)`}</span>
              </button>
              <button
                type="button"
                onClick={() => setGrindSource((s) => (s === 'original' ? 'tts' : 'original'))}
                className="rounded-lg border border-blue-500/35 bg-blue-500/10 px-2 py-1 text-[11px] font-bold text-blue-700 dark:text-blue-300"
              >
                {grindSource === 'original' ? '音源：真题原声切片' : '音源：AI 清晰跟读音'}
              </button>
              <button
                type="button"
                onClick={() => setGrindRepeat((r) => (r === 1 ? 2 : 1))}
                className="rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-panel)] px-2 py-1 text-[11px] font-bold"
              >
                每句 {grindRepeat} 遍
              </button>
              <button
                type="button"
                onClick={() => setGrindPauseGap((v) => !v)}
                className={`rounded-lg border px-2 py-1 text-[11px] font-semibold ${
                  grindPauseGap
                    ? 'border-blue-500/40 bg-blue-500/12 text-blue-700 dark:text-blue-300'
                    : 'border-[var(--border-subtle)] bg-[var(--bg-panel)]'
                }`}
              >
                {grindPauseGap ? '句间留白 1.2s ✓' : '无间隔连播'}
              </button>
            </div>
            <span className="text-[11px] text-[var(--text-secondary)]">
              已筛出做错题与卡壳句
            </span>
          </div>
        )}
      </div>

      {/* BODY CONTENT */}
      {filteredItems.length === 0 ? (
        <div className="rounded-2xl border border-dashed border-[var(--border-subtle)] p-8 text-center text-xs text-[var(--text-secondary)] space-y-2">
          <div className="font-bold text-[var(--text-primary)]">当前视图暂无句子</div>
          <p>可在第 ③ 步把没听懂的句段标为「👂 连读模糊」或「📚 词汇卡壳」，再来这里专攻磨耳朵。</p>
        </div>
      ) : stepMode === 'blind' ? (
        /* WHOLE-EPISODE HANDWRITTEN BLIND-LISTENING SHEETS (No text-conversion inputs, full episodes) */
        <div className="space-y-4">
          {episodeGroups.map(({ ep, items }) => {
            const firstSeg = items[0].seg;
            const lastSeg = items[items.length - 1].seg;
            const anchorId = `listening-blind-${ep.id}`;
            return (
              <section
                key={ep.id}
                className="rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-card)]/75 overflow-hidden"
              >
                <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[var(--border-subtle)] bg-[var(--bg-card)] px-4 py-2.5">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="rounded-lg bg-blue-600 px-2.5 py-0.5 text-xs font-extrabold text-white">
                      {ep.label}
                    </span>
                    <span className="font-mono text-[11px] text-[var(--text-secondary)]">
                      {fmtSec(firstSeg.startSec)} – {fmtSec(lastSeg.endSec)} · 整段 {items.length} 句
                    </span>
                  </div>
                  <div className="flex flex-wrap items-center gap-1.5">
                    {Array.from({ length: ep.qRange[1] - ep.qRange[0] + 1 }, (_, k) => ep.qRange[0] + k).map((qn) => (
                      <button
                        key={qn}
                        type="button"
                        onClick={() => onJumpToQuestion?.(qn)}
                        className="rounded-md bg-[var(--bg-panel)] px-1.5 py-0.5 font-mono text-[10px] font-bold text-[var(--text-secondary)] hover:bg-blue-500/15"
                      >
                        Q{qn}
                      </button>
                    ))}
                    <button
                      type="button"
                      onClick={() => onJumpAudio(firstSeg, false)}
                      className="inline-flex items-center gap-1 rounded-lg bg-blue-600 px-2.5 py-1 text-[11px] font-bold text-white"
                    >
                      <Play className="h-3 w-3" /> 播放整段
                    </button>
                  </div>
                </div>

                <InkAnchorOverlay
                  paperId={paperId}
                  sectionId={section.id}
                  anchorId={anchorId}
                  round={round}
                  currentLayer={isReviewMode ? 'review' : 'exam'}
                  inkConfig={inkConfig}
                  strokes={strokesByAnchor[anchorId] || []}
                  onScribbleErased={(cnt) => onToast(`🧽 涂抹擦除了 ${cnt} 笔笔记`)}
                  onInkHistoryPush={onInkHistoryPush}
                  onPencilToggleTool={onPencilToggleTool}
                  className="min-h-44 p-3.5"
                >
                  <div
                    className="min-h-40 rounded-xl border border-dashed border-[var(--border-subtle)] bg-[var(--bg-panel)]/55 p-3 flex flex-col justify-between"
                    style={{
                      backgroundImage:
                        'radial-gradient(rgba(120,113,108,0.22) 1px, transparent 1px)',
                      backgroundSize: '16px 16px',
                    }}
                  >
                    <div className="text-[11px] font-semibold text-[var(--text-secondary)]/80 select-none">
                      🙈 原文已隐藏 — 播放整段音频，直接用 Apple Pencil 手写速记全段脉络、人物立场与转折词（不转文字）
                    </div>
                    <div className="text-[10px] text-[var(--text-secondary)]/60 select-none">
                      听完后点击右上角「听完进入全篇精读 →」对照完整原文与红笔复盘
                    </div>
                  </div>
                </InkAnchorOverlay>
              </section>
            );
          })}
        </div>
      ) : stepMode === 'analyze' && analyzeSubView === 'passage' ? (
        /* COHESIVE FULL-PASSAGE INTENSIVE READING VIEW BY EPISODE (With Full Ink Overlay) */
        <div className="space-y-4">
          {episodeGroups.map(({ ep, items }) => {
            const firstSeg = items[0].seg;
            const lastSeg = items[items.length - 1].seg;
            const epAllTranslated = items.every(({ seg }) => Boolean(notesMap[seg.id]?.translation || seg.zh));
            const passageAnchorId = `listening-passage-${ep.id}`;
            return (
              <section
                key={ep.id}
                className="rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-card)]/75 p-4 space-y-3"
              >
                <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[var(--border-subtle)] pb-2">
                  <div className="flex items-center gap-2">
                    <span className="rounded-lg bg-blue-600 px-2.5 py-0.5 text-xs font-extrabold text-white">
                      {ep.label}
                    </span>
                    <span className="font-mono text-[11px] text-[var(--text-secondary)]">
                      {fmtSec(firstSeg.startSec)} – {fmtSec(lastSeg.endSec)} · {items.length} 句完整原声
                    </span>
                  </div>
                  <div className="flex items-center gap-1.5">
                    <button
                      type="button"
                      onClick={() => onJumpAudio(firstSeg, false)}
                      className="inline-flex items-center gap-1 rounded-lg bg-blue-600/15 px-2.5 py-1 text-[11px] font-bold text-blue-700 hover:bg-blue-600/25 dark:text-blue-300"
                    >
                      <Play className="h-3 w-3" /> 从本幕开头听
                    </button>
                    {!epAllTranslated && (
                      <button
                        type="button"
                        disabled={generatingAi}
                        onClick={() => void handleGeneratePhonetics(items)}
                        className="inline-flex items-center gap-1 rounded-lg border border-indigo-500/35 bg-indigo-500/10 px-2.5 py-1 text-[11px] font-bold text-indigo-700 dark:text-indigo-300"
                      >
                        <Sparkles className="h-3 w-3" /> 翻译+解码本幕
                      </button>
                    )}
                  </div>
                </div>

                <InkAnchorOverlay
                  paperId={paperId}
                  sectionId={section.id}
                  anchorId={passageAnchorId}
                  round={round}
                  currentLayer={isReviewMode ? 'review' : 'exam'}
                  inkConfig={inkConfig}
                  strokes={strokesByAnchor[passageAnchorId] || []}
                  onScribbleErased={(cnt) => onToast(`🧽 涂抹擦除了 ${cnt} 笔精读标注`)}
                  onInkHistoryPush={onInkHistoryPush}
                  onPencilToggleTool={onPencilToggleTool}
                  className="space-y-3 rounded-xl"
                >
                  {/* Flowing Passage Text: Click sentence to play audio, click word to pop dictionary, write freely with Apple Pencil */}
                  <div
                    style={{ fontSize: `${fontSizePx}px`, lineHeight: 1.92 }}
                    className="font-serif space-y-2.5"
                  >
                    <p>
                      {items.map(({ seg, idx }) => {
                        const adjStart = seg.startSec + subOffsetSec;
                        const adjEnd = seg.endSec + subOffsetSec;
                        const isLive = currentTimeSec >= adjStart && currentTimeSec < adjEnd;
                        const isFocused = focusedSegId === seg.id;
                        const hasQ = (seg.matchedQNumbers || []).length > 0;
                        const isWrongSeg =
                          isReviewMode &&
                          (seg.matchedQNumbers || []).some((qNum) => {
                            const q = questionByNum.get(qNum);
                            return q && (userAnswers[q.id] || '').trim().toUpperCase() !== q.answer.trim().toUpperCase();
                          });
                        return (
                          <span
                            key={seg.id}
                            ref={(el) => {
                              segRefs.current[seg.id] = el;
                            }}
                            className={`inline rounded px-1 py-0.5 transition-colors ${
                              isLive || isFocused
                                ? 'bg-blue-500/20 ring-1 ring-blue-500/45'
                                : isWrongSeg
                                ? 'bg-rose-500/12 border-b-2 border-rose-500/60'
                                : hasQ
                                ? 'bg-amber-500/12 border-b border-amber-500/50'
                                : ''
                            }`}
                          >
                            <button
                              type="button"
                              onClick={() => onJumpAudio(seg, false)}
                              title={`从 ${fmtSec(adjStart)} 播放此句`}
                              className="mr-1 inline-flex items-center rounded bg-stone-500/12 px-1 py-0.5 font-mono text-[10px] font-bold text-[var(--text-secondary)] hover:bg-blue-600 hover:text-white align-baseline"
                            >
                              ▶
                            </button>
                            {(seg.matchedQNumbers || []).map((qNum) => (
                              <button
                                key={qNum}
                                type="button"
                                onClick={() => onJumpToQuestion?.(qNum)}
                                className={`mr-1 inline-flex items-center rounded px-1.5 py-0.5 font-mono text-[10px] font-extrabold text-white align-baseline ${
                                  isWrongSeg ? 'bg-rose-600' : 'bg-amber-600'
                                }`}
                              >
                                Q{qNum}
                              </button>
                            ))}
                            {renderInteractiveWords(seg, idx)}{' '}
                          </span>
                        );
                      })}
                    </p>
                  </div>

                  {/* Integrated Paragraph Translation & AI Phonetic Highlights for Episode */}
                  {!showZhMask && items.some(({ seg }) => Boolean(notesMap[seg.id]?.translation || seg.zh)) && (
                    <div className="rounded-xl bg-[var(--bg-panel)] p-3 text-xs leading-relaxed text-[var(--text-secondary)] space-y-1.5">
                      <div className="font-bold text-[var(--text-primary)]">📝 本幕中文顺译与考点提示：</div>
                      <p>
                        {items
                          .map(({ seg }) => notesMap[seg.id]?.translation || seg.zh)
                          .filter(Boolean)
                          .join(' ')}
                      </p>
                      {items
                        .filter(({ seg }) => Boolean(notesMap[seg.id]?.mainTrunk))
                        .slice(0, 6)
                        .map(({ seg }) => (
                          <div key={seg.id} className="text-[11px] text-indigo-700 dark:text-indigo-300">
                            🔊 <b>[{fmtSec(seg.startSec)}]</b> {notesMap[seg.id].mainTrunk}
                          </div>
                        ))}
                    </div>
                  )}

                  {/* Built-in Handwritten Summary Pad below the whole cohesive passage */}
                  <div
                    className="min-h-24 rounded-xl border border-dashed border-[var(--border-subtle)] bg-[var(--bg-panel)]/50 px-3 py-2 flex items-end justify-end"
                    style={{
                      backgroundImage:
                        'radial-gradient(rgba(120,113,108,0.22) 1px, transparent 1px)',
                      backgroundSize: '16px 16px',
                    }}
                  >
                    <span className="text-[10px] text-[var(--text-secondary)]/65 select-none">
                      ✍️ 本幕整篇精读手写复盘区（直接用 Apple Pencil 圈画正文并在此总结）
                    </span>
                  </div>
                </InkAnchorOverlay>
              </section>
            );
          })}
        </div>
      ) : (
        /* SENTENCE-BY-SENTENCE CARD MODE (Blind / Dictation / Card Analyze / Grind) */
        <div className="space-y-3">
          {filteredItems.map(({ seg, idx }) => {
            const adjStart = seg.startSec + subOffsetSec;
            const adjEnd = seg.endSec + subOffsetSec;
            const isLivePlaying = currentTimeSec >= adjStart && currentTimeSec < adjEnd;
            const isGrindActive = activeGrindId === seg.id;
            const isShadowActive = shadowingSegId === seg.id;
            const speakerInfo = detectSpeakerTag(seg.en);
            const note = notesMap[seg.id];
            const mastery = masteryMap.get(`${section.id}::${seg.id}`);
            const qNums = seg.matchedQNumbers || [];
            const firstQ = qNums.length > 0 ? questionByNum.get(qNums[0]) : undefined;
            const isWrong =
              isReviewMode &&
              qNums.some((qn) => {
                const qq = questionByNum.get(qn);
                return qq && (userAnswers[qq.id] || '').trim().toUpperCase() !== qq.answer.trim().toUpperCase();
              });

            const dictBuilt =
              stepMode === 'dictation' ? buildDictationSlots(seg.en, dictDiff) : null;
            const slotTokenMap = new Map(dictBuilt?.slots.map((s) => [s.tokenIdx, s.answer]) || []);

            const cardHighlight =
              focusedSegId === seg.id || isGrindActive || isLivePlaying
                ? 'border-blue-500 ring-2 ring-blue-500/30 bg-blue-500/[0.05]'
                : isWrong
                ? 'border-rose-500/45 bg-rose-500/[0.04]'
                : mastery === 'mastered'
                ? 'border-emerald-500/40 bg-emerald-500/[0.04]'
                : mastery === 'syntax_hard'
                ? 'border-amber-500/45 bg-amber-500/[0.04]'
                : mastery === 'vocab_hard'
                ? 'border-purple-500/45 bg-purple-500/[0.04]'
                : 'border-[var(--border-subtle)] bg-[var(--bg-card)]/70';

            return (
              <div
                key={seg.id}
                ref={(el) => {
                  segRefs.current[seg.id] = el;
                }}
                className={`rounded-2xl border p-3.5 text-xs transition-all space-y-2.5 ${cardHighlight}`}
              >
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex flex-wrap items-center gap-1.5">
                    <span className="rounded bg-stone-500/15 px-1.5 py-0.5 font-mono text-[10px] font-bold">
                      #{idx + 1} · {fmtSec(adjStart)}–{fmtSec(adjEnd)}
                    </span>
                    {qNums.map((qn) => (
                      <button
                        key={qn}
                        type="button"
                        onClick={() => onJumpToQuestion?.(qn)}
                        className={`inline-flex items-center gap-0.5 rounded-lg px-2 py-0.5 font-mono text-[11px] font-extrabold text-white ${
                          isWrong ? 'bg-rose-600' : 'bg-amber-600'
                        }`}
                      >
                        <Target className="h-3 w-3" /> Q{qn} 答案句
                      </button>
                    ))}
                    <span className="rounded bg-stone-500/12 px-1.5 py-0.5 text-[10px] font-semibold">
                      {speakerInfo.display}
                    </span>
                    {note?.logicRole && note.logicRole !== seg.episode && (
                      <span className="rounded-full bg-indigo-500/15 px-2 py-0.5 text-[10px] font-bold text-indigo-700 dark:text-indigo-300">
                        {note.logicRole}
                      </span>
                    )}
                  </div>

                  <div className="flex flex-wrap items-center gap-1">
                    <button
                      type="button"
                      onClick={() => onJumpAudio(seg, false)}
                      className="inline-flex items-center gap-1 rounded-lg bg-blue-600 px-2 py-1 text-[11px] font-bold text-white active:scale-95"
                    >
                      <Play className="h-3 w-3" /> 原声
                    </button>
                    <button
                      type="button"
                      onClick={() => onJumpAudio(seg, true)}
                      className="inline-flex items-center gap-1 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-panel)] px-2 py-1 text-[11px] font-semibold hover:border-blue-500"
                    >
                      <Repeat className="h-3 w-3 text-blue-600" /> 循环
                    </button>
                    <button
                      type="button"
                      onClick={() => void playSentencePronunciation(seg.en, 0.92)}
                      className="inline-flex items-center gap-1 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-panel)] px-2 py-1 text-[11px] font-semibold"
                    >
                      <Volume2 className="h-3 w-3 text-indigo-600" /> 清晰读
                    </button>
                    <button
                      type="button"
                      onClick={() => void handleStartShadowing(seg)}
                      className={`inline-flex items-center gap-1 rounded-lg px-2 py-1 text-[11px] font-semibold ${
                        isShadowActive ? 'bg-amber-600 text-white' : 'border border-[var(--border-subtle)] bg-[var(--bg-panel)]'
                      }`}
                    >
                      <Mic className="h-3 w-3" />
                      <span>{isShadowActive && shadowCountdown > 0 ? `跟读 ${shadowCountdown}s` : '跟读'}</span>
                    </button>
                  </div>
                </div>

                {stepMode === 'dictation' && (
                  <div className="space-y-2 rounded-xl bg-[var(--bg-panel)] p-3">
                    {dictDiff === 'hard' ? (
                      <div className="space-y-1.5">
                        <textarea
                          rows={2}
                          value={dictInputs[`${seg.id}::full`] || ''}
                          onChange={(e) =>
                            setDictInputs((prev) => ({ ...prev, [`${seg.id}::full`]: e.target.value }))
                          }
                          placeholder="整句盲写…"
                          className="w-full rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-card)] p-2 font-serif text-xs focus:border-blue-500 focus:outline-none"
                        />
                        {(dictInputs[`${seg.id}::full`] || '').trim() && (
                          <div className="rounded bg-[var(--bg-card)] p-2 text-[11px] text-[var(--text-secondary)]">
                            <b className="text-[var(--text-primary)]">原文核对：</b>
                            {seg.en}
                          </div>
                        )}
                      </div>
                    ) : (
                      <div style={{ fontSize: `${fontSizePx - 1}px`, lineHeight: 1.9 }} className="font-serif">
                        {dictBuilt?.tokens.map((tok, tIdx) => {
                          const targetAns = slotTokenMap.get(tIdx);
                          if (!targetAns) return <span key={tIdx}>{tok}</span>;
                          const val = dictInputs[`${seg.id}::${tIdx}`] || '';
                          const normVal = val.trim().toLowerCase();
                          const ok = normVal.length > 0 && normVal === targetAns.toLowerCase();
                          return (
                            <span key={tIdx} className="mx-1 inline-flex items-center gap-1 align-middle">
                              <input
                                type="text"
                                value={val}
                                onChange={(e) =>
                                  setDictInputs((prev) => ({
                                    ...prev,
                                    [`${seg.id}::${tIdx}`]: e.target.value,
                                  }))
                                }
                                placeholder={`${targetAns.slice(0, 1)}___`}
                                style={{ width: `${Math.max(58, targetAns.length * 10)}px` }}
                                className={`rounded-md border px-1.5 py-0.5 font-mono text-xs font-bold focus:outline-none ${
                                  normVal.length === 0
                                    ? 'border-blue-400 bg-[var(--bg-card)]'
                                    : ok
                                    ? 'border-emerald-500 bg-emerald-500/15 text-emerald-700 dark:text-emerald-300'
                                    : 'border-rose-500 bg-rose-500/15 text-rose-700 dark:text-rose-300'
                                }`}
                              />
                              {normVal.length > 0 && !ok && (
                                <span className="text-[10px] font-bold text-rose-600">({targetAns})</span>
                              )}
                            </span>
                          );
                        })}
                      </div>
                    )}
                    {!showZhMask && (note?.translation || seg.zh) && (
                      <div className="text-[11px] text-[var(--text-secondary)]">{note?.translation || seg.zh}</div>
                    )}
                  </div>
                )}

                {(stepMode === 'analyze' || stepMode === 'grind') && (
                  <div className="space-y-2">
                    <div style={{ fontSize: `${fontSizePx}px`, lineHeight: 1.8 }} className="font-serif font-medium">
                      {renderInteractiveWords(seg, idx)}
                    </div>
                    {(note?.translation || seg.zh) && (
                      <div
                        className={`rounded-lg bg-[var(--bg-panel)] px-2.5 py-1.5 text-xs text-[var(--text-secondary)] ${
                          showZhMask ? 'blur-xs select-none' : ''
                        }`}
                      >
                        {note?.translation || seg.zh}
                      </div>
                    )}
                    {note && (
                      <div className="space-y-1.5 rounded-xl border border-indigo-500/25 bg-indigo-500/[0.05] p-2.5">
                        {note.mainTrunk && (
                          <div className="text-[11px] leading-relaxed">
                            <b className="text-indigo-700 dark:text-indigo-300">🔊 连读 / 弱读 / 失爆解码：</b>
                            {note.mainTrunk}
                          </div>
                        )}
                        {note.highlights && (
                          <div className="text-[11px] leading-relaxed text-amber-800 dark:text-amber-300">
                            <b>🔄 同义替换与高频表达：</b>
                            {note.highlights}
                          </div>
                        )}
                        {note.clauses && note.clauses.length > 0 && (
                          <div className="flex flex-wrap gap-1.5 pt-0.5">
                            {note.clauses.map((c, cIdx) => (
                              <button
                                key={cIdx}
                                type="button"
                                onClick={() => void playSentencePronunciation(c.segment, 0.85)}
                                className="rounded-lg border border-blue-500/30 bg-[var(--bg-panel)] px-2 py-1 text-left text-[11px] hover:border-blue-500"
                              >
                                <span className="font-semibold">{c.segment}</span>
                                <span className="ml-1 text-[10px] text-[var(--text-secondary)]">({c.role})</span>
                              </button>
                            ))}
                          </div>
                        )}
                      </div>
                    )}
                    <div className="flex flex-wrap items-center justify-between gap-2 pt-0.5">
                      <div className="flex flex-wrap gap-1.5">
                        <button
                          type="button"
                          onClick={() => void setSegMastery(seg.id, 'mastered')}
                          className={`inline-flex items-center gap-1 rounded-lg px-2 py-1 text-[11px] font-semibold ${
                            mastery === 'mastered' ? 'bg-emerald-600 text-white' : 'bg-[var(--bg-panel)] text-[var(--text-secondary)]'
                          }`}
                        >
                          <CheckCircle2 className="h-3 w-3" /> 听清吃透
                        </button>
                        <button
                          type="button"
                          onClick={() => void setSegMastery(seg.id, 'syntax_hard')}
                          className={`inline-flex items-center gap-1 rounded-lg px-2 py-1 text-[11px] font-semibold ${
                            mastery === 'syntax_hard' ? 'bg-amber-600 text-white' : 'bg-[var(--bg-panel)] text-[var(--text-secondary)]'
                          }`}
                        >
                          <Ear className="h-3 w-3" /> 连读模糊
                        </button>
                        <button
                          type="button"
                          onClick={() => void setSegMastery(seg.id, 'vocab_hard')}
                          className={`inline-flex items-center gap-1 rounded-lg px-2 py-1 text-[11px] font-semibold ${
                            mastery === 'vocab_hard' ? 'bg-purple-600 text-white' : 'bg-[var(--bg-panel)] text-[var(--text-secondary)]'
                          }`}
                        >
                          <BookOpen className="h-3 w-3" /> 词汇卡壳
                        </button>
                      </div>
                      {firstQ && onJumpToQuestion && (
                        <button
                          type="button"
                          onClick={() => onJumpToQuestion(firstQ.number)}
                          className="inline-flex items-center gap-1 text-[11px] font-semibold text-blue-600 hover:underline dark:text-blue-400"
                        >
                          <PenLine className="h-3 w-3" /> 看右侧第 {firstQ.number} 题解析 →
                        </button>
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
  );
};
