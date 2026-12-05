import React from 'react';
import { AlertTriangle, Compass, Layers, Scissors } from 'lucide-react';
import type { BuiltinGrammarTopic } from '@/services/grammarNotes';

interface GrammarTopicDetailBodyProps {
  topic: BuiltinGrammarTopic;
}

/**
 * 共享语法专题完整内容展示区：
 * 核心结构公式 → 识别信号 → 细分类型速查 → 拆句步骤 → 易混与踩坑 → 翻译套路 → 带拆解标注真题示范句
 */
export const GrammarTopicDetailBody: React.FC<GrammarTopicDetailBodyProps> = ({ topic }) => {
  return (
    <div className="space-y-3 text-xs">
      {/* 核心结构公式 */}
      <div className="rounded-xl border border-indigo-500/25 bg-indigo-500/10 px-3 py-2.5">
        <div className="text-[10px] font-extrabold uppercase tracking-wide text-indigo-700 dark:text-indigo-300">
          📐 核心结构公式
        </div>
        <div className="mt-1 font-mono text-xs font-bold leading-relaxed text-indigo-950 dark:text-indigo-100 select-text">
          {topic.coreFormula}
        </div>
      </div>

      {/* 识别信号 */}
      <div className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-card)] p-3 space-y-1.5">
        <div className="flex items-center gap-1.5 font-extrabold">
          <Compass className="h-3.5 w-3.5 text-blue-600" />
          <span>🔍 一眼识别信号</span>
        </div>
        <ul className="space-y-1 text-[var(--text-secondary)] leading-relaxed">
          {topic.signals.map((sig, i) => (
            <li key={i} className="flex items-start gap-1.5">
              <span className="mt-1.5 h-1.5 w-1.5 shrink-0 rounded-full bg-blue-500" />
              <span>{sig}</span>
            </li>
          ))}
        </ul>
      </div>

      {/* 细分类型与用法速查 */}
      {topic.subtypes.length > 0 && (
        <div className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-card)] p-3 space-y-2">
          <div className="flex items-center gap-1.5 font-extrabold">
            <Layers className="h-3.5 w-3.5 text-violet-600" />
            <span>📚 细分类型与句式速查</span>
          </div>
          <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
            {topic.subtypes.map((st, i) => (
              <div
                key={i}
                className="rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-panel)] p-2.5 space-y-1"
              >
                <div className="font-bold text-[var(--text-primary)]">{st.name}</div>
                <div className="rounded bg-stone-500/10 px-1.5 py-0.5 font-mono text-[11px] font-semibold text-indigo-700 dark:text-indigo-300">
                  {st.pattern}
                </div>
                <div className="text-[11px] leading-relaxed text-[var(--text-secondary)]">
                  {st.note}
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* 拆句步骤 */}
      <div className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-card)] p-3 space-y-2">
        <div className="flex items-center gap-1.5 font-extrabold">
          <Scissors className="h-3.5 w-3.5 text-indigo-600" />
          <span>✂️ 考场拆句与抓主干步骤</span>
        </div>
        <ol className="space-y-1.5 leading-relaxed">
          {topic.howToSplit.map((step, i) => (
            <li key={i} className="flex items-start gap-2">
              <span className="mt-0.5 inline-flex h-4 w-4 shrink-0 items-center justify-center rounded-full bg-indigo-500/15 font-mono text-[10px] font-bold text-indigo-700 dark:text-indigo-300">
                {i + 1}
              </span>
              <span className="flex-1">{step}</span>
            </li>
          ))}
        </ol>
      </div>

      {/* 易混辨析 & 高频踩坑 */}
      {topic.pitfalls.length > 0 && (
        <div className="rounded-xl border border-amber-500/30 bg-amber-500/10 p-3 space-y-1.5">
          <div className="flex items-center gap-1.5 font-extrabold text-amber-800 dark:text-amber-200">
            <AlertTriangle className="h-3.5 w-3.5" />
            <span>⚠️ 易混辨析与考场高频踩坑</span>
          </div>
          <ul className="space-y-1 leading-relaxed text-amber-950/90 dark:text-amber-100/90">
            {topic.pitfalls.map((p, i) => (
              <li key={i} className="flex items-start gap-1.5">
                <span className="mt-1.5 h-1.5 w-1.5 shrink-0 rounded-full bg-amber-500" />
                <span>{p}</span>
              </li>
            ))}
          </ul>
        </div>
      )}

      {/* 翻译套路 */}
      <div className="rounded-xl border border-emerald-500/30 bg-emerald-500/10 p-3 leading-relaxed">
        <div className="font-extrabold text-emerald-800 dark:text-emerald-200">
          ✅ 考研英一翻译套路
        </div>
        <p className="mt-1 text-emerald-950/90 dark:text-emerald-100/90">
          {topic.translationRule}
        </p>
      </div>

      {/* 带拆解标注的真题示范句 */}
      {topic.examples.length > 0 && (
        <div className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-card)] p-3 space-y-2.5">
          <div className="text-[11px] font-extrabold text-[var(--text-secondary)]">
            📌 真题级示范与拆解标注
          </div>
          {topic.examples.map((ex, i) => (
            <div
              key={i}
              className="space-y-1 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-panel)] p-2.5 leading-relaxed"
            >
              <div className="font-semibold text-[var(--text-primary)] select-text">
                {ex.en}
              </div>
              <div className="text-[11px] font-medium text-indigo-700 dark:text-indigo-300">
                🔍 拆解：{ex.breakdown}
              </div>
              <div className="text-[var(--text-secondary)]">译：{ex.zh}</div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
};
