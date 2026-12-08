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
  const cells: string[] = [];
  let cur = '';
  let wikiDepth = 0;
  for (let i = 0; i < trimmed.length; i++) {
    const ch = trimmed[i];
    if (ch === '\\' && trimmed[i + 1] === '|') {
      cur += '|';
      i++;
      continue;
    }
    if (ch === '[' && trimmed[i + 1] === '[') {
      wikiDepth++;
      cur += '[[';
      i++;
      continue;
    }
    if (ch === ']' && trimmed[i + 1] === ']' && wikiDepth > 0) {
      wikiDepth--;
      cur += ']]';
      i++;
      continue;
    }
    if (ch === '|' && wikiDepth === 0) {
      cells.push(cur.trim());
      cur = '';
      continue;
    }
    cur += ch;
  }
  cells.push(cur.trim());
  return cells;
}

export interface VaultHeadingItem {
  id: string;
  level: number;
  text: string;
}

/**
 * Extracts H1-H3 headings outside fenced code blocks and blockquotes, matching
 * VaultMarkdownRenderer's top-level `vault-h-${idx}` DOM anchors deterministically.
 */
export function extractMarkdownHeadings(markdown: string): VaultHeadingItem[] {
  if (!markdown) return [];
  const data = protectMarkdownMath(markdown);
  const lines = data.text.split('\n');
  const out: VaultHeadingItem[] = [];
  let i = 0;

  while (i < lines.length) {
    const line = lines[i];
    if (line.startsWith('>')) {
      while (i < lines.length && (lines[i].startsWith('>') || lines[i].trim() === '>')) {
        i++;
      }
      continue;
    }
    const match = line.match(/^(#{1,3})\s+(.+)$/);
    if (match) {
      let clean = match[2].trim();
      clean = clean
        .replace(/\u0000MATH_(\d+)\u0000/g, (_m, n) => {
          const item = data.mathStore[Number(n)];
          return item ? `$${item.tex}$` : '';
        })
        .replace(/\u0000ICODE_(\d+)\u0000/g, (_m, n) => data.inlineCodes[Number(n)] ?? '')
        .replace(/!\[\[[^\]]+?\]\]/g, '')
        .replace(/\[\[([^\]]+?)\]\]/g, (_m, raw: string) => {
          const [t, alias] = raw.split('|');
          return (alias || t.split('#')[0]).trim();
        })
        .replace(/\*\*([^\n]+?)\*\*/g, '$1')
        .replace(/==([^\n]+?)==/g, '$1')
        .replace(/\[([^\]]+)\]\((https?:\/\/[^\s)]+)\)/g, '$1')
        .trim();
      if (clean) {
        out.push({
          id: `vault-h-${out.length}`,
          level: match[1].length,
          text: clean,
        });
      }
    }
    i++;
  }

  return out;
}

export interface MermaidFlowEdge {
  from: string;
  to: string;
  label?: string;
  dashed?: boolean;
}

export interface MermaidFlowGroup {
  title: string;
  edges: MermaidFlowEdge[];
  standaloneNodes: string[];
}

export interface ParsedMermaidGraph {
  groups: MermaidFlowGroup[];
}

function cleanMermaidLabel(raw: string): string {
  return raw
    .trim()
    .replace(/^["']|["']$/g, '')
    .replace(/<br\s*\/?>/gi, ' · ')
    .replace(/\s+/g, ' ')
    .trim();
}

/**
 * Parses Obsidian/Kaoyan Mermaid `graph` / `flowchart` blocks into structured
 * groups & labeled edges so notes can render native theme-friendly cards
 * without dark boxes or external heavy SVG runtimes.
 */
export function parseSimpleMermaidGraph(code: string): ParsedMermaidGraph | null {
  const lines = code
    .replace(/\r\n/g, '\n')
    .split('\n')
    .map((l) => l.trim())
    .filter((l) => l && !l.startsWith('%%'));

  if (lines.length === 0) return null;
  if (!/^(graph|flowchart)\b/i.test(lines[0])) return null;

  const nodeLabels = new Map<string, string>();
  const groups: MermaidFlowGroup[] = [];
  const stack: MermaidFlowGroup[] = [];
  let rootGroup: MermaidFlowGroup | null = null;

  const ensureGroup = (): MermaidFlowGroup => {
    if (stack.length > 0) return stack[stack.length - 1];
    if (!rootGroup) {
      rootGroup = {
        title: groups.length > 0 ? '跨模块关联' : '知识脉络',
        edges: [],
        standaloneNodes: [],
      };
      groups.push(rootGroup);
    }
    return rootGroup;
  };

  const resolveToken = (token: string): string => {
    const t = token.trim();
    const m = /^([A-Za-z0-9_-]+)\s*(?:\[\s*([\s\S]+?)\s*\]|\(\s*([\s\S]+?)\s*\)|\{\s*([\s\S]+?)\s*\})$/.exec(t);
    if (m) {
      const id = m[1];
      const lbl = cleanMermaidLabel(m[2] ?? m[3] ?? m[4] ?? id);
      nodeLabels.set(id, lbl);
      return lbl;
    }
    const bare = /^([A-Za-z0-9_-]+)$/.exec(t);
    if (bare) {
      return nodeLabels.get(bare[1]) || bare[1];
    }
    return cleanMermaidLabel(t);
  };

  for (let i = 1; i < lines.length; i++) {
    const line = lines[i];
    if (/^(style|classDef|class|click|linkStyle|direction)\b/i.test(line)) continue;

    const subMatch = /^subgraph\s+(.+)$/i.exec(line);
    if (subMatch) {
      const g: MermaidFlowGroup = {
        title: cleanMermaidLabel(subMatch[1]) || '分组',
        edges: [],
        standaloneNodes: [],
      };
      groups.push(g);
      stack.push(g);
      continue;
    }

    if (/^end$/i.test(line)) {
      if (stack.length > 0) stack.pop();
      continue;
    }

    // Parse common Mermaid edge forms:
    // A -.label.-> B | A -.-> B | A -->|label| B | A -- label --> B | A --> B | A ==> B
    let matchedEdge = false;
    const edgePatterns: Array<{ re: RegExp; dashed: boolean; hasLabel: boolean }> = [
      { re: /^(.+?)\s+-\.\s*([^.]+?)\s*\.->\s+(.+)$/, dashed: true, hasLabel: true },
      { re: /^(.+?)\s+-\.->\|([^|]+)\|\s*(.+)$/, dashed: true, hasLabel: true },
      { re: /^(.+?)\s+-\.->\s+(.+)$/, dashed: true, hasLabel: false },
      { re: /^(.+?)\s+-->\|([^|]+)\|\s*(.+)$/, dashed: false, hasLabel: true },
      { re: /^(.+?)\s+--\s+([^-]+?)\s+-->\s+(.+)$/, dashed: false, hasLabel: true },
      { re: /^(.+?)\s+(?:-->|==>|---|->)\s+(.+)$/, dashed: false, hasLabel: false },
    ];

    for (const pat of edgePatterns) {
      const em = pat.re.exec(line);
      if (em) {
        const from = resolveToken(em[1]);
        const label = pat.hasLabel ? cleanMermaidLabel(em[2]) : undefined;
        const to = resolveToken(pat.hasLabel ? em[3] : em[2]);
        ensureGroup().edges.push({ from, to, label, dashed: pat.dashed });
        matchedEdge = true;
        break;
      }
    }

    if (!matchedEdge) {
      const lbl = resolveToken(line);
      if (lbl) {
        const g = ensureGroup();
        if (!g.standaloneNodes.includes(lbl)) g.standaloneNodes.push(lbl);
      }
    }
  }

  const nonEmpty = groups.filter((g) => g.edges.length > 0 || g.standaloneNodes.length > 0);
  if (nonEmpty.length === 0) return null;
  return { groups: nonEmpty };
}
