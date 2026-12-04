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
} from 'lucide-react';
import { db } from '@/db/database';
import type { ExamSection, ListeningSegment } from '@/types/exam';
import type { SentenceMasteryRecord } from '@/types/vocab';

type MasteryStatus = SentenceMasteryRecord['status'];
import { cleanWordToken } from '@/services/lemmatizer';
import { lookupLocalVocab } from '@/services/vocabIndexService';
import { playSentencePronunciation, stopAllSpeech } from '@/services/speechService';
import { generateFullListeningBreakdown } from '@/services/deepseekService';

export type ListeningStepMode = 'blind' | 'dictation' | 'analyze' | 'grind';
export type DictationDifficulty = 'easy' | 'medium' | 'hard';

interface EpisodeDef {
  id: string;
  label: string;
  range: [number, number]; // 0-based inclusive segment indices
}

const CET6_EPISODES: EpisodeDef[] = [
  { id: 'all', label: '全部 (Q1–25)', range: [0, 999] },
  { id: 'conv1', label: '对话一 (Q1–4)', range: [0, 3] },
  { id: 'conv2', label: '对话二 (Q5–8)', range: [4, 7] },
  { id: 'pass1', label: '短文一 (Q9–11)', range: [8, 10] },
  { id: 'pass2', label: '短文二 (Q12–15)', range: [11, 14] },
  { id: 'lect1', label: '讲座一 (Q16–18)', range: [15, 17] },
  { id: 'lect2', label: '讲座二 (Q19–21)', range: [18, 20] },
  { id: 'lect3', label: '讲座三 (Q22–25)', range: [21, 24] },
];

interface IntensiveListeningViewProps {
  section: ExamSection;
  userAnswers: Record<string, string>;
  isReviewMode: boolean;
  blindMarkedLemmas: Set<string>;
  currentTimeSec: number;
  subOffsetSec: number;
  focusedSegId: string | null;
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

interface DictationSlot {
  tokenIdx: number;
  answer: string;
}

function buildDictationSlots(enText: string, diff: DictationDifficulty): {
  tokens: string[];
  slots: DictationSlot[];
} {
  const tokens = enText.split(/(\s+)/);
  if (diff === 'hard') {
    return { tokens, slots: [] };
  }
  const targetCount = diff === 'easy' ? 1 : 3;
  const candidates: Array<{ tokenIdx: number; answer: string; score: number }> = [];
  tokens.forEach((tok, idx) => {
    const clean = cleanWordToken(tok);
    if (!clean || clean.length < 4) return;
    if (/^(w|m)$/i.test(clean) || DICTATION_STOPWORDS.has(clean)) return;
    candidates.push({ tokenIdx: idx, answer: clean, score: clean.length });
  });
  if (candidates.length === 0) return { tokens, slots: [] };

  // Spread selections evenly across the sentence
  const sortedByScore = [...candidates].sort((a, b) => b.score - a.score);
  const picked = sortedByScore
    .slice(0, Math.min(targetCount, sortedByScore.length))
    .sort((a, b) => a.tokenIdx - b.tokenIdx);

  return {
    tokens,
    slots: picked.map((p) => ({ tokenIdx: p.tokenIdx, answer: p.answer })),
  };
}

function detectSpeakerTag(text: string): { speaker: 'W' | 'M' | 'MIXED' | 'MONO'; display: string } {
  const hasW = /\bW:\s*/.test(text);
  const hasM = /\bM:\s*/.test(text);
  if (hasW && hasM) return { speaker: 'MIXED', display: '🎙️ 双人对话 W⇄M' };
  if (hasW) return { speaker: 'W', display: '👩 女声 W' };
  if (hasM) return { speaker: 'M', display: '👨 男声 M' };
  return { speaker: 'MONO', display: '🎧 独白/访谈' };
}

export const IntensiveListeningView: React.FC<IntensiveListeningViewProps> = ({
  section,
  userAnswers,
  isReviewMode,
  blindMarkedLemmas,
  currentTimeSec,
  subOffsetSec,
  focusedSegId,
  fontSizePx,
  onJumpAudio,
  onSubOffsetChange,
  onTapWord,
  onJumpToQuestion,
  onToast,
}) => {
  const segments = section.transcriptSegments || [];
  const cacheKey = `listening::${section.id}`;
  const intensiveCache = useLiveQuery(() => db.intensiveCache.get(cacheKey), [cacheKey]);
  const masteryRecords = useLiveQuery(
    () => db.sentenceMastery.where('sectionId').equals(section.id).toArray(),
    [section.id],
    [] as SentenceMasteryRecord[]
  );

  const [episodeId, setEpisodeId] = useState<string>('all');
  const [stepMode, setStepMode] = useState<ListeningStepMode>(isReviewMode ? 'analyze' : 'blind');
  const [dictDiff, setDictDiff] = useState<DictationDifficulty>('medium');
  const [dictInputs, setDictInputs] = useState<Record<string, string>>(() => {
    try {
      const raw = localStorage.getItem(`engprep_l_dict_${section.id}`);
      return raw ? (JSON.parse(raw) as Record<string, string>) : {};
    } catch {
      return {};
    }
  });
  const [shorthandNotes, setShorthandNotes] = useState<Record<string, string>>(() => {
    try {
      const raw = localStorage.getItem(`engprep_l_short_${section.id}`);
      return raw ? (JSON.parse(raw) as Record<string, string>) : {};
    } catch {
      return {};
    }
  });
  const [showZhMask, setShowZhMask] = useState<boolean>(false);
  const [shadowingSegId, setShadowingSegId] = useState<string | null>(null);
  const [shadowCountdown, setShadowCountdown] = useState<number>(0);

  useEffect(() => {
    try {
      localStorage.setItem(`engprep_l_dict_${section.id}`, JSON.stringify(dictInputs));
    } catch {
      // ignore quota errors
    }
  }, [dictInputs, section.id]);

  useEffect(() => {
    try {
      localStorage.setItem(`engprep_l_short_${section.id}`, JSON.stringify(shorthandNotes));
    } catch {
      // ignore quota errors
    }
  }, [shorthandNotes, section.id]);

  const [generatingAi, setGeneratingAi] = useState(false);
  const [genProgress, setGenProgress] = useState('');
  const [genPct, setGenPct] = useState(0);
  const genAbortRef = useRef<AbortController | null>(null);

  // Step 4 Ear-Grind sequential playback state
  const [grindPlaying, setGrindPlaying] = useState(false);
  const [grindRepeat, setGrindRepeat] = useState<1 | 2>(1);
  const [grindPauseGap, setGrindPauseGap] = useState<boolean>(true);
  const [activeGrindId, setActiveGrindId] = useState<string | null>(null);
  const grindCancelRef = useRef(false);

  const segRefs = useRef<Record<string, HTMLDivElement | null>>({});
  const shadowTimerRef = useRef<number | null>(null);

  useEffect(() => {
    return () => {
      grindCancelRef.current = true;
      if (shadowTimerRef.current) window.clearInterval(shadowTimerRef.current);
      stopAllSpeech();
    };
  }, []);

  useEffect(() => {
    if (!focusedSegId) return;
    const el = segRefs.current[focusedSegId];
    if (el) {
      el.scrollIntoView({ behavior: 'smooth', block: 'center' });
    }
  }, [focusedSegId]);

  const masteryMap = useMemo(() => {
    const m = new Map<string, MasteryStatus>();
    for (const rec of masteryRecords || []) {
      m.set(rec.id, rec.status);
    }
    return m;
  }, [masteryRecords]);

  // Map segment index -> corresponding QuestionItem (CET-6 1..25 alignment)
  const questionBySegIdx = useMemo(() => {
    return segments.map((_, idx) => section.questions[idx]);
  }, [segments, section.questions]);

  const fmtSec = (sec: number) => {
    const s = Math.max(0, Math.floor(sec));
    return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;
  };

  const activeEpisode = useMemo(
    () => CET6_EPISODES.find((e) => e.id === episodeId) || CET6_EPISODES[0],
    [episodeId]
  );

  const filteredItems = useMemo(() => {
    return segments
      .map((seg, idx) => ({
        seg,
        idx,
        q: questionBySegIdx[idx],
      }))
      .filter(({ idx, seg, q }) => {
        if (idx < activeEpisode.range[0] || idx > activeEpisode.range[1]) return false;
        if (stepMode === 'grind') {
          const st = masteryMap.get(`${section.id}::${seg.id}`);
          const isWrong =
            isReviewMode &&
            q &&
            (userAnswers[q.id] || '').trim().toUpperCase() !== q.answer.trim().toUpperCase();
          return isWrong || st === 'vocab_hard' || st === 'syntax_hard';
        }
        return true;
      });
  }, [segments, questionBySegIdx, activeEpisode, stepMode, masteryMap, section.id, isReviewMode, userAnswers]);

  const notesMap = intensiveCache?.notesBySentenceKey || {};

  const setSegMastery = async (segId: string, status: MasteryStatus) => {
    const id = `${section.id}::${segId}`;
    const cur = masteryMap.get(id);
    if (cur === status) {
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

  const handleGeneratePhonetics = async () => {
    if (segments.length === 0) return;
    const ctrl = new AbortController();
    genAbortRef.current = ctrl;
    setGeneratingAi(true);
    setGenPct(8);
    setGenProgress('正在调度 DeepSeek 并行解码全篇连读与弱读…');
    try {
      const payload = segments.map((s, i) => ({
        id: s.id,
        en: s.en,
        zh: s.zh,
        qNum: questionBySegIdx[i]?.number ?? i + 1,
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
        onToast('⏹️ 已取消听力 AI 解码，已完成分组已保存');
      } else if (failedBatches > 0) {
        onToast(`⚠️ 部分分组失败 (${failedBatches} 组)，可再次点击补充`);
      } else {
        onToast('✨ 全篇听力连读/失爆/同义替换解码完成！');
      }
    } catch (err) {
      onToast(err instanceof Error ? err.message : 'DeepSeek 听力解码失败');
    } finally {
      setGeneratingAi(false);
    }
  };

  // #Shadowing practice: play segment via TTS, then start automatic oral-repeat countdown window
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

  // Step 4 Sequential Ear-Grind over weak/wrong sentences (supports both Real Recording slices & AI TTS)
  const [grindSource, setGrindSource] = useState<'original' | 'tts'>('original');
  const [grindOrigState, setGrindOrigState] = useState<{ queue: ListeningSegment[]; idx: number; repLeft: number } | null>(null);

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

  // Dictation progress summary across current filtered items
  const dictationSummary = useMemo(() => {
    let totalBlanks = 0;
    let correctBlanks = 0;
    for (const { seg } of filteredItems) {
      if (dictDiff === 'hard') {
        totalBlanks++;
        const typed = cleanWordToken(dictInputs[`${seg.id}::full`] || '');
        const cleanSent = seg.en.replace(/\b[WM]:\s*/g, '').toLowerCase().replace(/[^a-z0-9\s]/g, '').replace(/\s+/g, ' ').trim();
        const typedNorm = (dictInputs[`${seg.id}::full`] || '').toLowerCase().replace(/[^a-z0-9\s]/g, '').replace(/\s+/g, ' ').trim();
        if (typed && typedNorm === cleanSent) correctBlanks++;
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

  if (segments.length === 0) {
    return (
      <div className="rounded-2xl border border-dashed border-[var(--border-subtle)] p-6 text-center text-xs text-[var(--text-secondary)]">
        本套听力暂未内置分句时间戳字幕，可使用上方「导入本地 MP3」与右侧题卡同步练习。
      </div>
    );
  }

  return (
    <div className="space-y-3.5">
      {/* Episode Filter Tabs matching real CET-6 Q1-25 recordings */}
      <div className="space-y-2 rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-card)]/70 p-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <span className="text-[11px] font-extrabold text-[var(--text-secondary)]">
            🎙️ 六级听力分幕精听导航（每句精准对齐右侧 Q1–Q25）：
          </span>
          <div className="inline-flex items-center gap-1 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-panel)] px-2 py-0.5 text-[10px]">
            <span>字幕对齐微调:</span>
            <button type="button" onClick={() => onSubOffsetChange(subOffsetSec - 1)} className="px-1 font-bold">-1s</button>
            <span className="font-mono font-bold">{subOffsetSec >= 0 ? `+${subOffsetSec}` : subOffsetSec}s</span>
            <button type="button" onClick={() => onSubOffsetChange(subOffsetSec + 1)} className="px-1 font-bold">+1s</button>
          </div>
        </div>

        <div className="flex flex-wrap gap-1.5">
          {CET6_EPISODES.map((ep) => {
            const epSegs = segments.slice(ep.range[0], Math.min(segments.length, ep.range[1] + 1));
            if (epSegs.length === 0) return null;
            let wrongCnt = 0;
            if (isReviewMode) {
              for (let i = ep.range[0]; i <= Math.min(segments.length - 1, ep.range[1]); i++) {
                const q = questionBySegIdx[i];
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

      {/* 4-Step Scientific Intensive Listening Mode Switcher */}
      <div className="grid grid-cols-2 gap-1.5 sm:grid-cols-4">
        {[
          { k: 'blind' as const, title: '① 盲听抓核', desc: '遮字听音速记' },
          { k: 'dictation' as const, title: '② 听写跟读', desc: '多档挖空+跟读' },
          { k: 'analyze' as const, title: '③ 精析解码', desc: '连读+点词+AI' },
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

      {/* Step-specific Toolbar */}
      <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-indigo-500/25 bg-indigo-500/[0.06] px-3 py-2 text-xs">
        {stepMode === 'blind' && (
          <div className="flex w-full flex-wrap items-center justify-between gap-2">
            <span className="font-semibold text-[var(--text-secondary)]">
              🙈 盲听模式：隐藏原文与译文，点击任意句段右侧 ▶ 反复听音，在下面框里写速记关键词。
            </span>
            <button
              type="button"
              onClick={() => setStepMode('analyze')}
              className="rounded-lg bg-blue-600 px-2.5 py-1 text-[11px] font-bold text-white"
            >
              听完对照原文 →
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
              <button
                type="button"
                disabled={generatingAi}
                onClick={() => void handleGeneratePhonetics()}
                className="inline-flex items-center gap-1 rounded-xl bg-gradient-to-r from-indigo-600 to-blue-600 px-3 py-1.5 text-xs font-bold text-white shadow-xs disabled:opacity-60"
              >
                <Sparkles className="h-3.5 w-3.5" />
                <span>
                  {generatingAi
                    ? `${genProgress || 'AI语音解码中…'} (${genPct}%)`
                    : '✨ DeepSeek 连读/失爆/考点全解'}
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
              已自动筛出做错题与卡壳句
            </span>
          </div>
        )}
      </div>

      {/* Segment Cards */}
      {filteredItems.length === 0 ? (
        <div className="rounded-2xl border border-dashed border-[var(--border-subtle)] p-8 text-center text-xs text-[var(--text-secondary)] space-y-2">
          <div className="font-bold text-[var(--text-primary)]">当前视图暂无句子</div>
          <p>可在「③ 精析解码」把难听懂的句段标为「👂 连读模糊」或「📚 词汇卡壳」，再来这里集中磨耳朵。</p>
        </div>
      ) : (
        <div className="space-y-3">
          {filteredItems.map(({ seg, idx, q }) => {
            const adjStart = seg.startSec + subOffsetSec;
            const adjEnd = seg.endSec + subOffsetSec;
            const isLivePlaying = currentTimeSec >= adjStart && currentTimeSec < adjEnd;
            const isGrindActive = activeGrindId === seg.id;
            const isShadowActive = shadowingSegId === seg.id;
            const speakerInfo = detectSpeakerTag(seg.en);
            const note = notesMap[seg.id];
            const mastery = masteryMap.get(`${section.id}::${seg.id}`);

            const userAns = q ? (userAnswers[q.id] || '').trim().toUpperCase() : '';
            const isWrong = isReviewMode && q && userAns !== q.answer.trim().toUpperCase();
            const isRight = isReviewMode && q && userAns === q.answer.trim().toUpperCase();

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
                {/* Header Row: Question Mapping + Timestamps + Speaker + Audio Actions */}
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex flex-wrap items-center gap-1.5">
                    <button
                      type="button"
                      onClick={() => q && onJumpToQuestion?.(q.number)}
                      className={`inline-flex items-center gap-1 rounded-lg px-2 py-0.5 font-mono text-[11px] font-extrabold ${
                        isWrong
                          ? 'bg-rose-600 text-white'
                          : isRight
                          ? 'bg-emerald-600 text-white'
                          : 'bg-blue-600/15 text-blue-700 dark:text-blue-300'
                      }`}
                    >
                      <Target className="h-3 w-3" />
                      <span>Q{q?.number ?? idx + 1}{isWrong ? ' ✗' : isRight ? ' ✓' : ''}</span>
                    </button>

                    <span className="rounded bg-[var(--bg-panel)] px-1.5 py-0.5 font-mono text-[10px] text-[var(--text-secondary)]">
                      {fmtSec(Math.max(0, adjStart))}–{fmtSec(Math.max(0, adjEnd))}
                    </span>

                    <span className="rounded bg-stone-500/12 px-1.5 py-0.5 text-[10px] font-semibold">
                      {speakerInfo.display}
                    </span>

                    {note?.logicRole && (
                      <span className="rounded-full bg-indigo-500/15 px-2 py-0.5 text-[10px] font-bold text-indigo-700 dark:text-indigo-300">
                        {note.logicRole}
                      </span>
                    )}
                  </div>

                  {/* Playback & Mastery Action Buttons */}
                  <div className="flex flex-wrap items-center gap-1">
                    <button
                      type="button"
                      onClick={() => onJumpAudio(seg, false)}
                      title="跳到原声该句播放"
                      className="inline-flex items-center gap-1 rounded-lg bg-blue-600 px-2 py-1 text-[11px] font-bold text-white active:scale-95"
                    >
                      <Play className="h-3 w-3" /> 原声
                    </button>
                    <button
                      type="button"
                      onClick={() => onJumpAudio(seg, true)}
                      title="开启/取消单句原声循环"
                      className="inline-flex items-center gap-1 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-panel)] px-2 py-1 text-[11px] font-semibold hover:border-blue-500"
                    >
                      <Repeat className="h-3 w-3 text-blue-600" /> 循环
                    </button>
                    <button
                      type="button"
                      onClick={() => void playSentencePronunciation(seg.en, 0.92)}
                      title="AI 清晰分角慢读句"
                      className="inline-flex items-center gap-1 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-panel)] px-2 py-1 text-[11px] font-semibold"
                    >
                      <Volume2 className="h-3 w-3 text-indigo-600" /> 清晰读
                    </button>
                    <button
                      type="button"
                      onClick={() => void handleStartShadowing(seg)}
                      title="播放一遍后自动倒计时留白跟读"
                      className={`inline-flex items-center gap-1 rounded-lg px-2 py-1 text-[11px] font-semibold ${
                        isShadowActive
                          ? 'bg-amber-600 text-white'
                          : 'border border-[var(--border-subtle)] bg-[var(--bg-panel)]'
                      }`}
                    >
                      <Mic className="h-3 w-3" />
                      <span>{isShadowActive && shadowCountdown > 0 ? `跟读 ${shadowCountdown}s` : '跟读'}</span>
                    </button>
                  </div>
                </div>

                {/* Body Content according to StepMode */}
                {stepMode === 'blind' && (
                  <div className="space-y-2 rounded-xl border border-dashed border-[var(--border-subtle)] bg-[var(--bg-panel)] p-3">
                    <div className="text-[11px] text-[var(--text-secondary)]">
                      🙈 原文已隐藏 — 请专注捕捉重读名词、数字、转折词与说话人态度
                    </div>
                    <input
                      type="text"
                      value={shorthandNotes[seg.id] || ''}
                      onChange={(e) =>
                        setShorthandNotes((prev) => ({ ...prev, [seg.id]: e.target.value }))
                      }
                      placeholder="随手速记本句听到的关键词 / 逻辑转折（支持 Apple Pencil 随手写）…"
                      className="w-full rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-card)] px-2.5 py-1.5 text-xs focus:border-blue-500 focus:outline-none"
                    />
                  </div>
                )}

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
                          placeholder="整句盲写：先点击「原声」或「清晰读」，再完整默写听到的话…"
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
                      <div
                        style={{ fontSize: `${fontSizePx - 1}px`, lineHeight: 1.9 }}
                        className="font-serif"
                      >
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
                                <span className="text-[10px] font-bold text-rose-600">
                                  ({targetAns})
                                </span>
                              )}
                            </span>
                          );
                        })}
                      </div>
                    )}
                    {seg.zh && !showZhMask && (
                      <div className="text-[11px] text-[var(--text-secondary)]">{seg.zh}</div>
                    )}
                  </div>
                )}

                {(stepMode === 'analyze' || stepMode === 'grind') && (
                  <div className="space-y-2">
                    {/* Clickable English tokens for instant WordDetailPopover -> Anki */}
                    <div
                      style={{ fontSize: `${fontSizePx}px`, lineHeight: 1.8 }}
                      className="font-serif font-medium"
                    >
                      {seg.en.split(/(\s+)/).map((tok, tIdx) => {
                        if (/^\s+$/.test(tok)) return <span key={tIdx}>{tok}</span>;
                        const cleaned = cleanWordToken(tok);
                        if (!cleaned || cleaned.length < 2) return <span key={tIdx}>{tok}</span>;
                        const { lemma } = lookupLocalVocab(cleaned);
                        const isBlind = blindMarkedLemmas.has(lemma);
                        return (
                          <span
                            key={tIdx}
                            onClick={() =>
                              onTapWord({ word: cleaned, lemma, sentence: seg.en, paraIndex: idx })
                            }
                            className={`cursor-pointer rounded px-0.5 hover:bg-blue-500/18 ${
                              isBlind
                                ? 'bg-amber-500/15 underline decoration-amber-500 decoration-wavy underline-offset-4'
                                : ''
                            }`}
                          >
                            {tok}
                          </span>
                        );
                      })}
                    </div>

                    {seg.zh && (
                      <div
                        className={`rounded-lg bg-[var(--bg-panel)] px-2.5 py-1.5 text-xs text-[var(--text-secondary)] ${
                          showZhMask ? 'blur-xs select-none' : ''
                        }`}
                      >
                        {note?.translation || seg.zh}
                      </div>
                    )}

                    {/* AI Phonetics, Linking & Exam Paraphrase Decoding */}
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
                                title="点击慢速单独跟读此意群"
                                className="rounded-lg border border-blue-500/30 bg-[var(--bg-panel)] px-2 py-1 text-left text-[11px] hover:border-blue-500"
                              >
                                <span className="font-semibold">{c.segment}</span>
                                <span className="ml-1 text-[10px] text-[var(--text-secondary)]">
                                  ({c.role})
                                </span>
                              </button>
                            ))}
                          </div>
                        )}
                      </div>
                    )}

                    {/* Mastery Rating Pills */}
                    <div className="flex flex-wrap items-center justify-between gap-2 pt-0.5">
                      <div className="flex flex-wrap gap-1.5">
                        <button
                          type="button"
                          onClick={() => void setSegMastery(seg.id, 'mastered')}
                          className={`inline-flex items-center gap-1 rounded-lg px-2 py-1 text-[11px] font-semibold ${
                            mastery === 'mastered'
                              ? 'bg-emerald-600 text-white'
                              : 'bg-[var(--bg-panel)] text-[var(--text-secondary)]'
                          }`}
                        >
                          <CheckCircle2 className="h-3 w-3" /> 听清吃透
                        </button>
                        <button
                          type="button"
                          onClick={() => void setSegMastery(seg.id, 'syntax_hard')}
                          className={`inline-flex items-center gap-1 rounded-lg px-2 py-1 text-[11px] font-semibold ${
                            mastery === 'syntax_hard'
                              ? 'bg-amber-600 text-white'
                              : 'bg-[var(--bg-panel)] text-[var(--text-secondary)]'
                          }`}
                        >
                          <Ear className="h-3 w-3" /> 连读模糊
                        </button>
                        <button
                          type="button"
                          onClick={() => void setSegMastery(seg.id, 'vocab_hard')}
                          className={`inline-flex items-center gap-1 rounded-lg px-2 py-1 text-[11px] font-semibold ${
                            mastery === 'vocab_hard'
                              ? 'bg-purple-600 text-white'
                              : 'bg-[var(--bg-panel)] text-[var(--text-secondary)]'
                          }`}
                        >
                          <BookOpen className="h-3 w-3" /> 词汇卡壳
                        </button>
                      </div>

                      {q && onJumpToQuestion && (
                        <button
                          type="button"
                          onClick={() => onJumpToQuestion(q.number)}
                          className="inline-flex items-center gap-1 text-[11px] font-semibold text-blue-600 hover:underline dark:text-blue-400"
                        >
                          <PenLine className="h-3 w-3" /> 看右侧第 {q.number} 题解析 →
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
