import type { SentenceClausePart } from '@/types/vocab';

const COLOR_HEX: Record<string, { border: string; bg: string; badge: string }> = {
  blue: { border: '#2563eb', bg: '#eff6ff', badge: '#dbeafe' },
  amber: { border: '#d97706', bg: '#fffbeb', badge: '#fef3c7' },
  emerald: { border: '#059669', bg: '#ecfdf5', badge: '#d1fae5' },
  purple: { border: '#7c3aed', bg: '#f5f3ff', badge: '#ede9fe' },
  rose: { border: '#e11d48', bg: '#fff1f2', badge: '#ffe4e6' },
};

function wrapCanvasText(
  ctx: CanvasRenderingContext2D,
  text: string,
  maxWidth: number
): string[] {
  const lines: string[] = [];
  let line = '';
  for (const ch of text) {
    const next = line + ch;
    if (ctx.measureText(next).width > maxWidth && line.length > 0) {
      lines.push(line);
      line = ch;
    } else {
      line = next;
    }
  }
  if (line) lines.push(line);
  return lines;
}

export function exportSentenceDiagramPng(params: {
  sentence: string;
  mainTrunk: string;
  clauses: SentenceClausePart[];
  translation?: string;
  sourceLabel?: string;
}): boolean {
  if (typeof document === 'undefined') return false;
  const { sentence, mainTrunk, clauses, translation, sourceLabel } = params;
  const width = 960;
  const pad = 36;
  const innerW = width - pad * 2;
  const dpr = 2;

  const measureCanvas = document.createElement('canvas');
  const mctx = measureCanvas.getContext('2d');
  if (!mctx) return false;

  const fontSans = '-apple-system, BlinkMacSystemFont, "PingFang SC", "Microsoft YaHei", sans-serif';
  const fontSerif = 'Georgia, "Times New Roman", "Songti SC", serif';

  mctx.font = `600 21px ${fontSerif}`;
  const sentLines = wrapCanvasText(mctx, sentence, innerW - 28);

  mctx.font = `700 17px ${fontSans}`;
  const trunkLines = wrapCanvasText(mctx, `🎯 主干：${mainTrunk}`, innerW - 28);

  const clauseBlocks = clauses.map((cl) => {
    mctx.font = `600 16px ${fontSans}`;
    const segLines = wrapCanvasText(mctx, `[${cl.role}] ${cl.segment}`, innerW - 56);
    mctx.font = `400 14px ${fontSans}`;
    const expLines = cl.explanation ? wrapCanvasText(mctx, `↳ ${cl.explanation}`, innerW - 64) : [];
    const h = 18 + segLines.length * 23 + (expLines.length > 0 ? expLines.length * 20 + 4 : 0);
    return { cl, segLines, expLines, h };
  });

  mctx.font = `400 16px ${fontSans}`;
  const transLines = translation ? wrapCanvasText(mctx, `✅ 译文：${translation}`, innerW - 28) : [];

  const totalH =
    pad +
    32 +
    sentLines.length * 30 + 24 +
    trunkLines.length * 24 + 28 +
    clauseBlocks.reduce((acc, b) => acc + b.h + 10, 0) +
    (transLines.length > 0 ? transLines.length * 24 + 34 : 0) +
    pad;

  const canvas = document.createElement('canvas');
  canvas.width = width * dpr;
  canvas.height = totalH * dpr;
  const ctx = canvas.getContext('2d');
  if (!ctx) return false;
  ctx.scale(dpr, dpr);

  // Background
  ctx.fillStyle = '#fbf8ef';
  ctx.fillRect(0, 0, width, totalH);

  let y = pad;
  ctx.fillStyle = '#685f50';
  ctx.font = `700 13px ${fontSans}`;
  ctx.fillText(sourceLabel ? `短短英语 · 句型结构图 · ${sourceLabel}` : '短短英语 · 句型结构图', pad, y + 12);
  y += 30;

  // Original sentence box
  const sentH = sentLines.length * 30 + 20;
  ctx.fillStyle = '#ffffff';
  ctx.strokeStyle = '#e2d9c5';
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.roundRect(pad, y, innerW, sentH, 12);
  ctx.fill();
  ctx.stroke();

  ctx.fillStyle = '#1f2937';
  ctx.font = `600 21px ${fontSerif}`;
  sentLines.forEach((l, i) => ctx.fillText(l, pad + 14, y + 30 + i * 30));
  y += sentH + 14;

  // Main trunk box
  const trunkH = trunkLines.length * 24 + 18;
  ctx.fillStyle = '#eff6ff';
  ctx.strokeStyle = '#93c5fd';
  ctx.beginPath();
  ctx.roundRect(pad, y, innerW, trunkH, 10);
  ctx.fill();
  ctx.stroke();

  ctx.fillStyle = '#1e3a8a';
  ctx.font = `700 17px ${fontSans}`;
  trunkLines.forEach((l, i) => ctx.fillText(l, pad + 14, y + 25 + i * 24));
  y += trunkH + 14;

  // Clauses
  for (const b of clauseBlocks) {
    const pal = COLOR_HEX[b.cl.color] || COLOR_HEX.amber;
    ctx.fillStyle = pal.bg;
    ctx.beginPath();
    ctx.roundRect(pad + 12, y, innerW - 12, b.h, 10);
    ctx.fill();
    ctx.fillStyle = pal.border;
    ctx.fillRect(pad + 12, y, 5, b.h);

    ctx.fillStyle = '#111827';
    ctx.font = `600 16px ${fontSans}`;
    b.segLines.forEach((l, i) => ctx.fillText(l, pad + 28, y + 24 + i * 23));

    if (b.expLines.length > 0) {
      ctx.fillStyle = '#4b5563';
      ctx.font = `400 14px ${fontSans}`;
      const baseY = y + 24 + b.segLines.length * 23;
      b.expLines.forEach((l, i) => ctx.fillText(l, pad + 34, baseY + i * 20));
    }
    y += b.h + 10;
  }

  // Translation
  if (transLines.length > 0) {
    y += 4;
    const transH = transLines.length * 24 + 20;
    ctx.fillStyle = '#ecfdf5';
    ctx.strokeStyle = '#6ee7b7';
    ctx.beginPath();
    ctx.roundRect(pad, y, innerW, transH, 10);
    ctx.fill();
    ctx.stroke();

    ctx.fillStyle = '#065f46';
    ctx.font = `500 16px ${fontSans}`;
    transLines.forEach((l, i) => ctx.fillText(l, pad + 14, y + 27 + i * 24));
  }

  const url = canvas.toDataURL('image/png');
  const a = document.createElement('a');
  a.href = url;
  a.download = `sentence-diagram-${Date.now()}.png`;
  document.body.appendChild(a);
  a.click();
  a.remove();
  return true;
}
