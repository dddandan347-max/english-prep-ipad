import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  ChevronLeft,
  ChevronRight,
  Eye,
  EyeOff,
  FilePlus2,
  Hand,
  Maximize2,
  Minimize2,
  MoveVertical,
  PenTool,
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
  PAPER_BASE_H,
  PAPER_BASE_W,
  savePencilOnlyPreference,
  SCRATCHPAD_MAX_ZOOM,
  SCRATCHPAD_MIN_ZOOM,
  SCRATCHPAD_ZOOM_STEP,
  stepScratchpadZoom,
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
}) => {
  const viewportRef = useRef<HTMLDivElement | null>(null);
  const [zoom, setZoom] = useState(1);
  const [tallMode, setTallMode] = useState(false);
  const [fullscreen, setFullscreen] = useState(false);
  const [showFsQuestion, setShowFsQuestion] = useState(false);
  const [page, setPage] = useState(1);
  const [extraPages, setExtraPages] = useState(1);

  const zoomRef = useRef(zoom);
  zoomRef.current = zoom;
  const pinchStateRef = useRef<{ dist: number; zoom: number } | null>(null);

  useEffect(() => {
    setPage(1);
    setExtraPages(1);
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

  const combinedStrokes = useMemo(() => {
    if (!showPrevInk || mode !== 'review' || !prevRoundStrokes.length) {
      return pageStrokes;
    }
    const ghosted = prevRoundStrokes
      .filter((s) => s.anchorId === currentAnchorId)
      .map((s) => ({
        ...s,
        color: '#9ca3af',
        layer: 'review' as const,
      }));
    return [...ghosted, ...pageStrokes];
  }, [pageStrokes, prevRoundStrokes, showPrevInk, mode, currentAnchorId]);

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

  // Two-finger pinch-to-zoom + Ctrl/Cmd wheel zoom inside viewport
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

  const handleAddBlankSheet = () => {
    const nextTotal = totalPages + 1;
    setExtraPages(nextTotal);
    setPage(nextTotal);
    if (viewportRef.current) {
      viewportRef.current.scrollTop = 0;
      viewportRef.current.scrollLeft = 0;
    }
  };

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

          {/* Pencil-only lock */}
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
              <span>{showPrevInk ? '对比中' : '对比笔迹'}</span>
            </button>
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

      {/* Scrollable + Pinch-Zoomable Drafting Viewport */}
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
              idleTouchAction="pan-x pan-y"
              onInkHistoryPush={onInkHistoryPush}
              onPencilToggleTool={() =>
                onChangeInkConfig((c) => ({ ...c, tool: c.tool === 'eraser' ? 'pen' : 'eraser' }))
              }
              style={{ width: `${PAPER_BASE_W}px`, height: `${PAPER_BASE_H}px` }}
              className="h-full w-full bg-white bg-[radial-gradient(#cbd5e1_1px,transparent_1px)] [background-size:20px_20px] dark:bg-stone-900 dark:bg-[radial-gradient(#334155_1px,transparent_1px)]"
            >
              <div className="pointer-events-none flex items-center justify-between px-4 py-2.5 text-[11px] text-stone-400 select-none">
                <span>
                  {pencilOnly
                    ? '仅 Apple Pencil 可书写 · 单指拖拽平移画布 · 双指捏合缩放 · 右侧「+ 加纸」可无限续页'
                    : '当前允许手指/鼠标书写（右上角可切回「仅笔书写」防误触）'}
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
  );
};
