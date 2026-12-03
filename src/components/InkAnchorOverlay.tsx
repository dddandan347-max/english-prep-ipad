import React, { useRef, useState, useCallback } from 'react';
import getStroke from 'perfect-freehand';
import { db } from '@/db/database';
import type { InkLayerRole, InkPoint, InkStroke, InkToolType } from '@/types/ink';

export interface ActiveInkConfig {
  enabled: boolean;
  tool: InkToolType;
  color: string;
  size: number;
  allowTouchOrMouseDraw: boolean; // False by default on iPad (strictly Apple Pencil = draw, Finger = scroll/tap word)
  showExamLayer: boolean;
  showReviewLayer: boolean;
}

interface InkAnchorOverlayProps {
  paperId: string;
  sectionId: string;
  anchorId: string;
  round: number;
  currentLayer: InkLayerRole;
  inkConfig: ActiveInkConfig;
  strokes: InkStroke[];
  className?: string;
  children: React.ReactNode;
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
): { pathD?: string; lineCoords?: { x1: number; y1: number; x2: number; y2: number; strokeWidth: number } } {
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

export const InkAnchorOverlay: React.FC<InkAnchorOverlayProps> = ({
  paperId,
  sectionId,
  anchorId,
  round,
  currentLayer,
  inkConfig,
  strokes,
  className = '',
  children,
}) => {
  const containerRef = useRef<HTMLDivElement>(null);
  const [livePoints, setLivePoints] = useState<InkPoint[] | null>(null);
  const [boxSize, setBoxSize] = useState<{ w: number; h: number }>({ w: 600, h: 160 });
  const activePointerId = useRef<number | null>(null);

  React.useEffect(() => {
    const el = containerRef.current;
    if (!el) return;
    const update = () => {
      const r = el.getBoundingClientRect();
      if (r.width > 0 && r.height > 0) {
        setBoxSize({ w: r.width, h: r.height });
      }
    };
    update();
    const ro = new ResizeObserver(update);
    ro.observe(el);
    return () => ro.disconnect();
  }, []);

  const shouldInterceptPointer = useCallback(
    (e: React.PointerEvent<HTMLDivElement>) => {
      if (!inkConfig.enabled) return false;
      // Native Palm Rejection: Apple Pencil ('pen') ALWAYS writes immediately!
      if (e.pointerType === 'pen') return true;
      // Optional toggle for mouse testing on Windows or finger drawing mode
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
        // Protect exam layer marks during review unless user is in exam layer
        if (s.layer !== currentLayer) continue;
        for (const pt of s.points) {
          const dx = (pt.x - nx) * boxSize.w;
          const dy = (pt.y - ny) * boxSize.h;
          if (Math.hypot(dx, dy) < 18) {
            hitIds.push(s.id);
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

      e.preventDefault();
      e.stopPropagation();
      el.setPointerCapture(e.pointerId);
      activePointerId.current = e.pointerId;

      const rect = el.getBoundingClientRect();
      const nx = Math.max(0, Math.min(1, (e.clientX - rect.left) / rect.width));
      const ny = Math.max(0, Math.min(1, (e.clientY - rect.top) / rect.height));
      const pressure = e.pointerType === 'pen' ? Math.max(0.15, e.pressure || 0.5) : 0.5;

      // Support Apple Pencil barrel eraser button (button === 5) or explicit eraser tool
      if (inkConfig.tool === 'eraser' || e.button === 5) {
        void eraseAtNormalizedPoint(nx, ny);
        setLivePoints([]);
        return;
      }

      setLivePoints([{ x: nx, y: ny, pressure }]);
    },
    [shouldInterceptPointer, inkConfig.tool, eraseAtNormalizedPoint]
  );

  const handlePointerMove = useCallback(
    (e: React.PointerEvent<HTMLDivElement>) => {
      if (activePointerId.current !== e.pointerId) return;
      const el = containerRef.current;
      if (!el) return;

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

      setLivePoints((prev) => (prev ? [...prev, { x: nx, y: ny, pressure }] : [{ x: nx, y: ny, pressure }]));
    },
    [inkConfig.tool, eraseAtNormalizedPoint]
  );

  const finishPointerStroke = useCallback(
    async (e: React.PointerEvent<HTMLDivElement>) => {
      if (activePointerId.current !== e.pointerId) return;
      activePointerId.current = null;
      const el = containerRef.current;
      if (el?.hasPointerCapture(e.pointerId)) {
        el.releasePointerCapture(e.pointerId);
      }

      if (!livePoints || livePoints.length < 2) {
        setLivePoints(null);
        return;
      }

      // Auto straight-line snap for horizontal highlighter strokes across reading lines
      let isStraightLine = false;
      let finalPoints = livePoints;
      if (inkConfig.tool === 'highlighter' && livePoints.length >= 3) {
        const first = livePoints[0];
        const last = livePoints[livePoints.length - 1];
        const dxPx = Math.abs(last.x - first.x) * boxSize.w;
        const maxDyPx = Math.max(...livePoints.map((p) => Math.abs(p.y - first.y) * boxSize.h));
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

      setLivePoints(null);
      await db.inkStrokes.put(newStroke);
    },
    [livePoints, inkConfig, boxSize, paperId, sectionId, anchorId, round, currentLayer]
  );

  const visibleStrokes = strokes.filter((s) => {
    if (s.layer === 'exam' && !inkConfig.showExamLayer) return false;
    if (s.layer === 'review' && !inkConfig.showReviewLayer) return false;
    return true;
  });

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
      }}
      className={`relative ${className}`}
    >
      {children}

      <svg
        width={boxSize.w}
        height={boxSize.h}
        viewBox={`0 0 ${boxSize.w} ${boxSize.h}`}
        className="pointer-events-none absolute inset-0 z-10 h-full w-full overflow-visible"
      >
        {visibleStrokes.map((s) => {
          const r = renderStrokePath(s.points, boxSize.w, boxSize.h, s.tool, s.size, s.isStraightLine);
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

        {liveRendered?.pathD && (
          <path
            d={liveRendered.pathD}
            fill={inkConfig.color}
            opacity={inkConfig.tool === 'highlighter' ? 0.34 : 0.92}
          />
        )}
      </svg>
    </div>
  );
};
