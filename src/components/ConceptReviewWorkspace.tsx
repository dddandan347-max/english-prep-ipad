import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertTriangle,
  ArrowUp,
  BookOpen,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  ExternalLink,
  Eye,
  EyeOff,
  Filter,
  Flame,
  Link2,
  PanelLeftOpen,
  RefreshCw,
  Search,
  Sparkles,
  X,
} from 'lucide-react';
import {
  fetchNoteBacklinks,
  fetchVaultNote,
  fetchVaultReviewNotes,
  prefetchVaultNote,
  rateVaultQuestion,
  type NoteBacklinksResponse,
  type VaultConceptReviewStatus,
  type VaultNoteResponse,
  type VaultReviewNoteItem,
  type VaultSubject,
} from '@/services/vaultService';
import {
  FSRS_RATINGS,
  type FsrsRating,
} from '@/services/fsrsScheduler';
import {
  loadNoteFontSize,
  saveNoteFontSize,
  type NoteFontSize,
} from '@/services/vaultNoteTools';
import { VaultMarkdownRenderer, type MaskMode } from './VaultMarkdownRenderer';

interface ConceptReviewWorkspaceProps {
  subject: VaultSubject | 'all';
  initialStatus?: VaultConceptReviewStatus;
  onOpenInNotes?: (rel: string, subject?: VaultSubject) => void;
  onJumpToQuestion?: (q: { rel: string; id: string }) => void;
  onSwitchToQuestions?: () => void;
}

const RATING_STYLES: Record<FsrsRating, { hint: string; cls: string }> = {
  忘了: { hint: '重来', cls: 'bg-rose-600 hover:bg-rose-700 text-white' },
  困难: { hint: '偏难', cls: 'bg-amber-600 hover:bg-amber-700 text-white' },
  良好: { hint: '正常', cls: 'bg-blue-600 hover:bg-blue-700 text-white' },
  简单: { hint: '轻松', cls: 'bg-emerald-600 hover:bg-emerald-700 text-white' },
  完全理解: { hint: '毕业', cls: 'bg-violet-600 hover:bg-violet-700 text-white' },
};

const GENERAL_ERROR_CHIPS = [
  '概念混淆',
  '条件遗漏',
  '公式记错',
  '不会推导',
  '边界漏判',
  '易混辨析',
] as const;

const POLITICS_ERROR_CHIPS = [
  '帽子记混',
  '易混辨析',
  '时序记错',
  '原话漏记',
  '概念模糊',
  '审题偏差',
] as const;

const SUBJECT_BADGE: Record<VaultSubject, string> = {
  math: '数学',
  control: '816自控',
  english: '英语',
  politics: '政治',
  other: '综合/离散',
};

const MASK_OPTIONS: Array<{ key: MaskMode; label: string }> = [
  { key: 'off', label: '遮罩：关' },
  { key: 'bold', label: '遮重点' },
  { key: 'math', label: '遮公式' },
  { key: 'all', label: '全遮默写' },
];

export const ConceptReviewWorkspace: React.FC<ConceptReviewWorkspaceProps> = ({
  subject,
  initialStatus = 'queue',
  onOpenInNotes,
  onJumpToQuestion,
  onSwitchToQuestions,
}) => {
  const [status, setStatus] = useState<VaultConceptReviewStatus>(initialStatus);
  const [chapter, setChapter] = useState<string>('all');
  const [searchInput, setSearchInput] = useState('');
  const [searchQuery, setSearchQuery] = useState('');
  const [showFilters, setShowFilters] = useState(false);

  const [showQueueDrawer, setShowQueueDrawer] = useState(false);
  const [pinDrawer, setPinDrawer] = useState(false);
  const [isNarrowViewport, setIsNarrowViewport] = useState<boolean>(
    () => typeof window !== 'undefined' && window.innerWidth < 960
  );

  const [items, setItems] = useState<VaultReviewNoteItem[]>([]);
  const [chapters, setChapters] = useState<string[]>([]);
  const [counts, setCounts] = useState({
    total: 0,
    started: 0,
    due: 0,
    overdue: 0,
    wrong: 0,
    queue: 0,
    mastered: 0,
    unstarted: 0,
  });
  const [listLoading, setListLoading] = useState(true);
  const [listError, setListError] = useState<string | null>(null);

  const [activeRel, setActiveRel] = useState<string | null>(null);
  const [noteDoc, setNoteDoc] = useState<VaultNoteResponse | null>(null);
  const [noteLoading, setNoteLoading] = useState(false);
  const [noteError, setNoteError] = useState<string | null>(null);
  const [backlinks, setBacklinks] = useState<NoteBacklinksResponse | null>(null);
  const [showLinkedQs, setShowLinkedQs] = useState(false);

  const [maskMode, setMaskMode] = useState<MaskMode>('off');
  const [maskGen, setMaskGen] = useState(0);
  const [forceRevealAll, setForceRevealAll] = useState(false);
  const [noteFontSize, setNoteFontSize] = useState<NoteFontSize>(() => loadNoteFontSize());

  const [showErrorTags, setShowErrorTags] = useState(false);
  const [selectedErrorTags, setSelectedErrorTags] = useState<string[]>([]);
  const [autoAdvance, setAutoAdvance] = useState(true);
  const [ratingBusy, setRatingBusy] = useState(false);
  const [sessionReviewed, setSessionReviewed] = useState(0);
  const [toast, setToast] = useState<string | null>(null);
  const [zoomImg, setZoomImg] = useState<{ src: string; alt?: string } | null>(null);
  const [showScrollTop, setShowScrollTop] = useState(false);

  const docScrollRef = useRef<HTMLDivElement | null>(null);

  const showToast = useCallback((msg: string) => {
    setToast(msg);
    window.setTimeout(() => setToast((cur) => (cur === msg ? null : cur)), 3200);
  }, []);

  useEffect(() => {
    setStatus(initialStatus);
    setChapter('all');
    setSearchInput('');
    setSearchQuery('');
    setActiveRel(null);
  }, [subject, initialStatus]);

  useEffect(() => {
    const onResize = () => {
      const narrow = window.innerWidth < 960;
      setIsNarrowViewport(narrow);
      if (narrow) setPinDrawer(false);
    };
    window.addEventListener('resize', onResize);
    return () => window.removeEventListener('resize', onResize);
  }, []);

  useEffect(() => {
    const t = window.setTimeout(() => setSearchQuery(searchInput.trim()), 200);
    return () => window.clearTimeout(t);
  }, [searchInput]);

  const loadQueue = useCallback(
    async (preferredRel?: string | null) => {
      setListLoading(true);
      setListError(null);
      try {
        const res = await fetchVaultReviewNotes({
          subject,
          status,
          chapter,
          q: searchQuery,
          limit: 300,
        });
        setItems(res.items);
        setChapters(res.chapters);
        setCounts(res.counts);
        setActiveRel((prev) => {
          const target = preferredRel !== undefined ? preferredRel : prev;
          if (target && res.items.some((it) => it.rel === target)) return target;
          return res.items[0]?.rel || null;
        });
      } catch (err) {
        setListError(err instanceof Error ? err.message : '考点复习队列加载失败');
      } finally {
        setListLoading(false);
      }
    },
    [subject, status, chapter, searchQuery]
  );

  useEffect(() => {
    void loadQueue();
  }, [loadQueue]);

  const activeIdx = useMemo(
    () => (activeRel ? items.findIndex((it) => it.rel === activeRel) : -1),
    [items, activeRel]
  );
  const activeItem = activeIdx >= 0 ? items[activeIdx] : null;
  const prevItem = activeIdx > 0 ? items[activeIdx - 1] : null;
  const nextItem = activeIdx >= 0 && activeIdx + 1 < items.length ? items[activeIdx + 1] : null;

  useEffect(() => {
    if (!activeItem) {
      setNoteDoc(null);
      setBacklinks(null);
      return;
    }
    let cancelled = false;
    setNoteLoading(true);
    setNoteError(null);
    setSelectedErrorTags(activeItem.errorTags || []);
    setShowLinkedQs(false);

    void fetchVaultNote({ path: activeItem.rel }, { forceRefresh: true })
      .then((res) => {
        if (cancelled) return;
        if (!res.ok) {
          setNoteError(res.error || '读取考点笔记失败');
          setNoteDoc(null);
        } else {
          setNoteDoc(res);
          window.requestAnimationFrame(() => {
            if (docScrollRef.current) docScrollRef.current.scrollTop = 0;
          });
        }
      })
      .catch((err) => {
        if (!cancelled) {
          setNoteError(err instanceof Error ? err.message : '读取考点笔记失败');
        }
      })
      .finally(() => {
        if (!cancelled) setNoteLoading(false);
      });

    void fetchNoteBacklinks(activeItem.rel)
      .then((bl) => {
        if (!cancelled) setBacklinks(bl);
      })
      .catch(() => {
        if (!cancelled) setBacklinks(null);
      });

    return () => {
      cancelled = true;
    };
  }, [activeItem?.rel]);

  useEffect(() => {
    if (!activeItem) return;
    const t = window.setTimeout(() => {
      if (nextItem) prefetchVaultNote(nextItem.rel);
      if (prevItem) prefetchVaultNote(prevItem.rel);
    }, 180);
    return () => window.clearTimeout(t);
  }, [activeItem?.rel, nextItem, prevItem]);

  const handleSelectItem = useCallback(
    (rel: string) => {
      setActiveRel(rel);
      if (!pinDrawer || isNarrowViewport) setShowQueueDrawer(false);
    },
    [pinDrawer, isNarrowViewport]
  );

  const handleNavigateLink = useCallback(
    (target: string) => {
      if (!onOpenInNotes) return;
      void fetchVaultNote({ link: target })
        .then((res) => {
          onOpenInNotes(res.rel || target, activeItem?.subject);
        })
        .catch(() => {
          onOpenInNotes(target, activeItem?.subject);
        });
    },
    [onOpenInNotes, activeItem?.subject]
  );

  const handleRateConcept = useCallback(
    async (rating: FsrsRating) => {
      if (!activeItem || ratingBusy) return;
      const curIdx = activeIdx;
      const curRel = activeItem.rel;
      const nextCandidate = nextItem?.rel || null;
      setRatingBusy(true);
      try {
        const res = await rateVaultQuestion(
          curRel,
          rating,
          selectedErrorTags.length > 0 ? selectedErrorTags : undefined
        );
        if (res.updatedFields) {
          const upd = res.updatedFields;
          const nextRev = String(upd['下次复习'] || '').trim();
          const prof = Number(upd['熟练度'] ?? 0);
          const intervalDays = Number(upd['间隔天'] ?? 0);
          setSessionReviewed((n) => n + 1);

          const fresh = await fetchVaultReviewNotes({
            subject,
            status,
            chapter,
            q: searchQuery,
            limit: 300,
          });
          setItems(fresh.items);
          setChapters(fresh.chapters);
          setCounts(fresh.counts);

          let chosenRel: string | null = curRel;
          const stillInListIdx = fresh.items.findIndex((it) => it.rel === curRel);
          if (autoAdvance) {
            if (stillInListIdx < 0) {
              if (nextCandidate && fresh.items.some((it) => it.rel === nextCandidate)) {
                chosenRel = nextCandidate;
              } else {
                chosenRel = fresh.items[Math.min(curIdx, Math.max(0, fresh.items.length - 1))]?.rel || null;
              }
            } else if (stillInListIdx + 1 < fresh.items.length) {
              chosenRel = fresh.items[stillInListIdx + 1].rel;
            } else if (fresh.items.length > 1) {
              chosenRel = fresh.items[0].rel;
            } else {
              chosenRel = fresh.items[0]?.rel || null;
            }
          } else if (stillInListIdx < 0) {
            chosenRel = fresh.items[Math.min(curIdx, Math.max(0, fresh.items.length - 1))]?.rel || null;
          }

          setActiveRel(chosenRel);
          const prefix = res.offlineQueued ? '📡 离线记录' : '✅ 已记入';
          showToast(
            `${prefix}「${rating}」· 熟练度 ${prof}%${
              nextRev ? ` · 下次 ${nextRev}（${intervalDays} 天）` : ' · 已毕业'
            }${autoAdvance && chosenRel && chosenRel !== curRel ? ' · 已切下一篇' : ''}`
          );
        }
      } catch (err) {
        showToast(err instanceof Error ? err.message : '考点评分失败');
      } finally {
        setRatingBusy(false);
      }
    },
    [
      activeItem,
      activeIdx,
      nextItem,
      ratingBusy,
      selectedErrorTags,
      subject,
      status,
      chapter,
      searchQuery,
      autoAdvance,
      showToast,
    ]
  );

  // Keyboard shortcuts: 1-5 rate, [ / ] or Alt+ArrowLeft/Right navigate
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null;
      if (
        target &&
        (target.tagName === 'INPUT' || target.tagName === 'TEXTAREA' || target.tagName === 'SELECT' || target.isContentEditable)
      ) {
        return;
      }
      if ((e.altKey && e.key === 'ArrowLeft') || (!e.metaKey && !e.ctrlKey && !e.altKey && e.key === '[')) {
        if (prevItem) {
          e.preventDefault();
          handleSelectItem(prevItem.rel);
        }
      } else if (
        (e.altKey && e.key === 'ArrowRight') ||
        (!e.metaKey && !e.ctrlKey && !e.altKey && e.key === ']')
      ) {
        if (nextItem) {
          e.preventDefault();
          handleSelectItem(nextItem.rel);
        }
      } else if (
        activeItem &&
        !e.metaKey &&
        !e.ctrlKey &&
        !e.altKey &&
        ['1', '2', '3', '4', '5'].includes(e.key)
      ) {
        const rating = FSRS_RATINGS[Number(e.key) - 1];
        if (rating) {
          e.preventDefault();
          void handleRateConcept(rating);
        }
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [activeItem, prevItem, nextItem, handleSelectItem, handleRateConcept]);

  const errorChips =
    subject === 'politics' || activeItem?.subject === 'politics' ? POLITICS_ERROR_CHIPS : GENERAL_ERROR_CHIPS;

  const statusTabs: Array<{ key: VaultConceptReviewStatus; label: string; count: number; cls: string }> = [
    { key: 'queue', label: '待复习', count: counts.queue, cls: 'bg-amber-600 text-white' },
    { key: 'due', label: '到期', count: counts.due, cls: 'bg-rose-600 text-white' },
    { key: 'wrong', label: '薄弱', count: counts.wrong, cls: 'bg-orange-600 text-white' },
    { key: 'started', label: '已学', count: counts.started, cls: 'bg-indigo-600 text-white' },
    { key: 'unstarted', label: '未学', count: counts.unstarted, cls: 'bg-emerald-600 text-white' },
  ];

  return (
    <div
      data-testid="concept-review-workspace"
      className="relative flex h-full w-full flex-1 flex-col overflow-hidden bg-[var(--bg-app)]"
    >
      {/* Toast Notification */}
      {toast && (
        <div className="pointer-events-none fixed right-4 bottom-24 z-50 rounded-xl border border-indigo-500/40 bg-[var(--bg-panel)] px-3.5 py-2 text-xs font-bold text-[var(--text-primary)] shadow-lg">
          {toast}
        </div>
      )}

      {/* Slim Single-Row Concept Review Strip */}
      <div className="flex min-h-[42px] flex-wrap items-center justify-between gap-2 border-b border-[var(--border-subtle)] bg-[var(--bg-panel)] px-3 py-1.5 text-xs">
        <div className="flex flex-wrap items-center gap-1.5">
          <button
            type="button"
            data-testid="concept-review-queue-btn"
            onClick={() => setShowQueueDrawer((v) => !v)}
            className="ui-press inline-flex h-7 items-center gap-1.5 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-card)] px-2.5 font-bold hover:border-indigo-500"
          >
            <PanelLeftOpen className="h-3.5 w-3.5 text-indigo-600 dark:text-indigo-300" />
            <span>考点队列</span>
            <span className="num-tabular font-mono text-[11px] text-[var(--text-secondary)]">
              {items.length > 0 && activeIdx >= 0 ? `${activeIdx + 1}/${items.length}` : `0/${items.length}`}
            </span>
          </button>

          <div className="flex flex-wrap items-center gap-1 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-card)]/75 p-0.5">
            {statusTabs.map((tab) => (
              <button
                key={tab.key}
                type="button"
                data-testid={`concept-status-${tab.key}`}
                onClick={() => setStatus(tab.key)}
                className={`ui-press num-tabular rounded-md px-2 py-0.5 text-[11px] font-bold transition-colors ${
                  status === tab.key
                    ? tab.cls
                    : 'text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
                }`}
              >
                {tab.label} ({tab.count})
              </button>
            ))}
          </div>

          <button
            type="button"
            onClick={() => setShowFilters((v) => !v)}
            className={`ui-press inline-flex h-7 items-center gap-1 rounded-lg border px-2 text-[11px] font-bold ${
              showFilters || chapter !== 'all' || searchInput
                ? 'border-indigo-500 bg-indigo-500/12 text-indigo-700 dark:text-indigo-300'
                : 'border-[var(--border-subtle)] bg-[var(--bg-card)] text-[var(--text-secondary)]'
            }`}
          >
            <Filter className="h-3 w-3" />
            <span>筛选</span>
          </button>
        </div>

        <div className="flex flex-wrap items-center gap-1.5">
          {sessionReviewed > 0 && (
            <span className="num-tabular hidden rounded-lg bg-emerald-500/12 px-2 py-0.5 text-[11px] font-bold text-emerald-700 dark:text-emerald-300 md:inline">
              本轮已复 {sessionReviewed} 篇
            </span>
          )}

          <select
            aria-label="遮罩默写模式"
            value={maskMode}
            onChange={(e) => {
              setMaskMode(e.target.value as MaskMode);
              setForceRevealAll(false);
              setMaskGen((g) => g + 1);
            }}
            className="h-7 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-card)] px-2 text-[11px] font-bold"
          >
            {MASK_OPTIONS.map((opt) => (
              <option key={opt.key} value={opt.key}>
                {opt.label}
              </option>
            ))}
          </select>

          {maskMode !== 'off' && (
            <button
              type="button"
              onClick={() => setForceRevealAll((v) => !v)}
              className="ui-press inline-flex h-7 items-center gap-1 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-card)] px-2 text-[11px] font-bold"
            >
              {forceRevealAll ? <EyeOff className="h-3 w-3" /> : <Eye className="h-3 w-3" />}
              <span>{forceRevealAll ? '重遮' : '全显'}</span>
            </button>
          )}

          <div className="hidden items-center overflow-hidden rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-card)] sm:inline-flex">
            {(['sm', 'base', 'lg'] as NoteFontSize[]).map((sz, i) => (
              <button
                key={sz}
                type="button"
                onClick={() => {
                  setNoteFontSize(sz);
                  saveNoteFontSize(sz);
                }}
                className={`h-7 px-1.5 text-[11px] font-bold ${
                  noteFontSize === sz ? 'bg-indigo-600 text-white' : 'text-[var(--text-secondary)]'
                }`}
              >
                {i === 0 ? 'A-' : i === 1 ? 'A' : 'A+'}
              </button>
            ))}
          </div>

          {activeItem && onOpenInNotes && (
            <button
              type="button"
              onClick={() => onOpenInNotes(activeItem.rel, activeItem.subject)}
              title="在完整笔记工作台打开（支持编辑/手写/AI 助教）"
              className="ui-press inline-flex h-7 items-center gap-1 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-card)] px-2 text-[11px] font-bold hover:border-indigo-500"
            >
              <ExternalLink className="h-3 w-3 text-indigo-600 dark:text-indigo-300" />
              <span className="hidden sm:inline">原笔记</span>
            </button>
          )}

          <div className="flex items-center gap-1">
            <button
              type="button"
              disabled={!prevItem}
              onClick={() => prevItem && handleSelectItem(prevItem.rel)}
              title="上一篇 ([ 或 Alt+←)"
              className="ui-press inline-flex h-7 items-center rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-card)] px-2 font-bold disabled:opacity-40"
            >
              <ChevronLeft className="h-3.5 w-3.5" />
            </button>
            <button
              type="button"
              disabled={!nextItem}
              onClick={() => nextItem && handleSelectItem(nextItem.rel)}
              title="下一篇 (] 或 Alt+→)"
              className="ui-press inline-flex h-7 items-center rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-card)] px-2 font-bold disabled:opacity-40"
            >
              <ChevronRight className="h-3.5 w-3.5" />
            </button>
          </div>
        </div>
      </div>

      {/* Collapsible Filter Strip */}
      {showFilters && (
        <div
          data-testid="concept-review-filters-bar"
          className="flex flex-wrap items-center gap-2 border-b border-[var(--border-subtle)] bg-[var(--bg-card)]/70 px-3 py-1.5 text-xs"
        >
          <select
            value={chapter}
            onChange={(e) => setChapter(e.target.value)}
            className="h-7 max-w-[240px] rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-panel)] px-2 text-xs font-semibold"
          >
            <option value="all">全部章节/目录（{chapters.length}）</option>
            {chapters.map((ch) => (
              <option key={ch} value={ch}>
                {ch}
              </option>
            ))}
          </select>

          <div className="flex min-w-[180px] flex-1 max-w-sm items-center gap-1.5 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-panel)] px-2.5 py-1">
            <Search className="h-3.5 w-3.5 text-[var(--text-secondary)]" />
            <input
              type="text"
              value={searchInput}
              onChange={(e) => setSearchInput(e.target.value)}
              placeholder="搜考点标题 / 标签 / 章节…"
              className="w-full bg-transparent text-xs outline-none"
            />
            {searchInput && (
              <button
                type="button"
                onClick={() => setSearchInput('')}
                className="text-[var(--text-secondary)] hover:text-[var(--text-primary)]"
              >
                <X className="h-3 w-3" />
              </button>
            )}
          </div>

          <button
            type="button"
            onClick={() => void loadQueue(activeRel)}
            className="ui-press inline-flex h-7 items-center gap-1 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-panel)] px-2.5 text-[11px] font-bold hover:border-indigo-500"
          >
            <RefreshCw className={`h-3 w-3 ${listLoading ? 'animate-spin' : ''}`} />
            <span>刷新队列</span>
          </button>
        </div>
      )}

      {/* Main Content + Optional Slide-over / Pinned Queue Drawer */}
      <div className="relative flex flex-1 overflow-hidden">
        {showQueueDrawer && (!pinDrawer || isNarrowViewport) && (
          <div
            className="fixed inset-0 z-30 bg-stone-950/35 backdrop-blur-[1px]"
            onClick={() => setShowQueueDrawer(false)}
          />
        )}

        {showQueueDrawer && (
          <aside
            data-testid="concept-review-drawer"
            className={
              !pinDrawer || isNarrowViewport
                ? 'fixed inset-y-0 left-0 z-40 flex w-80 max-w-[86vw] shrink-0 flex-col border-r border-[var(--border-subtle)] bg-[var(--bg-panel)] shadow-2xl'
                : 'flex w-76 shrink-0 flex-col border-r border-[var(--border-subtle)] bg-[var(--bg-panel)]'
            }
          >
            <div className="flex items-center justify-between border-b border-[var(--border-subtle)] px-3 py-2 text-xs font-extrabold">
              <span className="num-tabular">
                📖 考点复习队列（{items.length}）
              </span>
              <div className="flex items-center gap-1">
                {!isNarrowViewport && (
                  <button
                    type="button"
                    onClick={() => setPinDrawer((v) => !v)}
                    className={`rounded-lg border px-2 py-0.5 text-[11px] font-bold ${
                      pinDrawer
                        ? 'border-indigo-500 bg-indigo-600 text-white'
                        : 'border-[var(--border-subtle)] bg-[var(--bg-card)] text-[var(--text-secondary)]'
                    }`}
                  >
                    {pinDrawer ? '取消固定' : '固定边栏'}
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => setShowQueueDrawer(false)}
                  className="rounded-lg p-1 hover:bg-[var(--bg-card)]"
                  aria-label="关闭队列"
                >
                  <X className="h-4 w-4" />
                </button>
              </div>
            </div>

            <div className="ipad-scroll flex-1 space-y-1 overflow-y-auto p-2">
              {items.map((it, idx) => {
                const isSelected = it.rel === activeItem?.rel;
                return (
                  <button
                    key={it.rel}
                    type="button"
                    onClick={() => handleSelectItem(it.rel)}
                    className={`flex w-full flex-col gap-1 rounded-xl border px-2.5 py-2 text-left text-xs transition-colors ${
                      isSelected
                        ? 'border-indigo-500 bg-indigo-600 text-white shadow-2xs'
                        : 'border-transparent bg-[var(--bg-card)]/60 hover:border-[var(--border-subtle)] hover:bg-[var(--bg-card)]'
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="truncate font-bold">
                        {idx + 1}. {it.title.replace(/^考点-/, '')}
                      </span>
                      <span
                        className={`num-tabular shrink-0 rounded-md px-1.5 py-0.5 font-mono text-[10px] font-bold ${
                          isSelected
                            ? 'bg-white/20 text-white'
                            : it.isDue
                            ? 'bg-amber-500/15 text-amber-800 dark:text-amber-300'
                            : it.isWrong
                            ? 'bg-rose-500/15 text-rose-700 dark:text-rose-300'
                            : 'bg-[var(--bg-panel)] text-[var(--text-secondary)]'
                        }`}
                      >
                        {it.reps > 0 ? `${it.proficiency}%` : '未学'}
                      </span>
                    </div>
                    <div
                      className={`flex flex-wrap items-center gap-1.5 text-[10px] ${
                        isSelected ? 'text-white/85' : 'text-[var(--text-secondary)]'
                      }`}
                    >
                      <span>{SUBJECT_BADGE[it.subject]}</span>
                      <span>·</span>
                      <span className="truncate">{it.chapter}</span>
                      {it.overdueDays > 0 && <span>· 逾期{it.overdueDays}天</span>}
                      {it.isWrong && !it.overdueDays && <span>· 薄弱</span>}
                    </div>
                  </button>
                );
              })}
            </div>
          </aside>
        )}

        {/* Right Full-Width Reading & Rating Workspace */}
        <div className="flex min-w-0 flex-1 flex-col overflow-hidden">
          <div
            ref={docScrollRef}
            onScroll={(e) => setShowScrollTop(e.currentTarget.scrollTop > 360)}
            className="ipad-scroll relative flex-1 overflow-y-auto px-3 py-3 sm:px-5"
          >
            {listLoading && !activeItem ? (
              <div className="flex h-full items-center justify-center text-xs text-[var(--text-secondary)]">
                正在整理 FSRS-5 考点复习队列…
              </div>
            ) : listError ? (
              <div className="ui-card mx-auto mt-10 max-w-xl rounded-2xl border border-rose-500/35 bg-[var(--bg-panel)] p-6 text-center text-xs">
                <p className="font-bold text-rose-600 dark:text-rose-300">{listError}</p>
                <button
                  type="button"
                  onClick={() => void loadQueue()}
                  className="ui-press mt-3 rounded-xl bg-indigo-600 px-4 py-1.5 font-bold text-white"
                >
                  重试
                </button>
              </div>
            ) : !activeItem ? (
              <div
                data-testid="concept-review-empty-state"
                className="ui-card mx-auto mt-8 max-w-2xl space-y-4 rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-panel)] p-6 text-center"
              >
                <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-2xl bg-emerald-500/12 text-emerald-600 dark:text-emerald-300">
                  <Sparkles className="h-6 w-6" />
                </div>
                <div className="space-y-1">
                  <h2 className="text-base font-extrabold">
                    {status === 'queue' && counts.queue === 0
                      ? counts.started > 0
                        ? '今日到期与薄弱考点已全部清空！'
                        : '当前学科还没有已打分进入循环的考点'
                      : '当前筛选条件下没有匹配的考点笔记'}
                  </h2>
                  <p className="num-tabular text-xs text-[var(--text-secondary)]">
                    可评考点共 {counts.total} 篇 · 已学 {counts.started} 篇 · 未学 {counts.unstarted} 篇
                    {sessionReviewed > 0 ? ` · 本轮刚复习 ${sessionReviewed} 篇` : ''}
                  </p>
                </div>

                <div className="flex flex-wrap items-center justify-center gap-2 text-xs font-bold">
                  {counts.unstarted > 0 && status !== 'unstarted' && (
                    <button
                      type="button"
                      onClick={() => setStatus('unstarted')}
                      className="ui-press inline-flex items-center gap-1.5 rounded-xl bg-indigo-600 px-4 py-2 text-white hover:bg-indigo-700"
                    >
                      <BookOpen className="h-3.5 w-3.5" />
                      <span>开始学习未评考点 ({counts.unstarted})</span>
                    </button>
                  )}
                  {counts.started > 0 && status !== 'started' && (
                    <button
                      type="button"
                      onClick={() => setStatus('started')}
                      className="ui-press inline-flex items-center gap-1.5 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-card)] px-4 py-2 hover:border-indigo-500"
                    >
                      <span>巩固已学考点 ({counts.started})</span>
                    </button>
                  )}
                  {(chapter !== 'all' || searchQuery) && (
                    <button
                      type="button"
                      onClick={() => {
                        setChapter('all');
                        setSearchInput('');
                      }}
                      className="ui-press rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-card)] px-3.5 py-2"
                    >
                      清除筛选
                    </button>
                  )}
                  {onSwitchToQuestions && (
                    <button
                      type="button"
                      onClick={onSwitchToQuestions}
                      className="ui-press rounded-xl border border-amber-500/40 bg-amber-500/10 px-3.5 py-2 text-amber-800 dark:text-amber-300"
                    >
                      ✍️ 去刷题复习
                    </button>
                  )}
                </div>
              </div>
            ) : (
              <div className="w-full space-y-3 pb-4">
                <div className="ui-card w-full rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-panel)] p-4 sm:p-5">
                  {/* Compact Concept Header */}
                  <div className="mb-3 space-y-2 border-b border-[var(--border-subtle)] pb-3">
                    <div className="flex flex-wrap items-start justify-between gap-2">
                      <div className="min-w-0 flex-1">
                        <div className="flex flex-wrap items-center gap-1.5 text-[11px]">
                          <span className="rounded-md bg-indigo-500/12 px-2 py-0.5 font-bold text-indigo-700 dark:text-indigo-300">
                            {SUBJECT_BADGE[activeItem.subject]}
                          </span>
                          <span className="rounded-md bg-[var(--bg-card)] px-2 py-0.5 font-semibold text-[var(--text-secondary)]">
                            {activeItem.chapter}
                          </span>
                          {activeItem.textbook && (
                            <span className="rounded-md bg-[var(--bg-card)] px-2 py-0.5 font-semibold text-[var(--text-secondary)]">
                              📖 {activeItem.textbook}
                            </span>
                          )}
                          {activeItem.frequency && (
                            <span
                              className={`inline-flex items-center gap-0.5 rounded-md px-2 py-0.5 font-bold ${
                                activeItem.frequency.includes('极高')
                                  ? 'bg-rose-500/12 text-rose-700 dark:text-rose-300'
                                  : activeItem.frequency.includes('高')
                                  ? 'bg-amber-500/12 text-amber-800 dark:text-amber-300'
                                  : 'bg-[var(--bg-card)] text-[var(--text-secondary)]'
                              }`}
                            >
                              <Flame className="h-3 w-3" />
                              {activeItem.frequency}
                            </span>
                          )}
                          {activeItem.overdueDays > 0 && (
                            <span className="num-tabular inline-flex items-center gap-1 rounded-md bg-rose-500/12 px-2 py-0.5 font-bold text-rose-700 dark:text-rose-300">
                              <AlertTriangle className="h-3 w-3" />
                              逾期 {activeItem.overdueDays} 天
                            </span>
                          )}
                        </div>
                        <h1 className="mt-1.5 text-lg font-extrabold tracking-tight sm:text-xl">
                          {activeItem.title}
                        </h1>
                      </div>

                      <div className="num-tabular flex flex-wrap items-center gap-1.5 text-[11px] font-bold">
                        <span className="rounded-lg bg-[var(--bg-card)] px-2.5 py-1 text-[var(--text-secondary)]">
                          上次：{activeItem.lastRating}
                        </span>
                        <span className="rounded-lg bg-emerald-500/12 px-2.5 py-1 text-emerald-700 dark:text-emerald-300">
                          熟练度 {activeItem.proficiency}% · 已复 {activeItem.reps} 次
                        </span>
                        {activeItem.nextReview && (
                          <span
                            className={`rounded-lg px-2.5 py-1 ${
                              activeItem.isDue
                                ? 'bg-amber-500/15 text-amber-800 dark:text-amber-300'
                                : 'bg-[var(--bg-card)] text-[var(--text-secondary)]'
                            }`}
                          >
                            下次：{activeItem.nextReview}
                          </span>
                        )}
                      </div>
                    </div>

                    {backlinks && backlinks.linkedQuestions.length > 0 && (
                      <div className="pt-1">
                        <button
                          type="button"
                          onClick={() => setShowLinkedQs((v) => !v)}
                          className="inline-flex items-center gap-1 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-card)] px-2.5 py-0.5 text-[11px] font-bold text-indigo-700 hover:border-indigo-500 dark:text-indigo-300"
                        >
                          <Link2 className="h-3 w-3" />
                          <span>关联题卡 {backlinks.linkedQuestions.length} 道</span>
                          <span>{showLinkedQs ? '▴' : '▾'}</span>
                        </button>
                        {showLinkedQs && (
                          <div className="mt-2 flex flex-wrap gap-1.5">
                            {backlinks.linkedQuestions.slice(0, 16).map((lq) => (
                              <button
                                key={lq.rel}
                                type="button"
                                onClick={() => onJumpToQuestion?.(lq)}
                                className={`rounded-lg border px-2 py-0.5 text-[11px] font-semibold hover:border-indigo-500 ${
                                  lq.errors > 0
                                    ? 'border-rose-500/35 bg-rose-500/10 text-rose-700 dark:text-rose-300'
                                    : 'border-[var(--border-subtle)] bg-[var(--bg-card)]'
                                }`}
                              >
                                ✍️ {lq.id} · {lq.proficiency}%
                              </button>
                            ))}
                          </div>
                        )}
                      </div>
                    )}
                  </div>

                  {/* Rendered Markdown Body */}
                  {noteLoading ? (
                    <div className="py-12 text-center text-xs text-[var(--text-secondary)]">
                      正在渲染考点笔记内容…
                    </div>
                  ) : noteError ? (
                    <div className="rounded-xl border border-rose-500/35 bg-rose-500/10 p-4 text-xs font-semibold text-rose-700 dark:text-rose-300">
                      {noteError}
                    </div>
                  ) : noteDoc?.content !== undefined ? (
                    <VaultMarkdownRenderer
                      markdown={noteDoc.content}
                      maskMode={maskMode}
                      maskGeneration={maskGen}
                      forceRevealAll={forceRevealAll}
                      fontSize={noteFontSize}
                      onNavigateLink={handleNavigateLink}
                      onZoomImage={(src, alt) => setZoomImg({ src, alt })}
                    />
                  ) : null}
                </div>
              </div>
            )}

            {showScrollTop && (
              <button
                type="button"
                onClick={() => docScrollRef.current?.scrollTo({ top: 0, behavior: 'smooth' })}
                title="回到顶部"
                className="ui-press fixed right-5 bottom-28 z-30 flex h-9 w-9 items-center justify-center rounded-full border border-[var(--border-subtle)] bg-[var(--bg-panel)] shadow-md hover:border-indigo-500"
              >
                <ArrowUp className="h-4 w-4" />
              </button>
            )}
          </div>

          {/* Bottom Sticky Compact FSRS-5 Rating Bar */}
          {activeItem && (
            <div
              data-testid="concept-review-rating-bar"
              className="border-t border-[var(--border-subtle)] bg-[var(--bg-panel)]/95 px-3 py-2 backdrop-blur-md sm:px-5"
            >
              <div className="flex flex-wrap items-center justify-between gap-2 pb-1.5 text-[11px]">
                <div className="flex flex-wrap items-center gap-1.5">
                  <button
                    type="button"
                    onClick={() => setShowErrorTags((v) => !v)}
                    className={`rounded-md border px-2 py-0.5 font-bold ${
                      selectedErrorTags.length > 0 || showErrorTags
                        ? 'border-rose-500/50 bg-rose-500/10 text-rose-700 dark:text-rose-300'
                        : 'border-[var(--border-subtle)] bg-[var(--bg-card)] text-[var(--text-secondary)]'
                    }`}
                  >
                    错因标签{selectedErrorTags.length > 0 ? ` (${selectedErrorTags.length})` : ''} {showErrorTags ? '▴' : '▾'}
                  </button>
                  <span className="hidden text-[var(--text-secondary)] sm:inline">
                    快捷键：<kbd className="font-mono">1-5</kbd> 评分 · <kbd className="font-mono">[</kbd> /{' '}
                    <kbd className="font-mono">]</kbd> 切换考点
                  </span>
                </div>

                <label className="flex cursor-pointer items-center gap-1.5 font-semibold text-[var(--text-secondary)]">
                  <input
                    type="checkbox"
                    checked={autoAdvance}
                    onChange={(e) => setAutoAdvance(e.target.checked)}
                    className="h-3.5 w-3.5 rounded accent-indigo-600"
                  />
                  <span>评完自动切下一篇</span>
                </label>
              </div>

              {showErrorTags && (
                <div className="mb-2 flex flex-wrap items-center gap-1.5 text-[11px]">
                  {errorChips.map((tag) => {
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
                            : 'border border-[var(--border-subtle)] bg-[var(--bg-card)] hover:border-rose-400'
                        }`}
                      >
                        {active ? `✓ ${tag}` : tag}
                      </button>
                    );
                  })}
                </div>
              )}

              <div className="grid grid-cols-5 gap-1.5 sm:gap-2">
                {FSRS_RATINGS.map((r, idx) => (
                  <button
                    key={r}
                    type="button"
                    data-testid={`concept-rate-btn-${idx + 1}`}
                    disabled={ratingBusy}
                    onClick={() => void handleRateConcept(r)}
                    className={`ui-press flex items-center justify-center gap-1 rounded-xl py-2 text-xs font-bold shadow-2xs disabled:opacity-50 ${RATING_STYLES[r].cls}`}
                  >
                    <CheckCircle2 className="hidden h-3.5 w-3.5 sm:inline" />
                    <span>{r}</span>
                    <span className="hidden text-[10px] font-normal opacity-85 md:inline">
                      ({idx + 1}·{RATING_STYLES[r].hint})
                    </span>
                  </button>
                ))}
              </div>
            </div>
          )}
        </div>
      </div>

      {/* Image Zoom Lightbox */}
      {zoomImg && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 p-4"
          onClick={() => setZoomImg(null)}
        >
          <img
            src={zoomImg.src}
            alt={zoomImg.alt || '公式图解'}
            className="max-h-[92vh] max-w-[94vw] rounded-xl bg-white object-contain p-2 shadow-2xl"
          />
        </div>
      )}
    </div>
  );
};
