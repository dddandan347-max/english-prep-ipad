import React, { useEffect, useState } from 'react';
import { useLiveQuery } from 'dexie-react-hooks';
import {
  ArrowRight,
  BarChart3,
  BookOpen,
  CheckCircle2,
  Clock,
  Compass,
  Cpu,
  FolderKanban,
  Landmark,
  Languages,
  Layers,
  Play,
  Sigma,
} from 'lucide-react';
import { db } from '@/db/database';
import { BUILTIN_POLITICS_COUNT } from '@/config/politicsMeta';
import { fetchVaultStats, type VaultSubjectStatsResponse } from '@/services/vaultService';
import { loadDailyQuota, loadTodayQuotaProgress } from '@/services/scratchpadHelpers';
import { loadLastStudyContext, loadRecentNotes } from '@/services/vaultNoteTools';
import type { CustomSubjectChannel } from '@/services/userPreferences';
import type { ExamAttempt, ExamPaper } from '@/types/exam';

export type HubSubjectKey = 'english' | 'math' | 'control' | 'politics' | 'vault';
export type HubModeKey = 'notes' | 'practice' | 'review' | 'stats';

const HUB_STATS_SNAP_KEY = 'engprep_hub_stats_snap_v1';

interface SubjectHubPageProps {
  examName: string;
  daysLeft: number | null;
  todayMinutes: number;
  dailyGoalMinutes: number;
  englishDueItems: Array<{ attempt: ExamAttempt; paper: ExamPaper; secTitle?: string; dueDay: number }>;
  wordDossierCount: number;
  unexportedAnkiCount: number;
  customChannels: CustomSubjectChannel[];
  onEnterSubject: (
    subject: HubSubjectKey,
    mode?: HubModeKey,
    filter?: {
      status?: 'all' | 'todo' | 'done' | 'due' | 'wrong' | 'ai';
      q?: string;
      reviewTarget?: 'questions' | 'concepts';
      key: number;
    }
  ) => void;
  onEnterCustomChannel: (channelId: string) => void;
  onOpenAllStats: () => void;
  onOpenEnglishModal: (modal: 'dossier' | 'anki' | 'writing' | 'video') => void;
  onResumeNote?: (subject: HubSubjectKey, notePath: string) => void;
}

export const SubjectHubPage: React.FC<SubjectHubPageProps> = ({
  examName,
  daysLeft,
  todayMinutes,
  dailyGoalMinutes,
  englishDueItems,
  wordDossierCount,
  unexportedAnkiCount,
  customChannels,
  onEnterSubject,
  onEnterCustomChannel,
  onOpenAllStats,
  onOpenEnglishModal,
  onResumeNote,
}) => {
  const [vaultStats, setVaultStats] = useState<VaultSubjectStatsResponse | null>(() => {
    try {
      const cached = localStorage.getItem(HUB_STATS_SNAP_KEY);
      if (cached) return JSON.parse(cached) as VaultSubjectStatsResponse;
    } catch {
      /* ignore */
    }
    return null;
  });
  const mathQuotaCfg = loadDailyQuota('math');
  const mathQuotaProg = loadTodayQuotaProgress('math');
  const ctrlQuotaCfg = loadDailyQuota('control');
  const ctrlQuotaProg = loadTodayQuotaProgress('control');
  const lastCtx = loadLastStudyContext();
  const recentNotes = loadRecentNotes().slice(0, 3);
  const politicsProgressRows = useLiveQuery(() => db.politicsProgress.toArray(), [], []);
  const politicsCustomCount = useLiveQuery(() => db.politicsCustomQuestions.count(), [], 0);
  const todayIso = new Date().toISOString().slice(0, 10);
  const polAttempted = (politicsProgressRows || []).filter((r) => r.attempts > 0).length;
  const polDue = (politicsProgressRows || []).filter(
    (r) => r.reps > 0 && Boolean(r.nextReview) && r.nextReview <= todayIso
  ).length;
  const polWrong = (politicsProgressRows || []).filter((r) => r.wrongCount > 0 && !r.lastCorrect).length;
  const polTotalQs = BUILTIN_POLITICS_COUNT + (politicsCustomCount || 0);

  const inferNoteSubject = (rel: string): HubSubjectKey => {
    if (rel.startsWith('考研数学/')) return 'math';
    if (rel.startsWith('考研自控/')) return 'control';
    if (rel.startsWith('英语/')) return 'english';
    if (rel.startsWith('考研政治/')) return 'politics';
    return 'vault';
  };

  useEffect(() => {
    void fetchVaultStats('all', { skipOfflineCompute: true })
      .then((data) => {
        setVaultStats(data);
        try {
          localStorage.setItem(HUB_STATS_SNAP_KEY, JSON.stringify(data));
        } catch {
          /* ignore */
        }
      })
      .catch(() => {});
  }, []);

  const mathDue = vaultStats?.subjectBreakdown.math.due ?? 0;
  const ctrlDue = vaultStats?.subjectBreakdown.control.due ?? 0;
  const mathConceptDue = vaultStats?.subjectBreakdown.math.notesDue ?? 0;
  const ctrlConceptDue = vaultStats?.subjectBreakdown.control.notesDue ?? 0;
  const polConceptDue = vaultStats?.subjectBreakdown.politics?.notesDue ?? 0;
  const otherConceptDue = vaultStats?.subjectBreakdown.other.notesDue ?? 0;
  const totalConceptDue = mathConceptDue + ctrlConceptDue + polConceptDue + otherConceptDue;
  const totalDueCount = mathDue + ctrlDue + polDue + englishDueItems.length + totalConceptDue;
  const goalRatio = Math.min(100, Math.round((todayMinutes / Math.max(1, dailyGoalMinutes)) * 100));
  const mathTarget = Math.max(1, mathQuotaCfg.newTarget + mathQuotaCfg.reviewTarget);
  const mathDone = mathQuotaProg.newDone + mathQuotaProg.reviewDone;
  const ctrlTarget = Math.max(1, ctrlQuotaCfg.newTarget + ctrlQuotaCfg.reviewTarget);
  const ctrlDone = ctrlQuotaProg.newDone + ctrlQuotaProg.reviewDone;

  const handleStartDailyChain = () => {
    if (mathDue > 0) {
      onEnterSubject('math', 'practice', { status: 'due', key: Date.now() });
      return;
    }
    if (mathConceptDue > 0) {
      onEnterSubject('math', 'review', { reviewTarget: 'concepts', key: Date.now() });
      return;
    }
    if (ctrlDue > 0) {
      onEnterSubject('control', 'practice', { status: 'due', key: Date.now() });
      return;
    }
    if (ctrlConceptDue > 0) {
      onEnterSubject('control', 'review', { reviewTarget: 'concepts', key: Date.now() });
      return;
    }
    if (polDue > 0) {
      onEnterSubject('politics', 'review');
      return;
    }
    if (polConceptDue > 0) {
      onEnterSubject('politics', 'review', { reviewTarget: 'concepts', key: Date.now() });
      return;
    }
    if (englishDueItems.length > 0) {
      onEnterSubject('english', 'review');
      return;
    }
    if (totalConceptDue > 0) {
      onEnterSubject('vault', 'review', { reviewTarget: 'concepts', key: Date.now() });
      return;
    }
    onEnterSubject('math', 'practice');
  };

  return (
    <main data-testid="subject-hub-page" className="ipad-scroll flex-1 px-4 py-5 sm:px-6">
      <div className="mx-auto max-w-6xl space-y-5">
        {/* Section A: Editorial Today Command Center */}
        <section
          data-testid="hub-overview-section"
          className="ui-card space-y-4 rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-panel)] p-5 sm:p-6"
        >
          <div className="flex flex-wrap items-start justify-between gap-4">
            <div className="min-w-0 flex-1 space-y-2">
              <div className="flex flex-wrap items-center gap-3 text-xs text-[var(--text-secondary)]">
                <span className="inline-flex items-center gap-1.5 font-semibold text-indigo-700 dark:text-indigo-300">
                  <Compass className="h-3.5 w-3.5" />
                  <span>今日学习总控台</span>
                </span>
                {daysLeft !== null && (
                  <span className="num-tabular inline-flex items-center gap-1 rounded-full bg-amber-500/12 px-2.5 py-0.5 text-[11px] font-bold text-amber-800 dark:text-amber-300">
                    <Clock className="h-3 w-3" />
                    <span>距{examName || '考研'} {daysLeft} 天</span>
                  </span>
                )}
                <span className="num-tabular inline-flex items-center gap-2 text-[11px] font-medium">
                  <span>今日专注 {todayMinutes} / {dailyGoalMinutes} min</span>
                  <span className="inline-block h-1.5 w-16 overflow-hidden rounded-full bg-[var(--border-subtle)]">
                    <span
                      className="block h-full rounded-full bg-emerald-500"
                      style={{ width: `${goalRatio}%` }}
                    />
                  </span>
                </span>
              </div>

              <h1 className="text-balance num-tabular text-lg font-extrabold tracking-tight sm:text-xl">
                {totalDueCount > 0
                  ? totalConceptDue > 0
                    ? `今日全科共有 ${totalDueCount} 项待复习任务（含 ${totalConceptDue} 篇到期考点），点击直接串联推进`
                    : `今日全科共有 ${totalDueCount} 项待复习任务，点击直接串联推进`
                  : '今日各科到期复习已清空，选一个学科推进新章节'}
              </h1>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={handleStartDailyChain}
                className="ui-press inline-flex min-h-[38px] items-center gap-1.5 rounded-xl bg-indigo-600 px-4 py-2 text-xs font-extrabold text-white shadow-xs hover:bg-indigo-700"
              >
                <Play className="h-3.5 w-3.5" />
                <span>开始今日串联任务</span>
              </button>
              <button
                type="button"
                data-testid="hub-all-stats-btn"
                onClick={onOpenAllStats}
                className="ui-press inline-flex min-h-[38px] items-center gap-1.5 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-card)] px-3.5 py-2 text-xs font-bold hover:border-indigo-500/60"
              >
                <BarChart3 className="h-3.5 w-3.5 text-indigo-600 dark:text-indigo-300" />
                <span>全科总统计</span>
              </button>
            </div>
          </div>

          {/* Unified Hairline 4-Column Daily Quota Strip */}
          <div className="grid grid-cols-1 gap-4 border-t border-[var(--border-subtle)] pt-4 sm:grid-cols-2 lg:grid-cols-4">
            <div className="flex flex-col justify-between gap-2 text-xs lg:border-r lg:border-[var(--border-subtle)] lg:pr-4">
              <div>
                <div className="flex items-center justify-between font-bold">
                  <span className="inline-flex items-center gap-1.5">
                    <Sigma className="h-3.5 w-3.5 text-indigo-600 dark:text-indigo-300" />
                    <span>考研数学配额</span>
                  </span>
                  <span className={`num-tabular ${mathDue + mathConceptDue > 0 ? 'text-rose-600 dark:text-rose-300' : 'text-emerald-600'}`}>
                    到期 {mathDue} 题{mathConceptDue > 0 ? ` · ${mathConceptDue} 考点` : ''}
                  </span>
                </div>
                <div className="num-tabular mt-1 text-[11px] text-[var(--text-secondary)]">
                  新题 {mathQuotaProg.newDone}/{mathQuotaCfg.newTarget} · 复习 {mathQuotaProg.reviewDone}/{mathQuotaCfg.reviewTarget}
                </div>
                <div className="mt-2 h-1 w-full overflow-hidden rounded-full bg-[var(--border-subtle)]/75">
                  <div
                    className="h-full rounded-full bg-indigo-500 transition-all duration-300"
                    style={{ width: `${Math.min(100, Math.round((mathDone / mathTarget) * 100))}%` }}
                  />
                </div>
              </div>
              <button
                type="button"
                onClick={() =>
                  onEnterSubject('math', 'practice', {
                    status: mathDue > 0 ? 'due' : 'all',
                    key: Date.now(),
                  })
                }
                className="ui-press inline-flex items-center justify-between rounded-lg py-1 font-semibold text-indigo-700 hover:underline dark:text-indigo-300"
              >
                <span>{mathDue > 0 ? '去刷到期数学' : '去刷数学新题'}</span>
                <ArrowRight className="h-3.5 w-3.5" />
              </button>
            </div>

            <div className="flex flex-col justify-between gap-2 text-xs lg:border-r lg:border-[var(--border-subtle)] lg:pr-4">
              <div>
                <div className="flex items-center justify-between font-bold">
                  <span className="inline-flex items-center gap-1.5">
                    <Cpu className="h-3.5 w-3.5 text-emerald-600 dark:text-emerald-300" />
                    <span>816 自控配额</span>
                  </span>
                  <span className={`num-tabular ${ctrlDue + ctrlConceptDue > 0 ? 'text-rose-600 dark:text-rose-300' : 'text-emerald-600'}`}>
                    到期 {ctrlDue} 题{ctrlConceptDue > 0 ? ` · ${ctrlConceptDue} 考点` : ''}
                  </span>
                </div>
                <div className="num-tabular mt-1 text-[11px] text-[var(--text-secondary)]">
                  新题 {ctrlQuotaProg.newDone}/{ctrlQuotaCfg.newTarget} · 复习 {ctrlQuotaProg.reviewDone}/{ctrlQuotaCfg.reviewTarget}
                </div>
                <div className="mt-2 h-1 w-full overflow-hidden rounded-full bg-[var(--border-subtle)]/75">
                  <div
                    className="h-full rounded-full bg-emerald-500 transition-all duration-300"
                    style={{ width: `${Math.min(100, Math.round((ctrlDone / ctrlTarget) * 100))}%` }}
                  />
                </div>
              </div>
              <button
                type="button"
                onClick={() =>
                  onEnterSubject('control', 'practice', {
                    status: ctrlDue > 0 ? 'due' : 'all',
                    key: Date.now(),
                  })
                }
                className="ui-press inline-flex items-center justify-between rounded-lg py-1 font-semibold text-emerald-700 hover:underline dark:text-emerald-300"
              >
                <span>{ctrlDue > 0 ? '去刷到期 816' : '去刷 816 专业课'}</span>
                <ArrowRight className="h-3.5 w-3.5" />
              </button>
            </div>

            <div className="flex flex-col justify-between gap-2 text-xs lg:border-r lg:border-[var(--border-subtle)] lg:pr-4">
              <div>
                <div className="flex items-center justify-between font-bold">
                  <span className="inline-flex items-center gap-1.5">
                    <Languages className="h-3.5 w-3.5 text-blue-600 dark:text-blue-300" />
                    <span>英语复盘与精读</span>
                  </span>
                  <span
                    className={`num-tabular ${
                      englishDueItems.length > 0 ? 'text-amber-600 dark:text-amber-300' : 'text-emerald-600'
                    }`}
                  >
                    到期 {englishDueItems.length} 篇
                  </span>
                </div>
                <div className="num-tabular mt-1 text-[11px] text-[var(--text-secondary)]">
                  今日真题精读 {todayMinutes} / {dailyGoalMinutes} 分钟
                </div>
                <div className="mt-2 h-1 w-full overflow-hidden rounded-full bg-[var(--border-subtle)]/75">
                  <div
                    className="h-full rounded-full bg-blue-500 transition-all duration-300"
                    style={{ width: `${goalRatio}%` }}
                  />
                </div>
              </div>
              <button
                type="button"
                onClick={() => onEnterSubject('english', englishDueItems.length > 0 ? 'review' : 'practice')}
                className="ui-press inline-flex items-center justify-between rounded-lg py-1 font-semibold text-blue-700 hover:underline dark:text-blue-300"
              >
                <span>{englishDueItems.length > 0 ? '进入艾宾浩斯复盘' : '进入英语做题库'}</span>
                <ArrowRight className="h-3.5 w-3.5" />
              </button>
            </div>

            <div className="flex flex-col justify-between gap-2 text-xs">
              <div>
                <div className="flex items-center justify-between font-bold">
                  <span className="inline-flex items-center gap-1.5">
                    <BookOpen className="h-3.5 w-3.5 text-amber-600 dark:text-amber-300" />
                    <span>词档与 Anki 资产</span>
                  </span>
                  <span className="num-tabular text-indigo-600 dark:text-indigo-300">
                    {unexportedAnkiCount} 待导出
                  </span>
                </div>
                <div className="num-tabular mt-1 text-[11px] text-[var(--text-secondary)]">
                  个人词档 {wordDossierCount} 词 · 作文 185 句卡
                </div>
              </div>
              <div className="mt-1 grid grid-cols-2 gap-1.5">
                <button
                  type="button"
                  onClick={() => onOpenEnglishModal('dossier')}
                  className="ui-press min-h-[30px] rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-card)] px-2.5 py-1 font-semibold hover:border-indigo-500/60"
                >
                  生词词档
                </button>
                <button
                  type="button"
                  onClick={() => onOpenEnglishModal('anki')}
                  className="ui-press min-h-[30px] rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-card)] px-2.5 py-1 font-semibold hover:border-blue-500/60"
                >
                  Anki 制卡篮
                </button>
              </div>
            </div>
          </div>
        </section>

        {/* Quick Resume Bar */}
        {(lastCtx || recentNotes.length > 0) && (
          <section
            data-testid="hub-resume-bar"
            className="ui-card flex flex-wrap items-center justify-between gap-2.5 rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-panel)] px-4 py-2.5 text-xs"
          >
            <div className="flex flex-wrap items-center gap-2">
              <span className="inline-flex items-center gap-1 text-[11px] font-bold text-indigo-700 dark:text-indigo-300">
                <Clock className="h-3.5 w-3.5" />
                <span>顺手续学</span>
              </span>
              {lastCtx && (
                <button
                  type="button"
                  onClick={() => {
                    if (lastCtx.mode === 'notes' && lastCtx.notePath && onResumeNote) {
                      onResumeNote(lastCtx.subject, lastCtx.notePath);
                    } else {
                      onEnterSubject(lastCtx.subject, lastCtx.mode);
                    }
                  }}
                  className="ui-press inline-flex min-h-[32px] items-center gap-1.5 rounded-xl border border-indigo-500/35 bg-[var(--accent-soft)] px-3 py-1 font-bold text-indigo-700 hover:border-indigo-500 dark:text-indigo-200"
                >
                  <span className="max-w-[240px] truncate">
                    继续{' '}
                    {lastCtx.noteTitle
                      ? `「${lastCtx.noteTitle}」`
                      : lastCtx.subject === 'control'
                      ? '816 自控'
                      : lastCtx.subject === 'math'
                      ? '考研数学'
                      : lastCtx.subject === 'english'
                      ? '考研英语'
                      : lastCtx.subject === 'politics'
                      ? '考研政治'
                      : '全库笔记'}
                  </span>
                  <ArrowRight className="h-3.5 w-3.5 shrink-0" />
                </button>
              )}
            </div>

            {recentNotes.length > 0 && onResumeNote && (
              <div className="flex flex-wrap items-center gap-1.5">
                <span className="text-[11px] font-medium text-[var(--text-secondary)]">最近笔记：</span>
                {recentNotes.map((rn) => (
                  <button
                    key={rn.rel}
                    type="button"
                    onClick={() => onResumeNote(inferNoteSubject(rn.rel), rn.rel)}
                    className="ui-press min-h-[30px] max-w-[190px] truncate rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-card)] px-2.5 py-1 text-[11px] font-medium hover:border-indigo-500/60"
                    title={rn.rel}
                  >
                    {rn.title}
                  </button>
                ))}
              </div>
            )}
          </section>
        )}

        {/* Section B: Isolated Subject Workspaces */}
        <section data-testid="hub-subjects-section" className="space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h2 className="flex items-center gap-2 text-sm font-extrabold">
              <Layers className="h-4 w-4 text-indigo-600 dark:text-indigo-300" />
              <span>学科独立工作台</span>
            </h2>
            <span className="text-[11px] text-[var(--text-secondary)]">
              单科模式零干扰 · 随时按 ⌘K 速搜或切换任意笔记频道
            </span>
          </div>

          <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
            {/* English Card */}
            <div
              data-testid="hub-card-english"
              className="ui-card ui-card-interactive flex flex-col justify-between rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-panel)] p-5"
            >
              <div>
                <div className="flex items-start justify-between gap-3">
                  <div className="flex items-center gap-3 min-w-0">
                    <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-blue-600/12 text-blue-600 dark:text-blue-300">
                      <Languages className="h-5 w-5" />
                    </span>
                    <div className="min-w-0">
                      <div className="text-base font-extrabold tracking-tight">考研英语</div>
                      <div className="mt-0.5 text-xs text-[var(--text-secondary)]">
                        英一 / 英二 / 六级真题 · 句式图解 · 词档 · 作文背诵 · 外刊视频
                      </div>
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => onEnterSubject('english', 'practice')}
                    className="ui-press shrink-0 min-h-[34px] rounded-xl border border-blue-600/30 bg-blue-600/10 px-3 py-1.5 text-xs font-bold text-blue-700 hover:bg-blue-600 hover:text-white dark:text-blue-300 dark:hover:text-white"
                  >
                    进入英语 →
                  </button>
                </div>

                <div className="mt-4 flex flex-wrap gap-1.5 text-xs font-semibold">
                  {(
                    [
                      ['practice', '真题刷题'],
                      ['review', '精读复盘'],
                      ['notes', '英语知识库'],
                      ['stats', '英语统计'],
                    ] as const
                  ).map(([m, lbl]) => (
                    <button
                      key={m}
                      type="button"
                      onClick={() => onEnterSubject('english', m)}
                      className="ui-press min-h-[32px] rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-card)] px-3 py-1 hover:border-blue-500/60"
                    >
                      {lbl}
                    </button>
                  ))}
                </div>
              </div>
            </div>

            {/* Math Card */}
            <div
              data-testid="hub-card-math"
              className="ui-card ui-card-interactive flex flex-col justify-between rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-panel)] p-5"
            >
              <div>
                <div className="flex items-start justify-between gap-3">
                  <div className="flex items-center gap-3 min-w-0">
                    <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-indigo-600/12 text-indigo-600 dark:text-indigo-300">
                      <Sigma className="h-5 w-5" />
                    </span>
                    <div className="min-w-0">
                      <div className="text-base font-extrabold tracking-tight">考研数学</div>
                      <div className="num-tabular mt-0.5 text-xs text-[var(--text-secondary)]">
                        {vaultStats
                          ? `${vaultStats.subjectBreakdown.math.questions} 道题卡 · ${vaultStats.subjectBreakdown.math.notes} 篇笔记 · 掌握 ${vaultStats.subjectBreakdown.math.avgProficiency}%`
                          : '题库刷题 · 缩放多页演算草稿纸 · 3h 考场节奏模拟'}
                      </div>
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => onEnterSubject('math', 'practice')}
                    className="ui-press shrink-0 min-h-[34px] rounded-xl border border-indigo-600/30 bg-indigo-600/10 px-3 py-1.5 text-xs font-bold text-indigo-700 hover:bg-indigo-600 hover:text-white dark:text-indigo-300 dark:hover:text-white"
                  >
                    进入数学 →
                  </button>
                </div>

                {vaultStats && vaultStats.subjectBreakdown.math.questions > 0 && (
                  <div className="mt-3.5 h-1.5 w-full overflow-hidden rounded-full bg-[var(--border-subtle)]/70">
                    <div
                      className="h-full rounded-full bg-indigo-500 transition-all duration-300"
                      style={{
                        width: `${Math.min(
                          100,
                          Math.round(
                            (vaultStats.subjectBreakdown.math.started /
                              vaultStats.subjectBreakdown.math.questions) *
                              100
                          )
                        )}%`,
                      }}
                    />
                  </div>
                )}

                <div className="mt-4 flex flex-wrap gap-1.5 text-xs font-semibold">
                  {(
                    [
                      ['practice', '做题模式'],
                      ['review', '刷题复习'],
                      ['notes', '数学笔记'],
                      ['stats', '数学统计'],
                    ] as const
                  ).map(([m, lbl]) => (
                    <button
                      key={m}
                      type="button"
                      onClick={() => onEnterSubject('math', m)}
                      className="ui-press min-h-[32px] rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-card)] px-3 py-1 hover:border-indigo-500/60"
                    >
                      {lbl}
                    </button>
                  ))}
                  <button
                    type="button"
                    data-testid="hub-math-concept-review-btn"
                    onClick={() =>
                      onEnterSubject('math', 'review', { reviewTarget: 'concepts', key: Date.now() })
                    }
                    className="ui-press min-h-[32px] rounded-xl border border-indigo-500/35 bg-indigo-500/10 px-3 py-1 text-indigo-700 hover:bg-indigo-600 hover:text-white dark:text-indigo-200"
                  >
                    考点复习{mathConceptDue > 0 ? ` (${mathConceptDue})` : ''}
                  </button>
                </div>
              </div>
            </div>

            {/* 816 Control Card */}
            <div
              data-testid="hub-card-control"
              className="ui-card ui-card-interactive flex flex-col justify-between rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-panel)] p-5"
            >
              <div>
                <div className="flex items-start justify-between gap-3">
                  <div className="flex items-center gap-3 min-w-0">
                    <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-emerald-600/12 text-emerald-600 dark:text-emerald-300">
                      <Cpu className="h-5 w-5" />
                    </span>
                    <div className="min-w-0">
                      <div className="text-base font-extrabold tracking-tight">816 自动控制原理</div>
                      <div className="num-tabular mt-0.5 text-xs text-[var(--text-secondary)]">
                        {vaultStats
                          ? `${vaultStats.subjectBreakdown.control.questions} 道题卡 · ${vaultStats.subjectBreakdown.control.notes} 篇精修笔记 · 交互速测卡`
                          : '题库 · 劳斯表 · 根轨迹/Bode/Nyquist 交互实验室'}
                      </div>
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => onEnterSubject('control', 'practice')}
                    className="ui-press shrink-0 min-h-[34px] rounded-xl border border-emerald-600/30 bg-emerald-600/10 px-3 py-1.5 text-xs font-bold text-emerald-700 hover:bg-emerald-600 hover:text-white dark:text-emerald-300 dark:hover:text-white"
                  >
                    进入 816 →
                  </button>
                </div>

                {vaultStats && vaultStats.subjectBreakdown.control.questions > 0 && (
                  <div className="mt-3.5 h-1.5 w-full overflow-hidden rounded-full bg-[var(--border-subtle)]/70">
                    <div
                      className="h-full rounded-full bg-emerald-500 transition-all duration-300"
                      style={{
                        width: `${Math.min(
                          100,
                          Math.round(
                            (vaultStats.subjectBreakdown.control.started /
                              vaultStats.subjectBreakdown.control.questions) *
                              100
                          )
                        )}%`,
                      }}
                    />
                  </div>
                )}

                <div className="mt-4 flex flex-wrap gap-1.5 text-xs font-semibold">
                  {(
                    [
                      ['practice', '做题模式'],
                      ['review', '刷题复习'],
                      ['notes', '816 笔记'],
                      ['stats', '816 统计'],
                    ] as const
                  ).map(([m, lbl]) => (
                    <button
                      key={m}
                      type="button"
                      onClick={() => onEnterSubject('control', m)}
                      className="ui-press min-h-[32px] rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-card)] px-3 py-1 hover:border-emerald-500/60"
                    >
                      {lbl}
                    </button>
                  ))}
                  <button
                    type="button"
                    data-testid="hub-control-concept-review-btn"
                    onClick={() =>
                      onEnterSubject('control', 'review', { reviewTarget: 'concepts', key: Date.now() })
                    }
                    className="ui-press min-h-[32px] rounded-xl border border-emerald-500/35 bg-emerald-500/10 px-3 py-1 text-emerald-700 hover:bg-emerald-600 hover:text-white dark:text-emerald-200"
                  >
                    考点复习{ctrlConceptDue > 0 ? ` (${ctrlConceptDue})` : ''}
                  </button>
                </div>
              </div>
            </div>

            {/* Politics Card */}
            <div
              data-testid="hub-card-politics"
              className="ui-card ui-card-interactive flex flex-col justify-between rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-panel)] p-5"
            >
              <div>
                <div className="flex items-start justify-between gap-3">
                  <div className="flex items-center gap-3 min-w-0">
                    <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-rose-600/12 text-rose-600 dark:text-rose-300">
                      <Landmark className="h-5 w-5" />
                    </span>
                    <div className="min-w-0">
                      <div className="text-base font-extrabold tracking-tight">考研政治（101 · 28考研）</div>
                      <div className="num-tabular mt-0.5 text-xs text-[var(--text-secondary)]">
                        {`${polTotalQs} 道单/多选 · ${
                          vaultStats?.subjectBreakdown.politics?.notes ?? 56
                        } 篇核心考案讲义 · 已刷 ${polAttempted} · 错 ${polWrong} · 到期 ${polDue}`}
                      </div>
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => onEnterSubject('politics', 'practice')}
                    className="ui-press shrink-0 min-h-[34px] rounded-xl border border-rose-600/30 bg-rose-600/10 px-3 py-1.5 text-xs font-bold text-rose-700 hover:bg-rose-600 hover:text-white dark:text-rose-300 dark:hover:text-white"
                  >
                    进入政治 →
                  </button>
                </div>

                {polTotalQs > 0 && (
                  <div className="mt-3.5 h-1.5 w-full overflow-hidden rounded-full bg-[var(--border-subtle)]/70">
                    <div
                      className="h-full rounded-full bg-rose-500 transition-all duration-300"
                      style={{
                        width: `${Math.min(100, Math.round((polAttempted / polTotalQs) * 100))}%`,
                      }}
                    />
                  </div>
                )}

                <div className="mt-4 flex flex-wrap gap-1.5 text-xs font-semibold">
                  {(
                    [
                      ['notes', '考点笔记'],
                      ['practice', '选择题刷题'],
                      ['review', '错题与FSRS复习'],
                      ['stats', '政治统计'],
                    ] as const
                  ).map(([m, lbl]) => (
                    <button
                      key={m}
                      type="button"
                      onClick={() => onEnterSubject('politics', m)}
                      className="ui-press min-h-[32px] rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-card)] px-3 py-1 hover:border-rose-500/60"
                    >
                      {lbl}
                    </button>
                  ))}
                  <button
                    type="button"
                    data-testid="hub-politics-concept-review-btn"
                    onClick={() =>
                      onEnterSubject('politics', 'review', { reviewTarget: 'concepts', key: Date.now() })
                    }
                    className="ui-press min-h-[32px] rounded-xl border border-rose-500/35 bg-rose-500/10 px-3 py-1 text-rose-700 hover:bg-rose-600 hover:text-white dark:text-rose-200"
                  >
                    考点记忆复习{polConceptDue > 0 ? ` (${polConceptDue})` : ''}
                  </button>
                </div>
              </div>
            </div>

            {/* Full Vault / Re-exam Card */}
            <div
              data-testid="hub-card-vault"
              className="ui-card ui-card-interactive flex flex-col justify-between rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-panel)] p-5"
            >
              <div>
                <div className="flex items-start justify-between gap-3">
                  <div className="flex items-center gap-3 min-w-0">
                    <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-violet-600/12 text-violet-600 dark:text-violet-300">
                      <FolderKanban className="h-5 w-5" />
                    </span>
                    <div className="min-w-0">
                      <div className="text-base font-extrabold tracking-tight">全库笔记 / 复试项目库</div>
                      <div className="num-tabular mt-0.5 text-xs text-[var(--text-secondary)]">
                        {vaultStats
                          ? `共 ${vaultStats.notesBySubject.total} 篇双链笔记（含离散数学/复试）· 跨科到期复习`
                          : 'Obsidian 全库文档树 · 双向反链 · 复试项目笔记'}
                      </div>
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => onEnterSubject('vault', 'notes')}
                    className="ui-press shrink-0 min-h-[34px] rounded-xl border border-violet-600/30 bg-violet-600/10 px-3 py-1.5 text-xs font-bold text-violet-700 hover:bg-violet-600 hover:text-white dark:text-violet-300 dark:hover:text-white"
                  >
                    进入全库 →
                  </button>
                </div>

                <div className="mt-4 flex flex-wrap gap-1.5 text-xs font-semibold">
                  {(
                    [
                      ['notes', '全库文档树'],
                      ['review', '全科刷题复习'],
                      ['stats', '全库总统计'],
                    ] as const
                  ).map(([m, lbl]) => (
                    <button
                      key={m}
                      type="button"
                      onClick={() => onEnterSubject('vault', m)}
                      className="ui-press min-h-[32px] rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-card)] px-3 py-1 hover:border-violet-500/60"
                    >
                      {lbl}
                    </button>
                  ))}
                  <button
                    type="button"
                    data-testid="hub-vault-concept-review-btn"
                    onClick={() =>
                      onEnterSubject('vault', 'review', { reviewTarget: 'concepts', key: Date.now() })
                    }
                    className="ui-press min-h-[32px] rounded-xl border border-violet-500/35 bg-violet-500/10 px-3 py-1 text-violet-700 hover:bg-violet-600 hover:text-white dark:text-violet-200"
                  >
                    全科考点复习{totalConceptDue > 0 ? ` (${totalConceptDue})` : ''}
                  </button>
                </div>
              </div>
            </div>

            {/* Custom User-Added Channels */}
            {customChannels.map((ch) => (
              <div
                key={ch.id}
                className="ui-card ui-card-interactive flex items-center justify-between gap-3 rounded-2xl border border-emerald-500/30 bg-[var(--bg-panel)] p-5"
              >
                <div className="flex min-w-0 items-center gap-3">
                  <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-emerald-500/12 text-lg">
                    {ch.icon}
                  </span>
                  <div className="min-w-0">
                    <div className="truncate text-base font-extrabold tracking-tight">{ch.label}</div>
                    <div className="truncate font-mono text-[11px] text-[var(--text-secondary)]">
                      Vault 目录：{ch.pathPrefix}
                    </div>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => onEnterCustomChannel(ch.id)}
                  className="ui-press shrink-0 min-h-[34px] rounded-xl border border-emerald-600/30 bg-emerald-600/10 px-3 py-1.5 text-xs font-bold text-emerald-700 hover:bg-emerald-600 hover:text-white dark:text-emerald-300 dark:hover:text-white"
                >
                  打开频道 →
                </button>
              </div>
            ))}
          </div>
        </section>

        {/* Quiet Status Footer */}
        <footer className="flex flex-wrap items-center justify-between gap-2 border-t border-[var(--border-subtle)] pt-3 text-[11px] text-[var(--text-secondary)]">
          <span className="inline-flex items-center gap-1.5">
            <CheckCircle2 className="h-3.5 w-3.5 shrink-0 text-emerald-600" />
            <span>每科工作台已独立隔离，按 ⌘K（Ctrl+K）随时全局跳题或切换文档频道</span>
          </span>
          <span className="inline-flex items-center gap-1 font-medium">
            <BookOpen className="h-3.5 w-3.5" />
            <span>稳步推进，一战成硕</span>
          </span>
        </footer>
      </div>
    </main>
  );
};
