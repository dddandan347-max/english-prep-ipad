import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { useLiveQuery } from 'dexie-react-hooks';
import {
  BookOpen,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Clock,
  ExternalLink,
  Eye,
  EyeOff,
  FileCheck2,
  ListChecks,
  PenTool,
  Play,
  RefreshCw,
  Search,
  Sparkles,
  X,
} from 'lucide-react';
import { db } from '@/db/database';
import type { InkStroke } from '@/types/ink';
import { FSRS_RATINGS, type FsrsRating } from '@/services/fsrsScheduler';
import {
  fetchVaultQuestions,
  rateVaultQuestion,
  vaultAssetUrl,
  type VaultQuestionItem,
  type VaultQuestionsResponse,
} from '@/services/vaultService';
import { InkAnchorOverlay, type ActiveInkConfig, type InkHistoryAction } from './InkAnchorOverlay';
import { FloatingInkDock } from './FloatingInkDock';
import { VaultNotesWorkspace } from './VaultNotesWorkspace';

interface QuestionBankWorkspaceProps {
  subject: 'math' | 'control' | 'all';
  mode: 'practice' | 'review';
}

const RATING_STYLE: Record<FsrsRating, { hint: string; cls: string }> = {
  忘了: { hint: '重来', cls: 'bg-rose-600 hover:bg-rose-700 text-white' },
  困难: { hint: '偏难', cls: 'bg-amber-600 hover:bg-amber-700 text-white' },
  良好: { hint: '正常', cls: 'bg-blue-600 hover:bg-blue-700 text-white' },
  简单: { hint: '轻松', cls: 'bg-emerald-600 hover:bg-emerald-700 text-white' },
  完全理解: { hint: '毕业', cls: 'bg-violet-600 hover:bg-violet-700 text-white' },
};

export const QuestionBankWorkspace: React.FC<QuestionBankWorkspaceProps> = ({ subject, mode }) => {
  const [practiceStyle, setPracticeStyle] = useState<'single' | 'mock'>('single');
  const [showList, setShowList] = useState(true);

  // Filters
  const [book, setBook] = useState('all');
  const [chapter, setChapter] = useState('all');
  const [qtype, setQtype] = useState('all');
  const [status, setStatus] = useState<'all' | 'todo' | 'done' | 'due' | 'wrong'>(
    mode === 'review' ? 'due' : 'all'
  );
  const [searchQ, setSearchQ] = useState('');

  const [data, setData] = useState<VaultQuestionsResponse | null>(null);
  const [loading, setLoading] = useState(false);
  const [activeIdx, setActiveIdx] = useState(0);

  // Answer / review state
  const [showAnswer, setShowAnswer] = useState(false);
  const [showPrevInk, setShowPrevInk] = useState(false);
  const [showConceptDrawer, setShowConceptDrawer] = useState(false);
  const [ratingBusy, setRatingBusy] = useState(false);
  const [toast, setToast] = useState<string | null>(null);
  const [zoomImg, setZoomImg] = useState<string | null>(null);

  // Mock Exam Builder state
  const [mockStarted, setMockStarted] = useState(false);
  const [mockSubmitted, setMockSubmitted] = useState(false);
  const [mockCount, setMockCount] = useState(10);
  const [mockMinutes, setMockMinutes] = useState(45);
  const [mockSecondsLeft, setMockSecondsLeft] = useState(45 * 60);
  const [mockPaper, setMockPaper] = useState<VaultQuestionItem[]>([]);
  const [mockIdx, setMockIdx] = useState(0);

  // Apple Pencil ink state (always active on scratchpad)
  const [inkConfig, setInkConfig] = useState<ActiveInkConfig>({
    enabled: true,
    tool: 'pen',
    color: '#1d4ed8',
    size: 2.8,
    thinning: 0.45,
    allowTouchOrMouseDraw: true,
    scribbleToErase: true,
    showExamLayer: true,
    showReviewLayer: true,
  });
  const [inkUndoStack, setInkUndoStack] = useState<InkHistoryAction[]>([]);

  const showToast = (msg: string) => {
    setToast(msg);
    window.setTimeout(() => setToast((cur) => (cur === msg ? null : cur)), 3200);
  };

  useEffect(() => {
    setStatus(mode === 'review' ? 'all' : 'all');
    setPracticeStyle('single');
    setMockStarted(false);
    setMockSubmitted(false);
    setShowAnswer(false);
    setShowPrevInk(false);
    setActiveIdx(0);
  }, [subject, mode]);

  const loadQuestions = useCallback(async () => {
    setLoading(true);
    try {
      const res = await fetchVaultQuestions({
        subject,
        book,
        chapter,
        qtype,
        status,
        mode,
        q: searchQ,
        limit: 200,
      });
      setData(res);
      setActiveIdx((prev) => (res.items.length > 0 ? Math.min(prev, res.items.length - 1) : 0));
    } catch (err) {
      showToast(err instanceof Error ? err.message : '题库加载失败');
    } finally {
      setLoading(false);
    }
  }, [subject, book, chapter, qtype, status, mode, searchQ]);

  useEffect(() => {
    const t = window.setTimeout(() => void loadQuestions(), 120);
    return () => window.clearTimeout(t);
  }, [loadQuestions]);

  // Mock countdown clock
  useEffect(() => {
    if (!mockStarted || mockSubmitted) return;
    const id = window.setInterval(() => {
      setMockSecondsLeft((s) => (s > 0 ? s - 1 : 0));
    }, 1000);
    return () => window.clearInterval(id);
  }, [mockStarted, mockSubmitted]);

  const activeList = practiceStyle === 'mock' && mockStarted ? mockPaper : data?.items || [];
  const currentQ =
    practiceStyle === 'mock' && mockStarted ? mockPaper[mockIdx] || null : activeList[activeIdx] || null;

  const currentRound = useMemo(() => {
    if (!currentQ) return 1;
    if (practiceStyle === 'mock' && mockStarted) return 900;
    if (mode === 'review') return Math.max(2, currentQ.reps + 1);
    return Math.max(1, currentQ.reps || 1);
  }, [currentQ, practiceStyle, mockStarted, mode]);

  const prevRound = useMemo(() => {
    if (!currentQ) return 1;
    return Math.max(1, currentRound - 1);
  }, [currentQ, currentRound]);

  const qSectionId = currentQ ? `q::${currentQ.rel}` : '';
  const strokes = useLiveQuery(
    async () => {
      if (!qSectionId) return [] as InkStroke[];
      return db.inkStrokes.where('[sectionId+round]').equals([qSectionId, currentRound]).toArray();
    },
    [qSectionId, currentRound],
    [] as InkStroke[]
  );

  const prevStrokes = useLiveQuery(
    async () => {
      if (!qSectionId || !showPrevInk || mode !== 'review') return [] as InkStroke[];
      return db.inkStrokes.where('[sectionId+round]').equals([qSectionId, prevRound]).toArray();
    },
    [qSectionId, showPrevInk, mode, prevRound],
    [] as InkStroke[]
  );

  const combinedStrokes = useMemo(() => {
    if (!showPrevInk || !prevStrokes?.length) return strokes || [];
    const ghosted = prevStrokes.map((s) => ({
      ...s,
      color: '#9ca3af',
      layer: 'review' as const,
    }));
    return [...ghosted, ...(strokes || [])];
  }, [strokes, prevStrokes, showPrevInk]);

  const pushInkHistory = useCallback((action: InkHistoryAction) => {
    setInkUndoStack((prev) => [...prev.slice(-29), action]);
  }, []);

  const handleUndoInk = useCallback(async () => {
    const last = inkUndoStack[inkUndoStack.length - 1];
    if (!last) return;
    setInkUndoStack((prev) => prev.slice(0, -1));
    if (last.kind === 'add') {
      await db.inkStrokes.bulkDelete(last.strokes.map((s) => s.id));
    } else if (last.kind === 'delete') {
      await db.inkStrokes.bulkPut(last.strokes);
    } else if (last.kind === 'update') {
      await db.inkStrokes.bulkPut(last.before);
    }
  }, [inkUndoStack]);

  const handleRate = async (rating: FsrsRating) => {
    if (!currentQ) return;
    setRatingBusy(true);
    try {
      const res = await rateVaultQuestion(currentQ.rel, rating);
      const upd = res.updatedFields || {};
      const nextDue = upd['下次复习'] ? String(upd['下次复习']) : '已毕业退出排期';
      const iv = upd['间隔天'] ?? 0;
      showToast(`✅ 已记入「${rating}」· 下次复习：${nextDue}（间隔 ${iv} 天）`);

      // Update local list item immediately
      setData((prev) => {
        if (!prev) return prev;
        return {
          ...prev,
          items: prev.items.map((it) =>
            it.rel === currentQ.rel
              ? {
                  ...it,
                  lastRating: String(upd['上次评分'] || rating),
                  lastReview: String(upd['上次复习'] || it.lastReview),
                  nextReview: String(upd['下次复习'] ?? ''),
                  intervalDays: Number(upd['间隔天'] ?? it.intervalDays),
                  proficiency: Number(upd['熟练度'] ?? it.proficiency),
                  reps: Number(upd['复习次数'] ?? it.reps + 1),
                  errors: Number(upd['错误次数'] ?? it.errors),
                  ease: Number(upd['ease'] ?? it.ease),
                }
              : it
          ),
        };
      });

      // Advance to next question smoothly in single mode
      if (practiceStyle === 'single' && activeIdx + 1 < activeList.length) {
        setActiveIdx(activeIdx + 1);
        setShowAnswer(false);
        setShowPrevInk(false);
      }
    } catch (err) {
      showToast(err instanceof Error ? err.message : '评分写回失败');
    } finally {
      setRatingBusy(false);
    }
  };

  const handleBuildMockExam = () => {
    const pool = data?.items || [];
    if (pool.length === 0) {
      showToast('当前筛选条件下没有可用题目');
      return;
    }
    const shuffled = [...pool].sort(() => Math.random() - 0.5).slice(0, mockCount);
    setMockPaper(shuffled);
    setMockIdx(0);
    setMockSecondsLeft(mockMinutes * 60);
    setMockSubmitted(false);
    setMockStarted(true);
    setShowAnswer(false);
  };

  const formatTimer = (sec: number) => {
    const m = Math.floor(sec / 60);
    const s = sec % 60;
    return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
  };

  return (
    <div className="flex h-full w-full flex-1 flex-col overflow-hidden bg-[var(--bg-app)]">
      {/* Top Filter & Mode Strip */}
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[var(--border-subtle)] bg-[var(--bg-panel)] px-4 py-2 text-xs">
        <div className="flex flex-wrap items-center gap-1.5">
          {mode === 'practice' && (
            <div className="inline-flex rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-card)] p-0.5 text-[11px]">
              <button
                type="button"
                onClick={() => {
                  setPracticeStyle('single');
                  setMockStarted(false);
                }}
                className={`rounded-lg px-2.5 py-1 font-bold ${
                  practiceStyle === 'single' ? 'bg-indigo-600 text-white' : 'hover:bg-[var(--bg-panel)]'
                }`}
              >
                🎯 单题沉浸刷
              </button>
              <button
                type="button"
                onClick={() => {
                  setPracticeStyle('mock');
                  setMockStarted(false);
                }}
                className={`rounded-lg px-2.5 py-1 font-bold ${
                  practiceStyle === 'mock' ? 'bg-indigo-600 text-white' : 'hover:bg-[var(--bg-panel)]'
                }`}
              >
                📝 智能组卷模考
              </button>
            </div>
          )}

          {mode === 'review' && data?.counts && (
            <div className="flex flex-wrap items-center gap-1.5 text-[11px]">
              <span className="rounded-lg bg-rose-500/15 px-2 py-1 font-bold text-rose-700 dark:text-rose-300">
                今日到期 {data.counts.due}
              </span>
              <span className="rounded-lg bg-amber-500/15 px-2 py-1 font-bold text-amber-700 dark:text-amber-300">
                错题 {data.counts.wrong}
              </span>
              <span className="rounded-lg bg-blue-500/15 px-2 py-1 font-semibold text-blue-700 dark:text-blue-300">
                已开刷 {data.counts.started} / {data.counts.total}（不混入未刷题）
              </span>
            </div>
          )}

          <select
            value={book}
            onChange={(e) => {
              setBook(e.target.value);
              setActiveIdx(0);
            }}
            className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-card)] px-2.5 py-1 font-semibold"
          >
            <option value="all">全部书目</option>
            {(data?.books || []).map((b) => (
              <option key={b} value={b}>
                {b}
              </option>
            ))}
          </select>

          <select
            value={chapter}
            onChange={(e) => {
              setChapter(e.target.value);
              setActiveIdx(0);
            }}
            className="max-w-[165px] rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-card)] px-2.5 py-1 font-semibold"
          >
            <option value="all">全部章节</option>
            {(data?.chapters || []).map((c) => (
              <option key={c} value={c}>
                {c}
              </option>
            ))}
          </select>

          <select
            value={qtype}
            onChange={(e) => {
              setQtype(e.target.value);
              setActiveIdx(0);
            }}
            className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-card)] px-2.5 py-1 font-semibold"
          >
            <option value="all">全部题型</option>
            {(data?.qtypes || []).map((t) => (
              <option key={t} value={t}>
                {t}
              </option>
            ))}
          </select>

          <select
            value={status}
            onChange={(e) => {
              setStatus(e.target.value as typeof status);
              setActiveIdx(0);
            }}
            className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-card)] px-2.5 py-1 font-semibold"
          >
            <option value="all">{mode === 'review' ? '全部已开刷' : '全部状态'}</option>
            {mode === 'practice' && <option value="todo">未做新题</option>}
            <option value="due">今日到期</option>
            <option value="wrong">高频错题</option>
            {mode === 'practice' && <option value="done">已刷过</option>}
          </select>
        </div>

        <div className="flex items-center gap-1.5">
          <div className="flex items-center gap-1 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-card)] px-2 py-1">
            <Search className="h-3.5 w-3.5 text-[var(--text-secondary)]" />
            <input
              type="text"
              value={searchQ}
              onChange={(e) => setSearchQ(e.target.value)}
              placeholder="搜题号/考点…"
              className="w-28 bg-transparent text-xs outline-none"
            />
          </div>
          <button
            type="button"
            onClick={() => setShowList((v) => !v)}
            className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-card)] px-2.5 py-1 font-semibold"
          >
            {showList ? '收起题单' : '展开题单'}
          </button>
          <button
            type="button"
            onClick={() => void loadQuestions()}
            className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-card)] p-1.5"
            title="刷新题库"
          >
            <RefreshCw className={`h-3.5 w-3.5 ${loading ? 'animate-spin' : ''}`} />
          </button>
        </div>
      </div>

      {/* Main Content */}
      {practiceStyle === 'mock' && !mockStarted ? (
        <div className="ipad-scroll flex-1 p-6">
          <div className="mx-auto max-w-xl space-y-4 rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-panel)] p-6 shadow-xs">
            <div className="flex items-center gap-2 text-base font-extrabold">
              <Sparkles className="h-5 w-5 text-indigo-600" />
              <span>智能组卷模考生成器</span>
            </div>
            <p className="text-xs text-[var(--text-secondary)]">
              将从当前筛选池（共 <b>{data?.total ?? 0}</b> 题）随机抽题组卷，模考期间自动隐藏原书答案，全程使用 Apple Pencil 演算，交卷后逐题核对并批量打分写回 YAML。
            </p>
            <div className="grid grid-cols-2 gap-3 text-xs">
              <label className="space-y-1">
                <span className="font-bold">抽题数量</span>
                <select
                  value={mockCount}
                  onChange={(e) => setMockCount(Number(e.target.value))}
                  className="w-full rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-card)] px-3 py-2 font-semibold"
                >
                  {[5, 10, 15, 20, 30].map((n) => (
                    <option key={n} value={n}>
                      {n} 道题
                    </option>
                  ))}
                </select>
              </label>
              <label className="space-y-1">
                <span className="font-bold">限时时长</span>
                <select
                  value={mockMinutes}
                  onChange={(e) => setMockMinutes(Number(e.target.value))}
                  className="w-full rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-card)] px-3 py-2 font-semibold"
                >
                  {[20, 30, 45, 60, 90, 120].map((m) => (
                    <option key={m} value={m}>
                      {m} 分钟
                    </option>
                  ))}
                </select>
              </label>
            </div>
            <button
              type="button"
              onClick={handleBuildMockExam}
              className="w-full rounded-xl bg-indigo-600 py-2.5 text-sm font-bold text-white shadow hover:bg-indigo-700"
            >
              🚀 生成模拟试卷并开始计时
            </button>
          </div>
        </div>
      ) : (
        <div className="flex flex-1 overflow-hidden">
          {/* Left Queue List */}
          {showList && !(practiceStyle === 'mock' && mockStarted) && (
            <aside className="ipad-scroll w-64 shrink-0 space-y-1 border-r border-[var(--border-subtle)] bg-[var(--bg-panel)] p-2">
              {activeList.length === 0 ? (
                <div className="p-4 text-center text-xs text-[var(--text-secondary)]">
                  {loading ? '加载题库中…' : mode === 'review' ? '今日暂无到期或已开刷的题' : '没有符合条件的题目'}
                </div>
              ) : (
                activeList.map((item, idx) => {
                  const isActive = idx === activeIdx;
                  return (
                    <button
                      key={item.rel}
                      type="button"
                      onClick={() => {
                        setActiveIdx(idx);
                        setShowAnswer(false);
                        setShowPrevInk(false);
                      }}
                      className={`flex w-full flex-col gap-0.5 rounded-xl px-2.5 py-2 text-left text-xs transition-colors ${
                        isActive ? 'bg-indigo-600 text-white shadow-2xs' : 'hover:bg-[var(--bg-card)]'
                      }`}
                    >
                      <div className="flex items-center justify-between gap-1">
                        <span className="truncate font-bold">{item.id}</span>
                        <span
                          className={`shrink-0 rounded px-1.5 py-0.2 text-[10px] font-semibold ${
                            isActive
                              ? 'bg-white/20 text-white'
                              : item.reps === 0
                              ? 'bg-stone-500/12 text-[var(--text-secondary)]'
                              : item.proficiency >= 70
                              ? 'bg-emerald-500/15 text-emerald-700 dark:text-emerald-300'
                              : 'bg-amber-500/15 text-amber-700 dark:text-amber-300'
                          }`}
                        >
                          {item.reps === 0 ? '未做' : `${item.proficiency}%`}
                        </span>
                      </div>
                      <div className="truncate text-[10px] opacity-80">
                        {item.book} · {item.qtype} · {item.linkedConcept || item.chapter}
                      </div>
                    </button>
                  );
                })
              )}
            </aside>
          )}

          {/* Center Question + Scratchpad */}
          <main className="ipad-scroll flex-1 space-y-3 p-4">
            {practiceStyle === 'mock' && mockStarted && (
              <div className="flex flex-wrap items-center justify-between gap-2 rounded-2xl border border-indigo-500/35 bg-indigo-500/[0.06] px-4 py-2 text-xs">
                <div className="flex flex-wrap items-center gap-1.5">
                  <span className="inline-flex items-center gap-1 font-mono font-bold text-indigo-700 dark:text-indigo-300">
                    <Clock className="h-3.5 w-3.5" /> {formatTimer(mockSecondsLeft)}
                  </span>
                  {mockPaper.map((mq, i) => (
                    <button
                      key={mq.rel}
                      type="button"
                      onClick={() => {
                        setMockIdx(i);
                        setShowAnswer(mockSubmitted);
                      }}
                      className={`h-6 w-6 rounded-lg font-mono text-[11px] font-bold ${
                        i === mockIdx
                          ? 'bg-indigo-600 text-white'
                          : 'bg-[var(--bg-panel)] hover:bg-indigo-500/15'
                      }`}
                    >
                      {i + 1}
                    </button>
                  ))}
                </div>
                <div className="flex items-center gap-2">
                  {!mockSubmitted ? (
                    <button
                      type="button"
                      onClick={() => {
                        setMockSubmitted(true);
                        setShowAnswer(true);
                        showToast('✅ 已交卷，现在可逐题对照原书答案与批改评分');
                      }}
                      className="inline-flex items-center gap-1 rounded-xl bg-emerald-600 px-3 py-1.5 font-bold text-white"
                    >
                      <FileCheck2 className="h-3.5 w-3.5" /> 交卷批改
                    </button>
                  ) : (
                    <button
                      type="button"
                      onClick={() => {
                        setMockStarted(false);
                        setMockSubmitted(false);
                      }}
                      className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-panel)] px-3 py-1 font-semibold"
                    >
                      退出模考
                    </button>
                  )}
                </div>
              </div>
            )}

            {!currentQ ? (
              <div className="flex h-64 items-center justify-center rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-panel)] text-xs text-[var(--text-secondary)]">
                请选择筛选条件或刷新题库
              </div>
            ) : (
              <div className="mx-auto max-w-5xl space-y-3">
                {/* Question Header Card */}
                <div className="rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-panel)] p-4 shadow-2xs">
                  <div className="flex flex-wrap items-start justify-between gap-2">
                    <div>
                      <div className="flex flex-wrap items-center gap-1.5 text-[11px]">
                        <span className="rounded-md bg-indigo-600/12 px-2 py-0.5 font-bold text-indigo-700 dark:text-indigo-300">
                          {currentQ.book}
                        </span>
                        <span className="rounded-md bg-[var(--bg-card)] px-2 py-0.5 font-semibold">
                          {currentQ.chapter}
                        </span>
                        <span className="rounded-md bg-[var(--bg-card)] px-2 py-0.5 font-semibold">
                          {currentQ.qtype}
                        </span>
                        {currentQ.reps > 0 && (
                          <span className="rounded-md bg-emerald-500/12 px-2 py-0.5 font-semibold text-emerald-700 dark:text-emerald-300">
                            熟练 {currentQ.proficiency}% · 复习 {currentQ.reps} 次
                            {currentQ.nextReview ? ` · 到期 ${currentQ.nextReview}` : ''}
                          </span>
                        )}
                      </div>
                      <h2 className="mt-1.5 text-sm font-extrabold">{currentQ.title}</h2>
                      {currentQ.source && (
                        <div className="text-[11px] text-[var(--text-secondary)]">{currentQ.source}</div>
                      )}
                    </div>

                    <div className="flex flex-wrap items-center gap-1.5 text-xs">
                      {currentQ.linkedConcept && (
                        <button
                          type="button"
                          onClick={() => setShowConceptDrawer((v) => !v)}
                          className={`inline-flex items-center gap-1 rounded-xl px-2.5 py-1.5 font-bold ${
                            showConceptDrawer
                              ? 'bg-emerald-600 text-white'
                              : 'border border-emerald-500/35 bg-emerald-500/10 text-emerald-700 dark:text-emerald-300'
                          }`}
                        >
                          <BookOpen className="h-3.5 w-3.5" />
                          <span>对照考点：{currentQ.linkedConcept.replace(/^考点-/, '')}</span>
                        </button>
                      )}
                      {currentQ.videoUrl && (
                        <a
                          href={currentQ.videoUrl}
                          target="_blank"
                          rel="noreferrer"
                          className="inline-flex items-center gap-1 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-card)] px-2.5 py-1.5 font-semibold text-blue-600 dark:text-blue-400"
                        >
                          <Play className="h-3 w-3" />
                          <span>视频讲解</span>
                          <ExternalLink className="h-3 w-3" />
                        </a>
                      )}
                    </div>
                  </div>

                  {/* Original Scanned Question Images */}
                  <div className="mt-3 space-y-2">
                    {currentQ.questionImages.length > 0 ? (
                      currentQ.questionImages.map((img) => {
                        const src = vaultAssetUrl(img);
                        return (
                          <img
                            key={img}
                            src={src}
                            alt={currentQ.title}
                            onClick={() => setZoomImg(src)}
                            className="mx-auto max-h-[380px] w-auto max-w-full cursor-zoom-in rounded-xl border border-[var(--border-subtle)] bg-white p-1.5 object-contain shadow-2xs"
                          />
                        );
                      })
                    ) : (
                      <div className="rounded-xl bg-[var(--bg-card)] p-4 text-xs text-[var(--text-secondary)]">
                        未检测到题干截图，可点右上角或笔记树打开原文件 {currentQ.rel}
                      </div>
                    )}
                  </div>
                </div>

                {/* Apple Pencil Math / Control Scratchpad */}
                <div className="rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-panel)] p-3 shadow-2xs">
                  <div className="mb-2 flex flex-wrap items-center justify-between gap-2 text-xs">
                    <span className="inline-flex items-center gap-1.5 font-bold">
                      <PenTool className="h-3.5 w-3.5 text-indigo-600" />
                      <span>
                        Apple Pencil 演算草稿纸
                        {mode === 'review'
                          ? `（第 ${currentRound} 轮空白重做 · 自动隐藏历史笔迹）`
                          : ''}
                      </span>
                    </span>
                    {mode === 'review' && (
                      <button
                        type="button"
                        onClick={() => setShowPrevInk((v) => !v)}
                        className={`inline-flex items-center gap-1 rounded-lg px-2.5 py-1 text-[11px] font-semibold ${
                          showPrevInk
                            ? 'bg-amber-600 text-white'
                            : 'border border-[var(--border-subtle)] bg-[var(--bg-card)]'
                        }`}
                      >
                        {showPrevInk ? <Eye className="h-3 w-3" /> : <EyeOff className="h-3 w-3" />}
                        <span>{showPrevInk ? '正在对比上次笔迹（灰色）' : '对比上次笔迹'}</span>
                      </button>
                    )}
                  </div>

                  <InkAnchorOverlay
                    paperId={`qbank::${currentQ.subject}`}
                    sectionId={qSectionId}
                    anchorId="scratchpad"
                    round={currentRound}
                    currentLayer="exam"
                    inkConfig={inkConfig}
                    strokes={combinedStrokes}
                    onInkHistoryPush={pushInkHistory}
                    onPencilToggleTool={() =>
                      setInkConfig((c) => ({ ...c, tool: c.tool === 'eraser' ? 'pen' : 'eraser' }))
                    }
                    className="min-h-[300px] rounded-xl border border-dashed border-stone-400/40 bg-white bg-[radial-gradient(#cbd5e1_1px,transparent_1px)] [background-size:18px_18px] dark:bg-stone-900 dark:bg-[radial-gradient(#334155_1px,transparent_1px)]"
                  >
                    <div className="pointer-events-none p-3 text-[11px] text-stone-400 select-none">
                      在此区域直接用 Apple Pencil / 鼠标推导演算过程…
                    </div>
                  </InkAnchorOverlay>
                </div>

                {/* Answer Reveal + Prev/Next + FSRS Rating */}
                <div className="space-y-3 rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-panel)] p-4">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        disabled={practiceStyle === 'mock' && mockStarted ? mockIdx === 0 : activeIdx === 0}
                        onClick={() => {
                          if (practiceStyle === 'mock' && mockStarted) {
                            setMockIdx((i) => Math.max(0, i - 1));
                            setShowAnswer(mockSubmitted);
                          } else {
                            setActiveIdx((i) => Math.max(0, i - 1));
                            setShowAnswer(false);
                            setShowPrevInk(false);
                          }
                        }}
                        className="inline-flex items-center gap-1 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-card)] px-3 py-1.5 text-xs font-semibold disabled:opacity-40"
                      >
                        <ChevronLeft className="h-3.5 w-3.5" /> 上一题
                      </button>
                      <button
                        type="button"
                        disabled={
                          practiceStyle === 'mock' && mockStarted
                            ? mockIdx + 1 >= mockPaper.length
                            : activeIdx + 1 >= activeList.length
                        }
                        onClick={() => {
                          if (practiceStyle === 'mock' && mockStarted) {
                            setMockIdx((i) => Math.min(mockPaper.length - 1, i + 1));
                            setShowAnswer(mockSubmitted);
                          } else {
                            setActiveIdx((i) => Math.min(activeList.length - 1, i + 1));
                            setShowAnswer(false);
                            setShowPrevInk(false);
                          }
                        }}
                        className="inline-flex items-center gap-1 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-card)] px-3 py-1.5 text-xs font-semibold disabled:opacity-40"
                      >
                        下一题 <ChevronRight className="h-3.5 w-3.5" />
                      </button>
                    </div>

                    {!(practiceStyle === 'mock' && mockStarted && !mockSubmitted) && (
                      <button
                        type="button"
                        onClick={() => setShowAnswer((v) => !v)}
                        className="inline-flex items-center gap-1.5 rounded-xl bg-emerald-600 px-4 py-2 text-xs font-bold text-white shadow-xs hover:bg-emerald-700"
                      >
                        <ListChecks className="h-4 w-4" />
                        <span>{showAnswer ? '收起原书答案' : '查看原书答案与解析'}</span>
                      </button>
                    )}
                  </div>

                  {showAnswer && (
                    <div className="space-y-3 border-t border-[var(--border-subtle)] pt-3">
                      {currentQ.answerImages.length > 0 ? (
                        <div className="space-y-2">
                          {currentQ.answerImages.map((img) => {
                            const src = vaultAssetUrl(img);
                            return (
                              <img
                                key={img}
                                src={src}
                                alt="原书解析"
                                onClick={() => setZoomImg(src)}
                                className="mx-auto max-h-[520px] w-auto max-w-full cursor-zoom-in rounded-xl border border-emerald-500/35 bg-white p-1.5 object-contain"
                              />
                            );
                          })}
                        </div>
                      ) : (
                        <div className="rounded-xl bg-[var(--bg-card)] p-3 text-xs text-[var(--text-secondary)]">
                          暂无解析截图
                        </div>
                      )}

                      {currentQ.answerText && (
                        <div className="whitespace-pre-wrap rounded-xl bg-[var(--bg-card)] p-3 text-xs leading-relaxed">
                          {currentQ.answerText}
                        </div>
                      )}

                      {/* 5-Grade FSRS-5 Rating */}
                      <div className="rounded-2xl border border-indigo-500/30 bg-indigo-500/[0.05] p-3">
                        <div className="mb-2 flex items-center justify-between text-xs font-bold">
                          <span className="inline-flex items-center gap-1">
                            <CheckCircle2 className="h-3.5 w-3.5 text-indigo-600" />
                            <span>FSRS-5 记忆评分（实时写回原题 YAML 并计算下次复习日期）</span>
                          </span>
                          <span className="text-[11px] font-normal text-[var(--text-secondary)]">
                            当前：{currentQ.lastRating}
                          </span>
                        </div>
                        <div className="grid grid-cols-5 gap-2">
                          {FSRS_RATINGS.map((r) => (
                            <button
                              key={r}
                              type="button"
                              disabled={ratingBusy}
                              onClick={() => void handleRate(r)}
                              className={`flex flex-col items-center rounded-xl py-2 text-xs font-bold shadow-2xs active:scale-95 disabled:opacity-50 ${RATING_STYLE[r].cls}`}
                            >
                              <span>{r}</span>
                              <span className="text-[10px] font-normal opacity-85">
                                {RATING_STYLE[r].hint}
                              </span>
                            </button>
                          ))}
                        </div>
                      </div>
                    </div>
                  )}
                </div>
              </div>
            )}
          </main>

          {/* Right Slide-Over Concept Notes Drawer */}
          {showConceptDrawer && currentQ && (
            <aside className="flex w-[440px] max-w-[48vw] shrink-0 flex-col border-l border-[var(--border-subtle)] bg-[var(--bg-panel)]">
              <VaultNotesWorkspace
                subject={currentQ.subject}
                initialNotePath={currentQ.linkedConceptPath || undefined}
                initialLink={currentQ.linkedConcept || undefined}
                compact
                onCloseDrawer={() => setShowConceptDrawer(false)}
              />
            </aside>
          )}
        </div>
      )}

      <FloatingInkDock
        inkConfig={inkConfig}
        canUndo={inkUndoStack.length > 0}
        onChangeInk={setInkConfig}
        onUndo={() => void handleUndoInk()}
      />

      {zoomImg && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/82 p-4"
          onClick={() => setZoomImg(null)}
        >
          <div className="relative max-w-5xl" onClick={(e) => e.stopPropagation()}>
            <button
              type="button"
              onClick={() => setZoomImg(null)}
              className="absolute -top-3 -right-3 flex h-8 w-8 items-center justify-center rounded-full bg-white text-black shadow"
            >
              <X className="h-4 w-4" />
            </button>
            <img src={zoomImg} alt="高清放大" className="max-h-[88vh] rounded-xl bg-white p-1" />
          </div>
        </div>
      )}

      {toast && (
        <div className="fixed bottom-16 left-1/2 z-50 -translate-x-1/2 rounded-full bg-stone-900/92 px-4 py-2 text-xs font-semibold text-white shadow-lg">
          {toast}
        </div>
      )}
    </div>
  );
};
