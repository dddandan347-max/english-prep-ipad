import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useLiveQuery } from 'dexie-react-hooks';
import {
  BookOpen,
  Bot,
  Calculator,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Clock,
  Contrast,
  Download,
  ExternalLink,
  FileCheck2,
  ListChecks,
  MessageSquare,
  PanelLeftOpen,
  Play,
  RefreshCw,
  Repeat,
  Save,
  Search,
  Send,
  SlidersHorizontal,
  Sparkles,
  Square,
  Target,
  X,
} from 'lucide-react';
import { db } from '@/db/database';
import type { InkStroke } from '@/types/ink';
import { FSRS_RATINGS, type FsrsRating } from '@/services/fsrsScheduler';
import {
  fetchVaultQuestions,
  rateVaultQuestion,
  saveQuestionAiVariants,
  streamQuestionAiChat,
  streamQuestionAiDiagnose,
  streamQuestionAiExplain,
  streamQuestionAiVariants,
  vaultAssetUrl,
  type VaultQuestionItem,
  type VaultQuestionsResponse,
} from '@/services/vaultService';
import { type ActiveInkConfig, type InkHistoryAction } from './InkAnchorOverlay';
import { FloatingInkDock } from './FloatingInkDock';
import { VaultNotesWorkspace } from './VaultNotesWorkspace';
import { VaultMarkdownRenderer } from './VaultMarkdownRenderer';
import { ZoomableScratchpad } from './ZoomableScratchpad';
import { FormulaCheatDrawer } from './FormulaCheatDrawer';
import {
  loadDailyQuota,
  loadPencilOnlyPreference,
  loadTodayQuotaProgress,
  recordDailyPracticeTick,
  saveDailyQuota,
} from '@/services/scratchpadHelpers';
import {
  computeVirtualWindow,
  formatHotkeyLabel,
  loadCustomHotkeys,
  loadPencilDoubleTapAction,
  matchesHotkey,
} from '@/services/userPreferences';
import { downloadChapterOfflinePack } from '@/services/vaultOfflinePack';
import {
  computeExamPaceStatus,
  formatDurationBrief,
  getRecommendedQuestionSeconds,
  recordQuestionElapsed,
} from '@/services/questionTimerStore';

interface QuestionBankWorkspaceProps {
  subject: 'math' | 'control' | 'all';
  mode: 'practice' | 'review';
  initialFilter?: {
    book?: string;
    chapter?: string;
    status?: 'all' | 'todo' | 'done' | 'due' | 'wrong' | 'ai';
    q?: string;
    key: number;
  } | null;
}

const RATING_STYLE: Record<FsrsRating, { hint: string; cls: string }> = {
  忘了: { hint: '重来', cls: 'bg-rose-600 hover:bg-rose-700 text-white' },
  困难: { hint: '偏难', cls: 'bg-amber-600 hover:bg-amber-700 text-white' },
  良好: { hint: '正常', cls: 'bg-blue-600 hover:bg-blue-700 text-white' },
  简单: { hint: '轻松', cls: 'bg-emerald-600 hover:bg-emerald-700 text-white' },
  完全理解: { hint: '毕业', cls: 'bg-violet-600 hover:bg-violet-700 text-white' },
};

const ERROR_REASON_CHIPS = [
  '计算粗心',
  '公式记混',
  '边界漏判',
  '思路卡死',
  '审题偏差',
  '概念模糊',
] as const;

export const QuestionBankWorkspace: React.FC<QuestionBankWorkspaceProps> = ({
  subject,
  mode,
  initialFilter,
}) => {
  const [practiceStyle, setPracticeStyle] = useState<'single' | 'mock'>('single');
  const [showList, setShowList] = useState<boolean>(false);
  const [showFilters, setShowFilters] = useState<boolean>(false);

  // #46 Virtual queue scroll state, #47 background image preload, #44 offline chapter cache, #43/#49 signals
  const listScrollRef = useRef<HTMLElement | null>(null);
  const [listScrollTop, setListScrollTop] = useState(0);
  const [listViewportH, setListViewportH] = useState(600);
  const preloadedImgRef = useRef<Set<string>>(new Set());
  const [offlinePackBusy, setOfflinePackBusy] = useState(false);
  const [offlinePackProgress, setOfflinePackProgress] = useState<{ done: number; total: number } | null>(null);
  const [externalAddPageSignal, setExternalAddPageSignal] = useState(0);
  const [externalToggleFsSignal, setExternalToggleFsSignal] = useState(0);
  const [externalClearDraftSignal, setExternalClearDraftSignal] = useState(0);

  // Filters
  const [book, setBook] = useState('all');
  const [chapter, setChapter] = useState('all');
  const [qtype, setQtype] = useState('all');
  const [status, setStatus] = useState<'all' | 'todo' | 'done' | 'due' | 'wrong' | 'ai'>(
    mode === 'review' ? 'due' : 'all'
  );
  const [searchQ, setSearchQ] = useState('');

  const [data, setData] = useState<VaultQuestionsResponse | null>(null);
  const [loading, setLoading] = useState(false);
  const [loadingMore, setLoadingMore] = useState(false);
  const [activeIdx, setActiveIdx] = useState(0);

  // Answer / review state
  const [showAnswer, setShowAnswer] = useState(false);
  const [showPrevInk, setShowPrevInk] = useState(false);
  const [showConceptDrawer, setShowConceptDrawer] = useState(false);
  const [drawerOverrideLink, setDrawerOverrideLink] = useState<string | null>(null);
  const [ratingBusy, setRatingBusy] = useState(false);
  const [selectedErrorTags, setSelectedErrorTags] = useState<string[]>([]);
  const [toast, setToast] = useState<string | null>(null);
  const [zoomImg, setZoomImg] = useState<string | null>(null);

  // #5 Quota, #7 Concept Drill, #8 Image Enhance/Invert, #9/#10 Formula Cheatsheet
  const [quotaCfg, setQuotaCfg] = useState(() => loadDailyQuota(subject));
  const [quotaProg, setQuotaProg] = useState(() => loadTodayQuotaProgress(subject));
  const [editingQuota, setEditingQuota] = useState(false);
  const [drillConcept, setDrillConcept] = useState<string | null>(null);
  const [bleachImages, setBleachImages] = useState(() => {
    try {
      return localStorage.getItem('engprep_img_bleach') === '1';
    } catch {
      return false;
    }
  });
  const [invertImages, setInvertImages] = useState(() => {
    try {
      return localStorage.getItem('engprep_img_invert') === '1';
    } catch {
      return false;
    }
  });
  const [showFormulaDrawer, setShowFormulaDrawer] = useState(false);

  // AI Explanation, Scratchpad Diagnose, Variants & Follow-up Chat state
  const aiPanelRef = useRef<HTMLDivElement | null>(null);
  const aiAbortRef = useRef<AbortController | null>(null);
  const [userStuckDraft, setUserStuckDraft] = useState('');
  const [aiExplainStreaming, setAiExplainStreaming] = useState('');
  const [aiExplainBusy, setAiExplainBusy] = useState(false);
  const [aiDiagnoseMd, setAiDiagnoseMd] = useState('');
  const [aiDiagnoseBusy, setAiDiagnoseBusy] = useState(false);
  const [aiVariantsStreaming, setAiVariantsStreaming] = useState('');
  const [aiVariantsBusy, setAiVariantsBusy] = useState(false);
  const [aiVariantsUnsaved, setAiVariantsUnsaved] = useState(false);
  const [chatOpen, setChatOpen] = useState(false);
  const [chatMessages, setChatMessages] = useState<Array<{ role: 'user' | 'assistant'; content: string }>>([]);
  const [chatInput, setChatInput] = useState('');
  const [chatStreaming, setChatStreaming] = useState('');
  const [chatBusy, setChatBusy] = useState(false);

  // Mock Exam Builder state
  const [mockStarted, setMockStarted] = useState(false);
  const [mockSubmitted, setMockSubmitted] = useState(false);
  const [mockCount, setMockCount] = useState(10);
  const [mockMinutes, setMockMinutes] = useState(45);
  const [mockTotalMinutes, setMockTotalMinutes] = useState(45);
  const [mockSecondsLeft, setMockSecondsLeft] = useState(45 * 60);
  const [mockPaper, setMockPaper] = useState<VaultQuestionItem[]>([]);
  const [mockIdx, setMockIdx] = useState(0);
  const [mockQuestionTimes, setMockQuestionTimes] = useState<Record<string, number>>({});

  // #2 Per-question live timer state
  const [questionElapsedSec, setQuestionElapsedSec] = useState(0);
  const questionElapsedRef = useRef(0);
  questionElapsedRef.current = questionElapsedSec;

  // Apple Pencil ink state (defaults to Pencil-Only so palms/fingers pan & zoom without stray strokes)
  const [inkConfig, setInkConfig] = useState<ActiveInkConfig>(() => ({
    enabled: true,
    tool: 'pen',
    color: '#2563eb',
    size: 2.8,
    thinning: 0.45,
    allowTouchOrMouseDraw: !loadPencilOnlyPreference(),
    scribbleToErase: true,
    showExamLayer: true,
    showReviewLayer: true,
  }));
  const [inkUndoStack, setInkUndoStack] = useState<InkHistoryAction[]>([]);
  const [inkRedoStack, setInkRedoStack] = useState<InkHistoryAction[]>([]);

  const showToast = (msg: string) => {
    setToast(msg);
    window.setTimeout(() => setToast((cur) => (cur === msg ? null : cur)), 3200);
  };

  const appliedFilterKeyRef = useRef<number | null>(null);
  useEffect(() => {
    setPracticeStyle('single');
    setMockStarted(false);
    setMockSubmitted(false);
    setShowAnswer(false);
    setShowPrevInk(false);
    setActiveIdx(0);
    if (initialFilter && appliedFilterKeyRef.current === initialFilter.key) {
      return;
    }
    if (initialFilter) {
      appliedFilterKeyRef.current = initialFilter.key;
      setBook(initialFilter.book || 'all');
      setChapter(initialFilter.chapter || 'all');
      setStatus(initialFilter.status || 'all');
      if (initialFilter.q !== undefined) setSearchQ(initialFilter.q);
      return;
    }
    setStatus('all');
  }, [subject, mode, initialFilter]);

  const loadQuestions = useCallback(async () => {
    setLoading(true);
    try {
      const res = await fetchVaultQuestions({
        subject,
        book: drillConcept ? 'all' : book,
        chapter: drillConcept ? 'all' : chapter,
        qtype: drillConcept ? 'all' : qtype,
        status: drillConcept ? 'all' : status,
        mode: drillConcept ? 'practice' : mode,
        q: drillConcept ? '' : searchQ,
        concept: drillConcept || undefined,
        limit: drillConcept ? 3 : 200,
      });
      setData(res);
      setActiveIdx((prev) => (res.items.length > 0 ? Math.min(prev, res.items.length - 1) : 0));
    } catch (err) {
      showToast(err instanceof Error ? err.message : '题库加载失败');
    } finally {
      setLoading(false);
    }
  }, [subject, book, chapter, qtype, status, mode, searchQ, drillConcept]);

  useEffect(() => {
    setQuotaCfg(loadDailyQuota(subject));
    setQuotaProg(loadTodayQuotaProgress(subject));
    setDrillConcept(null);
  }, [subject]);

  useEffect(() => {
    const t = window.setTimeout(() => void loadQuestions(), 120);
    return () => window.clearTimeout(t);
  }, [loadQuestions]);

  const handleLoadMore = useCallback(async () => {
    if (!data || loadingMore || data.items.length >= data.total) return;
    setLoadingMore(true);
    try {
      const next = await fetchVaultQuestions({
        subject,
        book,
        chapter,
        qtype,
        status,
        mode,
        q: searchQ,
        limit: 200,
        offset: data.items.length,
      });
      setData((prev) => {
        if (!prev) return next;
        const seen = new Set(prev.items.map((it) => it.rel));
        const appended = next.items.filter((it) => !seen.has(it.rel));
        return {
          ...prev,
          total: next.total,
          counts: next.counts,
          items: [...prev.items, ...appended],
        };
      });
    } catch (err) {
      showToast(err instanceof Error ? err.message : '加载更多题目失败');
    } finally {
      setLoadingMore(false);
    }
  }, [data, loadingMore, subject, book, chapter, qtype, status, mode, searchQ]);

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

  // #42 Viewport resize handling (keeps slide-over drawer clean)
  useEffect(() => {
    const onResize = () => {
      if (window.innerWidth < 960) setShowList(false);
    };
    window.addEventListener('resize', onResize);
    return () => window.removeEventListener('resize', onResize);
  }, []);

  // #46 Measure virtualized queue viewport height
  useEffect(() => {
    const el = listScrollRef.current;
    if (!el || !showList) return;
    setListViewportH(el.clientHeight || 600);
    if (typeof ResizeObserver === 'undefined') return;
    const ro = new ResizeObserver(() => {
      if (listScrollRef.current) setListViewportH(listScrollRef.current.clientHeight || 600);
    });
    ro.observe(el);
    return () => ro.disconnect();
  }, [showList]);

  const ITEM_ROW_HEIGHT = 60;
  const virtualWindow = useMemo(
    () => computeVirtualWindow(activeList.length, listScrollTop, listViewportH, ITEM_ROW_HEIGHT, 8),
    [activeList.length, listScrollTop, listViewportH]
  );

  // Gently scroll active row into view when navigating via next/prev buttons or shortcuts
  useEffect(() => {
    const el = listScrollRef.current;
    if (!el || !showList || practiceStyle === 'mock') return;
    const rowTop = activeIdx * ITEM_ROW_HEIGHT;
    const rowBottom = rowTop + ITEM_ROW_HEIGHT;
    if (rowTop < el.scrollTop) {
      el.scrollTop = Math.max(0, rowTop - 8);
    } else if (rowBottom > el.scrollTop + el.clientHeight) {
      el.scrollTop = rowBottom - el.clientHeight + 8;
    }
  }, [activeIdx, showList, practiceStyle]);

  // #47 Background preloader for next 2 questions' question & answer images
  useEffect(() => {
    const list = practiceStyle === 'mock' && mockStarted ? mockPaper : activeList;
    const curI = practiceStyle === 'mock' && mockStarted ? mockIdx : activeIdx;
    if (list.length === 0) return;
    const upcoming = [list[curI + 1], list[curI + 2]].filter(Boolean) as VaultQuestionItem[];
    for (const q of upcoming) {
      for (const relImg of [...(q.questionImages || []), ...(q.answerImages || [])]) {
        const src = vaultAssetUrl(relImg);
        if (preloadedImgRef.current.has(src)) continue;
        if (preloadedImgRef.current.size > 200) {
          preloadedImgRef.current.clear();
        }
        preloadedImgRef.current.add(src);
        const preloadImg = new Image();
        preloadImg.decoding = 'async';
        preloadImg.src = src;
      }
    }
  }, [activeIdx, activeList, mockIdx, mockPaper, mockStarted, practiceStyle]);

  const handleDownloadOfflinePack = async () => {
    if (offlinePackBusy || activeList.length === 0) return;
    const targetItems = activeList.slice(0, 120);
    setOfflinePackBusy(true);
    setOfflinePackProgress({ done: 0, total: targetItems.length });
    try {
      const qs = new URLSearchParams({
        subject,
        book,
        chapter,
        qtype,
        status,
        mode,
        limit: '200',
        offset: '0',
      });
      if (searchQ.trim()) qs.set('q', searchQ.trim());
      const res = await downloadChapterOfflinePack({
        subject,
        chapter,
        queryUrl: `./api/vault/questions?${qs.toString()}`,
        items: targetItems,
        onProgress: (done, total) => setOfflinePackProgress({ done, total }),
      });
      showToast(
        `📥 离线题包已就绪：已缓存 ${res.cachedUrls} 项（${chapter === 'all' ? '当前筛选前 ' + targetItems.length + ' 题' : chapter}）`
      );
    } catch (err) {
      showToast(err instanceof Error ? err.message : '离线缓存失败');
    } finally {
      setOfflinePackBusy(false);
      setOfflinePackProgress(null);
    }
  };

  // Reset AI streaming state cleanly when switching questions
  const activeRelForTimer = currentQ?.rel || '';
  const activeSubjectForTimer = currentQ?.subject || 'math';
  const activeBookForTimer = currentQ?.book || '';
  const activeChapterForTimer = currentQ?.chapter || '';
  const activeQtypeForTimer = currentQ?.qtype || '';

  useEffect(() => {
    setQuestionElapsedSec(0);
    if (!activeRelForTimer) return;
    const isMockRunning = practiceStyle === 'mock' && mockStarted && !mockSubmitted;
    const id = window.setInterval(() => {
      if (typeof document !== 'undefined' && document.visibilityState === 'hidden') return;
      setQuestionElapsedSec((s) => s + 1);
      if (isMockRunning) {
        setMockQuestionTimes((prev) => ({
          ...prev,
          [activeRelForTimer]: (prev[activeRelForTimer] || 0) + 1,
        }));
      }
    }, 1000);
    return () => {
      window.clearInterval(id);
      if (questionElapsedRef.current >= 3) {
        recordQuestionElapsed(
          {
            rel: activeRelForTimer,
            subject: activeSubjectForTimer,
            book: activeBookForTimer,
            chapter: activeChapterForTimer,
            qtype: activeQtypeForTimer,
          },
          questionElapsedRef.current
        );
      }
    };
  }, [
    activeRelForTimer,
    activeSubjectForTimer,
    activeBookForTimer,
    activeChapterForTimer,
    activeQtypeForTimer,
    practiceStyle,
    mockStarted,
    mockSubmitted,
  ]);
  useEffect(() => {
    aiAbortRef.current?.abort();
    aiAbortRef.current = null;
    setAiExplainBusy(false);
    setAiDiagnoseBusy(false);
    setAiVariantsBusy(false);
    setChatBusy(false);
    setAiExplainStreaming('');
    setAiDiagnoseMd('');
    setAiVariantsStreaming('');
    setAiVariantsUnsaved(false);
    setChatMessages([]);
    setChatStreaming('');
    setChatInput('');
    setDrawerOverrideLink(null);
    setUserStuckDraft(currentQ?.userStuck || '');
    setSelectedErrorTags(currentQ?.errorTags || []);
    setInkUndoStack([]);
    setInkRedoStack([]);
  }, [currentQ?.rel]);

  const stopAiStream = () => {
    aiAbortRef.current?.abort();
    aiAbortRef.current = null;
    setAiExplainBusy(false);
    setAiDiagnoseBusy(false);
    setAiVariantsBusy(false);
    setChatBusy(false);
  };

  const handleDiagnoseScratchpad = async (pngDataUrl: string) => {
    if (!currentQ) return;
    stopAiStream();
    const ac = new AbortController();
    aiAbortRef.current = ac;
    setAiDiagnoseBusy(true);
    setAiDiagnoseMd('');
    aiPanelRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' });
    try {
      await streamQuestionAiDiagnose(
        currentQ.rel,
        pngDataUrl,
        userStuckDraft,
        (txt) => setAiDiagnoseMd(txt),
        ac.signal
      );
      showToast('✅ AI 已完成你的草稿纸逐行批改');
    } catch (err) {
      if (!ac.signal.aborted) {
        showToast(err instanceof Error ? err.message : 'AI 批改草稿失败');
      }
    } finally {
      setAiDiagnoseBusy(false);
    }
  };

  const handleRunAiExplain = async () => {
    if (!currentQ) return;
    stopAiStream();
    const ac = new AbortController();
    aiAbortRef.current = ac;
    setAiExplainBusy(true);
    setAiExplainStreaming('');
    try {
      const finalMd = await streamQuestionAiExplain(
        currentQ.rel,
        userStuckDraft,
        (txt) => setAiExplainStreaming(txt),
        ac.signal
      );
      if (finalMd.trim()) {
        setData((prev) =>
          prev
            ? {
                ...prev,
                items: prev.items.map((it) =>
                  it.rel === currentQ.rel
                    ? {
                        ...it,
                        aiExplain: finalMd,
                        userStuck: userStuckDraft.trim() || it.userStuck,
                        hasAiExplain: true,
                      }
                    : it
                ),
              }
            : prev
        );
        setAiExplainStreaming('');
        showToast('✅ AI 深挖讲解已完成并写入本题卡（已保留你的手写批注）');
      }
    } catch (err) {
      if (!ac.signal.aborted) {
        showToast(err instanceof Error ? err.message : 'AI 深挖失败');
      }
    } finally {
      setAiExplainBusy(false);
    }
  };

  const handleRunAiVariants = async () => {
    if (!currentQ) return;
    stopAiStream();
    const ac = new AbortController();
    aiAbortRef.current = ac;
    setAiVariantsBusy(true);
    setAiVariantsStreaming('');
    setAiVariantsUnsaved(false);
    try {
      const finalMd = await streamQuestionAiVariants(
        currentQ.rel,
        (txt) => setAiVariantsStreaming(txt),
        ac.signal
      );
      if (finalMd.trim()) {
        setAiVariantsUnsaved(true);
        showToast('✅ 已生成 3 档同考点变式，满意可点「存入本题卡」');
      }
    } catch (err) {
      if (!ac.signal.aborted) {
        showToast(err instanceof Error ? err.message : '生成变式失败');
      }
    } finally {
      setAiVariantsBusy(false);
    }
  };

  const handleSaveVariantsToCard = async () => {
    if (!currentQ || !aiVariantsStreaming.trim()) return;
    try {
      await saveQuestionAiVariants(currentQ.rel, aiVariantsStreaming.trim());
      const savedMd = aiVariantsStreaming.trim();
      setData((prev) =>
        prev
          ? {
              ...prev,
              items: prev.items.map((it) =>
                it.rel === currentQ.rel ? { ...it, aiVariants: savedMd } : it
              ),
            }
          : prev
      );
      setAiVariantsStreaming('');
      setAiVariantsUnsaved(false);
      showToast('✅ 变式题已写入本题卡末尾');
    } catch (err) {
      showToast(err instanceof Error ? err.message : '存入题卡失败');
    }
  };

  const handleSendQuestionChat = async () => {
    const q = chatInput.trim();
    if (!q || !currentQ || chatBusy) return;
    stopAiStream();
    const ac = new AbortController();
    aiAbortRef.current = ac;
    const historySnap = [...chatMessages];
    setChatMessages((prev) => [...prev, { role: 'user', content: q }]);
    setChatInput('');
    setChatBusy(true);
    setChatStreaming('');
    try {
      const reply = await streamQuestionAiChat(
        currentQ.rel,
        q,
        historySnap,
        (txt) => setChatStreaming(txt),
        ac.signal
      );
      if (reply.trim()) {
        setChatMessages((prev) => [...prev, { role: 'assistant', content: reply }]);
      }
      setChatStreaming('');
    } catch (err) {
      if (!ac.signal.aborted) {
        showToast(err instanceof Error ? err.message : '追问失败');
      }
    } finally {
      setChatBusy(false);
    }
  };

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
      if (!qSectionId || mode !== 'review') return [] as InkStroke[];
      return db.inkStrokes.where('[sectionId+round]').equals([qSectionId, prevRound]).toArray();
    },
    [qSectionId, mode, prevRound],
    [] as InkStroke[]
  );

  const pushInkHistory = useCallback((action: InkHistoryAction) => {
    setInkUndoStack((prev) => [...prev.slice(-29), action]);
    setInkRedoStack([]);
  }, []);

  const handleUndoInk = useCallback(async () => {
    const last = inkUndoStack[inkUndoStack.length - 1];
    if (!last) return;
    setInkUndoStack((prev) => prev.slice(0, -1));
    setInkRedoStack((prev) => [...prev.slice(-29), last]);
    if (last.kind === 'add') {
      await db.inkStrokes.bulkDelete(last.strokes.map((s) => s.id));
    } else if (last.kind === 'delete') {
      await db.inkStrokes.bulkPut(last.strokes);
    } else if (last.kind === 'update') {
      await db.inkStrokes.bulkPut(last.before);
    }
  }, [inkUndoStack]);

  const handleRedoInk = useCallback(async () => {
    const next = inkRedoStack[inkRedoStack.length - 1];
    if (!next) return;
    setInkRedoStack((prev) => prev.slice(0, -1));
    setInkUndoStack((prev) => [...prev.slice(-29), next]);
    if (next.kind === 'add') {
      await db.inkStrokes.bulkPut(next.strokes);
    } else if (next.kind === 'delete') {
      await db.inkStrokes.bulkDelete(next.strokes.map((s) => s.id));
    } else if (next.kind === 'update') {
      await db.inkStrokes.bulkPut(next.after);
    }
  }, [inkRedoStack]);

  const handleClearPageStrokes = useCallback(
    async (_anchorId: string, pageStrokes: InkStroke[]) => {
      if (!pageStrokes || pageStrokes.length === 0) return;
      const toDelete = [...pageStrokes];
      await db.inkStrokes.bulkDelete(toDelete.map((s) => s.id));
      pushInkHistory({ kind: 'delete', strokes: toDelete });
      showToast('🧹 已清空当前页草稿（点浮动工具栏可撤销）');
    },
    [pushInkHistory]
  );

  const handleRate = async (rating: FsrsRating) => {
    if (!currentQ) return;
    setRatingBusy(true);
    try {
      const wasNew = currentQ.reps === 0;
      const res = await rateVaultQuestion(currentQ.rel, rating, selectedErrorTags);
      const upd = res.updatedFields || {};
      const nextDue = upd['下次复习'] ? String(upd['下次复习']) : '已毕业退出排期';
      const iv = upd['间隔天'] ?? 0;
      setQuotaProg(recordDailyPracticeTick(subject, wasNew ? 'new' : 'review'));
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
                  errorTags: [...selectedErrorTags],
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
    setMockQuestionTimes({});
    setMockTotalMinutes(mockMinutes);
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

  // Keyboard shortcuts (#49 customizable bindings + 1-5 quick FSRS rating)
  const handlePencilDoubleTap = useCallback(() => {
    const action = loadPencilDoubleTapAction();
    if (action === 'undo') {
      void handleUndoInk();
      showToast('↩️ Apple Pencil 双击：已撤销上一笔');
    } else if (action === 'toggle_red_pen') {
      setInkConfig((c) => ({
        ...c,
        tool: 'pen',
        color: c.color === '#dc2626' ? '#1d4ed8' : '#dc2626',
      }));
      showToast('🖊️ Apple Pencil 双击：已切换红笔/蓝笔');
    } else if (action === 'add_page') {
      setExternalAddPageSignal((n) => n + 1);
      showToast('📄 Apple Pencil 双击：已新增一页草稿纸');
    } else {
      setInkConfig((c) => ({ ...c, tool: c.tool === 'eraser' ? 'pen' : 'eraser' }));
    }
  }, [handleUndoInk]);

  const keyActionRef = useRef<(e: KeyboardEvent) => void>(() => {});
  keyActionRef.current = (e: KeyboardEvent) => {
    if (zoomImg) return;
    const target = e.target as HTMLElement | null;
    if (
      target &&
      (target.tagName === 'INPUT' ||
        target.tagName === 'TEXTAREA' ||
        target.tagName === 'SELECT' ||
        target.isContentEditable)
    ) {
      return;
    }
    if ((e.ctrlKey || e.metaKey) && !e.altKey) {
      const k = e.key.toLowerCase();
      if (k === 'z' && e.shiftKey) {
        e.preventDefault();
        void handleRedoInk();
        return;
      }
      if (k === 'y') {
        e.preventDefault();
        void handleRedoInk();
        return;
      }
      if (k === 'z') {
        e.preventDefault();
        void handleUndoInk();
        return;
      }
      return;
    }
    if (e.metaKey || e.ctrlKey || e.altKey) return;
    if (!currentQ) return;
    const hotkeys = loadCustomHotkeys();
    const isMock = practiceStyle === 'mock' && mockStarted;

    if (matchesHotkey(e, hotkeys.prevQuestion)) {
      e.preventDefault();
      if (isMock) {
        setMockIdx((i) => Math.max(0, i - 1));
        setShowAnswer(mockSubmitted);
      } else {
        setActiveIdx((i) => Math.max(0, i - 1));
        setShowAnswer(false);
        setShowPrevInk(false);
      }
      return;
    }
    if (matchesHotkey(e, hotkeys.nextQuestion)) {
      e.preventDefault();
      if (isMock) {
        setMockIdx((i) => Math.min(mockPaper.length - 1, i + 1));
        setShowAnswer(mockSubmitted);
      } else {
        setActiveIdx((i) => Math.min(activeList.length - 1, i + 1));
        setShowAnswer(false);
        setShowPrevInk(false);
      }
      return;
    }
    if (matchesHotkey(e, hotkeys.toggleAnswer)) {
      if (isMock && !mockSubmitted) return;
      e.preventDefault();
      setShowAnswer((v) => !v);
      return;
    }
    if (matchesHotkey(e, hotkeys.aiExplain)) {
      e.preventDefault();
      if (!aiExplainBusy) void handleRunAiExplain();
      return;
    }
    if (matchesHotkey(e, hotkeys.clearDraft)) {
      e.preventDefault();
      setExternalClearDraftSignal((n) => n + 1);
      return;
    }
    if (matchesHotkey(e, hotkeys.fullscreenPad)) {
      e.preventDefault();
      setExternalToggleFsSignal((n) => n + 1);
      return;
    }
    if (matchesHotkey(e, hotkeys.addPage)) {
      e.preventDefault();
      setExternalAddPageSignal((n) => n + 1);
      showToast('📄 快捷键：已新增一页草稿纸');
      return;
    }
    if (matchesHotkey(e, hotkeys.toggleRedPen)) {
      e.preventDefault();
      setInkConfig((c) => ({
        ...c,
        tool: 'pen',
        color: c.color === '#dc2626' ? '#1d4ed8' : '#dc2626',
      }));
      return;
    }
    if (/^[1-5]$/.test(e.key) && showAnswer && !ratingBusy && (!isMock || mockSubmitted)) {
      const chosen = FSRS_RATINGS[Number(e.key) - 1];
      if (chosen) {
        e.preventDefault();
        void handleRate(chosen);
      }
    }
  };

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => keyActionRef.current(e);
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, []);

  return (
    <div className="flex h-full w-full flex-1 flex-col overflow-hidden bg-[var(--bg-app)]">
      {/* Top Slim Filter & Queue Trigger Strip */}
      <div className="border-b border-[var(--border-subtle)] bg-[var(--bg-panel)] px-3 py-1.5 text-xs">
        <div className="flex flex-wrap items-center justify-between gap-1.5">
          <div className="flex flex-wrap items-center gap-1.5">
            {!(practiceStyle === 'mock' && mockStarted) && (
              <button
                type="button"
                data-testid="qbank-list-toggle"
                onClick={() => setShowList((v) => !v)}
                className={`ui-press inline-flex items-center gap-1.5 rounded-lg border px-2.5 py-1 font-bold ${
                  showList
                    ? 'border-indigo-500 bg-indigo-600 text-white'
                    : 'border-[var(--border-subtle)] bg-[var(--bg-card)] hover:border-indigo-500/60'
                }`}
              >
                <PanelLeftOpen className="h-3.5 w-3.5" />
                <span className="num-tabular">
                  题单 {activeList.length > 0 ? `${activeIdx + 1}/${activeList.length}` : '0'}
                </span>
              </button>
            )}

            <button
              type="button"
              data-testid="qbank-filters-toggle"
              onClick={() => setShowFilters((v) => !v)}
              className={`ui-press inline-flex items-center gap-1 rounded-lg border px-2.5 py-1 font-bold ${
                showFilters
                  ? 'border-indigo-500 bg-indigo-600 text-white'
                  : 'border-[var(--border-subtle)] bg-[var(--bg-card)] hover:border-indigo-500/60'
              }`}
            >
              <SlidersHorizontal className="h-3.5 w-3.5" />
              <span>筛选 ▾</span>
            </button>

            {mode === 'practice' && (
              <div className="inline-flex rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-card)] p-0.5 text-[11px]">
                <button
                  type="button"
                  onClick={() => {
                    setPracticeStyle('single');
                    setMockStarted(false);
                  }}
                  className={`rounded-md px-2 py-0.5 font-bold ${
                    practiceStyle === 'single' ? 'bg-indigo-600 text-white' : 'hover:bg-[var(--bg-panel)]'
                  }`}
                >
                  🎯 单题
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setPracticeStyle('mock');
                    setMockStarted(false);
                  }}
                  className={`rounded-md px-2 py-0.5 font-bold ${
                    practiceStyle === 'mock' ? 'bg-indigo-600 text-white' : 'hover:bg-[var(--bg-panel)]'
                  }`}
                >
                  📝 模考
                </button>
              </div>
            )}

            {mode === 'review' && data?.counts && (
              <div className="num-tabular flex flex-wrap items-center gap-1 text-[11px]">
                <span className="rounded-md bg-rose-500/15 px-2 py-0.5 font-bold text-rose-700 dark:text-rose-300">
                  到期 {data.counts.due}
                </span>
                <span className="rounded-md bg-amber-500/15 px-2 py-0.5 font-bold text-amber-700 dark:text-amber-300">
                  错题 {data.counts.wrong}
                </span>
                <span className="hidden rounded-md bg-blue-500/15 px-2 py-0.5 font-semibold text-blue-700 dark:text-blue-300 sm:inline">
                  已开刷 {data.counts.started}/{data.counts.total}
                </span>
              </div>
            )}

            {(book !== 'all' || chapter !== 'all' || qtype !== 'all' || status !== (mode === 'review' ? 'due' : 'all') || searchQ) && (
              <span className="hidden max-w-[260px] truncate rounded-md bg-[var(--bg-card)] px-2 py-0.5 text-[11px] font-medium text-[var(--text-secondary)] md:inline">
                {[book !== 'all' ? book : '', chapter !== 'all' ? chapter : '', qtype !== 'all' ? qtype : '', status !== 'all' ? status : '', searchQ ? `「${searchQ}」` : ''].filter(Boolean).join(' · ')}
              </span>
            )}
          </div>

          <div className="flex items-center gap-1.5">
            <button
              type="button"
              onClick={() => void loadQuestions()}
              className="ui-press rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-card)] p-1.5"
              title="刷新题库"
            >
              <RefreshCw className={`h-3.5 w-3.5 ${loading ? 'animate-spin' : ''}`} />
            </button>

            {/* #5 Daily New/Review Quota Badge */}
            <div className="relative">
              <button
                type="button"
                onClick={() => setEditingQuota((v) => !v)}
                title="点击设置每日新刷与复习配额"
                className={`ui-press num-tabular inline-flex items-center gap-1 rounded-lg border px-2 py-1 text-[11px] font-bold ${
                  quotaProg.newDone >= quotaCfg.newTarget && quotaProg.reviewDone >= quotaCfg.reviewTarget
                    ? 'border-emerald-500/45 bg-emerald-500/15 text-emerald-700 dark:text-emerald-300'
                    : 'border-[var(--border-subtle)] bg-[var(--bg-card)]'
                }`}
              >
                <Target className="h-3 w-3 text-indigo-600 dark:text-indigo-300" />
                <span>
                  新 {quotaProg.newDone}/{quotaCfg.newTarget} · 复 {quotaProg.reviewDone}/{quotaCfg.reviewTarget}
                </span>
              </button>
              {editingQuota && (
                <div className="absolute right-0 top-full z-40 mt-1.5 w-52 space-y-2 rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-panel)] p-3 text-xs shadow-xl">
                  <div className="font-extrabold">今日刷题配额目标</div>
                  <label className="flex items-center justify-between gap-2">
                    <span>新题目标</span>
                    <input
                      type="number"
                      min={1}
                      max={200}
                      value={quotaCfg.newTarget}
                      onChange={(e) => {
                        const next = { ...quotaCfg, newTarget: Math.max(1, Number(e.target.value) || 1) };
                        setQuotaCfg(next);
                        saveDailyQuota(subject, next);
                      }}
                      className="w-16 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-card)] px-2 py-0.5 text-right font-mono"
                    />
                  </label>
                  <label className="flex items-center justify-between gap-2">
                    <span>复习目标</span>
                    <input
                      type="number"
                      min={1}
                      max={300}
                      value={quotaCfg.reviewTarget}
                      onChange={(e) => {
                        const next = { ...quotaCfg, reviewTarget: Math.max(1, Number(e.target.value) || 1) };
                        setQuotaCfg(next);
                        saveDailyQuota(subject, next);
                      }}
                      className="w-16 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-card)] px-2 py-0.5 text-right font-mono"
                    />
                  </label>
                  <button
                    type="button"
                    onClick={() => setEditingQuota(false)}
                    className="w-full rounded-lg bg-indigo-600 py-1 font-bold text-white"
                  >
                    完成
                  </button>
                </div>
              )}
            </div>
          </div>
        </div>

        {/* Collapsible Filter Controls Row */}
        {showFilters && (
          <div className="mt-2 flex flex-wrap items-center gap-1.5 border-t border-[var(--border-subtle)] pt-2">
            <select
              value={book}
              onChange={(e) => {
                setBook(e.target.value);
                setActiveIdx(0);
              }}
              className="rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-card)] px-2 py-1 font-semibold"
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
              className="max-w-[180px] rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-card)] px-2 py-1 font-semibold"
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
              className="rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-card)] px-2 py-1 font-semibold"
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
              className="rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-card)] px-2 py-1 font-semibold"
            >
              <option value="all">{mode === 'review' ? '全部已开刷' : '全部状态'}</option>
              {mode === 'practice' && <option value="todo">未做新题</option>}
              <option value="ai">已有AI讲解{data?.counts?.ai ? ` (${data.counts.ai})` : ''}</option>
              <option value="due">今日到期</option>
              <option value="wrong">高频错题</option>
              {mode === 'practice' && <option value="done">已刷过</option>}
            </select>

            <div className="flex items-center gap-1 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-card)] px-2 py-1">
              <Search className="h-3.5 w-3.5 text-[var(--text-secondary)]" />
              <input
                type="text"
                value={searchQ}
                onChange={(e) => setSearchQ(e.target.value)}
                placeholder="搜题号/考点…"
                className="w-32 bg-transparent text-xs outline-none"
              />
            </div>

            <button
              type="button"
              disabled={offlinePackBusy || activeList.length === 0}
              onClick={() => void handleDownloadOfflinePack()}
              title="预下载当前章节/筛选列表的题目图片与关联笔记到本地，断网/高铁上可离线刷题"
              className="inline-flex items-center gap-1 rounded-lg border border-emerald-500/35 bg-emerald-500/10 px-2.5 py-1 font-semibold text-emerald-700 hover:bg-emerald-500/20 disabled:opacity-45 dark:text-emerald-300"
            >
              <Download className="h-3.5 w-3.5" />
              <span>
                {offlinePackProgress
                  ? `缓存 ${offlinePackProgress.done}/${offlinePackProgress.total}`
                  : chapter !== 'all'
                  ? '离线缓存本章'
                  : '离线缓存本组'}
              </span>
            </button>
          </div>
        )}
      </div>

      {/* #7 Same-Concept 3-Question Drill Banner */}
      {drillConcept && (
        <div className="flex items-center justify-between border-b border-emerald-500/30 bg-emerald-500/10 px-4 py-1.5 text-xs">
          <span className="font-bold text-emerald-800 dark:text-emerald-200">
            🔁 同考点突击连刷：{drillConcept.replace(/^考点-/, '')}（共 {data?.items.length || 0} 题）
          </span>
          <button
            type="button"
            onClick={() => {
              setDrillConcept(null);
              setActiveIdx(0);
            }}
            className="rounded-lg bg-[var(--bg-panel)] px-2.5 py-0.5 text-[11px] font-bold hover:border-indigo-500"
          >
            退出连刷 · 返回原题单
          </button>
        </div>
      )}

      {/* Main Content */}
      {practiceStyle === 'mock' && !mockStarted ? (
        <div className="ipad-scroll flex-1 p-6">
          <div className="mx-auto max-w-xl space-y-4 rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-panel)] p-6 shadow-xs">
            <div className="flex items-center gap-2 text-base font-extrabold">
              <Sparkles className="h-5 w-5 text-indigo-600" />
              <span>智能组卷模考生成器</span>
            </div>
            <p className="text-xs text-[var(--text-secondary)]">
              将从当前筛选池（共 <b>{data?.total ?? 0}</b> 题）随机抽题组卷，内置 3 小时考场节奏教练与单题耗时复盘，交卷后批量打分写回 YAML。
            </p>
            <div className="flex flex-wrap gap-1.5 text-[11px]">
              {[
                { label: '🏛️ 数学 3h 全真 (22题/180m)', count: 22, minutes: 180 },
                { label: '⚙️ 816 3h 全真 (10题/180m)', count: 10, minutes: 180 },
                { label: '⚡ 45m 限时冲刺 (10题/45m)', count: 10, minutes: 45 },
              ].map((preset) => (
                <button
                  key={preset.label}
                  type="button"
                  onClick={() => {
                    setMockCount(preset.count);
                    setMockMinutes(preset.minutes);
                  }}
                  className={`rounded-xl border px-2.5 py-1 font-semibold transition-colors ${
                    mockCount === preset.count && mockMinutes === preset.minutes
                      ? 'border-indigo-500 bg-indigo-500/15 text-indigo-700 dark:text-indigo-300'
                      : 'border-[var(--border-subtle)] bg-[var(--bg-card)] hover:border-indigo-500'
                  }`}
                >
                  {preset.label}
                </button>
              ))}
            </div>
            <div className="grid grid-cols-2 gap-3 text-xs">
              <label className="space-y-1">
                <span className="font-bold">抽题数量</span>
                <select
                  value={mockCount}
                  onChange={(e) => setMockCount(Number(e.target.value))}
                  className="w-full rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-card)] px-3 py-2 font-semibold"
                >
                  {[5, 10, 15, 20, 22, 30].map((n) => (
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
                  {[20, 30, 45, 60, 90, 120, 180].map((m) => (
                    <option key={m} value={m}>
                      {m} 分钟{m === 180 ? '（3h全真）' : ''}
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
          {/* Left Queue Slide-Over Drawer (0px permanent footprint; click item or backdrop to dismiss) */}
          {showList && !(practiceStyle === 'mock' && mockStarted) && (
            <>
              <div
                className="fixed inset-0 z-30 bg-stone-950/35 backdrop-blur-[1px]"
                onClick={() => setShowList(false)}
              />
              <aside
                data-testid="qbank-list-drawer"
                className="fixed inset-y-0 left-0 z-40 flex w-72 max-w-[85vw] shrink-0 flex-col border-r border-[var(--border-subtle)] bg-[var(--bg-panel)] shadow-2xl"
              >
                <div className="flex items-center justify-between border-b border-[var(--border-subtle)] px-3 py-2 text-xs font-extrabold">
                  <span className="num-tabular">
                    题单目录（共 {activeList.length} 题{data && data.total > activeList.length ? ` / 总 ${data.total}` : ''}）
                  </span>
                  <button
                    type="button"
                    onClick={() => setShowList(false)}
                    className="rounded-lg p-1 hover:bg-[var(--bg-card)]"
                    aria-label="收起题单"
                  >
                    <X className="h-4 w-4" />
                  </button>
                </div>
                <nav
                  ref={listScrollRef}
                  onScroll={(e) => setListScrollTop(e.currentTarget.scrollTop)}
                  className="ipad-scroll flex-1 p-2"
                >
              {activeList.length === 0 ? (
                <div className="p-4 text-center text-xs text-[var(--text-secondary)]">
                  {loading ? '加载题库中…' : mode === 'review' ? '今日暂无到期或已开刷的题' : '没有符合条件的题目'}
                </div>
              ) : (
                <>
                  <div
                    data-testid="qbank-virtual-list"
                    style={{ height: `${virtualWindow.totalHeight}px` }}
                    className="relative w-full"
                  >
                    <div
                      style={{ transform: `translateY(${virtualWindow.offsetTop}px)` }}
                      className="absolute inset-x-0 top-0"
                    >
                      {activeList
                        .slice(virtualWindow.startIndex, virtualWindow.endIndex)
                        .map((item, localIdx) => {
                          const idx = virtualWindow.startIndex + localIdx;
                          const isActive = idx === activeIdx;
                          return (
                            <button
                              key={item.rel}
                              type="button"
                              onClick={() => {
                                setActiveIdx(idx);
                                setShowAnswer(false);
                                setShowPrevInk(false);
                                setShowList(false);
                              }}
                              className={`mb-1 flex h-[56px] w-full flex-col justify-center gap-0.5 rounded-xl px-2.5 py-1.5 text-left text-xs transition-colors ${
                                isActive ? 'bg-indigo-600 text-white shadow-2xs' : 'hover:bg-[var(--bg-card)]'
                              }`}
                            >
                              <div className="flex items-center justify-between gap-1">
                                <span className="truncate font-bold">{item.id}</span>
                                <span className="flex shrink-0 items-center gap-1">
                                  {item.hasAiExplain && (
                                    <span
                                      className={`rounded px-1 py-0.2 text-[9px] font-extrabold ${
                                        isActive
                                          ? 'bg-white/25 text-white'
                                          : 'bg-indigo-500/15 text-indigo-700 dark:text-indigo-300'
                                      }`}
                                    >
                                      AI
                                    </span>
                                  )}
                                  <span
                                    className={`rounded px-1.5 py-0.2 text-[10px] font-semibold ${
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
                                </span>
                              </div>
                              <div className="truncate text-[10px] opacity-80">
                                {item.book} · {item.qtype} · {item.linkedConcept || item.chapter}
                              </div>
                            </button>
                          );
                        })}
                    </div>
                  </div>
                  {data && (
                    <div className="space-y-1.5 border-t border-[var(--border-subtle)] px-1.5 pt-2 pb-16 text-center text-[10px] text-[var(--text-secondary)]">
                      <div>
                        已显示 {activeList.length} / {data.total} 题
                      </div>
                      {activeList.length < data.total && (
                        <button
                          type="button"
                          disabled={loadingMore}
                          onClick={() => void handleLoadMore()}
                          className="w-full rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-card)] py-1.5 text-[11px] font-bold text-[var(--text-primary)] hover:border-indigo-500 disabled:opacity-50"
                        >
                          {loadingMore ? '正在加载更多…' : `加载更多 (+200)`}
                        </button>
                      )}
                    </div>
                  )}
                </>
              )}
                </nav>
              </aside>
            </>
          )}

          {/* Full-Width Center Question + Scratchpad */}
          <main className="ipad-scroll flex-1 space-y-2.5 px-2.5 py-2 sm:px-3">
            {practiceStyle === 'mock' && mockStarted && (() => {
              const totalBudgetSec = mockTotalMinutes * 60;
              const elapsedTotal = Math.max(0, totalBudgetSec - mockSecondsLeft);
              const pace = computeExamPaceStatus(elapsedTotal, totalBudgetSec, mockIdx, mockPaper.length);
              const slowMockList = mockSubmitted
                ? mockPaper
                    .map((mq, idx) => ({ mq, idx, sec: mockQuestionTimes[mq.rel] || 0 }))
                    .filter((x) => x.sec > 0)
                    .sort((a, b) => b.sec - a.sec)
                    .slice(0, 3)
                : [];
              return (
                <div className="space-y-2 rounded-2xl border border-indigo-500/35 bg-indigo-500/[0.06] px-4 py-2.5 text-xs">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex flex-wrap items-center gap-1.5">
                      <span className="inline-flex items-center gap-1 font-mono font-bold text-indigo-700 dark:text-indigo-300">
                        <Clock className="h-3.5 w-3.5" /> {formatTimer(mockSecondsLeft)}
                      </span>
                      {!mockSubmitted && (
                        <span
                          className={`rounded-lg px-2 py-0.5 text-[11px] font-bold ${
                            pace.status === 'behind'
                              ? 'bg-rose-500/15 text-rose-700 dark:text-rose-300'
                              : pace.status === 'ahead'
                              ? 'bg-emerald-500/15 text-emerald-700 dark:text-emerald-300'
                              : 'bg-blue-500/15 text-blue-700 dark:text-blue-300'
                          }`}
                        >
                          {pace.label}
                        </span>
                      )}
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
                            showToast('✅ 已交卷，下方已标出本题单耗时最久黑洞题');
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
                  {mockSubmitted && slowMockList.length > 0 && (
                    <div className="flex flex-wrap items-center gap-1.5 border-t border-indigo-500/20 pt-2 text-[11px]">
                      <span className="font-bold text-amber-700 dark:text-amber-300">⏱ 耗时黑洞 Top3：</span>
                      {slowMockList.map((s) => (
                        <button
                          key={s.mq.rel}
                          type="button"
                          onClick={() => setMockIdx(s.idx)}
                          className="rounded-lg border border-amber-500/35 bg-amber-500/10 px-2 py-0.5 font-semibold hover:bg-amber-500/20"
                        >
                          第 {s.idx + 1} 题 ({s.mq.id}) · {formatDurationBrief(s.sec)}
                        </button>
                      ))}
                    </div>
                  )}
                </div>
              );
            })()}

            {!currentQ ? (
              <div className="flex h-64 items-center justify-center rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-panel)] text-xs text-[var(--text-secondary)]">
                请选择筛选条件或刷新题库
              </div>
            ) : (
              <div className="w-full space-y-2.5">
                {/* Question Header Card */}
                <div className="ui-card rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-panel)] p-3.5 sm:p-4">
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
                        {(() => {
                          const targetSec = getRecommendedQuestionSeconds(currentQ.subject, currentQ.qtype);
                          const ratio = questionElapsedSec / targetSec;
                          const timerCls =
                            ratio > 1.4
                              ? 'bg-rose-500/15 text-rose-700 dark:text-rose-300'
                              : ratio > 1.0
                              ? 'bg-amber-500/15 text-amber-700 dark:text-amber-300'
                              : 'bg-emerald-500/12 text-emerald-700 dark:text-emerald-300';
                          return (
                            <span
                              data-testid="qbank-live-timer"
                              title={`本题建议时长 ${Math.round(targetSec / 60)} 分钟`}
                              className={`inline-flex items-center gap-1 rounded-md px-2 py-0.5 font-mono font-bold ${timerCls}`}
                            >
                              <Clock className="h-3 w-3" />
                              {formatDurationBrief(questionElapsedSec)} / {Math.round(targetSec / 60)}m
                            </span>
                          );
                        })()}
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
                      <button
                        type="button"
                        onClick={() => setShowFormulaDrawer((v) => !v)}
                        className={`inline-flex items-center gap-1 rounded-xl px-2.5 py-1.5 font-bold ${
                          showFormulaDrawer
                            ? 'bg-indigo-600 text-white'
                            : 'border border-[var(--border-subtle)] bg-[var(--bg-card)] hover:border-indigo-500'
                        }`}
                      >
                        <Calculator className="h-3.5 w-3.5" />
                        <span>{currentQ.subject === 'control' ? '816 速查/劳斯' : '公式速查'}</span>
                      </button>

                      {/* #8 Scan Enhance & Dark Invert */}
                      <button
                        type="button"
                        onClick={() => {
                          const next = !bleachImages;
                          setBleachImages(next);
                          try {
                            localStorage.setItem('engprep_img_bleach', next ? '1' : '0');
                          } catch {
                            // ignore
                          }
                        }}
                        title="提高扫描件对比度，去除灰底"
                        className={`inline-flex items-center gap-1 rounded-xl px-2 py-1.5 font-semibold ${
                          bleachImages
                            ? 'bg-amber-600 text-white'
                            : 'border border-[var(--border-subtle)] bg-[var(--bg-card)]'
                        }`}
                      >
                        <Sparkles className="h-3 w-3" />
                        <span>漂白</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          const next = !invertImages;
                          setInvertImages(next);
                          try {
                            localStorage.setItem('engprep_img_invert', next ? '1' : '0');
                          } catch {
                            // ignore
                          }
                        }}
                        title="扫描图暗黑反色，夜间护眼不刺眼"
                        className={`inline-flex items-center gap-1 rounded-xl px-2 py-1.5 font-semibold ${
                          invertImages
                            ? 'bg-slate-700 text-white'
                            : 'border border-[var(--border-subtle)] bg-[var(--bg-card)]'
                        }`}
                      >
                        <Contrast className="h-3 w-3" />
                        <span>反色</span>
                      </button>

                      <button
                        type="button"
                        onClick={() => aiPanelRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' })}
                        className="inline-flex items-center gap-1 rounded-xl border border-indigo-500/35 bg-indigo-500/10 px-2.5 py-1.5 font-bold text-indigo-700 hover:bg-indigo-500/20 dark:text-indigo-300"
                      >
                        <Bot className="h-3.5 w-3.5" />
                        <span>{currentQ.hasAiExplain ? '查看 AI 讲解' : 'AI 讲解'}</span>
                      </button>
                      {currentQ.linkedConcept && (
                        <>
                          <button
                            type="button"
                            onClick={() => {
                              setDrawerOverrideLink(null);
                              setShowConceptDrawer((v) => !v);
                            }}
                            className={`inline-flex items-center gap-1 rounded-xl px-2.5 py-1.5 font-bold ${
                              showConceptDrawer
                                ? 'bg-emerald-600 text-white'
                                : 'border border-emerald-500/35 bg-emerald-500/10 text-emerald-700 dark:text-emerald-300'
                            }`}
                          >
                            <BookOpen className="h-3.5 w-3.5" />
                            <span>对照考点：{currentQ.linkedConcept.replace(/^考点-/, '')}</span>
                          </button>
                          <button
                            type="button"
                            onClick={() => {
                              setDrillConcept(currentQ.linkedConcept);
                              setActiveIdx(0);
                              setShowAnswer(false);
                            }}
                            title="拉取同考点的 3 道题趁热打铁连刷"
                            className="inline-flex items-center gap-1 rounded-xl border border-amber-500/35 bg-amber-500/10 px-2 py-1.5 font-bold text-amber-800 hover:bg-amber-500/20 dark:text-amber-300"
                          >
                            <Repeat className="h-3 w-3" />
                            <span>同考点连刷</span>
                          </button>
                        </>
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
                            style={{
                              filter:
                                [bleachImages ? 'contrast(1.35) brightness(1.08)' : '', invertImages ? 'invert(0.92) hue-rotate(180deg)' : '']
                                  .filter(Boolean)
                                  .join(' ') || undefined,
                            }}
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

                {/* Zoomable Multi-Page Apple Pencil Scratchpad */}
                <ZoomableScratchpad
                  paperId={`qbank::${currentQ.subject}`}
                  sectionId={qSectionId}
                  round={currentRound}
                  mode={mode}
                  questionTitle={currentQ.id}
                  questionImages={currentQ.questionImages}
                  inkConfig={inkConfig}
                  onChangeInkConfig={setInkConfig}
                  allRoundStrokes={strokes || []}
                  prevRoundStrokes={prevStrokes || []}
                  showPrevInk={showPrevInk}
                  onTogglePrevInk={() => setShowPrevInk((v) => !v)}
                  onInkHistoryPush={pushInkHistory}
                  onClearPageStrokes={handleClearPageStrokes}
                  canUndo={inkUndoStack.length > 0}
                  canRedo={inkRedoStack.length > 0}
                  onUndo={() => void handleUndoInk()}
                  onRedo={() => void handleRedoInk()}
                  onDiagnoseScratchpad={(png) => void handleDiagnoseScratchpad(png)}
                  diagnosing={aiDiagnoseBusy}
                  externalAddPageSignal={externalAddPageSignal}
                  externalToggleFullscreenSignal={externalToggleFsSignal}
                  externalClearDraftSignal={externalClearDraftSignal}
                  onPencilToggleAction={handlePencilDoubleTap}
                />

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
                      <span className="hidden lg:inline text-[10px] text-[var(--text-secondary)]">
                        快捷键：{(() => {
                          const hk = loadCustomHotkeys();
                          return `${formatHotkeyLabel(hk.prevQuestion)}/${formatHotkeyLabel(hk.nextQuestion)} 切题 · ${formatHotkeyLabel(hk.toggleAnswer)} 答案 · ${formatHotkeyLabel(hk.fullscreenPad)} 全屏 · 1-5 评分`;
                        })()}
                      </span>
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
                                style={{
                                  filter:
                                    [bleachImages ? 'contrast(1.35) brightness(1.08)' : '', invertImages ? 'invert(0.92) hue-rotate(180deg)' : '']
                                      .filter(Boolean)
                                      .join(' ') || undefined,
                                }}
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

                      {/* #4 Error Reason Tag Chips + 5-Grade FSRS-5 Rating */}
                      <div className="space-y-2.5 rounded-2xl border border-indigo-500/30 bg-indigo-500/[0.05] p-3">
                        <div className="flex flex-wrap items-center gap-1.5 text-[11px]">
                          <span className="font-bold text-[var(--text-secondary)]">错因标记（随评分写回 YAML）：</span>
                          {ERROR_REASON_CHIPS.map((tag) => {
                            const active = selectedErrorTags.includes(tag);
                            return (
                              <button
                                key={tag}
                                type="button"
                                onClick={() =>
                                  setSelectedErrorTags((prev) =>
                                    prev.includes(tag) ? prev.filter((t) => t !== tag) : [...prev, tag]
                                  )
                                }
                                className={`rounded-lg px-2 py-0.5 font-semibold transition-colors ${
                                  active
                                    ? 'bg-rose-600 text-white'
                                    : 'border border-[var(--border-subtle)] bg-[var(--bg-panel)] hover:border-rose-400'
                                }`}
                              >
                                {active ? `✓ ${tag}` : tag}
                              </button>
                            );
                          })}
                        </div>
                        <div className="flex items-center justify-between text-xs font-bold">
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

                {/* AI Deep Explanation & Variants & Follow-Up Chat */}
                <div
                  ref={aiPanelRef}
                  className="space-y-3 rounded-2xl border border-indigo-500/30 bg-[var(--bg-panel)] p-4 shadow-2xs"
                >
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex items-center gap-2 text-sm font-extrabold">
                      <Bot className="h-4 w-4 text-indigo-600 dark:text-indigo-300" />
                      <span>🤖 AI 深度讲解 & 变式训练</span>
                      {currentQ.hasAiExplain && (
                        <span className="rounded-md bg-emerald-500/15 px-1.5 py-0.5 text-[10px] font-bold text-emerald-700 dark:text-emerald-300">
                          已缓存于题卡
                        </span>
                      )}
                    </div>

                    <div className="flex flex-wrap items-center gap-1.5 text-xs">
                      {aiExplainBusy || aiVariantsBusy || chatBusy ? (
                        <button
                          type="button"
                          onClick={stopAiStream}
                          className="inline-flex items-center gap-1 rounded-xl bg-rose-600 px-3 py-1.5 font-bold text-white"
                        >
                          <Square className="h-3 w-3" /> 停止生成
                        </button>
                      ) : (
                        <>
                          <button
                            type="button"
                            onClick={() => void handleRunAiExplain()}
                            className="inline-flex items-center gap-1 rounded-xl bg-indigo-600 px-3 py-1.5 font-bold text-white hover:bg-indigo-700"
                          >
                            <Sparkles className="h-3.5 w-3.5" />
                            <span>{currentQ.hasAiExplain ? '🔄 重新 AI 深挖' : '✨ AI 深挖讲解（识图）'}</span>
                          </button>
                          <button
                            type="button"
                            onClick={() => void handleRunAiVariants()}
                            className="inline-flex items-center gap-1 rounded-xl border border-indigo-500/35 bg-indigo-500/10 px-3 py-1.5 font-bold text-indigo-700 hover:bg-indigo-500/20 dark:text-indigo-300"
                          >
                            <span>🧩 生成 3 档变式</span>
                          </button>
                          <button
                            type="button"
                            onClick={() => setChatOpen((v) => !v)}
                            className={`inline-flex items-center gap-1 rounded-xl px-3 py-1.5 font-bold ${
                              chatOpen
                                ? 'bg-blue-600 text-white'
                                : 'border border-[var(--border-subtle)] bg-[var(--bg-card)]'
                            }`}
                          >
                            <MessageSquare className="h-3.5 w-3.5" />
                            <span>追问 AI 老师</span>
                          </button>
                        </>
                      )}
                    </div>
                  </div>

                  {/* Stuck point input */}
                  <div className="flex items-center gap-2 text-xs">
                    <span className="shrink-0 font-bold text-[var(--text-secondary)]">我卡在哪：</span>
                    <input
                      type="text"
                      value={userStuckDraft}
                      onChange={(e) => setUserStuckDraft(e.target.value)}
                      placeholder="可选填卡在哪一步（如：洛必达之后分母没展开同阶），点 AI 深挖会优先针对此断点解析"
                      className="flex-1 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-card)] px-3 py-1.5 text-xs outline-none focus:border-indigo-500"
                    />
                  </div>

                  {/* Rendered AI Scratchpad Diagnosis (#1) */}
                  {aiDiagnoseMd && (
                    <div className="space-y-1.5 rounded-xl border border-violet-500/35 bg-violet-500/[0.06] p-4">
                      <div className="text-xs font-extrabold text-violet-700 dark:text-violet-300">
                        ✍️ AI 演算草稿逐行批改结果
                      </div>
                      <VaultMarkdownRenderer
                        markdown={aiDiagnoseMd}
                        onNavigateLink={(target) => {
                          setDrawerOverrideLink(target);
                          setShowConceptDrawer(true);
                        }}
                      />
                    </div>
                  )}

                  {/* Rendered Deep Explanation */}
                  {(aiExplainStreaming || currentQ.aiExplain) ? (
                    <div className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-card)]/45 p-4">
                      <VaultMarkdownRenderer
                        markdown={aiExplainStreaming || currentQ.aiExplain}
                        onNavigateLink={(target) => {
                          setDrawerOverrideLink(target);
                          setShowConceptDrawer(true);
                        }}
                        onZoomImage={(src) => setZoomImg(src)}
                      />
                    </div>
                  ) : (
                    <div className="rounded-xl border border-dashed border-[var(--border-subtle)] px-4 py-3 text-xs text-[var(--text-secondary)]">
                      暂无 AI 深挖记录。点击右上角「✨ AI 深挖讲解（识图）」即可让 DeepSeek 结合原题图与答案图生成 6 步精讲并自动写回题卡（不覆盖你的手写批注）。
                    </div>
                  )}

                  {/* Rendered 3-Tier Variants */}
                  {(aiVariantsStreaming || currentQ.aiVariants) && (
                    <div className="space-y-2 rounded-xl border border-amber-500/35 bg-amber-500/[0.05] p-4">
                      <div className="flex items-center justify-between text-xs font-extrabold">
                        <span>🧩 同考点变式阶梯（基础 → 进阶 → 压轴）</span>
                        {aiVariantsUnsaved && !aiVariantsBusy && (
                          <button
                            type="button"
                            onClick={() => void handleSaveVariantsToCard()}
                            className="inline-flex items-center gap-1 rounded-lg bg-emerald-600 px-2.5 py-1 font-bold text-white hover:bg-emerald-700"
                          >
                            <Save className="h-3 w-3" /> 存入本题卡
                          </button>
                        )}
                      </div>
                      <VaultMarkdownRenderer
                        markdown={aiVariantsStreaming || currentQ.aiVariants}
                        onNavigateLink={(target) => {
                          setDrawerOverrideLink(target);
                          setShowConceptDrawer(true);
                        }}
                        onZoomImage={(src) => setZoomImg(src)}
                      />
                    </div>
                  )}

                  {/* Follow-Up Q&A */}
                  {chatOpen && (
                    <div className="space-y-2 rounded-xl border border-blue-500/30 bg-blue-500/[0.04] p-3 text-xs">
                      <div className="font-bold text-blue-700 dark:text-blue-300">
                        💬 本题多轮追问（已自动附带原题图、解析图与关联考点）
                      </div>
                      {(chatMessages.length > 0 || chatStreaming) && (
                        <div className="max-h-72 space-y-2 overflow-y-auto pr-1">
                          {chatMessages.map((msg, idx) => (
                            <div
                              key={idx}
                              className={`rounded-xl px-3 py-2 ${
                                msg.role === 'user'
                                  ? 'ml-8 bg-indigo-600/12 font-semibold'
                                  : 'mr-4 border border-[var(--border-subtle)] bg-[var(--bg-panel)]'
                              }`}
                            >
                              {msg.role === 'user' ? (
                                msg.content
                              ) : (
                                <VaultMarkdownRenderer markdown={msg.content} />
                              )}
                            </div>
                          ))}
                          {chatStreaming && (
                            <div className="mr-4 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-panel)] px-3 py-2">
                              <VaultMarkdownRenderer markdown={chatStreaming} />
                            </div>
                          )}
                        </div>
                      )}
                      <div className="flex items-center gap-2">
                        <input
                          type="text"
                          value={chatInput}
                          onChange={(e) => setChatInput(e.target.value)}
                          onKeyDown={(e) => {
                            if (e.key === 'Enter' && !e.shiftKey) {
                              e.preventDefault();
                              void handleSendQuestionChat();
                            }
                          }}
                          placeholder="输入你的追问（如：第二步为什么能直接等价替换？换个条件还成立吗？）"
                          className="flex-1 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-panel)] px-3 py-1.5 text-xs outline-none focus:border-blue-500"
                        />
                        <button
                          type="button"
                          disabled={chatBusy || !chatInput.trim()}
                          onClick={() => void handleSendQuestionChat()}
                          className="inline-flex items-center gap-1 rounded-xl bg-blue-600 px-3 py-1.5 font-bold text-white disabled:opacity-40"
                        >
                          <Send className="h-3.5 w-3.5" /> 发送
                        </button>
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
                initialNotePath={drawerOverrideLink ? undefined : currentQ.linkedConceptPath || undefined}
                initialLink={drawerOverrideLink || currentQ.linkedConcept || undefined}
                compact
                onCloseDrawer={() => setShowConceptDrawer(false)}
              />
            </aside>
          )}

          {/* #9 & #10 Right Slide-Over Formula & Routh Cheatsheet Drawer */}
          {showFormulaDrawer && (
            <FormulaCheatDrawer
              defaultSubject={currentQ?.subject || (subject === 'control' ? 'control' : 'math')}
              onClose={() => setShowFormulaDrawer(false)}
            />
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
