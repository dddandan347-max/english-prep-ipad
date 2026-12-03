import React, { useMemo, useState } from 'react';
import getStroke from 'perfect-freehand';
import {
  BookOpen,
  CheckCircle2,
  XCircle,
  PenTool,
  Tag,
  Sparkles,
  FileText,
  Microscope,
  ArrowRightLeft,
} from 'lucide-react';
import { lookupLocalVocab } from '@/services/vocabIndexService';
import type { ExamAttempt, ExamPaper, ExamSection } from '@/types/exam';
import type { InkStroke } from '@/types/ink';
import type { SynonymPairExtraction } from '@/types/vocab';

interface ReviewNotesPaneProps {
  paper: ExamPaper;
  section: ExamSection;
  attempt: ExamAttempt;
  strokes: InkStroke[];
  synonymRecords: SynonymPairExtraction[];
  objectiveStats: {
    totalObj: number;
    correctObj: number;
    earnedScore: number;
    maxObjScore: number;
  };
  onSwitchLeftToPaperInk: () => void;
  onSwitchLeftToIntensive: () => void;
  onInspectWord: (word: string, lemma: string, sentence: string) => void;
}

function toSvgPath(stroke: InkStroke, width: number, height: number): string {
  const pts = stroke.points.map((p) => [p.x * width, p.y * height, p.pressure || 0.5]);
  const outline = getStroke(pts, {
    size: stroke.tool === 'highlighter' ? Math.max(8, stroke.size * 1.4) : Math.max(1.8, stroke.size * 0.75),
    thinning: stroke.tool === 'highlighter' ? 0 : 0.45,
    smoothing: 0.5,
    streamline: 0.45,
    simulatePressure: false,
  });
  if (!outline.length) return '';
  const d: string[] = [];
  for (let i = 0; i < outline.length; i++) {
    const [x0, y0] = outline[i];
    if (i === 0) {
      d.push(`M ${x0.toFixed(1)} ${y0.toFixed(1)}`);
    } else {
      const [px, py] = outline[i - 1];
      const mx = ((px + x0) / 2).toFixed(1);
      const my = ((py + y0) / 2).toFixed(1);
      d.push(`Q ${px.toFixed(1)} ${py.toFixed(1)} ${mx} ${my}`);
    }
  }
  d.push('Z');
  return d.join(' ');
}

export const ReviewNotesPane: React.FC<ReviewNotesPaneProps> = ({
  section,
  attempt,
  strokes,
  synonymRecords,
  objectiveStats,
  onSwitchLeftToPaperInk,
  onSwitchLeftToIntensive,
  onInspectWord,
}) => {
  const [inkFilter, setInkFilter] = useState<'all' | 'margin' | 'review'>('all');

  const passageStrokes = useMemo(
    () => strokes.filter((s) => s.anchorId === 'passage-sheet' || s.anchorId.startsWith('margin-')),
    [strokes]
  );

  const filteredPreviewStrokes = useMemo(() => {
    if (inkFilter === 'review') {
      return passageStrokes.filter((s) => s.layer === 'review');
    }
    if (inkFilter === 'margin') {
      // Right margin area occupies roughly x >= 0.68 on passage-sheet
      return passageStrokes.filter(
        (s) => s.anchorId.startsWith('margin-') || s.points.some((p) => p.x >= 0.66)
      );
    }
    return passageStrokes;
  }, [passageStrokes, inkFilter]);

  const errorTagSummary = useMemo(() => {
    const counts = new Map<string, number>();
    Object.values(attempt.errorTags || {}).forEach((tags) => {
      tags.forEach((t) => counts.set(t, (counts.get(t) || 0) + 1));
    });
    return Array.from(counts.entries());
  }, [attempt.errorTags]);

  const textMarginNotes = useMemo(
    () =>
      Object.entries(attempt.marginNotes || {})
        .filter(([, val]) => Boolean(val?.trim()))
        .sort(([a], [b]) => Number(a) - Number(b)),
    [attempt.marginNotes]
  );

  const submittedTimeLabel = attempt.submittedAt
    ? new Date(attempt.submittedAt).toLocaleString('zh-CN', {
        month: '2-digit',
        day: '2-digit',
        hour: '2-digit',
        minute: '2-digit',
      })
    : '已提交';

  const accuracyPct =
    objectiveStats.totalObj > 0
      ? Math.round((objectiveStats.correctObj / objectiveStats.totalObj) * 100)
      : null;

  return (
    <div className="mx-auto max-w-2xl space-y-5 pb-24">
      {/* Header Summary Card */}
      <section className="rounded-2xl border border-indigo-500/30 bg-indigo-500/[0.06] p-4 space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h3 className="flex items-center gap-1.5 text-sm font-extrabold text-indigo-800 dark:text-indigo-200">
              <BookOpen className="h-4 w-4 text-indigo-600" />
              <span>复习版本 · 精读与个人笔记全览（第 {attempt.round} 刷）</span>
            </h3>
            <p className="mt-0.5 text-[11px] text-[var(--text-secondary)]">
              交卷时间：{submittedTimeLabel} · 耗时 {Math.floor((attempt.elapsedSeconds || 0) / 60)}m{' '}
              {(attempt.elapsedSeconds || 0) % 60}s
            </p>
          </div>

          <div className="flex items-center gap-1.5">
            <button
              type="button"
              onClick={onSwitchLeftToIntensive}
              className="inline-flex items-center gap-1 rounded-lg bg-indigo-600 px-2.5 py-1 text-[11px] font-bold text-white"
            >
              <Microscope className="h-3 w-3" /> 左侧看逐句精读
            </button>
            <button
              type="button"
              onClick={onSwitchLeftToPaperInk}
              className="inline-flex items-center gap-1 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-panel)] px-2.5 py-1 text-[11px] font-semibold"
            >
              <FileText className="h-3 w-3" /> 左侧看原卷笔迹
            </button>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2 text-xs">
          {accuracyPct !== null && (
            <span className="rounded-lg bg-emerald-500/15 px-2.5 py-1 font-bold text-emerald-700 dark:text-emerald-300">
              正确率 {accuracyPct}%（{objectiveStats.correctObj}/{objectiveStats.totalObj} ·{' '}
              {objectiveStats.earnedScore}/{objectiveStats.maxObjScore} 分）
            </span>
          )}
          <span className="rounded-lg bg-[var(--bg-panel)] px-2.5 py-1 font-medium">
            ✍️ 手写笔迹：{strokes.length} 笔
          </span>
          <span className="rounded-lg bg-[var(--bg-panel)] px-2.5 py-1 font-medium">
            ⭐ 生词标定：{attempt.blindMarkedWords?.length || 0} 个
          </span>
        </div>

        {errorTagSummary.length > 0 && (
          <div className="flex flex-wrap items-center gap-1.5 pt-1">
            <span className="inline-flex items-center gap-1 text-[11px] font-bold text-rose-700 dark:text-rose-300">
              <Tag className="h-3 w-3" /> 本篇错因分布：
            </span>
            {errorTagSummary.map(([tag, cnt]) => (
              <span
                key={tag}
                className="rounded-md bg-rose-500/15 px-2 py-0.5 text-[11px] font-semibold text-rose-700 dark:text-rose-300"
              >
                {tag} ×{cnt}
              </span>
            ))}
          </div>
        )}
      </section>

      {/* Handwritten Margin & Passage Notes Snapshot */}
      <section className="rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-panel)] p-4 space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h4 className="flex items-center gap-1.5 text-xs font-extrabold">
            <PenTool className="h-3.5 w-3.5 text-blue-600" />
            <span>✍️ 原卷手写批注 & 段落旁批还原</span>
          </h4>
          <div className="flex items-center gap-1">
            {[
              { k: 'all', label: `全部 (${passageStrokes.length})` },
              { k: 'margin', label: '旁批笔记区' },
              { k: 'review', label: '复盘红笔' },
            ].map((item) => (
              <button
                key={item.k}
                type="button"
                onClick={() => setInkFilter(item.k as 'all' | 'margin' | 'review')}
                className={`rounded-md px-2 py-0.5 text-[11px] font-semibold ${
                  inkFilter === item.k
                    ? 'bg-blue-600 text-white'
                    : 'bg-[var(--bg-card)] text-[var(--text-secondary)]'
                }`}
              >
                {item.label}
              </button>
            ))}
          </div>
        </div>

        {filteredPreviewStrokes.length > 0 ? (
          <div
            className="relative overflow-hidden rounded-xl border border-dashed border-[var(--border-subtle)] bg-[var(--bg-card)]"
            style={{
              backgroundImage:
                'repeating-linear-gradient(to bottom, transparent, transparent 21px, rgba(120,113,108,0.12) 22px)',
            }}
          >
            <svg
              viewBox="0 0 600 420"
              preserveAspectRatio="none"
              className="block h-56 w-full"
            >
              {/* Faint divider indicating passage vs margin note pad */}
              <line
                x1="410"
                y1="0"
                x2="410"
                y2="420"
                stroke="rgba(120,113,108,0.22)"
                strokeDasharray="4 4"
              />
              {filteredPreviewStrokes.map((s) => (
                <path
                  key={s.id}
                  d={toSvgPath(s, 600, 420)}
                  fill={s.color}
                  fillOpacity={s.tool === 'highlighter' ? 0.34 : 0.92}
                />
              ))}
            </svg>
            <div className="flex items-center justify-between border-t border-[var(--border-subtle)] bg-[var(--bg-panel)]/85 px-3 py-1.5 text-[11px] text-[var(--text-secondary)]">
              <span>左侧为文章画线位置 · 右侧虚线外为手写段意旁批区</span>
              <button
                type="button"
                onClick={onSwitchLeftToPaperInk}
                className="font-bold text-blue-600 hover:underline dark:text-blue-400"
              >
                切回原卷对照看 →
              </button>
            </div>
          </div>
        ) : (
          <div className="rounded-xl bg-[var(--bg-card)] px-3 py-3 text-xs text-[var(--text-secondary)]">
            {strokes.length === 0
              ? '本刷暂无手写批注（在原卷视图中用 Apple Pencil 画线或右侧旁批区书写后，会自动同步收录到这里）。'
              : '当前筛选下无笔迹，可切换「全部」查看或切回原卷对照。'}
          </div>
        )}

        {textMarginNotes.length > 0 && (
          <div className="space-y-1.5 pt-1">
            {textMarginNotes.map(([pIdx, note]) => (
              <div
                key={pIdx}
                className="rounded-lg bg-[var(--bg-card)] px-3 py-2 text-xs leading-relaxed"
              >
                <span className="mr-1.5 font-bold text-indigo-600">¶{Number(pIdx) + 1} 文本笔记：</span>
                <span>{note}</span>
              </div>
            ))}
          </div>
        )}
      </section>

      {/* Blind-Marked Vocabulary & Synonym Pairs */}
      {((attempt.blindMarkedWords?.length || 0) > 0 || synonymRecords.length > 0) && (
        <section className="rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-panel)] p-4 space-y-3">
          <h4 className="flex items-center gap-1.5 text-xs font-extrabold">
            <Sparkles className="h-3.5 w-3.5 text-amber-600" />
            <span>📌 标记生词 & 高频同义替换总结</span>
          </h4>

          {(attempt.blindMarkedWords?.length || 0) > 0 && (
            <div className="flex flex-wrap gap-2">
              {attempt.blindMarkedWords.map((m, idx) => {
                const entry = lookupLocalVocab(m.lemma).entry;
                const shortDef = entry?.meanings?.[0]
                  ? `${entry.meanings[0].pos} ${entry.meanings[0].def}`
                  : '点按查词卡';
                return (
                  <button
                    key={`${m.lemma}-${idx}`}
                    type="button"
                    onClick={() => onInspectWord(m.word, m.lemma, m.sentence)}
                    className="rounded-xl border border-amber-500/35 bg-amber-500/10 px-2.5 py-1.5 text-left text-xs hover:bg-amber-500/18"
                  >
                    <span className="font-bold text-amber-900 dark:text-amber-200">{m.lemma}</span>
                    <span className="ml-1.5 text-[11px] text-[var(--text-secondary)]">
                      {shortDef.slice(0, 26)}
                    </span>
                  </button>
                );
              })}
            </div>
          )}

          {synonymRecords.length > 0 && (
            <div className="space-y-1.5 border-t border-[var(--border-subtle)] pt-2">
              <div className="flex items-center gap-1 text-[11px] font-bold text-indigo-700 dark:text-indigo-300">
                <ArrowRightLeft className="h-3 w-3" /> 已提取同义替换（共 {synonymRecords.length} 题）
              </div>
              {synonymRecords.map((rec) =>
                rec.pairs.map((pair, pIdx) => (
                  <div
                    key={`${rec.questionId}-${pIdx}`}
                    className="rounded-lg bg-[var(--bg-card)] px-2.5 py-1.5 text-xs"
                  >
                    <span className="font-semibold text-blue-700 dark:text-blue-300">
                      {pair.passagePhrase}
                    </span>
                    <span className="mx-1.5 text-[var(--text-secondary)]">↔</span>
                    <span className="font-semibold text-emerald-700 dark:text-emerald-300">
                      {pair.optionPhrase}
                    </span>
                    {pair.note && (
                      <span className="ml-2 text-[11px] text-[var(--text-secondary)]">
                        （{pair.note}）
                      </span>
                    )}
                  </div>
                ))
              )}
            </div>
          )}
        </section>
      )}

      {/* Question-by-Question Review Digest */}
      <section className="space-y-3">
        <h4 className="px-1 text-xs font-extrabold text-[var(--text-secondary)]">
          📝 逐题错因与解析笔记速览（{section.questions.length} 题）
        </h4>
        {section.questions.map((q) => {
          const userAns = attempt.userAnswers[q.id] || '';
          const isObjective = Boolean(q.options?.length || section.wordBank?.length);
          const isCorrect =
            isObjective && userAns.trim().toUpperCase() === q.answer.trim().toUpperCase();
          const aiFb = attempt.aiFeedbacks?.[q.id];
          const tags = attempt.errorTags?.[q.id] || [];

          return (
            <div
              key={q.id}
              className="rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-panel)] p-3.5 text-xs space-y-2"
            >
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <span className="rounded-md bg-blue-600 px-2 py-0.5 font-mono font-bold text-white">
                    #{q.number}
                  </span>
                  {isObjective ? (
                    <span
                      className={`inline-flex items-center gap-1 font-bold ${
                        isCorrect ? 'text-emerald-600' : 'text-rose-600'
                      }`}
                    >
                      {isCorrect ? (
                        <CheckCircle2 className="h-3.5 w-3.5" />
                      ) : (
                        <XCircle className="h-3.5 w-3.5" />
                      )}
                      <span>
                        我的：{userAns || '未作答'} · 答案：{q.answer}
                      </span>
                    </span>
                  ) : aiFb ? (
                    <span className="font-bold text-purple-600">
                      AI 批改：{aiFb.scoreAwarded} / {aiFb.maxScore} 分
                    </span>
                  ) : (
                    <span className="text-[var(--text-secondary)]">主观题 · 已归档</span>
                  )}
                </div>

                {tags.length > 0 && (
                  <div className="flex flex-wrap gap-1">
                    {tags.map((t) => (
                      <span
                        key={t}
                        className="rounded bg-rose-500/15 px-1.5 py-0.5 text-[10px] font-bold text-rose-700 dark:text-rose-300"
                      >
                        {t}
                      </span>
                    ))}
                  </div>
                )}
              </div>

              <div className="font-medium leading-relaxed text-[var(--text-primary)]">{q.stem}</div>

              {!isObjective && userAns && (
                <div className="rounded-lg bg-[var(--bg-card)] p-2 leading-relaxed">
                  <span className="font-bold text-[var(--text-secondary)]">我的作答：</span>
                  {userAns}
                </div>
              )}

              {aiFb && (
                <div className="rounded-lg border border-purple-500/25 bg-purple-500/[0.06] p-2.5 leading-relaxed space-y-1">
                  <div className="font-bold text-purple-700 dark:text-purple-300">
                    AI 评语：{aiFb.summary}
                  </div>
                  <div className="text-[var(--text-secondary)]">参考范文：{aiFb.modelAnswer}</div>
                </div>
              )}

              <div className="whitespace-pre-wrap rounded-lg bg-[var(--bg-card)] p-2.5 leading-relaxed text-[var(--text-secondary)]">
                <b className="text-[var(--text-primary)]">💡 解析：</b>
                {q.analysis}
              </div>
            </div>
          );
        })}
      </section>
    </div>
  );
};
