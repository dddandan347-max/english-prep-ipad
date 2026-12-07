import React, { useMemo, useState } from 'react';
import { Calculator, Search, X } from 'lucide-react';
import {
  computeRouthTable,
  CONTROL_816_CHEATSHEETS,
  MATH_CHEATSHEETS,
} from '@/services/formulaCheatsheets';
import { VaultMarkdownRenderer } from './VaultMarkdownRenderer';
import { ControlPlotLab } from './ControlPlotLab';

interface FormulaCheatDrawerProps {
  defaultSubject: 'math' | 'control';
  onClose: () => void;
}

export const FormulaCheatDrawer: React.FC<FormulaCheatDrawerProps> = ({
  defaultSubject,
  onClose,
}) => {
  const [tab, setTab] = useState<'math' | 'control' | 'plot'>(defaultSubject);
  const [query, setQuery] = useState('');
  const [routhInput, setRouthInput] = useState('1, 2, 3, 4, 5');

  const items = useMemo(() => {
    const pool = tab === 'control' ? CONTROL_816_CHEATSHEETS : MATH_CHEATSHEETS;
    const q = query.trim().toLowerCase();
    if (!q) return pool;
    return pool.filter(
      (s) =>
        s.title.toLowerCase().includes(q) ||
        s.tags.some((t) => t.toLowerCase().includes(q)) ||
        s.markdown.toLowerCase().includes(q)
    );
  }, [tab, query]);

  const routhResult = useMemo(() => {
    const nums = routhInput
      .split(/[,，\s]+/)
      .map((s) => Number(s.trim()))
      .filter((n) => Number.isFinite(n));
    return computeRouthTable(nums);
  }, [routhInput]);

  return (
    <aside
      className={`flex shrink-0 flex-col border-l border-[var(--border-subtle)] bg-[var(--bg-panel)] ${
        tab === 'plot' ? 'w-[500px] max-w-[95vw]' : 'w-[420px] max-w-[92vw]'
      }`}
    >
      <div className="flex items-center justify-between border-b border-[var(--border-subtle)] px-4 py-2.5 text-xs">
        <div className="flex items-center gap-1.5 font-extrabold">
          <span>📐</span>
          <span>随手公式与判据速查</span>
        </div>
        <button
          type="button"
          onClick={onClose}
          className="rounded-lg p-1 hover:bg-[var(--bg-card)]"
          title="关闭速查"
        >
          <X className="h-4 w-4" />
        </button>
      </div>

      <div className="flex flex-wrap items-center gap-2 border-b border-[var(--border-subtle)] px-3 py-2 text-xs">
        <div className="inline-flex rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-card)] p-0.5 text-[11px] font-bold">
          <button
            type="button"
            onClick={() => setTab('math')}
            className={`rounded-lg px-2.5 py-1 ${tab === 'math' ? 'bg-indigo-600 text-white' : ''}`}
          >
            📐 考研数学
          </button>
          <button
            type="button"
            onClick={() => setTab('control')}
            className={`rounded-lg px-2.5 py-1 ${tab === 'control' ? 'bg-indigo-600 text-white' : ''}`}
          >
            ⚙️ 816 自控
          </button>
          <button
            type="button"
            onClick={() => setTab('plot')}
            className={`rounded-lg px-2.5 py-1 ${tab === 'plot' ? 'bg-emerald-600 text-white' : ''}`}
          >
            📈 图形实验室
          </button>
        </div>

        {tab !== 'plot' && (
          <div className="flex flex-1 items-center gap-1 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-card)] px-2 py-1">
            <Search className="h-3.5 w-3.5 text-[var(--text-secondary)]" />
            <input
              type="text"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="过滤公式 / 关键词…"
              className="w-full bg-transparent text-xs outline-none"
            />
          </div>
        )}
      </div>

      <div className="ipad-scroll flex-1 space-y-3 p-3 text-xs">
        {tab === 'plot' ? (
          <ControlPlotLab />
        ) : (
          <>
            {/* Interactive Routh-Hurwitz calculator for 816 Control */}
        {tab === 'control' && (
          <div className="space-y-2 rounded-2xl border border-indigo-500/35 bg-indigo-500/[0.06] p-3">
            <div className="flex items-center gap-1.5 font-extrabold text-indigo-700 dark:text-indigo-300">
              <Calculator className="h-3.5 w-3.5" />
              <span>劳斯表（Routh）实时计算器</span>
            </div>
            <input
              type="text"
              value={routhInput}
              onChange={(e) => setRouthInput(e.target.value)}
              placeholder="输入特征多项式系数（高次→低次，逗号隔开），如 1, 2, 3, 4, 5"
              className="w-full rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-panel)] px-2.5 py-1.5 font-mono text-xs outline-none focus:border-indigo-500"
            />
            <div
              className={`rounded-xl px-2.5 py-1.5 text-[11px] font-bold ${
                routhResult.stable
                  ? 'bg-emerald-500/15 text-emerald-700 dark:text-emerald-300'
                  : 'bg-rose-500/15 text-rose-700 dark:text-rose-300'
              }`}
            >
              {routhResult.summary}
            </div>
            {routhResult.rows.length > 0 && (
              <div className="overflow-x-auto rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-panel)] p-2">
                <table className="w-full font-mono text-[11px]">
                  <tbody>
                    {routhResult.rows.map((row, rIdx) => {
                      const deg = routhResult.rows.length - 1 - rIdx;
                      return (
                        <tr key={rIdx} className="border-t border-[var(--border-subtle)]/50 first:border-t-0">
                          <td className="pr-2 font-bold text-[var(--text-secondary)]">s^{deg}</td>
                          {row.map((val, cIdx) => (
                            <td key={cIdx} className="px-2 py-0.5 text-right">
                              {val}
                            </td>
                          ))}
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        )}

        {items.length === 0 ? (
          <div className="p-6 text-center text-[var(--text-secondary)]">没有匹配的公式条目</div>
        ) : (
          items.map((sec) => (
            <div
              key={sec.id}
              className="rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-card)]/60 p-3"
            >
              <div className="mb-1.5 flex flex-wrap items-center justify-between gap-1">
                <span className="font-extrabold text-[var(--text-primary)]">{sec.title}</span>
                <div className="flex gap-1">
                  {sec.tags.map((t) => (
                    <span
                      key={t}
                      className="rounded bg-[var(--bg-panel)] px-1.5 py-0.2 text-[10px] text-[var(--text-secondary)]"
                    >
                      {t}
                    </span>
                  ))}
                </div>
              </div>
              <VaultMarkdownRenderer markdown={sec.markdown} />
            </div>
          ))
        )}
          </>
        )}
      </div>
    </aside>
  );
};
