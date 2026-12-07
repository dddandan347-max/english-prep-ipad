import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  Bot,
  ChevronLeft,
  ChevronRight,
  Columns2,
  Eye,
  EyeOff,
  FilePlus2,
  Grid,
  Hand,
  Maximize2,
  Minimize2,
  MoveVertical,
  PenTool,
  Play,
  Shapes,
  Trash2,
  ZoomIn,
  ZoomOut,
} from 'lucide-react';
import type { InkStroke } from '@/types/ink';
import { vaultAssetUrl } from '@/services/vaultService';
import {
  clampScratchpadZoom,
  computePinchAnchorScroll,
  detectMaxScratchpadPage,
  getScratchpadAnchorId,
  loadScratchpadTemplate,
  PAPER_BASE_H,
  PAPER_BASE_W,
  renderStrokesToPngDataUrl,
  savePencilOnlyPreference,
  saveScratchpadTemplate,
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
  onDiagnoseScratchpad?: (pngDataUrl: string) => void;
  diagnosing?: boolean;
  externalAddPageSignal?: number;
  externalToggleFullscreenSignal?: number;
  externalClearDraftSignal?: number;
  onPencilToggleAction?: () => void;
}

const TEMPLATE_STYLE: Record<ScratchpadTemplate, React.CSSProperties> = {
  dot: {
    backgroundImage: 'radial-gradient(rgba(148, 163, 184, 0.55) 1px, transparent 1px)',
    backgroundSize: '20px 20px',
  },
  grid: {
    backgroundImage:
      'linear-gradient(to right, rgba(148, 163, 184, 0.22) 1px, transparent 1px), linear-gradient(to bottom, rgba(148, 163, 184, 0.22) 1px, transparent 1px)',
    backgroundSize: '24px 24px',
  },
  lined: {
    backgroundImage: 'linear-gradient(to bottom, rgba(148, 163, 184, 0.28) 1px, transparent 1px)',
    backgroundSize: '100% 30px',
  },
  axes: {
    backgroundImage:
      'linear-gradient(to right, rgba(148, 163, 184, 0.16) 1px, transparent 1px), linear-gradient(to bottom, rgba(148, 163, 184, 0.16) 1px, transparent 1px)',
    backgroundSize: '22px 22px',
  },
  blank: {},
};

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
  onDiagnoseScratchpad,
  diagnosing = false,
  externalAddPageSignal = 0,
  externalToggleFullscreenSignal = 0,
  externalClearDraftSignal = 0,
  onPencilToggleAction,
}) => {
  const viewportRef = useRef<HTMLDivElement | null>(null);
  const [zoom, setZoom] = useState(1);
  const [tallMode, setTallMode] = useState(false);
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

  useEffect(() => {
    setPage(1);
    setExtraPages(1);
    setReplayCount(null);
  }, [sectionId]);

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

  // Replay timer when replayCount !== null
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

  const applyZoomAnchored = useCallback((targetZoom: number, focalClientX?: number, focalClientY?: number) => {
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
  }, []);

  const handleFitWidth = useCallback(() => {
    const vp = viewportRef.current;
    if (!vp) return;
    const available = Math.max(320, vp.clientWidth - 16);
    applyZoomAnchored(available / PAPER_BASE_W);
  }, [applyZoomAnchored]);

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

  const activeTemplateLabel = SCRATCHPAD_TEMPLATES.find((t) => t.key === template)?.label || '点阵';

  const outerClass = fullscreen
    ? 'fixed inset-0 z-50 flex flex-col bg-[var(--bg-panel)] p-3 sm:p-4'
    : 'rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-panel)] p-3 shadow-2xs';

  const viewportHeightClass = fullscreen
    ? 'flex-1 min-h-0'
    : tallMode
    ? 'h-[600px]'
    : 'h-[380px]';

  return (
    <div className={outerClass}>
      {/* Scratchpad Toolbar */}
      <div className="mb-2 flex flex-wrap items-center justify-between gap-2 text-xs">
        <div className="flex flex-wrap items-center gap-1.5">
          <span className="inline-flex items-center gap-1.5 font-bold">
            <PenTool className="h-3.5 w-3.5 text-indigo-600 dark:text-indigo-300" />
            <span>
              演算草稿纸
              {mode === 'review' ? `（第 ${round} 轮重做）` : ''}
            </span>
          </span>

          <button
            type="button"
            onClick={togglePencilOnly}
            title={
              pencilOnly
                ? '已开启「仅 Apple Pencil 书写」：手掌/手指可自由拖拽平移与捏合缩放，绝不误触'
                : '当前允许手指/鼠标书写：点击切回「仅笔书写」防手掌误触'
            }
            className={`inline-flex items-center gap-1 rounded-lg px-2 py-1 text-[11px] font-bold transition-colors ${
              pencilOnly
                ? 'bg-indigo-600 text-white shadow-2xs'
                : 'border border-amber-500/45 bg-amber-500/15 text-amber-800 dark:text-amber-200'
            }`}
          >
            {pencilOnly ? <PenTool className="h-3 w-3" /> : <Hand className="h-3 w-3" />}
            <span>{pencilOnly ? '仅笔书写' : '笔+手/鼠标'}</span>
          </button>

          {/* #2 Template Switcher */}
          <button
            type="button"
            onClick={cycleTemplate}
            title="切换草稿底纹（点阵 / 方格 / 横线 / 坐标轴 / 空白）"
            className="inline-flex items-center gap-1 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-card)] px-2 py-1 text-[11px] font-semibold hover:border-indigo-500"
          >
            <Grid className="h-3 w-3" />
            <span>底纹:{activeTemplateLabel}</span>
          </button>

          {/* #3 Geometric shape snapping */}
          <button
            type="button"
            onClick={() => setShapeSnap((v) => !v)}
            title="绘制直线、圆、直角坐标轴后自动规整吸附"
            className={`inline-flex items-center gap-1 rounded-lg px-2 py-1 text-[11px] font-semibold ${
              shapeSnap
                ? 'bg-emerald-600 text-white'
                : 'border border-[var(--border-subtle)] bg-[var(--bg-card)] hover:border-indigo-500'
            }`}
          >
            <Shapes className="h-3 w-3" />
            <span>{shapeSnap ? '规整:开' : '图形规整'}</span>
          </button>

          {/* Zoom Controls */}
          <div className="inline-flex items-center rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-card)] p-0.5 text-[11px]">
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
              className="min-w-[44px] px-1 text-center font-mono font-bold hover:text-indigo-600 dark:hover:text-indigo-300"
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
              onClick={handleFitWidth}
              title="缩放以适应当前可视宽度"
              className="border-l border-[var(--border-subtle)] px-1.5 py-0.5 font-semibold hover:text-indigo-600 dark:hover:text-indigo-300"
            >
              适应
            </button>
          </div>

          {/* Multi-Page Sheet Controls */}
          <div className="inline-flex items-center rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-card)] p-0.5 text-[11px]">
            <button
              type="button"
              disabled={activePage <= 1}
              onClick={() => setPage((p) => Math.max(1, p - 1))}
              title="上一张草稿纸"
              className="rounded px-1 py-0.5 hover:bg-[var(--bg-panel)] disabled:opacity-35"
            >
              <ChevronLeft className="h-3.5 w-3.5" />
            </button>
            <span className="px-1.5 font-mono font-bold">
              第 {activePage}/{totalPages} 页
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
              className="inline-flex items-center gap-1 rounded-lg bg-gradient-to-r from-violet-600 to-indigo-600 px-2.5 py-1 text-[11px] font-bold text-white shadow-2xs disabled:opacity-40"
            >
              <Bot className="h-3 w-3" />
              <span>{diagnosing ? '批改中…' : 'AI 批改草稿'}</span>
            </button>
          )}

          {fullscreen && questionImages.length > 0 && (
            <button
              type="button"
              onClick={() => setShowFsQuestion((v) => !v)}
              className="rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-card)] px-2 py-1 text-[11px] font-semibold"
            >
              {showFsQuestion ? '收起原题图' : `看原题 (${questionTitle.slice(0, 14)})`}
            </button>
          )}

          {!fullscreen && (
            <button
              type="button"
              onClick={() => setTallMode((v) => !v)}
              title="切换草稿视口高度"
              className={`inline-flex items-center gap-1 rounded-lg px-2 py-1 text-[11px] font-semibold ${
                tallMode
                  ? 'bg-indigo-600/15 text-indigo-700 ring-1 ring-indigo-500/40 dark:text-indigo-300'
                  : 'border border-[var(--border-subtle)] bg-[var(--bg-card)]'
              }`}
            >
              <MoveVertical className="h-3 w-3" />
              <span>{tallMode ? '常规高' : '加高'}</span>
            </button>
          )}

          <button
            type="button"
            onClick={() => setFullscreen((v) => !v)}
            className="inline-flex items-center gap-1 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-card)] px-2 py-1 text-[11px] font-semibold hover:border-indigo-500"
          >
            {fullscreen ? <Minimize2 className="h-3 w-3" /> : <Maximize2 className="h-3 w-3" />}
            <span>{fullscreen ? '退出全屏' : '全屏演算'}</span>
          </button>

          {mode === 'review' && (
            <>
              <button
                type="button"
                onClick={onTogglePrevInk}
                className={`inline-flex items-center gap-1 rounded-lg px-2 py-1 text-[11px] font-semibold ${
                  showPrevInk
                    ? 'bg-amber-600 text-white'
                    : 'border border-[var(--border-subtle)] bg-[var(--bg-card)]'
                }`}
              >
                {showPrevInk ? <Eye className="h-3 w-3" /> : <EyeOff className="h-3 w-3" />}
                <span>{showPrevInk ? '对比中' : '叠层对比'}</span>
              </button>
              {prevPageStrokes.length > 0 && (
                <>
                  <button
                    type="button"
                    onClick={() => setSplitCompare((v) => !v)}
                    className={`inline-flex items-center gap-1 rounded-lg px-2 py-1 text-[11px] font-semibold ${
                      splitCompare
                        ? 'bg-blue-600 text-white'
                        : 'border border-[var(--border-subtle)] bg-[var(--bg-card)]'
                    }`}
                  >
                    <Columns2 className="h-3 w-3" />
                    <span>分屏对比</span>
                  </button>
                  <button
                    type="button"
                    onClick={() =>
                      setReplayCount((c) => (c === null ? 0 : null))
                    }
                    className={`inline-flex items-center gap-1 rounded-lg px-2 py-1 text-[11px] font-semibold ${
                      replayCount !== null
                        ? 'bg-violet-600 text-white'
                        : 'border border-[var(--border-subtle)] bg-[var(--bg-card)]'
                    }`}
                  >
                    <Play className="h-3 w-3" />
                    <span>{replayCount !== null ? `回放 ${replayCount}/${prevPageStrokes.length}` : '回放笔顺'}</span>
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
            className="inline-flex items-center gap-1 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-card)] px-2 py-1 text-[11px] font-semibold hover:border-rose-500/50 hover:text-rose-600 disabled:opacity-40 dark:hover:text-rose-400"
          >
            <Trash2 className="h-3 w-3" />
            <span>清空草稿</span>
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
          <div className={`${viewportHeightClass} overflow-auto rounded-xl border border-amber-500/40 bg-amber-500/[0.04]`}>
            <div className="border-b border-amber-500/20 px-3 py-1 text-[11px] font-bold text-amber-700 dark:text-amber-300">
              上一轮草稿（第 {Math.max(1, round - 1)} 轮 · 只读对照）
            </div>
            <div
              style={{
                width: `${Math.round(PAPER_BASE_W * zoom)}px`,
                height: `${Math.round(PAPER_BASE_H * zoom)}px`,
              }}
              className="relative"
            >
              <div
                style={{
                  width: `${PAPER_BASE_W}px`,
                  height: `${PAPER_BASE_H}px`,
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
                  style={{ width: `${PAPER_BASE_W}px`, height: `${PAPER_BASE_H}px`, ...TEMPLATE_STYLE[template] }}
                  className="h-full w-full bg-white dark:bg-stone-900"
                >
                  <div className="pointer-events-none p-2 text-[10px] text-stone-400">上一轮笔迹</div>
                </InkAnchorOverlay>
              </div>
            </div>
          </div>
        )}

        {/* Primary Scrollable + Pinch-Zoomable Drafting Viewport */}
        <div
          ref={viewportRef}
          style={{ touchAction: 'pan-x pan-y' }}
          className={`${viewportHeightClass} overflow-auto rounded-xl border border-dashed border-stone-400/50 bg-stone-100/70 dark:bg-stone-950/70`}
        >
          <div
            style={{
              width: `${Math.round(PAPER_BASE_W * zoom)}px`,
              height: `${Math.round(PAPER_BASE_H * zoom)}px`,
            }}
            className="relative shrink-0"
          >
            <div
              style={{
                width: `${PAPER_BASE_W}px`,
                height: `${PAPER_BASE_H}px`,
                transform: `scale(${zoom})`,
                transformOrigin: '0 0',
              }}
            >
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
                    onChangeInkConfig((c) => ({ ...c, tool: c.tool === 'eraser' ? 'pen' : 'eraser' }))
                  }
                }}
                style={{
                  width: `${PAPER_BASE_W}px`,
                  height: `${PAPER_BASE_H}px`,
                  ...TEMPLATE_STYLE[template],
                }}
                className="relative h-full w-full bg-white dark:bg-stone-900"
              >
                {template === 'axes' && (
                  <svg
                    viewBox={`0 0 ${PAPER_BASE_W} ${PAPER_BASE_H}`}
                    className="pointer-events-none absolute inset-0 h-full w-full opacity-55"
                  >
                    <line x1={PAPER_BASE_W / 2} y1={24} x2={PAPER_BASE_W / 2} y2={PAPER_BASE_H - 24} stroke="#64748b" strokeWidth="1.5" />
                    <line x1={32} y1={PAPER_BASE_H / 2} x2={PAPER_BASE_W - 32} y2={PAPER_BASE_H / 2} stroke="#64748b" strokeWidth="1.5" />
                    <polygon points={`${PAPER_BASE_W / 2},16 ${PAPER_BASE_W / 2 - 5},28 ${PAPER_BASE_W / 2 + 5},28`} fill="#64748b" />
                    <polygon points={`${PAPER_BASE_W - 22},${PAPER_BASE_H / 2} ${PAPER_BASE_W - 34},${PAPER_BASE_H / 2 - 5} ${PAPER_BASE_W - 34},${PAPER_BASE_H / 2 + 5}`} fill="#64748b" />
                  </svg>
                )}
                <div className="pointer-events-none flex items-center justify-between px-4 py-2.5 text-[11px] text-stone-400 select-none">
                  <span>
                    {pencilOnly
                      ? '仅 Apple Pencil 可书写 · 单指拖拽平移画布 · 双指捏合缩放 · 右侧「+ 加纸」可无限续页'
                      : '当前允许手指/鼠标书写（工具栏可切回「仅笔书写」防误触）'}
                  </span>
                  <span className="font-mono">
                    第 {activePage}/{totalPages} 页 · {Math.round(zoom * 100)}%
                  </span>
                </div>
              </InkAnchorOverlay>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
