import React, { useEffect, useRef, useState } from 'react';
import { Check, Palette, SunMoon } from 'lucide-react';
import {
  getUiThemeMeta,
  UI_THEME_LIST,
  type ResolvedUiThemeKey,
  type UiThemeKey,
  type UiThemeMeta,
} from '@/config/uiThemes';

interface ThemeSwitcherButtonProps {
  value: UiThemeKey;
  resolved: ResolvedUiThemeKey;
  onChange: (next: UiThemeKey) => void;
}

export const ThemeSwitcherButton: React.FC<ThemeSwitcherButtonProps> = ({
  value,
  resolved,
  onChange,
}) => {
  const [open, setOpen] = useState(false);
  const wrapRef = useRef<HTMLDivElement | null>(null);
  const activeMeta = getUiThemeMeta(resolved);

  useEffect(() => {
    if (!open) return;
    const onDocClick = (e: MouseEvent) => {
      if (wrapRef.current && !wrapRef.current.contains(e.target as Node)) {
        setOpen(false);
      }
    };
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setOpen(false);
    };
    document.addEventListener('mousedown', onDocClick);
    window.addEventListener('keydown', onKey);
    return () => {
      document.removeEventListener('mousedown', onDocClick);
      window.removeEventListener('keydown', onKey);
    };
  }, [open]);

  const lightThemes = UI_THEME_LIST.filter((t) => t.group === 'light');
  const darkThemes = UI_THEME_LIST.filter((t) => t.group === 'dark');

  const renderCard = (t: UiThemeMeta) => {
    const isSelected = value === t.key || (value === 'auto' && resolved === t.key);
    return (
      <button
        key={t.key}
        type="button"
        onClick={() => {
          onChange(t.key);
        }}
        className={`flex items-start gap-2.5 rounded-xl border p-2 text-left transition-all hover:scale-[1.01] ${
          isSelected
            ? 'border-blue-500 bg-blue-500/10 ring-1 ring-blue-500/40'
            : 'border-[var(--border-subtle)] bg-[var(--bg-card)]/70 hover:border-stone-400'
        }`}
      >
        {/* Miniature Live UI Preview Box */}
        <div
          style={{ backgroundColor: t.swatches[0], borderColor: t.swatches[3] + '44' }}
          className="flex h-10 w-12 shrink-0 flex-col justify-between rounded-lg border p-1 shadow-2xs"
        >
          <div className="flex items-center justify-between">
            <span
              style={{ backgroundColor: t.swatches[3] }}
              className="h-1.5 w-5 rounded-full"
            />
            <span
              style={{ backgroundColor: t.swatches[2] }}
              className="h-1.5 w-1.5 rounded-full opacity-60"
            />
          </div>
          <div
            style={{ backgroundColor: t.swatches[1] }}
            className="flex h-4 w-full items-center gap-1 rounded px-1"
          >
            <span
              style={{ backgroundColor: t.swatches[2] }}
              className="h-1 w-6 rounded-full opacity-75"
            />
          </div>
        </div>

        <div className="min-w-0 flex-1">
          <div className="flex items-center justify-between gap-1 text-xs font-extrabold">
            <span className="truncate">{t.label}</span>
            {isSelected && <Check className="h-3.5 w-3.5 shrink-0 text-blue-600 dark:text-blue-400" />}
          </div>
          <div className="mt-0.5 line-clamp-1 text-[10px] text-[var(--text-secondary)]">
            {t.desc}
          </div>
        </div>
      </button>
    );
  };

  return (
    <div ref={wrapRef} className="relative">
      <button
        type="button"
        onClick={() => setOpen((v) => !v)}
        title={`切换 UI 风格（当前：${activeMeta.label}）`}
        className="ui-press inline-flex h-8 items-center gap-1.5 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-card)] px-2.5 text-xs font-semibold hover:border-indigo-500/50"
      >
        <Palette className="h-3.5 w-3.5 text-rose-500 dark:text-rose-300" />
        <span className="hidden sm:inline">风格</span>
        <span
          style={{ backgroundColor: activeMeta.swatches[3] }}
          className="h-2.5 w-2.5 rounded-full ring-1 ring-black/15 dark:ring-white/25"
        />
      </button>

      {open && (
        <div className="fixed right-3 top-14 z-50 w-[340px] max-w-[94vw] rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-panel)] p-3.5 shadow-2xl sm:absolute sm:right-0 sm:top-10 sm:w-[400px]">
          <div className="mb-2.5 flex items-center justify-between">
            <div>
              <div className="text-xs font-extrabold">🎨 选择界面 UI 风格（10 套主题）</div>
              <div className="text-[10px] text-[var(--text-secondary)]">
                实时切换配色、质感与暗夜模式 · 自动同步保存
              </div>
            </div>
            <button
              type="button"
              onClick={() => onChange('auto')}
              className={`inline-flex items-center gap-1 rounded-lg px-2 py-1 text-[11px] font-bold ${
                value === 'auto'
                  ? 'bg-indigo-600 text-white'
                  : 'border border-[var(--border-subtle)] bg-[var(--bg-card)] hover:bg-stone-500/12'
              }`}
            >
              <SunMoon className="h-3 w-3" />
              <span>跟随系统</span>
            </button>
          </div>

          <div className="ipad-scroll max-h-[68vh] space-y-3 pr-0.5">
            <div>
              <div className="mb-1.5 text-[10px] font-bold uppercase tracking-wider text-[var(--text-secondary)]">
                ☀️ 浅色护眼（6 款）
              </div>
              <div className="grid grid-cols-1 gap-1.5 sm:grid-cols-2">
                {lightThemes.map(renderCard)}
              </div>
            </div>

            <div>
              <div className="mb-1.5 text-[10px] font-bold uppercase tracking-wider text-[var(--text-secondary)]">
                🌙 深色沉浸（4 款）
              </div>
              <div className="grid grid-cols-1 gap-1.5 sm:grid-cols-2">
                {darkThemes.map(renderCard)}
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
