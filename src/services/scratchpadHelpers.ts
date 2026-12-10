import type { InkPoint, InkStroke } from '../types/ink';

export const SCRATCHPAD_MIN_ZOOM = 0.5;
export const SCRATCHPAD_MAX_ZOOM = 3.0;
export const SCRATCHPAD_ZOOM_STEP = 0.25;
export const PAPER_BASE_W = 1100;
export const PAPER_BASE_H = 760;
export const SCRATCHPAD_DEFAULT_HEIGHT = 460;
export const SCRATCHPAD_MIN_HEIGHT = 280;
export const SCRATCHPAD_MAX_HEIGHT = 960;
export const SCRATCHPAD_HEIGHT_STORAGE_KEY = 'engprep_scratchpad_height_v1';
export const PENCIL_ONLY_STORAGE_KEY = 'engprep_pencil_only';

/**
 * Compute proportional paper pixel size from container width while preserving
 * the canonical PAPER_BASE_H / PAPER_BASE_W aspect ratio for normalized [0..1] ink strokes.
 */
export function computeResponsivePaperSize(viewportWidth: number): { width: number; height: number } {
  const safeW =
    Number.isFinite(viewportWidth) && viewportWidth > 0
      ? Math.max(640, Math.floor(viewportWidth))
      : PAPER_BASE_W;
  const safeH = Math.round(safeW * (PAPER_BASE_H / PAPER_BASE_W));
  return { width: safeW, height: safeH };
}

export function clampScratchpadHeight(height: number): number {
  if (!Number.isFinite(height)) return SCRATCHPAD_DEFAULT_HEIGHT;
  return Math.round(
    Math.min(SCRATCHPAD_MAX_HEIGHT, Math.max(SCRATCHPAD_MIN_HEIGHT, height))
  );
}

export function loadScratchpadHeight(): number {
  try {
    const raw = localStorage.getItem(SCRATCHPAD_HEIGHT_STORAGE_KEY);
    if (raw) {
      const parsed = Number(raw);
      if (Number.isFinite(parsed) && parsed > 0) {
        return clampScratchpadHeight(parsed);
      }
    }
  } catch {
    // ignore
  }
  return SCRATCHPAD_DEFAULT_HEIGHT;
}

export function saveScratchpadHeight(height: number): void {
  try {
    localStorage.setItem(SCRATCHPAD_HEIGHT_STORAGE_KEY, String(clampScratchpadHeight(height)));
  } catch {
    // ignore
  }
}

export function clampScratchpadZoom(zoom: number): number {
  if (!Number.isFinite(zoom)) return 1;
  const clamped = Math.min(SCRATCHPAD_MAX_ZOOM, Math.max(SCRATCHPAD_MIN_ZOOM, zoom));
  return Math.round(clamped * 100) / 100;
}

export function stepScratchpadZoom(current: number, delta: number): number {
  return clampScratchpadZoom(current + delta);
}

export function getScratchpadAnchorId(page: number): string {
  const safePage = Math.max(1, Math.floor(page));
  return safePage <= 1 ? 'scratchpad' : `scratchpad::p${safePage}`;
}

export function detectMaxScratchpadPage(anchorIds: string[]): number {
  let max = 1;
  for (const id of anchorIds) {
    const m = /^scratchpad::p(\d+)$/.exec(id);
    if (m) {
      const p = Number(m[1]);
      if (Number.isFinite(p) && p > max) max = p;
    }
  }
  return max;
}

export function computePinchAnchorScroll(params: {
  oldZoom: number;
  newZoom: number;
  scrollLeft: number;
  scrollTop: number;
  focalX: number;
  focalY: number;
}): { scrollLeft: number; scrollTop: number } {
  const { oldZoom, newZoom, scrollLeft, scrollTop, focalX, focalY } = params;
  if (oldZoom <= 0 || newZoom <= 0) {
    return { scrollLeft, scrollTop };
  }
  const paperX = (scrollLeft + focalX) / oldZoom;
  const paperY = (scrollTop + focalY) / oldZoom;
  return {
    scrollLeft: Math.max(0, paperX * newZoom - focalX),
    scrollTop: Math.max(0, paperY * newZoom - focalY),
  };
}

export function loadPencilOnlyPreference(): boolean {
  try {
    return localStorage.getItem(PENCIL_ONLY_STORAGE_KEY) !== '0';
  } catch {
    return true;
  }
}

export function savePencilOnlyPreference(pencilOnly: boolean): void {
  try {
    localStorage.setItem(PENCIL_ONLY_STORAGE_KEY, pencilOnly ? '1' : '0');
  } catch {
    // ignore storage errors
  }
}

// #2 Scratchpad background templates
export type ScratchpadTemplate = 'dot' | 'grid' | 'lined' | 'axes' | 'blank';

export const SCRATCHPAD_TEMPLATES: Array<{ key: ScratchpadTemplate; label: string }> = [
  { key: 'dot', label: '点阵' },
  { key: 'grid', label: '方格' },
  { key: 'lined', label: '横线' },
  { key: 'axes', label: '坐标轴' },
  { key: 'blank', label: '空白' },
];

export function loadScratchpadTemplate(): ScratchpadTemplate {
  try {
    const val = localStorage.getItem('engprep_scratchpad_tpl') as ScratchpadTemplate | null;
    if (val && SCRATCHPAD_TEMPLATES.some((t) => t.key === val)) return val;
  } catch {
    // ignore
  }
  return 'dot';
}

export function saveScratchpadTemplate(tpl: ScratchpadTemplate): void {
  try {
    localStorage.setItem('engprep_scratchpad_tpl', tpl);
  } catch {
    // ignore
  }
}

// #1 Render InkStrokes onto an offscreen canvas PNG for AI grading
export function renderStrokesToPngDataUrl(
  strokes: Array<{
    points: Array<{ x: number; y: number; pressure?: number }>;
    color: string;
    size: number;
    tool: string;
    isStraightLine?: boolean;
  }>,
  width = PAPER_BASE_W,
  height = PAPER_BASE_H
): string {
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d');
  if (!ctx) return '';

  ctx.fillStyle = '#ffffff';
  ctx.fillRect(0, 0, width, height);

  for (const s of strokes) {
    if (!s.points || s.points.length === 0) continue;
    ctx.save();
    ctx.strokeStyle = s.color || '#1d4ed8';
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    ctx.globalAlpha = s.tool === 'highlighter' ? 0.35 : 0.95;
    ctx.lineWidth = s.tool === 'highlighter' ? Math.max(8, s.size * 3) : Math.max(1.8, s.size);

    ctx.beginPath();
    if (s.isStraightLine && s.points.length >= 2) {
      const a = s.points[0];
      const b = s.points[s.points.length - 1];
      ctx.moveTo(a.x * width, a.y * height);
      ctx.lineTo(b.x * width, b.y * height);
    } else if (s.points.length === 1) {
      const p = s.points[0];
      ctx.arc(p.x * width, p.y * height, Math.max(1.2, s.size / 2), 0, Math.PI * 2);
      ctx.fillStyle = s.color || '#1d4ed8';
      ctx.fill();
    } else {
      ctx.moveTo(s.points[0].x * width, s.points[0].y * height);
      for (let i = 1; i < s.points.length; i++) {
        ctx.lineTo(s.points[i].x * width, s.points[i].y * height);
      }
    }
    ctx.stroke();
    ctx.restore();
  }
  return canvas.toDataURL('image/png');
}

// #3 Geometric shape recognition for coordinate axes, lines, and circles
export function snapStrokeToGeometricShape(
  points: Array<{ x: number; y: number; pressure: number }>,
  width: number,
  height: number
): { points: Array<{ x: number; y: number; pressure: number }>; isStraightLine?: boolean; shapeName: string } | null {
  if (points.length < 6 || width <= 0 || height <= 0) return null;

  const px = points.map((p) => ({ x: p.x * width, y: p.y * height }));
  const first = px[0];
  const last = px[px.length - 1];

  let pathLen = 0;
  let minX = first.x;
  let maxX = first.x;
  let minY = first.y;
  let maxY = first.y;
  for (let i = 1; i < px.length; i++) {
    pathLen += Math.hypot(px[i].x - px[i - 1].x, px[i].y - px[i - 1].y);
    if (px[i].x < minX) minX = px[i].x;
    if (px[i].x > maxX) maxX = px[i].x;
    if (px[i].y < minY) minY = px[i].y;
    if (px[i].y > maxY) maxY = px[i].y;
  }

  const bboxW = maxX - minX;
  const bboxH = maxY - minY;
  const diag = Math.hypot(bboxW, bboxH);
  if (diag < 28 || pathLen < 32) return null;

  const endGap = Math.hypot(last.x - first.x, last.y - first.y);

  // 1) Closed circle / oval -> crisp circle
  if (endGap < Math.max(28, diag * 0.28) && bboxW > 24 && bboxH > 24) {
    const cx = (minX + maxX) / 2;
    const cy = (minY + maxY) / 2;
    const r = (bboxW + bboxH) / 4;
    const avgDist =
      px.reduce((sum, p) => sum + Math.abs(Math.hypot(p.x - cx, p.y - cy) - r), 0) / px.length;
    if (avgDist < r * 0.28) {
      const circlePts: Array<{ x: number; y: number; pressure: number }> = [];
      const steps = 48;
      for (let i = 0; i <= steps; i++) {
        const theta = (i / steps) * Math.PI * 2;
        circlePts.push({
          x: Math.max(0, Math.min(1, (cx + r * Math.cos(theta)) / width)),
          y: Math.max(0, Math.min(1, (cy + r * Math.sin(theta)) / height)),
          pressure: 0.5,
        });
      }
      return { points: circlePts, shapeName: '圆' };
    }
  }

  // 2) Straight line (Horizontal / Vertical / Diagonal)
  if (endGap > 24 && pathLen / endGap < 1.15) {
    const dx = Math.abs(last.x - first.x);
    const dy = Math.abs(last.y - first.y);
    const snappedEnd =
      dy < 16
        ? { x: points[points.length - 1].x, y: points[0].y, pressure: 0.5 }
        : dx < 16
        ? { x: points[0].x, y: points[points.length - 1].y, pressure: 0.5 }
        : { x: points[points.length - 1].x, y: points[points.length - 1].y, pressure: 0.5 };
    return {
      points: [{ ...points[0], pressure: 0.5 }, snappedEnd],
      isStraightLine: true,
      shapeName: '直线',
    };
  }

  // 3) Orthogonal L-shape coordinate axes (one sharp corner ~90 deg with straight legs)
  if (bboxW > 36 && bboxH > 36 && px.length >= 10) {
    let bestIdx = -1;
    let bestScore = -1;
    for (let i = 2; i < px.length - 2; i++) {
      const a = Math.hypot(px[i].x - first.x, px[i].y - first.y);
      const b = Math.hypot(last.x - px[i].x, last.y - px[i].y);
      if (a > 24 && b > 24) {
        const score = a + b;
        if (score > bestScore) {
          bestScore = score;
          bestIdx = i;
        }
      }
    }
    if (bestIdx > 0) {
      const corner = px[bestIdx];
      const leg1 = Math.hypot(corner.x - first.x, corner.y - first.y);
      const leg2 = Math.hypot(last.x - corner.x, last.y - corner.y);
      if (pathLen / (leg1 + leg2) < 1.2) {
        const v1 = { x: corner.x - first.x, y: corner.y - first.y };
        const v2 = { x: last.x - corner.x, y: last.y - corner.y };
        const cos = Math.abs((v1.x * v2.x + v1.y * v2.y) / (leg1 * leg2));
        if (cos < 0.25) {
          const p0 = { x: first.x / width, y: first.y / height, pressure: 0.5 };
          const pc = { x: corner.x / width, y: corner.y / height, pressure: 0.5 };
          const p1 = { x: last.x / width, y: last.y / height, pressure: 0.5 };
          // Align legs to H/V axes if nearly orthogonal
          if (Math.abs(v1.x) < Math.abs(v1.y) * 0.25) pc.x = p0.x;
          else if (Math.abs(v1.y) < Math.abs(v1.x) * 0.25) pc.y = p0.y;
          if (Math.abs(v2.x) < Math.abs(v2.y) * 0.25) p1.x = pc.x;
          else if (Math.abs(v2.y) < Math.abs(v2.x) * 0.25) p1.y = pc.y;
          return { points: [p0, pc, p1], shapeName: '直角坐标轴' };
        }
      }
    }
  }

  return null;
}

// #5 Daily new + review practice quota helpers
export interface DailyQuotaConfig {
  newTarget: number;
  reviewTarget: number;
}

export interface DailyQuotaProgress {
  date: string;
  newDone: number;
  reviewDone: number;
}

export function loadDailyQuota(subject: 'math' | 'control' | 'all'): DailyQuotaConfig {
  try {
    const raw = localStorage.getItem(`engprep_quota_cfg_${subject}`);
    if (raw) {
      const parsed = JSON.parse(raw) as Partial<DailyQuotaConfig>;
      return {
        newTarget: Math.max(1, Number(parsed.newTarget) || 15),
        reviewTarget: Math.max(1, Number(parsed.reviewTarget) || 35),
      };
    }
  } catch {
    // ignore
  }
  return { newTarget: subject === 'control' ? 12 : 15, reviewTarget: 35 };
}

export function saveDailyQuota(subject: 'math' | 'control' | 'all', cfg: DailyQuotaConfig): void {
  try {
    localStorage.setItem(`engprep_quota_cfg_${subject}`, JSON.stringify(cfg));
  } catch {
    // ignore
  }
}

export function loadTodayQuotaProgress(subject: 'math' | 'control' | 'all'): DailyQuotaProgress {
  const today = new Date().toISOString().slice(0, 10);
  try {
    const raw = localStorage.getItem(`engprep_quota_prog_${subject}`);
    if (raw) {
      const parsed = JSON.parse(raw) as Partial<DailyQuotaProgress>;
      if (parsed.date === today) {
        return {
          date: today,
          newDone: Number(parsed.newDone) || 0,
          reviewDone: Number(parsed.reviewDone) || 0,
        };
      }
    }
  } catch {
    // ignore
  }
  return { date: today, newDone: 0, reviewDone: 0 };
}

export function distToSegmentSq(
  px: number,
  py: number,
  ax: number,
  ay: number,
  bx: number,
  by: number
): number {
  const abx = bx - ax;
  const aby = by - ay;
  const lenSq = abx * abx + aby * aby;
  if (lenSq <= 0.0001) return (px - ax) * (px - ax) + (py - ay) * (py - ay);
  const t = Math.max(0, Math.min(1, ((px - ax) * abx + (py - ay) * aby) / lenSq));
  const cx = ax + t * abx;
  const cy = ay + t * aby;
  return (px - cx) * (px - cx) + (py - cy) * (py - cy);
}

/**
 * Returns whether a stroke belongs to a currently visible layer so users can
 * inspect, scribble-erase, lasso, or erase strokes across both exam & review layers.
 */
export function isStrokeVisibleInConfig(
  stroke: Pick<InkStroke, 'layer'>,
  showExamLayer: boolean,
  showReviewLayer: boolean
): boolean {
  if (stroke.layer === 'exam' && !showExamLayer) return false;
  if (stroke.layer === 'review' && !showReviewLayer) return false;
  return true;
}

/**
 * Apple Notes / GoodNotes style "Scribble-to-Erase":
 * Detects rapid back-and-forth zig-zag scribbles on top of existing strokes.
 * Never triggers on blank space or smooth single-pass underlines/circles.
 */
export function findScribbleErasedStrokeIds(
  pts: InkPoint[],
  existingStrokes: InkStroke[],
  showExamLayer: boolean,
  showReviewLayer: boolean,
  width: number,
  height: number
): string[] {
  if (pts.length < 8 || width <= 0 || height <= 0) return [];

  const pxPts = pts.map((p) => ({ x: p.x * width, y: p.y * height }));
  const sampled: { x: number; y: number }[] = [pxPts[0]];
  let pathLen = 0;
  let minX = pxPts[0].x;
  let maxX = pxPts[0].x;
  let minY = pxPts[0].y;
  let maxY = pxPts[0].y;

  for (let i = 1; i < pxPts.length; i++) {
    const p = pxPts[i];
    if (p.x < minX) minX = p.x;
    if (p.x > maxX) maxX = p.x;
    if (p.y < minY) minY = p.y;
    if (p.y > maxY) maxY = p.y;
    const prev = sampled[sampled.length - 1];
    const d = Math.hypot(p.x - prev.x, p.y - prev.y);
    if (d >= 7) {
      sampled.push(p);
      pathLen += d;
    }
  }

  if (sampled.length < 5 || pathLen < 75) return [];

  const bboxDiag = Math.hypot(maxX - minX, maxY - minY);
  if (pathLen / Math.max(bboxDiag, 20) < 2.1) return [];

  let reversals = 0;
  let prevUx = 0;
  let prevUy = 0;
  let hasPrevVec = false;
  for (let i = 1; i < sampled.length; i++) {
    const dx = sampled[i].x - sampled[i - 1].x;
    const dy = sampled[i].y - sampled[i - 1].y;
    const len = Math.hypot(dx, dy);
    if (len < 6) continue;
    const ux = dx / len;
    const uy = dy / len;
    if (hasPrevVec && ux * prevUx + uy * prevUy < -0.35) {
      reversals++;
    }
    prevUx = ux;
    prevUy = uy;
    hasPrevVec = true;
  }

  if (reversals < 3) return [];

  // Trigger if the scribble overlaps any visible stroke (exam or review layer)
  const hitThresholdSq = 18 * 18;
  const hitIds: string[] = [];

  for (const s of existingStrokes) {
    if (!isStrokeVisibleInConfig(s, showExamLayer, showReviewLayer) || s.points.length === 0) continue;
    let hit = false;

    if (s.isStraightLine && s.points.length >= 2) {
      const a = s.points[0];
      const b = s.points[s.points.length - 1];
      const ax = a.x * width;
      const ay = a.y * height;
      const bx = b.x * width;
      const by = b.y * height;
      for (const sp of sampled) {
        if (distToSegmentSq(sp.x, sp.y, ax, ay, bx, by) <= hitThresholdSq) {
          hit = true;
          break;
        }
      }
    } else {
      for (let j = 0; j < s.points.length && !hit; j++) {
        const sx = s.points[j].x * width;
        const sy = s.points[j].y * height;
        for (const sp of sampled) {
          const dx = sx - sp.x;
          const dy = sy - sp.y;
          if (dx * dx + dy * dy <= hitThresholdSq) {
            hit = true;
            break;
          }
        }
      }
    }

    if (hit) hitIds.push(s.id);
  }

  return hitIds;
}

export function recordDailyPracticeTick(
  subject: 'math' | 'control' | 'all',
  kind: 'new' | 'review'
): DailyQuotaProgress {
  const cur = loadTodayQuotaProgress(subject);
  const next: DailyQuotaProgress = {
    date: cur.date,
    newDone: cur.newDone + (kind === 'new' ? 1 : 0),
    reviewDone: cur.reviewDone + (kind === 'review' ? 1 : 0),
  };
  try {
    localStorage.setItem(`engprep_quota_prog_${subject}`, JSON.stringify(next));
  } catch {
    // ignore
  }
  return next;
}
