import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { useLiveQuery } from 'dexie-react-hooks';
import {
  AlertTriangle,
  ArrowRight,
  BarChart3,
  BookOpen,
  Bot,
  CalendarClock,
  CheckCircle2,
  Clock,
  FileText,
  Flame,
  Layers,
  PenTool,
  RefreshCw,
  Target,
} from 'lucide-react';
import { BUILTIN_POLITICS_COUNT } from '@/config/politicsMeta';
import { db } from '@/db/database';
import type { ExamCategory, ExamPaper } from '@/types/exam';
import { getQuestionTypeMeta, type QuestionTypeId } from '@/services/questionTypes';
import { resolveFrom, useTypeOverrides } from './QuestionTypeChip';
import { fetchVaultStats, type VaultSubjectStatsResponse } from '@/services/vaultService';
import {
  computeTimingAnalytics,
  formatDurationBrief,
  loadQuestionTimings,
} from '@/services/questionTimerStore';

export type StatsFilterTarget = {
  book?: string;
  chapter?: string;
  status?: 'all' | 'todo' | 'done' | 'due' | 'wrong' | 'ai';
  reviewTarget?: 'questions' | 'concepts';
};

interface SubjectStatsPanelProps {
  subject: 'english' | 'math' | 'control' | 'politics' | 'vault';
  papers: ExamPaper[];
  todayMinutes: number;
  dailyGoalMinutes: number;
  daysToExam: number | null;
  onSwitchSubjectAndMode: (
    subject: 'english' | 'math' | 'control' | 'politics' | 'vault',
    mode: 'notes' | 'practice' | 'review' | 'stats',
    filter?: StatsFilterTarget
  ) => void;
  onOpenNoteLink: (subject: 'english' | 'math' | 'control' | 'politics' | 'vault', link: string) => void;
  onOpenEnglishModal: (modal: 'analytics' | 'dossier' | 'anki' | 'writing' | 'video') => void;
}

const RATING_BAR_COLOR: Record<string, string> = {
  未做: 'bg-stone-400/70',
  忘了: 'bg-rose-500',
  困难: 'bg-amber-500',
  良好: 'bg-blue-500',
  简单: 'bg-emerald-500',
  完全理解: 'bg-violet-500',
};

const CAT_LABELS: Record<ExamCategory, string> = {
  kaoyan1: '考研英语（一）',
  kaoyan2: '考研英语（二）',
  cet6: '大学英语六级',
  ielts: '自定义真题 / 模考',
};

export const SubjectStatsPanel: React.FC<SubjectStatsPanelProps> = ({
  subject,
  papers,
  todayMinutes,
  dailyGoalMinutes,
  daysToExam,
  onSwitchSubjectAndMode,
  onOpenNoteLink,
  onOpenEnglishModal,
}) => {
  const apiSubject: 'math' | 'control' | 'all' =
    subject === 'math' || subject === 'control' ? subject : 'all';

  const [vaultStats, setVaultStats] = useState<VaultSubjectStatsResponse | null>(null);
  const [loading, setLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const loadVaultStats = useCallback(async () => {
    setLoading(true);
    setErrorMsg(null);
    try {
      const res = await fetchVaultStats(apiSubject);
      setVaultStats(res);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : '统计数据加载失败');
    } finally {
      setLoading(false);
    }
  }, [apiSubject]);

  useEffect(() => {
    void loadVaultStats();
  }, [loadVaultStats]);

  // IndexedDB real-time queries for English & overall cross-subject view
  const attempts = useLiveQuery(() => db.attempts.toArray(), [], []);
  const ankiItems = useLiveQuery(() => db.ankiQueue.toArray(), [], []);
  const wordNotesCount = useLiveQuery(() => db.wordNotes.count(), [], 0);
  const inkStrokesCount = useLiveQuery(() => db.inkStrokes.count(), [], 0);
  const politicsProgress = useLiveQuery(() => db.politicsProgress.toArray(), [], []);
  const politicsCustomCount = useLiveQuery(() => db.politicsCustomQuestions.count(), [], 0);
  const typeOverrides = useTypeOverrides();

  const politicsStats = useMemo(() => {
    const todayIso = new Date().toISOString().slice(0, 10);
    const rows = politicsProgress || [];
    return {
      total: BUILTIN_POLITICS_COUNT + (politicsCustomCount || 0),
      attempted: rows.filter((p) => p.attempts > 0).length,
      due: rows.filter((p) => p.reps > 0 && Boolean(p.nextReview) && p.nextReview <= todayIso).length,
      wrong: rows.filter((p) => p.wrongCount > 0 && !p.lastCorrect).length,
    };
  }, [politicsProgress, politicsCustomCount]);

  const englishStats = useMemo(() => {
    const submitted = (attempts || []).filter((a) => a.status === 'submitted');
    const paperMap = new Map(papers.map((p) => [p.id, p]));
    let totalSeconds = 0;
    let objTotal = 0;
    let objCorrect = 0;
    const tagCounter: Record<string, number> = {};
    const catAgg = new Map<ExamCategory, { attempts: number; objTotal: number; objCorrect: number }>();
    const typeAgg = new Map<QuestionTypeId, { total: number; wrong: number }>();

    for (const att of submitted) {
      totalSeconds += att.elapsedSeconds || 0;
      const paper = paperMap.get(att.paperId);
      if (!paper) continue;
      const cEntry = catAgg.get(paper.category) || { attempts: 0, objTotal: 0, objCorrect: 0 };
      cEntry.attempts++;

      const secs = att.sectionId
        ? paper.sections.filter((s) => s.id === att.sectionId)
        : paper.sections;
      for (const sec of secs) {
        for (const q of sec.questions) {
          for (const tag of att.errorTags?.[q.id] || []) {
            tagCounter[tag] = (tagCounter[tag] || 0) + 1;
          }
          if (q.options?.length || sec.wordBank?.length) {
            objTotal++;
            cEntry.objTotal++;
            const u = (att.userAnswers[q.id] || '').trim().toUpperCase();
            const r = q.answer.trim().toUpperCase();
            const isRight = u !== '' && u === r;
            if (isRight) {
              objCorrect++;
              cEntry.objCorrect++;
            }
            const qType = resolveFrom(q.id, q.stem, sec.type, typeOverrides).type;
            const tEntry = typeAgg.get(qType) || { total: 0, wrong: 0 };
            tEntry.total++;
            if (!isRight) tEntry.wrong++;
            typeAgg.set(qType, tEntry);
          }
        }
      }
      catAgg.set(paper.category, cEntry);
    }

    // 14-day activity from IndexedDB attempts
    const dayCounts: Record<string, number> = {};
    for (const att of attempts || []) {
      const ts = att.submittedAt || att.startedAt;
      if (!ts) continue;
      const key = new Date(ts).toISOString().slice(0, 10);
      dayCounts[key] = (dayCounts[key] || 0) + 1;
    }
    const today = new Date();
    const activity14 = Array.from({ length: 14 }, (_, idx) => {
      const d = new Date(today.getTime() - (13 - idx) * 86400 * 1000);
      const iso = d.toISOString().slice(0, 10);
      return {
        date: iso,
        label: idx === 13 ? '今天' : iso.slice(5),
        count: dayCounts[iso] || 0,
      };
    });

    const accuracy = objTotal > 0 ? Math.round((objCorrect / objTotal) * 100) : 0;
    const unexportedAnki = (ankiItems || []).filter((x) => !x.exportedToAnki).length;

    return {
      submittedCount: submitted.length,
      inProgressCount: (attempts || []).filter((a) => a.status === 'in_progress').length,
      totalMinutes: Math.round(totalSeconds / 60),
      objTotal,
      objCorrect,
      accuracy,
      unexportedAnki,
      totalAnki: (ankiItems || []).length,
      wordNotesCount: wordNotesCount || 0,
      inkStrokesCount: inkStrokesCount || 0,
      activity14,
      categories: (['kaoyan1', 'kaoyan2', 'cet6', 'ielts'] as ExamCategory[]).map((cat) => {
        const v = catAgg.get(cat) || { attempts: 0, objTotal: 0, objCorrect: 0 };
        const totalPapers = papers.filter((p) => p.category === cat).length;
        return {
          category: cat,
          label: CAT_LABELS[cat],
          totalPapers,
          attempts: v.attempts,
          objTotal: v.objTotal,
          accuracy: v.objTotal > 0 ? Math.round((v.objCorrect / v.objTotal) * 100) : null,
        };
      }),
      typeRows: Array.from(typeAgg.entries())
        .map(([type, v]) => ({
          type,
          label: getQuestionTypeMeta(type).label,
          total: v.total,
          wrong: v.wrong,
          accuracy: Math.round(((v.total - v.wrong) / v.total) * 100),
        }))
        .sort((a, b) => a.accuracy - b.accuracy),
      errorTags: Object.entries(tagCounter).sort((a, b) => b[1] - a[1]),
    };
  }, [attempts, papers, ankiItems, wordNotesCount, inkStrokesCount, typeOverrides]);

  const titleMeta =
    subject === 'english'
      ? { badge: '🔤 考研英语统计面板', sub: '真题套卷正确率 · 题型短板 · 词档 / Anki 与 14 日练习节奏' }
      : subject === 'math'
      ? { badge: '📐 考研数学统计面板', sub: 'FSRS-5 复习排期 · 分书目与章节推进 · AI 深挖覆盖与薄弱考点' }
      : subject === 'control'
      ? { badge: '⚙️ 816 自控统计面板', sub: 'FSRS-5 复习排期 · 自控章节掌握度 · 错题分布与薄弱考点' }
      : subject === 'politics'
      ? { badge: '🏛️ 考研政治统计面板', sub: '马原 / 毛中特 / 习思想 / 史纲 / 思法五科单多选正确率与讲义进度' }
      : { badge: '💻 全库 & 跨科总览统计面板', sub: '英语 + 考研数学 + 816 自控 + 考研政治 + 复试全科学习进度统一看板' };

  const goalPct = Math.min(100, Math.round((todayMinutes / Math.max(1, dailyGoalMinutes)) * 100));

  return (
    <main className="ipad-scroll flex-1 bg-[var(--bg-app)] px-5 py-5">
      <div className="mx-auto max-w-6xl space-y-5 pb-12">
        {/* Top Banner */}
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-panel)] px-5 py-4 shadow-2xs">
          <div>
            <h2 className="flex items-center gap-2 text-base font-extrabold">
              <BarChart3 className="h-5 w-5 text-indigo-600 dark:text-indigo-300" />
              <span>{titleMeta.badge}</span>
            </h2>
            <p className="mt-0.5 text-xs text-[var(--text-secondary)]">{titleMeta.sub}</p>
          </div>

          <div className="flex flex-wrap items-center gap-2 text-xs font-bold">
            {subject !== 'vault' && (
              <button
                type="button"
                onClick={() => onSwitchSubjectAndMode(subject, 'practice')}
                className="inline-flex items-center gap-1 rounded-xl bg-blue-600 px-3 py-1.5 text-white hover:bg-blue-700"
              >
                <span>去刷题</span>
                <ArrowRight className="h-3.5 w-3.5" />
              </button>
            )}
            <button
              type="button"
              onClick={() =>
                onSwitchSubjectAndMode(
                  subject,
                  'review',
                  subject === 'math' || subject === 'control' ? { status: 'due' } : undefined
                )
              }
              className="inline-flex items-center gap-1 rounded-xl bg-amber-600 px-3 py-1.5 text-white hover:bg-amber-700"
            >
              <span>去复习</span>
              <ArrowRight className="h-3.5 w-3.5" />
            </button>
            <button
              type="button"
              onClick={() => onSwitchSubjectAndMode(subject, 'notes')}
              className="inline-flex items-center gap-1 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-card)] px-3 py-1.5 hover:border-indigo-500"
            >
              <BookOpen className="h-3.5 w-3.5" />
              <span>看笔记</span>
            </button>
            <button
              type="button"
              onClick={() => void loadVaultStats()}
              title="刷新实时统计"
              className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-card)] p-1.5 hover:border-indigo-500"
            >
              <RefreshCw className={`h-3.5 w-3.5 ${loading ? 'animate-spin' : ''}`} />
            </button>
          </div>
        </div>

        {errorMsg && (
          <div className="rounded-2xl border border-rose-500/35 bg-rose-500/10 px-4 py-3 text-xs font-semibold text-rose-700 dark:text-rose-300">
            {errorMsg}
          </div>
        )}

        {/* ==================== ENGLISH SUBJECT VIEW ==================== */}
        {subject === 'english' && (
          <>
            <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-6">
              <div className="rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-panel)] p-3.5 shadow-2xs">
                <div className="flex items-center gap-1 text-[11px] font-bold text-[var(--text-secondary)]">
                  <CheckCircle2 className="h-3.5 w-3.5 text-blue-600" />
                  <span>已交卷篇目</span>
                </div>
                <div className="mt-1.5 text-2xl font-extrabold">{englishStats.submittedCount}</div>
                <div className="mt-0.5 text-[11px] text-[var(--text-secondary)]">
                  进行中 {englishStats.inProgressCount} · 累计 {englishStats.totalMinutes} 分钟
                </div>
              </div>

              <div className="rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-panel)] p-3.5 shadow-2xs">
                <div className="flex items-center gap-1 text-[11px] font-bold text-[var(--text-secondary)]">
                  <Target className="h-3.5 w-3.5 text-emerald-600" />
                  <span>客观正确率</span>
                </div>
                <div className="mt-1.5 text-2xl font-extrabold text-emerald-600 dark:text-emerald-400">
                  {englishStats.objTotal > 0 ? `${englishStats.accuracy}%` : '—'}
                </div>
                <div className="mt-1 h-1.5 w-full overflow-hidden rounded-full bg-[var(--bg-card)]">
                  <div
                    className="h-full rounded-full bg-emerald-500 transition-all"
                    style={{ width: `${englishStats.accuracy}%` }}
                  />
                </div>
                <div className="mt-1 text-[11px] text-[var(--text-secondary)]">
                  {englishStats.objCorrect} / {englishStats.objTotal} 题正确
                </div>
              </div>

              <button
                type="button"
                onClick={() => onOpenEnglishModal('dossier')}
                className="rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-panel)] p-3.5 text-left shadow-2xs transition-colors hover:border-indigo-500"
              >
                <div className="flex items-center gap-1 text-[11px] font-bold text-[var(--text-secondary)]">
                  <BookOpen className="h-3.5 w-3.5 text-indigo-600" />
                  <span>生词词档</span>
                </div>
                <div className="mt-1.5 text-2xl font-extrabold">{englishStats.wordNotesCount}</div>
                <div className="mt-0.5 text-[11px] text-indigo-600 dark:text-indigo-300">点击管理词档 →</div>
              </button>

              <button
                type="button"
                onClick={() => onOpenEnglishModal('anki')}
                className="rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-panel)] p-3.5 text-left shadow-2xs transition-colors hover:border-blue-500"
              >
                <div className="flex items-center gap-1 text-[11px] font-bold text-[var(--text-secondary)]">
                  <Layers className="h-3.5 w-3.5 text-amber-600" />
                  <span>Anki 待导出</span>
                </div>
                <div className="mt-1.5 text-2xl font-extrabold">{englishStats.unexportedAnki}</div>
                <div className="mt-0.5 text-[11px] text-[var(--text-secondary)]">
                  累计入篮 {englishStats.totalAnki} 张 →
                </div>
              </button>

              <div className="rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-panel)] p-3.5 shadow-2xs">
                <div className="flex items-center gap-1 text-[11px] font-bold text-[var(--text-secondary)]">
                  <PenTool className="h-3.5 w-3.5 text-violet-600" />
                  <span>英语知识库 & 笔迹</span>
                </div>
                <div className="mt-1.5 text-2xl font-extrabold">
                  {vaultStats?.notesBySubject.english ?? '—'}
                  <span className="ml-1 text-xs font-semibold text-[var(--text-secondary)]">篇</span>
                </div>
                <div className="mt-0.5 text-[11px] text-[var(--text-secondary)]">
                  手写笔迹 {englishStats.inkStrokesCount} 笔
                </div>
              </div>

              <div className="rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-panel)] p-3.5 shadow-2xs">
                <div className="flex items-center gap-1 text-[11px] font-bold text-[var(--text-secondary)]">
                  <Flame className="h-3.5 w-3.5 text-rose-600" />
                  <span>今日专注 / 倒计时</span>
                </div>
                <div className="mt-1.5 text-2xl font-extrabold">
                  {todayMinutes}
                  <span className="ml-1 text-xs font-semibold text-[var(--text-secondary)]">/{dailyGoalMinutes}m</span>
                </div>
                <div className="mt-1 h-1.5 w-full overflow-hidden rounded-full bg-[var(--bg-card)]">
                  <div className="h-full rounded-full bg-indigo-500" style={{ width: `${goalPct}%` }} />
                </div>
                <div className="mt-1 text-[11px] text-[var(--text-secondary)]">
                  {daysToExam !== null ? `距初试 ${daysToExam} 天` : '可在设置中配置考期'}
                </div>
              </div>
            </div>

            {/* Category Breakdown + 14-day Activity */}
            <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
              <div className="rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-panel)] p-4 shadow-2xs">
                <h3 className="mb-3 text-sm font-extrabold">📚 分真题库练习战绩</h3>
                <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
                  {englishStats.categories.map((cat) => (
                    <div
                      key={cat.category}
                      className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-card)]/65 p-3"
                    >
                      <div className="flex items-center justify-between text-xs font-bold">
                        <span>{cat.label}</span>
                        <span className="font-mono text-[var(--text-secondary)]">{cat.totalPapers} 套</span>
                      </div>
                      <div className="mt-2 flex items-baseline justify-between">
                        <span className="text-lg font-extrabold">
                          {cat.accuracy !== null ? `${cat.accuracy}%` : '未交卷'}
                        </span>
                        <span className="text-[11px] text-[var(--text-secondary)]">
                          已交卷 {cat.attempts} 次 · {cat.objTotal} 题
                        </span>
                      </div>
                    </div>
                  ))}
                </div>
              </div>

              <div className="rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-panel)] p-4 shadow-2xs">
                <h3 className="mb-3 text-sm font-extrabold">📅 近 14 天英语刷题活跃度</h3>
                <MiniBarChart items={englishStats.activity14} barClass="bg-blue-500" emptyLabel="最近 14 天暂无做题记录" />
              </div>
            </div>

            {/* Question Type Breakdown & Error Tags + Deep Tools */}
            <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
              <div className="rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-panel)] p-4 shadow-2xs">
                <h3 className="mb-3 text-sm font-extrabold">🎯 英语分题型正确率</h3>
                {englishStats.typeRows.length === 0 ? (
                  <p className="py-4 text-xs text-[var(--text-secondary)]">完成并交卷一套英语题后自动统计各题型准确率。</p>
                ) : (
                  <div className="space-y-2.5">
                    {englishStats.typeRows.map((tr) => (
                      <div key={tr.type} className="space-y-1 text-xs">
                        <div className="flex items-center justify-between">
                          <span className="font-bold">{tr.label}</span>
                          <span className="font-mono text-[var(--text-secondary)]">
                            {tr.accuracy}% · 错 {tr.wrong}/{tr.total}
                          </span>
                        </div>
                        <div className="h-2 w-full overflow-hidden rounded-full bg-[var(--bg-card)]">
                          <div
                            className={`h-full rounded-full ${
                              tr.accuracy >= 80 ? 'bg-emerald-500' : tr.accuracy >= 60 ? 'bg-amber-500' : 'bg-rose-500'
                            }`}
                            style={{ width: `${tr.accuracy}%` }}
                          />
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>

              <div className="flex flex-col justify-between gap-3 rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-panel)] p-4 shadow-2xs">
                <div>
                  <h3 className="mb-3 text-sm font-extrabold">⚠️ 高频错因归因与拓展工具</h3>
                  {englishStats.errorTags.length === 0 ? (
                    <p className="text-xs text-[var(--text-secondary)]">复盘打标错因（如长难句误读、熟词僻义）后这里会自动归类。</p>
                  ) : (
                    <div className="flex flex-wrap gap-1.5">
                      {englishStats.errorTags.map(([tag, cnt]) => (
                        <span
                          key={tag}
                          className="rounded-xl border border-rose-500/30 bg-rose-500/10 px-2.5 py-1 text-xs font-bold text-rose-700 dark:text-rose-300"
                        >
                          {tag} × {cnt}
                        </span>
                      ))}
                    </div>
                  )}
                </div>
                <div className="flex flex-wrap gap-2 border-t border-[var(--border-subtle)] pt-3 text-xs font-bold">
                  <button
                    type="button"
                    onClick={() => onOpenEnglishModal('analytics')}
                    className="rounded-xl bg-emerald-600 px-3 py-1.5 text-white hover:bg-emerald-700"
                  >
                    📊 打开完整 A4 错题本 / AI 周报
                  </button>
                  <button
                    type="button"
                    onClick={() => onOpenEnglishModal('writing')}
                    className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-card)] px-3 py-1.5 hover:border-indigo-500"
                  >
                    ✍️ 作文背诵 185 卡
                  </button>
                  <button
                    type="button"
                    onClick={() => onOpenEnglishModal('video')}
                    className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-card)] px-3 py-1.5 hover:border-indigo-500"
                  >
                    📺 外刊 1080P 精读
                  </button>
                </div>
              </div>
            </div>
          </>
        )}

        {/* ==================== MATH & 816 CONTROL SUBJECT VIEW ==================== */}
        {(subject === 'math' || subject === 'control') && vaultStats && (
          <>
            <VaultStatsDetailSection
              subject={subject}
              stats={vaultStats}
              onSwitchMode={(m, filter) => onSwitchSubjectAndMode(subject, m, filter)}
              onOpenNoteLink={(link) => onOpenNoteLink(subject, link)}
            />
          </>
        )}

        {/* ==================== ALL-SUBJECT MASTER VIEW (VAULT / OVERALL) ==================== */}
        {subject === 'vault' && vaultStats && (
          <>
            <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-6">
              <div className="rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-panel)] p-3.5 shadow-2xs">
                <div className="flex items-center gap-1 text-[11px] font-bold text-[var(--text-secondary)]">
                  <FileText className="h-3.5 w-3.5 text-indigo-600" />
                  <span>全库知识笔记</span>
                </div>
                <div className="mt-1.5 text-2xl font-extrabold">{vaultStats.notesBySubject.total}</div>
                <div className="mt-0.5 text-[11px] text-[var(--text-secondary)]">
                  数学 {vaultStats.notesBySubject.math} · 816 {vaultStats.notesBySubject.control} · 政治{' '}
                  {vaultStats.subjectBreakdown.politics?.notes ?? 0}
                </div>
              </div>

              <div className="rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-panel)] p-3.5 shadow-2xs">
                <div className="flex items-center gap-1 text-[11px] font-bold text-[var(--text-secondary)]">
                  <Layers className="h-3.5 w-3.5 text-blue-600" />
                  <span>全科题库覆盖</span>
                </div>
                <div className="mt-1.5 text-2xl font-extrabold">
                  {vaultStats.summary.totalQuestions + politicsStats.total}
                </div>
                <div className="mt-0.5 text-[11px] text-[var(--text-secondary)]">
                  已开刷 {vaultStats.summary.started + politicsStats.attempted} 题 · 英语交卷 {englishStats.submittedCount} 篇
                </div>
              </div>

              <button
                type="button"
                onClick={() => onSwitchSubjectAndMode('vault', 'review')}
                className="rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-panel)] p-3.5 text-left shadow-2xs transition-colors hover:border-amber-500"
              >
                <div className="flex items-center gap-1 text-[11px] font-bold text-[var(--text-secondary)]">
                  <CalendarClock className="h-3.5 w-3.5 text-amber-600" />
                  <span>全科今日待复习</span>
                </div>
                <div className="mt-1.5 text-2xl font-extrabold text-amber-600 dark:text-amber-400">
                  {vaultStats.summary.dueToday +
                    politicsStats.due +
                    (vaultStats.conceptSummary?.dueToday ?? 0)}
                </div>
                <div className="mt-0.5 text-[11px] text-[var(--text-secondary)]">
                  题卡 {vaultStats.summary.dueToday + politicsStats.due} · 考点{' '}
                  {vaultStats.conceptSummary?.dueToday ?? 0} 篇 →
                </div>
              </button>

              <div className="rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-panel)] p-3.5 shadow-2xs">
                <div className="flex items-center gap-1 text-[11px] font-bold text-[var(--text-secondary)]">
                  <AlertTriangle className="h-3.5 w-3.5 text-rose-600" />
                  <span>全科高频错题</span>
                </div>
                <div className="mt-1.5 text-2xl font-extrabold text-rose-600 dark:text-rose-400">
                  {vaultStats.summary.wrong + politicsStats.wrong}
                </div>
                <div className="mt-0.5 text-[11px] text-[var(--text-secondary)]">数学 + 816 + 政治 FSRS 错题池</div>
              </div>

              <div className="rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-panel)] p-3.5 shadow-2xs">
                <div className="flex items-center gap-1 text-[11px] font-bold text-[var(--text-secondary)]">
                  <Bot className="h-3.5 w-3.5 text-indigo-600" />
                  <span>AI 深挖沉淀</span>
                </div>
                <div className="mt-1.5 text-2xl font-extrabold">{vaultStats.summary.aiExplained}</div>
                <div className="mt-0.5 text-[11px] text-[var(--text-secondary)]">
                  生词词档 {englishStats.wordNotesCount} 词
                </div>
              </div>

              <div className="rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-panel)] p-3.5 shadow-2xs">
                <div className="flex items-center gap-1 text-[11px] font-bold text-[var(--text-secondary)]">
                  <Clock className="h-3.5 w-3.5 text-emerald-600" />
                  <span>今日专注 / 倒计时</span>
                </div>
                <div className="mt-1.5 text-2xl font-extrabold">{daysToExam !== null ? `${daysToExam}d` : `${todayMinutes}m`}</div>
                <div className="mt-0.5 text-[11px] text-[var(--text-secondary)]">
                  本地手写笔迹 {englishStats.inkStrokesCount} 笔
                </div>
              </div>
            </div>

            {/* 4 Subject Breakdown Cards */}
            <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
              <div className="rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-panel)] p-4 shadow-2xs">
                <div className="flex items-center justify-between">
                  <span className="text-sm font-extrabold">📐 考研数学</span>
                  <button
                    type="button"
                    onClick={() => onSwitchSubjectAndMode('math', 'stats')}
                    className="text-xs font-bold text-indigo-600 hover:underline dark:text-indigo-300"
                  >
                    查看数学面板 →
                  </button>
                </div>
                <div className="mt-2 grid grid-cols-4 gap-2 text-center text-xs">
                  <MiniStatBox label="总题量" value={vaultStats.subjectBreakdown.math.questions} />
                  <MiniStatBox label="已开刷" value={vaultStats.subjectBreakdown.math.started} />
                  <MiniStatBox label="今日到期" value={vaultStats.subjectBreakdown.math.due} tone="amber" />
                  <MiniStatBox label="考点笔记" value={vaultStats.subjectBreakdown.math.notes} tone="emerald" />
                </div>
              </div>

              <div className="rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-panel)] p-4 shadow-2xs">
                <div className="flex items-center justify-between">
                  <span className="text-sm font-extrabold">⚙️ 816 自动控制原理</span>
                  <button
                    type="button"
                    onClick={() => onSwitchSubjectAndMode('control', 'stats')}
                    className="text-xs font-bold text-indigo-600 hover:underline dark:text-indigo-300"
                  >
                    查看 816 面板 →
                  </button>
                </div>
                <div className="mt-2 grid grid-cols-4 gap-2 text-center text-xs">
                  <MiniStatBox label="总题量" value={vaultStats.subjectBreakdown.control.questions} />
                  <MiniStatBox label="已开刷" value={vaultStats.subjectBreakdown.control.started} />
                  <MiniStatBox label="今日到期" value={vaultStats.subjectBreakdown.control.due} tone="amber" />
                  <MiniStatBox label="考点笔记" value={vaultStats.subjectBreakdown.control.notes} tone="emerald" />
                </div>
              </div>

              <div className="rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-panel)] p-4 shadow-2xs">
                <div className="flex items-center justify-between">
                  <span className="text-sm font-extrabold">🔤 考研英语</span>
                  <button
                    type="button"
                    onClick={() => onSwitchSubjectAndMode('english', 'stats')}
                    className="text-xs font-bold text-indigo-600 hover:underline dark:text-indigo-300"
                  >
                    查看英语面板 →
                  </button>
                </div>
                <div className="mt-2 grid grid-cols-4 gap-2 text-center text-xs">
                  <MiniStatBox label="已交卷" value={englishStats.submittedCount} />
                  <MiniStatBox label="客观正确率" value={`${englishStats.accuracy}%`} tone="emerald" />
                  <MiniStatBox label="生词词档" value={englishStats.wordNotesCount} />
                  <MiniStatBox label="英语笔记" value={vaultStats.subjectBreakdown.english.notes} />
                </div>
              </div>

              <div className="rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-panel)] p-4 shadow-2xs">
                <div className="flex items-center justify-between">
                  <span className="text-sm font-extrabold">🏛️ 考研政治（101）</span>
                  <button
                    type="button"
                    onClick={() => onSwitchSubjectAndMode('politics', 'stats')}
                    className="text-xs font-bold text-rose-600 hover:underline dark:text-rose-300"
                  >
                    查看政治面板 →
                  </button>
                </div>
                <div className="mt-2 grid grid-cols-4 gap-2 text-center text-xs">
                  <MiniStatBox label="已刷题" value={politicsStats.attempted} />
                  <MiniStatBox label="待复习" value={politicsStats.due} tone="amber" />
                  <MiniStatBox label="错题" value={politicsStats.wrong} />
                  <MiniStatBox
                    label="教材讲义"
                    value={vaultStats.subjectBreakdown.politics?.notes ?? 0}
                    tone="emerald"
                  />
                </div>
              </div>

              <div className="rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-panel)] p-4 shadow-2xs">
                <div className="flex items-center justify-between">
                  <span className="text-sm font-extrabold">💻 复试项目与综合文档</span>
                  <button
                    type="button"
                    onClick={() => onSwitchSubjectAndMode('vault', 'notes')}
                    className="text-xs font-bold text-indigo-600 hover:underline dark:text-indigo-300"
                  >
                    打开全库树 →
                  </button>
                </div>
                <div className="mt-2 grid grid-cols-3 gap-2 text-center text-xs">
                  <MiniStatBox label="综合/复试文档" value={vaultStats.subjectBreakdown.other.notes} />
                  <MiniStatBox label="Anki 待导" value={englishStats.unexportedAnki} tone="amber" />
                  <MiniStatBox label="全库笔迹" value={englishStats.inkStrokesCount} />
                </div>
              </div>
            </div>

            <VaultStatsDetailSection
              subject="vault"
              stats={vaultStats}
              onSwitchMode={(m, filter) => onSwitchSubjectAndMode('vault', m, filter)}
              onOpenNoteLink={(link) => onOpenNoteLink('vault', link)}
              hideTopKpis
            />
          </>
        )}
      </div>
    </main>
  );
};

const MiniStatBox: React.FC<{ label: string; value: number | string; tone?: 'amber' | 'emerald' }> = ({
  label,
  value,
  tone,
}) => (
  <div className="rounded-xl bg-[var(--bg-card)]/75 px-2 py-2">
    <div
      className={`text-base font-extrabold ${
        tone === 'amber'
          ? 'text-amber-600 dark:text-amber-400'
          : tone === 'emerald'
          ? 'text-emerald-600 dark:text-emerald-400'
          : ''
      }`}
    >
      {value}
    </div>
    <div className="text-[10px] text-[var(--text-secondary)]">{label}</div>
  </div>
);

const MiniBarChart: React.FC<{
  items: Array<{ date: string; label: string; count: number }>;
  barClass: string;
  emptyLabel: string;
}> = ({ items, barClass, emptyLabel }) => {
  const maxVal = Math.max(1, ...items.map((x) => x.count));
  const totalSum = items.reduce((acc, x) => acc + x.count, 0);
  if (totalSum === 0) {
    return <p className="py-5 text-center text-xs text-[var(--text-secondary)]">{emptyLabel}</p>;
  }
  return (
    <div className="flex h-36 items-end gap-1.5 pt-4">
      {items.map((it) => {
        const pct = it.count > 0 ? Math.max(8, Math.round((it.count / maxVal) * 100)) : 3;
        return (
          <div key={it.date} className="flex flex-1 flex-col items-center gap-1" title={`${it.date}: ${it.count} 题`}>
            <span className="font-mono text-[10px] font-bold text-[var(--text-secondary)]">
              {it.count > 0 ? it.count : ''}
            </span>
            <div className="flex h-20 w-full items-end">
              <div
                className={`w-full rounded-t-md transition-all ${it.count > 0 ? barClass : 'bg-[var(--bg-card)]'}`}
                style={{ height: `${pct}%` }}
              />
            </div>
            <span className="truncate text-[10px] text-[var(--text-secondary)]">{it.label}</span>
          </div>
        );
      })}
    </div>
  );
};

const VaultStatsDetailSection: React.FC<{
  subject: 'math' | 'control' | 'vault';
  stats: VaultSubjectStatsResponse;
  onSwitchMode: (mode: 'notes' | 'practice' | 'review', filter?: StatsFilterTarget) => void;
  onOpenNoteLink: (link: string) => void;
  hideTopKpis?: boolean;
}> = ({ subject, stats, onSwitchMode, onOpenNoteLink, hideTopKpis = false }) => {
  const { summary } = stats;
  const timingSummary = useMemo(
    () =>
      computeTimingAnalytics(
        Object.values(loadQuestionTimings()),
        subject === 'math' || subject === 'control' ? subject : 'all'
      ),
    [subject, stats.scannedAt]
  );
  const startedPct =
    summary.totalQuestions > 0 ? Math.round((summary.started / summary.totalQuestions) * 100) : 0;
  const aiPct =
    summary.totalQuestions > 0 ? Math.round((summary.aiExplained / summary.totalQuestions) * 100) : 0;

  return (
    <>
      {!hideTopKpis && (
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-6">
          <button
            type="button"
            onClick={() => onSwitchMode('practice', { status: 'done' })}
            className="rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-panel)] p-3.5 text-left shadow-2xs transition-colors hover:border-blue-500"
          >
            <div className="text-[11px] font-bold text-[var(--text-secondary)]">已开刷进度</div>
            <div className="mt-1.5 text-2xl font-extrabold">
              {summary.started}
              <span className="ml-1 text-xs font-semibold text-[var(--text-secondary)]">
                /{summary.totalQuestions}
              </span>
            </div>
            <div className="mt-1 h-1.5 w-full overflow-hidden rounded-full bg-[var(--bg-card)]">
              <div className="h-full rounded-full bg-blue-500" style={{ width: `${startedPct}%` }} />
            </div>
            <div className="mt-1 text-[11px] text-[var(--text-secondary)]">覆盖 {startedPct}% · 共 {summary.totalReviews} 轮次</div>
          </button>

          <button
            type="button"
            onClick={() => onSwitchMode('review', { status: 'due' })}
            className="rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-panel)] p-3.5 text-left shadow-2xs transition-colors hover:border-amber-500"
          >
            <div className="text-[11px] font-bold text-[var(--text-secondary)]">今日到期复习</div>
            <div className="mt-1.5 text-2xl font-extrabold text-amber-600 dark:text-amber-400">
              {summary.dueToday}
            </div>
            <div className="mt-0.5 text-[11px] text-[var(--text-secondary)]">
              含历史逾期 {summary.overdue} 题 →
            </div>
          </button>

          <button
            type="button"
            onClick={() => onSwitchMode('practice', { status: 'wrong' })}
            className="rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-panel)] p-3.5 text-left shadow-2xs transition-colors hover:border-rose-500"
          >
            <div className="text-[11px] font-bold text-[var(--text-secondary)]">高频错题 / 忘了</div>
            <div className="mt-1.5 text-2xl font-extrabold text-rose-600 dark:text-rose-400">
              {summary.wrong}
            </div>
            <div className="mt-0.5 text-[11px] text-[var(--text-secondary)]">点击直达错题专项刷 →</div>
          </button>

          <div className="rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-panel)] p-3.5 shadow-2xs">
            <div className="text-[11px] font-bold text-[var(--text-secondary)]">平均熟练度 / 毕业</div>
            <div className="mt-1.5 text-2xl font-extrabold text-emerald-600 dark:text-emerald-400">
              {summary.avgProficiency}%
            </div>
            <div className="mt-0.5 text-[11px] text-[var(--text-secondary)]">已毕业彻底掌握 {summary.mastered} 题</div>
          </div>

          <button
            type="button"
            onClick={() => onSwitchMode('practice', { status: 'ai' })}
            className="rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-panel)] p-3.5 text-left shadow-2xs transition-colors hover:border-indigo-500"
          >
            <div className="text-[11px] font-bold text-[var(--text-secondary)]">AI 深挖讲解沉淀</div>
            <div className="mt-1.5 text-2xl font-extrabold text-indigo-600 dark:text-indigo-300">
              {summary.aiExplained}
            </div>
            <div className="mt-0.5 text-[11px] text-[var(--text-secondary)]">覆盖 {aiPct}% · 点击浏览 →</div>
          </button>

          <button
            type="button"
            onClick={() => onSwitchMode('review', { reviewTarget: 'concepts' })}
            className="rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-panel)] p-3.5 text-left shadow-2xs transition-colors hover:border-emerald-500"
          >
            <div className="text-[11px] font-bold text-[var(--text-secondary)]">配套考点 FSRS 复习</div>
            <div className="mt-1.5 text-2xl font-extrabold">
              {stats.conceptSummary ? stats.conceptSummary.dueToday : summary.notesCount}
            </div>
            <div className="mt-0.5 text-[11px] text-[var(--text-secondary)]">
              {stats.conceptSummary
                ? `已学 ${stats.conceptSummary.started}/${stats.conceptSummary.total} 篇 · 点此复习 →`
                : '共 ' + summary.notesCount + ' 篇 · 点此复习 →'}
            </div>
          </button>
        </div>
      )}

      {/* Rating Distribution + Upcoming 7-Day Load + 14-Day History */}
      <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
        <div className="rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-panel)] p-4 shadow-2xs">
          <h3 className="mb-3 text-sm font-extrabold">🧠 FSRS-5 记忆等级分布</h3>
          <div className="space-y-2">
            {stats.ratingDistribution.map((r) => {
              const pct =
                summary.totalQuestions > 0 ? Math.round((r.count / summary.totalQuestions) * 100) : 0;
              return (
                <div key={r.rating} className="flex items-center gap-2 text-xs">
                  <span className="w-16 shrink-0 font-bold">{r.rating}</span>
                  <div className="h-2.5 flex-1 overflow-hidden rounded-full bg-[var(--bg-card)]">
                    <div
                      className={`h-full rounded-full ${RATING_BAR_COLOR[r.rating] || 'bg-indigo-500'}`}
                      style={{ width: `${Math.max(r.count > 0 ? 2 : 0, pct)}%` }}
                    />
                  </div>
                  <span className="w-20 shrink-0 text-right font-mono text-[11px] text-[var(--text-secondary)]">
                    {r.count} ({pct}%)
                  </span>
                </div>
              );
            })}
          </div>
        </div>

        <div className="space-y-4 rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-panel)] p-4 shadow-2xs">
          <div>
            <h3 className="mb-1 text-sm font-extrabold">📆 未来 7 天到期复习负荷预测</h3>
            <MiniBarChart items={stats.upcomingDue7Days} barClass="bg-amber-500" emptyLabel="未来 7 天暂无计划到期题" />
          </div>
          <div className="border-t border-[var(--border-subtle)] pt-3">
            <h3 className="mb-1 text-sm font-extrabold">🔥 近 14 天实际复习节奏</h3>
            <MiniBarChart items={stats.recentActivity14Days} barClass="bg-indigo-500" emptyLabel="近 14 天暂无 YAML 复习打卡记录" />
          </div>
        </div>
      </div>

      {/* By Book Cards */}
      {stats.byBook.length > 0 && (
        <div className="rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-panel)] p-4 shadow-2xs">
          <h3 className="mb-3 text-sm font-extrabold">📘 分书目刷题与 AI 覆盖进度（点击进入该书）</h3>
          <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2 lg:grid-cols-3">
            {stats.byBook.map((b) => {
              const pct = b.total > 0 ? Math.round((b.started / b.total) * 100) : 0;
              return (
                <button
                  key={b.book}
                  type="button"
                  onClick={() => onSwitchMode('practice', { book: b.book, status: 'all' })}
                  className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-card)]/65 p-3 text-left transition-colors hover:border-indigo-500"
                >
                  <div className="flex items-center justify-between gap-2 text-xs font-extrabold">
                    <span className="truncate">{b.book}</span>
                    <span className="font-mono text-[11px] text-indigo-600 dark:text-indigo-300">
                      {b.started}/{b.total} 题
                    </span>
                  </div>
                  <div className="mt-2 h-1.5 w-full overflow-hidden rounded-full bg-[var(--bg-panel)]">
                    <div className="h-full rounded-full bg-indigo-500" style={{ width: `${pct}%` }} />
                  </div>
                  <div className="mt-2 flex flex-wrap gap-2 text-[10px] text-[var(--text-secondary)]">
                    <span>熟练度 {b.avgProficiency}%</span>
                    <span>· 到期 {b.due}</span>
                    <span>· 错题 {b.wrong}</span>
                    <span>· AI {b.ai}</span>
                  </div>
                </button>
              );
            })}
          </div>
        </div>
      )}

      {/* By Chapter Table + Weak Concepts + QType */}
      <div className="grid grid-cols-1 gap-4 lg:grid-cols-3">
        <div className="rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-panel)] p-4 shadow-2xs lg:col-span-2">
          <h3 className="mb-3 text-sm font-extrabold">🗂️ 分章节掌握进度（点击直达本章刷题）</h3>
          <div className="max-h-96 space-y-2 overflow-y-auto pr-1">
            {stats.byChapter.map((ch) => {
              const startPct = ch.total > 0 ? Math.round((ch.started / ch.total) * 100) : 0;
              return (
                <button
                  key={ch.chapter}
                  type="button"
                  onClick={() => onSwitchMode('practice', { chapter: ch.chapter, status: 'all' })}
                  className="block w-full rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-card)]/55 px-3 py-2 text-left text-xs transition-colors hover:border-indigo-500"
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="truncate font-bold">{ch.chapter}</span>
                    <span className="shrink-0 font-mono text-[11px] text-[var(--text-secondary)]">
                      开刷 {ch.started}/{ch.total} · 错 {ch.wrong} · 熟练 {ch.avgProficiency}%
                    </span>
                  </div>
                  <div className="mt-1.5 h-1.5 w-full overflow-hidden rounded-full bg-[var(--bg-panel)]">
                    <div className="h-full rounded-full bg-emerald-500" style={{ width: `${startPct}%` }} />
                  </div>
                </button>
              );
            })}
          </div>
        </div>

        <div className="space-y-4">
          <div className="rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-panel)] p-4 shadow-2xs">
            <h3 className="mb-2.5 text-sm font-extrabold">🧩 题型分布</h3>
            <div className="space-y-1.5 text-xs">
              {stats.byQtype.map((qt) => (
                <div
                  key={qt.qtype}
                  className="flex items-center justify-between rounded-lg bg-[var(--bg-card)]/65 px-2.5 py-1.5"
                >
                  <span className="font-bold">{qt.qtype}</span>
                  <span className="font-mono text-[11px] text-[var(--text-secondary)]">
                    {qt.total} 题 · 已刷 {qt.started} · 错 {qt.wrong}
                  </span>
                </div>
              ))}
            </div>
          </div>

          <div className="rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-panel)] p-4 shadow-2xs">
            <h3 className="mb-2.5 text-sm font-extrabold">⚠️ 错因标签归因（YAML 实时汇总）</h3>
            {(!stats.errorTagCounts || stats.errorTagCounts.length === 0) ? (
              <p className="text-xs text-[var(--text-secondary)]">
                做题评分时勾选「计算粗心 / 公式记混 / 边界漏判」等标签后会在这里自动归因。
              </p>
            ) : (
              <div className="flex flex-wrap gap-1.5 text-xs">
                {stats.errorTagCounts.map((et) => (
                  <span
                    key={et.tag}
                    className="rounded-xl border border-rose-500/30 bg-rose-500/10 px-2.5 py-1 font-bold text-rose-700 dark:text-rose-300"
                  >
                    {et.tag} × {et.count}
                  </span>
                ))}
              </div>
            )}
          </div>

          <div className="rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-panel)] p-4 shadow-2xs">
            <h3 className="mb-2.5 text-sm font-extrabold">⏱ 单题耗时与考场节奏诊断</h3>
            {timingSummary.trackedCount === 0 ? (
              <p className="text-xs text-[var(--text-secondary)]">
                做题时会自动统计每道题耗时；积累记录后会在这里自动标出你的「耗时黑洞章节/题型」与超时题目。
              </p>
            ) : (
              <div className="space-y-2 text-xs">
                <div className="grid grid-cols-3 gap-2 text-center">
                  <div className="rounded-xl bg-[var(--bg-card)]/70 p-2">
                    <div className="text-[10px] text-[var(--text-secondary)]">已计时题数</div>
                    <div className="font-mono text-sm font-extrabold">{timingSummary.trackedCount}</div>
                  </div>
                  <div className="rounded-xl bg-[var(--bg-card)]/70 p-2">
                    <div className="text-[10px] text-[var(--text-secondary)]">均题耗时</div>
                    <div className="font-mono text-sm font-extrabold">
                      {formatDurationBrief(timingSummary.avgSec)}
                    </div>
                  </div>
                  <div className="rounded-xl bg-rose-500/10 p-2 text-rose-700 dark:text-rose-300">
                    <div className="text-[10px]">超时警报</div>
                    <div className="font-mono text-sm font-extrabold">{timingSummary.overBudgetCount} 题</div>
                  </div>
                </div>
                {timingSummary.slowestChapters.length > 0 && (
                  <div className="flex flex-wrap gap-1.5 pt-1">
                    {timingSummary.slowestChapters.slice(0, 4).map((c) => (
                      <span
                        key={c.chapter}
                        className="rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-card)] px-2 py-0.5 text-[11px]"
                      >
                        {c.chapter}: 均 {formatDurationBrief(c.avgSec)}
                      </span>
                    ))}
                  </div>
                )}
              </div>
            )}
          </div>

          <div className="rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-panel)] p-4 shadow-2xs">
            <h3 className="mb-2.5 text-sm font-extrabold">🎯 高频关联 / 薄弱考点（点击看笔记）</h3>
            <div className="max-h-64 space-y-1.5 overflow-y-auto pr-1 text-xs">
              {stats.weakConcepts.map((wc) => (
                <button
                  key={wc.concept}
                  type="button"
                  onClick={() => onOpenNoteLink(wc.conceptPath || wc.concept)}
                  className="flex w-full items-center justify-between gap-2 rounded-lg bg-[var(--bg-card)]/65 px-2.5 py-1.5 text-left hover:bg-indigo-500/15"
                >
                  <span className="truncate font-semibold">{wc.concept.replace(/^考点-/, '')}</span>
                  <span className="shrink-0 font-mono text-[10px] text-[var(--text-secondary)]">
                    {wc.wrong > 0 ? `错${wc.wrong} · ` : ''}{wc.total}题
                  </span>
                </button>
              ))}
            </div>
          </div>
        </div>
      </div>
    </>
  );
};
