import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  Bot,
  ChevronLeft,
  ChevronRight,
  Columns2,
  Eraser,
  Eye,
  EyeOff,
  FilePlus2,
  Grid,
  Hand,
  Highlighter,
  Lasso,
  Maximize2,
  Minimize2,
  MoveVertical,
  PenTool,
  Play,
  Redo2,
  Shapes,
  Trash2,
  Undo2,
  ZoomIn,
  ZoomOut,
} from 'lucide-react';
import type { InkStroke } from '@/types/ink';
import { vaultAssetUrl } from '@/services/vaultService';
import {
  clampScratchpadHeight,
  clampScratchpadZoom,
  computePinchAnchorScroll,
  computeResponsivePaperSize,
  detectMaxScratchpadPage,
  getScratchpadAnchorId,
  loadScratchpadHeight,
  loadScratchpadTemplate,
  PAPER_BASE_H,
  PAPER_BASE_W,
  renderStrokesToPngDataUrl,
  savePencilOnlyPreference,
  saveScratchpadHeight,
  saveScratchpadTemplate,
  SCRATCHPAD_DEFAULT_HEIGHT,
  SCRATCHPAD_MAX_ZOOM,
  SCRATCHPAD_MIN_ZOOM,
  SCRATCHPAD_TEMPLATES,
  SCRATCHPAD_ZOOM_STEP,
  stepScratchpadZoom,
  type ScratchpadTemplate,
} from '@/services/scratchpadHelpers';
import { InkAnchorOverlay, type ActiveInkConfig, type InkHistoryAction } from './InkAnchorOverlay';

interface ZoomableScratchpadProps {
  paperId: string;
  sectionId: string;
  round: number;
  mode: 'practice' | 'review';
  questionTitle: string;
  questionImages: string[];
  inkConfig: ActiveInkConfig;
  onChangeInkConfig: React.Dispatch<React.SetStateAction<ActiveInkConfig>>;
  allRoundStrokes: InkStroke[];
  prevRoundStrokes: InkStroke[];
  showPrevInk: boolean;
  onTogglePrevInk: () => void;
  onInkHistoryPush: (action: InkHistoryAction) => void;
  onClearPageStrokes: (anchorId: string, strokes: InkStroke[]) => Promise<void>;
  canUndo?: boolean;
  canRedo?: boolean;
  onUndo?: () => void;
  onRedo?: () => void;
  onDiagnoseScratchpad?: (pngDataUrl: string) => void;
  diagnosing?: boolean;
  externalAddPageSignal?: number;
  externalToggleFullscreenSignal?: number;
  externalClearDraftSignal?: number;
  onPencilToggleAction?: () => void;
}

const PEN_COLOR_PRESETS = [
  { color: '#1e293b', label: '墨黑', swatch: '#1e293b' },
  { color: '#2563eb', label: '经典蓝', swatch: '#2563eb' },
  { color: '#dc2626', label: '批改红', swatch: '#dc2626' },
  { color: '#059669', label: '翠绿', swatch: '#059669' },
] as const;

const PEN_SIZE_PRESETS = [
  { size: 2.0, label: '细', dotPx: 4 },
  { size: 3.2, label: '中', dotPx: 6 },
  { size: 5.0, label: '粗', dotPx: 8 },
] as const;

const TEMPLATE_STYLE: Record<ScratchpadTemplate, React.CSSProperties> = {
  dot: {
    backgroundImage: 'radial-gradient(rgba(120, 113, 108, 0.36) 1.05px, transparent 1.05px)',
    backgroundSize: '20px 20px',
  },
  grid: {
    backgroundImage:
      'linear-gradient(to right, rgba(120, 113, 108, 0.16) 1px, transparent 1px), linear-gradient(to bottom, rgba(120, 113, 108, 0.16) 1px, transparent 1px)',
    backgroundSize: '24px 24px',
  },
  lined: {
    backgroundImage: 'linear-gradient(to bottom, rgba(120, 113, 108, 0.22) 1px, transparent 1px)',
    backgroundSize: '100% 30px',
  },
  axes: {
    backgroundImage:
      'linear-gradient(to right, rgba(120, 113, 108, 0.13) 1px, transparent 1px), linear-gradient(to bottom, rgba(120, 113, 108, 0.13) 1px, transparent 1px)',
    backgroundSize: '22px 22px',
  },
  blank: {},
};

function isSameColor(a: string, b: string): boolean {
  const norm = (c: string) => {
    const low = c.toLowerCase();
    if (low === '#1d4ed8') return '#2563eb';
    return low;
  };
  return norm(a) === norm(b);
}

export const ZoomableScratchpad: React.FC<ZoomableScratchpadProps> = ({
  paperId,
  sectionId,
  round,
  mode,
  questionTitle,
  questionImages,
  inkConfig,
  onChangeInkConfig,
  allRoundStrokes,
  prevRoundStrokes,
  showPrevInk,
  onTogglePrevInk,
  onInkHistoryPush,
  onClearPageStrokes,
  canUndo = false,
  canRedo = false,
  onUndo,
  onRedo,
  onDiagnoseScratchpad,
  diagnosing = false,
  externalAddPageSignal = 0,
  externalToggleFullscreenSignal = 0,
  externalClearDraftSignal = 0,
  onPencilToggleAction,
}) => {
  const viewportRef = useRef<HTMLDivElement | null>(null);
  const [zoom, setZoom] = useState(1);
  const [viewportHeight, setViewportHeight] = useState<number>(() => loadScratchpadHeight());
  const [resizingHeight, setResizingHeight] = useState(false);
  const [viewportWidth, setViewportWidth] = useState<number>(PAPER_BASE_W);

  const [fullscreen, setFullscreen] = useState(false);
  const [showFsQuestion, setShowFsQuestion] = useState(false);
  const [page, setPage] = useState(1);
  const [extraPages, setExtraPages] = useState(1);
  const [template, setTemplate] = useState<ScratchpadTemplate>(() => loadScratchpadTemplate());
  const [shapeSnap, setShapeSnap] = useState(false);
  const [splitCompare, setSplitCompare] = useState(false);
  const [replayCount, setReplayCount] = useState<number | null>(null);

  const zoomRef = useRef(zoom);
  zoomRef.current = zoom;
  const pinchStateRef = useRef<{ dist: number; zoom: number } | null>(null);
  const resizeDragRef = useRef<{ startY: number; startH: number } | null>(null);

  useEffect(() => {
    setPage(1);
    setExtraPages(1);
    setReplayCount(null);
  }, [sectionId]);

  // Measure actual container width so 100% zoom always spans edge-to-edge cleanly
  useEffect(() => {
    const vp = viewportRef.current;
    if (!vp) return;
    const measure = () => {
      const avail = Math.floor(vp.clientWidth - 2);
      if (avail > 0) {
        setViewportWidth((prev) => (Math.abs(prev - avail) < 2 ? prev : avail));
      }
    };
    measure();
    const ro = new ResizeObserver(measure);
    ro.observe(vp);
    return () => ro.disconnect();
  }, [fullscreen, splitCompare]);

  // Esc exits fullscreen drafting mode
  useEffect(() => {
    if (!fullscreen) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        setFullscreen(false);
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [fullscreen]);

  const paperSize = useMemo(
    () =>
      computeResponsivePaperSize(
        splitCompare && mode === 'review' ? Math.max(640, viewportWidth) : viewportWidth
      ),
    [viewportWidth, splitCompare, mode]
  );

  const maxSavedPage = useMemo(
    () => detectMaxScratchpadPage(allRoundStrokes.map((s) => s.anchorId)),
    [allRoundStrokes]
  );
  const totalPages = Math.max(1, maxSavedPage, extraPages);
  const activePage = Math.min(page, totalPages);
  const currentAnchorId = getScratchpadAnchorId(activePage);

  const pageStrokes = useMemo(
    () => allRoundStrokes.filter((s) => s.anchorId === currentAnchorId),
    [allRoundStrokes, currentAnchorId]
  );

  const prevPageStrokes = useMemo(
    () =>
      prevRoundStrokes
        .filter((s) => s.anchorId === currentAnchorId)
        .sort((a, b) => a.createdAt - b.createdAt),
    [prevRoundStrokes, currentAnchorId]
  );

  const visiblePrevForReplay = useMemo(() => {
    if (replayCount === null) return prevPageStrokes;
    return prevPageStrokes.slice(0, replayCount);
  }, [prevPageStrokes, replayCount]);

  useEffect(() => {
    if (replayCount === null) return;
    if (replayCount >= prevPageStrokes.length) return;
    const id = window.setTimeout(() => {
      setReplayCount((c) => (c === null ? null : Math.min(prevPageStrokes.length, c + 1)));
    }, 320);
    return () => window.clearTimeout(id);
  }, [replayCount, prevPageStrokes.length]);

  const combinedStrokes = useMemo(() => {
    if ((!showPrevInk && replayCount === null) || mode !== 'review' || !prevPageStrokes.length) {
      return pageStrokes;
    }
    const source = replayCount !== null ? visiblePrevForReplay : prevPageStrokes;
    const ghosted = source.map((s) => ({
      ...s,
      color: '#9ca3af',
      layer: 'review' as const,
    }));
    return [...ghosted, ...pageStrokes];
  }, [pageStrokes, prevPageStrokes, visiblePrevForReplay, showPrevInk, replayCount, mode]);

  const applyZoomAnchored = useCallback(
    (targetZoom: number, focalClientX?: number, focalClientY?: number) => {
      const clamped = clampScratchpadZoom(targetZoom);
      const vp = viewportRef.current;
      if (!vp) {
        setZoom(clamped);
        return;
      }
      const rect = vp.getBoundingClientRect();
      const focalX = focalClientX !== undefined ? focalClientX - rect.left : vp.clientWidth / 2;
      const focalY = focalClientY !== undefined ? focalClientY - rect.top : vp.clientHeight / 2;
      const nextScroll = computePinchAnchorScroll({
        oldZoom: zoomRef.current,
        newZoom: clamped,
        scrollLeft: vp.scrollLeft,
        scrollTop: vp.scrollTop,
        focalX,
        focalY,
      });
      zoomRef.current = clamped;
      setZoom(clamped);
      window.requestAnimationFrame(() => {
        if (!viewportRef.current) return;
        viewportRef.current.scrollLeft = nextScroll.scrollLeft;
        viewportRef.current.scrollTop = nextScroll.scrollTop;
      });
    },
    []
  );

  const handleFitWidth = useCallback(() => {
    const vp = viewportRef.current;
    if (!vp) {
      setZoom(1);
      return;
    }
    const available = Math.max(320, vp.clientWidth - 2);
    const targetZoom = available >= paperSize.width ? 1 : available / paperSize.width;
    applyZoomAnchored(targetZoom);
    window.requestAnimationFrame(() => {
      if (viewportRef.current) viewportRef.current.scrollLeft = 0;
    });
  }, [applyZoomAnchored, paperSize.width]);

  useEffect(() => {
    const vp = viewportRef.current;
    if (!vp) return;

    const getPinchMetrics = (touches: TouchList) => {
      const a = touches[0];
      const b = touches[1];
      return {
        dist: Math.hypot(b.clientX - a.clientX, b.clientY - a.clientY),
        midX: (a.clientX + b.clientX) / 2,
        midY: (a.clientY + b.clientY) / 2,
      };
    };

    const isStylusInvolved = (touches: TouchList) =>
      Array.from(touches).some((t) => (t as Touch & { touchType?: string }).touchType === 'stylus');

    const onTouchStart = (e: TouchEvent) => {
      if (e.touches.length === 2 && !isStylusInvolved(e.touches)) {
        const { dist } = getPinchMetrics(e.touches);
        if (dist > 10) {
          pinchStateRef.current = { dist, zoom: zoomRef.current };
        }
      }
    };

    const onTouchMove = (e: TouchEvent) => {
      if (e.touches.length === 2 && pinchStateRef.current && !isStylusInvolved(e.touches)) {
        e.preventDefault();
        const { dist, midX, midY } = getPinchMetrics(e.touches);
        if (dist > 10 && pinchStateRef.current.dist > 10) {
          const nextZoom = pinchStateRef.current.zoom * (dist / pinchStateRef.current.dist);
          applyZoomAnchored(nextZoom, midX, midY);
        }
      }
    };

    const onTouchEnd = (e: TouchEvent) => {
      if (e.touches.length < 2) {
        pinchStateRef.current = null;
      }
    };

    const onWheel = (e: WheelEvent) => {
      if (e.ctrlKey || e.metaKey) {
        e.preventDefault();
        const factor = e.deltaY < 0 ? 1.08 : 0.92;
        applyZoomAnchored(zoomRef.current * factor, e.clientX, e.clientY);
      }
    };

    vp.addEventListener('touchstart', onTouchStart, { passive: true });
    vp.addEventListener('touchmove', onTouchMove, { passive: false });
    vp.addEventListener('touchend', onTouchEnd, { passive: true });
    vp.addEventListener('touchcancel', onTouchEnd, { passive: true });
    vp.addEventListener('wheel', onWheel, { passive: false });
    return () => {
      vp.removeEventListener('touchstart', onTouchStart);
      vp.removeEventListener('touchmove', onTouchMove);
      vp.removeEventListener('touchend', onTouchEnd);
      vp.removeEventListener('touchcancel', onTouchEnd);
      vp.removeEventListener('wheel', onWheel);
    };
  }, [applyZoomAnchored, fullscreen]);

  // Drag resize handle at bottom of scratchpad viewport
  useEffect(() => {
    if (!resizingHeight) return;
    let latestHeight = viewportHeight;
    const onMove = (e: PointerEvent) => {
      if (!resizeDragRef.current) return;
      const dy = e.clientY - resizeDragRef.current.startY;
      latestHeight = clampScratchpadHeight(resizeDragRef.current.startH + dy);
      setViewportHeight(latestHeight);
    };
    const onUp = () => {
      resizeDragRef.current = null;
      setResizingHeight(false);
      saveScratchpadHeight(latestHeight);
    };
    window.addEventListener('pointermove', onMove);
    window.addEventListener('pointerup', onUp);
    window.addEventListener('pointercancel', onUp);
    return () => {
      window.removeEventListener('pointermove', onMove);
      window.removeEventListener('pointerup', onUp);
      window.removeEventListener('pointercancel', onUp);
    };
  }, [resizingHeight, viewportHeight]);

  const pencilOnly = !inkConfig.allowTouchOrMouseDraw;
  const togglePencilOnly = () => {
    const nextPencilOnly = !pencilOnly;
    savePencilOnlyPreference(nextPencilOnly);
    onChangeInkConfig((c) => ({ ...c, enabled: true, allowTouchOrMouseDraw: !nextPencilOnly }));
  };

  const handleAddBlankSheet = useCallback(() => {
    const nextTotal = totalPages + 1;
    setExtraPages(nextTotal);
    setPage(nextTotal);
    if (viewportRef.current) {
      viewportRef.current.scrollTop = 0;
      viewportRef.current.scrollLeft = 0;
    }
  }, [totalPages]);

  const lastAddSignalRef = useRef(externalAddPageSignal);
  useEffect(() => {
    if (externalAddPageSignal !== lastAddSignalRef.current) {
      lastAddSignalRef.current = externalAddPageSignal;
      if (externalAddPageSignal > 0) handleAddBlankSheet();
    }
  }, [externalAddPageSignal, handleAddBlankSheet]);

  const lastFsSignalRef = useRef(externalToggleFullscreenSignal);
  useEffect(() => {
    if (externalToggleFullscreenSignal !== lastFsSignalRef.current) {
      lastFsSignalRef.current = externalToggleFullscreenSignal;
      if (externalToggleFullscreenSignal > 0) setFullscreen((v) => !v);
    }
  }, [externalToggleFullscreenSignal]);

  const lastClearSignalRef = useRef(externalClearDraftSignal);
  useEffect(() => {
    if (externalClearDraftSignal !== lastClearSignalRef.current) {
      lastClearSignalRef.current = externalClearDraftSignal;
      if (externalClearDraftSignal > 0 && pageStrokes.length > 0) {
        void onClearPageStrokes(currentAnchorId, pageStrokes);
      }
    }
  }, [externalClearDraftSignal, pageStrokes, currentAnchorId, onClearPageStrokes]);

  const cycleTemplate = () => {
    const idx = SCRATCHPAD_TEMPLATES.findIndex((t) => t.key === template);
    const next = SCRATCHPAD_TEMPLATES[(idx + 1) % SCRATCHPAD_TEMPLATES.length].key;
    setTemplate(next);
    saveScratchpadTemplate(next);
  };

  const isTall = viewportHeight >= 600;
  const toggleTallMode = () => {
    const next = isTall ? SCRATCHPAD_DEFAULT_HEIGHT : 680;
    setViewportHeight(next);
    saveScratchpadHeight(next);
  };

  const activeTemplateLabel = SCRATCHPAD_TEMPLATES.find((t) => t.key === template)?.label || '点阵';
  const scaledW = Math.round(paperSize.width * zoom);
  const scaledH = Math.round(paperSize.height * zoom);

  const outerClass = fullscreen
    ? 'fixed inset-0 z-50 flex flex-col bg-[var(--bg-panel)] p-3 sm:p-4'
    : 'ui-card rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-panel)] p-2.5 sm:p-3';

  return (
    <div data-testid="scratchpad-container" className={outerClass}>
      {/* Unified Compact Scratchpad Toolbar */}
      <div
        data-testid="scratchpad-toolbar"
        className="mb-2 flex flex-wrap items-center justify-between gap-1.5 text-xs"
      >
        <div className="flex flex-wrap items-center gap-1.5">
          <span className="inline-flex items-center gap-1 font-extrabold text-[var(--text-primary)]">
            <PenTool className="h-3.5 w-3.5 text-indigo-600 dark:text-indigo-300" />
            <span>
              草稿纸
              {mode === 'review' ? `（第${round}轮）` : ''}
            </span>
          </span>

          {/* Direct Pen Colors + Stroke Widths + Highlighter + Eraser + Lasso + Undo/Redo */}
          <div className="inline-flex flex-wrap items-center gap-0.5 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-card)]/90 px-1 py-0.5">
            {PEN_COLOR_PRESETS.map((preset) => {
              const active =
                inkConfig.enabled &&
                inkConfig.tool === 'pen' &&
                isSameColor(inkConfig.color, preset.color);
              return (
                <button
                  key={preset.color}
                  type="button"
                  data-testid={`scratchpad-color-${preset.label}`}
                  title={preset.label}
                  onClick={() =>
                    onChangeInkConfig((c) => ({
                      ...c,
                      enabled: true,
                      tool: 'pen',
                      color: preset.color,
                    }))
                  }
                  className={`ui-press flex h-6 w-6 items-center justify-center rounded-lg transition-all ${
                    active
                      ? 'bg-indigo-600/15 ring-2 ring-indigo-500'
                      : 'hover:bg-[var(--bg-panel)]'
                  }`}
                >
                  <span
                    className="h-3 w-3 rounded-full border border-black/15"
                    style={{ backgroundColor: preset.swatch }}
                  />
                </button>
              );
            })}

            <span aria-hidden="true" className="mx-0.5 h-4 w-px bg-[var(--border-subtle)]" />

            {PEN_SIZE_PRESETS.map((sp) => {
              const active = Math.abs(inkConfig.size - sp.size) < 0.7;
              return (
                <button
                  key={sp.label}
                  type="button"
                  title={`笔粗：${sp.label}`}
                  onClick={() =>
                    onChangeInkConfig((c) => ({
                      ...c,
                      enabled: true,
                      size: sp.size,
                    }))
                  }
                  className={`ui-press flex h-6 w-6 items-center justify-center rounded-lg ${
                    active
                      ? 'bg-indigo-600/15 text-indigo-700 ring-1 ring-indigo-500/50 dark:text-indigo-200'
                      : 'text-[var(--text-secondary)] hover:bg-[var(--bg-panel)]'
                  }`}
                >
                  <span
                    className="rounded-full bg-current"
                    style={{ width: `${sp.dotPx}px`, height: `${sp.dotPx}px` }}
                  />
                </button>
              );
            })}

            <span aria-hidden="true" className="mx-0.5 h-4 w-px bg-[var(--border-subtle)]" />

            <button
              type="button"
              title="荧光笔"
              onClick={() =>
                onChangeInkConfig((c) => ({
                  ...c,
                  enabled: true,
                  tool: 'highlighter',
                  color: '#facc15',
                }))
              }
              className={`ui-press flex h-6 w-6 items-center justify-center rounded-lg ${
                inkConfig.enabled && inkConfig.tool === 'highlighter'
                  ? 'bg-amber-400/30 text-amber-800 ring-1 ring-amber-500 dark:text-amber-200'
                  : 'text-amber-600 hover:bg-[var(--bg-panel)]'
              }`}
            >
              <Highlighter className="h-3.5 w-3.5" />
            </button>

            <button
              type="button"
              data-testid="scratchpad-tool-eraser"
              title="橡皮擦"
              onClick={() =>
                onChangeInkConfig((c) => ({
                  ...c,
                  enabled: true,
                  tool: c.tool === 'eraser' ? 'pen' : 'eraser',
                }))
              }
              className={`ui-press flex h-6 w-6 items-center justify-center rounded-lg ${
                inkConfig.enabled && inkConfig.tool === 'eraser'
                  ? 'bg-rose-500/20 text-rose-700 ring-1 ring-rose-500 dark:text-rose-300'
                  : 'text-[var(--text-secondary)] hover:bg-[var(--bg-panel)]'
              }`}
            >
              <Eraser className="h-3.5 w-3.5" />
            </button>

            <button
              type="button"
              data-testid="scratchpad-tool-lasso"
              title="套索圈选并拖动调整草稿布局"
              onClick={() =>
                onChangeInkConfig((c) => ({
                  ...c,
                  enabled: true,
                  tool: c.tool === 'lasso' ? 'pen' : 'lasso',
                }))
              }
              className={`ui-press flex h-6 w-6 items-center justify-center rounded-lg ${
                inkConfig.enabled && inkConfig.tool === 'lasso'
                  ? 'bg-indigo-600/20 text-indigo-700 ring-1 ring-indigo-500 dark:text-indigo-200'
                  : 'text-[var(--text-secondary)] hover:bg-[var(--bg-panel)]'
              }`}
            >
              <Lasso className="h-3.5 w-3.5" />
            </button>

            {(onUndo || onRedo) && (
              <>
                <span aria-hidden="true" className="mx-0.5 h-4 w-px bg-[var(--border-subtle)]" />
                {onUndo && (
                  <button
                    type="button"
                    data-testid="scratchpad-undo-btn"
                    disabled={!canUndo}
                    title="撤销上一笔 (Ctrl/Cmd+Z)"
                    onClick={onUndo}
                    className="ui-press flex h-6 w-6 items-center justify-center rounded-lg text-[var(--text-primary)] hover:bg-[var(--bg-panel)] disabled:opacity-35"
                  >
                    <Undo2 className="h-3.5 w-3.5" />
                  </button>
                )}
                {onRedo && (
                  <button
                    type="button"
                    data-testid="scratchpad-redo-btn"
                    disabled={!canRedo}
                    title="重做 (Ctrl/Cmd+Shift+Z)"
                    onClick={onRedo}
                    className="ui-press flex h-6 w-6 items-center justify-center rounded-lg text-[var(--text-primary)] hover:bg-[var(--bg-panel)] disabled:opacity-35"
                  >
                    <Redo2 className="h-3.5 w-3.5" />
                  </button>
                )}
              </>
            )}
          </div>

          <button
            type="button"
            onClick={togglePencilOnly}
            title={
              pencilOnly
                ? '已开启「仅 Apple Pencil 书写」：手掌/手指可自由拖拽平移与捏合缩放，绝不误触'
                : '当前允许手指/鼠标书写：点击切回「仅笔书写」防手掌误触'
            }
            className={`ui-press inline-flex h-7 items-center gap-1 rounded-lg px-2 text-[11px] font-bold transition-colors ${
              pencilOnly
                ? 'bg-indigo-600 text-white shadow-2xs'
                : 'border border-amber-500/45 bg-amber-500/15 text-amber-800 dark:text-amber-200'
            }`}
          >
            {pencilOnly ? <PenTool className="h-3 w-3" /> : <Hand className="h-3 w-3" />}
            <span>{pencilOnly ? '仅笔' : '笔+手'}</span>
          </button>

          <button
            type="button"
            data-testid="scratchpad-template-btn"
            onClick={cycleTemplate}
            title="切换草稿底纹（点阵 / 方格 / 横线 / 坐标轴 / 空白）"
            className="ui-press inline-flex h-7 items-center gap-1 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-card)] px-2 text-[11px] font-semibold hover:border-indigo-500"
          >
            <Grid className="h-3 w-3" />
            <span>底纹:{activeTemplateLabel}</span>
          </button>

          <button
            type="button"
            onClick={() => setShapeSnap((v) => !v)}
            title="绘制直线、圆、直角坐标轴后自动规整吸附"
            className={`ui-press inline-flex h-7 items-center gap-1 rounded-lg px-2 text-[11px] font-semibold ${
              shapeSnap
                ? 'bg-emerald-600 text-white'
                : 'border border-[var(--border-subtle)] bg-[var(--bg-card)] hover:border-indigo-500'
            }`}
          >
            <Shapes className="h-3 w-3" />
            <span className="hidden sm:inline">{shapeSnap ? '规整:开' : '规整'}</span>
          </button>

          {/* Zoom Controls */}
          <div className="inline-flex h-7 items-center rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-card)] p-0.5 text-[11px]">
            <button
              type="button"
              disabled={zoom <= SCRATCHPAD_MIN_ZOOM}
              onClick={() => applyZoomAnchored(stepScratchpadZoom(zoom, -SCRATCHPAD_ZOOM_STEP))}
              title="缩小画布"
              className="rounded px-1.5 py-0.5 hover:bg-[var(--bg-panel)] disabled:opacity-40"
            >
              <ZoomOut className="h-3.5 w-3.5" />
            </button>
            <button
              type="button"
              onClick={() => applyZoomAnchored(1)}
              title="重置为 100%"
              className="num-tabular min-w-[40px] px-1 text-center font-mono font-bold hover:text-indigo-600 dark:hover:text-indigo-300"
            >
              {Math.round(zoom * 100)}%
            </button>
            <button
              type="button"
              disabled={zoom >= SCRATCHPAD_MAX_ZOOM}
              onClick={() => applyZoomAnchored(stepScratchpadZoom(zoom, SCRATCHPAD_ZOOM_STEP))}
              title="放大画布"
              className="rounded px-1.5 py-0.5 hover:bg-[var(--bg-panel)] disabled:opacity-40"
            >
              <ZoomIn className="h-3.5 w-3.5" />
            </button>
            <button
              type="button"
              data-testid="scratchpad-fit-btn"
              onClick={handleFitWidth}
              title="铺满当前可用宽度"
              className="border-l border-[var(--border-subtle)] px-1.5 py-0.5 font-semibold hover:text-indigo-600 dark:hover:text-indigo-300"
            >
              满宽
            </button>
          </div>

          {/* Multi-Page Sheet Controls */}
          <div className="inline-flex h-7 items-center rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-card)] p-0.5 text-[11px]">
            <button
              type="button"
              disabled={activePage <= 1}
              onClick={() => setPage((p) => Math.max(1, p - 1))}
              title="上一张草稿纸"
              className="rounded px-1 py-0.5 hover:bg-[var(--bg-panel)] disabled:opacity-35"
            >
              <ChevronLeft className="h-3.5 w-3.5" />
            </button>
            <span className="num-tabular px-1.5 font-mono font-bold">
              {activePage}/{totalPages}页
            </span>
            <button
              type="button"
              disabled={activePage >= totalPages}
              onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
              title="下一张草稿纸"
              className="rounded px-1 py-0.5 hover:bg-[var(--bg-panel)] disabled:opacity-35"
            >
              <ChevronRight className="h-3.5 w-3.5" />
            </button>
            <button
              type="button"
              onClick={handleAddBlankSheet}
              title="新增一页空白演算纸"
              className="inline-flex items-center gap-0.5 border-l border-[var(--border-subtle)] px-1.5 py-0.5 font-bold text-indigo-700 hover:bg-indigo-500/10 dark:text-indigo-300"
            >
              <FilePlus2 className="h-3 w-3" />
              <span>加纸</span>
            </button>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-1.5">
          {onDiagnoseScratchpad && (
            <button
              type="button"
              disabled={diagnosing || pageStrokes.length === 0}
              onClick={() => {
                const png = renderStrokesToPngDataUrl(pageStrokes);
                if (png) onDiagnoseScratchpad(png);
              }}
              title="把当前手写演算步骤发给多模态 AI 逐行批改纠错"
              className="ui-press inline-flex h-7 items-center gap-1 rounded-lg bg-gradient-to-r from-violet-600 to-indigo-600 px-2.5 text-[11px] font-bold text-white shadow-2xs disabled:opacity-40"
            >
              <Bot className="h-3 w-3" />
              <span>{diagnosing ? '批改中…' : 'AI 批改草稿'}</span>
            </button>
          )}

          {fullscreen && questionImages.length > 0 && (
            <button
              type="button"
              onClick={() => setShowFsQuestion((v) => !v)}
              className="ui-press h-7 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-card)] px-2 text-[11px] font-semibold"
            >
              {showFsQuestion ? '收起原题图' : `看原题 (${questionTitle.slice(0, 14)})`}
            </button>
          )}

          {!fullscreen && (
            <button
              type="button"
              data-testid="scratchpad-tall-btn"
              onClick={toggleTallMode}
              title="切换常规高/加高（也可拖拽底部手柄任意调高）"
              className={`ui-press inline-flex h-7 items-center gap-1 rounded-lg px-2 text-[11px] font-semibold ${
                isTall
                  ? 'bg-indigo-600/15 text-indigo-700 ring-1 ring-indigo-500/40 dark:text-indigo-300'
                  : 'border border-[var(--border-subtle)] bg-[var(--bg-card)]'
              }`}
            >
              <MoveVertical className="h-3 w-3" />
              <span>{isTall ? '常规高' : '加高'}</span>
            </button>
          )}

          <button
            type="button"
            onClick={() => setFullscreen((v) => !v)}
            className="ui-press inline-flex h-7 items-center gap-1 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-card)] px-2 text-[11px] font-semibold hover:border-indigo-500"
          >
            {fullscreen ? <Minimize2 className="h-3 w-3" /> : <Maximize2 className="h-3 w-3" />}
            <span>{fullscreen ? '退出全屏' : '全屏'}</span>
          </button>

          {mode === 'review' && (
            <>
              <button
                type="button"
                onClick={onTogglePrevInk}
                className={`ui-press inline-flex h-7 items-center gap-1 rounded-lg px-2 text-[11px] font-semibold ${
                  showPrevInk
                    ? 'bg-amber-600 text-white'
                    : 'border border-[var(--border-subtle)] bg-[var(--bg-card)]'
                }`}
              >
                {showPrevInk ? <Eye className="h-3 w-3" /> : <EyeOff className="h-3 w-3" />}
                <span>{showPrevInk ? '对比中' : '叠层'}</span>
              </button>
              {prevPageStrokes.length > 0 && (
                <>
                  <button
                    type="button"
                    onClick={() => setSplitCompare((v) => !v)}
                    className={`ui-press inline-flex h-7 items-center gap-1 rounded-lg px-2 text-[11px] font-semibold ${
                      splitCompare
                        ? 'bg-blue-600 text-white'
                        : 'border border-[var(--border-subtle)] bg-[var(--bg-card)]'
                    }`}
                  >
                    <Columns2 className="h-3 w-3" />
                    <span>分屏</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => setReplayCount((c) => (c === null ? 0 : null))}
                    className={`ui-press inline-flex h-7 items-center gap-1 rounded-lg px-2 text-[11px] font-semibold ${
                      replayCount !== null
                        ? 'bg-violet-600 text-white'
                        : 'border border-[var(--border-subtle)] bg-[var(--bg-card)]'
                    }`}
                  >
                    <Play className="h-3 w-3" />
                    <span>{replayCount !== null ? `回放 ${replayCount}/${prevPageStrokes.length}` : '回放'}</span>
                  </button>
                </>
              )}
            </>
          )}

          <button
            type="button"
            disabled={pageStrokes.length === 0}
            onClick={() => void onClearPageStrokes(currentAnchorId, pageStrokes)}
            title="清空当前页草稿笔迹（支持撤销恢复）"
            className="ui-press inline-flex h-7 items-center gap-1 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-card)] px-2 text-[11px] font-semibold hover:border-rose-500/50 hover:text-rose-600 disabled:opacity-40 dark:hover:text-rose-400"
          >
            <Trash2 className="h-3 w-3" />
            <span>清空</span>
          </button>
        </div>
      </div>

      {/* Collapsible question preview strip in fullscreen drafting mode */}
      {fullscreen && showFsQuestion && questionImages.length > 0 && (
        <div className="mb-2 max-h-44 overflow-y-auto rounded-xl border border-[var(--border-subtle)] bg-white p-2">
          {questionImages.map((img) => (
            <img
              key={img}
              src={vaultAssetUrl(img)}
              alt={questionTitle}
              className="mx-auto max-h-40 w-auto max-w-full object-contain"
            />
          ))}
        </div>
      )}

      {/* Optional Split-Compare Pane showing previous round side-by-side */}
      <div className={splitCompare && mode === 'review' ? 'grid grid-cols-1 gap-2 lg:grid-cols-2' : ''}>
        {splitCompare && mode === 'review' && (
          <div
            style={{ height: fullscreen ? undefined : `${viewportHeight}px` }}
            className={`${
              fullscreen ? 'flex-1 min-h-0' : ''
            } overflow-auto rounded-xl border border-amber-500/40 bg-amber-500/[0.04]`}
          >
            <div className="border-b border-amber-500/20 px-3 py-1 text-[11px] font-bold text-amber-700 dark:text-amber-300">
              上一轮草稿（第 {Math.max(1, round - 1)} 轮 · 只读对照）
            </div>
            <div
              style={{
                width: `${scaledW}px`,
                height: `${scaledH}px`,
              }}
              className="relative"
            >
              <div
                style={{
                  width: `${paperSize.width}px`,
                  height: `${paperSize.height}px`,
                  transform: `scale(${zoom})`,
                  transformOrigin: '0 0',
                }}
              >
                <InkAnchorOverlay
                  paperId={paperId}
                  sectionId={sectionId}
                  anchorId={currentAnchorId}
                  round={Math.max(1, round - 1)}
                  currentLayer="review"
                  inkConfig={{ ...inkConfig, enabled: false, showReviewLayer: true, showExamLayer: true }}
                  strokes={prevPageStrokes}
                  style={{
                    width: `${paperSize.width}px`,
                    height: `${paperSize.height}px`,
                    ...TEMPLATE_STYLE[template],
                  }}
                  className="h-full w-full bg-[#fffdf9] dark:bg-[#1b1a18]"
                >
                  <div className="pointer-events-none p-2 text-[10px] text-stone-400">上一轮笔迹</div>
                </InkAnchorOverlay>
              </div>
            </div>
          </div>
        )}

        {/* Primary Full-Width Scrollable + Pinch-Zoomable Drafting Viewport */}
        <div
          ref={viewportRef}
          data-testid="scratchpad-viewport"
          style={{
            touchAction: 'pan-x pan-y',
            height: fullscreen ? undefined : `${viewportHeight}px`,
          }}
          className={`${
            fullscreen ? 'flex-1 min-h-0' : ''
          } overflow-auto rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-card)]/55`}
        >
          <div
            style={{
              width: `${scaledW}px`,
              height: `${scaledH}px`,
            }}
            className={`relative shrink-0 ${zoom < 1 ? 'mx-auto shadow-sm' : ''}`}
          >
            <div
              style={{
                width: `${paperSize.width}px`,
                height: `${paperSize.height}px`,
                transform: `scale(${zoom})`,
                transformOrigin: '0 0',
              }}
            >
              <div data-testid="scratchpad-paper" className="h-full w-full">
                <InkAnchorOverlay
                  paperId={paperId}
                  sectionId={sectionId}
                  anchorId={currentAnchorId}
                  round={round}
                  currentLayer="exam"
                  inkConfig={inkConfig}
                  strokes={combinedStrokes}
                  shapeSnap={shapeSnap}
                  idleTouchAction="pan-x pan-y"
                  onInkHistoryPush={onInkHistoryPush}
                  onPencilToggleTool={() => {
                    if (onPencilToggleAction) {
                      onPencilToggleAction();
                    } else {
                      onChangeInkConfig((c) => ({ ...c, tool: c.tool === 'eraser' ? 'pen' : 'eraser' }));
                    }
                  }}
                  style={{
                    width: `${paperSize.width}px`,
                    height: `${paperSize.height}px`,
                    ...TEMPLATE_STYLE[template],
                  }}
                  className={`relative h-full w-full bg-[#fffdf9] dark:bg-[#1b1a18] ${
                    zoom < 1 ? 'border border-[var(--border-subtle)]' : ''
                  }`}
                >
                  {template === 'axes' && (
                    <svg
                      viewBox={`0 0 ${paperSize.width} ${paperSize.height}`}
                      className="pointer-events-none absolute inset-0 h-full w-full opacity-55"
                    >
                      <line
                        x1={paperSize.width / 2}
                        y1={24}
                        x2={paperSize.width / 2}
                        y2={paperSize.height - 24}
                        stroke="#64748b"
                        strokeWidth="1.5"
                      />
                      <line
                        x1={32}
                        y1={paperSize.height / 2}
                        x2={paperSize.width - 32}
                        y2={paperSize.height / 2}
                        stroke="#64748b"
                        strokeWidth="1.5"
                      />
                      <polygon
                        points={`${paperSize.width / 2},16 ${paperSize.width / 2 - 5},28 ${paperSize.width / 2 + 5},28`}
                        fill="#64748b"
                      />
                      <polygon
                        points={`${paperSize.width - 22},${paperSize.height / 2} ${paperSize.width - 34},${
                          paperSize.height / 2 - 5
                        } ${paperSize.width - 34},${paperSize.height / 2 + 5}`}
                        fill="#64748b"
                      />
                    </svg>
                  )}

                  {pageStrokes.length === 0 && (
                    <div
                      data-testid="scratchpad-empty-hint"
                      className="pointer-events-none flex items-center justify-between px-4 py-2 text-[11px] text-stone-400/80 select-none"
                    >
                      <span>
                        {pencilOnly
                          ? '仅 Apple Pencil 可书写（点击上方工具栏可切「笔+手」用鼠标/手指书写）· 右侧「+ 加纸」无限续页'
                          : '支持鼠标 / 手指 / Apple Pencil 直接演算 · 套索工具可圈选拖动笔迹'}
                      </span>
                      <span className="num-tabular font-mono">
                        第 {activePage}/{totalPages} 页 · {Math.round(zoom * 100)}%
                      </span>
                    </div>
                  )}
                </InkAnchorOverlay>
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* Draggable Bottom Height Resize Handle */}
      {!fullscreen && (
        <div
          data-testid="scratchpad-resize-handle"
          role="separator"
          aria-orientation="horizontal"
          title="上下拖拽调整草稿纸高度"
          onPointerDown={(e) => {
            e.preventDefault();
            resizeDragRef.current = { startY: e.clientY, startH: viewportHeight };
            setResizingHeight(true);
          }}
          className="group mt-1 flex h-3.5 w-full cursor-row-resize touch-none items-center justify-center rounded-b-lg hover:bg-indigo-500/8"
        >
          <span
            className={`h-1 w-12 rounded-full transition-colors ${
              resizingHeight ? 'bg-indigo-500' : 'bg-[var(--border-subtle)] group-hover:bg-indigo-400'
            }`}
          />
        </div>
      )}
    </div>
  );
};
