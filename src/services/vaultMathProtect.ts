import katex from 'katex';

export interface ProtectedMathItem {
  tex: string;
  display: boolean;
}

export interface ProtectedCodeBlock {
  lang: string;
  code: string;
}

export interface ProtectedMarkdown {
  text: string;
  mathStore: ProtectedMathItem[];
  codeBlocks: ProtectedCodeBlock[];
  inlineCodes: string[];
}

export const KATEX_MACROS: Record<string, string> = {
  '\\C': '\\mathbb{C}',
  '\\R': '\\mathbb{R}',
  '\\Z': '\\mathbb{Z}',
  '\\N': '\\mathbb{N}',
  '\\dd': '\\mathrm{d}',
};

const FENCE_RE = /^[ \t]*```([a-zA-Z0-9_+-]*)[ \t]*\n([\s\S]*?)^[ \t]*```[ \t]*$/gm;
const COMMENT_RE = /%%[\s\S]*?%%/g;
const HTML_COMMENT_LINE_RE = /^[ \t]*<!--[^\n]*-->[ \t]*\n?/gm;
const INLINE_CODE_RE = /`([^`\n]+)`/g;
const MATH_PROTECT_RE =
  /\$\$([\s\S]+?)\$\$|\\\[([\s\S]+?)\\\]|(?<!\\)\$(?!\$)((?:\\.|[^$\\\n])+?)\$|\\\(((?:\\.|[^\\\n]|\\(?!\)))+?)\\\)/g;

/**
 * Protects code blocks, inline code, comments, and all LaTeX formulas BEFORE
 * any Markdown splitting (tables, bold, callouts, lists) can slice inside math.
 */
export function protectMarkdownMath(markdown: string): ProtectedMarkdown {
  const codeBlocks: ProtectedCodeBlock[] = [];
  const inlineCodes: string[] = [];
  const mathStore: ProtectedMathItem[] = [];

  let text = markdown.replace(/\r\n/g, '\n');

  text = text.replace(FENCE_RE, (_m, lang: string, code: string) => {
    const idx = codeBlocks.length;
    codeBlocks.push({ lang: String(lang || '').trim().toLowerCase(), code: String(code || '') });
    return `\u0000CODE_${idx}\u0000`;
  });

  text = text.replace(COMMENT_RE, '');
  text = text.replace(HTML_COMMENT_LINE_RE, '');

  text = text.replace(INLINE_CODE_RE, (_m, code: string) => {
    const idx = inlineCodes.length;
    inlineCodes.push(code);
    return `\u0000ICODE_${idx}\u0000`;
  });

  text = text.replace(
    MATH_PROTECT_RE,
    (
      _m,
      dollarDisp?: string,
      bracketDisp?: string,
      dollarInline?: string,
      parenInline?: string
    ) => {
      const display = dollarDisp !== undefined || bracketDisp !== undefined;
      let tex = dollarDisp ?? bracketDisp ?? dollarInline ?? parenInline ?? '';
      if (display) {
        tex = tex
          .split('\n')
          .map((ln) => ln.replace(/^[ \t]*>[ \t]?/, ''))
          .join('\n');
      }
      const idx = mathStore.length;
      mathStore.push({ tex: tex.trim(), display });
      return `\u0000MATH_${idx}\u0000`;
    }
  );

  return { text, mathStore, codeBlocks, inlineCodes };
}

export function renderProtectedKatex(tex: string, displayMode: boolean): string {
  const cleaned = tex.trim();
  if (!cleaned) return '';
  const effectiveDisplay = displayMode || /\\tag\b/.test(cleaned);
  try {
    return katex.renderToString(cleaned, {
      displayMode: effectiveDisplay,
      throwOnError: false,
      strict: false,
      trust: false,
      macros: KATEX_MACROS,
    });
  } catch {
    return cleaned;
  }
}

export function splitTableRowSafe(row: string): string[] {
  const trimmed = row.trim().replace(/^\|/, '').replace(/\|$/, '');
  return trimmed.split(/(?<!\\)\|/).map((c) => c.trim().replace(/\\\|/g, '|'));
}
