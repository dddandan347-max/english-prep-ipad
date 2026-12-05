import React, { useState, useEffect, useMemo } from 'react';
import { useLiveQuery } from 'dexie-react-hooks';
import {
  BookOpen,
  GraduationCap,
  Layers,
  BookMarked,
  BarChart3,
  FilePlus2,
  Settings,
  Clock,
  Play,
  CheckCircle2,
  Sparkles,
  Search,
  History,
  Trash2,
  X,
} from 'lucide-react';
import { BUILTIN_PAPERS, loadBuiltinPapersByCategory } from './data';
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
import { ExamWorkspace } from './components/ExamWorkspace';
import { AnkiBasketDrawer } from './components/AnkiBasketDrawer';
import { AnalyticsModal } from './components/AnalyticsModal';
import { ImportPaperModal } from './components/ImportPaperModal';
import { SettingsModal } from './components/SettingsModal';
import { WordDossierPage } from './components/WordDossierPage';
import { StudyNotesModal } from './components/StudyNotesModal';
import { startAutoSync } from './services/autoSyncService';
import type { SyncStatus } from './services/autoSyncService';
import {
  loadPrebuiltPack,
  type PrebuiltIntensivePack,
} from './services/prebuiltIntensiveService';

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
    'all' | 'todo' | 'in_progress' | 'done' | 'intensive'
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
  const [prebuiltPacksByCat, setPrebuiltPacksByCat] = useState<
    Partial<Record<ExamCategory, PrebuiltIntensivePack | null>>
  >({});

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
  const [showStudyNotes, setShowStudyNotes] = useState(false);
  const [historyPaperId, setHistoryPaperId] = useState<string | null>(null);
  const [bookshelfDeleteTarget, setBookshelfDeleteTarget] = useState<{
    attempt: ExamAttempt;
    label: string;
    scopeSectionIds: string[];
  } | null>(null);
  const [callbackBanner, setCallbackBanner] = useState<string | null>(null);

  useEffect(() => {
    void getAppSettings().then(setSettings);
    void cleanupEmptyDuplicateAttempts();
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
    return () => {
      window.removeEventListener('engprep-auto-sync', onAutoSync);
      window.removeEventListener('engprep-sw-update', onSwUpdate);
      mq?.removeEventListener('change', onMq);
      stopAutoSync();
    };
  }, []);

  // #80 / #99 Async category chunk load with brief skeleton state
  useEffect(() => {
    if (lazyPapersByCat[activeCategory]) return;
    setLoadingCategory(true);
    void loadBuiltinPapersByCategory(activeCategory).then((list) => {
      setLazyPapersByCat((prev) => ({ ...prev, [activeCategory]: list }));
      setLoadingCategory(false);
    });
  }, [activeCategory, lazyPapersByCat]);

  useEffect(() => {
    if (prebuiltPacksByCat[activeCategory] !== undefined) return;
    let cancelled = false;
    void loadPrebuiltPack(activeCategory).then((pack) => {
      if (cancelled) return;
      setPrebuiltPacksByCat((prev) => ({ ...prev, [activeCategory]: pack }));
    });
    return () => {
      cancelled = true;
    };
  }, [activeCategory, prebuiltPacksByCat]);


  const customPapers = useLiveQuery(() => db.customPapers.toArray(), [], []);
  const allAttempts = useLiveQuery(() => db.attempts.toArray(), [], []);
  const allIntensiveCaches = useLiveQuery(() => db.intensiveCache.toArray(), [], []);
  const allStructureCaches = useLiveQuery(() => db.structureCache.toArray(), [], []);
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
    const builtin = lazyPapersByCat[activeCategory]?.length ? lazyPapersByCat[activeCategory] : BUILTIN_PAPERS;
    const map = new Map<string, ExamPaper>();
    for (const p of builtin) map.set(p.id, p);
    for (const cp of customPapers || []) map.set(cp.id, cp);
    return Array.from(map.values()).sort((a, b) => b.year - a.year || (b.month || 0) - (a.month || 0));
  }, [customPapers, lazyPapersByCat, activeCategory]);

  const intensiveBySectionId = useMemo(() => {
    const map = new Map<
      string,
      { noteCount: number; hasSkeleton: boolean; updatedAt: number; isPrebuilt?: boolean }
    >();
    const prebuiltPack = prebuiltPacksByCat[activeCategory];
    if (prebuiltPack?.sections) {
      for (const [secId, secData] of Object.entries(prebuiltPack.sections)) {
        const noteCount = Object.keys(secData.notesBySentenceKey || {}).length;
        const hasSkeleton = Boolean(secData.skeleton?.paraRoles?.length);
        if (noteCount === 0 && !hasSkeleton) continue;
        map.set(secId, {
          noteCount,
          hasSkeleton,
          updatedAt: secData.skeleton?.createdAt || 0,
          isPrebuilt: true,
        });
      }
    }
    for (const ic of allIntensiveCaches || []) {
      // 跳过纯听力原音转写缓存，只把真正 AI 逐句精读/AI 解码算入精读记录
      if (ic.sectionId.startsWith('listening_full_seg::')) continue;
      const normalizedSecId = ic.sectionId.startsWith('listening_ai::')
        ? ic.sectionId.replace('listening_ai::', '')
        : ic.sectionId;
      const noteCount = Object.keys(ic.notesBySentenceKey || {}).length;
      if (noteCount === 0) continue;
      const prev = map.get(normalizedSecId);
      map.set(normalizedSecId, {
        noteCount: Math.max(prev?.noteCount || 0, noteCount),
        hasSkeleton: Boolean(prev?.hasSkeleton),
        updatedAt: Math.max(prev?.updatedAt || 0, ic.updatedAt || 0),
        isPrebuilt: prev?.isPrebuilt,
      });
    }
    for (const sc of allStructureCaches || []) {
      const prev = map.get(sc.sectionId);
      map.set(sc.sectionId, {
        noteCount: prev?.noteCount || 0,
        hasSkeleton: true,
        updatedAt: Math.max(prev?.updatedAt || 0, sc.createdAt || 0),
        isPrebuilt: prev?.isPrebuilt,
      });
    }
    return map;
  }, [prebuiltPacksByCat, activeCategory, allIntensiveCaches, allStructureCaches]);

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
        const hasIntensive = p.sections.some((s) => intensiveBySectionId.has(s.id));
        const hasAny = paperAtts.length > 0 || hasIntensive;
        if (statusFilter === 'todo' && hasAny) return false;
        if (statusFilter === 'in_progress' && (paperAtts.length === 0 || hasSubmitted)) return false;
        if (statusFilter === 'done' && !hasSubmitted) return false;
        if (statusFilter === 'intensive' && !hasIntensive) return false;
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
    intensiveBySectionId,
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

  const resolvedTheme: 'warm' | 'pure' | 'dark' =
    settings.paperTheme === 'auto' ? (sysDark ? 'dark' : 'warm') : settings.paperTheme;

  return (
    <div
      data-paper={resolvedTheme}
      className={`h-full w-full bg-[var(--bg-app)] text-[var(--text-primary)] ${
        resolvedTheme === 'dark' ? 'dark' : ''
      }`}
    >
      {/* #84 New SW Update Toast */}
      {swUpdateAvailable && (
        <div className="fixed bottom-4 right-4 z-50 flex items-center gap-2 rounded-2xl border border-blue-500/40 bg-blue-600 px-4 py-2.5 text-xs font-bold text-white shadow-xl">
          <span>🚀 发现新版本，点击刷新体验最新优化</span>
          <button
            type="button"
            onClick={() => window.location.reload()}
            className="rounded-lg bg-white px-2.5 py-1 text-blue-700"
          >
            立即更新
          </button>
        </div>
      )}
      {openPaper && activeSession ? (
        <ExamWorkspace
          paper={openPaper}
          initialSectionId={activeSession.sectionId}
          initialAttemptId={activeSession.attemptId}
          initialViewMode={activeSession.viewMode}
          settings={settings}
          onUpdateSettings={(patch) => void handleSaveSettings(patch)}
          onBack={() => setActiveSession(null)}
        />
      ) : showDossier ? (
        <WordDossierPage onBack={() => setShowDossier(false)} />
      ) : (
        <div className="flex h-full w-full flex-col safe-area-bottom">
          {/* Calm Minimal Bookshelf Header */}
          <header className="safe-area-top flex flex-wrap items-center justify-between gap-3 border-b border-[var(--border-subtle)] bg-[var(--bg-panel)] px-5 py-3">
            <div className="flex items-center gap-3">
              <img
                src="./icon-192.png"
                alt="短短英语"
                className="h-9 w-9 rounded-xl object-cover shadow-xs ring-1 ring-black/10 dark:ring-white/15"
              />
              <div>
                <div className="flex flex-wrap items-center gap-2">
                  <h1 className="text-base font-extrabold tracking-tight">短短英语</h1>
                  <span
                    className={`inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[10px] font-semibold ${
                      serverOnline === true
                        ? 'bg-emerald-500/12 text-emerald-700 dark:text-emerald-300'
                        : serverOnline === false
                        ? 'bg-amber-500/12 text-amber-800 dark:text-amber-300'
                        : 'bg-stone-500/12 text-[var(--text-secondary)]'
                    }`}
                  >
                    <span
                      className={`h-1.5 w-1.5 rounded-full ${
                        serverOnline === true ? 'bg-emerald-500' : serverOnline === false ? 'bg-amber-500' : 'bg-stone-400'
                      }`}
                    />
                    {serverOnline === true ? '在线同步' : serverOnline === false ? '离线缓存' : '连接中'}
                  </span>
                  {studyBannerStats.daysLeft !== null && (
                    <span className="text-[11px] font-medium text-[var(--text-secondary)]">
                      距{settings.targetExamName || '考研'} {studyBannerStats.daysLeft} 天 · 今日 {studyBannerStats.todayMin}/{studyBannerStats.goalMin}m
                    </span>
                  )}
                </div>
              </div>
            </div>

            <div className="flex items-center gap-1.5">
              <button
                type="button"
                onClick={() => setShowDossier(true)}
                className="inline-flex items-center gap-1.5 rounded-xl bg-[var(--bg-card)] px-3 py-1.5 text-xs font-semibold hover:bg-stone-500/12 active:scale-95"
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
                className="inline-flex items-center gap-1.5 rounded-xl bg-[var(--bg-card)] px-3 py-1.5 text-xs font-semibold hover:bg-stone-500/12 active:scale-95"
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
                className="inline-flex items-center gap-1.5 rounded-xl bg-[var(--bg-card)] px-3 py-1.5 text-xs font-semibold hover:bg-stone-500/12 active:scale-95"
              >
                <BookMarked className="h-3.5 w-3.5 text-indigo-600" />
                <span>攻略笔记</span>
              </button>

              <button
                type="button"
                onClick={() => setShowAnalytics(true)}
                className="inline-flex items-center gap-1.5 rounded-xl bg-[var(--bg-card)] px-3 py-1.5 text-xs font-semibold hover:bg-stone-500/12 active:scale-95"
              >
                <BarChart3 className="h-3.5 w-3.5 text-emerald-600" />
                <span>学情</span>
              </button>

              <button
                type="button"
                onClick={() => setShowImport(true)}
                className="inline-flex items-center gap-1.5 rounded-xl bg-[var(--bg-card)] px-3 py-1.5 text-xs font-semibold hover:bg-stone-500/12 active:scale-95"
              >
                <FilePlus2 className="h-3.5 w-3.5 text-indigo-600" />
                <span>导题</span>
              </button>

              <button
                type="button"
                onClick={() => setShowSettings(true)}
                className="inline-flex items-center gap-1.5 rounded-xl bg-stone-800 px-3 py-1.5 text-xs font-semibold text-white active:scale-95 dark:bg-white dark:text-stone-900"
              >
                <Settings className="h-3.5 w-3.5" />
                <span>设置{!settings.deepseekApiKey ? ' · Key' : ''}</span>
              </button>
            </div>
          </header>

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
                    e.target.value as 'all' | 'todo' | 'in_progress' | 'done' | 'intensive'
                  )
                }
                className="rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-panel)] px-2.5 py-1 text-xs font-semibold focus:outline-none"
              >
                <option value="all">全部进度</option>
                <option value="todo">待刷</option>
                <option value="in_progress">进行中</option>
                <option value="done">已交卷</option>
                <option value="intensive">✨ 已 AI 精读</option>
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
                const paperIntensiveCount = paper.sections.filter((s) =>
                  intensiveBySectionId.has(s.id)
                ).length;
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
                            {paperIntensiveCount > 0 && (
                              <span className="font-semibold text-indigo-600 dark:text-indigo-300">
                                · ✨ 已 AI 精读 {paperIntensiveCount} 篇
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

                          {(paperAttempts.length > 0 || paperIntensiveCount > 0) && (
                            <button
                              type="button"
                              onClick={() => setHistoryPaperId(paper.id)}
                              className="inline-flex shrink-0 items-center gap-1 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-card)] px-2.5 py-2 text-xs font-semibold hover:border-blue-500 active:scale-95"
                            >
                              <History className="h-3.5 w-3.5" />
                              <span>记录({paperAttempts.length + paperIntensiveCount})</span>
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
                            const secIntensive = intensiveBySectionId.get(sec.id);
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
                                    : secIntensive
                                    ? 'border-indigo-500/40 bg-indigo-500/10 text-indigo-800 dark:text-indigo-200'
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

                                {secIntensive && (
                                  <button
                                    type="button"
                                    title="直接打开已保存的 AI 精读记录"
                                    onClick={() =>
                                      setActiveSession({
                                        paperId: paper.id,
                                        sectionId: sec.id,
                                        attemptId: secStat?.latestSubmitted?.id,
                                        viewMode: 'intensive',
                                      })
                                    }
                                    className="border-l border-indigo-500/30 bg-indigo-500/12 px-2.5 py-1.5 text-[11px] font-bold text-indigo-800 hover:bg-indigo-500/25 dark:text-indigo-200"
                                  >
                                    ✨ 精读{secIntensive.noteCount > 0 ? `(${secIntensive.noteCount})` : ''}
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
        </div>
      )}

      {/* Callback Toast */}
      {callbackBanner && (
        <div className="fixed top-5 left-1/2 z-50 -translate-x-1/2 rounded-full bg-emerald-700 px-5 py-2 text-xs font-bold text-white shadow-lg">
          {callbackBanner}
        </div>
      )}

      {/* Drawers & Modals */}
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

      {/* Attempt History & Delete / Review Version Modal */}
      {historyPaperId && (() => {
        const targetPaper = allPapers.find((p) => p.id === historyPaperId);
        if (!targetPaper) return null;
        const list = attemptsByPaperId.get(targetPaper.id) || [];
        const intensiveSecs = targetPaper.sections
          .map((sec) => ({ sec, info: intensiveBySectionId.get(sec.id) }))
          .filter((item): item is { sec: ExamPaper['sections'][number]; info: NonNullable<typeof item.info> } =>
            Boolean(item.info)
          );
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
                {intensiveSecs.length > 0 && (
                  <div className="space-y-2 rounded-xl border border-indigo-500/25 bg-indigo-500/[0.06] p-3">
                    <div className="text-xs font-extrabold text-indigo-800 dark:text-indigo-200">
                      ✨ 已保存的 AI 精读记录（{intensiveSecs.length} 篇，已接入自动同步）
                    </div>
                    <div className="space-y-1.5">
                      {intensiveSecs.map(({ sec, info }) => {
                        const secLatestSub = attemptsByKey.get(`${targetPaper.id}::${sec.id}`)?.latestSubmitted;
                        const timeStr = info.updatedAt
                          ? new Date(info.updatedAt).toLocaleString('zh-CN', {
                              month: '2-digit',
                              day: '2-digit',
                              hour: '2-digit',
                              minute: '2-digit',
                            })
                          : '';
                        return (
                          <div
                            key={sec.id}
                            className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-indigo-500/20 bg-[var(--bg-panel)] px-3 py-2 text-xs"
                          >
                            <div className="space-y-0.5">
                              <div className="flex flex-wrap items-center gap-1.5 font-bold">
                                <span>{sec.title}</span>
                                {info.isPrebuilt && (
                                  <span className="rounded bg-amber-500/15 px-1.5 py-0.5 text-[10px] text-amber-800 dark:text-amber-300">
                                    ⚡ 离线预置
                                  </span>
                                )}
                                {info.noteCount > 0 && (
                                  <span className="rounded bg-indigo-500/15 px-1.5 py-0.5 text-[10px] text-indigo-700 dark:text-indigo-300">
                                    已拆 {info.noteCount} 句
                                  </span>
                                )}
                                {info.hasSkeleton && (
                                  <span className="rounded bg-emerald-500/15 px-1.5 py-0.5 text-[10px] text-emerald-700 dark:text-emerald-300">
                                    逻辑骨架 ✓
                                  </span>
                                )}
                              </div>
                              {timeStr && (
                                <div className="text-[11px] text-[var(--text-secondary)]">
                                  最近精读：{timeStr}
                                </div>
                              )}
                            </div>
                            <button
                              type="button"
                              onClick={() => {
                                setHistoryPaperId(null);
                                setActiveSession({
                                  paperId: targetPaper.id,
                                  sectionId: sec.id,
                                  attemptId: secLatestSub?.id,
                                  viewMode: 'intensive',
                                });
                              }}
                              className="rounded-lg bg-indigo-600 px-2.5 py-1 text-[11px] font-bold text-white"
                            >
                              打开精读
                            </button>
                          </div>
                        );
                      })}
                    </div>
                  </div>
                )}

                {list.length === 0 && intensiveSecs.length === 0 ? (
                  <p className="py-6 text-center text-xs text-[var(--text-secondary)]">
                    本卷暂无刷题或精读记录
                  </p>
                ) : list.length === 0 ? null : (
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
