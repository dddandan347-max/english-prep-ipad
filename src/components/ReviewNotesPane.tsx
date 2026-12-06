import React, { useEffect, useMemo, useState } from 'react';
import {
  BookOpen,
  CheckCircle2,
  Download,
  GitCompare,
  Highlighter,
  MapPin,
  MessageSquarePlus,
  PenTool,
  Sparkles,
  Tag,
  XCircle,
} from 'lucide-react';
import { useLiveQuery } from 'dexie-react-hooks';
import { db } from '@/db/database';
import type { ExamAttempt, ExamPaper, ExamSection } from '@/types/exam';
import type { InkStroke } from '@/types/ink';
import type { SynonymPairExtraction } from '@/types/vocab';
import { renderStrokePath } from './InkAnchorOverlay';
import { shareOrDownloadFile } from '@/services/fileShare';
import { sendToKbInbox } from '@/services/kbBridgeService';
import {
  loadPrebuiltSection,
  type PrebuiltSectionData,
} from '@/services/prebuiltIntensiveService';

const THUMB_W = 600;
const THUMB_H = 840;

const StrokePreviewList: React.FC<{ strokes: InkStroke[] }> = ({ strokes }) => (
  <>
    {strokes.map((s) => {
      const r = renderStrokePath(s.points, THUMB_W, THUMB_H, s.tool, s.size, s.isStraightLine);
      const opacity = s.tool === 'highlighter' ? 0.35 : 0.9;
      if (r.lineCoords) {
        return (
          <line
            key={s.id}
            x1={r.lineCoords.x1}
            y1={r.lineCoords.y1}
            x2={r.lineCoords.x2}
            y2={r.lineCoords.y2}
            stroke={s.color}
            strokeWidth={r.lineCoords.strokeWidth}
            strokeLinecap="round"
            opacity={opacity}
          />
        );
      }
      return r.pathD ? <path key={s.id} d={r.pathD} fill={s.color} fillOpacity={opacity} /> : null;
    })}
  </>
);

interface ReviewNotesPaneProps {
  paper: ExamPaper;
  section: ExamSection;
  attempt: ExamAttempt;
  allAttempts?: ExamAttempt[];
  strokes: InkStroke[];
  synonymRecords: SynonymPairExtraction[];
  objectiveStats: { totalObj: number; correctObj: number; earnedScore: number; maxObjScore: number };
  onSwitchLeftToPaperInk: () => void;
  onSwitchLeftToIntensive: () => void;
  onJumpToPara?: (paraIdx: number) => void;
  onUpdateQuestionNote?: (questionId: string, note: string) => void;
  onInspectWord: (word: string, lemma: string, sentence: string) => void;
}

export const ReviewNotesPane: React.FC<ReviewNotesPaneProps> = ({
  paper,
  section,
  attempt,
  allAttempts = [],
  strokes,
  synonymRecords,
  objectiveStats,
  onSwitchLeftToPaperInk,
  onSwitchLeftToIntensive,
  onJumpToPara,
  onUpdateQuestionNote,
  onInspectWord,
}) => {
  const [editingNoteQid, setEditingNoteQid] = useState<string | null>(null);
  const [draftNote, setDraftNote] = useState('');
  const [kbSentQids, setKbSentQids] = useState<Record<string, string>>({});

  const intensiveCache = useLiveQuery(
    () => db.intensiveCache.get(section.id),
    [section.id]
  );
  const [prebuiltSec, setPrebuiltSec] = useState<PrebuiltSectionData | null>(null);
  useEffect(() => {
    let alive = true;
    void loadPrebuiltSection(paper.category, section.id).then((sec) => {
      if (alive) setPrebuiltSec(sec);
    });
    return () => {
      alive = false;
    };
  }, [paper.category, section.id]);

  const passageStrokes = useMemo(
    () => strokes.filter((s) => s.anchorId === 'passage-sheet'),
    [strokes]
  );

  // Bounding viewBox covering the normalized [0..1] passage ink strokes scaled onto virtual THUMB_W x THUMB_H
  const strokeBounds = useMemo(() => {
    if (passageStrokes.length === 0) {
      return { minX: 0, minY: 0, width: THUMB_W, height: THUMB_H };
    }
    let minX = Infinity;
    let minY = Infinity;
    let maxX = -Infinity;
    let maxY = -Infinity;
    for (const s of passageStrokes) {
      for (const pt of s.points) {
        const px = pt.x * THUMB_W;
        const py = pt.y * THUMB_H;
        if (px < minX) minX = px;
        if (py < minY) minY = py;
        if (px > maxX) maxX = px;
        if (py > maxY) maxY = py;
      }
    }
    const pad = 20;
    const width = Math.max(240, maxX - minX + pad * 2);
    const height = Math.max(160, maxY - minY + pad * 2);
    return {
      minX: Math.max(0, minX - pad),
      minY: Math.max(0, minY - pad),
      width,
      height,
    };
  }, [passageStrokes]);

  // #42 Slice passage ink strokes into paragraph vertical bands
  const strokesByParaBand = useMemo(() => {
    const paraCount = Math.max(1, section.paragraphs.length);
    const map: Record<number, InkStroke[]> = {};
    if (passageStrokes.length === 0) return map;
    const bandH = strokeBounds.height / paraCount;
    for (const s of passageStrokes) {
      if (s.points.length === 0) continue;
      let sumY = 0;
      for (const p of s.points) sumY += p.y * THUMB_H;
      const avgY = sumY / s.points.length;
      const idx = Math.max(
        0,
        Math.min(paraCount - 1, Math.floor((avgY - strokeBounds.minY) / Math.max(1, bandH)))
      );
      if (!map[idx]) map[idx] = [];
      map[idx].push(s);
    }
    return map;
  }, [passageStrokes, section.paragraphs.length, strokeBounds]);

  // #43 Multi-round answer comparison (Round 1 vs Current Attempt)
  const roundDiff = useMemo(() => {
    const submittedList = [...allAttempts]
      .filter((a) => a.status === 'submitted')
      .sort((a, b) => a.round - b.round);
    if (submittedList.length < 2) return null;
    const first = submittedList[0];
    if (first.id === attempt.id) return null;

    const improved: number[] = [];
    const regressed: number[] = [];
    const stillWrong: number[] = [];
    for (const q of section.questions) {
      if (!q.options?.length && !section.wordBank?.length) continue;
      const ans = q.answer.trim().toUpperCase();
      const firstOk = (first.userAnswers[q.id] || '').trim().toUpperCase() === ans;
      const currOk = (attempt.userAnswers[q.id] || '').trim().toUpperCase() === ans;
      if (!firstOk && currOk) improved.push(q.number);
      else if (firstOk && !currOk) regressed.push(q.number);
      else if (!firstOk && !currOk) stillWrong.push(q.number);
    }
    return {
      baseRound: first.round,
      currRound: attempt.round,
      timeDeltaSec: attempt.elapsedSeconds - first.elapsedSeconds,
      improved,
      regressed,
      stillWrong,
    };
  }, [allAttempts, attempt, section]);

  const notesList = useMemo(() => {
    const merged = {
      ...(prebuiltSec?.notesBySentenceKey || {}),
      ...(intensiveCache?.notesBySentenceKey || {}),
    };
    return Object.values(merged).sort((a, b) =>
      a.sentenceKey.localeCompare(b.sentenceKey, undefined, { numeric: true })
    );
  }, [prebuiltSec?.notesBySentenceKey, intensiveCache?.notesBySentenceKey]);

  const syntaxHardNotes = useMemo(
    () => notesList.filter((n) => n.clauses && n.clauses.length > 0),
    [notesList]
  );

  const annotatedQuestions = useMemo(
    () =>
      section.questions.filter((q) => {
        const hasTags = (attempt.errorTags?.[q.id]?.length || 0) > 0;
        const hasCustomNote = Boolean(attempt.questionNotes?.[q.id]?.trim());
        const isObj = Boolean(q.options?.length || section.wordBank?.length);
        const userAns = (attempt.userAnswers[q.id] || '').trim().toUpperCase();
        const isWrong = isObj && userAns !== q.answer.trim().toUpperCase();
        const hasAiFb = Boolean(attempt.aiFeedbacks?.[q.id]);
        return hasTags || hasCustomNote || isWrong || hasAiFb;
      }),
    [section.questions, section.wordBank, attempt]
  );

  const formatMarginKeyLabel = (rawKey: string): string => {
    const epMap: Record<string, string> = {
      'listening-conv1': '对话一 (Q1–4)',
      'listening-conv2': '对话二 (Q5–8)',
      'listening-pass1': '短文一 (Q9–11)',
      'listening-pass2': '短文二 (Q12–15)',
      'listening-lect1': '讲座一 (Q16–18)',
      'listening-lect2': '讲座二 (Q19–21)',
      'listening-lect3': '讲座三 (Q22–25)',
    };
    if (epMap[rawKey]) return epMap[rawKey];
    const n = Number(rawKey);
    return Number.isFinite(n) ? `第 ${n + 1} 段` : rawKey;
  };

  const marginEntries = useMemo(
    () =>
      Object.entries(attempt.marginNotes || {})
        .filter(([, text]) => Boolean(text?.trim()))
        .sort((a, b) => a[0].localeCompare(b[0], undefined, { numeric: true })),
    [attempt.marginNotes]
  );

  const objAccuracyPct =
    objectiveStats.totalObj > 0
      ? Math.round((objectiveStats.correctObj / objectiveStats.totalObj) * 100)
      : 0;

  // #49 Structured Markdown Review Export
  const handleExportMarkdownDigest = async () => {
    const lines: string[] = [
      `# ${paper.title} · ${section.title} — 精读复盘报告`,
      `- 第 ${attempt.round} 刷 · 正确率 ${objAccuracyPct}% (${objectiveStats.correctObj}/${objectiveStats.totalObj}) · 用时 ${Math.round(attempt.elapsedSeconds / 60)} 分钟`,
      `- 生成时间：${new Date().toLocaleString()}`,
      '',
      '## 1. 错题与复盘归因',
    ];
    if (annotatedQuestions.length === 0) {
      lines.push('> 本篇客观题全对，暂无错题记录。');
    } else {
      for (const q of annotatedQuestions) {
        const userAns = attempt.userAnswers[q.id] || '空';
        const tags = (attempt.errorTags?.[q.id] || []).map((t) => `#${t}`).join(' ');
        const qNote = attempt.questionNotes?.[q.id] || '';
        lines.push(`### #${q.number} ${q.stem}`);
        lines.push(`- 你的作答：**${userAns}** ｜ 参考答案：**${q.answer}** ${tags}`);
        if (qNote) lines.push(`- 个人反思笔记：${qNote}`);
        if (q.analysis) lines.push(`- 命题解析：${q.analysis}`);
        lines.push('');
      }
    }

    if (marginEntries.length > 0) {
      lines.push('## 2. 段落与材料草稿梳理');
      for (const [mKey, note] of marginEntries) {
        lines.push(`- **${formatMarginKeyLabel(mKey)}**：${note}`);
      }
      lines.push('');
    }

    if (notesList.length > 0) {
      lines.push('## 3. 全篇长难句与句段逻辑笔记');
      for (const n of notesList) {
        lines.push(`- **[${n.sentenceKey} · ${n.logicRole}]** ${n.sentence}`);
        if (n.mainTrunk) lines.push(`  - 主干：${n.mainTrunk}`);
        if (n.translation) lines.push(`  - 精译：${n.translation}`);
        if (n.highlights) lines.push(`  - 考点：${n.highlights}`);
      }
      lines.push('');
    }

    if (synonymRecords.length > 0) {
      lines.push('## 4. 命题同义替换对照表');
      for (const rec of synonymRecords) {
        for (const p of rec.pairs) {
          lines.push(`- **${p.passagePhrase}** ⇄ **${p.optionPhrase}** (${p.relationType})：${p.note}`);
        }
      }
      lines.push('');
    }

    const fileName = `${paper.year}_${section.title.replace(/[^\w\u4e00-\u9fa5-]+/g, '_')}_复盘笔记.md`;
    await shareOrDownloadFile(new Blob([lines.join('\n')], { type: 'text/markdown;charset=utf-8' }), fileName, 'text/markdown');
  };

  // #95 High-res Review Poster PNG Export
  const handleExportReviewPng = async () => {
    const canvas = document.createElement('canvas');
    canvas.width = 1080;
    const rows = [
      `📚 ${paper.title} · ${section.title}`,
      `第 ${attempt.round} 刷 · 客观正确率 ${objAccuracyPct}% (${objectiveStats.correctObj}/${objectiveStats.totalObj}) · 用时 ${Math.round(attempt.elapsedSeconds / 60)}m`,
      '',
      '【错题与反思归因】',
      ...(annotatedQuestions.length > 0
        ? annotatedQuestions.slice(0, 8).map((q) => {
            const ans = attempt.userAnswers[q.id] || '空';
            const note = attempt.questionNotes?.[q.id] ? ` | 心得:${attempt.questionNotes[q.id]}` : '';
            return `#${q.number} 选 ${ans}/解 ${q.answer} · ${(attempt.errorTags?.[q.id] || []).join(',')} ${note}`;
          })
        : ['本篇客观题全对！']),
      '',
      '【材料草稿与段意批注】',
      ...marginEntries.slice(0, 6).map(([p, t]) => `${formatMarginKeyLabel(p)}: ${t}`),
      '',
      '【考场盲打生词】',
      attempt.blindMarkedWords.map((b) => b.word).slice(0, 24).join(', ') || '无',
    ];
    canvas.height = Math.max(720, 140 + rows.length * 38);
    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    ctx.fillStyle = '#faf6ee';
    ctx.fillRect(0, 0, canvas.width, canvas.height);
    ctx.fillStyle = '#1e3a8a';
    ctx.fillRect(0, 0, canvas.width, 16);
    ctx.fillStyle = '#1c1917';
    let y = 70;
    rows.forEach((line, idx) => {
      ctx.font = idx === 0 ? 'bold 30px sans-serif' : idx === 1 ? 'bold 20px sans-serif' : '18px sans-serif';
      ctx.fillStyle = idx === 1 ? '#047857' : line.startsWith('【') ? '#1d4ed8' : '#292524';
      ctx.fillText(line.slice(0, 68), 48, y);
      y += 38;
    });
    canvas.toBlob(async (blob) => {
      if (!blob) return;
      await shareOrDownloadFile(blob, `${paper.year}_${section.title.replace(/[^\w\u4e00-\u9fa5-]+/g, '_')}_复盘海报.png`, 'image/png');
    }, 'image/png');
  };

  return (
    <div className="mx-auto max-w-2xl space-y-5 pb-24">
      {/* Header Digest Summary */}
      <div className="rounded-2xl border border-indigo-500/30 bg-gradient-to-br from-indigo-500/[0.08] via-purple-500/[0.05] to-transparent p-4 shadow-2xs">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <div className="text-xs font-bold uppercase tracking-wider text-indigo-600 dark:text-indigo-300">
              📖 复习专属笔记本 · 第 {attempt.round} 刷存档
            </div>
            <h2 className="mt-0.5 text-base font-extrabold">
              {paper.title} · {section.title}
            </h2>
          </div>
          <div className="flex flex-wrap items-center gap-1.5">
            {objectiveStats.totalObj > 0 && (
              <span className="rounded-xl bg-emerald-500/15 px-3 py-1.5 text-xs font-extrabold text-emerald-700 dark:text-emerald-300">
                客观正确率 {objAccuracyPct}% ({objectiveStats.correctObj}/{objectiveStats.totalObj})
              </span>
            )}
            <button
              type="button"
              onClick={() => void handleExportMarkdownDigest()}
              className="inline-flex items-center gap-1 rounded-xl border border-indigo-500/30 bg-indigo-600 px-3 py-1.5 text-xs font-bold text-white shadow-xs active:scale-95"
            >
              <Download className="h-3.5 w-3.5" /> 导出 .md
            </button>
            <button
              type="button"
              onClick={() => void handleExportReviewPng()}
              className="inline-flex items-center gap-1 rounded-xl border border-emerald-500/35 bg-emerald-600 px-3 py-1.5 text-xs font-bold text-white shadow-xs active:scale-95"
            >
              <Download className="h-3.5 w-3.5" /> 导出长图
            </button>
          </div>
        </div>

        <div className="mt-3 grid grid-cols-3 gap-2 text-center text-xs">
          <div className="rounded-xl bg-[var(--bg-panel)] p-2">
            <div className="text-[10px] text-[var(--text-secondary)]">原卷手写墨迹</div>
            <div className="mt-0.5 font-extrabold text-blue-600 dark:text-blue-400">
              {strokes.length} 笔
            </div>
          </div>
          <div className="rounded-xl bg-[var(--bg-panel)] p-2">
            <div className="text-[10px] text-[var(--text-secondary)]">已精拆句段笔记</div>
            <div className="mt-0.5 font-extrabold text-indigo-600 dark:text-indigo-300">
              {notesList.length} 句
            </div>
          </div>
          <div className="rounded-xl bg-[var(--bg-panel)] p-2">
            <div className="text-[10px] text-[var(--text-secondary)]">盲打/生词/错题</div>
            <div className="mt-0.5 font-extrabold text-amber-600 dark:text-amber-300">
              {attempt.blindMarkedWords.length} 词 / {annotatedQuestions.length} 题
            </div>
          </div>
        </div>
      </div>

      {/* #43 Multi-Round Diff Card */}
      {roundDiff && (
        <section className="rounded-2xl border border-emerald-500/30 bg-emerald-500/[0.06] p-4 space-y-2 text-xs">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-1.5 font-extrabold text-emerald-700 dark:text-emerald-300">
              <GitCompare className="h-4 w-4" />
              <span>第 {roundDiff.baseRound} 刷 ➔ 第 {roundDiff.currRound} 刷 二刷进度对比</span>
            </div>
            <span className="text-[11px] font-semibold text-[var(--text-secondary)]">
              用时变化 {roundDiff.timeDeltaSec <= 0 ? `快了 ${Math.abs(Math.round(roundDiff.timeDeltaSec))}s` : `多了 ${Math.round(roundDiff.timeDeltaSec)}s`}
            </span>
          </div>
          <div className="flex flex-wrap gap-2">
            {roundDiff.improved.length > 0 && (
              <span className="rounded-lg bg-emerald-500/15 px-2.5 py-1 font-bold text-emerald-700 dark:text-emerald-300">
                ✅ 攻克错题：{roundDiff.improved.map((n) => `#${n}`).join(' ')}
              </span>
            )}
            {roundDiff.stillWrong.length > 0 && (
              <span className="rounded-lg bg-rose-500/15 px-2.5 py-1 font-bold text-rose-700 dark:text-rose-300">
                🔁 连续做错：{roundDiff.stillWrong.map((n) => `#${n}`).join(' ')}
              </span>
            )}
            {roundDiff.regressed.length > 0 && (
              <span className="rounded-lg bg-amber-500/15 px-2.5 py-1 font-bold text-amber-700 dark:text-amber-300">
                ⚠️ 新失误：{roundDiff.regressed.map((n) => `#${n}`).join(' ')}
              </span>
            )}
          </div>
        </section>
      )}

      {/* 1. Original Paper Handwritten Ink Snapshot + Paragraph-Sliced Margin Notes (#42) */}
      <section className="rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-panel)] p-4 space-y-3">
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-1.5 text-sm font-extrabold">
            <PenTool className="h-4 w-4 text-blue-600" />
            <span>原卷分栏圈画墨迹 & 段落批注（按段切片）</span>
          </div>
          <button
            type="button"
            onClick={onSwitchLeftToPaperInk}
            className="rounded-lg border border-blue-500/30 bg-blue-500/10 px-2.5 py-1 text-[11px] font-bold text-blue-700 hover:bg-blue-500/20 dark:text-blue-300"
          >
            切回左侧手写原文
          </button>
        </div>

        {passageStrokes.length > 0 ? (
          <div className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-card)] p-2">
            <svg
              viewBox={`${strokeBounds.minX} ${strokeBounds.minY} ${strokeBounds.width} ${strokeBounds.height}`}
              className="h-36 w-full"
              preserveAspectRatio="xMidYMid meet"
            >
              <StrokePreviewList strokes={passageStrokes} />
            </svg>
            <p className="mt-1 text-center text-[11px] text-[var(--text-secondary)]">
              全文圈画缩略图（共 {passageStrokes.length} 笔，左侧保持完整矢量墨迹与段意对应）
            </p>
          </div>
        ) : (
          <div className="rounded-xl border border-dashed border-[var(--border-subtle)] p-3 text-xs text-[var(--text-secondary)]">
            本刷次原文页暂无 Apple Pencil 手写笔迹。
          </div>
        )}

        {/* #42 Per-paragraph sliced strokes + typed notes */}
        {(Object.keys(strokesByParaBand).length > 0 || marginEntries.length > 0) && (
          <div className="space-y-2 pt-1">
            {section.paragraphs.map((para, pIdx) => {
              const bandStrokes = strokesByParaBand[pIdx] || [];
              const typed = attempt.marginNotes?.[String(pIdx)] || '';
              if (bandStrokes.length === 0 && !typed.trim()) return null;
              const bandH = strokeBounds.height / Math.max(1, section.paragraphs.length);
              const bandY = strokeBounds.minY + pIdx * bandH;
              return (
                <div
                  key={pIdx}
                  onClick={() => {
                    onSwitchLeftToPaperInk();
                    onJumpToPara?.(pIdx);
                  }}
                  className="flex cursor-pointer items-center gap-3 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-card)]/70 p-2.5 text-xs hover:border-blue-500/40"
                >
                  <div className="min-w-0 flex-1 space-y-1">
                    <div className="flex items-center gap-1.5">
                      <span className="rounded bg-blue-600/15 px-1.5 py-0.5 font-mono text-[10px] font-bold text-blue-700 dark:text-blue-300">
                        P{pIdx + 1}
                      </span>
                      <span className="truncate text-[11px] text-[var(--text-secondary)]">
                        {para.slice(0, 58)}…
                      </span>
                    </div>
                    {typed.trim() && (
                      <div className="rounded-lg bg-[var(--bg-panel)] px-2 py-1 text-xs font-medium text-[var(--text-primary)]">
                        📝 {typed}
                      </div>
                    )}
                  </div>
                  {bandStrokes.length > 0 && (
                    <svg
                      viewBox={`${strokeBounds.minX} ${bandY} ${strokeBounds.width} ${Math.max(40, bandH)}`}
                      className="h-12 w-24 shrink-0 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-panel)]"
                      preserveAspectRatio="xMidYMid meet"
                    >
                      <StrokePreviewList strokes={bandStrokes} />
                    </svg>
                  )}
                </div>
              );
            })}
          </div>
        )}

        {/* Per-recording listening scratchpad notes & strokes */}
        {section.type === 'listening' && (
          <div className="space-y-2 pt-1">
            {[
              { id: 'conv1', label: '对话一 (Q1–4)' },
              { id: 'conv2', label: '对话二 (Q5–8)' },
              { id: 'pass1', label: '短文一 (Q9–11)' },
              { id: 'pass2', label: '短文二 (Q12–15)' },
              { id: 'lect1', label: '讲座一 (Q16–18)' },
              { id: 'lect2', label: '讲座二 (Q19–21)' },
              { id: 'lect3', label: '讲座三 (Q22–25)' },
            ].map((ep) => {
              const epStrokes = strokes.filter((s) => s.anchorId === `listening-draft-${ep.id}`);
              const typed = attempt.marginNotes?.[`listening-${ep.id}`] || '';
              if (epStrokes.length === 0 && !typed.trim()) return null;
              return (
                <div
                  key={ep.id}
                  onClick={onSwitchLeftToPaperInk}
                  className="flex cursor-pointer items-center justify-between gap-3 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-card)]/70 p-2.5 text-xs hover:border-blue-500/40"
                >
                  <div className="min-w-0 flex-1 space-y-1">
                    <span className="inline-block rounded bg-indigo-600/15 px-1.5 py-0.5 text-[10px] font-bold text-indigo-700 dark:text-indigo-300">
                      {ep.label}
                    </span>
                    {typed.trim() && (
                      <div className="rounded-lg bg-[var(--bg-panel)] px-2 py-1 text-xs font-medium text-[var(--text-primary)]">
                        📝 {typed}
                      </div>
                    )}
                  </div>
                  {epStrokes.length > 0 && (
                    <svg
                      viewBox={`0 0 ${THUMB_W} ${THUMB_H}`}
                      className="h-12 w-24 shrink-0 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-panel)]"
                      preserveAspectRatio="xMidYMid meet"
                    >
                      <StrokePreviewList strokes={epStrokes} />
                    </svg>
                  )}
                </div>
              );
            })}
          </div>
        )}
      </section>

      {/* 2. Intensive Reading Notes Digest */}
      <section className="rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-panel)] p-4 space-y-3">
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-1.5 text-sm font-extrabold">
            <BookOpen className="h-4 w-4 text-indigo-600" />
            <span>AI 逐句精读与长难句笔记归档</span>
          </div>
          <button
            type="button"
            onClick={onSwitchLeftToIntensive}
            className="rounded-lg border border-indigo-500/30 bg-indigo-500/10 px-2.5 py-1 text-[11px] font-bold text-indigo-700 hover:bg-indigo-500/20 dark:text-indigo-300"
          >
            打开完整逐句精读模式
          </button>
        </div>

        {notesList.length === 0 ? (
          <div className="rounded-xl border border-dashed border-[var(--border-subtle)] p-4 text-center text-xs text-[var(--text-secondary)]">
            尚无本篇的精读拆句笔记，点击右上角「打开完整逐句精读模式」可一键全篇精拆并自动归档到这里。
          </div>
        ) : (
          <div className="space-y-2.5">
            {syntaxHardNotes.length > 0 && (
              <div className="text-[11px] font-bold text-rose-600 dark:text-rose-400">
                🔥 含深度句法切片长难句 {syntaxHardNotes.length} 句（共 {notesList.length} 句精读记录）
              </div>
            )}
            {notesList.map((n) => (
              <div
                key={n.sentenceKey}
                className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-card)]/70 p-3 text-xs space-y-1.5"
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="rounded bg-indigo-500/15 px-1.5 py-0.5 font-mono text-[10px] font-bold text-indigo-700 dark:text-indigo-300">
                    {n.sentenceKey} · {n.logicRole}
                  </span>
                  {n.clauses && n.clauses.length > 0 && (
                    <span className="text-[10px] font-semibold text-amber-700 dark:text-amber-300">
                      已含 {n.clauses.length} 段语法切分
                    </span>
                  )}
                </div>
                <div className="font-serif text-[13px] leading-relaxed">{n.sentence}</div>
                {n.mainTrunk && (
                  <div className="rounded bg-[var(--bg-panel)] px-2 py-1 text-[11px]">
                    <b className="text-blue-700 dark:text-blue-300">主干：</b>
                    {n.mainTrunk}
                  </div>
                )}
                <div className="text-[var(--text-secondary)] leading-relaxed">{n.translation}</div>
                {n.highlights && (
                  <div className="text-[11px] font-medium text-amber-800 dark:text-amber-300">
                    ⭐ {n.highlights}
                  </div>
                )}
              </div>
            ))}
          </div>
        )}
      </section>

      {/* 3. Wrong Questions, Error Tags, Custom Notes (#46) & Jump-to-Para (#41) */}
      <section className="rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-panel)] p-4 space-y-3">
        <div className="flex items-center gap-1.5 text-sm font-extrabold">
          <Tag className="h-4 w-4 text-rose-600" />
          <span>错题复盘、自定义心得与解析定位</span>
        </div>

        {annotatedQuestions.length === 0 ? (
          <div className="rounded-xl bg-emerald-500/10 p-3 text-xs font-semibold text-emerald-700 dark:text-emerald-300">
            <CheckCircle2 className="mr-1 inline h-4 w-4" />
            本篇客观题全对，暂无未解决错题或自定义复盘笔记。
          </div>
        ) : (
          <div className="space-y-2.5">
            {annotatedQuestions.map((q) => {
              const userAns = attempt.userAnswers[q.id] || '空';
              const isObj = Boolean(q.options?.length || section.wordBank?.length);
              const isRight = isObj && userAns.trim().toUpperCase() === q.answer.trim().toUpperCase();
              const customNote = attempt.questionNotes?.[q.id] || '';
              return (
                <div
                  key={q.id}
                  onClick={() => {
                    if (typeof q.evidenceParaIndex === 'number') {
                      onSwitchLeftToPaperInk();
                      onJumpToPara?.(q.evidenceParaIndex);
                    }
                  }}
                  className={`rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-card)]/70 p-3 text-xs space-y-1.5 ${
                    typeof q.evidenceParaIndex === 'number' ? 'cursor-pointer hover:border-amber-500/50' : ''
                  }`}
                >
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span className="font-extrabold">
                      #{q.number} {q.stem}
                    </span>
                    <div className="flex items-center gap-1.5">
                      {typeof q.evidenceParaIndex === 'number' && (
                        <span className="inline-flex items-center gap-0.5 rounded bg-amber-500/15 px-1.5 py-0.5 text-[10px] font-bold text-amber-800 dark:text-amber-300">
                          <MapPin className="h-3 w-3" /> P{q.evidenceParaIndex + 1}
                        </span>
                      )}
                      {isObj && !isRight && (
                        <span className="inline-flex items-center gap-1 rounded bg-rose-500/15 px-2 py-0.5 font-bold text-rose-600 dark:text-rose-300">
                          <XCircle className="h-3.5 w-3.5" /> 选 {userAns} / 正解 {q.answer}
                        </span>
                      )}
                    </div>
                  </div>

                  {(attempt.errorTags?.[q.id] || []).length > 0 && (
                    <div className="flex flex-wrap gap-1">
                      {attempt.errorTags[q.id].map((t) => (
                        <span
                          key={t}
                          className="rounded-full bg-rose-600 px-2 py-0.5 text-[10px] font-bold text-white"
                        >
                          #{t}
                        </span>
                      ))}
                    </div>
                  )}

                  {/* #46 Per-question custom reflection note */}
                  <div onClick={(e) => e.stopPropagation()} className="pt-1">
                    {editingNoteQid === q.id ? (
                      <div className="space-y-1.5">
                        <textarea
                          rows={2}
                          value={draftNote}
                          onChange={(e) => setDraftNote(e.target.value)}
                          placeholder="记下本题错因复盘或防掉坑口诀…"
                          className="w-full rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-panel)] p-2 text-xs focus:outline-none"
                        />
                        <div className="flex justify-end gap-1.5">
                          <button
                            type="button"
                            onClick={() => setEditingNoteQid(null)}
                            className="rounded-lg border border-[var(--border-subtle)] px-2.5 py-1 text-[11px]"
                          >
                            取消
                          </button>
                          <button
                            type="button"
                            onClick={() => {
                              onUpdateQuestionNote?.(q.id, draftNote.trim());
                              setEditingNoteQid(null);
                            }}
                            className="rounded-lg bg-blue-600 px-2.5 py-1 text-[11px] font-bold text-white"
                          >
                            保存心得
                          </button>
                        </div>
                      </div>
                    ) : (
                      <div className="flex items-center justify-between gap-2">
                        {customNote ? (
                          <div className="flex-1 rounded-lg bg-blue-500/10 px-2.5 py-1.5 text-[11px] text-blue-900 dark:text-blue-200">
                            ✍️ 个人心得：{customNote}
                          </div>
                        ) : (
                          <span className="text-[11px] text-[var(--text-secondary)]">暂无自定义错题心得</span>
                        )}
                        {onUpdateQuestionNote && (
                          <button
                            type="button"
                            onClick={() => {
                              setEditingNoteQid(q.id);
                              setDraftNote(customNote);
                            }}
                            className="inline-flex shrink-0 items-center gap-1 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-panel)] px-2 py-0.5 text-[11px] font-semibold hover:bg-blue-500/10"
                          >
                            <MessageSquarePlus className="h-3 w-3" /> {customNote ? '修改' : '写心得'}
                          </button>
                        )}
                        <button
                          type="button"
                          disabled={kbSentQids[q.id] === 'saving' || kbSentQids[q.id] === 'ok'}
                          onClick={() => {
                            setKbSentQids((prev) => ({ ...prev, [q.id]: 'saving' }));
                            const tags = (attempt.errorTags?.[q.id] || []).map((t) => `#${t}`).join(' ');
                            const msg = [
                              `英语错题【${paper.title} · ${section.title} · #${q.number}】`,
                              `题干：${q.stem}`,
                              isObj ? `作答：${userAns || '未填'} / 正解：${q.answer}` : '',
                              tags ? `标签：${tags}` : '',
                              customNote ? `个人心得：${customNote}` : '',
                              q.analysis ? `解析：${q.analysis}` : '',
                            ].filter(Boolean).join('\n');
                            void sendToKbInbox(msg, '短短英语·复盘')
                              .then(() => setKbSentQids((prev) => ({ ...prev, [q.id]: 'ok' })))
                              .catch(() => {
                                setKbSentQids((prev) => ({ ...prev, [q.id]: 'err' }));
                                window.setTimeout(() => setKbSentQids((prev) => ({ ...prev, [q.id]: '' })), 2400);
                              });
                          }}
                          className="inline-flex shrink-0 items-center gap-1 rounded-lg border border-emerald-500/35 bg-emerald-500/10 px-2 py-0.5 text-[11px] font-semibold text-emerald-700 hover:bg-emerald-500/20 disabled:opacity-70 dark:text-emerald-300"
                        >
                          {kbSentQids[q.id] === 'ok'
                            ? '✓ 已入库'
                            : kbSentQids[q.id] === 'saving'
                            ? '发送中…'
                            : kbSentQids[q.id] === 'err'
                            ? '未连库'
                            : '📥 存知识库'}
                        </button>
                      </div>
                    )}
                  </div>

                  <p className="leading-relaxed text-[var(--text-secondary)]">{q.analysis}</p>
                </div>
              );
            })}
          </div>
        )}
      </section>

      {/* 4. Synonym Paraphrases & Blind-Marked Words */}
      {(synonymRecords.length > 0 || attempt.blindMarkedWords.length > 0) && (
        <section className="rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-panel)] p-4 space-y-3">
          <div className="flex items-center gap-1.5 text-sm font-extrabold">
            <Sparkles className="h-4 w-4 text-emerald-600" />
            <span>同义替换 & 考场盲打生词本</span>
          </div>

          {synonymRecords.map((rec) => (
            <div
              key={rec.questionId}
              className="rounded-xl border border-emerald-500/25 bg-emerald-500/[0.05] p-3 text-xs space-y-1.5"
            >
              {rec.pairs.map((p, idx) => (
                <div key={idx}>
                  <b className="text-emerald-700 dark:text-emerald-300">{p.passagePhrase}</b> ⇄{' '}
                  <b className="text-blue-700 dark:text-blue-300">{p.optionPhrase}</b>{' '}
                  <span className="text-[10px] text-[var(--text-secondary)]">[{p.relationType}]</span>
                  <div className="text-[11px] text-[var(--text-secondary)]">{p.note}</div>
                </div>
              ))}
            </div>
          ))}

          {attempt.blindMarkedWords.length > 0 && (
            <div className="space-y-1.5">
              <div className="flex items-center gap-1 text-[11px] font-bold text-amber-700 dark:text-amber-300">
                <Highlighter className="h-3.5 w-3.5" /> 点击任意生词可立即查词入 Anki：
              </div>
              <div className="flex flex-wrap gap-1.5">
                {attempt.blindMarkedWords.map((bw, idx) => (
                  <button
                    key={`${bw.word}-${idx}`}
                    type="button"
                    onClick={() => onInspectWord(bw.word, bw.lemma, bw.sentence)}
                    className="rounded-lg border border-amber-500/35 bg-amber-500/12 px-2.5 py-1 text-xs font-bold text-amber-900 hover:bg-amber-500/25 dark:text-amber-200"
                  >
                    {bw.word}
                  </button>
                ))}
              </div>
            </div>
          )}
        </section>
      )}
    </div>
  );
};
