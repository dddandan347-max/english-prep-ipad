import React, { useEffect, useState } from 'react';
import katex from 'katex';
import 'katex/dist/katex.min.css';
import { vaultAssetUrl } from '@/services/vaultService';

export type MaskMode = 'off' | 'all' | 'math' | 'bold';

interface VaultMarkdownRendererProps {
  markdown: string;
  maskMode?: MaskMode;
  maskGeneration?: number;
  forceRevealAll?: boolean;
  onNavigateLink?: (target: string) => void;
  onZoomImage?: (src: string, alt?: string) => void;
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

function renderMathHtml(tex: string, displayMode: boolean): string {
  try {
    return katex.renderToString(tex.trim(), {
      displayMode,
      throwOnError: false,
      strict: false,
    });
  } catch {
    return tex;
  }
}

export const VaultMarkdownRenderer: React.FC<VaultMarkdownRendererProps> = ({
  markdown,
  maskMode = 'off',
  maskGeneration = 0,
  forceRevealAll = false,
  onNavigateLink,
  onZoomImage,
}) => {
  const maskMath = maskMode === 'all' || maskMode === 'math';
  const maskBold = maskMode === 'all' || maskMode === 'bold';

  const renderInline = (text: string, keyPrefix: string): React.ReactNode[] => {
    const out: React.ReactNode[] = [];
    // Tokenize: ![[img]], [[link]], **bold**, `code`, $inlineMath$, [mdLink](url)
    const tokenRe =
      /!\[\[([^\]]+?)\]\]|\[\[([^\]]+?)\]\]|\$\$([\s\S]+?)\$\$|\$([^$\n]+?)\$|\*\*([^*]+?)\*\*|`([^`]+?)`|\[([^\]]+)\]\((https?:\/\/[^\s)]+)\)/g;
    let lastIndex = 0;
    let match: RegExpExecArray | null;
    let idx = 0;

    while ((match = tokenRe.exec(text)) !== null) {
      if (match.index > lastIndex) {
        out.push(text.slice(lastIndex, match.index));
      }
      const k = `${keyPrefix}-${idx++}`;
      if (match[1] !== undefined) {
        const parts = match[1].split('|');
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
      } else if (match[2] !== undefined) {
        const [rawTarget, alias] = match[2].split('|');
        const target = rawTarget.split('#')[0].trim();
        const label = (alias || target).trim();
        out.push(
          <button
            key={k}
            type="button"
            onClick={() => onNavigateLink?.(target)}
            className="mx-0.5 inline-flex items-center rounded bg-indigo-500/12 px-1.5 py-0.2 font-semibold text-indigo-700 hover:bg-indigo-500/22 hover:underline dark:text-indigo-300"
          >
            [[{label}]]
          </button>
        );
      } else if (match[3] !== undefined) {
        const html = renderMathHtml(match[3], true);
        out.push(
          <MaskSpan
            key={k}
            enabled={maskMath}
            generation={maskGeneration}
            forceReveal={forceRevealAll}
            block
          >
            <div className="overflow-x-auto py-1" dangerouslySetInnerHTML={{ __html: html }} />
          </MaskSpan>
        );
      } else if (match[4] !== undefined) {
        const html = renderMathHtml(match[4], false);
        out.push(
          <MaskSpan key={k} enabled={maskMath} generation={maskGeneration} forceReveal={forceRevealAll}>
            <span className="inline-block align-baseline" dangerouslySetInnerHTML={{ __html: html }} />
          </MaskSpan>
        );
      } else if (match[5] !== undefined) {
        out.push(
          <MaskSpan key={k} enabled={maskBold} generation={maskGeneration} forceReveal={forceRevealAll}>
            <strong className="font-bold text-[var(--text-primary)]">{match[5]}</strong>
          </MaskSpan>
        );
      } else if (match[6] !== undefined) {
        out.push(
          <code
            key={k}
            className="rounded bg-stone-500/12 px-1.5 py-0.5 font-mono text-[0.88em] text-rose-700 dark:text-rose-300"
          >
            {match[6]}
          </code>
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

  // Block-level parser
  const lines = markdown.replace(/\r\n/g, '\n').split('\n');
  const blocks: React.ReactNode[] = [];
  let i = 0;
  let bIdx = 0;

  while (i < lines.length) {
    const line = lines[i];

    // 1. Fenced code block (```dataview / ```dataviewjs / regular)
    if (line.trim().startsWith('```')) {
      const lang = line.trim().slice(3).trim().toLowerCase();
      const codeLines: string[] = [];
      i++;
      while (i < lines.length && !lines[i].trim().startsWith('```')) {
        codeLines.push(lines[i]);
        i++;
      }
      i++; // skip closing ```
      if (lang === 'dataview' || lang === 'dataviewjs') {
        blocks.push(
          <div
            key={`dv-${bIdx++}`}
            className="my-2 rounded-xl border border-dashed border-[var(--border-subtle)] bg-[var(--bg-card)]/70 px-3 py-1.5 text-[11px] text-[var(--text-secondary)]"
          >
            📊 Obsidian Dataview 交互区（做题/复习排期已由顶部「✍️ 做题模式 / 🔁 复习模式」原生接管）
          </div>
        );
      } else {
        blocks.push(
          <pre
            key={`code-${bIdx++}`}
            className="my-2 overflow-x-auto rounded-xl border border-[var(--border-subtle)] bg-stone-900 p-3 font-mono text-xs text-stone-100"
          >
            <code>{codeLines.join('\n')}</code>
          </pre>
        );
      }
      continue;
    }

    // 2. Display math block $$ ... $$
    if (line.trim().startsWith('$$')) {
      let mathBody = '';
      const trimmed = line.trim();
      if (trimmed.length > 4 && trimmed.endsWith('$$')) {
        mathBody = trimmed.slice(2, -2);
        i++;
      } else {
        const mathLines = [trimmed.slice(2)];
        i++;
        while (i < lines.length && !lines[i].trim().endsWith('$$')) {
          mathLines.push(lines[i]);
          i++;
        }
        if (i < lines.length) {
          mathLines.push(lines[i].trim().slice(0, -2));
          i++;
        }
        mathBody = mathLines.join('\n');
      }
      const html = renderMathHtml(mathBody, true);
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
      continue;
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
          ? 'border-blue-500/40 bg-blue-500/[0.06]'
          : cType === 'success' || cType === 'done'
          ? 'border-emerald-500/40 bg-emerald-500/[0.06]'
          : cType === 'warning' || cType === 'danger' || cType === 'bug'
          ? 'border-rose-500/40 bg-rose-500/[0.06]'
          : 'border-indigo-500/35 bg-indigo-500/[0.05]';

      const bodyNode = (
        <div className="mt-2">
          <VaultMarkdownRenderer
            markdown={innerLines.join('\n')}
            maskMode={maskMode}
            maskGeneration={maskGeneration}
            forceRevealAll={forceRevealAll}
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
            className={`my-2.5 rounded-2xl border p-3.5 ${tone}`}
          >
            <summary className="cursor-pointer text-xs font-extrabold">{renderInline(cTitle, `cot-${bIdx}`)}</summary>
            {bodyNode}
          </details>
        );
      } else {
        blocks.push(
          <div key={`co-${bIdx++}`} className={`my-2.5 rounded-2xl border p-3.5 ${tone}`}>
            <div className="text-xs font-extrabold">{renderInline(cTitle, `cot-${bIdx}`)}</div>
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
          className="my-2 border-l-4 border-indigo-500/50 bg-[var(--bg-card)]/60 py-1.5 pl-3 pr-2 text-sm text-[var(--text-secondary)]"
        >
          {qLines.map((ql, qi) => (
            <p key={qi} className="leading-relaxed">
              {renderInline(ql, `bq-${bIdx}-${qi}`)}
            </p>
          ))}
        </blockquote>
      );
      continue;
    }

    // 5. Headings
    const hMatch = line.match(/^(#{1,4})\s+(.+)$/);
    if (hMatch) {
      const level = hMatch[1].length;
      const cls =
        level === 1
          ? 'mt-4 mb-2 text-xl font-extrabold border-b border-[var(--border-subtle)] pb-1.5'
          : level === 2
          ? 'mt-4 mb-1.5 text-base font-extrabold text-indigo-700 dark:text-indigo-300'
          : level === 3
          ? 'mt-3 mb-1 text-sm font-bold'
          : 'mt-2 mb-1 text-xs font-bold text-[var(--text-secondary)]';
      blocks.push(
        <div key={`h-${bIdx++}`} className={cls}>
          {renderInline(hMatch[2], `h-${bIdx}`)}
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

    // 7. Markdown Table
    if (line.includes('|') && i + 1 < lines.length && /^\s*\|?\s*[-:]+/.test(lines[i + 1])) {
      const tLines: string[] = [];
      while (i < lines.length && lines[i].includes('|')) {
        tLines.push(lines[i]);
        i++;
      }
      const parseRow = (r: string) =>
        r
          .trim()
          .replace(/^\|/, '')
          .replace(/\|$/, '')
          .split('|')
          .map((c) => c.trim());
      const headers = parseRow(tLines[0]);
      const rows = tLines.slice(2).map(parseRow);
      blocks.push(
        <div key={`tbl-${bIdx++}`} className="my-2.5 overflow-x-auto rounded-xl border border-[var(--border-subtle)]">
          <table className="w-full border-collapse text-xs">
            <thead>
              <tr className="bg-[var(--bg-card)]">
                {headers.map((h, hi) => (
                  <th key={hi} className="border-b border-[var(--border-subtle)] px-3 py-2 text-left font-bold">
                    {renderInline(h, `th-${bIdx}-${hi}`)}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {rows.map((row, ri) => (
                <tr key={ri} className="border-t border-[var(--border-subtle)]/70">
                  {row.map((cell, ci) => (
                    <td key={ci} className="px-3 py-1.5 align-top">
                      {renderInline(cell, `td-${bIdx}-${ri}-${ci}`)}
                    </td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      );
      continue;
    }

    // 8. Bullet / Numbered list
    if (/^\s*(?:[-*+]|\d+\.)\s+/.test(line)) {
      const listItems: string[] = [];
      while (i < lines.length && /^\s*(?:[-*+]|\d+\.)\s+/.test(lines[i])) {
        listItems.push(lines[i].replace(/^\s*(?:[-*+]|\d+\.)\s+/, ''));
        i++;
      }
      blocks.push(
        <ul key={`ul-${bIdx++}`} className="my-2 space-y-1 pl-5 list-disc text-sm leading-relaxed">
          {listItems.map((it, li) => (
            <li key={li}>{renderInline(it, `li-${bIdx}-${li}`)}</li>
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
      <p key={`p-${bIdx++}`} className="my-1.5 text-sm leading-relaxed">
        {renderInline(line, `p-${bIdx}`)}
      </p>
    );
    i++;
  }

  return <div className="space-y-0.5 break-words">{blocks}</div>;
};
