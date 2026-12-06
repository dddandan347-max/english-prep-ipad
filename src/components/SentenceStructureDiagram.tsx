import React, { memo, useMemo, useState } from 'react';
import { Camera, GitBranch, List, Volume2 } from 'lucide-react';
import type { SentenceClausePart } from '@/types/vocab';
import { exportSentenceDiagramPng } from '../services/diagramExportService';

const CLAUSE_COLOR_CLASSES: Record<string, string> = {
  blue: 'border-blue-600 bg-blue-500/12 text-blue-950 dark:border-blue-400 dark:bg-blue-500/20 dark:text-blue-100',
  amber: 'border-amber-600 bg-amber-500/12 text-amber-950 dark:border-amber-400 dark:bg-amber-500/20 dark:text-amber-100',
  emerald: 'border-emerald-600 bg-emerald-500/12 text-emerald-950 dark:border-emerald-400 dark:bg-emerald-500/20 dark:text-emerald-100',
  purple: 'border-purple-600 bg-purple-500/12 text-purple-950 dark:border-purple-400 dark:bg-purple-500/20 dark:text-purple-100',
  rose: 'border-rose-600 bg-rose-500/12 text-rose-950 dark:border-rose-400 dark:bg-rose-500/20 dark:text-rose-100',
};

const BRANCH_BADGE_CLASSES: Record<string, string> = {
  blue: 'bg-blue-600/15 text-blue-800 dark:text-blue-200',
  amber: 'bg-amber-500/20 text-amber-900 dark:text-amber-200',
  emerald: 'bg-emerald-500/20 text-emerald-900 dark:text-emerald-200',
  purple: 'bg-purple-500/20 text-purple-900 dark:text-purple-200',
  rose: 'bg-rose-500/20 text-rose-900 dark:text-rose-200',
};

export function splitClausesForDiagram(clauses: SentenceClausePart[]): {
  trunks: Array<{ clause: SentenceClausePart; origIdx: number }>;
  branches: Array<{ clause: SentenceClausePart; origIdx: number }>;
} {
  const trunks: Array<{ clause: SentenceClausePart; origIdx: number }> = [];
  const branches: Array<{ clause: SentenceClausePart; origIdx: number }> = [];
  clauses.forEach((clause, origIdx) => {
    const isTrunk = clause.color === 'blue' || /核心主干|主谓宾|主系表|^主干/.test(clause.role);
    if (isTrunk) trunks.push({ clause, origIdx });
    else branches.push({ clause, origIdx });
  });
  return { trunks, branches };
}

/**
 * #7 根据句法分支的中文说明与角色，在整句中文译文中定位重合度最高的中文子句区间，
 * 用于鼠标悬停或点击结构图分支时高亮对照中文意群。
 */
export function matchChineseClauseSpan(
  translation: string,
  clause: SentenceClausePart | null | undefined
): { start: number; end: number } | null {
  if (!translation || !clause) return null;
  const cleanExp = (clause.explanation || '')
    .replace(/(核心主干|主干|主语|谓语|宾语|定语|状语|补语|同位语|从句|引导|修饰|连接|非谓语|分词|不定式|介词短语|插入语)/g, '');
  const expChars = new Set(Array.from(cleanExp).filter((c) => /[\u4e00-\u9fa5]/.test(c)));
  if (expChars.size === 0) return null;

  const segRegex = /[^，。；：！？]+/g;
  let best: { start: number; end: number; score: number } | null = null;
  let m: RegExpExecArray | null;
  while ((m = segRegex.exec(translation)) !== null) {
    const chunk = m[0];
    if (chunk.trim().length < 2) continue;
    let score = 0;
    for (const ch of chunk) {
      if (expChars.has(ch)) score++;
    }
    if (score >= 2 && (!best || score > best.score)) {
      best = { start: m.index, end: m.index + chunk.length, score };
    }
  }
  return best ? { start: best.start, end: best.end } : null;
}

interface SentenceStructureDiagramProps {
  sentence?: string;
  translation?: string;
  sourceLabel?: string;
  mainTrunk: string;
  clauses: SentenceClausePart[];
  trunkOnlyMode?: boolean;
  onClickRole: (role: string) => void;
  onSpeakSegment?: (segment: string, idx: number) => void;
  onHoverClause?: (clause: SentenceClausePart | null) => void;
  defaultView?: 'diagram' | 'list';
}

/**
 * 句子句法结构图：
 * 默认以「顶部主干横轴（主谓宾骨架）+ 下方垂直树干分支修饰（定状补/同位/非谓语/插入）」展现；
 * 点击任意 [成分标签] 直接打开对应语法笔记；点击片段可单独朗读；支持一键切换树形结构图 / 紧凑列表。
 */
export const SentenceStructureDiagram: React.FC<SentenceStructureDiagramProps> = memo(({
  sentence,
  translation,
  sourceLabel,
  mainTrunk,
  clauses,
  trunkOnlyMode = false,
  onClickRole,
  onSpeakSegment,
  onHoverClause,
  defaultView = 'diagram',
}) => {
  const [viewMode, setViewMode] = useState<'diagram' | 'list'>(defaultView);
  const { trunks, branches } = useMemo(() => splitClausesForDiagram(clauses), [clauses]);

  const handleSegmentClick = (seg: string, idx: number) => {
    onSpeakSegment?.(seg, idx);
  };

  return (
    <div className="space-y-2.5 text-xs">
      {/* Top Bar: Core Trunk Summary + View Toggle */}
      <div className="flex flex-wrap items-start justify-between gap-2">
        <div className="min-w-0 flex-1 leading-relaxed">
          <span className="font-extrabold text-indigo-600 dark:text-indigo-300">🎯 主干：</span>
          <span className="font-bold text-[var(--text-primary)]">{mainTrunk}</span>
        </div>

        {clauses.length > 0 && (
          <div className="inline-flex shrink-0 items-center gap-1">
            {sentence && (
              <button
                type="button"
                title="导出句型结构图高清 PNG 卡片"
                onClick={() =>
                  exportSentenceDiagramPng({
                    sentence,
                    mainTrunk,
                    clauses,
                    translation,
                    sourceLabel,
                  })
                }
                className="inline-flex items-center gap-1 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-card)] px-2 py-0.5 text-[10px] font-bold text-[var(--text-secondary)] hover:border-indigo-500 hover:text-indigo-600 dark:hover:text-indigo-300"
              >
                <Camera className="h-3 w-3" />
                <span>存图</span>
              </button>
            )}
            <div className="inline-flex items-center rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-card)] p-0.5 text-[10px] font-bold">
            <button
              type="button"
              onClick={() => setViewMode('diagram')}
              className={`inline-flex items-center gap-1 rounded-md px-2 py-0.5 transition-colors ${
                viewMode === 'diagram'
                  ? 'bg-indigo-600 text-white'
                  : 'text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
              }`}
            >
              <GitBranch className="h-3 w-3" />
              <span>结构图</span>
            </button>
            <button
              type="button"
              onClick={() => setViewMode('list')}
              className={`inline-flex items-center gap-1 rounded-md px-2 py-0.5 transition-colors ${
                viewMode === 'list'
                  ? 'bg-indigo-600 text-white'
                  : 'text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
              }`}
            >
              <List className="h-3 w-3" />
              <span>列表</span>
            </button>
            </div>
          </div>
        )}
      </div>

      {clauses.length > 0 &&
        (viewMode === 'diagram' ? (
          <div className="space-y-2">
            {/* 主干横轴 */}
            <div className="rounded-xl border border-blue-500/35 bg-blue-500/[0.08] p-2.5">
              <div className="mb-1.5 flex items-center justify-between text-[10px] font-extrabold text-blue-700 dark:text-blue-300">
                <span>🧱 核心主干骨架（从左往右先读通主干）</span>
              </div>
              {trunks.length > 0 ? (
                <div className="flex flex-wrap items-center gap-1.5">
                  {trunks.map(({ clause, origIdx }, tPos) => (
                    <React.Fragment key={origIdx}>
                      {tPos > 0 && (
                        <span className="font-mono text-xs font-extrabold text-blue-500">→</span>
                      )}
                      <div
                        role="button"
                        tabIndex={0}
                        title={
                          onSpeakSegment
                            ? '点击朗读该主干片段；点击标签看语法笔记'
                            : '点击标签看语法笔记'
                        }
                        onClick={() => {
                          onHoverClause?.(clause);
                          handleSegmentClick(clause.segment, origIdx);
                        }}
                        onMouseEnter={() => onHoverClause?.(clause)}
                        onMouseLeave={() => onHoverClause?.(null)}
                        onKeyDown={(e) => {
                          if (e.key === 'Enter' || e.key === ' ') {
                            e.preventDefault();
                            handleSegmentClick(clause.segment, origIdx);
                          }
                        }}
                        className="inline-flex cursor-pointer flex-wrap items-center gap-1.5 rounded-lg border border-blue-500/40 bg-[var(--bg-panel)] px-2.5 py-1.5 shadow-2xs transition-colors hover:border-blue-600"
                      >
                        <button
                          type="button"
                          title={`点击查看「${clause.role}」语法笔记`}
                          onClick={(e) => {
                            e.stopPropagation();
                            onClickRole(clause.role);
                          }}
                          className="rounded bg-blue-600/15 px-1.5 py-0.5 text-[10px] font-extrabold text-blue-800 underline decoration-blue-400/70 decoration-dotted underline-offset-2 hover:bg-blue-600/25 dark:text-blue-200"
                        >
                          {clause.role}
                        </button>
                        <span className="font-bold text-[var(--text-primary)]">
                          {clause.segment}
                        </span>
                        {clause.explanation && (
                          <span className="text-[10px] text-[var(--text-secondary)]">
                            （{clause.explanation}）
                          </span>
                        )}
                        {onSpeakSegment && <Volume2 className="h-3 w-3 shrink-0 text-blue-500/75" />}
                      </div>
                    </React.Fragment>
                  ))}
                </div>
              ) : (
                <div className="text-xs font-semibold text-[var(--text-primary)]">{mainTrunk}</div>
              )}
            </div>

            {/* 修饰分支树 */}
            {branches.length > 0 && (
              <div className="ml-3 space-y-1.5 pl-3">
                {branches.map(({ clause, origIdx }, bIdx) => {
                  const cardCls = CLAUSE_COLOR_CLASSES[clause.color] || CLAUSE_COLOR_CLASSES.amber;
                  const badgeCls = BRANCH_BADGE_CLASSES[clause.color] || BRANCH_BADGE_CLASSES.amber;
                  const isLast = bIdx === branches.length - 1;
                  return (
                    <div key={origIdx} className="relative">
                      {/* 树枝竖线与横线（不依赖背景色遮罩） */}
                      <span
                        aria-hidden
                        className={`pointer-events-none absolute -left-3 top-0 w-0 border-l-2 border-indigo-400/45 ${
                          isLast ? 'h-4' : '-bottom-1.5'
                        }`}
                      />
                      <span
                        aria-hidden
                        className="pointer-events-none absolute -left-3 top-3.5 w-3 border-t-2 border-indigo-400/45"
                      />
                      <div
                        role="button"
                        tabIndex={0}
                        title={
                          onSpeakSegment
                            ? '点击朗读该修饰分支；点击标签看语法笔记'
                            : '点击标签看语法笔记'
                        }
                        onClick={() => {
                          onHoverClause?.(clause);
                          handleSegmentClick(clause.segment, origIdx);
                        }}
                        onMouseEnter={() => onHoverClause?.(clause)}
                        onMouseLeave={() => onHoverClause?.(null)}
                        onKeyDown={(e) => {
                          if (e.key === 'Enter' || e.key === ' ') {
                            e.preventDefault();
                            handleSegmentClick(clause.segment, origIdx);
                          }
                        }}
                        className={`cursor-pointer rounded-xl border-l-4 px-2.5 py-2 transition-all hover:brightness-95 ${cardCls} ${
                          trunkOnlyMode ? 'opacity-30 blur-[0.4px] hover:opacity-100 hover:blur-0' : ''
                        }`}
                      >
                        <div className="flex flex-wrap items-baseline gap-1.5">
                          <span className="font-mono text-[10px] font-bold opacity-60">
                            {isLast ? '└─' : '├─'}
                          </span>
                          <button
                            type="button"
                            title={`点击查看「${clause.role}」语法笔记`}
                            onClick={(e) => {
                              e.stopPropagation();
                              onClickRole(clause.role);
                            }}
                            className={`rounded px-1.5 py-0.5 text-[10px] font-extrabold underline decoration-current/50 decoration-dotted underline-offset-2 shadow-2xs hover:brightness-95 ${badgeCls}`}
                          >
                            {clause.role}
                          </button>
                          <span className="font-semibold">{clause.segment}</span>
                          {onSpeakSegment && (
                            <Volume2 className="ml-auto h-3 w-3 shrink-0 opacity-60" />
                          )}
                        </div>
                        {clause.explanation && (
                          <div className="mt-1 pl-5 text-[11px] opacity-85">
                            ↳ {clause.explanation}
                          </div>
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        ) : (
          /* 紧凑列表模式 */
          <div className="space-y-1">
            {clauses.map((cl, cIdx) => {
              const cls = CLAUSE_COLOR_CLASSES[cl.color] || CLAUSE_COLOR_CLASSES.blue;
              const isMainTrunk = cl.color === 'blue' || /核心主干|主干/.test(cl.role);
              const dimmed = trunkOnlyMode && !isMainTrunk;
              return (
                <div
                  key={cIdx}
                  role="button"
                  tabIndex={0}
                  title="点击单独试听这一句法意群；点成分标签可打开语法笔记"
                  onClick={() => handleSegmentClick(cl.segment, cIdx)}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter' || e.key === ' ') {
                      e.preventDefault();
                      handleSegmentClick(cl.segment, cIdx);
                    }
                  }}
                  className={`w-full cursor-pointer text-left rounded-lg border-l-4 px-2.5 py-1.5 transition-all hover:brightness-95 ${cls} ${
                    dimmed ? 'opacity-30 blur-[0.4px] hover:opacity-100 hover:blur-0' : ''
                  }`}
                >
                  <div className="flex flex-wrap items-baseline gap-1.5">
                    <button
                      type="button"
                      title={`点开查看「${cl.role}」语法笔记`}
                      onClick={(e) => {
                        e.stopPropagation();
                        onClickRole(cl.role);
                      }}
                      className="rounded bg-white/85 px-1.5 py-0.5 text-[10px] font-bold text-stone-900 underline decoration-indigo-500/60 decoration-dotted underline-offset-2 shadow-2xs hover:bg-indigo-50 dark:bg-black/45 dark:text-stone-100"
                    >
                      {cl.role}
                    </button>
                    <span className="font-semibold">{cl.segment}</span>
                    {cl.explanation && (
                      <span className="text-[11px] opacity-80">（{cl.explanation}）</span>
                    )}
                    {onSpeakSegment && <Volume2 className="ml-auto h-3 w-3 shrink-0 opacity-60" />}
                  </div>
                </div>
              );
            })}
          </div>
        ))}
    </div>
  );
});
