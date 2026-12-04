import getStroke from 'perfect-freehand';
import type { ExamAttempt, ExamPaper, ExamSection } from '@/types/exam';
import type { InkStroke } from '@/types/ink';

function escapeHtml(text: string): string {
  return text
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;');
}

function strokeToSvgPath(s: InkStroke, w: number, h: number): string {
  if (s.points.length < 2) return '';
  const pts = s.points.map((p) => [p.x * w, p.y * h, p.pressure || 0.5]);
  const outline = getStroke(pts, {
    size: s.tool === 'highlighter' ? s.size * 3.2 : s.size,
    thinning: s.tool === 'highlighter' ? 0.05 : 0.45,
    smoothing: 0.55,
    streamline: 0.5,
    simulatePressure: false,
  });
  if (!outline.length) return '';
  const d: string[] = [];
  for (let i = 0; i < outline.length; i++) {
    const [x0, y0] = outline[i];
    if (i === 0) d.push(`M ${x0.toFixed(1)} ${y0.toFixed(1)}`);
    else {
      const [px, py] = outline[i - 1];
      d.push(`Q ${px.toFixed(1)} ${py.toFixed(1)} ${((px + x0) / 2).toFixed(1)} ${((py + y0) / 2).toFixed(1)}`);
    }
  }
  d.push('Z');
  return d.join(' ');
}

/**
 * Opens a clean print-ready document containing the passage, vector SVG ink overlay,
 * typed margin notes, and question review so iPad Safari / Desktop can save as PDF.
 */
export function exportAnnotatedPaperPdf(
  paper: ExamPaper,
  section: ExamSection,
  attempt: ExamAttempt,
  strokes: InkStroke[]
): void {
  const passageStrokes = strokes.filter(
    (s) => s.anchorId === 'passage-sheet' || s.anchorId.startsWith('margin-')
  );
  const svgW = 740;
  const svgH = Math.max(420, section.paragraphs.length * 145);

  const svgPaths = passageStrokes
    .map((s) => {
      const d = strokeToSvgPath(s, svgW, svgH);
      if (!d) return '';
      const op = s.tool === 'highlighter' ? 0.34 : 0.92;
      return `<path d="${d}" fill="${s.color}" fill-opacity="${op}" />`;
    })
    .join('\n');

  const paragraphsHtml = section.paragraphs
    .map((p, idx) => {
      const note = attempt.marginNotes?.[String(idx)];
      return `
        <div class="para-row">
          <div class="para-text"><b>¶${idx + 1}</b> ${escapeHtml(p)}</div>
          <div class="para-margin">${note ? escapeHtml(note) : '<span class="muted">手写旁批区</span>'}</div>
        </div>
      `;
    })
    .join('');

  const questionsHtml = section.questions
    .map((q) => {
      const u = attempt.userAnswers?.[q.id] || '未作答';
      const tags = (attempt.errorTags?.[q.id] || []).map((t) => `#${t}`).join(' ');
      return `
        <div class="q-card">
          <div class="q-head"><b>#${q.number}</b> · 我的作答：<b>${escapeHtml(u)}</b> · 正确答案：<b>${escapeHtml(q.answer)}</b> ${tags ? `<span class="tag">${escapeHtml(tags)}</span>` : ''}</div>
          <div class="q-stem">${escapeHtml(q.stem)}</div>
          <div class="q-ana">${escapeHtml(q.analysis)}</div>
        </div>
      `;
    })
    .join('');

  const html = `<!doctype html>
<html lang="zh-CN">
<head>
  <meta charset="utf-8" />
  <title>${escapeHtml(paper.title)} - ${escapeHtml(section.title)} 批注导出</title>
  <style>
    body { font-family: -apple-system, BlinkMacSystemFont, "PingFang SC", sans-serif; color: #1f2937; margin: 28px; line-height: 1.65; }
    h1 { font-size: 18px; margin-bottom: 4px; }
    .sub { font-size: 12px; color: #6b7280; margin-bottom: 18px; }
    .sheet { position: relative; border: 1px solid #e5e7eb; border-radius: 12px; padding: 16px; background: #fffdf8; }
    .para-row { display: flex; gap: 16px; margin-bottom: 14px; font-size: 14px; }
    .para-text { flex: 1; }
    .para-margin { width: 170px; border-left: 1px dashed #d1d5db; padding-left: 10px; font-size: 12px; color: #374151; }
    .muted { color: #d1d5db; }
    .ink-layer { position: absolute; inset: 0; width: 100%; height: 100%; pointer-events: none; }
    .q-card { border: 1px solid #e5e7eb; border-radius: 10px; padding: 12px; margin-top: 12px; font-size: 13px; break-inside: avoid; }
    .q-head { margin-bottom: 4px; }
    .q-stem { font-weight: 600; margin-bottom: 6px; }
    .q-ana { color: #4b5563; white-space: pre-wrap; font-size: 12px; }
    .tag { background: #fee2e2; color: #b91c1c; padding: 1px 6px; border-radius: 4px; font-size: 11px; }
    @media print { body { margin: 12mm; } }
  </style>
</head>
<body>
  <h1>${escapeHtml(paper.title)} · ${escapeHtml(section.title)}（第 ${attempt.round} 刷）</h1>
  <div class="sub">含原卷矢量手写批注（${passageStrokes.length} 笔）与逐题解析 · 研六精读 Pro 导出</div>
  <div class="sheet">
    ${paragraphsHtml}
    <svg class="ink-layer" viewBox="0 0 ${svgW} ${svgH}" preserveAspectRatio="none">
      ${svgPaths}
    </svg>
  </div>
  <h2 style="font-size:15px;margin-top:24px;">题目与复盘解析</h2>
  ${questionsHtml}
  <script>window.onload = function(){ setTimeout(function(){ window.print(); }, 250); };</script>
</body>
</html>`;

  const w = window.open('', '_blank');
  if (w) {
    w.document.open();
    w.document.write(html);
    w.document.close();
  }
}
