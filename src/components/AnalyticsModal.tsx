import React, { useMemo, useState } from 'react';
import { useLiveQuery } from 'dexie-react-hooks';
import { X, BarChart3, Clock, Target, AlertCircle, Layers, Sparkles, Printer } from 'lucide-react';
import { db } from '@/db/database';
import type { ExamPaper, ErrorReasonTag } from '@/types/exam';
import { generateWeeklyWeaknessReport } from '@/services/deepseekService';
import { shareOrDownloadFile } from '@/services/fileShare';

interface AnalyticsModalProps {
  papers: ExamPaper[];
  onClose: () => void;
  onJumpToAttempt: (paperId: string, sectionId?: string, attemptId?: string) => void;
}

export const AnalyticsModal: React.FC<AnalyticsModalProps> = ({
  papers,
  onClose,
  onJumpToAttempt,
}) => {
  const attempts = useLiveQuery(() => db.attempts.toArray(), [], []);
  const ankiItems = useLiveQuery(() => db.ankiQueue.toArray(), [], []);
  const strokesCount = useLiveQuery(() => db.inkStrokes.count(), [], 0);
  const [aiReport, setAiReport] = useState<string | null>(null);
  const [aiReportLoading, setAiReportLoading] = useState(false);
  const [aiReportError, setAiReportError] = useState<string | null>(null);

  // #100 90-day study activity heatmap counts
  const heatmapDays = useMemo(() => {
    const dayCounts: Record<string, number> = {};
    for (const att of attempts || []) {
      const ts = att.submittedAt || att.startedAt;
      if (!ts) continue;
      const key = new Date(ts).toISOString().slice(0, 10);
      dayCounts[key] = (dayCounts[key] || 0) + 1;
    }
    const list: Array<{ date: string; count: number }> = [];
    const today = new Date();
    for (let i = 89; i >= 0; i--) {
      const d = new Date(today.getTime() - i * 86400 * 1000);
      const key = d.toISOString().slice(0, 10);
      list.push({ date: key, count: dayCounts[key] || 0 });
    }
    return list;
  }, [attempts]);

  // #97 Printable A4 Wrong-Question Workbook HTML export
  const handleExportA4WrongWorkbook = async () => {
    const cardsHtml = stats.wrongRecords
      .map(
        (w, i) => `
      <div style="border:1px solid #d6d3d1;border-radius:10px;padding:12px 14px;margin-bottom:12px;break-inside:avoid;">
        <div style="display:flex;justify-content:space-between;font-size:12px;color:#57534e;margin-bottom:4px;">
          <b>${i + 1}. ${w.paperTitle} · #${w.qNumber}</b>
          <span>误选 <b style="color:#dc2626">${w.userAns}</b> / 正解 <b style="color:#059669">${w.rightAns}</b> ${w.tags.map((t) => `#${t}`).join(' ')}</span>
        </div>
        <div style="font-size:13px;line-height:1.6;">${w.stem}</div>
      </div>`
      )
      .join('');
    const html = `<!doctype html><html lang="zh-CN"><head><meta charset="utf-8"/><title>研六精读 Pro · A4 错题复盘本</title><style>@page{size:A4;margin:16mm;}body{font-family:-apple-system,BlinkMacSystemFont,'PingFang SC',sans-serif;color:#1c1917;}</style></head><body><h1 style="font-size:18px;margin-bottom:4px;">研六精读 Pro · 个人 A4 错题本 (${new Date().toISOString().slice(0, 10)})</h1><p style="font-size:12px;color:#57534e;margin-bottom:16px;">客观正确率 ${stats.accuracy}% · 错题 ${stats.wrongRecords.length} 道</p>${cardsHtml || '<p>暂无已交卷错题记录。</p>'}<script>window.onload=()=>setTimeout(()=>window.print(),300);</script></body></html>`;
    await shareOrDownloadFile(
      new Blob([html], { type: 'text/html;charset=utf-8' }),
      `EngPrep_WrongBook_A4_${new Date().toISOString().slice(0, 10)}.html`,
      'text/html'
    );
  };

  const stats = useMemo(() => {
    const submitted = (attempts || []).filter((a) => a.status === 'submitted');
    let totalSeconds = 0;
    let objTotal = 0;
    let objCorrect = 0;
    const tagCounter: Record<string, number> = {};
    const paperMap = new Map(papers.map((p) => [p.id, p]));

    const wrongRecords: {
      paperTitle: string;
      paperId: string;
      sectionId?: string;
      attemptId: string;
      qNumber: number;
      stem: string;
      userAns: string;
      rightAns: string;
      tags: ErrorReasonTag[];
    }[] = [];

    for (const att of submitted) {
      totalSeconds += att.elapsedSeconds || 0;
      const paper = paperMap.get(att.paperId);
      if (!paper) continue;

      const secs = att.sectionId
        ? paper.sections.filter((s) => s.id === att.sectionId)
        : paper.sections;

      for (const sec of secs) {
        for (const q of sec.questions) {
          const tags = att.errorTags?.[q.id] || [];
          for (const t of tags) {
            tagCounter[t] = (tagCounter[t] || 0) + 1;
          }

          if (q.options?.length || sec.wordBank?.length) {
            objTotal++;
            const u = (att.userAnswers[q.id] || '').trim().toUpperCase();
            if (u === q.answer.trim().toUpperCase()) {
              objCorrect++;
            } else {
              wrongRecords.push({
                paperTitle: `${paper.year} ${paper.category === 'kaoyan1' ? '考研英一' : '六级'} · ${sec.title}`,
                paperId: paper.id,
                sectionId: att.sectionId,
                attemptId: att.id,
                qNumber: q.number,
                stem: q.stem,
                userAns: u || '未答',
                rightAns: q.answer,
                tags,
              });
            }
          }
        }
      }
    }

    const sortedTags = Object.entries(tagCounter).sort((a, b) => b[1] - a[1]);

    return {
      submittedCount: submitted.length,
      totalHours: (totalSeconds / 3600).toFixed(1),
      accuracy: objTotal > 0 ? Math.round((objCorrect / objTotal) * 100) : 0,
      objTotal,
      objCorrect,
      sortedTags,
      wrongRecords: wrongRecords.slice(0, 25),
    };
  }, [attempts, papers]);

  return (
    <div
      onClick={onClose}
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4 backdrop-blur-[2px]"
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="flex max-h-[88vh] w-full max-w-4xl flex-col overflow-hidden rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-panel)] text-[var(--text-primary)] shadow-2xl"
      >
        <div className="flex items-center justify-between border-b border-[var(--border-subtle)] bg-[var(--bg-card)] px-6 py-4">
          <div className="flex items-center gap-2">
            <BarChart3 className="h-5 w-5 text-blue-600" />
            <h3 className="text-lg font-extrabold">学情薄弱点诊断与错题复盘本</h3>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="rounded-xl p-1.5 text-[var(--text-secondary)] hover:bg-stone-500/15"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <div className="ipad-scroll flex-1 space-y-6 p-6">
          {/* Metric Cards */}
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
            <div className="rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-card)] p-4">
              <div className="flex items-center gap-1.5 text-xs text-[var(--text-secondary)]">
                <Target className="h-4 w-4 text-emerald-600" /> 客观题总正确率
              </div>
              <div className="mt-1.5 text-2xl font-extrabold text-emerald-600">
                {stats.accuracy}%
              </div>
              <div className="text-[11px] text-[var(--text-secondary)]">
                {stats.objCorrect} / {stats.objTotal} 题已交卷
              </div>
            </div>

            <div className="rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-card)] p-4">
              <div className="flex items-center gap-1.5 text-xs text-[var(--text-secondary)]">
                <Clock className="h-4 w-4 text-blue-600" /> 累计沉浸精读时长
              </div>
              <div className="mt-1.5 text-2xl font-extrabold">{stats.totalHours} h</div>
              <div className="text-[11px] text-[var(--text-secondary)]">
                已完成 {stats.submittedCount} 篇/套练习
              </div>
            </div>

            <div className="rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-card)] p-4">
              <div className="flex items-center gap-1.5 text-xs text-[var(--text-secondary)]">
                <Layers className="h-4 w-4 text-indigo-600" /> 已沉淀 Anki 卡片
              </div>
              <div className="mt-1.5 text-2xl font-extrabold text-indigo-600">
                {ankiItems?.length || 0}
              </div>
              <div className="text-[11px] text-[var(--text-secondary)]">
                语境熟词僻义 + 长难句卡
              </div>
            </div>

            <div className="rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-card)] p-4">
              <div className="flex items-center gap-1.5 text-xs text-[var(--text-secondary)]">
                <AlertCircle className="h-4 w-4 text-amber-600" /> Apple Pencil 笔迹
              </div>
              <div className="mt-1.5 text-2xl font-extrabold">{strokesCount}</div>
              <div className="text-[11px] text-[var(--text-secondary)]">
                本地矢量防丢存储笔画
              </div>
            </div>
          </div>

          {/* #100 90-Day Study Activity Heatmap & #97 A4 Wrongbook Export */}
          <div className="rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-card)] p-4 space-y-2.5">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h4 className="text-sm font-bold">📅 近 90 天刷题精读热力图</h4>
              <button
                type="button"
                onClick={() => void handleExportA4WrongWorkbook()}
                className="inline-flex items-center gap-1 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-panel)] px-2.5 py-1 text-xs font-semibold hover:border-blue-500"
              >
                <Printer className="h-3.5 w-3.5 text-blue-600" /> 导出 A4 打印错题本
              </button>
            </div>
            <div className="grid grid-cols-15 sm:grid-cols-30 gap-1">
              {heatmapDays.map((d) => (
                <div
                  key={d.date}
                  title={`${d.date}: ${d.count} 次练习`}
                  className={`h-3 w-full rounded-[3px] ${
                    d.count === 0
                      ? 'bg-stone-500/15'
                      : d.count === 1
                      ? 'bg-emerald-500/40'
                      : d.count === 2
                      ? 'bg-emerald-500/70'
                      : 'bg-emerald-600'
                  }`}
                />
              ))}
            </div>
          </div>

          {/* Error Reason Distribution */}
          <div className="rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-card)] p-4 space-y-3">
            <h4 className="text-sm font-bold">🎯 高频失分错因分布（针对性攻克薄弱项）</h4>
            {stats.sortedTags.length === 0 ? (
              <p className="text-xs text-[var(--text-secondary)]">
                批改错题时点击 `#熟词僻义`、`#过度推理`、`#定位偏差` 等标签即可自动生成个人失分排行。
              </p>
            ) : (
              <div className="space-y-2">
                {stats.sortedTags.map(([tag, count]) => {
                  const max = stats.sortedTags[0][1] || 1;
                  const pct = Math.round((count / max) * 100);
                  return (
                    <div key={tag} className="space-y-1 text-xs">
                      <div className="flex justify-between font-semibold">
                        <span>#{tag}</span>
                        <span>{count} 题</span>
                      </div>
                      <div className="h-2 w-full overflow-hidden rounded-full bg-stone-500/15">
                        <div
                          style={{ width: `${pct}%` }}
                          className="h-full rounded-full bg-rose-500"
                        />
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>

          {/* #58 AI Weekly Weakness Diagnostic Report */}
          <div className="rounded-2xl border border-indigo-500/30 bg-indigo-500/[0.06] p-4 space-y-2.5">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h4 className="flex items-center gap-1.5 text-sm font-bold text-indigo-700 dark:text-indigo-300">
                <Sparkles className="h-4 w-4" /> AI 个人周报与弱项纠偏方案
              </h4>
              <button
                type="button"
                disabled={aiReportLoading}
                onClick={async () => {
                  setAiReportLoading(true);
                  setAiReportError(null);
                  try {
                    const md = await generateWeeklyWeaknessReport({
                      totalAttempts: stats.submittedCount,
                      accuracy: stats.accuracy,
                      tagStats: stats.sortedTags,
                      wrongSamples: stats.wrongRecords.map((w) => ({
                        paperTitle: w.paperTitle,
                        sectionTitle: w.attemptId,
                        number: w.qNumber,
                        stem: w.stem,
                        userAnswer: w.userAns,
                        answer: w.rightAns,
                        tags: w.tags,
                      })),
                    });
                    setAiReport(md);
                  } catch (err) {
                    setAiReportError(err instanceof Error ? err.message : '生成诊断失败');
                  } finally {
                    setAiReportLoading(false);
                  }
                }}
                className="rounded-xl bg-indigo-600 px-3 py-1.5 text-xs font-bold text-white shadow-xs active:scale-95 disabled:opacity-60"
              >
                {aiReportLoading ? 'DeepSeek 分析中…' : aiReport ? '🔄 重新生成周报' : '✨ 生成本周学情诊断'}
              </button>
            </div>
            {aiReportError && <p className="text-xs text-rose-600">{aiReportError}</p>}
            {aiReport && (
              <div className="whitespace-pre-wrap rounded-xl bg-[var(--bg-panel)] p-3 text-xs leading-relaxed">
                {aiReport}
              </div>
            )}
          </div>

          {/* Wrong Questions Quick Review List */}
          <div className="space-y-2.5">
            <h4 className="text-sm font-bold">📕 最近错题速览（点击直接回到原卷复盘或开启二刷）</h4>
            {stats.wrongRecords.length === 0 ? (
              <p className="text-xs text-[var(--text-secondary)]">暂无已交卷错题记录。</p>
            ) : (
              <div className="space-y-2">
                {stats.wrongRecords.map((wr, idx) => (
                  <div
                    key={idx}
                    onClick={() => {
                      onClose();
                      onJumpToAttempt(wr.paperId, wr.sectionId, wr.attemptId);
                    }}
                    className="flex items-center justify-between gap-3 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-card)] p-3 text-xs cursor-pointer hover:border-blue-500"
                  >
                    <div className="space-y-1">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="rounded bg-blue-500/15 px-2 py-0.5 font-bold text-blue-700 dark:text-blue-300">
                          {wr.paperTitle} · #{wr.qNumber}
                        </span>
                        {wr.tags.map((t) => (
                          <span
                            key={t}
                            className="rounded-full bg-rose-500/15 px-2 py-0.5 text-[11px] font-semibold text-rose-600"
                          >
                            #{t}
                          </span>
                        ))}
                      </div>
                      <div className="line-clamp-1 font-medium">{wr.stem}</div>
                    </div>
                    <div className="shrink-0 text-right font-mono">
                      <div className="text-red-500">误选 {wr.userAns}</div>
                      <div className="font-bold text-emerald-600">正解 {wr.rightAns}</div>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};
