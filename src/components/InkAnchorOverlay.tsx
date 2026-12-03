import React, { useRef, useState, useCallback, useEffect, memo } from 'react';
import getStroke from 'perfect-freehand';
import { db } from '@/db/database';
import type { InkLayerRole, InkPoint, InkStroke, InkToolType } from '@/types/ink';

export interface ActiveInkConfig {
  enabled: boolean;
  tool: InkToolType;
  color: string;
  size: number;
  allowTouchOrMouseDraw: boolean; // False by default on iPad: Apple Pencil = draw, Finger = scroll/tap
  scribbleToErase: boolean;       // Zig-zag scribble 3+ times over ink to erase (Apple Notes style)
  showExamLayer: boolean;
  showReviewLayer: boolean;
}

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

function renderStrokePath(
  points: InkPoint[],
  width: number,
  height: number,
  tool: InkToolType,
  size: number,
  isStraightLine?: boolean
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
        y2: first.y * height,
        strokeWidth: tool === 'highlighter' ? size * 3.4 : size,
      },
    };
  }

  const pixelPts = points.map((p) => [p.x * width, p.y * height, p.pressure]);
  const outline = getStroke(pixelPts, {
    size: tool === 'highlighter' ? size * 3.2 : size,
    thinning: tool === 'highlighter' ? 0.05 : 0.45,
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
}>(({ strokes, width, height }) => {
  return (
    <svg
      width={width}
      height={height}
      viewBox={`0 0 ${width} ${height}`}
      className="pointer-events-none absolute inset-0 z-10 h-full w-full overflow-visible"
    >
      {strokes.map((s) => {
        const r = renderStrokePath(s.points, width, height, s.tool, s.size, s.isStraightLine);
        const opacity = s.tool === 'highlighter' ? 0.34 : 0.92;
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
  className = '',
  children,
}) => {
  const containerRef = useRef<HTMLDivElement>(null);
  const [livePoints, setLivePoints] = useState<InkPoint[] | null>(null);
  const livePointsRef = useRef<InkPoint[] | null>(null);
  const [boxSize, setBoxSize] = useState<{ w: number; h: number }>({ w: 600, h: 400 });
  const activePointerId = useRef<number | null>(null);
  const lastErasedIdsRef = useRef<Set<string>>(new Set());

  useEffect(() => {
    const el = containerRef.current;
    if (!el) return;
    const update = () => {
      const r = el.getBoundingClientRect();
      if (r.width > 0 && r.height > 0) {
        setBoxSize((prev) =>
          Math.abs(prev.w - r.width) < 1 && Math.abs(prev.h - r.height) < 1
            ? prev
            : { w: r.width, h: r.height }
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
      const hitIds: string[] = [];
      for (const s of strokes) {
        if (s.layer !== currentLayer) continue;
        if (lastErasedIdsRef.current.has(s.id)) continue;
        for (const pt of s.points) {
          const dx = (pt.x - nx) * boxSize.w;
          const dy = (pt.y - ny) * boxSize.h;
          if (Math.hypot(dx, dy) < 20) {
            hitIds.push(s.id);
            lastErasedIdsRef.current.add(s.id);
            break;
          }
        }
      }
      if (hitIds.length > 0) {
        await db.inkStrokes.bulkDelete(hitIds);
      }
    },
    [strokes, currentLayer, boxSize.w, boxSize.h]
  );

  const handlePointerDownCapture = useCallback(
    (e: React.PointerEvent<HTMLDivElement>) => {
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

      const rect = el.getBoundingClientRect();
      const nx = Math.max(0, Math.min(1, (e.clientX - rect.left) / rect.width));
      const ny = Math.max(0, Math.min(1, (e.clientY - rect.top) / rect.height));
      const pressure = e.pointerType === 'pen' ? Math.max(0.15, e.pressure || 0.5) : 0.5;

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
    [shouldInterceptPointer, inkConfig.tool, eraseAtNormalizedPoint]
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

      if (inkConfig.tool === 'eraser' || e.buttons === 32) {
        void eraseAtNormalizedPoint(nx, ny);
        return;
      }

      const prev = livePointsRef.current || [];
      const next = [...prev, { x: nx, y: ny, pressure }];
      livePointsRef.current = next;
      setLivePoints(next);
    },
    [inkConfig.tool, eraseAtNormalizedPoint]
  );

  const finishPointerStroke = useCallback(
    async (e: React.PointerEvent<HTMLDivElement>) => {
      if (activePointerId.current !== e.pointerId) return;
      activePointerId.current = null;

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

      const pts = livePointsRef.current;
      livePointsRef.current = null;
      setLivePoints(null);

      if (!pts || pts.length < 2) {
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
          await db.inkStrokes.bulkDelete(erasedIds);
          onScribbleErased?.(erasedIds.length);
          return;
        }
      }

      let isStraightLine = false;
      let finalPoints = pts;
      if (inkConfig.tool === 'highlighter' && pts.length >= 3) {
        const first = pts[0];
        const last = pts[pts.length - 1];
        const dxPx = Math.abs(last.x - first.x) * boxSize.w;
        const maxDyPx = Math.max(...pts.map((p) => Math.abs(p.y - first.y) * boxSize.h));
        if (dxPx > 32 && maxDyPx < 18) {
          isStraightLine = true;
          const avgY = (first.y + last.y) / 2;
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
    },
    [inkConfig, boxSize, paperId, sectionId, anchorId, round, currentLayer, strokes, onScribbleErased]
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
    livePoints && livePoints.length >= 2
      ? renderStrokePath(livePoints, boxSize.w, boxSize.h, inkConfig.tool, inkConfig.size)
      : null;

  return (
    <div
      ref={containerRef}
      onPointerDownCapture={handlePointerDownCapture}
      onPointerMove={handlePointerMove}
      onPointerUp={finishPointerStroke}
      onPointerCancel={finishPointerStroke}
      style={{
        touchAction: inkConfig.allowTouchOrMouseDraw && inkConfig.enabled ? 'none' : 'pan-y',
        WebkitUserSelect: 'none',
        WebkitTouchCallout: 'none',
      }}
      className={`relative select-none ${className}`}
    >
      {children}

      <StaticStrokesSvg strokes={visibleStrokes} width={boxSize.w} height={boxSize.h} />

      {liveRendered?.pathD && (
        <svg
          width={boxSize.w}
          height={boxSize.h}
          viewBox={`0 0 ${boxSize.w} ${boxSize.h}`}
          className="pointer-events-none absolute inset-0 z-20 h-full w-full overflow-visible"
        >
          <path
            d={liveRendered.pathD}
            fill={inkConfig.color}
            opacity={inkConfig.tool === 'highlighter' ? 0.34 : 0.92}
          />
        </svg>
      )}
    </div>
  );
};
