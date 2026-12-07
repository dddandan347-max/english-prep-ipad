import React, { useState } from 'react';
import { Eraser, Eye, EyeOff, Hand, Highlighter, MoveHorizontal, PenTool, Undo2, ChevronLeft, ChevronRight } from 'lucide-react';
import type { ActiveInkConfig } from './InkAnchorOverlay';
import { savePencilOnlyPreference } from '@/services/scratchpadHelpers';

type DockPos = 'bottom-left' | 'bottom-center' | 'bottom-right';

interface FloatingInkDockProps {
  inkConfig: ActiveInkConfig;
  canUndo: boolean;
  onChangeInk: (updater: (prev: ActiveInkConfig) => ActiveInkConfig) => void;
  onUndo: () => void;
  onToggleInkVisible?: () => void;
}

const PEN_PRESETS = [
  { color: '#1e293b', label: '黑笔', dotClass: 'bg-slate-800 dark:bg-slate-200' },
  { color: '#dc2626', label: '红笔', dotClass: 'bg-red-600' },
  { color: '#2563eb', label: '蓝笔', dotClass: 'bg-blue-600' },
];

export const FloatingInkDock: React.FC<FloatingInkDockProps> = ({
  inkConfig,
  canUndo,
  onChangeInk,
  onUndo,
  onToggleInkVisible,
}) => {
  const [collapsed, setCollapsed] = useState(false);
  const [dockPos, setDockPos] = useState<DockPos>(() => {
    try {
      const saved = localStorage.getItem('engprep_ink_dock_pos');
      if (saved === 'bottom-left' || saved === 'bottom-center' || saved === 'bottom-right') return saved;
    } catch {
      // ignore
    }
    return 'bottom-left';
  });

  const cycleDockPos = () => {
    const order: DockPos[] = ['bottom-left', 'bottom-center', 'bottom-right'];
    const next = order[(order.indexOf(dockPos) + 1) % order.length];
    setDockPos(next);
    try {
      localStorage.setItem('engprep_ink_dock_pos', next);
    } catch {
      // ignore
    }
  };

  const posClass =
    dockPos === 'bottom-right'
      ? 'bottom-4 right-4'
      : dockPos === 'bottom-center'
      ? 'bottom-4 left-1/2 -translate-x-1/2'
      : 'bottom-4 left-4';

  const inkVisible = inkConfig.showExamLayer || inkConfig.showReviewLayer;

  return (
    <div
      className={`fixed ${posClass} z-30 flex items-center gap-1 rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-panel)]/95 p-1 shadow-lg backdrop-blur-xs transition-all`}
    >
      {!collapsed && (
        <>
          {PEN_PRESETS.map((p) => {
            const active =
              inkConfig.enabled && inkConfig.tool === 'pen' && inkConfig.color === p.color;
            return (
              <button
                key={p.color}
                type="button"
                title={p.label}
                onClick={() =>
                  onChangeInk((c) => ({
                    ...c,
                    enabled: true,
                    tool: 'pen',
                    color: p.color,
                  }))
                }
                className={`flex h-7 w-7 items-center justify-center rounded-xl transition-all ${
                  active
                    ? 'bg-indigo-600/15 ring-2 ring-indigo-500 scale-105'
                    : 'hover:bg-[var(--bg-card)]'
                }`}
              >
                <span className={`h-3.5 w-3.5 rounded-full ${p.dotClass}`} />
              </button>
            );
          })}

          <button
            type="button"
            title="黄荧光笔"
            onClick={() =>
              onChangeInk((c) => ({
                ...c,
                enabled: true,
                tool: 'highlighter',
                color: '#facc15',
              }))
            }
            className={`flex h-7 w-7 items-center justify-center rounded-xl transition-all ${
              inkConfig.enabled && inkConfig.tool === 'highlighter'
                ? 'bg-amber-400/30 text-amber-800 ring-2 ring-amber-500 dark:text-amber-200'
                : 'text-amber-600 hover:bg-[var(--bg-card)]'
            }`}
          >
            <Highlighter className="h-3.5 w-3.5" />
          </button>

          <button
            type="button"
            title="橡皮擦"
            onClick={() =>
              onChangeInk((c) => ({
                ...c,
                enabled: true,
                tool: 'eraser',
              }))
            }
            className={`flex h-7 w-7 items-center justify-center rounded-xl transition-all ${
              inkConfig.enabled && inkConfig.tool === 'eraser'
                ? 'bg-rose-500/20 text-rose-700 ring-2 ring-rose-500 dark:text-rose-300'
                : 'text-[var(--text-secondary)] hover:bg-[var(--bg-card)]'
            }`}
          >
            <Eraser className="h-3.5 w-3.5" />
          </button>

          {canUndo && (
            <button
              type="button"
              title="撤销上一笔 (Ctrl/Cmd+Z)"
              onClick={onUndo}
              className="flex h-7 w-7 items-center justify-center rounded-xl text-[var(--text-secondary)] hover:bg-[var(--bg-card)]"
            >
              <Undo2 className="h-3.5 w-3.5" />
            </button>
          )}

          <button
            type="button"
            title={inkVisible ? '一键隐藏全部笔迹（重做对比）' : '显示全部笔迹'}
            onClick={() => {
              if (onToggleInkVisible) {
                onToggleInkVisible();
              } else {
                onChangeInk((c) => ({
                  ...c,
                  showExamLayer: !inkVisible,
                  showReviewLayer: !inkVisible,
                }));
              }
            }}
            className={`flex h-7 w-7 items-center justify-center rounded-xl transition-colors ${
              inkVisible
                ? 'text-[var(--text-secondary)] hover:bg-[var(--bg-card)]'
                : 'bg-amber-500/20 text-amber-700 ring-1 ring-amber-500/50 dark:text-amber-300'
            }`}
          >
            {inkVisible ? <Eye className="h-3.5 w-3.5" /> : <EyeOff className="h-3.5 w-3.5" />}
          </button>

          <button
            type="button"
            title={
              !inkConfig.allowTouchOrMouseDraw
                ? '当前：仅 Apple Pencil 书写（防手掌误触），点击切换允许手指/鼠标'
                : '当前：允许手指/鼠标书写，点击切回仅笔书写'
            }
            onClick={() => {
              const nextPencilOnly = inkConfig.allowTouchOrMouseDraw;
              savePencilOnlyPreference(nextPencilOnly);
              onChangeInk((c) => ({ ...c, allowTouchOrMouseDraw: !nextPencilOnly }));
            }}
            className={`flex h-7 items-center gap-1 rounded-xl px-1.5 text-[10px] font-bold transition-colors ${
              !inkConfig.allowTouchOrMouseDraw
                ? 'bg-indigo-600/15 text-indigo-700 ring-1 ring-indigo-500/50 dark:text-indigo-300'
                : 'bg-amber-500/18 text-amber-700 ring-1 ring-amber-500/50 dark:text-amber-300'
            }`}
          >
            {!inkConfig.allowTouchOrMouseDraw ? (
              <>
                <PenTool className="h-3 w-3" />
                <span>仅笔</span>
              </>
            ) : (
              <>
                <Hand className="h-3 w-3" />
                <span>手+笔</span>
              </>
            )}
          </button>

          <button
            type="button"
            title="切换工具栏停靠位置（左/中/右，适配左撇子与单手）"
            onClick={cycleDockPos}
            className="flex h-7 w-7 items-center justify-center rounded-xl text-[var(--text-secondary)] hover:bg-[var(--bg-card)]"
          >
            <MoveHorizontal className="h-3.5 w-3.5" />
          </button>
        </>
      )}

      <button
        type="button"
        title={collapsed ? '展开笔刷快捷坞' : '收起笔刷快捷坞'}
        onClick={() => setCollapsed((v) => !v)}
        className="flex h-7 items-center gap-1 rounded-xl px-1.5 text-[11px] font-semibold text-[var(--text-secondary)] hover:bg-[var(--bg-card)]"
      >
        <PenTool className="h-3.5 w-3.5 text-indigo-600 dark:text-indigo-300" />
        {collapsed ? <ChevronRight className="h-3 w-3" /> : <ChevronLeft className="h-3 w-3" />}
      </button>
    </div>
  );
};
