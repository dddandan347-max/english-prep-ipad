import type { InkStroke } from '@/types/ink';

export interface NoteFlashcard {
  id: string;
  prompt: string;
  answer: string;
  tag: string;
}

/**
 * Extracts study flashcards from Markdown notes:
 * 1) `> [!question]` + following answer line / callout
 * 2) Lines containing `==highlight==` or `**key point**`
 */
export function extractNoteFlashcards(markdown: string): NoteFlashcard[] {
  if (!markdown.trim()) return [];
  const lines = markdown.replace(/\r\n/g, '\n').split('\n');
  const cards: NoteFlashcard[] = [];
  const seen = new Set<string>();

  const cleanText = (s: string) =>
    s
      .replace(/!\[\[[^\]]+?\]\]/g, '')
      .replace(/\[\[([^\]|]+)\|([^\]]+)\]\]/g, '$2')
      .replace(/\[\[([^\]]+)\]\]/g, '$1')
      .trim();

  // 1) Callout Q&A pairs
  for (let i = 0; i < lines.length; i++) {
    const qm = /^>\s*\[!question\][+-]?\s*(.*)$/i.exec(lines[i]);
    if (qm) {
      const qTitle = cleanText(qm[1] || '思考自测');
      const bodyLines: string[] = [];
      let j = i + 1;
      while (j < lines.length && lines[j].startsWith('>')) {
        bodyLines.push(lines[j].replace(/^>\s?/, ''));
        j++;
      }
      const bodyStr = cleanText(bodyLines.join('\n'));
      if (qTitle && bodyStr && !seen.has(qTitle)) {
        seen.add(qTitle);
        cards.push({ id: `fc-co-${cards.length}`, prompt: qTitle, answer: bodyStr, tag: '自测题' });
      }
    }
  }

  // 2) Highlight / Strong emphasis cloze lines outside code blocks
  let inCode = false;
  for (const raw of lines) {
    if (/^\s*```/.test(raw)) {
      inCode = !inCode;
      continue;
    }
    if (inCode || raw.startsWith('#') || raw.startsWith('>')) continue;
    const stripped = raw.replace(/^\s*[-*+]\s+/, '').trim();
    if (!stripped || stripped.length < 8) continue;

    const hlMatch = /==([^\n]{2,80})==/.exec(stripped);
    const boldMatch = /\*\*([^\n]{2,80})\*\*/.exec(stripped);
    const target = hlMatch?.[1] || boldMatch?.[1];
    if (!target) continue;

    const fullClean = cleanText(stripped.replace(/==/g, '').replace(/\*\*/g, ''));
    const masked = cleanText(
      stripped
        .replace(hlMatch ? /==([^\n]{2,80})==/ : /\*\*([^\n]{2,80})\*\*/, '【 ______ 】')
        .replace(/==/g, '')
        .replace(/\*\*/g, '')
    );
    if (masked && fullClean && masked !== fullClean && !seen.has(fullClean)) {
      seen.add(fullClean);
      cards.push({
        id: `fc-mk-${cards.length}`,
        prompt: masked,
        answer: `重点：**${target.trim()}**\n\n完整表述：${fullClean}`,
        tag: hlMatch ? '高亮记忆' : '核心结论',
      });
    }
    if (cards.length >= 40) break;
  }

  return cards;
}

// #17 Favorites, Recent notes & Scroll position memory
const FAV_KEY = 'engprep_vault_favorites';
const RECENT_KEY = 'engprep_vault_recent';
const SCROLL_KEY = 'engprep_vault_scroll';

export function loadFavoriteNotes(): string[] {
  try {
    const raw = localStorage.getItem(FAV_KEY);
    if (raw) {
      const arr = JSON.parse(raw);
      return Array.isArray(arr) ? arr.filter((x): x is string => typeof x === 'string') : [];
    }
  } catch {
    // ignore
  }
  return [];
}

export function toggleFavoriteNote(rel: string): string[] {
  const cur = loadFavoriteNotes();
  const next = cur.includes(rel) ? cur.filter((r) => r !== rel) : [rel, ...cur.slice(0, 49)];
  try {
    localStorage.setItem(FAV_KEY, JSON.stringify(next));
  } catch {
    // ignore
  }
  return next;
}

export interface RecentNoteEntry {
  rel: string;
  title: string;
  ts: number;
}

export function loadRecentNotes(): RecentNoteEntry[] {
  try {
    const raw = localStorage.getItem(RECENT_KEY);
    if (raw) {
      const arr = JSON.parse(raw);
      return Array.isArray(arr) ? arr : [];
    }
  } catch {
    // ignore
  }
  return [];
}

export function pushRecentNote(rel: string, title: string): RecentNoteEntry[] {
  const cur = loadRecentNotes().filter((x) => x.rel !== rel);
  const next: RecentNoteEntry[] = [{ rel, title, ts: Date.now() }, ...cur].slice(0, 10);
  try {
    localStorage.setItem(RECENT_KEY, JSON.stringify(next));
  } catch {
    // ignore
  }
  return next;
}

export function loadNoteScrollPos(rel: string): number {
  try {
    const raw = localStorage.getItem(SCROLL_KEY);
    if (raw) {
      const map = JSON.parse(raw) as Record<string, number>;
      return Number(map[rel]) || 0;
    }
  } catch {
    // ignore
  }
  return 0;
}

export function saveNoteScrollPos(rel: string, top: number): void {
  try {
    const raw = localStorage.getItem(SCROLL_KEY);
    const map = raw ? (JSON.parse(raw) as Record<string, number>) : {};
    map[rel] = Math.max(0, Math.round(top));
    const keys = Object.keys(map);
    if (keys.length > 80) {
      delete map[keys[0]];
    }
    localStorage.setItem(SCROLL_KEY, JSON.stringify(map));
  } catch {
    // ignore
  }
}

// #18 Export annotated note (HTML + Apple Pencil SVG overlay) to printable A4 PDF HTML
export function buildAnnotatedNotePrintHtml(params: {
  title: string;
  rel: string;
  bodyHtml: string;
  strokes: InkStroke[];
  canvasWidth: number;
  canvasHeight: number;
}): string {
  const { title, rel, bodyHtml, strokes, canvasWidth, canvasHeight } = params;
  const w = Math.max(400, Math.round(canvasWidth || 800));
  const h = Math.max(400, Math.round(canvasHeight || 1000));

  const svgElements = strokes
    .map((s) => {
      if (!s.points || s.points.length < 2) return '';
      const d = s.points
        .map((p, idx) => `${idx === 0 ? 'M' : 'L'} ${(p.x * w).toFixed(1)} ${(p.y * h).toFixed(1)}`)
        .join(' ');
      const sw = s.tool === 'highlighter' ? Math.max(8, s.size * 3) : Math.max(1.6, s.size);
      const op = s.tool === 'highlighter' ? 0.34 : 0.9;
      return `<path d="${d}" fill="none" stroke="${s.color}" stroke-width="${sw}" stroke-linecap="round" stroke-linejoin="round" opacity="${op}"/>`;
    })
    .join('');

  return `<!doctype html>
<html lang="zh-CN">
<head>
  <meta charset="utf-8" />
  <title>${title} · 短短考研批注笔记</title>
  <style>
    @page { size: A4; margin: 14mm; }
    body { font-family: -apple-system, BlinkMacSystemFont, 'PingFang SC', 'Microsoft YaHei', sans-serif; color: #1c1917; line-height: 1.65; margin: 0; padding: 16px; }
    .meta { font-size: 11px; color: #78716c; border-bottom: 1px solid #e7e5e4; padding-bottom: 8px; margin-bottom: 14px; }
    .note-wrap { position: relative; max-width: ${w}px; margin: 0 auto; }
    .ink-layer { position: absolute; inset: 0; width: 100%; height: 100%; pointer-events: none; }
    img { max-width: 100%; height: auto; }
    table { border-collapse: collapse; width: 100%; margin: 8px 0; font-size: 12px; }
    th, td { border: 1px solid #d6d3d1; padding: 6px 8px; text-align: left; }
    @media print { button.no-print { display: none; } }
  </style>
</head>
<body>
  <div class="meta">
    <strong>${title}</strong> · 来源：${rel} · 导出时间：${new Date().toLocaleString('zh-CN')} · 含 ${strokes.length} 笔手写批注
    <button class="no-print" onclick="window.print()" style="margin-left:12px;padding:4px 10px;border-radius:6px;border:1px solid #d6d3d1;cursor:pointer;">🖨️ 打印 / 另存为 PDF</button>
  </div>
  <div class="note-wrap">
    <div>${bodyHtml}</div>
    ${strokes.length > 0 ? `<svg class="ink-layer" viewBox="0 0 ${w} ${h}" preserveAspectRatio="none">${svgElements}</svg>` : ''}
  </div>
  <script>window.onload = function(){ setTimeout(function(){ window.print(); }, 350); };</script>
</body>
</html>`;
}
