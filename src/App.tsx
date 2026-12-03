import React, { useState, useEffect, useMemo } from 'react';
import { useLiveQuery } from 'dexie-react-hooks';
import { App as CapApp } from '@capacitor/app';
import {
  BookOpen,
  GraduationCap,
  Layers,
  BarChart3,
  FilePlus2,
  Settings,
  Clock,
  Play,
  CheckCircle2,
  Sparkles,
  Search,
} from 'lucide-react';
import { BUILTIN_PAPERS } from './data';
import { db, DEFAULT_SETTINGS, getAppSettings, updateAppSettings } from './db/database';
import type { ExamCategory, ExamPaper, SectionType } from './types/exam';
import type { AppSettings } from './types/anki';
import { ExamWorkspace } from './components/ExamWorkspace';
import { AnkiBasketDrawer } from './components/AnkiBasketDrawer';
import { AnalyticsModal } from './components/AnalyticsModal';
import { ImportPaperModal } from './components/ImportPaperModal';
import { SettingsModal } from './components/SettingsModal';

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

export const App: React.FC = () => {
  const [settings, setSettings] = useState<AppSettings>(DEFAULT_SETTINGS);
  const [activeCategory, setActiveCategory] = useState<ExamCategory>('kaoyan1');
  const [sectionFilter, setSectionFilter] = useState<'all' | SectionType>('all');
  const [searchQuery, setSearchQuery] = useState('');

  // Active open exam session
  const [activeSession, setActiveSession] = useState<{
    paperId: string;
    sectionId?: string;
  } | null>(null);

  // Modals
  const [showAnkiDrawer, setShowAnkiDrawer] = useState(false);
  const [showAnalytics, setShowAnalytics] = useState(false);
  const [showImport, setShowImport] = useState(false);
  const [showSettings, setShowSettings] = useState(false);
  const [callbackBanner, setCallbackBanner] = useState<string | null>(null);

  useEffect(() => {
    void getAppSettings().then(setSettings);
  }, []);

  // Listen for x-callback-url returning from iPad AnkiMobile (`engprep://anki-added`)
  useEffect(() => {
    const subPromise = CapApp.addListener('appUrlOpen', (event) => {
      if (event.url?.startsWith('engprep://')) {
        setCallbackBanner('✅ 已在 iPad AnkiMobile 成功建卡并自动返回！');
        window.setTimeout(() => setCallbackBanner(null), 2800);
      }
    });
    return () => {
      void subPromise.then((h) => h.remove());
    };
  }, []);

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

  const allPapers: ExamPaper[] = useMemo(() => {
    const merged = [...(customPapers || []), ...BUILTIN_PAPERS];
    return merged.sort((a, b) => b.year - a.year || (b.month || 0) - (a.month || 0));
  }, [customPapers]);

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
      if (sectionFilter !== 'all') {
        return p.sections.some((s) => s.type === sectionFilter);
      }
      return true;
    });
  }, [allPapers, activeCategory, searchQuery, sectionFilter]);

  const attemptsByKey = useMemo(() => {
    const map = new Map<string, { rounds: number; submitted: boolean }>();
    for (const att of allAttempts || []) {
      const key = `${att.paperId}::${att.sectionId || 'full'}`;
      const prev = map.get(key) || { rounds: 0, submitted: false };
      map.set(key, {
        rounds: Math.max(prev.rounds, att.round),
        submitted: prev.submitted || att.status === 'submitted',
      });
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

  return (
    <div
      data-paper={settings.paperTheme}
      className={`h-full w-full bg-[var(--bg-app)] text-[var(--text-primary)] ${
        settings.paperTheme === 'dark' ? 'dark' : ''
      }`}
    >
      {openPaper && activeSession ? (
        <ExamWorkspace
          paper={openPaper}
          initialSectionId={activeSession.sectionId}
          settings={settings}
          onUpdateSettings={(patch) => void handleSaveSettings(patch)}
          onBack={() => setActiveSession(null)}
        />
      ) : (
        <div className="flex h-full w-full flex-col">
          {/* Top Bookshelf Header */}
          <header className="flex flex-wrap items-center justify-between gap-3 border-b border-[var(--border-subtle)] bg-[var(--bg-panel)] px-6 py-4 shadow-2xs">
            <div className="flex items-center gap-3">
              <div className="flex h-10 w-10 items-center justify-center rounded-2xl bg-gradient-to-br from-blue-600 to-indigo-700 text-white shadow-sm">
                <GraduationCap className="h-6 w-6" />
              </div>
              <div>
                <h1 className="text-lg font-extrabold tracking-tight">
                  研六精读 Pro · iPad 考场工作台
                </h1>
                <p className="text-xs text-[var(--text-secondary)]">
                  Apple Pencil 手笔分离批注 · DeepSeek 熟词僻义与主观题精批 · Anki 双通道制卡
                </p>
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={() => setShowAnkiDrawer(true)}
                className="relative inline-flex items-center gap-1.5 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-card)] px-3.5 py-2 text-xs font-bold active:scale-95"
              >
                <Layers className="h-4 w-4 text-blue-600" />
                <span>Anki 制卡篮</span>
                {(unexportedAnkiCount || 0) > 0 && (
                  <span className="ml-0.5 rounded-full bg-blue-600 px-1.5 py-0.5 text-[10px] font-extrabold text-white">
                    {unexportedAnkiCount}
                  </span>
                )}
              </button>

              <button
                type="button"
                onClick={() => setShowAnalytics(true)}
                className="inline-flex items-center gap-1.5 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-card)] px-3.5 py-2 text-xs font-bold active:scale-95"
              >
                <BarChart3 className="h-4 w-4 text-emerald-600" />
                <span>错题与学情</span>
              </button>

              <button
                type="button"
                onClick={() => setShowImport(true)}
                className="inline-flex items-center gap-1.5 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-card)] px-3.5 py-2 text-xs font-bold active:scale-95"
              >
                <FilePlus2 className="h-4 w-4 text-indigo-600" />
                <span>导题</span>
              </button>

              <button
                type="button"
                onClick={() => setShowSettings(true)}
                className="inline-flex items-center gap-1.5 rounded-xl bg-stone-800 px-3.5 py-2 text-xs font-bold text-white active:scale-95 dark:bg-white dark:text-stone-900"
              >
                <Settings className="h-4 w-4" />
                <span>设置 {!settings.deepseekApiKey ? '· 待填Key' : ''}</span>
              </button>
            </div>
          </header>

          {/* Category Switch & Filter Bar */}
          <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[var(--border-subtle)] bg-[var(--bg-card)] px-6 py-3">
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => {
                  setActiveCategory('kaoyan1');
                  setSectionFilter('all');
                }}
                className={`inline-flex items-center gap-1.5 rounded-xl px-4 py-2 text-sm font-extrabold transition-all ${
                  activeCategory === 'kaoyan1'
                    ? 'bg-blue-600 text-white shadow-sm'
                    : 'bg-[var(--bg-panel)] text-[var(--text-secondary)]'
                }`}
              >
                <BookOpen className="h-4 w-4" />
                <span>考研英语（一）历年真题</span>
              </button>

              <button
                type="button"
                onClick={() => {
                  setActiveCategory('cet6');
                  setSectionFilter('all');
                }}
                className={`inline-flex items-center gap-1.5 rounded-xl px-4 py-2 text-sm font-extrabold transition-all ${
                  activeCategory === 'cet6'
                    ? 'bg-blue-600 text-white shadow-sm'
                    : 'bg-[var(--bg-panel)] text-[var(--text-secondary)]'
                }`}
              >
                <Sparkles className="h-4 w-4" />
                <span>大学英语六级 (CET-6) 真题</span>
              </button>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <div className="relative">
                <Search className="pointer-events-none absolute top-1/2 left-3 h-3.5 w-3.5 -translate-y-1/2 text-[var(--text-secondary)]" />
                <input
                  type="text"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder="搜索年份、话题或原文关键词…"
                  className="w-56 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-panel)] py-1.5 pr-3 pl-8 text-xs focus:border-blue-500 focus:outline-none"
                />
              </div>

              <select
                value={sectionFilter}
                onChange={(e) => setSectionFilter(e.target.value as 'all' | SectionType)}
                className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-panel)] px-3 py-1.5 text-xs font-semibold focus:outline-none"
              >
                {SECTION_TYPE_FILTER_LABELS.map((f) => (
                  <option key={f.key} value={f.key}>
                    {f.label}
                  </option>
                ))}
              </select>
            </div>
          </div>

          {/* Paper Cards Grid */}
          <main className="ipad-scroll flex-1 p-6">
            <div className="mx-auto grid max-w-7xl grid-cols-1 gap-4 lg:grid-cols-2">
              {filteredPapers.map((paper) => {
                const fullStatus = attemptsByKey.get(`${paper.id}::full`);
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
                      <div className="flex items-start justify-between gap-3">
                        <div>
                          <div className="flex items-center gap-2">
                            <span className="rounded-lg bg-blue-600/15 px-2.5 py-0.5 font-mono text-xs font-extrabold text-blue-700 dark:text-blue-300">
                              {paper.year}
                              {paper.month ? `.${String(paper.month).padStart(2, '0')}` : ''}
                            </span>
                            <h2 className="text-base font-extrabold">{paper.title}</h2>
                          </div>
                          <p className="mt-1 flex items-center gap-3 text-xs text-[var(--text-secondary)]">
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

                        <button
                          type="button"
                          onClick={() => setActiveSession({ paperId: paper.id })}
                          className="inline-flex shrink-0 items-center gap-1.5 rounded-xl bg-blue-600 px-3.5 py-2 text-xs font-bold text-white shadow-xs hover:bg-blue-700 active:scale-95"
                        >
                          <Play className="h-3.5 w-3.5" />
                          <span>整套模考</span>
                        </button>
                      </div>

                      {/* Single-Section Quick Practice Pills ("单篇即刷即改") */}
                      <div className="mt-4 border-t border-[var(--border-subtle)] pt-3">
                        <div className="mb-2 text-[11px] font-bold text-[var(--text-secondary)]">
                          ⚡ 单篇碎片化即刷即改（自动匹配单篇建议倒计时，做完立判分精读导 Anki）：
                        </div>
                        <div className="flex flex-wrap gap-2">
                          {visibleSecs.map((sec) => {
                            const secStat = attemptsByKey.get(`${paper.id}::${sec.id}`);
                            return (
                              <button
                                key={sec.id}
                                type="button"
                                onClick={() =>
                                  setActiveSession({ paperId: paper.id, sectionId: sec.id })
                                }
                                className={`inline-flex items-center gap-1.5 rounded-xl border px-3 py-1.5 text-xs font-semibold transition-all active:scale-95 ${
                                  secStat?.submitted
                                    ? 'border-emerald-500/40 bg-emerald-500/10 text-emerald-800 dark:text-emerald-300'
                                    : 'border-[var(--border-subtle)] bg-[var(--bg-card)] hover:border-blue-500'
                                }`}
                              >
                                {secStat?.submitted && (
                                  <CheckCircle2 className="h-3.5 w-3.5 text-emerald-600" />
                                )}
                                <span>{sec.title}</span>
                                <span className="text-[10px] opacity-65">
                                  {sec.suggestedMinutes}m
                                </span>
                                {secStat && secStat.rounds > 1 && (
                                  <span className="rounded bg-indigo-500/20 px-1 text-[10px] font-bold text-indigo-700 dark:text-indigo-300">
                                    {secStat.rounds}刷
                                  </span>
                                )}
                              </button>
                            );
                          })}
                        </div>
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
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
          onJumpToAttempt={(paperId, sectionId) => setActiveSession({ paperId, sectionId })}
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
    </div>
  );
};

export default App;
