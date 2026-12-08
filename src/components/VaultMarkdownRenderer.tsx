import React, { useEffect, useMemo, useState } from 'react';
import 'katex/dist/katex.min.css';
import { vaultAssetUrl } from '@/services/vaultService';
import {
  parseSimpleMermaidGraph,
  protectMarkdownMath,
  renderProtectedKatex,
  splitTableRowSafe,
  type ProtectedMarkdown,
} from '@/services/vaultMathProtect';
import { parseDataviewFlashcards, type NoteFontSize } from '@/services/vaultNoteTools';

export type MaskMode = 'off' | 'all' | 'math' | 'bold';

interface VaultMarkdownRendererProps {
  markdown: string;
  maskMode?: MaskMode;
  maskGeneration?: number;
  forceRevealAll?: boolean;
  fontSize?: NoteFontSize;
  onNavigateLink?: (target: string) => void;
  onZoomImage?: (src: string, alt?: string) => void;
  /** Internal: pre-protected slice for nested callout recursion without double-tokenizing */
  protectedData?: ProtectedMarkdown;
}

interface MaskChipProps {
  enabled: boolean;
  generation: number;
  forceReveal: boolean;
  children: React.ReactNode;
  block?: boolean;
}

const MaskSpan: React.FC<MaskChipProps> = ({
  enabled,
  generation,
  forceReveal,
  children,
  block = false,
}) => {
  const [revealed, setRevealed] = useState(false);

  useEffect(() => {
    setRevealed(false);
  }, [generation]);

  if (!enabled) return <>{children}</>;

  const isShown = forceReveal || revealed;
  const Tag = block ? 'div' : 'span';
  return (
    <Tag
      onClick={(e) => {
        e.stopPropagation();
        setRevealed((v) => !v);
      }}
      title={isShown ? '点击重新遮住' : '点击揭晓'}
      className={`cursor-pointer rounded-md transition-all ${
        block ? 'my-1 px-2 py-1' : 'inline-block px-1'
      } ${
        isShown
          ? 'bg-emerald-500/10 ring-1 ring-emerald-500/30'
          : 'bg-stone-700/18 text-transparent blur-[5px] select-none hover:bg-indigo-500/20 dark:bg-stone-200/20'
      }`}
    >
      {children}
    </Tag>
  );
};

const MermaidFlowCard: React.FC<{
  code: string;
  onNavigateLink?: (target: string) => void;
}> = ({ code, onNavigateLink }) => {
  const parsed = useMemo(() => parseSimpleMermaidGraph(code), [code]);
  const [showRaw, setShowRaw] = useState(false);

  if (!parsed || showRaw) {
    return (
      <div className="my-2.5 rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-card)]/80 p-3">
        <div className="mb-1.5 flex items-center justify-between text-[11px] font-bold text-[var(--text-secondary)]">
          <span>🗺️ 知识图谱</span>
          {parsed && (
            <button
              type="button"
              onClick={() => setShowRaw(false)}
              className="rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-panel)] px-2 py-0.5 text-[10px] hover:border-indigo-500"
            >
              切换卡片视图
            </button>
          )}
        </div>
        <pre className="overflow-x-auto font-mono text-xs leading-relaxed text-[var(--text-primary)]">
          <code>{code}</code>
        </pre>
      </div>
    );
  }

  return (
    <div className="my-2.5 rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-card)]/65 p-3.5">
      <div className="mb-2.5 flex items-center justify-between text-[11px] font-bold text-[var(--text-secondary)]">
        <span>🗺️ 知识图谱</span>
        <button
          type="button"
          onClick={() => setShowRaw(true)}
          className="rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-panel)] px-2 py-0.5 text-[10px] font-semibold hover:border-indigo-500"
        >
          查看源码
        </button>
      </div>
      <div className="space-y-3">
        {parsed.groups.map((grp, gi) => (
          <div key={gi} className="space-y-1.5">
            {parsed.groups.length > 1 && (
              <div className="inline-block rounded-md bg-indigo-500/12 px-2 py-0.5 text-[11px] font-extrabold text-indigo-700 dark:text-indigo-300">
                {grp.title}
              </div>
            )}
            <div className="space-y-1.5">
              {grp.edges.map((edge, ei) => (
                <div key={ei} className="flex flex-wrap items-center gap-1.5 text-xs">
                  <button
                    type="button"
                    onClick={() => onNavigateLink?.(edge.from)}
                    className="rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-panel)] px-2.5 py-1 font-semibold text-[var(--text-primary)] shadow-2xs transition-colors hover:border-indigo-500 hover:text-indigo-700 dark:hover:text-indigo-300"
                  >
                    {edge.from}
                  </button>
                  <span className="inline-flex items-center gap-1 text-[11px] text-[var(--text-secondary)]">
                    <span>{edge.dashed ? '┄' : '──'}</span>
                    {edge.label && (
                      <span className="rounded bg-amber-500/15 px-1.5 py-0.2 text-[10px] font-semibold text-amber-800 dark:text-amber-200">
                        {edge.label}
                      </span>
                    )}
                    <span>→</span>
                  </span>
                  <button
                    type="button"
                    onClick={() => onNavigateLink?.(edge.to)}
                    className="rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-panel)] px-2.5 py-1 font-semibold text-[var(--text-primary)] shadow-2xs transition-colors hover:border-indigo-500 hover:text-indigo-700 dark:hover:text-indigo-300"
                  >
                    {edge.to}
                  </button>
                </div>
              ))}
              {grp.edges.length === 0 && grp.standaloneNodes.length > 0 && (
                <div className="flex flex-wrap gap-1.5 text-xs">
                  {grp.standaloneNodes.map((n, ni) => (
                    <button
                      key={ni}
                      type="button"
                      onClick={() => onNavigateLink?.(n)}
                      className="rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-panel)] px-2.5 py-1 font-semibold text-[var(--text-primary)] transition-colors hover:border-indigo-500 hover:text-indigo-700 dark:hover:text-indigo-300"
                    >
                      {n}
                    </button>
                  ))}
                </div>
              )}
            </div>
          </div>
        ))}
      </div>
    </div>
  );
};

const InlineFlashcardDeck: React.FC<{
  cards: Array<{ q: string; a: string }>;
  onNavigateLink?: (target: string) => void;
  onZoomImage?: (src: string, alt?: string) => void;
}> = ({ cards, onNavigateLink, onZoomImage }) => {
  const [viewMode, setViewMode] = useState<'deck' | 'list'>('deck');
  const [order, setOrder] = useState<number[]>(() => cards.map((_, idx) => idx));
  const [cursor, setCursor] = useState(0);
  const [flipped, setFlipped] = useState(false);
  const [masteredSet, setMasteredSet] = useState<Set<number>>(() => new Set());
  const [expandedList, setExpandedList] = useState<Set<number>>(() => new Set());

  useEffect(() => {
    setOrder(cards.map((_, idx) => idx));
    setCursor(0);
    setFlipped(false);
    setMasteredSet(new Set());
    setExpandedList(new Set());
  }, [cards]);

  if (cards.length === 0) return null;
  const activeOriginalIdx = order[Math.min(cursor, order.length - 1)] ?? 0;
  const activeCard = cards[activeOriginalIdx];

  const handleShuffle = () => {
    const next = [...order];
    for (let i = next.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [next[i], next[j]] = [next[j], next[i]];
    }
    setOrder(next);
    setCursor(0);
    setFlipped(false);
  };

  const handleStep = (delta: number) => {
    setCursor((prev) => (prev + delta + order.length) % order.length);
    setFlipped(false);
  };

  const progressPct = Math.round(((cursor + 1) / order.length) * 100);

  return (
    <div
      data-testid="inline-flashcard-deck"
      className="my-4 overflow-hidden rounded-2xl border border-indigo-500/30 bg-[var(--bg-card)]/65 shadow-2xs"
    >
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[var(--border-subtle)] bg-[var(--bg-panel)]/85 px-4 py-2.5 text-xs">
        <div className="flex items-center gap-2 font-extrabold">
          <span className="inline-flex items-center gap-1 text-indigo-700 dark:text-indigo-300">
            🎴 本节速测卡
          </span>
          <span className="rounded-full bg-indigo-500/12 px-2 py-0.5 font-mono text-[11px] font-bold text-indigo-700 dark:text-indigo-300">
            {viewMode === 'deck' ? `${cursor + 1} / ${cards.length}` : `${cards.length} 题`}
          </span>
          {masteredSet.size > 0 && (
            <span className="rounded-full bg-emerald-500/15 px-2 py-0.5 text-[10px] font-bold text-emerald-700 dark:text-emerald-300">
              ✅ 已掌握 {masteredSet.size}
            </span>
          )}
        </div>

        <div className="flex flex-wrap items-center gap-1.5">
          <button
            type="button"
            onClick={handleShuffle}
            className="rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-card)] px-2 py-1 text-[11px] font-semibold hover:border-indigo-500"
          >
            🔀 洗牌
          </button>
          <div className="inline-flex rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-card)] p-0.5 text-[11px] font-semibold">
            <button
              type="button"
              onClick={() => setViewMode('deck')}
              className={`rounded-md px-2 py-0.5 ${
                viewMode === 'deck' ? 'bg-indigo-600 text-white' : 'text-[var(--text-secondary)]'
              }`}
            >
              逐张翻卡
            </button>
            <button
              type="button"
              onClick={() => setViewMode('list')}
              className={`rounded-md px-2 py-0.5 ${
                viewMode === 'list' ? 'bg-indigo-600 text-white' : 'text-[var(--text-secondary)]'
              }`}
            >
              全览列表
            </button>
          </div>
        </div>
      </div>

      {viewMode === 'deck' ? (
        <div className="p-4">
          <div className="mb-3 h-1 w-full overflow-hidden rounded-full bg-[var(--border-subtle)]/70">
            <div
              className="h-full rounded-full bg-indigo-600 transition-all duration-200"
              style={{ width: `${progressPct}%` }}
            />
          </div>

          <div
            onClick={() => setFlipped((v) => !v)}
            className="cursor-pointer rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-panel)] p-4 transition-colors hover:border-indigo-500/50"
          >
            <div className="mb-1.5 flex items-center justify-between text-[11px] font-bold text-[var(--text-secondary)]">
              <span>第 {cursor + 1} 问 · 点击卡片或下方按钮{flipped ? '收起' : '揭晓'}答案</span>
              <span className={masteredSet.has(activeOriginalIdx) ? 'text-emerald-600' : ''}>
                {masteredSet.has(activeOriginalIdx) ? '已标记掌握' : '待自测'}
              </span>
            </div>
            <div className="font-semibold text-[var(--text-primary)]">
              <VaultMarkdownRenderer
                markdown={activeCard.q}
                onNavigateLink={onNavigateLink}
                onZoomImage={onZoomImage}
              />
            </div>

            {flipped && (
              <div
                onClick={(e) => e.stopPropagation()}
                className="fade-in-soft mt-3.5 border-t border-dashed border-[var(--border-subtle)] pt-3"
              >
                <div className="mb-1 text-[11px] font-extrabold text-emerald-700 dark:text-emerald-300">
                  💡 参考解析
                </div>
                <VaultMarkdownRenderer
                  markdown={activeCard.a}
                  onNavigateLink={onNavigateLink}
                  onZoomImage={onZoomImage}
                />
              </div>
            )}
          </div>

          <div className="mt-3 flex flex-wrap items-center justify-between gap-2 text-xs font-bold">
            <div className="flex items-center gap-1.5">
              <button
                type="button"
                onClick={() => handleStep(-1)}
                className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-panel)] px-3 py-1.5 hover:border-indigo-500 active:scale-95"
              >
                ← 上一张
              </button>
              <button
                type="button"
                onClick={() => setFlipped((v) => !v)}
                className="rounded-xl bg-indigo-600 px-3.5 py-1.5 text-white hover:bg-indigo-700 active:scale-95"
              >
                {flipped ? '隐藏答案' : '👀 显示答案'}
              </button>
              <button
                type="button"
                onClick={() => handleStep(1)}
                className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-panel)] px-3 py-1.5 hover:border-indigo-500 active:scale-95"
              >
                下一张 →
              </button>
            </div>

            <div className="flex items-center gap-1.5">
              <button
                type="button"
                onClick={() => {
                  setMasteredSet((prev) => {
                    const next = new Set(prev);
                    next.delete(activeOriginalIdx);
                    return next;
                  });
                  handleStep(1);
                }}
                className="rounded-xl border border-amber-500/35 bg-amber-500/12 px-2.5 py-1.5 text-[11px] text-amber-800 hover:bg-amber-500/20 dark:text-amber-300"
              >
                🔁 再看看
              </button>
              <button
                type="button"
                onClick={() => {
                  setMasteredSet((prev) => {
                    const next = new Set(prev);
                    next.add(activeOriginalIdx);
                    return next;
                  });
                  handleStep(1);
                }}
                className="rounded-xl border border-emerald-500/35 bg-emerald-500/12 px-2.5 py-1.5 text-[11px] text-emerald-700 hover:bg-emerald-500/20 dark:text-emerald-300"
              >
                ✅ 已掌握
              </button>
            </div>
          </div>
        </div>
      ) : (
        <div className="divide-y divide-[var(--border-subtle)] p-2">
          <div className="flex justify-end px-2 pb-2">
            <button
              type="button"
              onClick={() => {
                if (expandedList.size === cards.length) setExpandedList(new Set());
                else setExpandedList(new Set(cards.map((_, i) => i)));
              }}
              className="rounded-lg bg-[var(--bg-panel)] px-2.5 py-1 text-[11px] font-bold text-indigo-700 hover:bg-indigo-500/15 dark:text-indigo-300"
            >
              {expandedList.size === cards.length ? '全部折叠' : '全部展开答案'}
            </button>
          </div>
          {cards.map((c, idx) => {
            const isOpen = expandedList.has(idx);
            return (
              <div key={idx} className="p-2.5">
                <button
                  type="button"
                  onClick={() =>
                    setExpandedList((prev) => {
                      const next = new Set(prev);
                      if (next.has(idx)) next.delete(idx);
                      else next.add(idx);
                      return next;
                    })
                  }
                  className="flex w-full items-start gap-2 text-left text-xs font-bold"
                >
                  <span className="mt-0.5 shrink-0 rounded bg-indigo-500/15 px-1.5 py-0.2 font-mono text-[10px] text-indigo-700 dark:text-indigo-300">
                    Q{idx + 1}
                  </span>
                  <div className="min-w-0 flex-1">
                    <VaultMarkdownRenderer
                      markdown={c.q}
                      fontSize="sm"
                      onNavigateLink={onNavigateLink}
                      onZoomImage={onZoomImage}
                    />
                  </div>
                </button>
                {isOpen && (
                  <div className="fade-in-soft mt-2 ml-7 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-panel)] p-2.5">
                    <VaultMarkdownRenderer
                      markdown={c.a}
                      fontSize="sm"
                      onNavigateLink={onNavigateLink}
                      onZoomImage={onZoomImage}
                    />
                  </div>
                )}
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
};

export const VaultMarkdownRenderer: React.FC<VaultMarkdownRendererProps> = ({
  markdown,
  maskMode = 'off',
  maskGeneration = 0,
  forceRevealAll = false,
  fontSize = 'md',
  onNavigateLink,
  onZoomImage,
  protectedData,
}) => {
  const maskMath = maskMode === 'all' || maskMode === 'math';
  const maskBold = maskMode === 'all' || maskMode === 'bold';
  const bodySizeCls =
    fontSize === 'lg'
      ? 'text-[17px] leading-[1.86]'
      : fontSize === 'sm'
      ? 'text-[13px] leading-[1.74]'
      : 'text-[15px] leading-[1.82]';

  const data = useMemo(
    () => protectedData ?? protectMarkdownMath(markdown),
    [markdown, protectedData]
  );

  const renderInline = (text: string, keyPrefix: string, depth = 0): React.ReactNode[] => {
    const out: React.ReactNode[] = [];
    const tokenRe =
      /\u0000MATH_(\d+)\u0000|\u0000ICODE_(\d+)\u0000|!\[\[([^\]]+?)\]\]|\[\[([^\]]+?)\]\]|\*\*([^\n]+?)\*\*|==([^\n]+?)==|\[([^\]]+)\]\((https?:\/\/[^\s)]+)\)/g;
    let lastIndex = 0;
    let match: RegExpExecArray | null;
    let idx = 0;

    while ((match = tokenRe.exec(text)) !== null) {
      if (match.index > lastIndex) {
        out.push(text.slice(lastIndex, match.index));
      }
      const k = `${keyPrefix}-${idx++}`;

      if (match[1] !== undefined) {
        const item = data.mathStore[Number(match[1])];
        if (item) {
          const html = renderProtectedKatex(item.tex, item.display);
          if (item.display) {
            out.push(
              <MaskSpan
                key={k}
                enabled={maskMath}
                generation={maskGeneration}
                forceReveal={forceRevealAll}
                block
              >
                <div className="my-1.5 overflow-x-auto py-1" dangerouslySetInnerHTML={{ __html: html }} />
              </MaskSpan>
            );
          } else {
            out.push(
              <MaskSpan
                key={k}
                enabled={maskMath}
                generation={maskGeneration}
                forceReveal={forceRevealAll}
              >
                <span className="inline-block align-baseline" dangerouslySetInnerHTML={{ __html: html }} />
              </MaskSpan>
            );
          }
        }
      } else if (match[2] !== undefined) {
        const codeText = data.inlineCodes[Number(match[2])] ?? '';
        out.push(
          <code
            key={k}
            className="rounded bg-stone-500/12 px-1.5 py-0.5 font-mono text-[0.88em] text-rose-700 dark:text-rose-300"
          >
            {codeText}
          </code>
        );
      } else if (match[3] !== undefined) {
        const parts = match[3].split('|');
        const imgName = parts[0].trim();
        const widthHint = parts[1] && /^\d+$/.test(parts[1].trim()) ? Number(parts[1].trim()) : undefined;
        const src = vaultAssetUrl(imgName);
        out.push(
          <img
            key={k}
            src={src}
            alt={imgName}
            loading="lazy"
            style={widthHint ? { maxWidth: `${widthHint}px` } : undefined}
            onClick={() => onZoomImage?.(src, imgName)}
            className="my-2 max-h-[520px] max-w-full cursor-zoom-in rounded-xl border border-[var(--border-subtle)] bg-white p-1 object-contain shadow-2xs"
          />
        );
      } else if (match[4] !== undefined) {
        const [rawTarget, alias] = match[4].split('|');
        const target = rawTarget.replace(/\\+$/, '').split('#')[0].trim();
        const label = (alias || target).trim();
        out.push(
          <button
            key={k}
            type="button"
            onClick={() => onNavigateLink?.(target)}
            className="mx-0.5 inline-flex items-center gap-0.5 rounded-md border border-indigo-500/25 bg-indigo-500/10 px-1.5 py-0.2 text-[0.92em] font-semibold text-indigo-700 transition-colors hover:border-indigo-500/60 hover:bg-indigo-500/18 dark:text-indigo-300"
          >
            <span className="opacity-70">↗</span>
            <span>{label}</span>
          </button>
        );
      } else if (match[5] !== undefined) {
        const inner = match[5];
        out.push(
          <MaskSpan
            key={k}
            enabled={maskBold}
            generation={maskGeneration}
            forceReveal={forceRevealAll}
          >
            <strong className="font-bold text-[var(--text-primary)]">
              {depth < 3 ? renderInline(inner, `${k}-b`, depth + 1) : inner}
            </strong>
          </MaskSpan>
        );
      } else if (match[6] !== undefined) {
        const inner = match[6];
        out.push(
          <mark
            key={k}
            className="rounded bg-amber-300/45 px-1 text-[var(--text-primary)] dark:bg-amber-500/30"
          >
            {depth < 3 ? renderInline(inner, `${k}-hi`, depth + 1) : inner}
          </mark>
        );
      } else if (match[7] !== undefined && match[8] !== undefined) {
        out.push(
          <a
            key={k}
            href={match[8]}
            target="_blank"
            rel="noreferrer"
            className="font-semibold text-blue-600 underline hover:text-blue-700 dark:text-blue-400"
          >
            {match[7]}
          </a>
        );
      }

      lastIndex = tokenRe.lastIndex;
    }

    if (lastIndex < text.length) {
      out.push(text.slice(lastIndex));
    }
    return out;
  };

  // Block-level parser running on protected text
  const lines = data.text.split('\n');
  const blocks: React.ReactNode[] = [];
  let i = 0;
  let bIdx = 0;
  let headingIdx = 0;

  const isHiddenDataviewCode = (lang: string, code: string) => {
    if (lang !== 'dataview' && lang !== 'dataviewjs') return false;
    return parseDataviewFlashcards(code).length === 0;
  };

  while (i < lines.length) {
    const line = lines[i];

    // 0. Strip Obsidian auto-generated HTML marker comments (e.g. <!-- AUTO:... -->)
    if (/^\s*<!--[\s\S]*?-->\s*$/.test(line)) {
      i++;
      continue;
    }

    // 1. Standalone fenced code placeholder
    const codeMatch = line.match(/^\s*\u0000CODE_(\d+)\u0000\s*$/);
    if (codeMatch) {
      const cb = data.codeBlocks[Number(codeMatch[1])];
      if (cb && cb.code.trim()) {
        if (cb.lang === 'dataview' || cb.lang === 'dataviewjs') {
          const cards = parseDataviewFlashcards(cb.code);
          if (cards.length > 0) {
            blocks.push(
              <InlineFlashcardDeck
                key={`fc-${bIdx++}`}
                cards={cards}
                onNavigateLink={onNavigateLink}
                onZoomImage={onZoomImage}
              />
            );
          }
          // Non-flashcard Obsidian dataview blocks (评分按钮/本章题卡) are natively handled by UI & skipped cleanly
        } else if (cb.lang === 'mermaid') {
          blocks.push(<MermaidFlowCard key={`mm-${bIdx++}`} code={cb.code} onNavigateLink={onNavigateLink} />);
        } else {
          blocks.push(
            <pre
              key={`code-${bIdx++}`}
              className="my-2.5 overflow-x-auto rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-card)]/85 p-3.5 font-mono text-xs leading-relaxed text-[var(--text-primary)]"
            >
              <code>{cb.code}</code>
            </pre>
          );
        }
      }
      i++;
      continue;
    }

    // 2. Standalone display math placeholder
    const dispMathMatch = line.match(/^\s*\u0000MATH_(\d+)\u0000\s*$/);
    if (dispMathMatch) {
      const item = data.mathStore[Number(dispMathMatch[1])];
      if (item && item.display) {
        const html = renderProtectedKatex(item.tex, true);
        blocks.push(
          <MaskSpan
            key={`dm-${bIdx++}`}
            enabled={maskMath}
            generation={maskGeneration}
            forceReveal={forceRevealAll}
            block
          >
            <div
              className="my-2 overflow-x-auto rounded-xl bg-[var(--bg-card)]/60 px-3 py-2 text-center"
              dangerouslySetInnerHTML={{ __html: html }}
            />
          </MaskSpan>
        );
        i++;
        continue;
      }
    }

    // 3. Obsidian Callout > [!type] title
    const calloutMatch = line.match(/^>\s*\[!([^\]]+)\]([+-]?)\s*(.*)$/);
    if (calloutMatch) {
      const cType = calloutMatch[1].toLowerCase();
      const collapsedSign = calloutMatch[2];
      const cTitle = calloutMatch[3] || cType;
      const innerLines: string[] = [];
      i++;
      while (i < lines.length && (lines[i].startsWith('>') || lines[i].trim() === '>')) {
        innerLines.push(lines[i].replace(/^>\s?/, ''));
        i++;
      }
      const tone =
        cType === 'question'
          ? 'border-blue-500/35 border-l-4 border-l-blue-500 bg-blue-500/[0.06]'
          : cType === 'success' || cType === 'done'
          ? 'border-emerald-500/35 border-l-4 border-l-emerald-500 bg-emerald-500/[0.06]'
          : cType === 'warning' || cType === 'danger' || cType === 'bug'
          ? 'border-rose-500/35 border-l-4 border-l-rose-500 bg-rose-500/[0.06]'
          : cType === 'tip' || cType === 'hint'
          ? 'border-amber-500/35 border-l-4 border-l-amber-500 bg-amber-500/[0.06]'
          : 'border-indigo-500/35 border-l-4 border-l-indigo-500 bg-indigo-500/[0.05]';
      const calloutIcon =
        cType === 'abstract' || cType === 'summary'
          ? '✨'
          : cType === 'tip' || cType === 'hint'
          ? '💡'
          : cType === 'warning' || cType === 'danger' || cType === 'bug'
          ? '⚠️'
          : cType === 'example'
          ? '📝'
          : cType === 'question'
          ? '❓'
          : cType === 'success' || cType === 'done'
          ? '✅'
          : '📌';

      const bodyNode = (
        <div className="mt-2">
          <VaultMarkdownRenderer
            markdown=""
            protectedData={{ ...data, text: innerLines.join('\n') }}
            maskMode={maskMode}
            maskGeneration={maskGeneration}
            forceRevealAll={forceRevealAll}
            fontSize={fontSize}
            onNavigateLink={onNavigateLink}
            onZoomImage={onZoomImage}
          />
        </div>
      );

      if (collapsedSign === '-' || collapsedSign === '+') {
        blocks.push(
          <details
            key={`co-${bIdx++}`}
            open={collapsedSign === '+'}
            className={`my-3 rounded-2xl border p-3.5 ${tone}`}
          >
            <summary className="cursor-pointer text-xs font-extrabold">
              <span className="mr-1.5">{calloutIcon}</span>
              {renderInline(cTitle, `cot-${bIdx}`)}
            </summary>
            {bodyNode}
          </details>
        );
      } else {
        blocks.push(
          <div key={`co-${bIdx++}`} className={`my-3 rounded-2xl border p-3.5 ${tone}`}>
            <div className="text-xs font-extrabold">
              <span className="mr-1.5">{calloutIcon}</span>
              {renderInline(cTitle, `cot-${bIdx}`)}
            </div>
            {bodyNode}
          </div>
        );
      }
      continue;
    }

    // 4. Plain blockquote
    if (line.startsWith('>')) {
      const qLines: string[] = [];
      while (i < lines.length && lines[i].startsWith('>')) {
        qLines.push(lines[i].replace(/^>\s?/, ''));
        i++;
      }
      blocks.push(
        <blockquote
          key={`bq-${bIdx++}`}
          className={`my-2.5 rounded-r-xl border-l-4 border-indigo-500/50 bg-[var(--bg-card)]/60 py-2 pl-3.5 pr-3 text-[var(--text-secondary)] ${bodySizeCls}`}
        >
          <VaultMarkdownRenderer
            markdown=""
            protectedData={{ ...data, text: qLines.join('\n') }}
            maskMode={maskMode}
            maskGeneration={maskGeneration}
            forceRevealAll={forceRevealAll}
            fontSize={fontSize}
            onNavigateLink={onNavigateLink}
            onZoomImage={onZoomImage}
          />
        </blockquote>
      );
      continue;
    }

    // 5. Headings (suppress trailing empty Obsidian sections like `## 复习评分` / `## 本章题卡` whose only body is a hidden dataviewjs block)
    const hMatch = line.match(/^(#{1,4})\s+(.+)$/);
    if (hMatch) {
      const level = hMatch[1].length;
      const headingRaw = hMatch[2].trim();
      if (headingRaw === '复习评分' || headingRaw === '本章题卡') {
        let peek = i + 1;
        while (peek < lines.length && !lines[peek].trim()) peek++;
        const nextCbMatch = peek < lines.length ? lines[peek].match(/^\s*\u0000CODE_(\d+)\u0000\s*$/) : null;
        if (nextCbMatch) {
          const nextCb = data.codeBlocks[Number(nextCbMatch[1])];
          if (nextCb && isHiddenDataviewCode(nextCb.lang, nextCb.code)) {
            i = peek + 1;
            continue;
          }
        }
      }
      const anchorId = !protectedData && level <= 3 ? `vault-h-${headingIdx++}` : undefined;
      const cls =
        level === 1
          ? 'scroll-mt-4 mt-2 mb-3 text-xl font-extrabold tracking-tight border-b border-[var(--border-subtle)] pb-2'
          : level === 2
          ? 'scroll-mt-4 mt-6 mb-2.5 flex items-center gap-2 border-l-4 border-indigo-500 pl-2.5 text-[16px] font-extrabold text-indigo-700 dark:text-indigo-300'
          : level === 3
          ? 'scroll-mt-4 mt-4 mb-1.5 text-[14px] font-bold text-[var(--text-primary)]'
          : 'scroll-mt-4 mt-3 mb-1 text-xs font-bold text-[var(--text-secondary)]';
      blocks.push(
        <div key={`h-${bIdx++}`} id={anchorId} className={cls}>
          <span>{renderInline(hMatch[2], `h-${bIdx}`)}</span>
        </div>
      );
      i++;
      continue;
    }

    // 6. Horizontal rule
    if (/^---+$/.test(line.trim())) {
      blocks.push(<hr key={`hr-${bIdx++}`} className="my-3 border-[var(--border-subtle)]" />);
      i++;
      continue;
    }

    // 7. Markdown Table (pipes inside math are already safely protected!)
    if (line.includes('|') && i + 1 < lines.length && /^\s*\|?\s*[-:]+/.test(lines[i + 1])) {
      const tLines: string[] = [];
      while (i < lines.length && lines[i].includes('|')) {
        tLines.push(lines[i]);
        i++;
      }
      const headers = splitTableRowSafe(tLines[0]);
      const rows = tLines.slice(2).map(splitTableRowSafe);
      blocks.push(
        <div key={`tbl-${bIdx++}`} className="my-3 overflow-x-auto rounded-xl border border-[var(--border-subtle)] shadow-2xs">
          <table className="w-full border-collapse text-[13px] leading-relaxed">
            <thead>
              <tr className="bg-[var(--bg-card)]">
                {headers.map((h, hi) => (
                  <th key={hi} className="border-b border-[var(--border-subtle)] px-3.5 py-2 text-left text-xs font-extrabold">
                    {renderInline(h, `th-${bIdx}-${hi}`)}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {rows.map((row, ri) => (
                <tr
                  key={ri}
                  className="border-t border-[var(--border-subtle)]/70 even:bg-[var(--bg-card)]/35 hover:bg-indigo-500/[0.04]"
                >
                  {row.map((cell, ci) => {
                    const cellParts = cell.split(/<br\s*\/?>/gi);
                    return (
                      <td key={ci} className="px-3.5 py-2 align-top">
                        {cellParts.length === 1 ? (
                          renderInline(cell, `td-${bIdx}-${ri}-${ci}`)
                        ) : (
                          <div className="space-y-1">
                            {cellParts.map((part, pi) => (
                              <div key={pi}>{renderInline(part, `td-${bIdx}-${ri}-${ci}-${pi}`)}</div>
                            ))}
                          </div>
                        )}
                      </td>
                    );
                  })}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      );
      continue;
    }

    // 8. Bullet / Numbered / Task list
    if (/^\s*(?:[-*+]|\d+\.)\s+/.test(line)) {
      const listItems: Array<{ checked: boolean | null; text: string }> = [];
      while (i < lines.length && /^\s*(?:[-*+]|\d+\.)\s+/.test(lines[i])) {
        const stripped = lines[i].replace(/^\s*(?:[-*+]|\d+\.)\s+/, '');
        const task = stripped.match(/^\[([ xX])\]\s+(.*)$/);
        if (task) {
          listItems.push({ checked: task[1].toLowerCase() === 'x', text: task[2] });
        } else {
          listItems.push({ checked: null, text: stripped });
        }
        i++;
      }
      blocks.push(
        <ul key={`ul-${bIdx++}`} className={`my-2 space-y-1.5 pl-5 list-disc ${bodySizeCls}`}>
          {listItems.map((it, li) => (
            <li key={li} className={it.checked !== null ? 'list-none -ml-3 flex items-start gap-1.5' : undefined}>
              {it.checked !== null && (
                <input type="checkbox" readOnly checked={it.checked} className="mt-1 h-3.5 w-3.5 accent-indigo-600" />
              )}
              <span>{renderInline(it.text, `li-${bIdx}-${li}`)}</span>
            </li>
          ))}
        </ul>
      );
      continue;
    }

    // 9. Blank line
    if (!line.trim()) {
      i++;
      continue;
    }

    // 10. Regular paragraph
    blocks.push(
      <p key={`p-${bIdx++}`} className={`my-1.5 ${bodySizeCls}`}>
        {renderInline(line, `p-${bIdx}`)}
      </p>
    );
    i++;
  }

  return <div className="space-y-0.5 break-words">{blocks}</div>;
};
