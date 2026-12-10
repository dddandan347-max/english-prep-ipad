import React, { Suspense, lazy, useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useLiveQuery } from 'dexie-react-hooks';
import {
  AlertTriangle,
  BarChart3,
  BookOpen,
  Bot,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Clock,
  FileUp,
  Flame,
  Play,
  RotateCcw,
  Search,
  Send,
  SlidersHorizontal,
  Sparkles,
  Square,
  Timer,
  Trash2,
  Upload,
  X,
  XCircle,
} from 'lucide-react';
import { BUILTIN_POLITICS_COUNT } from '@/config/politicsMeta';
import { db } from '@/db/database';
import { FSRS_RATINGS, type FsrsRating } from '@/services/fsrsScheduler';
import {
  applyPoliticsRating,
  buildPoliticsMockExam,
  computePoliticsStats,
  gradePoliticsQuestion,
  OPTION_LETTERS,
  parseImportedPoliticsQuestions,
  POLITICS_MODULES,
  type OptionLetter,
  type PoliticsGradeResult,
  type PoliticsMockExamPaper,
  type PoliticsModule,
  type PoliticsProgressRecord,
  type PoliticsQuestion,
} from '@/services/politicsHelpers';
import { streamDirectPoliticsAiChat } from '@/services/vaultDirectAi';

const VaultNotesWorkspace = lazy(() =>
  import('./VaultNotesWorkspace').then((m) => ({ default: m.VaultNotesWorkspace }))
);

interface PoliticsPracticeWorkspaceProps {
  mode: 'practice' | 'review' | 'stats';
  onOpenVaultNote: (noteRel: string) => void;
  onSwitchMode?: (mode: 'notes' | 'practice' | 'review' | 'stats') => void;
}

const MODULE_BADGE_CLS: Record<PoliticsModule, string> = {
  马原: 'bg-indigo-600/12 text-indigo-700 dark:text-indigo-300 border-indigo-500/30',
  毛中特: 'bg-rose-600/12 text-rose-700 dark:text-rose-300 border-rose-500/30',
  习思想: 'bg-red-600/12 text-red-700 dark:text-red-300 border-red-500/30',
  史纲: 'bg-amber-600/12 text-amber-800 dark:text-amber-300 border-amber-500/30',
  思法: 'bg-emerald-600/12 text-emerald-700 dark:text-emerald-300 border-emerald-500/30',
  时政: 'bg-sky-600/12 text-sky-700 dark:text-sky-300 border-sky-500/30',
};

const RATING_BTN_STYLE: Record<FsrsRating, { hint: string; cls: string }> = {
  忘了: { hint: '重来', cls: 'bg-rose-600 hover:bg-rose-700 text-white' },
  困难: { hint: '偏难', cls: 'bg-amber-600 hover:bg-amber-700 text-white' },
  良好: { hint: '正常', cls: 'bg-blue-600 hover:bg-blue-700 text-white' },
  简单: { hint: '轻松', cls: 'bg-emerald-600 hover:bg-emerald-700 text-white' },
  完全理解: { hint: '毕业', cls: 'bg-violet-600 hover:bg-violet-700 text-white' },
};

const POLITICS_ERROR_CHIPS = [
  '帽子记混',
  '选项偷换概念',
  '时序记错',
  '绝对化陷阱',
  '多选漏选',
  '原理套错',
] as const;

type StatusFilter = 'all' | 'todo' | 'review_queue' | 'due' | 'wrong' | 'mastered';
type KindFilter = 'all' | 'single' | 'multi';
type SourceFilter = 'all' | 'real' | 'core';

function formatCountdown(sec: number): string {
  const s = Math.max(0, Math.floor(sec));
  const m = Math.floor(s / 60);
  const r = s % 60;
  return `${String(m).padStart(2, '0')}:${String(r).padStart(2, '0')}`;
}

export const PoliticsPracticeWorkspace: React.FC<PoliticsPracticeWorkspaceProps> = ({
  mode,
  onOpenVaultNote,
  onSwitchMode,
}) => {
  const [builtinQuestions, setBuiltinQuestions] = useState<PoliticsQuestion[]>([]);
  const [loadingBank, setLoadingBank] = useState(true);

  const customQuestions = useLiveQuery(() => db.politicsCustomQuestions.toArray(), [], []);
  const progressRows = useLiveQuery(() => db.politicsProgress.toArray(), [], []);

  useEffect(() => {
    let cancelled = false;
    void import('../data/politicsQuestions')
      .then((m) => {
        if (!cancelled) {
          setBuiltinQuestions(m.BUILTIN_POLITICS_QUESTIONS);
          setLoadingBank(false);
        }
      })
      .catch(() => {
        if (!cancelled) setLoadingBank(false);
      });
    return () => {
      cancelled = true;
    };
  }, []);

  const allQuestions = useMemo(() => {
    const map = new Map<string, PoliticsQuestion>();
    for (const q of builtinQuestions) map.set(q.id, q);
    for (const q of customQuestions || []) map.set(q.id, q);
    return Array.from(map.values());
  }, [builtinQuestions, customQuestions]);

  const progressMap = useMemo(() => {
    const m = new Map<string, PoliticsProgressRecord>();
    for (const r of progressRows || []) m.set(r.questionId, r);
    return m;
  }, [progressRows]);

  const todayIso = new Date().toISOString().slice(0, 10);

  // Filters & navigation
  const [moduleFilter, setModuleFilter] = useState<'all' | PoliticsModule>('all');
  const [kindFilter, setKindFilter] = useState<KindFilter>('all');
  const [sourceFilter, setSourceFilter] = useState<SourceFilter>('all');
  const [statusFilter, setStatusFilter] = useState<StatusFilter>(() =>
    mode === 'review' ? 'review_queue' : 'all'
  );
  const [chapterFilter, setChapterFilter] = useState<string>('all');
  const [searchQuery, setSearchQuery] = useState('');
  const [activeIndex, setActiveIndex] = useState(0);
  const [showPalette, setShowPalette] = useState(false);
  const [showFilters, setShowFilters] = useState(false);

  // Sync default filter when switching between practice & review tabs
  useEffect(() => {
    if (mode === 'review') {
      setStatusFilter((prev) =>
        prev === 'wrong' || prev === 'due' || prev === 'review_queue' ? prev : 'review_queue'
      );
    } else if (mode === 'practice') {
      setStatusFilter('all');
    }
    setMockActive(false);
    setShowPalette(false);
  }, [mode]);

  // Current card interaction state
  const [selectedOpts, setSelectedOpts] = useState<OptionLetter[]>([]);
  const [gradeResult, setGradeResult] = useState<PoliticsGradeResult | null>(null);
  const [selectedErrorTags, setSelectedErrorTags] = useState<string[]>([]);
  const [rateNotice, setRateNotice] = useState<string | null>(null);

  // Slide-over Vault lecture note drawer
  const [drawerNoteRel, setDrawerNoteRel] = useState<string | null>(null);

  // DeepSeek AI chat panel
  const [showAiPanel, setShowAiPanel] = useState(false);
  const [aiMessages, setAiMessages] = useState<Array<{ role: 'user' | 'assistant'; content: string }>>([]);
  const [aiInput, setAiInput] = useState('');
  const [aiStreaming, setAiStreaming] = useState(false);
  const [aiError, setAiError] = useState<string | null>(null);
  const aiAbortRef = useRef<AbortController | null>(null);

  // 50-Point Mock Exam state
  const [mockActive, setMockActive] = useState(false);
  const [mockPaper, setMockPaper] = useState<PoliticsMockExamPaper | null>(null);
  const [mockAnswers, setMockAnswers] = useState<Record<string, OptionLetter[]>>({});
  const [mockIndex, setMockIndex] = useState(0);
  const [mockSubmitted, setMockSubmitted] = useState(false);
  const [mockRemainingSec, setMockRemainingSec] = useState(45 * 60);
  const [mockSyncBanner, setMockSyncBanner] = useState<string | null>(null);

  // Import External Bank Modal
  const [showImportModal, setShowImportModal] = useState(false);
  const [importText, setImportText] = useState('');
  const [importModule, setImportModule] = useState<PoliticsModule>('马原');
  const [importSource, setImportSource] = useState('肖1000题 / 自定义');
  const [importBusy, setImportBusy] = useState(false);
  const [importResultMsg, setImportResultMsg] = useState<string | null>(null);

  const overallStats = useMemo(
    () => computePoliticsStats(allQuestions, progressMap, todayIso),
    [allQuestions, progressMap, todayIso]
  );

  const reviewQueueCount = useMemo(() => {
    let cnt = 0;
    for (const q of allQuestions) {
      const prog = progressMap.get(q.id);
      if (!prog) continue;
      const isDue = prog.reps > 0 && Boolean(prog.nextReview) && prog.nextReview <= todayIso;
      const isWrong = prog.wrongCount > 0 && !prog.lastCorrect;
      if (isDue || isWrong) cnt += 1;
    }
    return cnt;
  }, [allQuestions, progressMap, todayIso]);

  const availableChapters = useMemo(() => {
    const set = new Set<string>();
    for (const q of allQuestions) {
      if (moduleFilter !== 'all' && q.module !== moduleFilter) continue;
      set.add(q.chapter);
    }
    return Array.from(set);
  }, [allQuestions, moduleFilter]);

  const filteredQuestions = useMemo(() => {
    const kw = searchQuery.trim().toLowerCase();
    const list = allQuestions.filter((q) => {
      if (moduleFilter !== 'all' && q.module !== moduleFilter) return false;
      if (kindFilter !== 'all' && q.kind !== kindFilter) return false;
      if (sourceFilter === 'real' && !q.source.includes('核心考案')) return false;
      if (sourceFilter === 'core' && q.source.includes('核心考案')) return false;
      if (chapterFilter !== 'all' && q.chapter !== chapterFilter) return false;

      const prog = progressMap.get(q.id);
      if (statusFilter === 'todo' && prog && prog.attempts > 0) return false;
      if (statusFilter === 'review_queue') {
        if (!prog) return false;
        const isDue = prog.reps > 0 && Boolean(prog.nextReview) && prog.nextReview <= todayIso;
        const isWrong = prog.wrongCount > 0 && !prog.lastCorrect;
        if (!isDue && !isWrong) return false;
      }
      if (statusFilter === 'wrong' && (!prog || prog.wrongCount === 0 || prog.lastCorrect)) return false;
      if (
        statusFilter === 'due' &&
        (!prog || prog.reps === 0 || !prog.nextReview || prog.nextReview > todayIso)
      ) {
        return false;
      }
      if (
        statusFilter === 'mastered' &&
        (!prog || prog.reps === 0 || (prog.proficiency < 80 && prog.lastRating !== '完全理解'))
      ) {
        return false;
      }

      if (kw) {
        const hay = `${q.module} ${q.chapter} ${q.stem} ${q.options.A} ${q.options.B} ${q.options.C} ${q.options.D} ${q.analysis} ${(q.tags || []).join(' ')}`.toLowerCase();
        if (!hay.includes(kw)) return false;
      }
      return true;
    });

    if (mode === 'review') {
      return [...list].sort((a, b) => {
        const pa = progressMap.get(a.id);
        const pb = progressMap.get(b.id);
        const wa = pa ? pa.wrongCount : 0;
        const wb = pb ? pb.wrongCount : 0;
        if (wb !== wa) return wb - wa;
        return (pa?.proficiency ?? 0) - (pb?.proficiency ?? 0);
      });
    }
    return list;
  }, [
    allQuestions,
    moduleFilter,
    kindFilter,
    sourceFilter,
    chapterFilter,
    statusFilter,
    searchQuery,
    progressMap,
    todayIso,
    mode,
  ]);

  const safeIndex = filteredQuestions.length > 0 ? Math.min(activeIndex, filteredQuestions.length - 1) : 0;
  const currentQuestion = filteredQuestions[safeIndex] || null;
  const currentProgress = currentQuestion ? progressMap.get(currentQuestion.id) : undefined;

  // Reset card transient state when active question changes
  useEffect(() => {
    setSelectedOpts([]);
    setGradeResult(null);
    setRateNotice(null);
    setSelectedErrorTags([]);
    setShowAiPanel(false);
    setAiMessages([]);
    setAiError(null);
    aiAbortRef.current?.abort();
    setAiStreaming(false);
  }, [currentQuestion?.id]);

  // Countdown timer for Mock Exam
  useEffect(() => {
    if (!mockActive || mockSubmitted) return;
    const t = window.setInterval(() => {
      setMockRemainingSec((prev) => {
        if (prev <= 1) {
          window.clearInterval(t);
          setMockSubmitted(true);
          return 0;
        }
        return prev - 1;
      });
    }, 1000);
    return () => window.clearInterval(t);
  }, [mockActive, mockSubmitted]);

  const commitQuestionAttempt = useCallback(
    async (
      q: PoliticsQuestion,
      selected: OptionLetter[],
      res: PoliticsGradeResult,
      explicitRating?: FsrsRating,
      errTags?: string[]
    ) => {
      const existing = progressMap.get(q.id);
      const chosenRating: FsrsRating = explicitRating || (res.correct ? '良好' : '忘了');
      const nextRec = applyPoliticsRating(
        existing,
        q.id,
        selected,
        res.correct,
        chosenRating,
        errTags
      );
      await db.politicsProgress.put(nextRec);
      return nextRec;
    },
    [progressMap]
  );

  const handleResetCurrentCard = useCallback(() => {
    setSelectedOpts([]);
    setGradeResult(null);
    setRateNotice(null);
    setSelectedErrorTags([]);
  }, []);

  const handleSubmitCurrent = useCallback(
    async (overrideSelection?: OptionLetter[]) => {
      if (!currentQuestion) return;
      const sel = overrideSelection || selectedOpts;
      if (sel.length === 0) return;
      const res = gradePoliticsQuestion(currentQuestion, sel);
      setGradeResult(res);
      const saved = await commitQuestionAttempt(currentQuestion, sel, res);
      setRateNotice(
        `已自动计入 FSRS：${saved.lastRating} · 熟练度 ${saved.proficiency}%${
          saved.nextReview ? ` · 下次 ${saved.nextReview}` : ''
        }`
      );
    },
    [currentQuestion, selectedOpts, commitQuestionAttempt]
  );

  const handleToggleOption = useCallback(
    (letter: OptionLetter) => {
      if (!currentQuestion || gradeResult) return;
      if (currentQuestion.kind === 'single') {
        const next: OptionLetter[] = [letter];
        setSelectedOpts(next);
        void handleSubmitCurrent(next);
        return;
      }
      setSelectedOpts((prev) =>
        prev.includes(letter)
          ? prev.filter((l) => l !== letter)
          : OPTION_LETTERS.filter((l) => l === letter || prev.includes(l))
      );
    },
    [currentQuestion, gradeResult, handleSubmitCurrent]
  );

  const handleManualRate = useCallback(
    async (rating: FsrsRating) => {
      if (!currentQuestion || !gradeResult) return;
      const tags = selectedErrorTags.length > 0 ? selectedErrorTags : undefined;
      const saved = await commitQuestionAttempt(
        currentQuestion,
        gradeResult.selected,
        gradeResult,
        rating,
        tags
      );
      setRateNotice(
        `✅ 已更新评分「${rating}」· 熟练度 ${saved.proficiency}%${
          saved.nextReview ? ` · 下次复习 ${saved.nextReview}（${saved.intervalDays}天）` : ' · 已毕业'
        }`
      );
      setSelectedErrorTags([]);
    },
    [currentQuestion, gradeResult, selectedErrorTags, commitQuestionAttempt]
  );

  const handleAskAi = async (promptText: string) => {
    if (!currentQuestion || !promptText.trim() || aiStreaming) return;
    setShowAiPanel(true);
    setAiError(null);
    const nextHist: Array<{ role: 'user' | 'assistant'; content: string }> = [
      ...aiMessages,
      { role: 'user', content: promptText.trim() },
    ];
    setAiMessages([...nextHist, { role: 'assistant', content: '' }]);
    setAiInput('');
    setAiStreaming(true);

    const ac = new AbortController();
    aiAbortRef.current = ac;
    try {
      await streamDirectPoliticsAiChat(
        currentQuestion,
        promptText.trim(),
        aiMessages,
        (acc) => {
          setAiMessages((prev) => {
            const copy = [...prev];
            if (copy.length > 0) {
              copy[copy.length - 1] = { role: 'assistant', content: acc };
            }
            return copy;
          });
        },
        ac.signal
      );
    } catch (err) {
      if ((err as { name?: string })?.name !== 'AbortError') {
        setAiError(err instanceof Error ? err.message : 'DeepSeek 调用失败');
      }
    } finally {
      setAiStreaming(false);
    }
  };

  // Keyboard shortcuts in practice/review view
  useEffect(() => {
    if (mockActive || mode === 'stats' || showImportModal) return;
    const onKeyDown = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null;
      if (target && (target.tagName === 'INPUT' || target.tagName === 'TEXTAREA' || target.tagName === 'SELECT')) {
        return;
      }
      const key = e.key.toUpperCase();
      if (key === 'A' || key === '1') {
        e.preventDefault();
        handleToggleOption('A');
      } else if (key === 'B' || key === '2') {
        e.preventDefault();
        handleToggleOption('B');
      } else if (key === 'C' || key === '3') {
        e.preventDefault();
        handleToggleOption('C');
      } else if (key === 'D' || key === '4') {
        e.preventDefault();
        handleToggleOption('D');
      } else if (e.key === 'Enter') {
        e.preventDefault();
        if (!gradeResult) {
          void handleSubmitCurrent();
        } else if (safeIndex + 1 < filteredQuestions.length) {
          setActiveIndex((i) => i + 1);
        }
      } else if (e.key === 'ArrowRight') {
        if (safeIndex + 1 < filteredQuestions.length) {
          e.preventDefault();
          setActiveIndex((i) => i + 1);
        }
      } else if (e.key === 'ArrowLeft') {
        if (safeIndex > 0) {
          e.preventDefault();
          setActiveIndex((i) => i - 1);
        }
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [
    mockActive,
    mode,
    showImportModal,
    gradeResult,
    safeIndex,
    filteredQuestions.length,
    handleToggleOption,
    handleSubmitCurrent,
  ]);

  // Start 50-Point Mock Exam
  const startMockExam = () => {
    const paper = buildPoliticsMockExam(allQuestions, Date.now());
    setMockPaper(paper);
    setMockAnswers({});
    setMockIndex(0);
    setMockSubmitted(false);
    setMockRemainingSec(45 * 60);
    setMockSyncBanner(null);
    setMockActive(true);
  };

  const mockSummary = useMemo(() => {
    if (!mockPaper) return null;
    let singleScore = 0;
    let multiScore = 0;
    let singleRight = 0;
    let multiRight = 0;
    const wrongItems: Array<{ q: PoliticsQuestion; selected: OptionLetter[]; grade: PoliticsGradeResult }> = [];

    for (const q of mockPaper.questions) {
      const sel = mockAnswers[q.id] || [];
      const g = gradePoliticsQuestion(q, sel);
      if (q.kind === 'single') {
        if (g.correct) {
          singleScore += 1;
          singleRight += 1;
        } else {
          wrongItems.push({ q, selected: sel, grade: g });
        }
      } else {
        if (g.correct) {
          multiScore += 2;
          multiRight += 1;
        } else {
          wrongItems.push({ q, selected: sel, grade: g });
        }
      }
    }
    return {
      totalScore: singleScore + multiScore,
      singleScore,
      multiScore,
      singleRight,
      multiRight,
      wrongItems,
    };
  }, [mockPaper, mockAnswers]);

  const handleSyncMockWrongsToFsrs = async () => {
    if (!mockPaper || !mockSummary) return;
    const now = new Date();
    const records: PoliticsProgressRecord[] = [];
    for (const q of mockPaper.questions) {
      const sel = mockAnswers[q.id] || [];
      const g = gradePoliticsQuestion(q, sel);
      const existing = progressMap.get(q.id);
      records.push(
        applyPoliticsRating(existing, q.id, sel, g.correct, g.correct ? '良好' : '忘了', undefined, now)
      );
    }
    await db.politicsProgress.bulkPut(records);
    setMockSyncBanner(
      `✅ 已把本套 33 题全部同步至 FSRS 记忆曲线（错题 ${mockSummary.wrongItems.length} 题已设为次日优先复习）`
    );
  };

  // Import parser preview
  const importPreview = useMemo(() => {
    if (!showImportModal || !importText.trim()) return null;
    return parseImportedPoliticsQuestions(importText, importModule, importSource.trim() || '自定义导入题库');
  }, [showImportModal, importText, importModule, importSource]);

  const handleConfirmImport = async () => {
    if (!importPreview || importPreview.questions.length === 0 || importBusy) return;
    setImportBusy(true);
    try {
      await db.politicsCustomQuestions.bulkPut(importPreview.questions);
      setImportResultMsg(`🎉 成功导入 ${importPreview.questions.length} 道题目至本地题库！`);
      setImportText('');
      window.setTimeout(() => {
        setShowImportModal(false);
        setImportResultMsg(null);
      }, 1100);
    } finally {
      setImportBusy(false);
    }
  };

  const handleClearCustomBank = async () => {
    await db.politicsCustomQuestions.clear();
    setImportResultMsg(`🧹 已清空所有自定义导入题目（内置 ${BUILTIN_POLITICS_COUNT} 道核心题与真题保持不变）`);
  };

  const handleUploadImportFile = (file: File | undefined) => {
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') {
        setImportText(reader.result);
      }
    };
    reader.readAsText(file, 'utf-8');
  };

  if (loadingBank) {
    return (
      <div className="flex flex-1 items-center justify-center text-xs text-[var(--text-secondary)]">
        正在加载考研政治五科核心题库…
      </div>
    );
  }

  // ==================== STATS VIEW ====================
  if (mode === 'stats' && !mockActive) {
    return (
      <main data-testid="politics-stats-view" className="ipad-scroll flex-1 px-3 py-3 sm:px-4">
        <div className="w-full space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <h2 className="flex items-center gap-2 text-base font-extrabold">
                <BarChart3 className="h-4 w-4 text-rose-600" />
                <span>🏛️ 考研政治客观题学情与模块统计</span>
              </h2>
              <p className="text-xs text-[var(--text-secondary)]">
                单选 16 题×1 分 + 多选 17 题×2 分（少选/多选/错选 0 分） · 数据实时同步 IndexedDB
              </p>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={startMockExam}
                className="inline-flex items-center gap-1.5 rounded-xl bg-rose-600 px-3.5 py-2 text-xs font-extrabold text-white shadow-2xs hover:bg-rose-700"
              >
                <Timer className="h-3.5 w-3.5" />
                <span>开始 50 分限时模拟考</span>
              </button>
              <button
                type="button"
                onClick={() => onSwitchMode?.('practice')}
                className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-card)] px-3 py-2 text-xs font-bold hover:border-indigo-500"
              >
                去刷选择题 →
              </button>
            </div>
          </div>

          {/* KPI Grid */}
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
            <div className="rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-panel)] p-4">
              <div className="text-[11px] font-bold text-[var(--text-secondary)]">题库刷题进度</div>
              <div className="mt-1 text-2xl font-extrabold">
                {overallStats.attempted}{' '}
                <span className="text-sm font-semibold text-[var(--text-secondary)]">/ {overallStats.total}</span>
              </div>
              <div className="mt-1 text-[11px] text-emerald-600 dark:text-emerald-300">
                已掌握 {overallStats.mastered} 题
              </div>
            </div>

            <div className="rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-panel)] p-4">
              <div className="text-[11px] font-bold text-[var(--text-secondary)]">单选 vs 多选正确率</div>
              <div className="mt-1 text-2xl font-extrabold">{overallStats.overallAcc}%</div>
              <div className="mt-1 text-[11px] text-[var(--text-secondary)]">
                单选 {overallStats.singleAcc}% · 多选 {overallStats.multiAcc}%
              </div>
            </div>

            <div className="rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-panel)] p-4">
              <div className="text-[11px] font-bold text-[var(--text-secondary)]">今日到期 FSRS</div>
              <div className="mt-1 text-2xl font-extrabold text-amber-600 dark:text-amber-300">
                {overallStats.due} 题
              </div>
              <button
                type="button"
                onClick={() => {
                  setStatusFilter('due');
                  onSwitchMode?.('review');
                }}
                className="mt-1 text-[11px] font-bold text-indigo-600 hover:underline dark:text-indigo-300"
              >
                去清空到期复习 →
              </button>
            </div>

            <div className="rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-panel)] p-4">
              <div className="text-[11px] font-bold text-[var(--text-secondary)]">当前错题本</div>
              <div className="mt-1 text-2xl font-extrabold text-rose-600 dark:text-rose-300">
                {overallStats.wrong} 题
              </div>
              <button
                type="button"
                onClick={() => {
                  setStatusFilter('wrong');
                  onSwitchMode?.('review');
                }}
                className="mt-1 text-[11px] font-bold text-rose-600 hover:underline dark:text-rose-300"
              >
                专攻错题队列 →
              </button>
            </div>
          </div>

          {/* Module Breakdown */}
          <section className="rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-panel)] p-4">
            <h3 className="mb-3 text-sm font-extrabold">📚 五大核心模块掌握度分布</h3>
            <div className="space-y-3">
              {overallStats.byModule
                .filter((m) => m.total > 0 || m.module !== '时政')
                .map((m) => {
                  const pct = m.total > 0 ? Math.round((m.attempted / m.total) * 100) : 0;
                  return (
                    <div
                      key={m.module}
                      className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-card)]/70 px-3.5 py-2.5 text-xs"
                    >
                      <div className="min-w-[180px] flex-1">
                        <div className="flex items-center gap-2">
                          <span className={`rounded-lg border px-2 py-0.5 text-[11px] font-extrabold ${MODULE_BADGE_CLS[m.module]}`}>
                            {m.module}
                          </span>
                          <span className="font-bold">
                            已刷 {m.attempted}/{m.total}
                          </span>
                          <span className="text-[11px] text-[var(--text-secondary)]">
                            正确率 {m.accuracy}% · 错 {m.wrong} · 到期 {m.due}
                          </span>
                        </div>
                        <div className="mt-2 h-1.5 w-full overflow-hidden rounded-full bg-[var(--border-subtle)]/70">
                          <div className="h-full rounded-full bg-rose-500 transition-all" style={{ width: `${pct}%` }} />
                        </div>
                      </div>
                      <div className="flex items-center gap-1.5">
                        <button
                          type="button"
                          onClick={() => {
                            setModuleFilter(m.module);
                            setChapterFilter('all');
                            setStatusFilter('all');
                            setActiveIndex(0);
                            onSwitchMode?.('practice');
                          }}
                          className="rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-panel)] px-2.5 py-1 font-bold hover:border-indigo-500"
                        >
                          刷本模块
                        </button>
                        {m.wrong > 0 && (
                          <button
                            type="button"
                            onClick={() => {
                              setModuleFilter(m.module);
                              setChapterFilter('all');
                              setStatusFilter('wrong');
                              setActiveIndex(0);
                              onSwitchMode?.('review');
                            }}
                            className="rounded-lg bg-rose-600/12 px-2.5 py-1 font-bold text-rose-700 hover:bg-rose-600/20 dark:text-rose-300"
                          >
                            专攻错题({m.wrong})
                          </button>
                        )}
                      </div>
                    </div>
                  );
                })}
            </div>
          </section>

          {/* Weak Chapters */}
          {overallStats.weakChapters.length > 0 && (
            <section className="rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-panel)] p-4">
              <h3 className="mb-3 text-sm font-extrabold">🎯 薄弱章节诊断（优先回看对应统编教材讲义）</h3>
              <div className="space-y-2 text-xs">
                {overallStats.weakChapters.map((wc) => (
                  <div
                    key={`${wc.module}-${wc.chapter}`}
                    className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-card)]/70 px-3.5 py-2.5"
                  >
                    <div className="flex items-center gap-2">
                      <span className={`rounded-md border px-1.5 py-0.5 text-[10px] font-bold ${MODULE_BADGE_CLS[wc.module]}`}>
                        {wc.module}
                      </span>
                      <span className="font-bold">{wc.chapter}</span>
                      <span className="text-[11px] text-[var(--text-secondary)]">
                        已刷 {wc.attempted}/{wc.total} · 正确率 {wc.accuracy}% · 错 {wc.wrong}
                      </span>
                    </div>
                    <div className="flex items-center gap-1.5">
                      <button
                        type="button"
                        onClick={() => onOpenVaultNote(wc.linkedNoteRel)}
                        className="rounded-lg border border-indigo-500/35 bg-indigo-500/10 px-2.5 py-1 font-bold text-indigo-700 hover:bg-indigo-500/20 dark:text-indigo-300"
                      >
                        📖 回看讲义
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          setModuleFilter(wc.module);
                          setChapterFilter(wc.chapter);
                          setStatusFilter('all');
                          setActiveIndex(0);
                          onSwitchMode?.('practice');
                        }}
                        className="rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-panel)] px-2.5 py-1 font-bold hover:border-rose-500"
                      >
                        ✍️ 重刷本章
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            </section>
          )}
        </div>
      </main>
    );
  }

  // ==================== 50-POINT TIMED MOCK EXAM VIEW ====================
  if (mockActive && mockPaper) {
    const mq = mockPaper.questions[mockIndex] || mockPaper.questions[0];
    const mqSel = mq ? mockAnswers[mq.id] || [] : [];
    const mqGrade = mq && mockSubmitted ? gradePoliticsQuestion(mq, mqSel) : null;
    const answeredCount = mockPaper.questions.filter((q) => (mockAnswers[q.id]?.length || 0) > 0).length;

    const toggleMockOpt = (letter: OptionLetter) => {
      if (!mq || mockSubmitted) return;
      if (mq.kind === 'single') {
        setMockAnswers((prev) => ({ ...prev, [mq.id]: [letter] }));
      } else {
        setMockAnswers((prev) => {
          const cur = prev[mq.id] || [];
          const next = cur.includes(letter)
            ? cur.filter((l) => l !== letter)
            : OPTION_LETTERS.filter((l) => l === letter || cur.includes(l));
          return { ...prev, [mq.id]: next };
        });
      }
    };

    return (
      <div data-testid="politics-mock-view" className="flex flex-1 flex-col overflow-hidden bg-[var(--bg-app)]">
        {/* Top Mock Bar */}
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[var(--border-subtle)] bg-[var(--bg-panel)] px-5 py-2.5 text-xs">
          <div className="flex items-center gap-2.5">
            <button
              type="button"
              onClick={() => setMockActive(false)}
              className="inline-flex items-center gap-1 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-card)] px-3 py-1.5 font-bold hover:border-rose-500"
            >
              <ChevronLeft className="h-3.5 w-3.5" /> 退出模拟考
            </button>
            <span className="font-extrabold">
              ⏱️ 50 分全真客观题模考（{mockPaper.singleCount}单 + {mockPaper.multiCount}多 · 已答 {answeredCount}/
              {mockPaper.questions.length}）
            </span>
          </div>

          <div className="flex items-center gap-2">
            <span
              className={`inline-flex items-center gap-1 rounded-xl px-3 py-1.5 font-mono font-extrabold ${
                mockRemainingSec < 300
                  ? 'bg-rose-600 text-white'
                  : 'border border-[var(--border-subtle)] bg-[var(--bg-card)]'
              }`}
            >
              <Clock className="h-3.5 w-3.5" />
              {formatCountdown(mockRemainingSec)}
            </span>
            {!mockSubmitted ? (
              <button
                type="button"
                onClick={() => setMockSubmitted(true)}
                className="rounded-xl bg-rose-600 px-4 py-1.5 font-extrabold text-white hover:bg-rose-700"
              >
                交卷批改
              </button>
            ) : (
              <button
                type="button"
                onClick={startMockExam}
                className="inline-flex items-center gap-1 rounded-xl bg-indigo-600 px-3.5 py-1.5 font-bold text-white hover:bg-indigo-700"
              >
                <RotateCcw className="h-3.5 w-3.5" /> 再来一套
              </button>
            )}
          </div>
        </div>

        <div className="ipad-scroll flex-1 px-3 py-3 sm:px-4">
          <div className="w-full space-y-3">
            {/* Mock Score Report */}
            {mockSubmitted && mockSummary && (
              <div
                data-testid="politics-mock-report"
                className="space-y-3 rounded-2xl border border-rose-500/35 bg-[var(--bg-panel)] p-4 shadow-2xs"
              >
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <div>
                    <div className="text-xs font-bold text-[var(--text-secondary)]">模拟考客观题总得分</div>
                    <div className="mt-0.5 text-2xl font-extrabold text-rose-600 dark:text-rose-300">
                      {mockSummary.totalScore} / {mockPaper.maxScore} 分
                      <span className="ml-2 text-xs font-semibold text-[var(--text-secondary)]">
                        （单选 {mockSummary.singleRight}/{mockPaper.singleCount} 题 · {mockSummary.singleScore}分；多选{' '}
                        {mockSummary.multiRight}/{mockPaper.multiCount} 题 · {mockSummary.multiScore}分）
                      </span>
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => void handleSyncMockWrongsToFsrs()}
                    className="rounded-xl bg-indigo-600 px-3.5 py-2 text-xs font-extrabold text-white hover:bg-indigo-700"
                  >
                    🔁 同步全卷错题到 FSRS 复习队列
                  </button>
                </div>
                {mockSyncBanner && (
                  <div className="rounded-xl border border-emerald-500/35 bg-emerald-500/10 px-3 py-2 text-xs font-semibold text-emerald-800 dark:text-emerald-200">
                    {mockSyncBanner}
                  </div>
                )}
              </div>
            )}

            {/* Question Palette */}
            <div className="flex flex-wrap gap-1.5 rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-panel)] p-3">
              {mockPaper.questions.map((q, idx) => {
                const answered = (mockAnswers[q.id]?.length || 0) > 0;
                const isActive = idx === mockIndex;
                const g = mockSubmitted ? gradePoliticsQuestion(q, mockAnswers[q.id] || []) : null;
                let cls = 'border-[var(--border-subtle)] bg-[var(--bg-card)] text-[var(--text-secondary)]';
                if (g) {
                  cls = g.correct
                    ? 'border-emerald-500/40 bg-emerald-500/15 text-emerald-800 dark:text-emerald-200'
                    : 'border-rose-500/40 bg-rose-500/15 text-rose-700 dark:text-rose-300';
                } else if (answered) {
                  cls = 'border-indigo-500/50 bg-indigo-500/15 text-indigo-700 dark:text-indigo-200';
                }
                return (
                  <button
                    key={q.id}
                    type="button"
                    onClick={() => setMockIndex(idx)}
                    className={`h-7 min-w-[30px] rounded-lg border px-1.5 font-mono text-[11px] font-bold transition-all ${cls} ${
                      isActive ? 'ring-2 ring-indigo-500' : ''
                    }`}
                    title={`${q.kind === 'single' ? '单选' : '多选'} · ${q.module}`}
                  >
                    {idx + 1}
                  </button>
                );
              })}
            </div>

            {/* Mock Question Card */}
            {mq && (
              <div className="space-y-4 rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-panel)] p-5 shadow-2xs">
                <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="rounded-lg bg-stone-500/12 px-2 py-0.5 font-mono font-extrabold">
                      第 {mockIndex + 1} / {mockPaper.questions.length} 题
                    </span>
                    <span className={`rounded-lg border px-2 py-0.5 font-extrabold ${MODULE_BADGE_CLS[mq.module]}`}>
                      {mq.module}
                    </span>
                    <span
                      className={`rounded-lg px-2 py-0.5 font-extrabold ${
                        mq.kind === 'multi'
                          ? 'bg-rose-600/15 text-rose-700 dark:text-rose-300'
                          : 'bg-blue-600/15 text-blue-700 dark:text-blue-300'
                      }`}
                    >
                      {mq.kind === 'multi' ? '多项选择题 · 2分（少选/多选/错选 0 分）' : '单项选择题 · 1分'}
                    </span>
                  </div>
                  <span className="text-[11px] text-[var(--text-secondary)]">{mq.chapter}</span>
                </div>

                <div className="text-[15px] font-bold leading-relaxed">{mq.stem}</div>

                <div className="space-y-2">
                  {OPTION_LETTERS.map((letter) => {
                    const isSelected = mqSel.includes(letter);
                    const isAns = mq.answer.includes(letter);
                    let cls =
                      'border-[var(--border-subtle)] bg-[var(--bg-card)]/85 hover:border-indigo-500';
                    if (mockSubmitted && mqGrade) {
                      if (isAns && isSelected) {
                        cls = 'border-emerald-500 bg-emerald-500/12 text-emerald-900 dark:text-emerald-100';
                      } else if (isAns && !isSelected) {
                        cls = 'border-amber-500 bg-amber-500/12 text-amber-900 dark:text-amber-100';
                      } else if (!isAns && isSelected) {
                        cls = 'border-rose-500 bg-rose-500/12 text-rose-900 dark:text-rose-100';
                      }
                    } else if (isSelected) {
                      cls = 'border-indigo-600 bg-indigo-600/12 font-bold';
                    }
                    return (
                      <button
                        key={letter}
                        type="button"
                        disabled={mockSubmitted}
                        onClick={() => toggleMockOpt(letter)}
                        className={`flex w-full items-start gap-3 rounded-xl border px-3.5 py-2.5 text-left text-sm transition-all ${cls}`}
                      >
                        <span className="mt-0.5 flex h-6 w-6 shrink-0 items-center justify-center rounded-lg border border-current/25 font-mono text-xs font-extrabold">
                          {letter}
                        </span>
                        <span className="flex-1 leading-relaxed">{mq.options[letter]}</span>
                      </button>
                    );
                  })}
                </div>

                {mockSubmitted && mqGrade && (
                  <div className="space-y-2 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-card)] p-3.5 text-xs">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <span
                        className={`font-extrabold ${
                          mqGrade.correct ? 'text-emerald-700 dark:text-emerald-300' : 'text-rose-700 dark:text-rose-300'
                        }`}
                      >
                        {mqGrade.correct
                          ? `✓ 回答正确（+${mqGrade.score} 分）`
                          : `✗ 回答错误（0 分） · 正确答案：${mqGrade.answer.join('')}`}
                        {!mqGrade.correct && mqGrade.missedOptions.length > 0 && ` · 漏选：${mqGrade.missedOptions.join('')}`}
                        {!mqGrade.correct && mqGrade.extraOptions.length > 0 && ` · 误选：${mqGrade.extraOptions.join('')}`}
                      </span>
                      <button
                        type="button"
                        onClick={() => setDrawerNoteRel(mq.linkedNoteRel)}
                        className="rounded-lg border border-indigo-500/35 bg-indigo-500/10 px-2.5 py-1 font-bold text-indigo-700 hover:bg-indigo-500/20 dark:text-indigo-300"
                      >
                        📖 查看对应讲义
                      </button>
                    </div>
                    <div className="whitespace-pre-wrap leading-relaxed text-[var(--text-secondary)]">{mq.analysis}</div>
                  </div>
                )}

                <div className="flex items-center justify-between pt-1">
                  <button
                    type="button"
                    disabled={mockIndex === 0}
                    onClick={() => setMockIndex((i) => Math.max(0, i - 1))}
                    className="inline-flex items-center gap-1 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-card)] px-3.5 py-1.5 text-xs font-bold disabled:opacity-40"
                  >
                    <ChevronLeft className="h-3.5 w-3.5" /> 上一题
                  </button>
                  <button
                    type="button"
                    disabled={mockIndex + 1 >= mockPaper.questions.length}
                    onClick={() => setMockIndex((i) => Math.min(mockPaper.questions.length - 1, i + 1))}
                    className="inline-flex items-center gap-1 rounded-xl bg-indigo-600 px-3.5 py-1.5 text-xs font-bold text-white disabled:opacity-40"
                  >
                    下一题 <ChevronRight className="h-3.5 w-3.5" />
                  </button>
                </div>
              </div>
            )}
          </div>
        </div>

        {/* Slide-over Lecture Drawer */}
        {drawerNoteRel && (
          <div className="fixed inset-0 z-50 flex justify-end bg-black/45 backdrop-blur-[1px]" onClick={() => setDrawerNoteRel(null)}>
            <div
              onClick={(e) => e.stopPropagation()}
              className="flex h-full w-full max-w-2xl flex-col border-l border-[var(--border-subtle)] bg-[var(--bg-app)] shadow-2xl"
            >
              <Suspense fallback={<div className="p-6 text-xs">加载讲义中…</div>}>
                <VaultNotesWorkspace
                  subject="politics"
                  compact
                  initialNotePath={drawerNoteRel}
                  onCloseDrawer={() => setDrawerNoteRel(null)}
                />
              </Suspense>
            </div>
          </div>
        )}
      </div>
    );
  }

  // ==================== PRACTICE / REVIEW VIEW ====================
  return (
    <div data-testid="politics-practice-workspace" className="relative flex flex-1 flex-col overflow-hidden bg-[var(--bg-app)]">
      {/* Top Slim Collapsible Filter & Tools Bar */}
      <div className="border-b border-[var(--border-subtle)] bg-[var(--bg-panel)] px-3 py-1.5">
        <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
          <div className="flex flex-wrap items-center gap-1.5">
            <button
              type="button"
              data-testid="politics-filters-toggle"
              onClick={() => setShowFilters((v) => !v)}
              className={`ui-press inline-flex items-center gap-1 rounded-lg border px-2.5 py-1 font-bold ${
                showFilters
                  ? 'border-indigo-500 bg-indigo-600 text-white'
                  : 'border-[var(--border-subtle)] bg-[var(--bg-card)] hover:border-indigo-500/60'
              }`}
            >
              <SlidersHorizontal className="h-3.5 w-3.5" />
              <span>筛选与搜索 ▾</span>
            </button>

            <span className="num-tabular rounded-lg bg-[var(--bg-card)] px-2 py-1 text-[11px] font-bold text-[var(--text-secondary)]">
              {moduleFilter === 'all' ? '全模块' : moduleFilter} · {filteredQuestions.length} 题
            </span>

            <div className="flex items-center rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-card)] p-0.5 text-[11px] font-semibold">
              {(
                [
                  ['all', '全部'],
                  ['review_queue', `待复习 ${reviewQueueCount}`],
                  ['wrong', `错题 ${overallStats.wrong}`],
                ] as const
              ).map(([st, lbl]) => (
                <button
                  key={st}
                  type="button"
                  data-testid={`politics-status-${st}`}
                  onClick={() => {
                    setStatusFilter(st);
                    setActiveIndex(0);
                  }}
                  className={`rounded-md px-2 py-0.5 ${
                    statusFilter === st ? 'bg-amber-600 font-bold text-white' : 'text-[var(--text-secondary)]'
                  }`}
                >
                  {lbl}
                </button>
              ))}
            </div>
          </div>

          {/* Right action buttons */}
          <div className="flex flex-wrap items-center gap-1.5 text-xs">
            <button
              type="button"
              data-testid="politics-mock-btn"
              onClick={startMockExam}
              className="ui-press inline-flex items-center gap-1 rounded-lg bg-rose-600 px-2.5 py-1 font-extrabold text-white shadow-2xs hover:bg-rose-700"
            >
              <Timer className="h-3.5 w-3.5" />
              <span>50分模拟考</span>
            </button>
            <button
              type="button"
              data-testid="politics-import-btn"
              onClick={() => setShowImportModal(true)}
              className="ui-press inline-flex items-center gap-1 rounded-lg border border-indigo-500/35 bg-indigo-500/10 px-2.5 py-1 font-bold text-indigo-700 hover:bg-indigo-500/20 dark:text-indigo-300"
            >
              <FileUp className="h-3.5 w-3.5" />
              <span>导入{(customQuestions?.length || 0) > 0 ? ` (${customQuestions?.length})` : ''}</span>
            </button>
          </div>
        </div>

        {showFilters && (
          <div className="mt-2 space-y-2 border-t border-[var(--border-subtle)] pt-2">
            {/* Module filter pills */}
            <div className="flex flex-wrap items-center gap-1.5 text-xs font-bold">
              <button
                type="button"
                onClick={() => {
                  setModuleFilter('all');
                  setChapterFilter('all');
                  setActiveIndex(0);
                }}
                className={`rounded-lg px-2.5 py-1 transition-colors ${
                  moduleFilter === 'all'
                    ? 'bg-rose-600 text-white'
                    : 'border border-[var(--border-subtle)] bg-[var(--bg-card)] hover:border-rose-500'
                }`}
              >
                全部 ({allQuestions.length})
              </button>
              {POLITICS_MODULES.map((m) => {
                const cnt = allQuestions.filter((q) => q.module === m).length;
                if (cnt === 0 && m === '时政') return null;
                return (
                  <button
                    key={m}
                    type="button"
                    onClick={() => {
                      setModuleFilter(m);
                      setChapterFilter('all');
                      setActiveIndex(0);
                    }}
                    className={`rounded-lg px-2.5 py-1 transition-colors ${
                      moduleFilter === m
                        ? 'bg-rose-600 text-white'
                        : 'border border-[var(--border-subtle)] bg-[var(--bg-card)] hover:border-rose-500'
                    }`}
                  >
                    {m} ({cnt})
                  </button>
                );
              })}
            </div>

            {/* Second filter row: Kind + Source + Status + Chapter + Search */}
            <div className="flex flex-wrap items-center gap-2 text-[11px] font-semibold">
              <div className="flex items-center rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-card)] p-0.5">
                {(
                  [
                    ['all', '全题型'],
                    ['single', '单选 1分'],
                    ['multi', '多选 2分'],
                  ] as const
                ).map(([k, lbl]) => (
                  <button
                    key={k}
                    type="button"
                    onClick={() => {
                      setKindFilter(k);
                      setActiveIndex(0);
                    }}
                    className={`rounded-md px-2 py-0.5 ${
                      kindFilter === k ? 'bg-indigo-600 font-bold text-white' : 'text-[var(--text-secondary)]'
                    }`}
                  >
                    {lbl}
                  </button>
                ))}
              </div>

              <div className="flex items-center rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-card)] p-0.5">
                {(
                  [
                    ['all', '全部来源'],
                    ['real', '🏆 核心考案真题'],
                    ['core', '📚 核心母题'],
                  ] as const
                ).map(([src, lbl]) => (
                  <button
                    key={src}
                    type="button"
                    data-testid={`politics-src-${src}`}
                    onClick={() => {
                      setSourceFilter(src);
                      setActiveIndex(0);
                    }}
                    className={`rounded-md px-2 py-0.5 ${
                      sourceFilter === src ? 'bg-rose-600 font-bold text-white' : 'text-[var(--text-secondary)]'
                    }`}
                  >
                    {lbl}
                  </button>
                ))}
              </div>

              <div className="flex flex-wrap items-center rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-card)] p-0.5">
                {(
                  [
                    ['todo', '未刷'],
                    ['due', `到期 ${overallStats.due}`],
                    ['mastered', `已掌握 ${overallStats.mastered}`],
                  ] as const
                ).map(([st, lbl]) => (
                  <button
                    key={st}
                    type="button"
                    data-testid={`politics-status-${st}`}
                    onClick={() => {
                      setStatusFilter(st);
                      setActiveIndex(0);
                    }}
                    className={`rounded-md px-2 py-0.5 ${
                      statusFilter === st ? 'bg-amber-600 font-bold text-white' : 'text-[var(--text-secondary)]'
                    }`}
                  >
                    {lbl}
                  </button>
                ))}
              </div>

              {availableChapters.length > 0 && (
                <select
                  value={chapterFilter}
                  onChange={(e) => {
                    setChapterFilter(e.target.value);
                    setActiveIndex(0);
                  }}
                  className="max-w-[200px] rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-card)] px-2 py-1 text-[11px] outline-none"
                >
                  <option value="all">全部章节</option>
                  {availableChapters.map((c) => (
                    <option key={c} value={c}>
                      {c}
                    </option>
                  ))}
                </select>
              )}

              <div className="flex min-w-[140px] flex-1 items-center gap-1.5 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-card)] px-2.5 py-1">
                <Search className="h-3 w-3 text-[var(--text-secondary)]" />
                <input
                  type="text"
                  value={searchQuery}
                  onChange={(e) => {
                    setSearchQuery(e.target.value);
                    setActiveIndex(0);
                  }}
                  placeholder="搜题干、帽子词、选项或解析…"
                  className="w-full bg-transparent text-[11px] outline-none"
                />
                {searchQuery && (
                  <button type="button" onClick={() => setSearchQuery('')}>
                    <X className="h-3 w-3" />
                  </button>
                )}
              </div>
            </div>
          </div>
        )}
      </div>

      {/* Main Card Area (100% Full Width) */}
      <div className="ipad-scroll flex-1 px-2.5 py-2 sm:px-4">
        <div className="w-full space-y-3">
          {!currentQuestion ? (
            <div className="rounded-3xl border border-[var(--border-subtle)] bg-[var(--bg-panel)] p-8 text-center text-xs">
              <Sparkles className="mx-auto h-8 w-8 text-emerald-500" />
              <div className="mt-2 text-sm font-extrabold">
                {statusFilter === 'review_queue'
                  ? '今日待复习与错题已全部清空！'
                  : statusFilter === 'due'
                  ? '今日到期政治 FSRS 复习题已全部清空！'
                  : statusFilter === 'wrong'
                  ? '当前条件下暂无错题！'
                  : '当前筛选条件下暂无题目'}
              </div>
              <p className="mt-1 text-[var(--text-secondary)]">
                你可以切回「全部」继续刷核心母题，或点击右上角「50分模拟考」/「导入题库」。
              </p>
              <div className="mt-4 flex flex-wrap justify-center gap-2">
                <button
                  type="button"
                  onClick={() => {
                    setStatusFilter('all');
                    setModuleFilter('all');
                    setChapterFilter('all');
                    setKindFilter('all');
                    setSourceFilter('all');
                    setSearchQuery('');
                  }}
                  className="rounded-xl bg-indigo-600 px-4 py-2 font-bold text-white hover:bg-indigo-700"
                >
                  显示全部 {allQuestions.length} 题
                </button>
                <button
                  type="button"
                  onClick={startMockExam}
                  className="rounded-xl border border-rose-500/40 bg-rose-500/10 px-4 py-2 font-bold text-rose-700 dark:text-rose-300"
                >
                  <Play className="mr-1 inline h-3.5 w-3.5" />
                  进入 50 分模拟考
                </button>
              </div>
            </div>
          ) : (
            <div
              data-testid="politics-question-card"
              className="ui-card space-y-4 rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-panel)] p-5 sm:p-6"
            >
              {/* Meta Header */}
              <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                <div className="flex flex-wrap items-center gap-1.5">
                  <span className={`rounded-lg border px-2 py-0.5 font-extrabold ${MODULE_BADGE_CLS[currentQuestion.module]}`}>
                    {currentQuestion.module}
                  </span>
                  <span
                    className={`rounded-lg px-2 py-0.5 font-extrabold ${
                      currentQuestion.kind === 'multi'
                        ? 'bg-rose-600/15 text-rose-700 dark:text-rose-300'
                        : 'bg-blue-600/15 text-blue-700 dark:text-blue-300'
                    }`}
                  >
                    {currentQuestion.kind === 'multi' ? '多选题 · 2分（少/多/错 0分）' : '单选题 · 1分'}
                  </span>
                  <span className="rounded-lg bg-[var(--bg-card)] px-2 py-0.5 font-semibold text-[var(--text-secondary)]">
                    {currentQuestion.chapter}
                  </span>
                  {currentQuestion.tags?.slice(0, 3).map((t) => (
                    <span
                      key={t}
                      className="rounded-md bg-amber-500/12 px-1.5 py-0.5 text-[10px] font-bold text-amber-800 dark:text-amber-300"
                    >
                      #{t}
                    </span>
                  ))}
                </div>

                <div className="flex items-center gap-2 font-mono text-[11px] text-[var(--text-secondary)]">
                  {currentProgress && (
                    <span className="rounded-md bg-[var(--bg-card)] px-2 py-0.5 font-sans font-bold">
                      熟练度 {currentProgress.proficiency}% · 刷 {currentProgress.attempts} 次
                    </span>
                  )}
                  <button
                    type="button"
                    data-testid="politics-palette-toggle"
                    title="展开/收起题号速跳面板"
                    onClick={() => setShowPalette((v) => !v)}
                    className={`ui-press num-tabular rounded-lg border px-2.5 py-0.5 font-mono text-[11px] font-bold ${
                      showPalette
                        ? 'border-indigo-500 bg-indigo-600 text-white'
                        : 'border-[var(--border-subtle)] bg-[var(--bg-card)] text-[var(--text-primary)] hover:border-indigo-500'
                    }`}
                  >
                    {safeIndex + 1} / {filteredQuestions.length} ▾
                  </button>
                </div>
              </div>

              {showPalette && (
                <div
                  data-testid="politics-question-palette"
                  className="max-h-44 overflow-y-auto rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-card)] p-2.5"
                >
                  <div className="mb-1.5 flex items-center justify-between text-[11px] font-bold text-[var(--text-secondary)]">
                    <span>快速跳题（共 {filteredQuestions.length} 题）</span>
                    <span>蓝=当前 · 红=错题 · 绿=已掌握</span>
                  </div>
                  <div className="grid grid-cols-8 gap-1.5 sm:grid-cols-12">
                    {filteredQuestions.map((qItem, idx) => {
                      const p = progressMap.get(qItem.id);
                      const isCur = idx === safeIndex;
                      const isWrg = Boolean(p && p.wrongCount > 0 && !p.lastCorrect);
                      const isOk = Boolean(p && p.attempts > 0 && p.lastCorrect);
                      const pillCls = isCur
                        ? 'border-indigo-600 bg-indigo-600 text-white'
                        : isWrg
                        ? 'border-rose-500/45 bg-rose-500/12 text-rose-700 dark:text-rose-300'
                        : isOk
                        ? 'border-emerald-500/45 bg-emerald-500/12 text-emerald-700 dark:text-emerald-300'
                        : 'border-[var(--border-subtle)] bg-[var(--bg-panel)] text-[var(--text-secondary)] hover:border-indigo-400';
                      return (
                        <button
                          key={qItem.id}
                          type="button"
                          data-testid={`politics-palette-item-${idx + 1}`}
                          onClick={() => {
                            setActiveIndex(idx);
                            setShowPalette(false);
                          }}
                          className={`rounded-lg border py-1 font-mono text-[11px] font-bold transition-colors ${pillCls}`}
                        >
                          {idx + 1}
                        </button>
                      );
                    })}
                  </div>
                </div>
              )}

              {/* Question Stem */}
              <div className="text-[16px] font-bold leading-relaxed tracking-[0.01em]">{currentQuestion.stem}</div>

              {/* Options */}
              <div className="space-y-2.5">
                {OPTION_LETTERS.map((letter) => {
                  const isSelected = selectedOpts.includes(letter);
                  const isAnswer = currentQuestion.answer.includes(letter);
                  let cls =
                    'border-[var(--border-subtle)] bg-[var(--bg-card)]/90 hover:border-indigo-500 active:scale-[0.995]';
                  let badgeCls = 'border-[var(--border-subtle)] bg-[var(--bg-panel)]';

                  if (gradeResult) {
                    if (isAnswer && isSelected) {
                      cls = 'border-emerald-500 bg-emerald-500/12 text-emerald-900 dark:text-emerald-100';
                      badgeCls = 'border-emerald-600 bg-emerald-600 text-white';
                    } else if (isAnswer && !isSelected) {
                      cls = 'border-amber-500 bg-amber-500/12 text-amber-900 dark:text-amber-100';
                      badgeCls = 'border-amber-600 bg-amber-600 text-white';
                    } else if (!isAnswer && isSelected) {
                      cls = 'border-rose-500 bg-rose-500/12 text-rose-900 dark:text-rose-100';
                      badgeCls = 'border-rose-600 bg-rose-600 text-white';
                    } else {
                      cls = 'border-[var(--border-subtle)] bg-[var(--bg-card)]/45 opacity-75';
                    }
                  } else if (isSelected) {
                    cls = 'border-indigo-600 bg-indigo-600/12 font-semibold';
                    badgeCls = 'border-indigo-600 bg-indigo-600 text-white';
                  }

                  return (
                    <button
                      key={letter}
                      type="button"
                      data-testid={`politics-opt-${letter}`}
                      disabled={Boolean(gradeResult)}
                      onClick={() => handleToggleOption(letter)}
                      className={`ui-press flex w-full items-start gap-3 rounded-2xl border px-4 py-3 text-left text-sm transition-colors ${cls}`}
                    >
                      <span
                        className={`mt-0.5 flex h-6 w-6 shrink-0 items-center justify-center rounded-lg border font-mono text-xs font-extrabold ${badgeCls}`}
                      >
                        {letter}
                      </span>
                      <span className="flex-1 leading-relaxed">{currentQuestion.options[letter]}</span>
                    </button>
                  );
                })}
              </div>

              {/* Multi-choice Submit Button */}
              {!gradeResult && currentQuestion.kind === 'multi' && (
                <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
                  <span className="text-[11px] text-[var(--text-secondary)]">
                    已选：{selectedOpts.length > 0 ? selectedOpts.join('、') : '未选择（点击选项多选，支持键盘 A-D / Enter 提交）'}
                  </span>
                  <button
                    type="button"
                    data-testid="politics-submit-btn"
                    disabled={selectedOpts.length === 0}
                    onClick={() => void handleSubmitCurrent()}
                    className="rounded-xl bg-indigo-600 px-5 py-2 text-xs font-extrabold text-white shadow-2xs hover:bg-indigo-700 disabled:opacity-40"
                  >
                    提交核对（2分题 · Enter）
                  </button>
                </div>
              )}

              {/* Grading Result & Deep Analysis */}
              {gradeResult && (
                <div data-testid="politics-grade-result" className="space-y-3 pt-1">
                  <div
                    className={`flex flex-wrap items-center justify-between gap-2 rounded-2xl border px-4 py-3 text-xs font-bold ${
                      gradeResult.correct
                        ? 'border-emerald-500/40 bg-emerald-500/12 text-emerald-800 dark:text-emerald-200'
                        : 'border-rose-500/40 bg-rose-500/12 text-rose-800 dark:text-rose-200'
                    }`}
                  >
                    <div className="flex flex-wrap items-center gap-2">
                      {gradeResult.correct ? (
                        <CheckCircle2 className="h-4 w-4 text-emerald-600" />
                      ) : (
                        <XCircle className="h-4 w-4 text-rose-600" />
                      )}
                      <span>
                        {gradeResult.correct
                          ? `回答正确！+${gradeResult.score} 分`
                          : `回答有误（0 分）· 正确答案：${gradeResult.answer.join('')}`}
                      </span>
                      {!gradeResult.correct && gradeResult.missedOptions.length > 0 && (
                        <span className="rounded-md bg-amber-500/20 px-2 py-0.5 text-[11px] text-amber-900 dark:text-amber-200">
                          漏选：{gradeResult.missedOptions.join('、')}
                        </span>
                      )}
                      {!gradeResult.correct && gradeResult.extraOptions.length > 0 && (
                        <span className="rounded-md bg-rose-600/20 px-2 py-0.5 text-[11px]">
                          误选：{gradeResult.extraOptions.join('、')}
                        </span>
                      )}
                    </div>

                    <div className="flex flex-wrap items-center gap-1.5">
                      <button
                        type="button"
                        data-testid="politics-retry-btn"
                        onClick={handleResetCurrentCard}
                        className="inline-flex items-center gap-1 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-panel)] px-2.5 py-1 text-[11px] font-bold hover:border-amber-500"
                      >
                        <RotateCcw className="h-3 w-3" />
                        <span>重刷本题</span>
                      </button>
                      <button
                        type="button"
                        data-testid="politics-open-drawer-note"
                        onClick={() => setDrawerNoteRel(currentQuestion.linkedNoteRel)}
                        className="inline-flex items-center gap-1 rounded-xl border border-indigo-500/40 bg-[var(--bg-panel)] px-2.5 py-1 text-[11px] font-extrabold text-indigo-700 hover:border-indigo-500 dark:text-indigo-300"
                      >
                        <BookOpen className="h-3.5 w-3.5" />
                        <span>侧滑看讲义</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => onOpenVaultNote(currentQuestion.linkedNoteRel)}
                        className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-panel)] px-2.5 py-1 text-[11px] font-bold hover:border-indigo-500"
                      >
                        全屏笔记 →
                      </button>
                    </div>
                  </div>

                  {/* Per-option distractor analysis */}
                  <div className="rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-card)]/90 p-4 text-xs leading-relaxed">
                    <div className="mb-1.5 flex items-center justify-between font-extrabold">
                      <span>📌 逐项深度解析与干扰项拆解</span>
                      <span className="text-[11px] font-normal text-[var(--text-secondary)]">
                        来源：{currentQuestion.source}
                      </span>
                    </div>
                    <div className="whitespace-pre-wrap text-[13px] leading-relaxed text-[var(--text-primary)]">
                      {currentQuestion.analysis}
                    </div>
                  </div>

                  {/* FSRS-5 Feedback + Error Chips */}
                  <div className="space-y-2.5 rounded-2xl border border-indigo-500/25 bg-[var(--bg-card)]/70 p-3.5 text-xs">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <span className="font-extrabold">🔁 FSRS-5 记忆强化评分（可微调间隔 & 标错因）</span>
                      {rateNotice && (
                        <span className="text-[11px] font-semibold text-emerald-700 dark:text-emerald-300">
                          {rateNotice}
                        </span>
                      )}
                    </div>

                    <div className="flex flex-wrap items-center gap-1.5 text-[11px]">
                      <span className="font-bold text-[var(--text-secondary)]">错因标记：</span>
                      {POLITICS_ERROR_CHIPS.map((tag) => {
                        const active = selectedErrorTags.includes(tag);
                        return (
                          <button
                            key={tag}
                            type="button"
                            onClick={() =>
                              setSelectedErrorTags((prev) =>
                                prev.includes(tag) ? prev.filter((x) => x !== tag) : [...prev, tag]
                              )
                            }
                            className={`rounded-lg px-2 py-0.5 font-semibold ${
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

                    <div className="grid grid-cols-5 gap-2">
                      {FSRS_RATINGS.map((r) => (
                        <button
                          key={r}
                          type="button"
                          onClick={() => void handleManualRate(r)}
                          className={`flex flex-col items-center rounded-xl py-1.5 text-xs font-bold shadow-2xs active:scale-95 ${RATING_BTN_STYLE[r].cls}`}
                        >
                          <span>{r}</span>
                          <span className="text-[10px] font-normal opacity-85">{RATING_BTN_STYLE[r].hint}</span>
                        </button>
                      ))}
                    </div>
                  </div>

                  {/* DeepSeek AI Tutor Follow-up */}
                  <div className="rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-card)]/80 p-3.5 text-xs">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <button
                        type="button"
                        onClick={() => setShowAiPanel((v) => !v)}
                        className="inline-flex items-center gap-1.5 font-extrabold text-indigo-700 dark:text-indigo-300"
                      >
                        <Bot className="h-4 w-4" />
                        <span>🤖 DeepSeek 政治助教追问（辨析帽子词 / 干扰项拆解）</span>
                      </button>
                      <div className="flex flex-wrap gap-1.5">
                        {(['为什么干扰项错了？', '总结本题帽子口诀', '教材原文依据是什么？'] as const).map((q) => (
                          <button
                            key={q}
                            type="button"
                            disabled={aiStreaming}
                            onClick={() => void handleAskAi(q)}
                            className="rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-panel)] px-2 py-0.5 text-[11px] font-semibold hover:border-indigo-500"
                          >
                            {q}
                          </button>
                        ))}
                      </div>
                    </div>

                    {showAiPanel && (
                      <div className="mt-3 space-y-2.5 border-t border-[var(--border-subtle)] pt-3">
                        {aiError && (
                          <div className="rounded-xl border border-rose-500/35 bg-rose-500/10 px-3 py-2 text-rose-700 dark:text-rose-300">
                            {aiError}
                          </div>
                        )}
                        {aiMessages.map((m, i) => (
                          <div
                            key={i}
                            className={`rounded-xl px-3 py-2 leading-relaxed ${
                              m.role === 'user'
                                ? 'ml-8 bg-indigo-600/12 font-semibold'
                                : 'mr-4 border border-[var(--border-subtle)] bg-[var(--bg-panel)] whitespace-pre-wrap'
                            }`}
                          >
                            {m.content || (aiStreaming && i === aiMessages.length - 1 ? '正在思考…' : '')}
                          </div>
                        ))}
                        <div className="flex items-center gap-2">
                          <input
                            type="text"
                            value={aiInput}
                            onChange={(e) => setAiInput(e.target.value)}
                            onKeyDown={(e) => {
                              if (e.key === 'Enter' && aiInput.trim()) {
                                void handleAskAi(aiInput);
                              }
                            }}
                            placeholder="追问任意选项为什么错、或对比容易混淆的两个概念…"
                            className="flex-1 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-panel)] px-3 py-1.5 text-xs outline-none focus:border-indigo-500"
                          />
                          {aiStreaming ? (
                            <button
                              type="button"
                              onClick={() => aiAbortRef.current?.abort()}
                              className="inline-flex items-center gap-1 rounded-xl bg-rose-600 px-3 py-1.5 font-bold text-white"
                            >
                              <Square className="h-3 w-3" /> 停止
                            </button>
                          ) : (
                            <button
                              type="button"
                              disabled={!aiInput.trim()}
                              onClick={() => void handleAskAi(aiInput)}
                              className="inline-flex items-center gap-1 rounded-xl bg-indigo-600 px-3 py-1.5 font-bold text-white disabled:opacity-40"
                            >
                              <Send className="h-3 w-3" /> 发送
                            </button>
                          )}
                        </div>
                      </div>
                    )}
                  </div>
                </div>
              )}

              {/* Prev / Next Navigation Footer */}
              <div className="flex flex-wrap items-center justify-between gap-2 border-t border-[var(--border-subtle)] pt-3 text-xs">
                <button
                  type="button"
                  disabled={safeIndex === 0}
                  onClick={() => setActiveIndex((i) => Math.max(0, i - 1))}
                  className="inline-flex items-center gap-1 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-card)] px-3.5 py-2 font-bold disabled:opacity-40"
                >
                  <ChevronLeft className="h-3.5 w-3.5" /> 上一题 (←)
                </button>
                <div className="flex items-center gap-1.5 text-[11px] text-[var(--text-secondary)]">
                  <Flame className="h-3.5 w-3.5 text-amber-500" />
                  <span>快捷键：A-D 选答案 · Enter 核对/下一题</span>
                </div>
                <button
                  type="button"
                  disabled={safeIndex + 1 >= filteredQuestions.length}
                  onClick={() => setActiveIndex((i) => Math.min(filteredQuestions.length - 1, i + 1))}
                  className="inline-flex items-center gap-1 rounded-xl bg-indigo-600 px-4 py-2 font-extrabold text-white hover:bg-indigo-700 disabled:opacity-40"
                >
                  下一题 (→) <ChevronRight className="h-3.5 w-3.5" />
                </button>
              </div>
            </div>
          )}
        </div>
      </div>

      {/* Slide-over Vault Lecture Note Drawer */}
      {drawerNoteRel && (
        <div
          data-testid="politics-note-drawer"
          className="fixed inset-0 z-50 flex justify-end bg-black/45 backdrop-blur-[1px]"
          onClick={() => setDrawerNoteRel(null)}
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="flex h-full w-full max-w-2xl flex-col border-l border-[var(--border-subtle)] bg-[var(--bg-app)] shadow-2xl"
          >
            <Suspense fallback={<div className="p-6 text-xs">正在打开对应教材讲义…</div>}>
              <VaultNotesWorkspace
                subject="politics"
                compact
                initialNotePath={drawerNoteRel}
                onCloseDrawer={() => setDrawerNoteRel(null)}
              />
            </Suspense>
          </div>
        </div>
      )}

      {/* Import External Bank Modal (JSON / CSV / Text for Xiao 1000 etc.) */}
      {showImportModal && (
        <div
          data-testid="politics-import-modal"
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4 backdrop-blur-xs"
          onClick={() => setShowImportModal(false)}
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="flex max-h-[88vh] w-full max-w-2xl flex-col overflow-hidden rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-panel)] shadow-2xl"
          >
            <div className="flex items-center justify-between border-b border-[var(--border-subtle)] px-5 py-3.5">
              <div>
                <h3 className="text-sm font-extrabold">📥 导入外部政治选择题库（支持肖 1000 题 / 模拟卷）</h3>
                <p className="text-[11px] text-[var(--text-secondary)]">
                  支持 JSON 数组、CSV 表格，或直接复制粘贴标准文本格式（题号 + A-D 选项 + 答案：+ 解析：）
                </p>
              </div>
              <button
                type="button"
                onClick={() => setShowImportModal(false)}
                className="rounded-lg p-1.5 hover:bg-[var(--bg-card)]"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="ipad-scroll flex-1 space-y-3 p-5 text-xs">
              <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-3">
                <label className="space-y-1">
                  <span className="font-bold">默认所属模块</span>
                  <select
                    value={importModule}
                    onChange={(e) => setImportModule(e.target.value as PoliticsModule)}
                    className="w-full rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-card)] px-3 py-1.5 font-semibold"
                  >
                    {POLITICS_MODULES.map((m) => (
                      <option key={m} value={m}>
                        {m}
                      </option>
                    ))}
                  </select>
                </label>

                <label className="space-y-1">
                  <span className="font-bold">来源标注</span>
                  <input
                    type="text"
                    value={importSource}
                    onChange={(e) => setImportSource(e.target.value)}
                    className="w-full rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-card)] px-3 py-1.5"
                  />
                </label>

                <div className="flex items-end">
                  <label className="inline-flex w-full cursor-pointer items-center justify-center gap-1.5 rounded-xl border border-indigo-500/35 bg-indigo-500/10 px-3 py-1.5 font-bold text-indigo-700 hover:bg-indigo-500/20 dark:text-indigo-300">
                    <Upload className="h-3.5 w-3.5" />
                    <span>选择 .json/.csv/.txt</span>
                    <input
                      type="file"
                      accept=".json,.csv,.txt,.md"
                      className="hidden"
                      onChange={(e) => handleUploadImportFile(e.target.files?.[0])}
                    />
                  </label>
                </div>
              </div>

              <textarea
                rows={9}
                value={importText}
                onChange={(e) => setImportText(e.target.value)}
                placeholder={
                  '粘贴示例：\n1. [多选] 下列关于物质的说法正确的有（  ）\nA. 客观实在性是物质的唯一特性\nB. 物质是可以被人们创造的\nC. 运动是物质的根本属性\nD. 意识是人脑的机能\n答案：ACD\n解析：B项错误，物质既不能被创造也不能被消灭。'
                }
                className="w-full rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-card)] p-3 font-mono text-xs leading-relaxed outline-none focus:border-indigo-500"
              />

              {importPreview && (
                <div className="space-y-1.5 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-card)]/70 p-3">
                  <div className="font-bold">
                    解析预览：识别出{' '}
                    <span className="text-emerald-600 dark:text-emerald-300">
                      {importPreview.questions.length}
                    </span>{' '}
                    道完整题目
                    {importPreview.warnings.length > 0 && (
                      <span className="ml-2 text-amber-600 dark:text-amber-300">
                        （{importPreview.warnings.length} 条提示）
                      </span>
                    )}
                  </div>
                  {importPreview.warnings.slice(0, 3).map((w, i) => (
                    <div key={i} className="flex items-center gap-1 text-[11px] text-amber-700 dark:text-amber-300">
                      <AlertTriangle className="h-3 w-3 shrink-0" />
                      <span>{w}</span>
                    </div>
                  ))}
                </div>
              )}

              {importResultMsg && (
                <div className="rounded-xl border border-emerald-500/35 bg-emerald-500/10 px-3 py-2 font-bold text-emerald-800 dark:text-emerald-200">
                  {importResultMsg}
                </div>
              )}
            </div>

            <div className="flex flex-wrap items-center justify-between gap-2 border-t border-[var(--border-subtle)] px-5 py-3 text-xs">
              {(customQuestions?.length || 0) > 0 ? (
                <button
                  type="button"
                  onClick={() => void handleClearCustomBank()}
                  className="inline-flex items-center gap-1 rounded-xl border border-rose-500/35 bg-rose-500/10 px-3 py-1.5 font-bold text-rose-700 hover:bg-rose-500/20 dark:text-rose-300"
                >
                  <Trash2 className="h-3.5 w-3.5" />
                  <span>清空外部导入 ({customQuestions?.length})</span>
                </button>
              ) : (
                <span />
              )}

              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => setShowImportModal(false)}
                  className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-card)] px-3.5 py-1.5 font-bold"
                >
                  取消
                </button>
                <button
                  type="button"
                  disabled={!importPreview || importPreview.questions.length === 0 || importBusy}
                  onClick={() => void handleConfirmImport()}
                  className="rounded-xl bg-indigo-600 px-4 py-1.5 font-extrabold text-white hover:bg-indigo-700 disabled:opacity-40"
                >
                  确认导入 ({importPreview?.questions.length || 0} 题)
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
