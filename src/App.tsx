import React, { Suspense, lazy, useState, useEffect, useMemo } from 'react';
import { useLiveQuery } from 'dexie-react-hooks';
import {
  ArrowLeft,
  BookOpen,
  CloudOff,
  GraduationCap,
  Layers,
  BookMarked,
  BarChart3,
  FilePlus2,
  RefreshCw,
  RotateCw,
  Settings,
  Clock,
  Play,
  CheckCircle2,
  Search,
  History,
  Trash2,
  X,
} from 'lucide-react';
import { loadBuiltinPapersByCategory } from './data';
import {
  db,
  DEFAULT_SETTINGS,
  getAppSettings,
  updateAppSettings,
  deleteAttemptWithStrokes,
  cleanupEmptyDuplicateAttempts,
} from './db/database';
import type { ExamAttempt, ExamCategory, ExamPaper, SectionType } from './types/exam';
import type { AppSettings } from './types/anki';
import { fetchKbHealth } from './services/kbBridgeService';
import { startAutoSync, syncBidirectionalNow } from './services/autoSyncService';
import type { SyncStatus } from './services/autoSyncService';
import { loadCustomChannels, type CustomSubjectChannel } from './services/userPreferences';
import { saveLastStudyContext } from './services/vaultNoteTools';
import {
  getOfflineVaultMeta,
  getPendingVaultOpsCount,
  isForceVaultOfflineMode,
  type OfflineVaultMeta,
} from './services/vaultOfflineStore';
import type { CommandPaletteAction } from './components/QuickSearchModal';
import { parseSourceJumpTarget } from './services/videoTimeline';
import { ErrorBoundary } from './components/ErrorBoundary';
import { SubjectHubPage } from './components/SubjectHubPage';
import { getUiThemeMeta, resolveUiTheme, UI_THEME_LIST } from './config/uiThemes';
import { ThemeSwitcherButton } from './components/ThemeSwitcherButton';

const QuickSearchModal = lazy(() =>
  import('./components/QuickSearchModal').then((m) => ({ default: m.QuickSearchModal }))
);

const ExamWorkspace = lazy(() =>
  import('./components/ExamWorkspace').then((m) => ({ default: m.ExamWorkspace }))
);
const AnkiBasketDrawer = lazy(() =>
  import('./components/AnkiBasketDrawer').then((m) => ({ default: m.AnkiBasketDrawer }))
);
const AnalyticsModal = lazy(() =>
  import('./components/AnalyticsModal').then((m) => ({ default: m.AnalyticsModal }))
);
const ImportPaperModal = lazy(() =>
  import('./components/ImportPaperModal').then((m) => ({ default: m.ImportPaperModal }))
);
const SettingsModal = lazy(() =>
  import('./components/SettingsModal').then((m) => ({ default: m.SettingsModal }))
);
const WordDossierPage = lazy(() =>
  import('./components/WordDossierPage').then((m) => ({ default: m.WordDossierPage }))
);
const StudyNotesModal = lazy(() =>
  import('./components/StudyNotesModal').then((m) => ({ default: m.StudyNotesModal }))
);
const WritingNotesModal = lazy(() =>
  import('./components/WritingNotesModal').then((m) => ({ default: m.WritingNotesModal }))
);
const VideoIntensiveWorkspace = lazy(() =>
  import('./components/VideoIntensiveWorkspace').then((m) => ({
    default: m.VideoIntensiveWorkspace,
  }))
);
const KbBridgeModal = lazy(() =>
  import('./components/KbBridgeModal').then((m) => ({ default: m.KbBridgeModal }))
);
const VaultNotesWorkspace = lazy(() =>
  import('./components/VaultNotesWorkspace').then((m) => ({ default: m.VaultNotesWorkspace }))
);
const QuestionBankWorkspace = lazy(() =>
  import('./components/QuestionBankWorkspace').then((m) => ({ default: m.QuestionBankWorkspace }))
);
const PoliticsPracticeWorkspace = lazy(() =>
  import('./components/PoliticsPracticeWorkspace').then((m) => ({
    default: m.PoliticsPracticeWorkspace,
  }))
);
const ConceptReviewWorkspace = lazy(() =>
  import('./components/ConceptReviewWorkspace').then((m) => ({
    default: m.ConceptReviewWorkspace,
  }))
);
const SubjectStatsPanel = lazy(() =>
  import('./components/SubjectStatsPanel').then((m) => ({ default: m.SubjectStatsPanel }))
);
const VaultOfflineModal = lazy(() =>
  import('./components/VaultOfflineModal').then((m) => ({ default: m.VaultOfflineModal }))
);

type SubjectChannel = 'english' | 'math' | 'control' | 'politics' | 'vault';
type SubjectMode = 'notes' | 'practice' | 'review' | 'stats';

const SECTION_TYPE_FILTER_LABELS: { key: 'all' | SectionType; label: string }[] = [
  { key: 'all', label: '全部套卷与模块' },
  { key: 'reading_mcq', label: '仔细阅读 (Text 1-4)' },
  { key: 'reading_match', label: '新题型 / 段落匹配' },
  { key: 'cloze', label: '完形填空' },
  { key: 'banked_cloze', label: '选词填空 (15选10)' },
  { key: 'listening', label: '六级听力' },
  { key: 'translation_sentences', label: '英一划线翻译' },
  { key: 'translation_passage', label: '六级段落翻译' },
  { key: 'writing', label: '大小作文' },
];

const TOPIC_CLUSTERS: Array<{ key: string; label: string; keywords: RegExp }> = [
  { key: 'all', label: '全部话题', keywords: /.*/ },
  { key: 'tech', label: 'AI / 科技伦理', keywords: /ai|algorithm|robot|digital|tech|software|internet|automation|machine|cyber|computer|privacy/i },
  { key: 'econ', label: '经济 / 商业管理', keywords: /econom|market|company|business|corporate|trade|wage|income|financial|consumer|industry|retail/i },
  { key: 'soc', label: '社会 / 心理人文', keywords: /social|culture|psychology|psychologist|history|art|museum|media|journalis|public|community/i },
  { key: 'edu', label: '教育 / 学术科研', keywords: /university|college|student|school|research|scientist|study|journal|academic|peer review/i },
  { key: 'eco', label: '生态 / 能源气候', keywords: /climate|carbon|energy|environment|emission|species|forest|ocean|green|warming/i },
  { key: 'law', label: '法律 / 政策治理', keywords: /court|legal|law|policy|government|regulation|supreme|patent|copyright|privacy/i },
];

export const App: React.FC = () => {
  const [settings, setSettings] = useState<AppSettings>(DEFAULT_SETTINGS);
  const [activeCategory, setActiveCategory] = useState<ExamCategory>('kaoyan1');
  const [sectionFilter, setSectionFilter] = useState<'all' | SectionType>('all');
  const [statusFilter, setStatusFilter] = useState<
    'all' | 'todo' | 'in_progress' | 'done'
  >('all');
  const [topicFilter, setTopicFilter] = useState<string>('all');
  const [searchQuery, setSearchQuery] = useState('');
  const [swUpdateAvailable, setSwUpdateAvailable] = useState(false);
  const [serverOnline, setServerOnline] = useState<boolean | null>(null);
  const [sysDark, setSysDark] = useState<boolean>(
    typeof window !== 'undefined' && window.matchMedia?.('(prefers-color-scheme: dark)').matches
  );
  const [loadingCategory, setLoadingCategory] = useState(false);
  const [lazyPapersByCat, setLazyPapersByCat] = useState<Record<string, ExamPaper[]>>({});

  // Active open exam session
  const [activeSession, setActiveSession] = useState<{
    paperId: string;
    sectionId?: string;
    attemptId?: string;
    viewMode?: 'exam' | 'review_notes' | 'intensive';
  } | null>(null);

  // Modals
  const [showAnkiDrawer, setShowAnkiDrawer] = useState(false);
  const [showAnalytics, setShowAnalytics] = useState(false);
  const [showImport, setShowImport] = useState(false);
  const [showSettings, setShowSettings] = useState(false);
  const [showDossier, setShowDossier] = useState(false);
  const [dossierInitialQuery, setDossierInitialQuery] = useState('');
  const [showStudyNotes, setShowStudyNotes] = useState(false);
  const [showWritingNotes, setShowWritingNotes] = useState(false);
  const [showVideoStudio, setShowVideoStudio] = useState(false);
  const [videoTarget, setVideoTarget] = useState<{ bvid?: string; page?: number } | null>(null);
  const [showKbBridge, setShowKbBridge] = useState(false);
  const [showVaultOffline, setShowVaultOffline] = useState(false);
  const [offlineVaultMeta, setOfflineVaultMeta] = useState<OfflineVaultMeta | null>(() =>
    getOfflineVaultMeta()
  );
  const [forceVaultOffline, setForceVaultOffline] = useState<boolean>(() => isForceVaultOfflineMode());
  const [pendingVaultOps, setPendingVaultOps] = useState(0);
  const [showQuickSearch, setShowQuickSearch] = useState(false);
  const [workspaceView, setWorkspaceView] = useState<'hub' | 'subject' | 'all_stats'>(() => {
    try {
      const usp = new URLSearchParams(window.location.search);
      if (usp.get('paper')) return 'subject';
    } catch {
      /* ignore */
    }
    return 'hub';
  });
  const [activeSubject, setActiveSubject] = useState<SubjectChannel>(() => {
    try {
      const saved = localStorage.getItem('engprep_active_subject');
      if (
        saved === 'english' ||
        saved === 'math' ||
        saved === 'control' ||
        saved === 'politics' ||
        saved === 'vault'
      ) {
        return saved;
      }
    } catch {
      // ignore
    }
    return 'english';
  });
  const [subjectMode, setSubjectMode] = useState<SubjectMode>('practice');
  const [reviewTarget, setReviewTarget] = useState<'questions' | 'concepts'>('questions');
  const [vaultOpenTarget, setVaultOpenTarget] = useState<{ path?: string; link?: string } | null>(null);
  const [customChannels, setCustomChannels] = useState<CustomSubjectChannel[]>(() => loadCustomChannels());
  const [activeCustomChannelId, setActiveCustomChannelId] = useState<string | null>(null);
  const [syncingNow, setSyncingNow] = useState(false);
  const [refreshingApp, setRefreshingApp] = useState(false);
  const [qbankFilterJump, setQbankFilterJump] = useState<{
    book?: string;
    chapter?: string;
    status?: 'all' | 'todo' | 'done' | 'due' | 'wrong' | 'ai';
    q?: string;
    key: number;
  } | null>(null);
  const [pendingDeepLink, setPendingDeepLink] = useState<{
    paperId: string;
    sectionId?: string;
    viewMode?: 'exam' | 'review_notes' | 'intensive';
  } | null>(null);
  const [historyPaperId, setHistoryPaperId] = useState<string | null>(null);
  const [bookshelfDeleteTarget, setBookshelfDeleteTarget] = useState<{
    attempt: ExamAttempt;
    label: string;
    scopeSectionIds: string[];
  } | null>(null);
  const [callbackBanner, setCallbackBanner] = useState<string | null>(null);

  useEffect(() => {
    void getAppSettings().then(setSettings);
    const idleTimer = window.setTimeout(() => {
      void cleanupEmptyDuplicateAttempts();
      void fetchKbHealth();
    }, 1500);
    // 支持从知识库带参数直达词档 / 笔记 / 某篇真题复盘
    try {
      const usp = new URLSearchParams(window.location.search);
      const view = usp.get('view');
      const q = usp.get('q') || '';
      const paper = usp.get('paper') || '';
      const section = usp.get('section') || undefined;
      const mode = usp.get('mode');
      if (view === 'dossier') {
        setDossierInitialQuery(q);
        setShowDossier(true);
      } else if (view === 'notes') {
        setShowStudyNotes(true);
      } else if (paper) {
        if (paper.startsWith('cet6')) setActiveCategory('cet6');
        else if (paper.startsWith('kaoyan2')) setActiveCategory('kaoyan2');
        else if (paper.startsWith('ielts')) setActiveCategory('ielts');
        else setActiveCategory('kaoyan1');
        setPendingDeepLink({
          paperId: paper,
          sectionId: section,
          viewMode: mode === 'review_notes' || mode === 'intensive' ? mode : 'exam',
        });
      }
    } catch {
      /* ignore URL parsing errors */
    }
    // #89 Server connection status indicator
    void fetch('./api/health')
      .then((r) => setServerOnline(r.ok))
      .catch(() => setServerOnline(false));
    // 自动同步：iPad 联网就把进度推回电脑，徽标跟着真实探测结果走
    const onAutoSync = (event: Event) => {
      const detail = (event as CustomEvent<SyncStatus>).detail;
      if (!detail) return;
      if (detail.ok) setServerOnline(true);
      else if (detail.error === '电脑不在线') setServerOnline(false);
    };
    window.addEventListener('engprep-auto-sync', onAutoSync);
    const stopAutoSync = startAutoSync();
    // #84 SW update toast trigger
    const onSwUpdate = () => setSwUpdateAvailable(true);
    window.addEventListener('engprep-sw-update', onSwUpdate);
    // #96 System auto dark watcher
    const mq = window.matchMedia?.('(prefers-color-scheme: dark)');
    const onMq = (e: MediaQueryListEvent) => setSysDark(e.matches);
    mq?.addEventListener('change', onMq);
    const onCustomChannels = () => setCustomChannels(loadCustomChannels());
    window.addEventListener('engprep-custom-channels', onCustomChannels);
    const refreshVaultOfflineStatus = () => {
      setOfflineVaultMeta(getOfflineVaultMeta());
      setForceVaultOffline(isForceVaultOfflineMode());
      void getPendingVaultOpsCount().then(setPendingVaultOps).catch(() => {});
    };
    refreshVaultOfflineStatus();
    window.addEventListener('engprep-vault-offline-change', refreshVaultOfflineStatus);
    return () => {
      window.clearTimeout(idleTimer);
      window.removeEventListener('engprep-auto-sync', onAutoSync);
      window.removeEventListener('engprep-sw-update', onSwUpdate);
      window.removeEventListener('engprep-custom-channels', onCustomChannels);
      window.removeEventListener('engprep-vault-offline-change', refreshVaultOfflineStatus);
      mq?.removeEventListener('change', onMq);
      stopAutoSync();
    };
  }, []);

  const needsEnglishPapers =
    (workspaceView === 'subject' && activeSubject === 'english') ||
    workspaceView === 'all_stats' ||
    showQuickSearch ||
    showAnalytics ||
    pendingDeepLink !== null ||
    activeSession !== null;

  // #80 / #99 Async category chunk load (deferred until English or full-stats is actually needed)
  useEffect(() => {
    if (!needsEnglishPapers) return;
    if (lazyPapersByCat[activeCategory]) return;
    setLoadingCategory(true);
    void loadBuiltinPapersByCategory(activeCategory).then((list) => {
      setLazyPapersByCat((prev) => ({ ...prev, [activeCategory]: list }));
      setLoadingCategory(false);
    });
  }, [needsEnglishPapers, activeCategory, lazyPapersByCat]);

  useEffect(() => {
    if (!pendingDeepLink) return;
    const list = lazyPapersByCat[activeCategory] || [];
    const hit = list.find((p) => p.id === pendingDeepLink.paperId);
    if (hit) {
      setActiveSession({
        paperId: hit.id,
        sectionId: pendingDeepLink.sectionId,
        viewMode: pendingDeepLink.viewMode,
      });
      setPendingDeepLink(null);
    }
  }, [pendingDeepLink, lazyPapersByCat, activeCategory]);


  const customPapers = useLiveQuery(() => db.customPapers.toArray(), [], []);
  const allAttempts = useLiveQuery(() => db.attempts.toArray(), [], []);
  const unexportedAnkiCount = useLiveQuery(
    async () => {
      const list = await db.ankiQueue.toArray();
      return list.filter((x) => !x.exportedToAnki).length;
    },
    [],
    0
  );
  const wordDossierCount = useLiveQuery(() => db.wordNotes.count(), [], 0);

  const allPapers: ExamPaper[] = useMemo(() => {
    const builtin = lazyPapersByCat[activeCategory] || [];
    const map = new Map<string, ExamPaper>();
    for (const p of builtin) map.set(p.id, p);
    for (const cp of customPapers || []) map.set(cp.id, cp);
    return Array.from(map.values()).sort((a, b) => b.year - a.year || (b.month || 0) - (a.month || 0));
  }, [customPapers, lazyPapersByCat, activeCategory]);

  const filteredPapers = useMemo(() => {
    return allPapers.filter((p) => {
      if (p.category !== activeCategory) return false;
      if (searchQuery.trim()) {
        const q = searchQuery.toLowerCase();
        const hitTitle = p.title.toLowerCase().includes(q) || String(p.year).includes(q);
        const hitSec = p.sections.some(
          (s) =>
            s.title.toLowerCase().includes(q) ||
            (s.subtitle || '').toLowerCase().includes(q) ||
            s.paragraphs.some((para) => para.toLowerCase().includes(q))
        );
        if (!hitTitle && !hitSec) return false;
      }
      if (topicFilter !== 'all') {
        const cluster = TOPIC_CLUSTERS.find((c) => c.key === topicFilter);
        if (cluster) {
          const textBlob = `${p.title} ${p.sections.map((s) => `${s.title} ${s.subtitle || ''} ${s.paragraphs.slice(0, 2).join(' ')}`).join(' ')}`;
          if (!cluster.keywords.test(textBlob)) return false;
        }
      }
      if (statusFilter !== 'all') {
        const paperAtts = (allAttempts || []).filter((a) => a.paperId === p.id);
        const hasSubmitted = paperAtts.some((a) => a.status === 'submitted');
        if (statusFilter === 'todo' && paperAtts.length > 0) return false;
        if (statusFilter === 'in_progress' && (paperAtts.length === 0 || hasSubmitted)) return false;
        if (statusFilter === 'done' && !hasSubmitted) return false;
      }
      if (sectionFilter !== 'all') {
        return p.sections.some((s) => s.type === sectionFilter);
      }
      return true;
    });
  }, [
    allPapers,
    activeCategory,
    searchQuery,
    sectionFilter,
    topicFilter,
    statusFilter,
    allAttempts,
  ]);

  // #91 Countdown & today study minutes calculation
  const studyBannerStats = useMemo(() => {
    const targetDate = settings.targetExamDate ? new Date(`${settings.targetExamDate}T00:00:00`).getTime() : NaN;
    const daysLeft = Number.isFinite(targetDate)
      ? Math.max(0, Math.ceil((targetDate - Date.now()) / (86400 * 1000)))
      : null;
    const todayKey = new Date().toISOString().slice(0, 10);
    let todaySec = 0;
    for (const att of allAttempts || []) {
      const ts = att.submittedAt || att.startedAt;
      if (ts && new Date(ts).toISOString().slice(0, 10) === todayKey) {
        todaySec += att.elapsedSeconds || 0;
      }
    }
    return {
      daysLeft,
      todayMin: Math.round(todaySec / 60),
      goalMin: settings.dailyGoalMinutes || 45,
    };
  }, [settings.targetExamDate, settings.dailyGoalMinutes, allAttempts]);

  // #44 Ebbinghaus 1 / 3 / 7 / 15-day due review reminders
  const ebbinghausDue = useMemo(() => {
    const now = Date.now();
    const dayMs = 86400 * 1000;
    const intervals = [1, 3, 7, 15];
    const paperMap = new Map(allPapers.map((p) => [p.id, p]));
    const latestByScope = new Map<string, ExamAttempt>();
    for (const att of allAttempts || []) {
      if (att.status !== 'submitted' || !att.submittedAt) continue;
      const key = `${att.paperId}::${att.sectionId || 'full'}`;
      const prev = latestByScope.get(key);
      if (!prev || (att.submittedAt || 0) > (prev.submittedAt || 0)) {
        latestByScope.set(key, att);
      }
    }
    const items: Array<{ attempt: ExamAttempt; paper: ExamPaper; secTitle?: string; dueDay: number }> = [];
    for (const att of latestByScope.values()) {
      const days = Math.floor((now - (att.submittedAt || now)) / dayMs);
      const dueDay = intervals.find((d) => days >= d && days <= d + 1);
      if (!dueDay) continue;
      const p = paperMap.get(att.paperId);
      if (!p) continue;
      const secTitle = att.sectionId ? p.sections.find((s) => s.id === att.sectionId)?.title : undefined;
      items.push({ attempt: att, paper: p, secTitle, dueDay });
    }
    return items.slice(0, 5);
  }, [allAttempts, allPapers]);

  const attemptsByKey = useMemo(() => {
    const map = new Map<
      string,
      {
        rounds: number;
        submitted: boolean;
        latestSubmitted?: ExamAttempt;
        list: ExamAttempt[];
      }
    >();
    for (const att of allAttempts || []) {
      const key = `${att.paperId}::${att.sectionId || 'full'}`;
      const prev = map.get(key) || { rounds: 0, submitted: false, list: [] };
      const list = [...prev.list, att].sort((a, b) => a.round - b.round);
      const latestSubmitted = [...list].reverse().find((x) => x.status === 'submitted');
      map.set(key, {
        rounds: Math.max(prev.rounds, att.round),
        submitted: Boolean(latestSubmitted),
        latestSubmitted,
        list,
      });
    }
    return map;
  }, [allAttempts]);

  const attemptsByPaperId = useMemo(() => {
    const map = new Map<string, ExamAttempt[]>();
    for (const att of allAttempts || []) {
      const list = map.get(att.paperId) || [];
      list.push(att);
      map.set(att.paperId, list);
    }
    for (const [pid, list] of map.entries()) {
      list.sort((a, b) => (b.submittedAt || b.startedAt) - (a.submittedAt || a.startedAt));
      map.set(pid, list);
    }
    return map;
  }, [allAttempts]);

  const handleSaveSettings = async (patch: Partial<AppSettings>) => {
    const next = await updateAppSettings(patch);
    setSettings(next);
  };

  const openPaper = useMemo(
    () => (activeSession ? allPapers.find((p) => p.id === activeSession.paperId) : undefined),
    [activeSession, allPapers]
  );

  const resolvedTheme = resolveUiTheme(settings.paperTheme, sysDark);
  const themeMeta = getUiThemeMeta(resolvedTheme);

  // Sync browser/iPadOS PWA status bar theme-color & boot anti-FOUC cache + Cmd/Ctrl+K quick search
  useEffect(() => {
    const meta = document.querySelector('meta[name="theme-color"]');
    if (meta) {
      meta.setAttribute('content', themeMeta.themeColor);
    }
    try {
      localStorage.setItem(
        'engprep_theme_boot',
        JSON.stringify({
          key: resolvedTheme,
          isDark: themeMeta.isDark,
          bg: themeMeta.swatches[0],
        })
      );
      document.documentElement.setAttribute('data-paper', resolvedTheme);
      document.documentElement.classList.toggle('dark', themeMeta.isDark);
      document.documentElement.style.backgroundColor = themeMeta.swatches[0];
    } catch {
      // ignore storage quota errors
    }
  }, [resolvedTheme, themeMeta]);

  const handleTriggerBidirectionalSync = async () => {
    if (syncingNow) return;
    setSyncingNow(true);
    try {
      const res = await syncBidirectionalNow({ forcePush: true });
      if (res.ok) setServerOnline(true);
      setCallbackBanner(res.ok ? `🔄 ${res.message}` : `⚠️ ${res.message}`);
      window.setTimeout(() => setCallbackBanner(null), 3600);
    } finally {
      setSyncingNow(false);
    }
  };

  const handleQuickRefreshApp = async () => {
    if (refreshingApp) return;
    setRefreshingApp(true);
    try {
      if ('serviceWorker' in navigator) {
        try {
          const reg = await navigator.serviceWorker.getRegistration();
          if (reg) {
            await Promise.race([
              reg.update().catch(() => {}),
              new Promise((resolve) => window.setTimeout(resolve, 1500)),
            ]);
            if (reg.waiting) {
              reg.waiting.postMessage({ type: 'SKIP_WAITING' });
            }
          }
        } catch {
          // ignore SW update check errors
        }
      }
      if (navigator.onLine !== false && 'caches' in window) {
        const controller = typeof AbortController !== 'undefined' ? new AbortController() : null;
        const timer = controller ? window.setTimeout(() => controller.abort(), 1500) : null;
        try {
          const probe = await fetch('./index.html', {
            cache: 'no-store',
            signal: controller ? controller.signal : undefined,
          });
          if (probe.ok && probe.status === 200) {
            const keys = await caches.keys();
            await Promise.all(
              keys
                .filter((k) => k.startsWith('engprep-offline-'))
                .map((k) => caches.delete(k).catch(() => false))
            );
          }
        } catch {
          // Offline or timeout: preserve existing shell cache safely before reload
        } finally {
          if (timer !== null) window.clearTimeout(timer);
        }
      }
    } finally {
      window.location.reload();
    }
  };

  const activeCustomChannel = useMemo(
    () => (activeCustomChannelId ? customChannels.find((c) => c.id === activeCustomChannelId) || null : null),
    [activeCustomChannelId, customChannels]
  );

  const commandPaletteActions: CommandPaletteAction[] = useMemo(
    () => [
      {
        id: 'go-hub',
        title: '> 返回选科首页 / 今日任务总控台',
        subtitle: '总览全科待办任务与分科入口',
        icon: '🏠',
        keywords: ['首页', '选科', '总控台', '总览', 'hub', 'home'],
        run: () => {
          setActiveCustomChannelId(null);
          setWorkspaceView('hub');
        },
      },
      {
        id: 'due-math',
        title: '> 今日到期数学题',
        subtitle: '跳转到考研数学 · 做题模式 · 今日到期',
        icon: '📐',
        keywords: ['数学', '到期', 'math', 'due', 'fuxi'],
        run: () => {
          setActiveCustomChannelId(null);
          setActiveSubject('math');
          setQbankFilterJump({ status: 'due', key: Date.now() });
          setSubjectMode('practice');
          setWorkspaceView('subject');
        },
      },
      {
        id: 'review-concepts-math',
        title: '> 数学考点 FSRS 复习队列',
        subtitle: '进入考研数学 · 复习模式 · 考点笔记记忆轮转',
        icon: '📖',
        keywords: ['数学', '考点', '复习', 'fsrs', 'concept', 'math'],
        run: () => {
          setActiveCustomChannelId(null);
          setActiveSubject('math');
          setReviewTarget('concepts');
          setSubjectMode('review');
          setWorkspaceView('subject');
        },
      },
      {
        id: 'review-concepts-all',
        title: '> 全科考点 FSRS 复习队列',
        subtitle: '含数学、816 自控、政治核心考案、离散数学',
        icon: '🧠',
        keywords: ['全库', '全科', '考点', '复习', '离散数学', '政治', 'concept'],
        run: () => {
          setActiveCustomChannelId(null);
          setActiveSubject('vault');
          setReviewTarget('concepts');
          setSubjectMode('review');
          setWorkspaceView('subject');
        },
      },
      {
        id: 'due-control',
        title: '> 今日到期 816 自控',
        subtitle: '跳转到 816 自控 · 做题模式 · 今日到期',
        icon: '⚙️',
        keywords: ['816', '自控', '到期', 'control', 'due'],
        run: () => {
          setActiveCustomChannelId(null);
          setActiveSubject('control');
          setQbankFilterJump({ status: 'due', key: Date.now() });
          setSubjectMode('practice');
          setWorkspaceView('subject');
        },
      },
      {
        id: 'stats-math',
        title: '> 考研数学统计面板',
        subtitle: '查看数学各章节正确率与薄弱点',
        icon: '📊',
        keywords: ['数学', '统计', 'stats', 'dashboard'],
        run: () => {
          setActiveCustomChannelId(null);
          setActiveSubject('math');
          setSubjectMode('stats');
          setWorkspaceView('subject');
        },
      },
      {
        id: 'stats-control',
        title: '> 816 自控统计面板',
        subtitle: '查看 816 自控各章节掌控度',
        icon: '📈',
        keywords: ['816', '自控', '统计', 'stats', 'control'],
        run: () => {
          setActiveCustomChannelId(null);
          setActiveSubject('control');
          setSubjectMode('stats');
          setWorkspaceView('subject');
        },
      },
      {
        id: 'stats-english',
        title: '> 考研英语统计面板',
        subtitle: '查看阅读题型正确率与错题统计',
        icon: '🔤',
        keywords: ['英语', '统计', 'english', 'stats'],
        run: () => {
          setActiveCustomChannelId(null);
          setActiveSubject('english');
          setSubjectMode('stats');
          setWorkspaceView('subject');
        },
      },
      {
        id: 'politics-notes',
        title: '> 考研政治：统编教材讲义笔记',
        subtitle: '打开 2023 版五科详尽讲义与内置速测卡',
        icon: '🏛️',
        keywords: ['政治', '马原', '毛中特', '习思想', '史纲', '思法', 'politics', '笔记'],
        run: () => {
          setActiveCustomChannelId(null);
          setActiveSubject('politics');
          setSubjectMode('notes');
          setWorkspaceView('subject');
        },
      },
      {
        id: 'politics-practice',
        title: '> 考研政治：选择题刷题 / 50分模拟考',
        subtitle: '进入单多选互刷引擎、错题 FSRS 复习或 50 分限时模拟',
        icon: '✍️',
        keywords: ['政治', '刷题', '模拟考', '多选', 'politics'],
        run: () => {
          setActiveCustomChannelId(null);
          setActiveSubject('politics');
          setSubjectMode('practice');
          setWorkspaceView('subject');
        },
      },
      {
        id: 'vault-notes',
        title: '> 全库知识库笔记',
        subtitle: '打开全科知识库目录树与编辑工作台',
        icon: '💻',
        keywords: ['全库', '笔记', 'vault', 'notes'],
        run: () => {
          setActiveCustomChannelId(null);
          setActiveSubject('vault');
          setSubjectMode('notes');
          setWorkspaceView('subject');
        },
      },
      {
        id: 'open-anki',
        title: '> 打开 Anki 制卡篮',
        subtitle: '查看与导出待复习英语卡片',
        icon: '🗂️',
        keywords: ['anki', '制卡', '导出', '英语'],
        run: () => setShowAnkiDrawer(true),
      },
      {
        id: 'open-dossier',
        title: '> 打开生词词档',
        subtitle: '查看英语生词本与原句反查',
        icon: '📚',
        keywords: ['词档', '生词', '单词', 'english', 'dossier'],
        run: () => setShowDossier(true),
      },
      {
        id: 'bi-sync',
        title: '> 立即双向同步（PC ↔ iPad）',
        subtitle: '拉取合并电脑端快照并推送本机最新记录',
        icon: '🔄',
        keywords: ['同步', 'sync', '备份', 'backup'],
        run: () => void handleTriggerBidirectionalSync(),
      },
      {
        id: 'quick-refresh',
        title: '> 快捷刷新页面 / 拉取最新版本',
        subtitle: '免划掉后台直接重载页面并检测 PWA 最新版本',
        icon: '⚡',
        keywords: ['刷新', '更新', '重载', 'refresh', 'reload', 'update'],
        run: () => void handleQuickRefreshApp(),
      },
      {
        id: 'open-vault-offline',
        title: '> 打开全库离线缓存中心',
        subtitle: '同步全库笔记/题库镜像、分书目断点缓存题图、查看离线待补传队列',
        icon: '📴',
        keywords: ['离线', '缓存', 'offline', 'vault', '全库'],
        run: () => setShowVaultOffline(true),
      },
      {
        id: 'open-settings',
        title: '> 打开设置 / 时光机 / 快捷键',
        subtitle: '配置主题、DeepSeek Key、备份回滚与自定义频道',
        icon: '⚙️',
        keywords: ['设置', '时光机', '快捷键', 'settings', 'timemachine'],
        run: () => setShowSettings(true),
      },
      ...UI_THEME_LIST.map((t) => ({
        id: `theme-${t.key}`,
        title: `> 切换「${t.label}」主题`,
        subtitle: t.desc,
        icon: t.isDark ? '🌙' : '🎨',
        keywords: ['主题', 'theme', t.key, t.label, t.group],
        run: () => void handleSaveSettings({ paperTheme: t.key }),
      })),
      ...customChannels.map((ch) => ({
        id: `custom:${ch.id}`,
        title: `> 频道：${ch.label}`,
        subtitle: `打开自定义知识库频道 (${ch.pathPrefix})`,
        icon: ch.icon,
        keywords: [ch.label, ch.pathPrefix, '自定义', '频道'],
        run: () => {
          setActiveCustomChannelId(ch.id);
          setSubjectMode('notes');
          setWorkspaceView('subject');
        },
      })),
    ],
    [customChannels]
  );

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        setShowQuickSearch((v) => !v);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, []);

  return (
    <div
      data-paper={resolvedTheme}
      className={`h-full w-full bg-[var(--bg-app)] text-[var(--text-primary)] ${
        themeMeta.isDark ? 'dark' : ''
      }`}
    >
      {/* #84 New SW Update Toast */}
      {swUpdateAvailable && (
        <div className="fixed bottom-4 right-4 z-50 flex items-center gap-2 rounded-2xl border border-blue-500/40 bg-blue-600 px-4 py-2.5 text-xs font-bold text-white shadow-xl">
          <span>🚀 发现新版本，点击刷新体验最新优化</span>
          <button
            type="button"
            onClick={() => void handleQuickRefreshApp()}
            className="rounded-lg bg-white px-2.5 py-1 text-blue-700"
          >
            立即更新
          </button>
        </div>
      )}
      {openPaper && activeSession ? (
        <Suspense
          fallback={
            <div className="flex h-full w-full items-center justify-center text-xs font-medium text-[var(--text-secondary)]">
              正在打开做题工作台…
            </div>
          }
        >
          <ExamWorkspace
            paper={openPaper}
            initialSectionId={activeSession.sectionId}
            initialAttemptId={activeSession.attemptId}
            initialViewMode={activeSession.viewMode}
            settings={settings}
            onUpdateSettings={(patch) => void handleSaveSettings(patch)}
            onBack={() => setActiveSession(null)}
          />
        </Suspense>
      ) : showDossier ? (
        <Suspense
          fallback={
            <div className="flex h-full w-full items-center justify-center text-xs font-medium text-[var(--text-secondary)]">
              正在加载生词档案…
            </div>
          }
        >
          <WordDossierPage
            initialQuery={dossierInitialQuery}
            onJumpToSource={(sourceLabel, paperId, sectionId) => {
              const target = parseSourceJumpTarget(sourceLabel, paperId, sectionId);
              if (!target) return;
              if (target.kind === 'video') {
                setShowDossier(false);
                setVideoTarget({ bvid: target.bvid, page: target.page });
                setShowVideoStudio(true);
                return;
              }
              const targetPaper =
                (target.paperId && allPapers.find((p) => p.id === target.paperId)) ||
                (target.yearHint && allPapers.find((p) => p.year === target.yearHint));
              if (targetPaper) {
                setShowDossier(false);
                setActiveSession({
                  paperId: targetPaper.id,
                  sectionId: target.sectionId || targetPaper.sections[0]?.id,
                  viewMode: 'intensive',
                });
              }
            }}
            onBack={() => {
              setShowDossier(false);
              setDossierInitialQuery('');
            }}
          />
        </Suspense>
      ) : (
        <div className="flex h-full w-full flex-col safe-area-bottom">
          {/* Calm Editorial Paper-Tactile Header */}
          {workspaceView !== 'subject' && (
          <header className="safe-area-top flex flex-wrap items-center justify-between gap-2.5 border-b border-[var(--border-subtle)] bg-[var(--bg-panel)]/95 px-4 py-2.5 backdrop-blur-md sm:px-5">
            <div className="flex flex-wrap items-center gap-2.5">
              <button
                type="button"
                onClick={() => {
                  setActiveCustomChannelId(null);
                  setWorkspaceView('hub');
                }}
                title="回到选科工作台首页"
                className="ui-press group flex items-center gap-2.5 rounded-xl pr-1.5 text-left"
              >
                <img
                  src="./icon-192.png"
                  alt="短短考研"
                  className="h-8 w-8 rounded-xl object-cover shadow-xs ring-1 ring-black/10 dark:ring-white/15"
                />
                <span className="text-[15px] font-extrabold tracking-tight group-hover:text-[var(--accent)]">
                  短短考研
                </span>
              </button>

              {/* Unified Cohesive Sync & Offline Cluster */}
              <div className="inline-flex items-center rounded-full border border-[var(--border-subtle)] bg-[var(--bg-card)]/80 p-0.5 text-[11px] font-semibold">
                <span
                  className={`inline-flex items-center gap-1 rounded-full px-2 py-0.5 ${
                    serverOnline === true
                      ? 'text-emerald-700 dark:text-emerald-300'
                      : serverOnline === false
                      ? 'text-amber-800 dark:text-amber-300'
                      : 'text-[var(--text-secondary)]'
                  }`}
                >
                  <span
                    aria-hidden="true"
                    className={`h-1.5 w-1.5 rounded-full ${
                      serverOnline === true ? 'bg-emerald-500' : serverOnline === false ? 'bg-amber-500' : 'bg-stone-400'
                    }`}
                  />
                  <span>{serverOnline === true ? '在线' : serverOnline === false ? '离线' : '连接中'}</span>
                </span>

                <span aria-hidden="true" className="mx-0.5 h-3 w-px bg-[var(--border-subtle)]" />

                <button
                  type="button"
                  disabled={syncingNow}
                  onClick={() => void handleTriggerBidirectionalSync()}
                  title="点击立即执行 PC ↔ iPad 双向增量同步"
                  className="ui-press inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[var(--text-primary)] hover:bg-[var(--bg-panel)] disabled:opacity-50"
                >
                  <RefreshCw className={`h-3 w-3 ${syncingNow ? 'animate-spin text-indigo-500' : 'text-[var(--text-secondary)]'}`} />
                  <span>{syncingNow ? '同步中' : '同步'}</span>
                </button>

                <span aria-hidden="true" className="mx-0.5 h-3 w-px bg-[var(--border-subtle)]" />

                <button
                  type="button"
                  data-testid="vault-offline-header-btn"
                  onClick={() => setShowVaultOffline(true)}
                  title="打开全库离线缓存中心：同步全库笔记/题库与图片包，保证不开电脑也能刷题"
                  className={`ui-press inline-flex items-center gap-1 rounded-full px-2 py-0.5 transition-colors ${
                    forceVaultOffline
                      ? 'bg-amber-500/15 font-bold text-amber-800 dark:text-amber-200'
                      : offlineVaultMeta
                      ? 'font-bold text-emerald-700 dark:text-emerald-300 hover:bg-[var(--bg-panel)]'
                      : 'text-[var(--text-secondary)] hover:bg-[var(--bg-panel)] hover:text-[var(--text-primary)]'
                  }`}
                >
                  <CloudOff className="h-3 w-3" />
                  <span>
                    {forceVaultOffline ? '纯离线' : offlineVaultMeta ? '已离线' : '离线包'}
                  </span>
                  {pendingVaultOps > 0 && (
                    <span className="num-tabular rounded-full bg-amber-600 px-1 text-[9px] font-bold text-white">
                      {pendingVaultOps}
                    </span>
                  )}
                </button>
              </div>

              {workspaceView !== 'hub' && studyBannerStats.daysLeft !== null && (
                <span className="num-tabular hidden items-center gap-1 text-[11px] font-medium text-[var(--text-secondary)] lg:inline-flex">
                  <Clock className="h-3 w-3 opacity-70" />
                  <span>
                    距{settings.targetExamName || '考研'} {studyBannerStats.daysLeft} 天 · 今日 {studyBannerStats.todayMin}/{studyBannerStats.goalMin}m
                  </span>
                </span>
              )}
            </div>

            <div className="flex items-center gap-1.5">
              <button
                type="button"
                data-testid="quick-refresh-btn"
                disabled={refreshingApp}
                onClick={() => void handleQuickRefreshApp()}
                title="快捷刷新页面并检查最新版本（免划掉后台）"
                className="ui-press inline-flex h-8 items-center gap-1.5 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-card)] px-2.5 text-xs font-semibold text-[var(--text-primary)] hover:border-indigo-500/50 disabled:opacity-60"
              >
                <RotateCw className={`h-3.5 w-3.5 text-indigo-600 dark:text-indigo-300 ${refreshingApp ? 'animate-spin' : ''}`} />
                <span className="hidden sm:inline">{refreshingApp ? '刷新中' : '刷新'}</span>
              </button>

              <button
                type="button"
                onClick={() => setShowQuickSearch(true)}
                title="全局快速跳转 (Ctrl/Cmd + K)"
                className="ui-press inline-flex h-8 items-center gap-1.5 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-card)] px-2.5 text-xs font-semibold hover:border-indigo-500/50"
              >
                <Search className="h-3.5 w-3.5 text-[var(--text-secondary)]" />
                <span className="hidden sm:inline">速搜</span>
                <kbd className="hidden rounded border border-[var(--border-subtle)] bg-[var(--bg-panel)] px-1 font-mono text-[10px] text-[var(--text-secondary)] md:inline">
                  ⌘K
                </kbd>
              </button>

              <button
                type="button"
                onClick={() => setShowKbBridge(true)}
                className="ui-press inline-flex h-8 items-center gap-1.5 rounded-xl border border-emerald-500/30 bg-emerald-600/10 px-3 text-xs font-bold text-emerald-700 hover:bg-emerald-600/18 dark:text-emerald-300"
              >
                <BookOpen className="h-3.5 w-3.5" />
                <span>知识库</span>
              </button>

              <ThemeSwitcherButton
                value={settings.paperTheme}
                resolved={resolvedTheme}
                onChange={(paperTheme) => void handleSaveSettings({ paperTheme })}
              />

              <button
                type="button"
                onClick={() => setShowSettings(true)}
                className="ui-press inline-flex h-8 items-center gap-1.5 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-card)] px-3 text-xs font-semibold text-[var(--text-primary)] hover:border-indigo-500/60"
              >
                <Settings className="h-3.5 w-3.5 text-[var(--text-secondary)]" />
                <span>设置{!settings.deepseekApiKey ? ' · Key' : ''}</span>
              </button>
            </div>
          </header>
          )}

          {workspaceView === 'hub' ? (
            <SubjectHubPage
              examName={settings.targetExamName || '考研'}
              daysLeft={studyBannerStats.daysLeft}
              todayMinutes={studyBannerStats.todayMin}
              dailyGoalMinutes={studyBannerStats.goalMin}
              englishDueItems={ebbinghausDue}
              wordDossierCount={wordDossierCount || 0}
              unexportedAnkiCount={unexportedAnkiCount || 0}
              customChannels={customChannels}
              onEnterSubject={(subj, mode, filter) => {
                setActiveCustomChannelId(null);
                setActiveSubject(subj);
                try {
                  localStorage.setItem('engprep_active_subject', subj);
                } catch {
                  // ignore
                }
                if (filter?.reviewTarget) {
                  setReviewTarget(filter.reviewTarget);
                } else if (mode === 'review') {
                  setReviewTarget('questions');
                }
                setSubjectMode(mode || (subj === 'vault' ? 'notes' : 'practice'));
                setQbankFilterJump(filter || null);
                setWorkspaceView('subject');
                saveLastStudyContext({
                  subject: subj,
                  mode: mode || (subj === 'vault' ? 'notes' : 'practice'),
                });
              }}
              onResumeNote={(subj, notePath) => {
                setActiveCustomChannelId(null);
                setActiveSubject(subj);
                try {
                  localStorage.setItem('engprep_active_subject', subj);
                } catch {
                  // ignore
                }
                setVaultOpenTarget({ path: notePath });
                setSubjectMode('notes');
                setWorkspaceView('subject');
              }}
              onEnterCustomChannel={(channelId) => {
                setActiveCustomChannelId(channelId);
                setSubjectMode('notes');
                setWorkspaceView('subject');
              }}
              onOpenAllStats={() => setWorkspaceView('all_stats')}
              onOpenEnglishModal={(modal) => {
                if (modal === 'dossier') setShowDossier(true);
                else if (modal === 'anki') setShowAnkiDrawer(true);
                else if (modal === 'writing') setShowWritingNotes(true);
                else if (modal === 'video') setShowVideoStudio(true);
              }}
            />
          ) : workspaceView === 'all_stats' ? (
            <>
              <div className="flex items-center justify-between gap-2 border-b border-[var(--border-subtle)] bg-[var(--bg-panel)] px-5 py-2 text-xs">
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    data-testid="back-to-hub-btn"
                    onClick={() => setWorkspaceView('hub')}
                    className="inline-flex items-center gap-1 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-card)] px-3 py-1.5 font-bold hover:border-indigo-500"
                  >
                    <ArrowLeft className="h-3.5 w-3.5" /> 返回选科总览
                  </button>
                  <span className="font-extrabold">📊 全科综合学情统计总面板</span>
                </div>
              </div>
              <ErrorBoundary>
                <Suspense
                  fallback={
                    <div className="flex flex-1 items-center justify-center text-xs text-[var(--text-secondary)]">
                      正在加载全科统计面板…
                    </div>
                  }
                >
                  <SubjectStatsPanel
                    subject="vault"
                    papers={allPapers}
                    todayMinutes={studyBannerStats.todayMin}
                    dailyGoalMinutes={studyBannerStats.goalMin}
                    daysToExam={studyBannerStats.daysLeft}
                    onSwitchSubjectAndMode={(subj, mode, filter) => {
                      setActiveCustomChannelId(null);
                      setActiveSubject(subj);
                      if (filter?.reviewTarget) {
                        setReviewTarget(filter.reviewTarget);
                      } else if (mode === 'review') {
                        setReviewTarget('questions');
                      }
                      setQbankFilterJump(filter ? { ...filter, key: Date.now() } : null);
                      setSubjectMode(mode);
                      setWorkspaceView('subject');
                    }}
                    onOpenNoteLink={(subj, link) => {
                      setActiveCustomChannelId(null);
                      setActiveSubject(subj);
                      setVaultOpenTarget(link.includes('/') ? { path: link } : { link });
                      setSubjectMode('notes');
                      setWorkspaceView('subject');
                    }}
                    onOpenEnglishModal={(modal) => {
                      if (modal === 'analytics') setShowAnalytics(true);
                      else if (modal === 'dossier') setShowDossier(true);
                      else if (modal === 'anki') setShowAnkiDrawer(true);
                      else if (modal === 'writing') setShowWritingNotes(true);
                      else if (modal === 'video') setShowVideoStudio(true);
                    }}
                  />
                </Suspense>
              </ErrorBoundary>
            </>
          ) : (
            <>
              {/* Single Unified Slim Top Bar inside Subject Workspaces */}
              <div
                data-testid="single-subject-bar"
                className="safe-area-top flex flex-wrap items-center justify-between gap-2 border-b border-[var(--border-subtle)] bg-[var(--bg-panel)]/95 px-3 py-1.5 backdrop-blur-md"
              >
                <div className="flex min-w-0 flex-wrap items-center gap-1.5 text-xs font-bold">
                  <button
                    type="button"
                    data-testid="back-to-hub-btn"
                    onClick={() => {
                      setActiveCustomChannelId(null);
                      setWorkspaceView('hub');
                    }}
                    className="ui-press inline-flex h-7 items-center gap-1 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-card)] px-2.5 text-xs font-bold hover:border-indigo-500/60"
                  >
                    <ArrowLeft className="h-3.5 w-3.5" />
                    <span>选科目</span>
                  </button>
                  <span className="inline-flex h-7 items-center gap-1 rounded-lg bg-[var(--accent-soft)] px-2.5 font-extrabold text-[var(--text-primary)]">
                    {activeCustomChannel
                      ? `${activeCustomChannel.icon} ${activeCustomChannel.label}`
                      : activeSubject === 'english'
                      ? '🔤 英语'
                      : activeSubject === 'math'
                      ? '📐 数学'
                      : activeSubject === 'control'
                      ? '⚙️ 816'
                      : activeSubject === 'politics'
                      ? '🏛️ 政治'
                      : '💻 全库'}
                  </span>
                  {activeCustomChannel && (
                    <span className="hidden rounded-md bg-[var(--bg-card)] px-2 py-0.5 font-mono text-[10px] text-[var(--text-secondary)] md:inline">
                      {activeCustomChannel.pathPrefix}
                    </span>
                  )}

                  {!activeCustomChannel && (
                    <div className="ml-0.5 flex flex-wrap items-center rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-card)]/90 p-0.5 text-xs font-bold">
                      <button
                        type="button"
                        onClick={() => setSubjectMode('notes')}
                        className={`ui-press rounded-md px-2.5 py-0.5 ${
                          subjectMode === 'notes'
                            ? 'bg-emerald-600 text-white shadow-2xs'
                            : 'text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
                        }`}
                      >
                        📖 {activeSubject === 'vault' ? '全库文档树' : activeSubject === 'politics' ? '考点笔记' : '笔记'}
                      </button>
                      {activeSubject !== 'vault' && (
                        <button
                          type="button"
                          onClick={() => setSubjectMode('practice')}
                          className={`ui-press rounded-md px-2.5 py-0.5 ${
                            subjectMode === 'practice'
                              ? 'bg-blue-600 text-white shadow-2xs'
                              : 'text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
                          }`}
                        >
                          ✍️ {activeSubject === 'politics' ? '选择题刷题' : '做题模式'}
                        </button>
                      )}
                      <button
                        type="button"
                        onClick={() => setSubjectMode('review')}
                        className={`ui-press rounded-md px-2.5 py-0.5 ${
                          subjectMode === 'review'
                            ? 'bg-amber-600 text-white shadow-2xs'
                            : 'text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
                        }`}
                      >
                        🔁 {activeSubject === 'vault' ? '全科到期复习' : activeSubject === 'politics' ? '错题与FSRS复习' : '复习模式'}
                      </button>
                      <button
                        type="button"
                        onClick={() => setSubjectMode('stats')}
                        className={`ui-press rounded-md px-2.5 py-0.5 ${
                          subjectMode === 'stats'
                            ? 'bg-indigo-600 text-white shadow-2xs'
                            : 'text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
                        }`}
                      >
                        📊 统计
                      </button>
                    </div>
                  )}

                  {!activeCustomChannel &&
                    subjectMode === 'review' &&
                    (activeSubject === 'math' ||
                      activeSubject === 'control' ||
                      activeSubject === 'politics' ||
                      activeSubject === 'vault') && (
                      <div
                        data-testid="review-target-switcher"
                        className="ml-0.5 flex items-center rounded-lg border border-amber-500/35 bg-amber-500/8 p-0.5 text-[11px] font-bold"
                      >
                        <button
                          type="button"
                          data-testid="review-target-questions"
                          onClick={() => setReviewTarget('questions')}
                          className={`ui-press rounded-md px-2 py-0.5 ${
                            reviewTarget === 'questions'
                              ? 'bg-amber-600 text-white shadow-2xs'
                              : 'text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
                          }`}
                        >
                          ✍️ 刷题
                        </button>
                        <button
                          type="button"
                          data-testid="review-target-concepts"
                          onClick={() => setReviewTarget('concepts')}
                          className={`ui-press rounded-md px-2 py-0.5 ${
                            reviewTarget === 'concepts'
                              ? 'bg-indigo-600 text-white shadow-2xs'
                              : 'text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
                          }`}
                        >
                          📖 考点
                        </button>
                      </div>
                    )}
                </div>

                {/* Compact Right Global Utilities inside Unified Study Bar */}
                <div className="flex flex-wrap items-center gap-1">
                  <div className="hidden items-center rounded-full border border-[var(--border-subtle)] bg-[var(--bg-card)]/80 p-0.5 text-[10px] font-semibold sm:inline-flex">
                    <button
                      type="button"
                      disabled={syncingNow}
                      onClick={() => void handleTriggerBidirectionalSync()}
                      title={
                        serverOnline === true
                          ? '服务在线 · 点击立即执行双向增量同步'
                          : '点击尝试双向增量同步'
                      }
                      className="ui-press inline-flex items-center gap-1 rounded-full px-1.5 py-0.5 text-[var(--text-primary)] hover:bg-[var(--bg-panel)] disabled:opacity-50"
                    >
                      <span
                        aria-hidden="true"
                        className={`h-1.5 w-1.5 rounded-full ${
                          serverOnline === true ? 'bg-emerald-500' : serverOnline === false ? 'bg-amber-500' : 'bg-stone-400'
                        }`}
                      />
                      <RefreshCw className={`h-2.5 w-2.5 ${syncingNow ? 'animate-spin text-indigo-500' : ''}`} />
                    </button>
                    <button
                      type="button"
                      data-testid="vault-offline-header-btn"
                      onClick={() => setShowVaultOffline(true)}
                      title="全库离线缓存中心"
                      className={`ui-press inline-flex items-center gap-1 rounded-full px-1.5 py-0.5 ${
                        forceVaultOffline
                          ? 'bg-amber-500/15 text-amber-800 dark:text-amber-200'
                          : offlineVaultMeta
                          ? 'text-emerald-700 dark:text-emerald-300'
                          : 'text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
                      }`}
                    >
                      <CloudOff className="h-2.5 w-2.5" />
                      {pendingVaultOps > 0 && (
                        <span className="num-tabular rounded-full bg-amber-600 px-1 text-[9px] text-white">
                          {pendingVaultOps}
                        </span>
                      )}
                    </button>
                  </div>

                  <button
                    type="button"
                    data-testid="quick-refresh-btn"
                    disabled={refreshingApp}
                    onClick={() => void handleQuickRefreshApp()}
                    title="快捷刷新页面并检查最新版本"
                    className="ui-press inline-flex h-7 items-center gap-1 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-card)] px-2 text-xs font-semibold hover:border-indigo-500/50 disabled:opacity-60"
                  >
                    <RotateCw className={`h-3 w-3 text-indigo-600 dark:text-indigo-300 ${refreshingApp ? 'animate-spin' : ''}`} />
                    <span className="hidden lg:inline">{refreshingApp ? '刷新中' : '刷新'}</span>
                  </button>

                  <button
                    type="button"
                    onClick={() => setShowQuickSearch(true)}
                    title="全局快速跳转 (Ctrl/Cmd + K)"
                    className="ui-press inline-flex h-7 items-center gap-1 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-card)] px-2 text-xs font-semibold hover:border-indigo-500/50"
                  >
                    <Search className="h-3 w-3 text-[var(--text-secondary)]" />
                    <span className="hidden lg:inline">速搜</span>
                  </button>

                  <ThemeSwitcherButton
                    value={settings.paperTheme}
                    resolved={resolvedTheme}
                    onChange={(paperTheme) => void handleSaveSettings({ paperTheme })}
                  />

                  <button
                    type="button"
                    onClick={() => setShowSettings(true)}
                    title="设置与 AI Key"
                    className="ui-press inline-flex h-7 items-center gap-1 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-card)] px-2 text-xs font-semibold hover:border-indigo-500/50"
                  >
                    <Settings className="h-3 w-3 text-[var(--text-secondary)]" />
                    {!settings.deepseekApiKey && <span className="text-[10px]">Key</span>}
                  </button>
                </div>
              </div>

          {!activeCustomChannel && activeSubject === 'english' && (
            <div
              data-testid="english-tools-bar"
              className="flex flex-wrap items-center gap-1.5 border-b border-[var(--border-subtle)] bg-[var(--bg-card)]/75 px-5 py-2"
            >
              <span className="mr-1 text-[11px] font-bold text-[var(--text-secondary)]">英语专项工具：</span>
              <button
                type="button"
                onClick={() => setShowDossier(true)}
                className="inline-flex items-center gap-1.5 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-panel)] px-2.5 py-1 text-xs font-semibold hover:border-indigo-500 active:scale-95"
              >
                <BookMarked className="h-3.5 w-3.5 text-indigo-600" />
                <span>词档</span>
                {(wordDossierCount || 0) > 0 && (
                  <span className="rounded-full bg-indigo-600 px-1.5 py-0.2 text-[10px] font-bold text-white">
                    {wordDossierCount}
                  </span>
                )}
              </button>

              <button
                type="button"
                onClick={() => setShowAnkiDrawer(true)}
                className="inline-flex items-center gap-1.5 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-panel)] px-2.5 py-1 text-xs font-semibold hover:border-blue-500 active:scale-95"
              >
                <Layers className="h-3.5 w-3.5 text-blue-600" />
                <span>Anki</span>
                {(unexportedAnkiCount || 0) > 0 && (
                  <span className="rounded-full bg-blue-600 px-1.5 py-0.2 text-[10px] font-bold text-white">
                    {unexportedAnkiCount}
                  </span>
                )}
              </button>

              <button
                type="button"
                onClick={() => setShowStudyNotes(true)}
                className="inline-flex items-center gap-1.5 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-panel)] px-2.5 py-1 text-xs font-semibold hover:border-indigo-500 active:scale-95"
              >
                <BookMarked className="h-3.5 w-3.5 text-indigo-600" />
                <span>攻略笔记</span>
              </button>

              <button
                type="button"
                onClick={() => setShowWritingNotes(true)}
                className="inline-flex items-center gap-1.5 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-panel)] px-2.5 py-1 text-xs font-semibold hover:border-amber-500 active:scale-95"
              >
                <span className="text-sm leading-none">✍️</span>
                <span>作文背诵</span>
              </button>

              <button
                type="button"
                onClick={() => setShowVideoStudio(true)}
                className="inline-flex items-center gap-1.5 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-panel)] px-2.5 py-1 text-xs font-semibold hover:border-emerald-500 active:scale-95"
              >
                <span className="text-sm leading-none">📺</span>
                <span>外刊视频</span>
              </button>

              <button
                type="button"
                onClick={() => setShowAnalytics(true)}
                className="inline-flex items-center gap-1.5 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-panel)] px-2.5 py-1 text-xs font-semibold hover:border-emerald-500 active:scale-95"
              >
                <BarChart3 className="h-3.5 w-3.5 text-emerald-600" />
                <span>学情</span>
              </button>

              <button
                type="button"
                onClick={() => setShowImport(true)}
                className="inline-flex items-center gap-1.5 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-panel)] px-2.5 py-1 text-xs font-semibold hover:border-indigo-500 active:scale-95"
              >
                <FilePlus2 className="h-3.5 w-3.5 text-indigo-600" />
                <span>导题</span>
              </button>
            </div>
          )}

          {activeCustomChannel ? (
            <ErrorBoundary>
              <Suspense
                fallback={
                  <div className="flex flex-1 items-center justify-center text-xs text-[var(--text-secondary)]">
                    正在加载自定义频道「{activeCustomChannel.label}」…
                  </div>
                }
              >
                <VaultNotesWorkspace
                  subject="all"
                  pathPrefix={activeCustomChannel.pathPrefix}
                  initialNotePath={vaultOpenTarget?.path}
                  initialLink={vaultOpenTarget?.link}
                />
              </Suspense>
            </ErrorBoundary>
          ) : activeSubject === 'politics' ? (
            <ErrorBoundary>
              <Suspense
                fallback={
                  <div className="flex flex-1 items-center justify-center text-xs text-[var(--text-secondary)]">
                    正在加载考研政治工作台…
                  </div>
                }
              >
                {subjectMode === 'notes' ? (
                  <VaultNotesWorkspace
                    subject="politics"
                    initialNotePath={vaultOpenTarget?.path}
                    initialLink={vaultOpenTarget?.link}
                  />
                ) : subjectMode === 'review' && reviewTarget === 'concepts' ? (
                  <ConceptReviewWorkspace
                    subject="politics"
                    onOpenInNotes={(rel) => {
                      setVaultOpenTarget({ path: rel });
                      setSubjectMode('notes');
                    }}
                    onSwitchToQuestions={() => setReviewTarget('questions')}
                  />
                ) : (
                  <PoliticsPracticeWorkspace
                    mode={subjectMode === 'stats' ? 'stats' : subjectMode === 'review' ? 'review' : 'practice'}
                    onOpenVaultNote={(rel) => {
                      setVaultOpenTarget({ path: rel });
                      setSubjectMode('notes');
                    }}
                    onSwitchMode={setSubjectMode}
                  />
                )}
              </Suspense>
            </ErrorBoundary>
          ) : subjectMode === 'stats' ? (
            <ErrorBoundary>
              <Suspense
                fallback={
                  <div className="flex flex-1 items-center justify-center text-xs text-[var(--text-secondary)]">
                    正在加载学科统计面板…
                  </div>
                }
              >
                <SubjectStatsPanel
                  subject={activeSubject}
                  papers={allPapers}
                  todayMinutes={studyBannerStats.todayMin}
                  dailyGoalMinutes={studyBannerStats.goalMin}
                  daysToExam={studyBannerStats.daysLeft}
                  onSwitchSubjectAndMode={(subj, mode, filter) => {
                    setActiveSubject(subj);
                    try {
                      localStorage.setItem('engprep_active_subject', subj);
                    } catch {
                      // ignore
                    }
                    if (filter?.reviewTarget) {
                      setReviewTarget(filter.reviewTarget);
                    } else if (mode === 'review') {
                      setReviewTarget('questions');
                    }
                    if (filter) {
                      setQbankFilterJump({ ...filter, key: Date.now() });
                    } else {
                      setQbankFilterJump(null);
                    }
                    setSubjectMode(mode);
                  }}
                  onOpenNoteLink={(subj, link) => {
                    setActiveSubject(subj);
                    setVaultOpenTarget(link.includes('/') ? { path: link } : { link });
                    setSubjectMode('notes');
                  }}
                  onOpenEnglishModal={(modal) => {
                    if (modal === 'analytics') setShowAnalytics(true);
                    else if (modal === 'dossier') setShowDossier(true);
                    else if (modal === 'anki') setShowAnkiDrawer(true);
                    else if (modal === 'writing') setShowWritingNotes(true);
                    else if (modal === 'video') setShowVideoStudio(true);
                  }}
                />
              </Suspense>
            </ErrorBoundary>
          ) : activeSubject === 'math' || activeSubject === 'control' || activeSubject === 'vault' ? (
            <ErrorBoundary>
              <Suspense
                fallback={
                  <div className="flex flex-1 items-center justify-center text-xs text-[var(--text-secondary)]">
                    正在加载{activeSubject === 'math' ? '考研数学' : activeSubject === 'control' ? '816 自控' : '知识库'}工作台…
                  </div>
                }
              >
                {subjectMode === 'notes' ? (
                  <VaultNotesWorkspace
                    subject={activeSubject === 'vault' ? 'all' : activeSubject}
                    initialNotePath={vaultOpenTarget?.path}
                    initialLink={vaultOpenTarget?.link}
                    onJumpToQuestion={(lq) => {
                      const targetSubj: SubjectChannel =
                        lq.rel.startsWith('考研自控/')
                          ? 'control'
                          : lq.rel.startsWith('考研数学/')
                          ? 'math'
                          : activeSubject === 'vault'
                          ? 'math'
                          : activeSubject;
                      setActiveSubject(targetSubj);
                      setQbankFilterJump({ q: lq.id, status: 'all', key: Date.now() });
                      setSubjectMode('practice');
                    }}
                  />
                ) : subjectMode === 'review' && reviewTarget === 'concepts' ? (
                  <ConceptReviewWorkspace
                    subject={activeSubject === 'vault' ? 'all' : activeSubject}
                    onOpenInNotes={(rel, noteSubj) => {
                      if (
                        activeSubject === 'vault' &&
                        (noteSubj === 'math' || noteSubj === 'control' || noteSubj === 'politics' || noteSubj === 'english')
                      ) {
                        setActiveSubject(noteSubj);
                      }
                      setVaultOpenTarget({ path: rel });
                      setSubjectMode('notes');
                    }}
                    onJumpToQuestion={(lq) => {
                      const targetSubj: SubjectChannel =
                        lq.rel.startsWith('考研自控/')
                          ? 'control'
                          : lq.rel.startsWith('考研数学/')
                          ? 'math'
                          : activeSubject === 'vault'
                          ? 'math'
                          : activeSubject;
                      setActiveSubject(targetSubj);
                      setQbankFilterJump({ q: lq.id, status: 'all', key: Date.now() });
                      setSubjectMode('practice');
                    }}
                    onSwitchToQuestions={() => setReviewTarget('questions')}
                  />
                ) : (
                  <QuestionBankWorkspace
                    subject={activeSubject === 'vault' ? 'all' : activeSubject}
                    mode={subjectMode === 'review' ? 'review' : 'practice'}
                    initialFilter={qbankFilterJump}
                  />
                )}
              </Suspense>
            </ErrorBoundary>
          ) : subjectMode === 'notes' ? (
            <ErrorBoundary>
              <Suspense
                fallback={
                  <div className="flex flex-1 items-center justify-center text-xs text-[var(--text-secondary)]">
                    正在加载英语知识库笔记…
                  </div>
                }
              >
                <VaultNotesWorkspace
                  subject="english"
                  initialNotePath={vaultOpenTarget?.path}
                  initialLink={vaultOpenTarget?.link}
                />
              </Suspense>
            </ErrorBoundary>
          ) : subjectMode === 'review' ? (
            <main className="ipad-scroll flex-1 px-5 py-5">
              <div className="mx-auto max-w-5xl space-y-5">
                <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
                  <button
                    type="button"
                    onClick={() => setShowDossier(true)}
                    className="rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-panel)] p-4 text-left hover:border-indigo-500"
                  >
                    <div className="text-xs font-extrabold text-indigo-600 dark:text-indigo-300">📚 生词词档</div>
                    <div className="mt-1 text-lg font-extrabold">{wordDossierCount || 0} 词</div>
                    <div className="text-[11px] text-[var(--text-secondary)]">一词多义 · 一键反查原句</div>
                  </button>
                  <button
                    type="button"
                    onClick={() => setShowAnkiDrawer(true)}
                    className="rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-panel)] p-4 text-left hover:border-blue-500"
                  >
                    <div className="text-xs font-extrabold text-blue-600 dark:text-blue-300">🗂️ Anki 制卡篮</div>
                    <div className="mt-1 text-lg font-extrabold">{unexportedAnkiCount || 0} 待导出</div>
                    <div className="text-[11px] text-[var(--text-secondary)]">导卡至 iPad / Anki</div>
                  </button>
                  <button
                    type="button"
                    onClick={() => setShowWritingNotes(true)}
                    className="rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-panel)] p-4 text-left hover:border-amber-500"
                  >
                    <div className="text-xs font-extrabold text-amber-600 dark:text-amber-300">✍️ 作文背诵笔记本</div>
                    <div className="mt-1 text-lg font-extrabold">挖空默写</div>
                    <div className="text-[11px] text-[var(--text-secondary)]">英一图画 · 英二图表 · 185卡</div>
                  </button>
                  <button
                    type="button"
                    onClick={() => setShowVideoStudio(true)}
                    className="rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-panel)] p-4 text-left hover:border-emerald-500"
                  >
                    <div className="text-xs font-extrabold text-emerald-600 dark:text-emerald-300">📺 外刊视频精读</div>
                    <div className="mt-1 text-lg font-extrabold">28 集 1080P</div>
                    <div className="text-[11px] text-[var(--text-secondary)]">时间轴定位 · AB复读 · 批注</div>
                  </button>
                </div>

                <div className="space-y-2.5">
                  <h2 className="text-sm font-extrabold">🔁 已提交真题精读 & 错题复盘记录</h2>
                  {allPapers
                    .filter((p) => {
                      const list = attemptsByPaperId.get(p.id) || [];
                      return list.some((a) => a.status === 'submitted');
                    })
                    .slice(0, 20)
                    .map((p) => {
                      const list = (attemptsByPaperId.get(p.id) || []).filter((a) => a.status === 'submitted');
                      const latest = list[list.length - 1];
                      return (
                        <div
                          key={p.id}
                          className="flex flex-wrap items-center justify-between gap-2 rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-panel)] px-4 py-3 text-xs"
                        >
                          <div>
                            <div className="font-bold">{p.title}</div>
                            <div className="text-[11px] text-[var(--text-secondary)]">
                              已完成 {list.length} 轮提交 · 可进入复习版对照手写笔迹与全篇句式结构图
                            </div>
                          </div>
                          <button
                            type="button"
                            onClick={() =>
                              setActiveSession({
                                paperId: p.id,
                                sectionId: latest?.sectionId,
                                attemptId: latest?.id,
                                viewMode: 'review_notes',
                              })
                            }
                            className="rounded-xl bg-emerald-600 px-3 py-1.5 font-bold text-white hover:bg-emerald-700"
                          >
                            📖 进入复习版
                          </button>
                        </div>
                      );
                    })}
                </div>
              </div>
            </main>
          ) : (
            <>
              {/* Clean Single-Row Category Switch & Compact Filters */}
          <div className="flex flex-wrap items-center justify-between gap-2.5 border-b border-[var(--border-subtle)] bg-[var(--bg-card)]/65 px-5 py-2.5">
            <div className="flex items-center rounded-xl bg-[var(--bg-panel)] p-0.5 text-xs font-bold">
              {[
                { key: 'kaoyan1' as const, label: '考研英一' },
                { key: 'kaoyan2' as const, label: '考研英二' },
                { key: 'cet6' as const, label: '大学六级' },
                { key: 'ielts' as const, label: '雅思真题' },
              ].map((cat) => (
                <button
                  key={cat.key}
                  type="button"
                  onClick={() => {
                    setActiveCategory(cat.key);
                    setSectionFilter('all');
                  }}
                  className={`rounded-lg px-3 py-1.5 transition-colors ${
                    activeCategory === cat.key
                      ? 'bg-blue-600 text-white shadow-2xs'
                      : 'text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
                  }`}
                >
                  {cat.label}
                </button>
              ))}
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <div className="relative">
                <Search className="pointer-events-none absolute top-1/2 left-2.5 h-3.5 w-3.5 -translate-y-1/2 text-[var(--text-secondary)]" />
                <input
                  type="text"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder="搜年份或关键词…"
                  className="w-44 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-panel)] py-1 pr-2.5 pl-7 text-xs focus:border-blue-500 focus:outline-none"
                />
              </div>

              <select
                value={sectionFilter}
                onChange={(e) => setSectionFilter(e.target.value as 'all' | SectionType)}
                className="rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-panel)] px-2.5 py-1 text-xs font-semibold focus:outline-none"
              >
                {SECTION_TYPE_FILTER_LABELS.map((f) => (
                  <option key={f.key} value={f.key}>
                    {f.label}
                  </option>
                ))}
              </select>

              <select
                value={topicFilter}
                onChange={(e) => setTopicFilter(e.target.value)}
                className="rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-panel)] px-2.5 py-1 text-xs font-semibold focus:outline-none"
              >
                {TOPIC_CLUSTERS.map((c) => (
                  <option key={c.key} value={c.key}>
                    {c.label}
                  </option>
                ))}
              </select>

              <select
                value={statusFilter}
                onChange={(e) =>
                  setStatusFilter(
                    e.target.value as 'all' | 'todo' | 'in_progress' | 'done'
                  )
                }
                className="rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-panel)] px-2.5 py-1 text-xs font-semibold focus:outline-none"
              >
                <option value="all">全部进度</option>
                <option value="todo">待刷</option>
                <option value="in_progress">进行中</option>
                <option value="done">已交卷</option>
              </select>
            </div>
          </div>

          {/* #44 Ebbinghaus Review Reminder Banner */}
          {ebbinghausDue.length > 0 && (
            <div className="border-b border-amber-500/30 bg-amber-500/[0.08] px-6 py-2 text-xs">
              <div className="mx-auto flex max-w-7xl flex-wrap items-center gap-2">
                <span className="font-extrabold text-amber-800 dark:text-amber-200">
                  🧠 艾宾浩斯抗遗忘提醒：
                </span>
                {ebbinghausDue.map((item) => (
                  <button
                    key={item.attempt.id}
                    type="button"
                    onClick={() =>
                      setActiveSession({
                        paperId: item.paper.id,
                        sectionId: item.attempt.sectionId,
                        attemptId: item.attempt.id,
                        viewMode: 'review_notes',
                      })
                    }
                    className="rounded-lg border border-amber-500/35 bg-[var(--bg-panel)] px-2.5 py-1 font-semibold hover:border-amber-600"
                  >
                    第{item.dueDay}天复盘 · {item.paper.year} {item.secTitle || item.paper.title} →
                  </button>
                ))}
              </div>
            </div>
          )}

          {/* Paper Cards Grid */}
          <main className="ipad-scroll flex-1 p-6">
            {/* #99 Smooth Loading Skeleton during lazy category transitions */}
            {loadingCategory && filteredPapers.length === 0 ? (
              <div className="mx-auto grid max-w-7xl grid-cols-1 gap-4 lg:grid-cols-2">
                {[1, 2, 3, 4].map((n) => (
                  <div
                    key={n}
                    className="h-44 animate-pulse rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-panel)]/70 p-5"
                  />
                ))}
              </div>
            ) : filteredPapers.length === 0 ? (
              <div className="mx-auto max-w-xl rounded-2xl border border-dashed border-[var(--border-subtle)] bg-[var(--bg-panel)] p-10 text-center text-xs text-[var(--text-secondary)] space-y-2">
                <div className="text-sm font-extrabold text-[var(--text-primary)]">
                  当前分类暂无匹配试卷
                </div>
                <p>你可以点击右上角「导题」拍照或粘贴考研英二 / 雅思真题自动入库，或切换筛选条件。</p>
              </div>
            ) : (
            <div className="mx-auto grid max-w-7xl grid-cols-1 gap-4 lg:grid-cols-2">
              {filteredPapers.map((paper) => {
                const fullStatus = attemptsByKey.get(`${paper.id}::full`);
                const paperAttempts = attemptsByPaperId.get(paper.id) || [];
                const visibleSecs =
                  sectionFilter === 'all'
                    ? paper.sections
                    : paper.sections.filter((s) => s.type === sectionFilter);

                return (
                  <div
                    key={paper.id}
                    className="flex flex-col justify-between rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-panel)] p-5 shadow-2xs transition-shadow hover:shadow-md"
                  >
                    <div>
                      <div className="flex flex-wrap items-start justify-between gap-3">
                        <div>
                          <div className="flex items-center gap-2">
                            <span className="rounded-lg bg-blue-600/15 px-2.5 py-0.5 font-mono text-xs font-extrabold text-blue-700 dark:text-blue-300">
                              {paper.year}
                              {paper.month ? `.${String(paper.month).padStart(2, '0')}` : ''}
                            </span>
                            <h2 className="text-base font-extrabold">{paper.title}</h2>
                          </div>
                          <p className="mt-1 flex flex-wrap items-center gap-3 text-xs text-[var(--text-secondary)]">
                            <span className="inline-flex items-center gap-1">
                              <Clock className="h-3.5 w-3.5" /> 全卷限时 {paper.durationMinutes} 分钟
                            </span>
                            <span>共 {paper.sections.length} 个题型篇章模块</span>
                            {fullStatus && (
                              <span className="font-semibold text-emerald-600">
                                · 整卷已开启至第{fullStatus.rounds}刷
                              </span>
                            )}
                          </p>
                        </div>

                        <div className="flex flex-wrap items-center gap-1.5">
                          {fullStatus?.latestSubmitted && (
                            <button
                              type="button"
                              onClick={() =>
                                setActiveSession({
                                  paperId: paper.id,
                                  attemptId: fullStatus.latestSubmitted?.id,
                                  viewMode: 'review_notes',
                                })
                              }
                              className="inline-flex shrink-0 items-center gap-1 rounded-xl border border-emerald-500/40 bg-emerald-500/12 px-3 py-2 text-xs font-bold text-emerald-800 hover:bg-emerald-500/20 active:scale-95 dark:text-emerald-300"
                            >
                              <BookOpen className="h-3.5 w-3.5" />
                              <span>整卷复习版</span>
                            </button>
                          )}

                          {paperAttempts.length > 0 && (
                            <button
                              type="button"
                              onClick={() => setHistoryPaperId(paper.id)}
                              className="inline-flex shrink-0 items-center gap-1 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-card)] px-2.5 py-2 text-xs font-semibold hover:border-blue-500 active:scale-95"
                            >
                              <History className="h-3.5 w-3.5" />
                              <span>记录({paperAttempts.length})</span>
                            </button>
                          )}

                          <button
                            type="button"
                            onClick={() => setActiveSession({ paperId: paper.id })}
                            className="inline-flex shrink-0 items-center gap-1.5 rounded-xl bg-blue-600 px-3.5 py-2 text-xs font-bold text-white shadow-xs hover:bg-blue-700 active:scale-95"
                          >
                            <Play className="h-3.5 w-3.5" />
                            <span>整套模考</span>
                          </button>
                        </div>
                      </div>

                      {/* Single-Section Quick Practice Pills */}
                      <div className="mt-3.5 border-t border-[var(--border-subtle)]/70 pt-3">
                        <div className="mb-2 text-[11px] font-semibold text-[var(--text-secondary)]">
                          分篇练习
                        </div>
                        <div className="flex flex-wrap gap-2">
                          {visibleSecs.map((sec) => {
                            const secStat = attemptsByKey.get(`${paper.id}::${sec.id}`);
                            const sourceAtt = secStat?.latestSubmitted || fullStatus?.latestSubmitted;
                            const objQs = sec.questions.filter((q) => Boolean(q.options?.length || sec.wordBank?.length));
                            const secAcc =
                              sourceAtt && objQs.length > 0
                                ? Math.round(
                                    (objQs.filter(
                                      (q) =>
                                        (sourceAtt.userAnswers[q.id] || '').trim().toUpperCase() ===
                                        q.answer.trim().toUpperCase()
                                    ).length /
                                      objQs.length) *
                                      100
                                  )
                                : null;
                            return (
                              <div
                                key={sec.id}
                                className={`inline-flex items-center overflow-hidden rounded-xl border text-xs font-semibold transition-all ${
                                  secStat?.submitted || fullStatus?.submitted
                                    ? 'border-emerald-500/40 bg-emerald-500/10 text-emerald-800 dark:text-emerald-300'
                                    : 'border-[var(--border-subtle)] bg-[var(--bg-card)] hover:border-blue-500'
                                }`}
                              >
                                <button
                                  type="button"
                                  onClick={() =>
                                    setActiveSession({ paperId: paper.id, sectionId: sec.id })
                                  }
                                  className="inline-flex items-center gap-1.5 px-3 py-1.5 hover:bg-black/[0.03] active:scale-95"
                                >
                                  {(secStat?.submitted || fullStatus?.submitted) && (
                                    <CheckCircle2 className="h-3.5 w-3.5 text-emerald-600" />
                                  )}
                                  <span>{sec.title}</span>
                                  <span className="text-[10px] opacity-65">
                                    {sec.suggestedMinutes}m
                                  </span>
                                  {secAcc !== null && (
                                    <span
                                      className={`rounded px-1 text-[10px] font-bold ${
                                        secAcc >= 80
                                          ? 'bg-emerald-500/20 text-emerald-700 dark:text-emerald-300'
                                          : 'bg-amber-500/20 text-amber-800 dark:text-amber-200'
                                      }`}
                                    >
                                      {secAcc}%
                                    </span>
                                  )}
                                  {secStat && secStat.rounds > 1 && (
                                    <span className="rounded bg-indigo-500/20 px-1 text-[10px] font-bold text-indigo-700 dark:text-indigo-300">
                                      {secStat.rounds}刷
                                    </span>
                                  )}
                                </button>

                                {secStat?.latestSubmitted && (
                                  <button
                                    type="button"
                                    title="直接进入精读与手写笔记复习版"
                                    onClick={() =>
                                      setActiveSession({
                                        paperId: paper.id,
                                        sectionId: sec.id,
                                        attemptId: secStat.latestSubmitted?.id,
                                        viewMode: 'review_notes',
                                      })
                                    }
                                    className="border-l border-emerald-500/30 bg-emerald-600/12 px-2.5 py-1.5 text-[11px] font-bold text-emerald-800 hover:bg-emerald-600/25 dark:text-emerald-200"
                                  >
                                    📖 复习版
                                  </button>
                                )}
                              </div>
                            );
                          })}
                        </div>
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
            )}
          </main>
            </>
          )}
            </>
          )}
        </div>
      )}

      {/* Callback Toast */}
      {callbackBanner && (
        <div className="fixed top-5 left-1/2 z-50 -translate-x-1/2 rounded-full bg-emerald-700 px-5 py-2 text-xs font-bold text-white shadow-lg">
          {callbackBanner}
        </div>
      )}

      {/* Drawers & Modals */}
      <Suspense fallback={null}>
        {showAnkiDrawer && <AnkiBasketDrawer onClose={() => setShowAnkiDrawer(false)} />}
        {showAnalytics && (
          <AnalyticsModal
            papers={allPapers}
            onClose={() => setShowAnalytics(false)}
            onJumpToAttempt={(paperId, sectionId, attemptId) =>
              setActiveSession({
                paperId,
                sectionId,
                attemptId,
                viewMode: 'review_notes',
              })
            }
          />
        )}
        {showImport && (
          <ImportPaperModal
            onClose={() => setShowImport(false)}
            onImported={() => setShowImport(false)}
          />
        )}
        {showSettings && (
          <SettingsModal
            settings={settings}
            onSave={handleSaveSettings}
            onClose={() => setShowSettings(false)}
          />
        )}
        {showStudyNotes && (
          <StudyNotesModal onClose={() => setShowStudyNotes(false)} />
        )}
        {showWritingNotes && (
          <WritingNotesModal onClose={() => setShowWritingNotes(false)} />
        )}
        {showVideoStudio && (
          <ErrorBoundary>
            <VideoIntensiveWorkspace
              fontSizePx={Math.round(17 * (settings.fontSizeScale || 1))}
              fontFamily={settings.readingFontFamily || 'serif'}
              initialBvid={videoTarget?.bvid}
              initialPage={videoTarget?.page}
              onBack={() => {
                setShowVideoStudio(false);
                setVideoTarget(null);
              }}
            />
          </ErrorBoundary>
        )}
        {showQuickSearch && (
          <QuickSearchModal
            papers={allPapers}
            commands={commandPaletteActions}
            onOpenPaper={(paperId) => {
              setActiveCustomChannelId(null);
              setActiveSubject('english');
              setSubjectMode('practice');
              setWorkspaceView('subject');
              setActiveSession({ paperId });
            }}
            onOpenGrammar={() => setShowStudyNotes(true)}
            onOpenVideo={(bvid, page) => {
              setVideoTarget({ bvid, page });
              setShowVideoStudio(true);
            }}
            onOpenWord={(lemma) => {
              setDossierInitialQuery(lemma);
              setShowDossier(true);
            }}
            onOpenVaultNote={(rel, subject) => {
              setActiveCustomChannelId(null);
              setActiveSubject(
                subject === 'math' ||
                  subject === 'control' ||
                  subject === 'english' ||
                  subject === 'politics'
                  ? subject
                  : 'vault'
              );
              setSubjectMode('notes');
              setVaultOpenTarget({ path: rel });
              setWorkspaceView('subject');
            }}
            onClose={() => setShowQuickSearch(false)}
          />
        )}
        {showKbBridge && (
          <KbBridgeModal onClose={() => setShowKbBridge(false)} />
        )}
        {showVaultOffline && (
          <VaultOfflineModal onClose={() => setShowVaultOffline(false)} />
        )}
      </Suspense>

      {/* Attempt History & Delete / Review Version Modal */}
      {historyPaperId && (() => {
        const targetPaper = allPapers.find((p) => p.id === historyPaperId);
        if (!targetPaper) return null;
        const list = attemptsByPaperId.get(targetPaper.id) || [];
        return (
          <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/45 p-4 backdrop-blur-xs">
            <div className="flex max-h-[82vh] w-full max-w-2xl flex-col rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-panel)] shadow-2xl">
              <div className="flex items-center justify-between border-b border-[var(--border-subtle)] px-5 py-3.5">
                <div>
                  <h3 className="text-sm font-extrabold">📋 刷题记录与复习版入口</h3>
                  <p className="text-xs text-[var(--text-secondary)]">{targetPaper.title}</p>
                </div>
                <div className="flex items-center gap-2">
                  {list.length > 1 && (
                    <button
                      type="button"
                      onClick={() => {
                        void cleanupEmptyDuplicateAttempts(targetPaper.id).then((removed) => {
                          setCallbackBanner(
                            removed > 0
                              ? `🧹 已清理 ${removed} 条空白重复记录`
                              : '当前没有多余的空白重复记录'
                          );
                          window.setTimeout(() => setCallbackBanner(null), 2600);
                        });
                      }}
                      className="rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-card)] px-2.5 py-1 text-[11px] font-semibold hover:border-blue-500"
                    >
                      🧹 清理空记录
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={() => setHistoryPaperId(null)}
                    className="rounded-lg p-1.5 hover:bg-stone-500/15"
                  >
                    <X className="h-4 w-4" />
                  </button>
                </div>
              </div>

              <div className="ipad-scroll flex-1 space-y-2.5 p-4">
                {list.length === 0 ? (
                  <p className="py-6 text-center text-xs text-[var(--text-secondary)]">
                    本卷暂无刷题记录
                  </p>
                ) : (
                  list.map((att) => {
                    const sec = att.sectionId
                      ? targetPaper.sections.find((s) => s.id === att.sectionId)
                      : undefined;
                    const scopeTitle = sec ? sec.title : '整套模考（全卷）';
                    const qs = sec
                      ? sec.questions
                      : targetPaper.sections.flatMap((s) => s.questions);
                    const objQs = qs.filter(
                      (q) =>
                        Boolean(q.options?.length) ||
                        Boolean(
                          (sec || targetPaper.sections.find((s) => s.questions.some((x) => x.id === q.id)))
                            ?.wordBank?.length
                        )
                    );
                    const correctCount = objQs.filter(
                      (q) =>
                        (att.userAnswers[q.id] || '').trim().toUpperCase() ===
                        q.answer.trim().toUpperCase()
                    ).length;
                    const timeStr = new Date(att.submittedAt || att.startedAt).toLocaleString(
                      'zh-CN',
                      { month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit' }
                    );
                    const label = `${scopeTitle} · 第${att.round}刷`;
                    const scopeIds = sec
                      ? [sec.id]
                      : targetPaper.sections.map((s) => s.id);

                    return (
                      <div
                        key={att.id}
                        className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-card)] px-3.5 py-2.5 text-xs"
                      >
                        <div className="space-y-0.5">
                          <div className="flex flex-wrap items-center gap-2">
                            <span className="font-bold">{label}</span>
                            <span
                              className={`rounded-md px-1.5 py-0.5 text-[10px] font-bold ${
                                att.status === 'submitted'
                                  ? 'bg-emerald-500/15 text-emerald-700 dark:text-emerald-300'
                                  : 'bg-amber-500/15 text-amber-800 dark:text-amber-300'
                              }`}
                            >
                              {att.status === 'submitted' ? '已交卷' : '作答中'}
                            </span>
                            {att.status === 'submitted' && objQs.length > 0 && (
                              <span className="font-mono font-semibold text-blue-700 dark:text-blue-300">
                                {correctCount}/{objQs.length} 对
                              </span>
                            )}
                          </div>
                          <div className="text-[11px] text-[var(--text-secondary)]">
                            {timeStr} · 用时 {Math.floor((att.elapsedSeconds || 0) / 60)}m{' '}
                            {(att.elapsedSeconds || 0) % 60}s · 盲标 {att.blindMarkedWords?.length || 0} 词
                          </div>
                        </div>

                        <div className="flex items-center gap-1.5">
                          {att.status === 'submitted' && (
                            <button
                              type="button"
                              onClick={() => {
                                setHistoryPaperId(null);
                                setActiveSession({
                                  paperId: targetPaper.id,
                                  sectionId: att.sectionId,
                                  attemptId: att.id,
                                  viewMode: 'review_notes',
                                });
                              }}
                              className="inline-flex items-center gap-1 rounded-lg bg-emerald-600 px-2.5 py-1 font-bold text-white"
                            >
                              <BookOpen className="h-3 w-3" /> 复习版
                            </button>
                          )}

                          <button
                            type="button"
                            onClick={() => {
                              setHistoryPaperId(null);
                              setActiveSession({
                                paperId: targetPaper.id,
                                sectionId: att.sectionId,
                                attemptId: att.id,
                              });
                            }}
                            className="rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-panel)] px-2.5 py-1 font-semibold"
                          >
                            {att.status === 'submitted' ? '看原卷' : '继续做'}
                          </button>

                          <button
                            type="button"
                            title="删除该次记录"
                            onClick={() =>
                              setBookshelfDeleteTarget({
                                attempt: att,
                                label,
                                scopeSectionIds: scopeIds,
                              })
                            }
                            className="inline-flex items-center gap-1 rounded-lg border border-rose-500/35 bg-rose-500/10 px-2 py-1 font-semibold text-rose-700 hover:bg-rose-500/20 dark:text-rose-300"
                          >
                            <Trash2 className="h-3 w-3" /> 删除
                          </button>
                        </div>
                      </div>
                    );
                  })
                )}
              </div>
            </div>
          </div>
        );
      })()}

      {/* Bookshelf Delete Confirmation Modal */}
      {bookshelfDeleteTarget && (
        <div className="fixed inset-0 z-[60] flex items-center justify-center bg-black/50 p-4 backdrop-blur-xs">
          <div className="w-full max-w-sm rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-panel)] p-5 shadow-2xl space-y-4">
            <h3 className="text-sm font-extrabold">
              确认删除「{bookshelfDeleteTarget.label}」？
            </h3>
            <p className="text-xs leading-relaxed text-[var(--text-secondary)]">
              将清除这次刷题的答案记录、AI 批改评语与对应手写笔迹；已生成的逐句精读拆解和 Anki 词卡库会继续保留。
            </p>
            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setBookshelfDeleteTarget(null)}
                className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-card)] px-3.5 py-1.5 text-xs font-semibold"
              >
                取消
              </button>
              <button
                type="button"
                onClick={() => {
                  const target = bookshelfDeleteTarget;
                  void deleteAttemptWithStrokes(target.attempt, target.scopeSectionIds).then(
                    () => {
                      setBookshelfDeleteTarget(null);
                      setCallbackBanner(`🗑️ 已删除 ${target.label}`);
                      window.setTimeout(() => setCallbackBanner(null), 2600);
                    }
                  );
                }}
                className="rounded-xl bg-rose-600 px-3.5 py-1.5 text-xs font-bold text-white"
              >
                确认删除
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

export default App;
