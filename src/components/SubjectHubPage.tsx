import React, { useEffect, useState } from 'react';
import { useLiveQuery } from 'dexie-react-hooks';
import {
  ArrowRight,
  BarChart3,
  BookOpen,
  CheckCircle2,
  Clock,
  Flame,
  Layers,
  Play,
  Sparkles,
} from 'lucide-react';
import { db } from '@/db/database';
import { BUILTIN_POLITICS_COUNT } from '@/services/politicsHelpers';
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
    filter?: { status?: 'all' | 'todo' | 'done' | 'due' | 'wrong' | 'ai'; q?: string; key: number }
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
  const totalDueCount = mathDue + ctrlDue + polDue + englishDueItems.length;

  const handleStartDailyChain = () => {
    if (mathDue > 0) {
      onEnterSubject('math', 'practice', { status: 'due', key: Date.now() });
      return;
    }
    if (ctrlDue > 0) {
      onEnterSubject('control', 'practice', { status: 'due', key: Date.now() });
      return;
    }
    if (polDue > 0) {
      onEnterSubject('politics', 'review');
      return;
    }
    if (englishDueItems.length > 0) {
      onEnterSubject('english', 'review');
      return;
    }
    onEnterSubject('math', 'practice');
  };

  return (
    <main data-testid="subject-hub-page" className="ipad-scroll flex-1 px-4 py-5 sm:px-6">
      <div className="mx-auto max-w-6xl space-y-6">
        {/* Section A: Overview & Today Cross-Subject Command Center (#1) */}
        <section
          data-testid="hub-overview-section"
          className="space-y-4 rounded-3xl border border-[var(--border-subtle)] bg-[var(--bg-panel)] p-5 shadow-2xs"
        >
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <div className="flex flex-wrap items-center gap-2">
                <span className="inline-flex items-center gap-1 rounded-full bg-indigo-600/12 px-2.5 py-0.5 text-[11px] font-extrabold text-indigo-700 dark:text-indigo-300">
                  <Sparkles className="h-3 w-3" /> 总览 · 今日全科任务总控台
                </span>
                {daysLeft !== null && (
                  <span className="inline-flex items-center gap-1 rounded-full bg-amber-500/12 px-2.5 py-0.5 text-[11px] font-bold text-amber-800 dark:text-amber-300">
                    <Clock className="h-3 w-3" /> 距{examName || '考研'} {daysLeft} 天
                  </span>
                )}
              </div>
              <h2 className="mt-1.5 text-lg font-extrabold tracking-tight">
                {totalDueCount > 0
                  ? `今日全科共有 ${totalDueCount} 项待复习任务，一屏统管、分科不串台`
                  : '今日各科到期复习已清空，选一个学科开始新章节推进吧'}
              </h2>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={handleStartDailyChain}
                className="inline-flex items-center gap-1.5 rounded-xl bg-indigo-600 px-4 py-2 text-xs font-extrabold text-white shadow-xs hover:bg-indigo-700 active:scale-95"
              >
                <Play className="h-3.5 w-3.5" />
                <span>开始今日串联任务</span>
              </button>
              <button
                type="button"
                data-testid="hub-all-stats-btn"
                onClick={onOpenAllStats}
                className="inline-flex items-center gap-1.5 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-card)] px-3.5 py-2 text-xs font-bold hover:border-indigo-500"
              >
                <BarChart3 className="h-3.5 w-3.5 text-indigo-600 dark:text-indigo-300" />
                <span>全科总统计</span>
              </button>
            </div>
          </div>

          {/* 4-Card Daily Summary */}
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
            <div className="flex flex-col justify-between rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-card)]/75 p-3.5 text-xs">
              <div>
                <div className="flex items-center justify-between font-extrabold">
                  <span>📐 考研数学今日配额</span>
                  <span className={mathDue > 0 ? 'text-rose-600 dark:text-rose-300' : 'text-emerald-600'}>
                    到期 {mathDue}
                  </span>
                </div>
                <div className="mt-1.5 text-[11px] text-[var(--text-secondary)]">
                  新题 {mathQuotaProg.newDone}/{mathQuotaCfg.newTarget} · 复习 {mathQuotaProg.reviewDone}/
                  {mathQuotaCfg.reviewTarget}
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
                className="mt-2.5 inline-flex items-center justify-between rounded-xl bg-[var(--bg-panel)] px-3 py-1.5 font-bold hover:text-indigo-600 dark:hover:text-indigo-300"
              >
                <span>{mathDue > 0 ? '去刷到期数学' : '去刷数学新题'}</span>
                <ArrowRight className="h-3.5 w-3.5" />
              </button>
            </div>

            <div className="flex flex-col justify-between rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-card)]/75 p-3.5 text-xs">
              <div>
                <div className="flex items-center justify-between font-extrabold">
                  <span>⚙️ 816 自控今日配额</span>
                  <span className={ctrlDue > 0 ? 'text-rose-600 dark:text-rose-300' : 'text-emerald-600'}>
                    到期 {ctrlDue}
                  </span>
                </div>
                <div className="mt-1.5 text-[11px] text-[var(--text-secondary)]">
                  新题 {ctrlQuotaProg.newDone}/{ctrlQuotaCfg.newTarget} · 复习 {ctrlQuotaProg.reviewDone}/
                  {ctrlQuotaCfg.reviewTarget}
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
                className="mt-2.5 inline-flex items-center justify-between rounded-xl bg-[var(--bg-panel)] px-3 py-1.5 font-bold hover:text-indigo-600 dark:hover:text-indigo-300"
              >
                <span>{ctrlDue > 0 ? '去刷到期 816' : '去刷 816 专业课'}</span>
                <ArrowRight className="h-3.5 w-3.5" />
              </button>
            </div>

            <div className="flex flex-col justify-between rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-card)]/75 p-3.5 text-xs">
              <div>
                <div className="flex items-center justify-between font-extrabold">
                  <span>🔤 考研英语复盘与阅读</span>
                  <span
                    className={
                      englishDueItems.length > 0 ? 'text-amber-600 dark:text-amber-300' : 'text-emerald-600'
                    }
                  >
                    到期 {englishDueItems.length} 篇
                  </span>
                </div>
                <div className="mt-1.5 text-[11px] text-[var(--text-secondary)]">
                  今日真题精读 {todayMinutes} / {dailyGoalMinutes} 分钟
                </div>
              </div>
              <button
                type="button"
                onClick={() => onEnterSubject('english', englishDueItems.length > 0 ? 'review' : 'practice')}
                className="mt-2.5 inline-flex items-center justify-between rounded-xl bg-[var(--bg-panel)] px-3 py-1.5 font-bold hover:text-indigo-600 dark:hover:text-indigo-300"
              >
                <span>{englishDueItems.length > 0 ? '进入艾宾浩斯复盘' : '进入英语做题库'}</span>
                <ArrowRight className="h-3.5 w-3.5" />
              </button>
            </div>

            <div className="flex flex-col justify-between rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-card)]/75 p-3.5 text-xs">
              <div>
                <div className="flex items-center justify-between font-extrabold">
                  <span>🗂️ 词档与 Anki 资产</span>
                  <span className="text-indigo-600 dark:text-indigo-300">{unexportedAnkiCount} 待导出</span>
                </div>
                <div className="mt-1.5 text-[11px] text-[var(--text-secondary)]">
                  个人生词词档 {wordDossierCount} 词 · 作文 185 句卡
                </div>
              </div>
              <div className="mt-2.5 grid grid-cols-2 gap-1.5">
                <button
                  type="button"
                  onClick={() => onOpenEnglishModal('dossier')}
                  className="rounded-xl bg-[var(--bg-panel)] px-2.5 py-1.5 font-bold hover:text-indigo-600"
                >
                  📚 词档
                </button>
                <button
                  type="button"
                  onClick={() => onOpenEnglishModal('anki')}
                  className="rounded-xl bg-[var(--bg-panel)] px-2.5 py-1.5 font-bold hover:text-blue-600"
                >
                  🗂️ Anki
                </button>
              </div>
            </div>
          </div>
        </section>

        {/* Quick Resume Bar (#1-tap continue) */}
        {(lastCtx || recentNotes.length > 0) && (
          <section
            data-testid="hub-resume-bar"
            className="flex flex-wrap items-center justify-between gap-2.5 rounded-2xl border border-indigo-500/25 bg-[var(--bg-panel)] px-4 py-3 text-xs shadow-2xs"
          >
            <div className="flex flex-wrap items-center gap-2">
              <span className="inline-flex items-center gap-1 rounded-lg bg-indigo-500/12 px-2 py-1 text-[11px] font-extrabold text-indigo-700 dark:text-indigo-300">
                ⚡ 顺手续学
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
                  className="inline-flex items-center gap-1.5 rounded-xl bg-indigo-600 px-3 py-1.5 font-bold text-white shadow-2xs hover:bg-indigo-700 active:scale-95"
                >
                  <span>
                    继续{' '}
                    {lastCtx.noteTitle
                      ? `「${lastCtx.noteTitle.slice(0, 18)}」`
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
                  <ArrowRight className="h-3.5 w-3.5" />
                </button>
              )}
            </div>

            {recentNotes.length > 0 && onResumeNote && (
              <div className="flex flex-wrap items-center gap-1.5">
                <span className="text-[11px] font-semibold text-[var(--text-secondary)]">最近笔记：</span>
                {recentNotes.map((rn) => (
                  <button
                    key={rn.rel}
                    type="button"
                    onClick={() => onResumeNote(inferNoteSubject(rn.rel), rn.rel)}
                    className="max-w-[190px] truncate rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-card)] px-2.5 py-1 text-[11px] font-semibold hover:border-indigo-500"
                    title={rn.rel}
                  >
                    📖 {rn.title}
                  </button>
                ))}
              </div>
            )}
          </section>
        )}

        {/* Section B: Clean Isolated Subject Portals */}
        <section data-testid="hub-subjects-section" className="space-y-3">
          <div className="flex items-center justify-between">
            <h3 className="flex items-center gap-2 text-sm font-extrabold">
              <Layers className="h-4 w-4 text-indigo-600 dark:text-indigo-300" />
              <span>选择科目进入独立工作台（互不占用界面空间）</span>
            </h3>
            <span className="text-[11px] text-[var(--text-secondary)]">
              点任意学科卡片进入纯净单科模式 · 左上角可随时「← 选科目」切换
            </span>
          </div>

          <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
            {/* English Card */}
            <div
              data-testid="hub-card-english"
              className="flex flex-col justify-between overflow-hidden rounded-3xl border border-[var(--border-subtle)] border-t-4 border-t-blue-500 bg-[var(--bg-panel)] p-5 shadow-2xs transition-all hover:-translate-y-0.5 hover:border-blue-500/70 hover:shadow-md"
            >
              <div>
                <div className="flex items-center justify-between gap-2">
                  <div className="flex items-center gap-2.5">
                    <span className="flex h-10 w-10 items-center justify-center rounded-2xl bg-blue-600/12 text-xl">
                      🔤
                    </span>
                    <div>
                      <div className="text-base font-extrabold">考研英语</div>
                      <div className="text-[11px] text-[var(--text-secondary)]">
                        英一 / 英二 / 六级真题 · 句式结构图 · 词档 · 作文背诵 · 外刊视频
                      </div>
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => onEnterSubject('english', 'practice')}
                    className="rounded-xl bg-blue-600 px-3.5 py-1.5 text-xs font-bold text-white hover:bg-blue-700"
                  >
                    进入英语 →
                  </button>
                </div>

                <div className="mt-4 flex flex-wrap gap-1.5 text-xs font-semibold">
                  {(
                    [
                      ['practice', '✍️ 真题刷题'],
                      ['review', '🔁 精读复盘'],
                      ['notes', '📖 英语知识库'],
                      ['stats', '📊 英语统计'],
                    ] as const
                  ).map(([m, lbl]) => (
                    <button
                      key={m}
                      type="button"
                      onClick={() => onEnterSubject('english', m)}
                      className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-card)] px-2.5 py-1 hover:border-blue-500"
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
              className="flex flex-col justify-between overflow-hidden rounded-3xl border border-[var(--border-subtle)] border-t-4 border-t-indigo-500 bg-[var(--bg-panel)] p-5 shadow-2xs transition-all hover:-translate-y-0.5 hover:border-indigo-500/70 hover:shadow-md"
            >
              <div>
                <div className="flex items-center justify-between gap-2">
                  <div className="flex items-center gap-2.5">
                    <span className="flex h-10 w-10 items-center justify-center rounded-2xl bg-indigo-600/12 text-xl">
                      📐
                    </span>
                    <div>
                      <div className="text-base font-extrabold">考研数学</div>
                      <div className="text-[11px] text-[var(--text-secondary)]">
                        {vaultStats
                          ? `${vaultStats.subjectBreakdown.math.questions} 道题卡 · ${vaultStats.subjectBreakdown.math.notes} 篇考点笔记 · 掌握 ${vaultStats.subjectBreakdown.math.avgProficiency}%`
                          : '题库刷题 · 缩放多页演算草稿纸 · 3h 考场节奏模拟'}
                      </div>
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => onEnterSubject('math', 'practice')}
                    className="rounded-xl bg-indigo-600 px-3.5 py-1.5 text-xs font-bold text-white hover:bg-indigo-700"
                  >
                    进入数学 →
                  </button>
                </div>

                {vaultStats && vaultStats.subjectBreakdown.math.questions > 0 && (
                  <div className="mt-3 h-1.5 w-full overflow-hidden rounded-full bg-[var(--border-subtle)]/70">
                    <div
                      className="h-full rounded-full bg-indigo-500 transition-all"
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
                      ['practice', '✍️ 做题模式'],
                      ['review', '🔁 到期复习'],
                      ['notes', '📖 数学笔记'],
                      ['stats', '📊 数学统计'],
                    ] as const
                  ).map(([m, lbl]) => (
                    <button
                      key={m}
                      type="button"
                      onClick={() => onEnterSubject('math', m)}
                      className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-card)] px-2.5 py-1 hover:border-indigo-500"
                    >
                      {lbl}
                    </button>
                  ))}
                </div>
              </div>
            </div>

            {/* 816 Control Card */}
            <div
              data-testid="hub-card-control"
              className="flex flex-col justify-between overflow-hidden rounded-3xl border border-[var(--border-subtle)] border-t-4 border-t-emerald-500 bg-[var(--bg-panel)] p-5 shadow-2xs transition-all hover:-translate-y-0.5 hover:border-emerald-500/70 hover:shadow-md"
            >
              <div>
                <div className="flex items-center justify-between gap-2">
                  <div className="flex items-center gap-2.5">
                    <span className="flex h-10 w-10 items-center justify-center rounded-2xl bg-emerald-600/12 text-xl">
                      ⚙️
                    </span>
                    <div>
                      <div className="text-base font-extrabold">816 自动控制原理</div>
                      <div className="text-[11px] text-[var(--text-secondary)]">
                        {vaultStats
                          ? `${vaultStats.subjectBreakdown.control.questions} 道题卡 · ${vaultStats.subjectBreakdown.control.notes} 篇精修笔记 · 交互速测卡`
                          : '题库 · 劳斯表 · 根轨迹/Bode/Nyquist 交互实验室'}
                      </div>
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => onEnterSubject('control', 'practice')}
                    className="rounded-xl bg-emerald-600 px-3.5 py-1.5 text-xs font-bold text-white hover:bg-emerald-700"
                  >
                    进入 816 →
                  </button>
                </div>

                {vaultStats && vaultStats.subjectBreakdown.control.questions > 0 && (
                  <div className="mt-3 h-1.5 w-full overflow-hidden rounded-full bg-[var(--border-subtle)]/70">
                    <div
                      className="h-full rounded-full bg-emerald-500 transition-all"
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
                      ['practice', '✍️ 做题模式'],
                      ['review', '🔁 到期复习'],
                      ['notes', '📖 816 笔记'],
                      ['stats', '📊 816 统计'],
                    ] as const
                  ).map(([m, lbl]) => (
                    <button
                      key={m}
                      type="button"
                      onClick={() => onEnterSubject('control', m)}
                      className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-card)] px-2.5 py-1 hover:border-emerald-500"
                    >
                      {lbl}
                    </button>
                  ))}
                </div>
              </div>
            </div>

            {/* Politics Card */}
            <div
              data-testid="hub-card-politics"
              className="flex flex-col justify-between overflow-hidden rounded-3xl border border-[var(--border-subtle)] border-t-4 border-t-rose-500 bg-[var(--bg-panel)] p-5 shadow-2xs transition-all hover:-translate-y-0.5 hover:border-rose-500/70 hover:shadow-md"
            >
              <div>
                <div className="flex items-center justify-between gap-2">
                  <div className="flex items-center gap-2.5">
                    <span className="flex h-10 w-10 items-center justify-center rounded-2xl bg-rose-600/12 text-xl">
                      🏛️
                    </span>
                    <div>
                      <div className="text-base font-extrabold">考研政治（101 · 28考研）</div>
                      <div className="text-[11px] text-[var(--text-secondary)]">
                        {`${polTotalQs} 道精选单/多选 · ${
                          vaultStats?.subjectBreakdown.politics?.notes ?? 56
                        } 篇《2027核心考案》讲义 · 已刷 ${polAttempted} 题 · 错 ${polWrong} · 到期 ${polDue}`}
                      </div>
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => onEnterSubject('politics', 'practice')}
                    className="rounded-xl bg-rose-600 px-3.5 py-1.5 text-xs font-bold text-white hover:bg-rose-700"
                  >
                    进入政治 →
                  </button>
                </div>

                {polTotalQs > 0 && (
                  <div className="mt-3 h-1.5 w-full overflow-hidden rounded-full bg-[var(--border-subtle)]/70">
                    <div
                      className="h-full rounded-full bg-rose-500 transition-all"
                      style={{
                        width: `${Math.min(100, Math.round((polAttempted / polTotalQs) * 100))}%`,
                      }}
                    />
                  </div>
                )}

                <div className="mt-4 flex flex-wrap gap-1.5 text-xs font-semibold">
                  {(
                    [
                      ['notes', '📖 考点笔记'],
                      ['practice', '✍️ 选择题刷题'],
                      ['review', '🔁 错题与FSRS复习'],
                      ['stats', '📊 政治统计'],
                    ] as const
                  ).map(([m, lbl]) => (
                    <button
                      key={m}
                      type="button"
                      onClick={() => onEnterSubject('politics', m)}
                      className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-card)] px-2.5 py-1 hover:border-rose-500"
                    >
                      {lbl}
                    </button>
                  ))}
                </div>
              </div>
            </div>

            {/* Full Vault / Re-exam Card */}
            <div
              data-testid="hub-card-vault"
              className="flex flex-col justify-between overflow-hidden rounded-3xl border border-[var(--border-subtle)] border-t-4 border-t-violet-500 bg-[var(--bg-panel)] p-5 shadow-2xs transition-all hover:-translate-y-0.5 hover:border-violet-500/70 hover:shadow-md"
            >
              <div>
                <div className="flex items-center justify-between gap-2">
                  <div className="flex items-center gap-2.5">
                    <span className="flex h-10 w-10 items-center justify-center rounded-2xl bg-violet-600/12 text-xl">
                      💻
                    </span>
                    <div>
                      <div className="text-base font-extrabold">全库笔记 / 复试项目库</div>
                      <div className="text-[11px] text-[var(--text-secondary)]">
                        {vaultStats
                          ? `共 ${vaultStats.notesBySubject.total} 篇双链笔记 · 跨科到期题总复习`
                          : 'Obsidian 全库文档树 · 双向反链 · 复试项目笔记'}
                      </div>
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => onEnterSubject('vault', 'notes')}
                    className="rounded-xl bg-violet-600 px-3.5 py-1.5 text-xs font-bold text-white hover:bg-violet-700"
                  >
                    进入全库 →
                  </button>
                </div>

                <div className="mt-4 flex flex-wrap gap-1.5 text-xs font-semibold">
                  {(
                    [
                      ['notes', '📖 全库文档树'],
                      ['review', '🔁 全科到期复习'],
                      ['stats', '📊 全库总统计'],
                    ] as const
                  ).map(([m, lbl]) => (
                    <button
                      key={m}
                      type="button"
                      onClick={() => onEnterSubject('vault', m)}
                      className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-card)] px-2.5 py-1 hover:border-violet-500"
                    >
                      {lbl}
                    </button>
                  ))}
                </div>
              </div>
            </div>

            {/* Custom User-Added Channels (#50) */}
            {customChannels.map((ch) => (
              <div
                key={ch.id}
                className="flex items-center justify-between gap-3 rounded-3xl border border-emerald-500/35 bg-[var(--bg-panel)] p-5 shadow-2xs"
              >
                <div className="flex items-center gap-2.5 min-w-0">
                  <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-2xl bg-emerald-500/12 text-xl">
                    {ch.icon}
                  </span>
                  <div className="min-w-0">
                    <div className="truncate text-base font-extrabold">{ch.label}</div>
                    <div className="truncate font-mono text-[11px] text-[var(--text-secondary)]">
                      Vault 目录：{ch.pathPrefix}
                    </div>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => onEnterCustomChannel(ch.id)}
                  className="shrink-0 rounded-xl bg-emerald-600 px-3.5 py-1.5 text-xs font-bold text-white hover:bg-emerald-700"
                >
                  打开频道 →
                </button>
              </div>
            ))}
          </div>
        </section>

        {/* Quick Status Footer */}
        <div className="flex flex-wrap items-center justify-between gap-2 rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-panel)]/70 px-4 py-2.5 text-[11px] text-[var(--text-secondary)]">
          <span className="inline-flex items-center gap-1.5">
            <CheckCircle2 className="h-3.5 w-3.5 text-emerald-600" />
            <span>每科入口已物理隔离：进入单科工作台后不会显示其余科目工具栏，可用快捷键 Ctrl/Cmd+K 秒切任意频道或命令。</span>
          </span>
          <span className="inline-flex items-center gap-1 font-semibold">
            <BookOpen className="h-3.5 w-3.5" />
            <Flame className="h-3.5 w-3.5 text-amber-500" />
            <span>祝一战成硕！</span>
          </span>
        </div>
      </div>
    </main>
  );
};
