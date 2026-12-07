import React, { useRef, useState, useCallback, useEffect, memo } from 'react';
import getStroke from 'perfect-freehand';
import { db } from '@/db/database';
import type { InkLayerRole, InkPoint, InkStroke, InkToolType } from '@/types/ink';
import { snapStrokeToGeometricShape } from '@/services/scratchpadHelpers';

export interface ActiveInkConfig {
  enabled: boolean;
  tool: InkToolType;
  color: string;
  size: number;
  thinning?: number;              // 0..0.85 Apple Pencil pressure sensitivity
  allowTouchOrMouseDraw: boolean; // False by default on iPad: Apple Pencil = draw, Finger = scroll/tap
  scribbleToErase: boolean;       // Zig-zag scribble 3+ times over ink to erase (Apple Notes style)
  showExamLayer: boolean;
  showReviewLayer: boolean;
}

export type InkHistoryAction =
  | { kind: 'add'; strokes: InkStroke[] }
  | { kind: 'delete'; strokes: InkStroke[] }
  | { kind: 'update'; before: InkStroke[]; after: InkStroke[] };

// Track recent Apple Pencil activity globally so stray synthetic click events
// after a stylus stroke never accidentally tap words or select options.
let lastStylusTimestamp = 0;
export function markStylusActive(): void {
  lastStylusTimestamp = Date.now();
}
export function isStylusClickBlocked(e?: React.MouseEvent | React.PointerEvent): boolean {
  if (e && 'pointerType' in e.nativeEvent && (e.nativeEvent as PointerEvent).pointerType === 'pen') {
    return true;
  }
  return Date.now() - lastStylusTimestamp < 380;
}

interface InkAnchorOverlayProps {
  paperId: string;
  sectionId: string;
  anchorId: string;
  round: number;
  currentLayer: InkLayerRole;
  inkConfig: ActiveInkConfig;
  strokes: InkStroke[];
  onScribbleErased?: (count: number) => void;
  onInkHistoryPush?: (action: InkHistoryAction) => void;
  onPencilToggleTool?: () => void;
  shapeSnap?: boolean;
  idleTouchAction?: 'pan-y' | 'pan-x pan-y' | 'auto';
  style?: React.CSSProperties;
  className?: string;
  children: React.ReactNode;
}

function distToSegmentSq(px: number, py: number, ax: number, ay: number, bx: number, by: number): number {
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
 * Apple Notes / GoodNotes style "Scribble-to-Erase":
 * Detects rapid back-and-forth zig-zag scribbles on top of existing strokes.
 * Never triggers on blank space or smooth single-pass underlines/circles.
 */
function findScribbleErasedStrokeIds(
  pts: InkPoint[],
  existingStrokes: InkStroke[],
  currentLayer: InkLayerRole,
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

  // Only trigger if the scribble overlaps existing strokes on currentLayer
  const hitThresholdSq = 18 * 18;
  const hitIds: string[] = [];

  for (const s of existingStrokes) {
    if (s.layer !== currentLayer || s.points.length === 0) continue;
    let hit = false;

    if (s.isStraightLine && s.points.length >= 2) {
      const a = s.points[0];
      const b = s.points[s.points.length - 1];
      const ax = a.x * width;
      const ay = a.y * height;
      const bx = b.x * width;
      const by = a.y * height;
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

function getSvgPathFromStroke(points: number[][]): string {
  if (!points.length) return '';
  const d = points.reduce(
    (acc, [x0, y0], i, arr) => {
      const [x1, y1] = arr[(i + 1) % arr.length];
      acc.push(x0, y0, (x0 + x1) / 2, (y0 + y1) / 2);
      return acc;
    },
    ['M', ...points[0], 'Q']
  );
  d.push('Z');
  return d.join(' ');
}

function pointInPolygon(px: number, py: number, poly: InkPoint[]): boolean {
  let inside = false;
  for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) {
    const xi = poly[i].x;
    const yi = poly[i].y;
    const xj = poly[j].x;
    const yj = poly[j].y;
    const intersect =
      yi > py !== yj > py && px < ((xj - xi) * (py - yi)) / (yj - yi + 1e-9) + xi;
    if (intersect) inside = !inside;
  }
  return inside;
}

export function renderStrokePath(
  points: InkPoint[],
  width: number,
  height: number,
  tool: InkToolType,
  size: number,
  isStraightLine?: boolean,
  thinning = 0.45
): {
  pathD?: string;
  lineCoords?: { x1: number; y1: number; x2: number; y2: number; strokeWidth: number };
} {
  if (points.length === 0 || width <= 0 || height <= 0) return {};

  if (isStraightLine && points.length >= 2) {
    const first = points[0];
    const last = points[points.length - 1];
    return {
      lineCoords: {
        x1: first.x * width,
        y1: first.y * height,
        x2: last.x * width,
        y2: last.y * height,
        strokeWidth: tool === 'highlighter' ? size * 3.4 : size,
      },
    };
  }

  const pixelPts = points.map((p) => [p.x * width, p.y * height, p.pressure]);
  const outline = getStroke(pixelPts, {
    size: tool === 'highlighter' ? size * 3.2 : size,
    thinning: tool === 'highlighter' ? 0.05 : thinning,
    smoothing: 0.55,
    streamline: 0.5,
    simulatePressure: false,
  });

  return { pathD: getSvgPathFromStroke(outline) };
}

const StaticStrokesSvg = memo<{
  strokes: InkStroke[];
  width: number;
  height: number;
  thinning: number;
  selectedIds?: Set<string>;
}>(({ strokes, width, height, thinning, selectedIds }) => {
  return (
    <svg
      width={width}
      height={height}
      viewBox={`0 0 ${width} ${height}`}
      className="pointer-events-none absolute inset-0 z-10 h-full w-full overflow-visible"
    >
      {strokes.map((s) => {
        const r = renderStrokePath(s.points, width, height, s.tool, s.size, s.isStraightLine, thinning);
        const opacity = s.tool === 'highlighter' ? 0.34 : 0.92;
        const isSel = selectedIds?.has(s.id);
        if (r.lineCoords) {
          return (
            <line
              key={s.id}
              x1={r.lineCoords.x1}
              y1={r.lineCoords.y1}
              x2={r.lineCoords.x2}
              y2={r.lineCoords.y2}
              stroke={s.color}
              strokeWidth={isSel ? r.lineCoords.strokeWidth + 2 : r.lineCoords.strokeWidth}
              strokeLinecap="round"
              opacity={opacity}
              style={s.tool === 'highlighter' ? { mixBlendMode: 'multiply' } : undefined}
            />
          );
        }
        if (!r.pathD) return null;
        return (
          <path
            key={s.id}
            d={r.pathD}
            fill={s.color}
            stroke={isSel ? '#2563eb' : undefined}
            strokeWidth={isSel ? 1.5 : undefined}
            opacity={opacity}
            style={s.tool === 'highlighter' ? { mixBlendMode: 'multiply' } : undefined}
          />
        );
      })}
    </svg>
  );
});

StaticStrokesSvg.displayName = 'StaticStrokesSvg';

export const InkAnchorOverlay: React.FC<InkAnchorOverlayProps> = ({
  paperId,
  sectionId,
  anchorId,
  round,
  currentLayer,
  inkConfig,
  strokes,
  onScribbleErased,
  onInkHistoryPush,
  onPencilToggleTool,
  shapeSnap = false,
  idleTouchAction = 'pan-y',
  style: customStyle,
  className = '',
  children,
}) => {
  const containerRef = useRef<HTMLDivElement>(null);
  const [livePoints, setLivePoints] = useState<InkPoint[] | null>(null);
  const [liveStraight, setLiveStraight] = useState<boolean>(false);
  const livePointsRef = useRef<InkPoint[] | null>(null);
  const liveStraightRef = useRef<boolean>(false);
  const holdTimerRef = useRef<number | null>(null);
  const [boxSize, setBoxSize] = useState<{ w: number; h: number }>({ w: 600, h: 400 });
  const activePointerId = useRef<number | null>(null);
  const erasedInDragRef = useRef<InkStroke[]>([]);
  const lastErasedIdsRef = useRef<Set<string>>(new Set());

  // Lasso selection state
  const [lassoSelectedIds, setLassoSelectedIds] = useState<Set<string>>(new Set());
  const [lassoDragDelta, setLassoDragDelta] = useState<{ dx: number; dy: number }>({ dx: 0, dy: 0 });
  const lassoDragStartRef = useRef<{ nx: number; ny: number } | null>(null);
  const thinning = inkConfig.thinning ?? 0.45;

  const clearHoldTimer = () => {
    if (holdTimerRef.current !== null) {
      window.clearTimeout(holdTimerRef.current);
      holdTimerRef.current = null;
    }
  };

  useEffect(() => () => clearHoldTimer(), []);

  useEffect(() => {
    if (inkConfig.tool !== 'lasso' && lassoSelectedIds.size > 0) {
      setLassoSelectedIds(new Set());
      setLassoDragDelta({ dx: 0, dy: 0 });
    }
  }, [inkConfig.tool, lassoSelectedIds.size]);

  useEffect(() => {
    const el = containerRef.current;
    if (!el) return;
    const update = () => {
      const r = el.getBoundingClientRect();
      const w = el.offsetWidth || r.width;
      const h = el.offsetHeight || r.height;
      if (w > 0 && h > 0) {
        setBoxSize((prev) =>
          Math.abs(prev.w - w) < 1 && Math.abs(prev.h - h) < 1
            ? prev
            : { w, h }
        );
      }
    };
    update();
    const ro = new ResizeObserver(update);
    ro.observe(el);
    return () => ro.disconnect();
  }, []);

  // Critical iPadOS Safari fix:
  // Attach non-passive native touch listeners so Apple Pencil (`touchType === 'stylus'`)
  // ALWAYS calls preventDefault() before WebKit can initiate scrolling, text selection,
  // Scribble, or synthetic clicks — while fingers (`touchType === 'direct'`) scroll smoothly!
  useEffect(() => {
    const el = containerRef.current;
    if (!el) return;

    const handleNativeTouch = (ev: TouchEvent) => {
      if (!inkConfig.enabled) return;

      // Allow Apple Pencil Scribble inside explicit subjective answer <textarea>/<input>
      const targetTag = (ev.target as HTMLElement | null)?.tagName;
      if (targetTag === 'TEXTAREA' || targetTag === 'INPUT') {
        return;
      }

      const hasStylus = Array.from(ev.touches).some(
        (t) => (t as Touch & { touchType?: string }).touchType === 'stylus'
      );

      // Let 2+ finger gestures pass through to parent pinch-to-zoom handlers
      if (!hasStylus && ev.touches.length >= 2) {
        return;
      }

      if (hasStylus) {
        markStylusActive();
        ev.preventDefault();
      } else if (inkConfig.allowTouchOrMouseDraw) {
        ev.preventDefault();
      }
    };

    el.addEventListener('touchstart', handleNativeTouch, { passive: false });
    el.addEventListener('touchmove', handleNativeTouch, { passive: false });
    return () => {
      el.removeEventListener('touchstart', handleNativeTouch);
      el.removeEventListener('touchmove', handleNativeTouch);
    };
  }, [inkConfig.enabled, inkConfig.allowTouchOrMouseDraw]);

  const shouldInterceptPointer = useCallback(
    (e: React.PointerEvent<HTMLDivElement>) => {
      if (!inkConfig.enabled) return false;
      const targetTag = (e.target as HTMLElement | null)?.tagName;
      // Let users type or use Scribble inside subjective answer textareas/inputs
      if (targetTag === 'TEXTAREA' || targetTag === 'INPUT') {
        return false;
      }
      if (e.pointerType === 'pen') return true;
      if (inkConfig.allowTouchOrMouseDraw && (e.pointerType === 'mouse' || e.pointerType === 'touch')) {
        return true;
      }
      return false;
    },
    [inkConfig.enabled, inkConfig.allowTouchOrMouseDraw]
  );

  const eraseAtNormalizedPoint = useCallback(
    async (nx: number, ny: number) => {
      const hitStrokes: InkStroke[] = [];
      for (const s of strokes) {
        if (s.layer !== currentLayer) continue;
        if (lastErasedIdsRef.current.has(s.id)) continue;
        for (const pt of s.points) {
          const dx = (pt.x - nx) * boxSize.w;
          const dy = (pt.y - ny) * boxSize.h;
          if (Math.hypot(dx, dy) < 20) {
            hitStrokes.push(s);
            lastErasedIdsRef.current.add(s.id);
            break;
          }
        }
      }
      if (hitStrokes.length > 0) {
        erasedInDragRef.current.push(...hitStrokes);
        await db.inkStrokes.bulkDelete(hitStrokes.map((s) => s.id));
      }
    },
    [strokes, currentLayer, boxSize.w, boxSize.h]
  );

  const lassoBBox = React.useMemo(() => {
    if (lassoSelectedIds.size === 0) return null;
    let minX = 1;
    let minY = 1;
    let maxX = 0;
    let maxY = 0;
    let count = 0;
    for (const s of strokes) {
      if (!lassoSelectedIds.has(s.id)) continue;
      count++;
      for (const p of s.points) {
        if (p.x < minX) minX = p.x;
        if (p.y < minY) minY = p.y;
        if (p.x > maxX) maxX = p.x;
        if (p.y > maxY) maxY = p.y;
      }
    }
    if (count === 0) return null;
    return { minX, minY, maxX, maxY };
  }, [lassoSelectedIds, strokes]);

  const handlePointerDownCapture = useCallback(
    (e: React.PointerEvent<HTMLDivElement>) => {
      if (e.pointerType === 'pen' && e.button === 2 && onPencilToggleTool) {
        e.preventDefault();
        e.stopPropagation();
        onPencilToggleTool();
        return;
      }
      if (!shouldInterceptPointer(e)) return;
      const el = containerRef.current;
      if (!el) return;

      if (e.pointerType === 'pen') {
        markStylusActive();
      }

      e.preventDefault();
      e.stopPropagation();
      try {
        el.setPointerCapture(e.pointerId);
      } catch {
        // ignore if unsupported
      }
      activePointerId.current = e.pointerId;
      lastErasedIdsRef.current.clear();
      erasedInDragRef.current = [];
      liveStraightRef.current = false;
      setLiveStraight(false);

      const rect = el.getBoundingClientRect();
      const nx = Math.max(0, Math.min(1, (e.clientX - rect.left) / rect.width));
      const ny = Math.max(0, Math.min(1, (e.clientY - rect.top) / rect.height));
      const pressure = e.pointerType === 'pen' ? Math.max(0.15, e.pressure || 0.5) : 0.5;

      // If lasso selection exists and pointer starts inside bbox, drag-move selection
      if (
        inkConfig.tool === 'lasso' &&
        lassoBBox &&
        nx >= lassoBBox.minX - 0.02 &&
        nx <= lassoBBox.maxX + 0.02 &&
        ny >= lassoBBox.minY - 0.02 &&
        ny <= lassoBBox.maxY + 0.02
      ) {
        lassoDragStartRef.current = { nx, ny };
        setLassoDragDelta({ dx: 0, dy: 0 });
        return;
      }

      if (inkConfig.tool === 'lasso' && lassoSelectedIds.size > 0) {
        setLassoSelectedIds(new Set());
      }

      if (inkConfig.tool === 'eraser' || e.button === 5) {
        void eraseAtNormalizedPoint(nx, ny);
        livePointsRef.current = [];
        setLivePoints([]);
        return;
      }

      const initPts = [{ x: nx, y: ny, pressure }];
      livePointsRef.current = initPts;
      setLivePoints(initPts);
    },
    [
      shouldInterceptPointer,
      inkConfig.tool,
      eraseAtNormalizedPoint,
      lassoBBox,
      lassoSelectedIds.size,
      onPencilToggleTool,
    ]
  );

  const handlePointerMove = useCallback(
    (e: React.PointerEvent<HTMLDivElement>) => {
      if (activePointerId.current !== e.pointerId) return;
      const el = containerRef.current;
      if (!el) return;

      if (e.pointerType === 'pen') {
        markStylusActive();
      }

      e.preventDefault();
      e.stopPropagation();

      const rect = el.getBoundingClientRect();
      const nx = Math.max(0, Math.min(1, (e.clientX - rect.left) / rect.width));
      const ny = Math.max(0, Math.min(1, (e.clientY - rect.top) / rect.height));
      const pressure = e.pointerType === 'pen' ? Math.max(0.15, e.pressure || 0.5) : 0.5;

      if (lassoDragStartRef.current) {
        setLassoDragDelta({
          dx: nx - lassoDragStartRef.current.nx,
          dy: ny - lassoDragStartRef.current.ny,
        });
        return;
      }

      if (inkConfig.tool === 'eraser' || e.buttons === 32) {
        void eraseAtNormalizedPoint(nx, ny);
        return;
      }

      const prev = livePointsRef.current || [];
      const next = [...prev, { x: nx, y: ny, pressure }];
      livePointsRef.current = next;
      setLivePoints(next);

      if (inkConfig.tool === 'pen' || inkConfig.tool === 'highlighter') {
        clearHoldTimer();
        if (liveStraightRef.current && next.length >= 2) {
          const first = next[0];
          const dxPx = Math.abs(nx - first.x) * boxSize.w;
          const dyPx = Math.abs(ny - first.y) * boxSize.h;
          const snapEnd =
            dyPx < 14
              ? { x: nx, y: first.y, pressure: 0.5 }
              : dxPx < 14
              ? { x: first.x, y: ny, pressure: 0.5 }
              : { x: nx, y: ny, pressure: 0.5 };
          const snapped = [first, snapEnd];
          livePointsRef.current = snapped;
          setLivePoints(snapped);
          return;
        }
        if (next.length >= 4) {
          const first = next[0];
          const minHoldDist = inkConfig.tool === 'highlighter' ? 16 : 24;
          const distPx = Math.hypot((nx - first.x) * boxSize.w, (ny - first.y) * boxSize.h);
          if (distPx >= minHoldDist) {
            holdTimerRef.current = window.setTimeout(() => {
              const cur = livePointsRef.current;
              if (!cur || cur.length < 2) return;
              const start = cur[0];
              const end = cur[cur.length - 1];
              const directPx = Math.hypot((end.x - start.x) * boxSize.w, (end.y - start.y) * boxSize.h);
              let pathPx = 0;
              for (let i = 1; i < cur.length; i++) {
                pathPx += Math.hypot((cur[i].x - cur[i - 1].x) * boxSize.w, (cur[i].y - cur[i - 1].y) * boxSize.h);
              }
              if (directPx < minHoldDist || pathPx / directPx > 1.45) return;
              const dxPx = Math.abs(end.x - start.x) * boxSize.w;
              const dyPx = Math.abs(end.y - start.y) * boxSize.h;
              const straight = [
                { ...start, pressure: 0.5 },
                {
                  x: dxPx < 14 ? start.x : end.x,
                  y: dyPx < 14 ? start.y : end.y,
                  pressure: 0.5,
                },
              ];
              liveStraightRef.current = true;
              setLiveStraight(true);
              livePointsRef.current = straight;
              setLivePoints(straight);
            }, 300);
          }
        }
      }
    },
    [inkConfig.tool, eraseAtNormalizedPoint, boxSize.w, boxSize.h]
  );

  const finishPointerStroke = useCallback(
    async (e: React.PointerEvent<HTMLDivElement>) => {
      if (activePointerId.current !== e.pointerId) return;
      activePointerId.current = null;
      clearHoldTimer();

      if (e.pointerType === 'pen') {
        markStylusActive();
      }

      const el = containerRef.current;
      if (el?.hasPointerCapture(e.pointerId)) {
        try {
          el.releasePointerCapture(e.pointerId);
        } catch {
          // ignore
        }
      }

      // Finish lasso move
      if (lassoDragStartRef.current) {
        const start = lassoDragStartRef.current;
        lassoDragStartRef.current = null;
        const rect = el?.getBoundingClientRect();
        const nx = rect ? Math.max(0, Math.min(1, (e.clientX - rect.left) / rect.width)) : start.nx;
        const ny = rect ? Math.max(0, Math.min(1, (e.clientY - rect.top) / rect.height)) : start.ny;
        const dx = nx - start.nx;
        const dy = ny - start.ny;
        setLassoDragDelta({ dx: 0, dy: 0 });
        if (Math.hypot(dx * boxSize.w, dy * boxSize.h) >= 4) {
          const before = strokes.filter((s) => lassoSelectedIds.has(s.id));
          const after = before.map((s) => ({
            ...s,
            points: s.points.map((p) => ({
              ...p,
              x: Math.max(0, Math.min(1, p.x + dx)),
              y: Math.max(0, Math.min(1, p.y + dy)),
            })),
          }));
          if (after.length > 0) {
            await db.inkStrokes.bulkPut(after);
            onInkHistoryPush?.({ kind: 'update', before, after });
          }
        }
        return;
      }

      // Finish eraser drag
      if (erasedInDragRef.current.length > 0) {
        onInkHistoryPush?.({ kind: 'delete', strokes: [...erasedInDragRef.current] });
        erasedInDragRef.current = [];
      }

      const pts = livePointsRef.current;
      const wasHoldStraight = liveStraightRef.current;
      livePointsRef.current = null;
      liveStraightRef.current = false;
      setLivePoints(null);
      setLiveStraight(false);

      if (!pts || pts.length < 2) {
        return;
      }

      // Finish lasso selection polygon
      if (inkConfig.tool === 'lasso') {
        const picked = new Set<string>();
        for (const s of strokes) {
          if (s.layer !== currentLayer) continue;
          if (s.points.some((p) => pointInPolygon(p.x, p.y, pts))) {
            picked.add(s.id);
          }
        }
        setLassoSelectedIds(picked);
        return;
      }

      // Check Apple Notes-style Scribble-to-Erase gesture first
      if (inkConfig.scribbleToErase) {
        const erasedIds = findScribbleErasedStrokeIds(
          pts,
          strokes,
          currentLayer,
          boxSize.w,
          boxSize.h
        );
        if (erasedIds.length > 0) {
          const erasedObjs = strokes.filter((s) => erasedIds.includes(s.id));
          await db.inkStrokes.bulkDelete(erasedIds);
          if (erasedObjs.length > 0) {
            onInkHistoryPush?.({ kind: 'delete', strokes: erasedObjs });
          }
          onScribbleErased?.(erasedIds.length);
          return;
        }
      }

      let isStraightLine = wasHoldStraight;
      let finalPoints = pts;
      if (shapeSnap && inkConfig.tool === 'pen' && !isStraightLine && pts.length >= 6) {
        const snapped = snapStrokeToGeometricShape(pts, boxSize.w, boxSize.h);
        if (snapped) {
          finalPoints = snapped.points;
          if (snapped.isStraightLine) isStraightLine = true;
        }
      }
      if (!isStraightLine && inkConfig.tool === 'highlighter' && pts.length >= 3) {
        const first = pts[0];
        const last = pts[pts.length - 1];
        const dxPx = Math.abs(last.x - first.x) * boxSize.w;
        const maxDyPx = Math.max(...pts.map((p) => Math.abs(p.y - first.y) * boxSize.h));
        if (dxPx > 28 && maxDyPx < 22) {
          isStraightLine = true;
          let avgY = (first.y + last.y) / 2;
          // #16 智能文字行吸附垫底：探测笔划中点下方的文字行中心，自动对齐英文行高
          if (el && typeof document.caretRangeFromPoint === 'function') {
            const rect = el.getBoundingClientRect();
            const midClientX = rect.left + ((first.x + last.x) / 2) * rect.width;
            const midClientY = rect.top + avgY * rect.height;
            const caretRange = document.caretRangeFromPoint(midClientX, midClientY);
            if (caretRange && el.contains(caretRange.startContainer)) {
              const lineRect = caretRange.getBoundingClientRect();
              if (lineRect.height >= 10 && lineRect.height <= 42) {
                const lineCenterY = (lineRect.top + lineRect.bottom) / 2;
                if (Math.abs(lineCenterY - midClientY) < 16) {
                  avgY = Math.max(0, Math.min(1, (lineCenterY - rect.top) / rect.height));
                }
              }
            }
          }
          finalPoints = [
            { x: first.x, y: avgY, pressure: 0.5 },
            { x: last.x, y: avgY, pressure: 0.5 },
          ];
        }
      }

      const newStroke: InkStroke = {
        id: `ink_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`,
        paperId,
        sectionId,
        anchorId,
        round,
        layer: currentLayer,
        tool: inkConfig.tool,
        color: inkConfig.color,
        size: inkConfig.size,
        isStraightLine,
        points: finalPoints,
        createdAt: Date.now(),
      };

      await db.inkStrokes.put(newStroke);
      onInkHistoryPush?.({ kind: 'add', strokes: [newStroke] });
    },
    [
      inkConfig,
      boxSize,
      shapeSnap,
      paperId,
      sectionId,
      anchorId,
      round,
      currentLayer,
      strokes,
      lassoSelectedIds,
      onScribbleErased,
      onInkHistoryPush,
    ]
  );

  const visibleStrokes = React.useMemo(
    () =>
      strokes.filter((s) => {
        if (s.layer === 'exam' && !inkConfig.showExamLayer) return false;
        if (s.layer === 'review' && !inkConfig.showReviewLayer) return false;
        return true;
      }),
    [strokes, inkConfig.showExamLayer, inkConfig.showReviewLayer]
  );

  const liveRendered =
    livePoints && livePoints.length >= 2 && inkConfig.tool !== 'lasso'
      ? renderStrokePath(
          livePoints,
          boxSize.w,
          boxSize.h,
          inkConfig.tool,
          inkConfig.size,
          liveStraight,
          thinning
        )
      : null;

  const lassoLoopPath =
    livePoints && livePoints.length >= 2 && inkConfig.tool === 'lasso'
      ? livePoints
          .map((p, i) => `${i === 0 ? 'M' : 'L'} ${(p.x * boxSize.w).toFixed(1)} ${(p.y * boxSize.h).toFixed(1)}`)
          .join(' ')
      : null;

  return (
    <div
      ref={containerRef}
      onContextMenu={(e) => {
        if (inkConfig.enabled && onPencilToggleTool) e.preventDefault();
      }}
      onPointerDownCapture={handlePointerDownCapture}
      onPointerMove={handlePointerMove}
      onPointerUp={finishPointerStroke}
      onPointerCancel={finishPointerStroke}
      style={{
        ...customStyle,
        touchAction: inkConfig.allowTouchOrMouseDraw && inkConfig.enabled ? 'none' : idleTouchAction,
        WebkitUserSelect: 'none',
        WebkitTouchCallout: 'none',
      }}
      className={`relative select-none ${className}`}
    >
      {children}

      <StaticStrokesSvg
        strokes={visibleStrokes}
        width={boxSize.w}
        height={boxSize.h}
        thinning={thinning}
        selectedIds={lassoSelectedIds}
      />

      {liveRendered && (
        <svg
          width={boxSize.w}
          height={boxSize.h}
          viewBox={`0 0 ${boxSize.w} ${boxSize.h}`}
          className="pointer-events-none absolute inset-0 z-20 h-full w-full overflow-visible"
        >
          {liveRendered.lineCoords ? (
            <line
              x1={liveRendered.lineCoords.x1}
              y1={liveRendered.lineCoords.y1}
              x2={liveRendered.lineCoords.x2}
              y2={liveRendered.lineCoords.y2}
              stroke={inkConfig.color}
              strokeWidth={liveRendered.lineCoords.strokeWidth}
              strokeLinecap="round"
              opacity={inkConfig.tool === 'highlighter' ? 0.34 : 0.92}
              style={inkConfig.tool === 'highlighter' ? { mixBlendMode: 'multiply' } : undefined}
            />
          ) : liveRendered.pathD ? (
            <path
              d={liveRendered.pathD}
              fill={inkConfig.color}
              opacity={inkConfig.tool === 'highlighter' ? 0.34 : 0.92}
              style={inkConfig.tool === 'highlighter' ? { mixBlendMode: 'multiply' } : undefined}
            />
          ) : null}
        </svg>
      )}

      {lassoLoopPath && (
        <svg
          width={boxSize.w}
          height={boxSize.h}
          viewBox={`0 0 ${boxSize.w} ${boxSize.h}`}
          className="pointer-events-none absolute inset-0 z-30 h-full w-full overflow-visible"
        >
          <path
            d={lassoLoopPath}
            fill="rgba(37,99,235,0.08)"
            stroke="#2563eb"
            strokeWidth={2}
            strokeDasharray="6 4"
          />
        </svg>
      )}

      {lassoBBox && (
        <div
          style={{
            left: `${(lassoBBox.minX + lassoDragDelta.dx) * 100}%`,
            top: `${(lassoBBox.minY + lassoDragDelta.dy) * 100}%`,
            width: `${Math.max(4, (lassoBBox.maxX - lassoBBox.minX) * 100)}%`,
            height: `${Math.max(4, (lassoBBox.maxY - lassoBBox.minY) * 100)}%`,
          }}
          className="pointer-events-none absolute z-30 rounded-lg border-2 border-dashed border-blue-600 bg-blue-500/[0.06]"
        >
          <div className="pointer-events-auto -top-8 left-0 absolute flex items-center gap-1 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-panel)] px-1.5 py-0.5 text-[11px] font-semibold shadow-md whitespace-nowrap">
            <span className="text-[var(--text-secondary)] px-1">已选 {lassoSelectedIds.size} 笔(可框内拖动)</span>
            <button
              type="button"
              onClick={async () => {
                const before = strokes.filter((s) => lassoSelectedIds.has(s.id));
                const after = before.map((s) => ({ ...s, color: '#dc2626' }));
                await db.inkStrokes.bulkPut(after);
                onInkHistoryPush?.({ kind: 'update', before, after });
              }}
              className="rounded px-1.5 py-0.5 text-rose-600 hover:bg-rose-500/10"
            >
              改红
            </button>
            <button
              type="button"
              onClick={async () => {
                const before = strokes.filter((s) => lassoSelectedIds.has(s.id));
                await db.inkStrokes.bulkDelete(before.map((s) => s.id));
                onInkHistoryPush?.({ kind: 'delete', strokes: before });
                setLassoSelectedIds(new Set());
              }}
              className="rounded px-1.5 py-0.5 text-rose-700 hover:bg-rose-500/15"
            >
              删
            </button>
            <button
              type="button"
              onClick={() => setLassoSelectedIds(new Set())}
              className="rounded px-1 py-0.5 text-[var(--text-secondary)] hover:bg-stone-500/15"
            >
              ✕
            </button>
          </div>
        </div>
      )}
    </div>
  );
};
