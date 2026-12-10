import fs from 'node:fs';
import fsp from 'node:fs/promises';
import path from 'node:path';
import {
  DEFAULT_FSRS_CONFIG,
  FSRS_RATINGS,
  patchFrontmatterFields,
  scheduleFsrsCard,
  type FsrsConfig,
  type FsrsRating,
} from '../src/services/fsrsScheduler';

export type VaultSubject = 'math' | 'control' | 'english' | 'politics' | 'other';

export interface VaultNoteMeta {
  rel: string; // POSIX relative path from vault root
  title: string;
  subject: VaultSubject;
  sp: number; // sort priority (总览=-1, source_para/seq, else 999999)
  tags: string[];
  hasFsrs: boolean;
  chapter: string;
  textbook: string;
  frequency: string;
  lastRating: string;
  lastReview: string;
  nextReview: string;
  intervalDays: number;
  proficiency: number;
  reps: number;
  errors: number;
  ease: number;
  errorTags: string[];
}

export interface VaultTreeNode {
  name: string;
  rel: string;
  kind: 'dir' | 'file';
  subject?: VaultSubject;
  sp?: number;
  mastery?: 'red' | 'amber' | 'green' | 'none';
  questionCount?: number;
  wrongCount?: number;
  children?: VaultTreeNode[];
}

export interface VaultQuestionItem {
  rel: string;
  id: string; // 题号 or basename
  title: string;
  subject: 'math' | 'control';
  book: string;
  chapter: string;
  qtype: string;
  tag: string;
  difficulty: string;
  source: string;
  linkedConcept: string;
  linkedConceptPath: string | null;
  videoUrl: string | null;
  videoTitle: string | null;
  questionImages: string[];
  answerImages: string[];
  answerText: string;
  lastRating: string;
  lastReview: string;
  nextReview: string;
  intervalDays: number;
  proficiency: number;
  reps: number;
  errors: number;
  ease: number;
  errorTags: string[];
  aiExplain: string;
  aiVariants: string;
  userStuck: string;
  hasAiExplain: boolean;
}

export interface VaultIndexSnapshot {
  vaultRoot: string;
  notesByRel: Map<string, VaultNoteMeta>;
  notePathByBasename: Map<string, string>;
  assetPathByBasename: Map<string, string>;
  questionsByRel: Map<string, VaultQuestionItem>;
  questionsList: VaultQuestionItem[];
  scannedAt: number;
}

const SKIP_DIRS = new Set([
  '.obsidian',
  '.smart-env',
  '.workbuddy',
  '.build',
  '__pycache__',
  '_归档',
  '_备份',
  '_probe',
  '_工具',
  '_组件',
  '_索引源',
  '_速测',
  '_抽帧',
  '_抽帧工具',
  '_云端回收',
  '_导出',
  '_已并入考点库',
]);

const MIME_BY_EXT: Record<string, string> = {
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.webp': 'image/webp',
  '.gif': 'image/gif',
  '.svg': 'image/svg+xml',
  '.pdf': 'application/pdf',
  '.mp3': 'audio/mpeg',
  '.mp4': 'video/mp4',
};

let cachedIndex: VaultIndexSnapshot | null = null;
let scanningPromise: Promise<VaultIndexSnapshot> | null = null;

export function getVaultRoot(): string {
  if (process.env.KB_VAULT_ROOT && process.env.KB_VAULT_ROOT.trim()) {
    return path.resolve(process.env.KB_VAULT_ROOT.trim());
  }
  const siblingVault = path.resolve(process.cwd(), '..', 'vault');
  if (fs.existsSync(siblingVault)) {
    return siblingVault;
  }
  return path.resolve('G:\\_知识库网页\\vault');
}

export function classifySubject(relPosix: string): VaultSubject {
  const top = relPosix.split('/')[0] || '';
  if (top === '考研数学') return 'math';
  if (top === '考研自控') return 'control';
  if (top === '英语') return 'english';
  if (top === '考研政治') return 'politics';
  return 'other';
}

export function parseFrontmatter(text: string): { fm: Record<string, unknown>; body: string } {
  const m = text.match(/^---[ \t]*\r?\n([\s\S]*?)\r?\n---(?:[ \t]*(?:\r?\n|$))/);
  if (!m) return { fm: {}, body: text };

  const fm: Record<string, unknown> = {};
  const lines = m[1].split(/\r?\n/);
  let currentListKey: string | null = null;

  for (const rawLine of lines) {
    if (!rawLine.trim() || rawLine.trim().startsWith('#')) continue;
    const listItem = rawLine.match(/^\s+-\s+(.*)$/);
    if (listItem && currentListKey) {
      const arr = Array.isArray(fm[currentListKey]) ? (fm[currentListKey] as unknown[]) : [];
      arr.push(stripQuotes(listItem[1].trim()));
      fm[currentListKey] = arr;
      continue;
    }
    const kv = rawLine.match(/^([^\s:#][^:]*?):\s*(.*)$/);
    if (!kv) {
      currentListKey = null;
      continue;
    }
    const key = kv[1].trim();
    const rawVal = kv[2].trim();
    if (rawVal === '') {
      fm[key] = '';
      currentListKey = key;
    } else {
      currentListKey = null;
      fm[key] = parseScalar(rawVal);
    }
  }
  return { fm, body: text.slice(m[0].length) };
}

function stripQuotes(s: string): string {
  if ((s.startsWith('"') && s.endsWith('"')) || (s.startsWith("'") && s.endsWith("'"))) {
    return s.slice(1, -1);
  }
  return s;
}

function parseScalar(raw: string): unknown {
  if (raw.startsWith('[') && raw.endsWith(']')) {
    return raw
      .slice(1, -1)
      .split(',')
      .map((x) => stripQuotes(x.trim()))
      .filter(Boolean);
  }
  const unquoted = stripQuotes(raw);
  if (raw !== unquoted) return unquoted;
  if (/^-?\d+(\.\d+)?$/.test(unquoted)) return Number(unquoted);
  return unquoted;
}

function isExcludedReviewNote(relPosix: string): boolean {
  const parts = relPosix.split('/');
  for (const seg of parts) {
    if (seg.startsWith('_备份') || seg.startsWith('_归档') || seg.startsWith('_模板')) {
      return true;
    }
  }
  const base = parts[parts.length - 1] || '';
  return base.startsWith('_模板');
}

function normalizeNoteChapter(relPosix: string, fm: Record<string, unknown>): string {
  const raw = String(fm['章节'] || fm.chapter || '').trim();
  if (raw) return raw;
  const parts = relPosix.split('/');
  if (parts.length >= 3) return parts[1] || parts[0] || '其他';
  return parts[0] || '其他';
}

function buildVaultNoteMeta(
  relPosix: string,
  title: string,
  subject: VaultSubject,
  fm: Record<string, unknown>
): VaultNoteMeta {
  const tags = Array.isArray(fm.tags) ? fm.tags.map(String) : [];
  const rawErrTags = fm['错因标签'];
  const errorTags = Array.isArray(rawErrTags)
    ? rawErrTags.map(String).filter(Boolean)
    : typeof rawErrTags === 'string' && rawErrTags.trim()
    ? rawErrTags.split(/[,，]/).map((s) => s.trim()).filter(Boolean)
    : [];
  const hasFsrsKeys =
    '上次评分' in fm ||
    '上次复习' in fm ||
    '下次复习' in fm ||
    '间隔天' in fm ||
    '熟练度' in fm ||
    '复习次数' in fm ||
    '错误次数' in fm ||
    '待评分' in fm;

  return {
    rel: relPosix,
    title,
    subject,
    sp: computeSortPriority(title, fm),
    tags,
    hasFsrs: hasFsrsKeys && !isExcludedReviewNote(relPosix),
    chapter: normalizeNoteChapter(relPosix, fm),
    textbook: String(fm.textbook || fm['书目'] || '').trim(),
    frequency: String(fm.frequency || fm['考频'] || '').trim(),
    lastRating: String(fm['上次评分'] || '未做').trim() || '未做',
    lastReview: String(fm['上次复习'] || '').trim(),
    nextReview: String(fm['下次复习'] || '').trim(),
    intervalDays: Number(fm['间隔天'] ?? 0) || 0,
    proficiency: Number(fm['熟练度'] ?? 0) || 0,
    reps: Number(fm['复习次数'] ?? 0) || 0,
    errors: Number(fm['错误次数'] ?? 0) || 0,
    ease: Number(fm.ease ?? 2.5) || 2.5,
    errorTags,
  };
}

function computeSortPriority(title: string, fm: Record<string, unknown>): number {
  const rawSp = fm.source_para ?? fm.seq;
  const hasExplicitSp = rawSp !== undefined && rawSp !== null && String(rawSp).trim() !== '';
  const sp = hasExplicitSp ? Number(rawSp) : Number.NaN;
  if (title.includes('总览') && !Number.isFinite(sp)) return -1;
  if (Number.isFinite(sp)) return sp;
  const m = title.match(/^(\d+(?:\.\d+)?)/);
  if (m) return Number(m[1]) * 100;
  return 999999;
}

function extractWikiEmbeds(section: string): string[] {
  const out: string[] = [];
  const re = /!\[\[([^\]|#]+?)(?:\|[^\]]*)?\]\]/g;
  let m: RegExpExecArray | null;
  while ((m = re.exec(section)) !== null) {
    const name = m[1].trim();
    if (name && !out.includes(name)) out.push(name);
  }
  return out;
}

function inferBook(relPosix: string, fm: Record<string, unknown>): string {
  const parts = relPosix.split('/');
  const idx = parts.indexOf('题库');
  if (idx >= 0 && parts.length > idx + 1) {
    // e.g. 考研数学/题库/01-函数极限连续/880/题-... -> 880
    // e.g. 考研自控/题库/真题库/1996/题-... -> 真题库
    if (parts[idx + 1] === '真题库') return '真题库';
    if (parts.length > idx + 3) return parts[idx + 2];
  }
  const tags = Array.isArray(fm.tags) ? fm.tags.map(String) : [];
  for (const cand of ['880', '900题', '1000题', '108题', '120题', '真题', '起点1000题']) {
    if (tags.some((t) => t.includes(cand)) || String(fm.来源 || '').includes(cand)) {
      return cand === '起点1000题' ? '1000题' : cand;
    }
  }
  return '其他';
}

export function extractH2Section(body: string, heading: string): string {
  const lines = body.replace(/\r\n/g, '\n').split('\n');
  const head = `## ${heading}`;
  const start = lines.findIndex((l) => l.trim() === head);
  if (start < 0) return '';
  const out: string[] = [];
  for (let i = start + 1; i < lines.length; i++) {
    const l = lines[i];
    if (/^##\s/.test(l) || /^---\s*$/.test(l)) break;
    out.push(l);
  }
  return out.join('\n').trim();
}

export function upsertMarkdownSection(
  rawMd: string,
  heading: string,
  sectionBody: string,
  placement: 'after_answer' | 'after_rating' | 'before_tail' = 'after_answer'
): string {
  const eol = rawMd.includes('\r\n') ? '\r\n' : '\n';
  const lines = rawMd.replace(/\r\n/g, '\n').split('\n');
  const head = `## ${heading}`;
  const start = lines.findIndex((l) => l.trim() === head);
  const cleanBody = sectionBody.replace(/\r\n/g, '\n').trim();

  if (start >= 0) {
    let end = lines.length;
    for (let i = start + 1; i < lines.length; i++) {
      if (/^##\s/.test(lines[i]) || /^---\s*$/.test(lines[i])) {
        end = i;
        break;
      }
    }
    const nextLines = [...lines.slice(0, start + 1), '', cleanBody, '', ...lines.slice(end)];
    return nextLines.join(eol);
  }

  const blockLines = [head, '', cleanBody, ''];
  let insertAt = -1;

  if (placement === 'after_answer') {
    const ci = lines.findIndex((l) => /^>\s*\[![^\]]+\][-+]?\s*答案/.test(l));
    if (ci >= 0) {
      let i = ci + 1;
      while (i < lines.length && /^\s*>/.test(lines[i])) i++;
      while (i < lines.length && lines[i].trim() === '') i++;
      insertAt = i;
    } else {
      for (let i = lines.length - 1; i > 4; i--) {
        if (/^---\s*$/.test(lines[i])) {
          insertAt = i;
          break;
        }
      }
    }
  } else if (placement === 'after_rating') {
    const rs = lines.findIndex((l) => l.trim() === '## 评分');
    if (rs >= 0) {
      for (let i = rs + 1; i < lines.length; i++) {
        if (/^##\s/.test(lines[i]) || /^---\s*$/.test(lines[i])) {
          insertAt = i;
          break;
        }
      }
    }
    if (insertAt < 0) {
      const aiIdx = lines.findIndex((l) => l.trim() === '## AI 解析');
      if (aiIdx >= 0) insertAt = aiIdx;
    }
  } else if (placement === 'before_tail') {
    for (const tail of ['## 关联考点', '## AI 解析']) {
      const ti = lines.findIndex((l) => l.trim() === tail);
      if (ti >= 0) {
        insertAt = ti;
        break;
      }
    }
  }

  if (insertAt < 0 || insertAt > lines.length) {
    const trimmed = lines.join('\n').replace(/\s*$/, '');
    return `${trimmed}\n\n${blockLines.join('\n')}`.replace(/\n/g, eol);
  }

  const before = lines.slice(0, insertAt);
  while (before.length > 0 && before[before.length - 1].trim() === '') before.pop();
  const after = lines.slice(insertAt);
  return [...before, '', ...blockLines, ...after].join(eol);
}

function parseQuestionCard(
  relPosix: string,
  subject: 'math' | 'control',
  rawText: string,
  notePathByBasename: Map<string, string>
): VaultQuestionItem {
  const { fm, body } = parseFrontmatter(rawText);
  const titleBase = path.posix.basename(relPosix, '.md');
  const h1Match = body.match(/^#\s+(.+)$/m);
  const title = (h1Match ? h1Match[1].trim() : titleBase).replace(/^题-\S+\s*/, (m) => m);

  // Split callout sections for question & answer images
  const qSectionMatch = body.match(/>\s*\[!question\][^\r\n]*\r?\n([\s\S]*?)(?=\r?\n(?:##|\s*---|\s*>\s*\[!))/i);
  const qImgs = qSectionMatch ? extractWikiEmbeds(qSectionMatch[1]) : [];
  if (qImgs.length === 0 && fm.图片) {
    qImgs.push(String(fm.图片));
  }

  const ansSectionMatch = body.match(/>\s*\[!success\][^\r\n]*\r?\n([\s\S]*?)(?=\r?\n(?:##\s+关联|##\s+AI|\s*>\s*\[!note\])|$)/i);
  const aImgs = ansSectionMatch ? extractWikiEmbeds(ansSectionMatch[1]) : [];

  const ansTextClean = ansSectionMatch
    ? ansSectionMatch[1]
        .replace(/!\[\[[^\]]+\]\]/g, '')
        .replace(/^>\s?/gm, '')
        .trim()
    : '';

  const tipMatch = body.match(/\[播放\]\((https?:\/\/[^\s)]+)\)/);
  const videoUrl = fm.视频 ? String(fm.视频) : tipMatch ? tipMatch[1] : null;
  const videoTitle = fm.视频集 ? String(fm.视频集) : null;

  const linkedConcept = String(fm.考点 || '').trim();
  const cleanConceptKey = linkedConcept.replace(/^【?([^】]+)】?$/, '$1').toLowerCase();
  const linkedConceptPath =
    (cleanConceptKey && notePathByBasename.get(cleanConceptKey)) ||
    (body.match(/##\s*关联考点[\s\S]*?\[\[([^\]|#]+)/)?.[1]
      ? notePathByBasename.get(body.match(/##\s*关联考点[\s\S]*?\[\[([^\]|#]+)/)![1].trim().toLowerCase()) || null
      : null);

  const aiExplain = extractH2Section(body, 'AI 深挖（自动生成）');
  const aiVariants = extractH2Section(body, '变式阶梯（自动生成）');
  const userStuck = extractH2Section(body, '我卡在哪');

  return {
    rel: relPosix,
    id: String(fm.题号 || titleBase),
    title,
    subject,
    book: inferBook(relPosix, fm),
    chapter: String(fm.章节 || '未分章'),
    qtype: String(fm.题型 || '未分类'),
    tag: String(fm.题型标签 || ''),
    difficulty: String(fm.难度 || '未标'),
    source: String(fm.来源 || ''),
    linkedConcept,
    linkedConceptPath,
    videoUrl,
    videoTitle,
    questionImages: qImgs,
    answerImages: aImgs,
    answerText: ansTextClean,
    lastRating: String(fm.上次评分 || '未做'),
    lastReview: String(fm.上次复习 || ''),
    nextReview: String(fm.下次复习 || ''),
    intervalDays: Number(fm.间隔天) || 0,
    proficiency: Number(fm.熟练度) || 0,
    reps: Number(fm.复习次数) || 0,
    errors: Number(fm.错误次数) || 0,
    ease: Number(fm.ease) || 2.5,
    errorTags: Array.isArray(fm.错因标签)
      ? fm.错因标签.map(String).filter(Boolean)
      : typeof fm.错因标签 === 'string' && fm.错因标签.trim()
      ? fm.错因标签
          .split(/[,，\s]+/)
          .map((s) => s.trim())
          .filter(Boolean)
      : [],
    aiExplain,
    aiVariants,
    userStuck,
    hasAiExplain: aiExplain.trim().length > 0,
  };
}

async function scanVaultInternal(): Promise<VaultIndexSnapshot> {
  const vaultRoot = getVaultRoot();
  const notesByRel = new Map<string, VaultNoteMeta>();
  const notePathByBasename = new Map<string, string>();
  const assetPathByBasename = new Map<string, string>();
  const rawQuestionFiles: Array<{ relPosix: string; subject: 'math' | 'control'; abs: string }> = [];

  async function walk(absDir: string, relDirPosix: string): Promise<void> {
    let entries: fs.Dirent[];
    try {
      entries = await fsp.readdir(absDir, { withFileTypes: true });
    } catch {
      return;
    }

    for (const ent of entries) {
      const name = ent.name;
      if (ent.isDirectory()) {
        if (
          SKIP_DIRS.has(name) ||
          name.startsWith('_tmp') ||
          name.startsWith('_备份') ||
          name.startsWith('_归档')
        ) {
          continue;
        }
        const childRel = relDirPosix ? `${relDirPosix}/${name}` : name;
        await walk(path.join(absDir, name), childRel);
        continue;
      }
      if (!ent.isFile()) continue;

      const relPosix = relDirPosix ? `${relDirPosix}/${name}` : name;
      const ext = path.extname(name).toLowerCase();

      if (ext !== '.md') {
        if (MIME_BY_EXT[ext]) {
          const baseLower = name.toLowerCase();
          if (!assetPathByBasename.has(baseLower)) {
            assetPathByBasename.set(baseLower, relPosix);
          }
          assetPathByBasename.set(relPosix.toLowerCase(), relPosix);
        }
        continue;
      }

      const subject = classifySubject(relPosix);
      const baseNoExt = name.slice(0, -3);

      // Question cards inside 考研数学/题库/ or 考研自控/题库/
      if ((subject === 'math' || subject === 'control') && relPosix.includes('/题库/') && name.startsWith('题-')) {
        rawQuestionFiles.push({ relPosix, subject, abs: path.join(absDir, name) });
        notePathByBasename.set(baseNoExt.toLowerCase(), relPosix);
        continue;
      }

      // Regular knowledge note
      let head = '';
      try {
        const fh = await fsp.open(path.join(absDir, name), 'r');
        const buf = Buffer.alloc(2048);
        const { bytesRead } = await fh.read(buf, 0, 2048, 0);
        await fh.close();
        head = buf.toString('utf8', 0, bytesRead);
      } catch {
        head = '';
      }
      const { fm } = parseFrontmatter(head);
      notesByRel.set(relPosix, buildVaultNoteMeta(relPosix, baseNoExt, subject, fm));
      if (!notePathByBasename.has(baseNoExt.toLowerCase())) {
        notePathByBasename.set(baseNoExt.toLowerCase(), relPosix);
      }
    }
  }

  await walk(vaultRoot, '');

  const questionsByRel = new Map<string, VaultQuestionItem>();
  const questionsList: VaultQuestionItem[] = [];

  // Parse question files in bounded concurrency batches
  const BATCH = 64;
  for (let i = 0; i < rawQuestionFiles.length; i += BATCH) {
    const chunk = rawQuestionFiles.slice(i, i + BATCH);
    const parsedChunk = await Promise.all(
      chunk.map(async ({ relPosix, subject, abs }) => {
        try {
          const text = await fsp.readFile(abs, 'utf8');
          return parseQuestionCard(relPosix, subject, text, notePathByBasename);
        } catch {
          return null;
        }
      })
    );
    for (const q of parsedChunk) {
      if (q) {
        questionsByRel.set(q.rel, q);
        questionsList.push(q);
      }
    }
  }

  questionsList.sort((a, b) => a.chapter.localeCompare(b.chapter) || a.id.localeCompare(b.id));

  const snapshot: VaultIndexSnapshot = {
    vaultRoot,
    notesByRel,
    notePathByBasename,
    assetPathByBasename,
    questionsByRel,
    questionsList,
    scannedAt: Date.now(),
  };
  cachedIndex = snapshot;
  return snapshot;
}

export function getCachedVaultScannedAt(): number {
  return cachedIndex?.scannedAt ?? 0;
}

export async function getVaultIndex(forceRescan = false): Promise<VaultIndexSnapshot> {
  if (cachedIndex && !forceRescan) return cachedIndex;
  if (scanningPromise) return scanningPromise;
  scanningPromise = scanVaultInternal().finally(() => {
    scanningPromise = null;
  });
  return scanningPromise;
}

export async function buildNotesTree(
  subject: VaultSubject | 'all',
  pathPrefix?: string
): Promise<VaultTreeNode[]> {
  const idx = await getVaultIndex();
  const rootMap = new Map<string, VaultTreeNode>();
  const normPrefix = (pathPrefix || '')
    .trim()
    .replace(/\\/g, '/')
    .replace(/^\/+|\/+$/g, '');

  // Pre-aggregate per-concept question stats for tree mastery heat dots (#19)
  const conceptStatsByPath = new Map<
    string,
    { total: number; started: number; wrong: number; profSum: number }
  >();
  const conceptStatsByName = new Map<
    string,
    { total: number; started: number; wrong: number; profSum: number }
  >();
  for (const q of idx.questionsList) {
    const isStarted = q.reps >= 1;
    const isWrong = q.errors > 0 || q.lastRating === '忘了';
    if (q.linkedConceptPath) {
      const cur = conceptStatsByPath.get(q.linkedConceptPath) || {
        total: 0,
        started: 0,
        wrong: 0,
        profSum: 0,
      };
      cur.total++;
      if (isStarted) {
        cur.started++;
        cur.profSum += q.proficiency;
      }
      if (isWrong) cur.wrong++;
      conceptStatsByPath.set(q.linkedConceptPath, cur);
    }
    if (q.linkedConcept) {
      const key = q.linkedConcept.toLowerCase();
      const cur = conceptStatsByName.get(key) || {
        total: 0,
        started: 0,
        wrong: 0,
        profSum: 0,
      };
      cur.total++;
      if (isStarted) {
        cur.started++;
        cur.profSum += q.proficiency;
      }
      if (isWrong) cur.wrong++;
      conceptStatsByName.set(key, cur);
    }
  }

  const rootChildren: VaultTreeNode[] = [];

  const getOrCreateDir = (dirPath: string, name: string, parentChildren: VaultTreeNode[]): VaultTreeNode => {
    let existing = rootMap.get(dirPath);
    if (!existing) {
      existing = { name, rel: dirPath, kind: 'dir', sp: name.includes('总览') ? -1 : 0, children: [] };
      rootMap.set(dirPath, existing);
      parentChildren.push(existing);
    }
    return existing;
  };

  for (const meta of idx.notesByRel.values()) {
    if (subject !== 'all' && meta.subject !== subject) continue;
    if (normPrefix) {
      const lowerRel = meta.rel.toLowerCase();
      const lowerPref = normPrefix.toLowerCase();
      const matchesPrefix =
        lowerRel.startsWith(`${lowerPref}/`) ||
        lowerRel === `${lowerPref}.md` ||
        meta.rel.split('/')[0]?.toLowerCase() === lowerPref;
      if (!matchesPrefix) continue;
    }
    const parts = meta.rel.split('/');
    // Hide raw OCR question artifacts inside 题库 subfolders from the notes tree (keep top-level dashboards)
    if (parts.includes('题库') && meta.title.startsWith('题-')) continue;

    let currentList = rootChildren;
    let accum = '';
    for (let i = 0; i < parts.length - 1; i++) {
      const seg = parts[i];
      accum = accum ? `${accum}/${seg}` : seg;
      const dirNode = getOrCreateDir(accum, seg, currentList);
      currentList = dirNode.children!;
    }

    const st =
      conceptStatsByPath.get(meta.rel) || conceptStatsByName.get(meta.title.toLowerCase());
    let mastery: VaultTreeNode['mastery'] = 'none';
    if (st && st.total > 0) {
      const avgProf = st.started > 0 ? st.profSum / st.started : 0;
      if (st.wrong > 0 || (st.started > 0 && avgProf < 60)) {
        mastery = 'red';
      } else if (st.started > 0 && avgProf >= 75) {
        mastery = 'green';
      } else if (st.started > 0) {
        mastery = 'amber';
      }
    }

    currentList.push({
      name: meta.title,
      rel: meta.rel,
      kind: 'file',
      subject: meta.subject,
      sp: meta.sp,
      mastery,
      questionCount: st?.total,
      wrongCount: st?.wrong,
    });
  }

  const sortTree = (nodes: VaultTreeNode[]) => {
    nodes.sort((a, b) => {
      if (a.kind !== b.kind) {
        if (a.name.startsWith('00')) return -1;
        if (b.name.startsWith('00')) return 1;
        return a.kind === 'dir' ? -1 : 1;
      }
      const spA = a.sp ?? 999999;
      const spB = b.sp ?? 999999;
      if (spA !== spB) return spA - spB;
      return a.name.localeCompare(b.name, 'zh-CN', { numeric: true });
    });
    for (const n of nodes) {
      if (n.children) sortTree(n.children);
    }
  };

  sortTree(rootChildren);
  return rootChildren;
}

export function resolveSafeVaultAbs(relOrAbs: string): string | null {
  const root = getVaultRoot();
  const normalizedRel = relOrAbs.replace(/\\/g, '/').replace(/^\/+/, '');
  const resolved = path.resolve(root, normalizedRel);
  const rootWithSep = root.endsWith(path.sep) ? root : root + path.sep;
  if (resolved !== root && !resolved.startsWith(rootWithSep)) {
    return null;
  }
  return resolved;
}

export async function readVaultNote(query: { path?: string; link?: string }): Promise<{
  ok: boolean;
  rel?: string;
  title?: string;
  frontmatter?: Record<string, unknown>;
  content?: string;
  raw?: string;
  error?: string;
}> {
  const idx = await getVaultIndex();
  let targetRel = query.path ? query.path.replace(/\\/g, '/').replace(/^\/+/, '') : '';

  if (!targetRel && query.link) {
    const cleanLink = query.link
      .replace(/^\[\[|\]\]$/g, '')
      .split('|')[0]
      .split('#')[0]
      .trim()
      .replace(/\.md$/i, '');
    targetRel =
      idx.notePathByBasename.get(cleanLink.toLowerCase()) ||
      idx.notePathByBasename.get(path.posix.basename(cleanLink).toLowerCase()) ||
      (cleanLink.includes('/') ? `${cleanLink}.md` : '');
  }

  if (!targetRel) return { ok: false, error: '未指定或未找到对应笔记路径' };
  if (!targetRel.endsWith('.md') && !fs.existsSync(resolveSafeVaultAbs(targetRel) || '')) {
    const byName = idx.notePathByBasename.get(path.posix.basename(targetRel).toLowerCase());
    if (byName) targetRel = byName;
  }

  const abs = resolveSafeVaultAbs(targetRel);
  if (!abs || !fs.existsSync(abs)) {
    return { ok: false, error: `笔记不存在：${targetRel}` };
  }

  const raw = await fsp.readFile(abs, 'utf8');
  const { fm, body } = parseFrontmatter(raw);
  return {
    ok: true,
    rel: targetRel,
    title: path.posix.basename(targetRel, '.md'),
    frontmatter: fm,
    content: body,
    raw,
  };
}

export async function atomicWriteVaultFile(relPosix: string, newContent: string): Promise<void> {
  const abs = resolveSafeVaultAbs(relPosix);
  if (!abs) throw new Error('禁止写入知识库目录之外的路径');

  const todayStr = new Date().toISOString().slice(0, 10);
  const backupDir = path.resolve(process.cwd(), '.backups', 'vault-edit', todayStr);
  await fsp.mkdir(backupDir, { recursive: true });
  if (fs.existsSync(abs)) {
    const safeName = relPosix.replace(/[\\/:*?"<>|]/g, '_');
    const bakPath = path.join(backupDir, `${safeName}.${Date.now()}.bak.md`);
    await fsp.copyFile(abs, bakPath);
  }

  const tmpPath = `${abs}.${Date.now()}.tmp`;
  await fsp.mkdir(path.dirname(abs), { recursive: true });
  await fsp.writeFile(tmpPath, newContent, 'utf8');

  for (let i = 0; i < 6; i++) {
    try {
      await fsp.rename(tmpPath, abs);
      break;
    } catch (err) {
      if (i === 5) {
        await fsp.rm(tmpPath, { force: true }).catch(() => {});
        throw err;
      }
      await new Promise((r) => setTimeout(r, 120 * (i + 1)));
    }
  }

  // Incremental index refresh for single file
  if (cachedIndex) {
    if (cachedIndex.questionsByRel.has(relPosix)) {
      const subject = classifySubject(relPosix) === 'control' ? 'control' : 'math';
      const updatedQ = parseQuestionCard(relPosix, subject, newContent, cachedIndex.notePathByBasename);
      cachedIndex.questionsByRel.set(relPosix, updatedQ);
      const idx = cachedIndex.questionsList.findIndex((q) => q.rel === relPosix);
      if (idx >= 0) cachedIndex.questionsList[idx] = updatedQ;
    } else if (relPosix.endsWith('.md')) {
      const baseNoExt = path.posix.basename(relPosix, '.md');
      const isQCard = relPosix.includes('/题库/') && baseNoExt.startsWith('题-');
      if (!isQCard) {
        const subject = classifySubject(relPosix);
        const { fm } = parseFrontmatter(newContent);
        cachedIndex.notesByRel.set(relPosix, buildVaultNoteMeta(relPosix, baseNoExt, subject, fm));
        if (!cachedIndex.notePathByBasename.has(baseNoExt.toLowerCase())) {
          cachedIndex.notePathByBasename.set(baseNoExt.toLowerCase(), relPosix);
        }
      }
    }
  }
}

export async function searchVaultNotes(
  q: string,
  subject: VaultSubject | 'all' = 'all',
  limit = 40
): Promise<Array<{ rel: string; title: string; subject: VaultSubject; snippet: string }>> {
  const idx = await getVaultIndex();
  const query = q.trim().toLowerCase();
  if (!query) return [];
  const terms = query.split(/\s+/).filter(Boolean);

  const hits: Array<{ rel: string; title: string; subject: VaultSubject; snippet: string; score: number }> = [];

  for (const meta of idx.notesByRel.values()) {
    if (subject !== 'all' && meta.subject !== subject) continue;
    const titleLower = `${meta.rel} ${meta.title}`.toLowerCase();
    let score = 0;
    if (terms.every((t) => titleLower.includes(t))) {
      score += 100;
      if (meta.title.toLowerCase() === query) score += 80;
    }
    if (score > 0) {
      hits.push({
        rel: meta.rel,
        title: meta.title,
        subject: meta.subject,
        snippet: meta.rel,
        score,
      });
    }
  }

  // If fewer than limit title hits, also grep note content
  if (hits.length < limit) {
    const seen = new Set(hits.map((h) => h.rel));
    for (const meta of idx.notesByRel.values()) {
      if (hits.length >= limit * 2) break;
      if (seen.has(meta.rel)) continue;
      if (subject !== 'all' && meta.subject !== subject) continue;
      const abs = resolveSafeVaultAbs(meta.rel);
      if (!abs) continue;
      try {
        const text = await fsp.readFile(abs, 'utf8');
        const lower = text.toLowerCase();
        if (terms.every((t) => lower.includes(t))) {
          const firstPos = lower.indexOf(terms[0]);
          const start = Math.max(0, firstPos - 40);
          const snippet = text.slice(start, start + 140).replace(/\s+/g, ' ').trim();
          hits.push({
            rel: meta.rel,
            title: meta.title,
            subject: meta.subject,
            snippet,
            score: 20,
          });
        }
      } catch {
        // ignore read error
      }
    }
  }

  hits.sort((a, b) => b.score - a.score || a.title.localeCompare(b.title, 'zh-CN'));
  return hits.slice(0, limit).map(({ rel, title, subject: s, snippet }) => ({
    rel,
    title,
    subject: s,
    snippet,
  }));
}

export async function queryVaultQuestions(params: {
  subject?: 'math' | 'control' | 'all';
  book?: string;
  chapter?: string;
  qtype?: string;
  status?: 'all' | 'todo' | 'done' | 'due' | 'wrong' | 'ai';
  mode?: 'practice' | 'review';
  q?: string;
  concept?: string;
  excludeRel?: string;
  limit?: number;
  offset?: number;
}): Promise<{
  ok: boolean;
  total: number;
  items: VaultQuestionItem[];
  books: string[];
  chapters: string[];
  qtypes: string[];
  counts: { total: number; started: number; due: number; wrong: number; mastered: number; ai: number };
}> {
  const idx = await getVaultIndex();
  const todayIso = new Date().toISOString().slice(0, 10);
  const subjectFilter = params.subject || 'math';

  const baseList = idx.questionsList.filter((item) =>
    subjectFilter === 'all' ? true : item.subject === subjectFilter
  );

  const bookSet = new Set<string>();
  const chapterSet = new Set<string>();
  const qtypeSet = new Set<string>();
  let started = 0;
  let due = 0;
  let wrong = 0;
  let mastered = 0;
  let aiCount = 0;

  for (const item of baseList) {
    bookSet.add(item.book);
    chapterSet.add(item.chapter);
    qtypeSet.add(item.qtype);
    if (item.reps >= 1) started++;
    if (item.reps >= 1 && item.nextReview && item.nextReview <= todayIso) due++;
    if (item.errors > 0 || item.lastRating === '忘了') wrong++;
    if (item.proficiency >= 100 && item.reps >= 1) mastered++;
    if (item.hasAiExplain) aiCount++;
  }

  const qLower = (params.q || '').trim().toLowerCase();
  const conceptLower = (params.concept || '').trim().replace(/^考点-/, '').toLowerCase();
  const excludeRel = (params.excludeRel || '').trim();
  let filtered = baseList.filter((item) => {
    if (excludeRel && item.rel === excludeRel) return false;
    if (conceptLower) {
      const lc = item.linkedConcept.replace(/^考点-/, '').toLowerCase();
      const lcp = (item.linkedConceptPath || '').toLowerCase();
      if (
        !(lc && (lc.includes(conceptLower) || conceptLower.includes(lc))) &&
        !(lcp && lcp.includes(conceptLower))
      ) {
        return false;
      }
    }
    if (params.mode === 'review') {
      if (item.reps < 1) return false;
      if (params.status === 'due' && (!item.nextReview || item.nextReview > todayIso)) return false;
      if (params.status === 'wrong' && item.errors === 0 && item.lastRating !== '忘了') return false;
      if (params.status === 'ai' && !item.hasAiExplain) return false;
    } else if (params.status && params.status !== 'all') {
      if (params.status === 'todo' && item.reps > 0) return false;
      if (params.status === 'done' && item.reps === 0) return false;
      if (params.status === 'due' && (item.reps < 1 || !item.nextReview || item.nextReview > todayIso)) return false;
      if (params.status === 'wrong' && item.errors === 0 && item.lastRating !== '忘了') return false;
      if (params.status === 'ai' && !item.hasAiExplain) return false;
    }
    if (params.book && params.book !== 'all' && item.book !== params.book) return false;
    if (params.chapter && params.chapter !== 'all' && item.chapter !== params.chapter) return false;
    if (params.qtype && params.qtype !== 'all' && item.qtype !== params.qtype) return false;
    if (qLower) {
      const hay = `${item.id} ${item.title} ${item.source} ${item.linkedConcept} ${item.tag}`.toLowerCase();
      if (!hay.includes(qLower)) return false;
    }
    return true;
  });

  if (params.mode === 'review') {
    filtered = [...filtered].sort((a, b) => {
      const aDue = a.nextReview && a.nextReview <= todayIso ? 0 : 1;
      const bDue = b.nextReview && b.nextReview <= todayIso ? 0 : 1;
      if (aDue !== bDue) return aDue - bDue;
      if (a.proficiency !== b.proficiency) return a.proficiency - b.proficiency;
      return b.errors - a.errors;
    });
  }

  const offset = Math.max(0, Number(params.offset) || 0);
  const limit = Math.min(500, Math.max(1, Number(params.limit) || 120));

  return {
    ok: true,
    total: filtered.length,
    items: filtered.slice(offset, offset + limit),
    books: Array.from(bookSet).sort(),
    chapters: Array.from(chapterSet).sort((a, b) => a.localeCompare(b, 'zh-CN', { numeric: true })),
    qtypes: Array.from(qtypeSet).sort(),
    counts: { total: baseList.length, started, due, wrong, mastered, ai: aiCount },
  };
}

function loadFsrsCfgFromVault(): FsrsConfig {
  try {
    const cfgPath = path.join(getVaultRoot(), '考研复习', '_算法核心.json');
    if (fs.existsSync(cfgPath)) {
      return JSON.parse(fs.readFileSync(cfgPath, 'utf8')) as FsrsConfig;
    }
  } catch {
    // fallback
  }
  return DEFAULT_FSRS_CONFIG;
}

export type VaultConceptReviewStatus = 'queue' | 'due' | 'wrong' | 'started' | 'unstarted' | 'all';

export interface VaultReviewNoteItem {
  rel: string;
  title: string;
  subject: VaultSubject;
  sp: number;
  tags: string[];
  chapter: string;
  textbook: string;
  frequency: string;
  lastRating: string;
  lastReview: string;
  nextReview: string;
  intervalDays: number;
  proficiency: number;
  reps: number;
  errors: number;
  ease: number;
  errorTags: string[];
  isDue: boolean;
  isOverdue: boolean;
  overdueDays: number;
  isWrong: boolean;
}

export interface VaultReviewNotesResponse {
  ok: boolean;
  total: number;
  items: VaultReviewNoteItem[];
  chapters: string[];
  counts: {
    total: number;
    started: number;
    due: number;
    overdue: number;
    wrong: number;
    queue: number;
    mastered: number;
    unstarted: number;
  };
}

function diffIsoDays(fromIso: string, toIso: string): number {
  if (!fromIso || !toIso) return 0;
  const a = Date.parse(`${fromIso}T00:00:00Z`);
  const b = Date.parse(`${toIso}T00:00:00Z`);
  if (!Number.isFinite(a) || !Number.isFinite(b)) return 0;
  return Math.max(0, Math.round((b - a) / 86400000));
}

export async function queryVaultReviewNotes(params: {
  subject?: VaultSubject | 'all';
  status?: VaultConceptReviewStatus;
  chapter?: string;
  q?: string;
  limit?: number;
  offset?: number;
}): Promise<VaultReviewNotesResponse> {
  const idx = await getVaultIndex();
  const todayIso = new Date().toISOString().slice(0, 10);
  const subjectFilter = params.subject || 'all';
  const status = params.status || 'queue';

  const baseList: VaultReviewNoteItem[] = [];
  const chapterSet = new Set<string>();
  let started = 0;
  let due = 0;
  let overdue = 0;
  let wrong = 0;
  let queue = 0;
  let mastered = 0;
  let unstarted = 0;

  for (const meta of idx.notesByRel.values()) {
    if (!meta.hasFsrs) continue;
    if (subjectFilter !== 'all' && meta.subject !== subjectFilter) continue;

    const isStarted = meta.reps >= 1;
    const isDue = isStarted && Boolean(meta.nextReview) && meta.nextReview <= todayIso;
    const isOverdue = isStarted && Boolean(meta.nextReview) && meta.nextReview < todayIso;
    const overdueDays = isOverdue ? diffIsoDays(meta.nextReview, todayIso) : 0;
    const isWrong = meta.errors > 0 || meta.lastRating === '忘了';
    const inQueue = isDue || isWrong;

    chapterSet.add(meta.chapter);
    if (isStarted) started++;
    else unstarted++;
    if (isDue) due++;
    if (isOverdue) overdue++;
    if (isWrong) wrong++;
    if (inQueue) queue++;
    if (isStarted && meta.proficiency >= 100) mastered++;

    baseList.push({
      rel: meta.rel,
      title: meta.title,
      subject: meta.subject,
      sp: meta.sp,
      tags: meta.tags,
      chapter: meta.chapter,
      textbook: meta.textbook,
      frequency: meta.frequency,
      lastRating: meta.lastRating,
      lastReview: meta.lastReview,
      nextReview: meta.nextReview,
      intervalDays: meta.intervalDays,
      proficiency: meta.proficiency,
      reps: meta.reps,
      errors: meta.errors,
      ease: meta.ease,
      errorTags: meta.errorTags,
      isDue,
      isOverdue,
      overdueDays,
      isWrong,
    });
  }

  const qLower = (params.q || '').trim().toLowerCase();
  const filtered = baseList.filter((item) => {
    if (status === 'queue' && !item.isDue && !item.isWrong) return false;
    if (status === 'due' && !item.isDue) return false;
    if (status === 'wrong' && !item.isWrong) return false;
    if (status === 'started' && item.reps < 1) return false;
    if (status === 'unstarted' && item.reps >= 1) return false;
    if (params.chapter && params.chapter !== 'all' && item.chapter !== params.chapter) return false;
    if (qLower) {
      const hay = `${item.title} ${item.rel} ${item.chapter} ${item.textbook} ${item.tags.join(' ')}`.toLowerCase();
      if (!hay.includes(qLower)) return false;
    }
    return true;
  });

  filtered.sort((a, b) => {
    if ((a.isDue ? 0 : 1) !== (b.isDue ? 0 : 1)) return (a.isDue ? 0 : 1) - (b.isDue ? 0 : 1);
    if (a.isDue && b.isDue && a.nextReview !== b.nextReview) {
      return a.nextReview.localeCompare(b.nextReview);
    }
    if ((a.isWrong ? 0 : 1) !== (b.isWrong ? 0 : 1)) return (a.isWrong ? 0 : 1) - (b.isWrong ? 0 : 1);
    if (a.errors !== b.errors) return b.errors - a.errors;
    if (a.reps >= 1 && b.reps >= 1 && a.proficiency !== b.proficiency) {
      return a.proficiency - b.proficiency;
    }
    if (a.sp !== b.sp) return a.sp - b.sp;
    return a.title.localeCompare(b.title, 'zh-CN', { numeric: true });
  });

  const offset = Math.max(0, Number(params.offset) || 0);
  const limit = Math.min(500, Math.max(1, Number(params.limit) || 200));

  return {
    ok: true,
    total: filtered.length,
    items: filtered.slice(offset, offset + limit),
    chapters: Array.from(chapterSet).sort((a, b) => a.localeCompare(b, 'zh-CN', { numeric: true })),
    counts: {
      total: baseList.length,
      started,
      due,
      overdue,
      wrong,
      queue,
      mastered,
      unstarted,
    },
  };
}

export async function rateVaultQuestion(
  relPosix: string,
  rating: string,
  errorTags?: string[]
): Promise<{ ok: boolean; rel?: string; updatedFields?: Record<string, string | number>; error?: string }> {
  if (!FSRS_RATINGS.includes(rating as FsrsRating)) {
    return { ok: false, error: `无效评分：${rating}` };
  }
  const abs = resolveSafeVaultAbs(relPosix);
  if (!abs || !fs.existsSync(abs)) {
    return { ok: false, error: `题卡不存在：${relPosix}` };
  }
  const raw = await fsp.readFile(abs, 'utf8');
  const { fm } = parseFrontmatter(raw);
  const cfg = loadFsrsCfgFromVault();
  const seed = path.posix.basename(relPosix, '.md');
  const updated = scheduleFsrsCard(fm, rating as FsrsRating, new Date(), cfg, seed);
  const patch: Record<string, string | number> = {
    上次评分: updated.上次评分,
    上次复习: updated.上次复习,
    下次复习: updated.下次复习,
    间隔天: updated.间隔天,
    熟练度: updated.熟练度,
    复习次数: updated.复习次数,
    错误次数: updated.错误次数,
    ease: updated.ease,
  };
  if (Array.isArray(errorTags)) {
    const cleanTags = errorTags.map((t) => String(t).trim()).filter(Boolean);
    patch.错因标签 = cleanTags.length > 0 ? `[${cleanTags.join(', ')}]` : '';
  }
  const nextRaw = patchFrontmatterFields(raw, patch);
  await atomicWriteVaultFile(relPosix, nextRaw);
  return { ok: true, rel: relPosix, updatedFields: patch };
}

export async function resolveVaultAsset(
  nameOrRel: string
): Promise<{ abs: string; contentType: string } | null> {
  const idx = await getVaultIndex();
  const clean = nameOrRel.replace(/\\/g, '/').replace(/^\/+/, '').split('|')[0].trim();
  const lower = clean.toLowerCase();
  const matchedRel =
    idx.assetPathByBasename.get(lower) ||
    idx.assetPathByBasename.get(path.posix.basename(clean).toLowerCase()) ||
    clean;

  const abs = resolveSafeVaultAbs(matchedRel);
  if (!abs || !fs.existsSync(abs)) return null;
  const st = fs.statSync(abs);
  if (!st.isFile()) return null;
  const ext = path.extname(abs).toLowerCase();
  return {
    abs,
    contentType: MIME_BY_EXT[ext] || 'application/octet-stream',
  };
}

export interface VaultSubjectStatsResponse {
  ok: boolean;
  subject: 'math' | 'control' | 'all';
  scannedAt: number;
  summary: {
    notesCount: number;
    totalQuestions: number;
    started: number;
    mastered: number;
    dueToday: number;
    overdue: number;
    wrong: number;
    aiExplained: number;
    avgProficiency: number;
    totalReviews: number;
  };
  notesBySubject: {
    math: number;
    control: number;
    english: number;
    politics: number;
    other: number;
    total: number;
  };
  ratingDistribution: Array<{ rating: string; count: number }>;
  upcomingDue7Days: Array<{ date: string; label: string; count: number }>;
  recentActivity14Days: Array<{ date: string; label: string; count: number }>;
  byBook: Array<{
    book: string;
    total: number;
    started: number;
    mastered: number;
    due: number;
    wrong: number;
    ai: number;
    avgProficiency: number;
  }>;
  byChapter: Array<{
    chapter: string;
    total: number;
    started: number;
    mastered: number;
    due: number;
    wrong: number;
    avgProficiency: number;
  }>;
  byQtype: Array<{
    qtype: string;
    total: number;
    started: number;
    wrong: number;
    avgProficiency: number;
  }>;
  weakConcepts: Array<{
    concept: string;
    conceptPath: string | null;
    total: number;
    started: number;
    wrong: number;
    due: number;
    avgProficiency: number;
  }>;
  errorTagCounts: Array<{ tag: string; count: number }>;
  subjectBreakdown: {
    math: {
      notes: number;
      questions: number;
      started: number;
      mastered: number;
      due: number;
      wrong: number;
      ai: number;
      avgProficiency: number;
      notesFsrs?: number;
      notesStarted?: number;
      notesDue?: number;
      notesWrong?: number;
    };
    control: {
      notes: number;
      questions: number;
      started: number;
      mastered: number;
      due: number;
      wrong: number;
      ai: number;
      avgProficiency: number;
      notesFsrs?: number;
      notesStarted?: number;
      notesDue?: number;
      notesWrong?: number;
    };
    english: {
      notes: number;
      notesFsrs?: number;
      notesStarted?: number;
      notesDue?: number;
      notesWrong?: number;
    };
    politics: {
      notes: number;
      notesFsrs?: number;
      notesStarted?: number;
      notesDue?: number;
      notesWrong?: number;
    };
    other: {
      notes: number;
      notesFsrs?: number;
      notesStarted?: number;
      notesDue?: number;
      notesWrong?: number;
    };
  };
  conceptSummary?: {
    total: number;
    started: number;
    dueToday: number;
    overdue: number;
    wrong: number;
    queue: number;
    mastered: number;
    avgProficiency: number;
  };
}

function isoDateOffset(base: Date, daysOffset: number): string {
  const d = new Date(base.getTime() + daysOffset * 86400 * 1000);
  return d.toISOString().slice(0, 10);
}

export async function computeVaultSubjectStats(
  subject: 'math' | 'control' | 'all' = 'all'
): Promise<VaultSubjectStatsResponse> {
  const idx = await getVaultIndex();
  const now = new Date();
  const todayIso = now.toISOString().slice(0, 10);

  const notesBySubject = { math: 0, control: 0, english: 0, politics: 0, other: 0, total: 0 };
  const conceptBySubj: Record<
    VaultSubject,
    { notesFsrs: number; notesStarted: number; notesDue: number; notesWrong: number; notesOverdue: number; notesMastered: number; profSum: number }
  > = {
    math: { notesFsrs: 0, notesStarted: 0, notesDue: 0, notesWrong: 0, notesOverdue: 0, notesMastered: 0, profSum: 0 },
    control: { notesFsrs: 0, notesStarted: 0, notesDue: 0, notesWrong: 0, notesOverdue: 0, notesMastered: 0, profSum: 0 },
    english: { notesFsrs: 0, notesStarted: 0, notesDue: 0, notesWrong: 0, notesOverdue: 0, notesMastered: 0, profSum: 0 },
    politics: { notesFsrs: 0, notesStarted: 0, notesDue: 0, notesWrong: 0, notesOverdue: 0, notesMastered: 0, profSum: 0 },
    other: { notesFsrs: 0, notesStarted: 0, notesDue: 0, notesWrong: 0, notesOverdue: 0, notesMastered: 0, profSum: 0 },
  };
  for (const meta of idx.notesByRel.values()) {
    notesBySubject.total++;
    notesBySubject[meta.subject]++;
    if (meta.hasFsrs) {
      const c = conceptBySubj[meta.subject];
      c.notesFsrs++;
      if (meta.reps >= 1) {
        c.notesStarted++;
        c.profSum += meta.proficiency;
      }
      if (meta.reps >= 1 && meta.nextReview && meta.nextReview <= todayIso) c.notesDue++;
      if (meta.reps >= 1 && meta.nextReview && meta.nextReview < todayIso) c.notesOverdue++;
      if (meta.errors > 0 || meta.lastRating === '忘了') c.notesWrong++;
      if (meta.reps >= 1 && meta.proficiency >= 100) c.notesMastered++;
    }
  }

  const conceptSubjs: VaultSubject[] = subject === 'all' ? ['math', 'control', 'english', 'politics', 'other'] : [subject];
  let cTotal = 0;
  let cStarted = 0;
  let cDue = 0;
  let cOverdue = 0;
  let cWrong = 0;
  let cMastered = 0;
  let cProfSum = 0;
  for (const sKey of conceptSubjs) {
    const cs = conceptBySubj[sKey];
    cTotal += cs.notesFsrs;
    cStarted += cs.notesStarted;
    cDue += cs.notesDue;
    cOverdue += cs.notesOverdue;
    cWrong += cs.notesWrong;
    cMastered += cs.notesMastered;
    cProfSum += cs.profSum;
  }
  const conceptQueue = Array.from(idx.notesByRel.values()).filter(
    (m) =>
      m.hasFsrs &&
      (subject === 'all' || m.subject === subject) &&
      ((m.reps >= 1 && Boolean(m.nextReview) && m.nextReview <= todayIso) || m.errors > 0 || m.lastRating === '忘了')
  ).length;

  const buildSubStats = (subj: 'math' | 'control') => {
    const qs = idx.questionsList.filter((q) => q.subject === subj);
    let started = 0;
    let mastered = 0;
    let due = 0;
    let wrong = 0;
    let ai = 0;
    let profSum = 0;
    for (const q of qs) {
      if (q.reps >= 1) started++;
      if (q.reps >= 1 && q.proficiency >= 100) mastered++;
      if (q.reps >= 1 && q.nextReview && q.nextReview <= todayIso) due++;
      if (q.errors > 0 || q.lastRating === '忘了') wrong++;
      if (q.hasAiExplain) ai++;
      if (q.reps >= 1) profSum += q.proficiency;
    }
    return {
      notes: notesBySubject[subj],
      questions: qs.length,
      started,
      mastered,
      due,
      wrong,
      ai,
      avgProficiency: started > 0 ? Math.round(profSum / started) : 0,
      notesFsrs: conceptBySubj[subj].notesFsrs,
      notesStarted: conceptBySubj[subj].notesStarted,
      notesDue: conceptBySubj[subj].notesDue,
      notesWrong: conceptBySubj[subj].notesWrong,
    };
  };

  const list = idx.questionsList.filter((item) =>
    subject === 'all' ? true : item.subject === subject
  );

  let started = 0;
  let mastered = 0;
  let dueToday = 0;
  let overdue = 0;
  let wrong = 0;
  let aiExplained = 0;
  let profSum = 0;
  let totalReviews = 0;

  const ratingOrder = ['未做', '忘了', '困难', '良好', '简单', '完全理解'];
  const ratingCounts = new Map<string, number>(ratingOrder.map((r) => [r, 0]));

  const upcomingMap = new Map<string, number>();
  for (let d = 0; d < 7; d++) upcomingMap.set(isoDateOffset(now, d), 0);

  const activityMap = new Map<string, number>();
  for (let d = -13; d <= 0; d++) activityMap.set(isoDateOffset(now, d), 0);

  const bookAgg = new Map<
    string,
    { total: number; started: number; mastered: number; due: number; wrong: number; ai: number; profSum: number }
  >();
  const chapterAgg = new Map<
    string,
    { total: number; started: number; mastered: number; due: number; wrong: number; profSum: number }
  >();
  const qtypeAgg = new Map<
    string,
    { total: number; started: number; wrong: number; profSum: number }
  >();
  const conceptAgg = new Map<
    string,
    { conceptPath: string | null; total: number; started: number; wrong: number; due: number; profSum: number }
  >();
  const errorTagAgg = new Map<string, number>();

  for (const item of list) {
    for (const tag of item.errorTags || []) {
      errorTagAgg.set(tag, (errorTagAgg.get(tag) || 0) + 1);
    }
    const isStarted = item.reps >= 1;
    const isMastered = isStarted && item.proficiency >= 100;
    const isDue = isStarted && Boolean(item.nextReview) && item.nextReview <= todayIso;
    const isOverdue = isStarted && Boolean(item.nextReview) && item.nextReview < todayIso;
    const isWrong = item.errors > 0 || item.lastRating === '忘了';

    if (isStarted) {
      started++;
      profSum += item.proficiency;
    }
    if (isMastered) mastered++;
    if (isDue) dueToday++;
    if (isOverdue) overdue++;
    if (isWrong) wrong++;
    if (item.hasAiExplain) aiExplained++;
    totalReviews += item.reps;

    const rKey = ratingCounts.has(item.lastRating) ? item.lastRating : isStarted ? '良好' : '未做';
    ratingCounts.set(rKey, (ratingCounts.get(rKey) || 0) + 1);

    if (isStarted && item.nextReview) {
      if (item.nextReview <= todayIso) {
        upcomingMap.set(todayIso, (upcomingMap.get(todayIso) || 0) + 1);
      } else if (upcomingMap.has(item.nextReview)) {
        upcomingMap.set(item.nextReview, (upcomingMap.get(item.nextReview) || 0) + 1);
      }
    }

    if (item.lastReview && activityMap.has(item.lastReview)) {
      activityMap.set(item.lastReview, (activityMap.get(item.lastReview) || 0) + 1);
    }

    const b = bookAgg.get(item.book) || {
      total: 0,
      started: 0,
      mastered: 0,
      due: 0,
      wrong: 0,
      ai: 0,
      profSum: 0,
    };
    b.total++;
    if (isStarted) {
      b.started++;
      b.profSum += item.proficiency;
    }
    if (isMastered) b.mastered++;
    if (isDue) b.due++;
    if (isWrong) b.wrong++;
    if (item.hasAiExplain) b.ai++;
    bookAgg.set(item.book, b);

    const ch = chapterAgg.get(item.chapter) || {
      total: 0,
      started: 0,
      mastered: 0,
      due: 0,
      wrong: 0,
      profSum: 0,
    };
    ch.total++;
    if (isStarted) {
      ch.started++;
      ch.profSum += item.proficiency;
    }
    if (isMastered) ch.mastered++;
    if (isDue) ch.due++;
    if (isWrong) ch.wrong++;
    chapterAgg.set(item.chapter, ch);

    const qt = qtypeAgg.get(item.qtype) || { total: 0, started: 0, wrong: 0, profSum: 0 };
    qt.total++;
    if (isStarted) {
      qt.started++;
      qt.profSum += item.proficiency;
    }
    if (isWrong) qt.wrong++;
    qtypeAgg.set(item.qtype, qt);

    if (item.linkedConcept) {
      const c = conceptAgg.get(item.linkedConcept) || {
        conceptPath: item.linkedConceptPath,
        total: 0,
        started: 0,
        wrong: 0,
        due: 0,
        profSum: 0,
      };
      if (!c.conceptPath && item.linkedConceptPath) c.conceptPath = item.linkedConceptPath;
      c.total++;
      if (isStarted) {
        c.started++;
        c.profSum += item.proficiency;
      }
      if (isWrong) c.wrong++;
      if (isDue) c.due++;
      conceptAgg.set(item.linkedConcept, c);
    }
  }

  const upcomingDue7Days = Array.from(upcomingMap.entries()).map(([date, count], idx) => ({
    date,
    label: idx === 0 ? '今天' : idx === 1 ? '明天' : date.slice(5),
    count,
  }));

  const recentActivity14Days = Array.from(activityMap.entries()).map(([date, count], idx, arr) => ({
    date,
    label: idx === arr.length - 1 ? '今天' : date.slice(5),
    count,
  }));

  const byBook = Array.from(bookAgg.entries())
    .map(([book, v]) => ({
      book,
      total: v.total,
      started: v.started,
      mastered: v.mastered,
      due: v.due,
      wrong: v.wrong,
      ai: v.ai,
      avgProficiency: v.started > 0 ? Math.round(v.profSum / v.started) : 0,
    }))
    .sort((a, b) => b.total - a.total);

  const byChapter = Array.from(chapterAgg.entries())
    .map(([chapter, v]) => ({
      chapter,
      total: v.total,
      started: v.started,
      mastered: v.mastered,
      due: v.due,
      wrong: v.wrong,
      avgProficiency: v.started > 0 ? Math.round(v.profSum / v.started) : 0,
    }))
    .sort((a, b) => a.chapter.localeCompare(b.chapter, 'zh-CN', { numeric: true }));

  const byQtype = Array.from(qtypeAgg.entries())
    .map(([qtype, v]) => ({
      qtype,
      total: v.total,
      started: v.started,
      wrong: v.wrong,
      avgProficiency: v.started > 0 ? Math.round(v.profSum / v.started) : 0,
    }))
    .sort((a, b) => b.total - a.total);

  const weakConcepts = Array.from(conceptAgg.entries())
    .map(([concept, v]) => ({
      concept,
      conceptPath: v.conceptPath,
      total: v.total,
      started: v.started,
      wrong: v.wrong,
      due: v.due,
      avgProficiency: v.started > 0 ? Math.round(v.profSum / v.started) : 0,
    }))
    .sort((a, b) => {
      if (b.wrong !== a.wrong) return b.wrong - a.wrong;
      if (a.started > 0 && b.started > 0 && a.avgProficiency !== b.avgProficiency) {
        return a.avgProficiency - b.avgProficiency;
      }
      if ((b.started > 0 ? 1 : 0) !== (a.started > 0 ? 1 : 0)) {
        return (b.started > 0 ? 1 : 0) - (a.started > 0 ? 1 : 0);
      }
      return b.total - a.total;
    })
    .slice(0, 12);

  return {
    ok: true,
    subject,
    scannedAt: idx.scannedAt,
    summary: {
      notesCount: subject === 'all' ? notesBySubject.total : notesBySubject[subject],
      totalQuestions: list.length,
      started,
      mastered,
      dueToday,
      overdue,
      wrong,
      aiExplained,
      avgProficiency: started > 0 ? Math.round(profSum / started) : 0,
      totalReviews,
    },
    notesBySubject,
    ratingDistribution: ratingOrder.map((rating) => ({
      rating,
      count: ratingCounts.get(rating) || 0,
    })),
    upcomingDue7Days,
    recentActivity14Days,
    byBook,
    byChapter,
    byQtype,
    weakConcepts,
    errorTagCounts: Array.from(errorTagAgg.entries())
      .map(([tag, count]) => ({ tag, count }))
      .sort((a, b) => b.count - a.count),
    subjectBreakdown: {
      math: buildSubStats('math'),
      control: buildSubStats('control'),
      english: {
        notes: notesBySubject.english,
        notesFsrs: conceptBySubj.english.notesFsrs,
        notesStarted: conceptBySubj.english.notesStarted,
        notesDue: conceptBySubj.english.notesDue,
        notesWrong: conceptBySubj.english.notesWrong,
      },
      politics: {
        notes: notesBySubject.politics,
        notesFsrs: conceptBySubj.politics.notesFsrs,
        notesStarted: conceptBySubj.politics.notesStarted,
        notesDue: conceptBySubj.politics.notesDue,
        notesWrong: conceptBySubj.politics.notesWrong,
      },
      other: {
        notes: notesBySubject.other,
        notesFsrs: conceptBySubj.other.notesFsrs,
        notesStarted: conceptBySubj.other.notesStarted,
        notesDue: conceptBySubj.other.notesDue,
        notesWrong: conceptBySubj.other.notesWrong,
      },
    },
    conceptSummary: {
      total: cTotal,
      started: cStarted,
      dueToday: cDue,
      overdue: cOverdue,
      wrong: cWrong,
      queue: conceptQueue,
      mastered: cMastered,
      avgProficiency: cStarted > 0 ? Math.round(cProfSum / cStarted) : 0,
    },
  };
}

export async function getNoteBacklinks(noteRel: string): Promise<{
  ok: boolean;
  rel: string;
  title: string;
  linkedQuestions: Array<{
    rel: string;
    id: string;
    book: string;
    chapter: string;
    qtype: string;
    proficiency: number;
    reps: number;
    errors: number;
    lastRating: string;
  }>;
  referencingNotes: Array<{ rel: string; title: string; subject: VaultSubject }>;
}> {
  const idx = await getVaultIndex();
  const cleanRel = noteRel.replace(/\\/g, '/').replace(/^\/+/, '');
  const title = path.posix.basename(cleanRel, '.md');
  const titleLower = title.toLowerCase();

  const linkedQuestions = idx.questionsList
    .filter(
      (q) =>
        q.linkedConceptPath === cleanRel ||
        (q.linkedConcept && q.linkedConcept.toLowerCase() === titleLower)
    )
    .map((q) => ({
      rel: q.rel,
      id: q.id,
      book: q.book,
      chapter: q.chapter,
      qtype: q.qtype,
      proficiency: q.proficiency,
      reps: q.reps,
      errors: q.errors,
      lastRating: q.lastRating,
    }));

  const referencingNotes: Array<{ rel: string; title: string; subject: VaultSubject }> = [];
  const tokenA = `[[${title}]]`.toLowerCase();
  const tokenB = `[[${title}|`.toLowerCase();
  const tokenC = `[[${title}#`.toLowerCase();

  for (const meta of idx.notesByRel.values()) {
    if (meta.rel === cleanRel) continue;
    const abs = resolveSafeVaultAbs(meta.rel);
    if (!abs) continue;
    try {
      const txt = await fsp.readFile(abs, 'utf8');
      const lower = txt.toLowerCase();
      if (lower.includes(tokenA) || lower.includes(tokenB) || lower.includes(tokenC)) {
        referencingNotes.push({ rel: meta.rel, title: meta.title, subject: meta.subject });
        if (referencingNotes.length >= 25) break;
      }
    } catch {
      // skip unreadable note
    }
  }

  return { ok: true, rel: cleanRel, title, linkedQuestions, referencingNotes };
}

function sanitizeVaultSegment(raw: string, fallback: string): string {
  const cleaned = raw.replace(/[\\/:*?"<>|\r\n]/g, '-').trim();
  return cleaned || fallback;
}

export async function createVaultNote(params: {
  subject: VaultSubject | 'all';
  folder?: string;
  title: string;
  content: string;
}): Promise<{ ok: boolean; rel: string; title: string }> {
  const safeTitle = sanitizeVaultSegment(params.title.replace(/\.md$/i, ''), `新建笔记-${Date.now()}`);
  const rootDir =
    params.subject === 'math'
      ? '考研数学'
      : params.subject === 'control'
      ? '考研自控'
      : params.subject === 'english'
      ? '英语'
      : params.subject === 'politics'
      ? '考研政治'
      : '复试与综合';
  const cleanFolder = (params.folder || '个人整理')
    .replace(/\\/g, '/')
    .split('/')
    .map((s) => sanitizeVaultSegment(s, ''))
    .filter(Boolean)
    .join('/');

  const relPosix = cleanFolder ? `${rootDir}/${cleanFolder}/${safeTitle}.md` : `${rootDir}/${safeTitle}.md`;
  if (!resolveSafeVaultAbs(relPosix)) {
    throw new Error('目标路径不合法');
  }

  const todayIso = new Date().toISOString().slice(0, 10);
  const hasFm = params.content.trimStart().startsWith('---');
  const finalContent = hasFm
    ? params.content
    : `---\ntags: [${rootDir}, 自建笔记]\n创建日期: ${todayIso}\n---\n\n# ${safeTitle}\n\n${params.content || ''}\n`;

  await atomicWriteVaultFile(relPosix, finalContent);
  await getVaultIndex(true);
  return { ok: true, rel: relPosix, title: safeTitle };
}

export async function createVaultQuestionCard(params: {
  subject: 'math' | 'control';
  book?: string;
  chapter?: string;
  qtype?: string;
  stemText?: string;
  answerText?: string;
  linkedConcept?: string;
  imageDataUrl?: string;
}): Promise<{ ok: boolean; rel: string; id: string }> {
  const subjectDir = params.subject === 'control' ? '考研自控' : '考研数学';
  const book = sanitizeVaultSegment(params.book || '手录错题', '手录错题');
  const chapter = sanitizeVaultSegment(params.chapter || '01-综合', '01-综合');
  const qtype = sanitizeVaultSegment(params.qtype || '解答题', '解答题');
  const stamp = new Date().toISOString().replace(/[-:T]/g, '').slice(0, 14);
  const id = `题-自录-${stamp}`;

  let embeddedImgLine = '';
  if (params.imageDataUrl && params.imageDataUrl.startsWith('data:image/')) {
    const m = /^data:image\/(png|jpeg|jpg|webp);base64,(.+)$/i.exec(params.imageDataUrl);
    if (m) {
      const ext = m[1].toLowerCase() === 'jpeg' ? 'jpg' : m[1].toLowerCase();
      const imgName = `capture_${stamp}.${ext}`;
      const imgRel = `${subjectDir}/题库/${book}/assets/${imgName}`;
      const absImg = resolveSafeVaultAbs(imgRel);
      if (absImg) {
        await fsp.mkdir(path.dirname(absImg), { recursive: true });
        await fsp.writeFile(absImg, Buffer.from(m[2], 'base64'));
        embeddedImgLine = `> ![[${imgName}]]\n`;
      }
    }
  }

  const conceptLine = params.linkedConcept?.trim()
    ? params.linkedConcept.trim().replace(/^\[\[|\]\]$/g, '')
    : '';
  const stemBlock = params.stemText?.trim()
    ? params.stemText
        .trim()
        .split(/\r?\n/)
        .map((l) => `> ${l}`)
        .join('\n')
    : '> （手录题目）';
  const ansBlock = params.answerText?.trim()
    ? params.answerText
        .trim()
        .split(/\r?\n/)
        .map((l) => `> ${l}`)
        .join('\n')
    : '> 待补充解析';

  const md = [
    '---',
    `tags: [${subjectDir}, 题库, 手录错题]`,
    `题号: ${id}`,
    `书目: ${book}`,
    `章节: ${chapter}`,
    `题型: ${qtype}`,
    conceptLine ? `考点: ${conceptLine}` : '考点: ',
    '上次评分: 未做',
    '上次复习: ',
    '下次复习: ',
    '间隔天: 0',
    '熟练度: 0',
    '复习次数: 0',
    '错误次数: 0',
    'ease: 2.5',
    '---',
    '',
    `# ${id} ${book}·${chapter}`,
    '',
    '> [!question] 题目',
    embeddedImgLine ? `${embeddedImgLine}${stemBlock}` : stemBlock,
    '',
    '---',
    '',
    '> [!success]- 答案与解析',
    ansBlock,
    '',
    '## 我的批注',
    '',
    conceptLine ? `\n## 关联考点\n\n- [[${conceptLine}]]\n` : '',
  ]
    .filter((line, i, arr) => !(line === '' && arr[i - 1] === ''))
    .join('\n');

  const relPosix = `${subjectDir}/题库/${book}/${chapter}/${id}.md`;
  await atomicWriteVaultFile(relPosix, md);
  await getVaultIndex(true);
  return { ok: true, rel: relPosix, id };
}

export interface OfflineVaultBundleResponse {
  ok: boolean;
  scannedAt: number;
  notesCount: number;
  questionsCount: number;
  notes: Array<{
    rel: string;
    title: string;
    subject: VaultSubject;
    sp: number;
    tags: string[];
    frontmatter: Record<string, unknown>;
    content: string;
    raw: string;
  }>;
  questions: VaultQuestionItem[];
}

export async function exportVaultOfflineBundle(): Promise<OfflineVaultBundleResponse> {
  const idx = await getVaultIndex();
  const notes: OfflineVaultBundleResponse['notes'] = [];

  for (const meta of idx.notesByRel.values()) {
    const parts = meta.rel.split('/');
    if (parts.includes('题库') && meta.title.startsWith('题-')) continue;
    const abs = resolveSafeVaultAbs(meta.rel);
    if (!abs) continue;
    try {
      const raw = await fsp.readFile(abs, 'utf8');
      const { fm, body } = parseFrontmatter(raw);
      notes.push({
        rel: meta.rel,
        title: meta.title,
        subject: meta.subject,
        sp: meta.sp,
        tags: meta.tags,
        frontmatter: fm,
        content: body,
        raw,
      });
    } catch {
      /* skip unreadable note */
    }
  }

  return {
    ok: true,
    scannedAt: idx.scannedAt,
    notesCount: notes.length,
    questionsCount: idx.questionsList.length,
    notes,
    questions: idx.questionsList,
  };
}

export interface OfflineVaultManifestResponse {
  ok: boolean;
  scannedAt: number;
  notesCount: number;
  questionsCount: number;
  assets: {
    math: string[];
    control: string[];
    notes: string[];
    all: string[];
  };
  byBook: Array<{
    book: string;
    subject: 'math' | 'control';
    questionCount: number;
    assets: string[];
  }>;
}

const IMAGE_ASSET_EXT_RE = /\.(png|jpe?g|webp|gif|svg|pdf|mp3|mp4)$/i;

export async function exportVaultOfflineManifest(): Promise<OfflineVaultManifestResponse> {
  const idx = await getVaultIndex();
  const mathSet = new Set<string>();
  const controlSet = new Set<string>();
  const notesSet = new Set<string>();
  const byBookMap = new Map<
    string,
    { book: string; subject: 'math' | 'control'; questionCount: number; assetSet: Set<string> }
  >();

  for (const q of idx.questionsList) {
    const targetSet = q.subject === 'math' ? mathSet : controlSet;
    const bookKey = `${q.subject}::${q.book}`;
    let bookEntry = byBookMap.get(bookKey);
    if (!bookEntry) {
      bookEntry = {
        book: q.book,
        subject: q.subject,
        questionCount: 0,
        assetSet: new Set<string>(),
      };
      byBookMap.set(bookKey, bookEntry);
    }
    bookEntry.questionCount++;
    for (const rawImg of [...(q.questionImages || []), ...(q.answerImages || [])]) {
      const clean = rawImg.split('|')[0].trim();
      if (!clean) continue;
      targetSet.add(clean);
      bookEntry.assetSet.add(clean);
    }
  }

  let notesCount = 0;
  for (const meta of idx.notesByRel.values()) {
    const parts = meta.rel.split('/');
    if (parts.includes('题库') && meta.title.startsWith('题-')) continue;
    notesCount++;
    const abs = resolveSafeVaultAbs(meta.rel);
    if (!abs) continue;
    try {
      const raw = await fsp.readFile(abs, 'utf8');
      for (const emb of extractWikiEmbeds(raw)) {
        const clean = emb.split('|')[0].trim();
        if (!clean || clean.toLowerCase().endsWith('.md')) continue;
        if (IMAGE_ASSET_EXT_RE.test(clean) || idx.assetPathByBasename.has(path.posix.basename(clean).toLowerCase())) {
          notesSet.add(clean);
        }
      }
    } catch {
      /* skip unreadable note */
    }
  }

  const allSet = new Set<string>([...mathSet, ...controlSet, ...notesSet]);
  const byBook = Array.from(byBookMap.values())
    .map((b) => ({
      book: b.book,
      subject: b.subject,
      questionCount: b.questionCount,
      assets: Array.from(b.assetSet),
    }))
    .sort((a, b) => b.questionCount - a.questionCount);

  return {
    ok: true,
    scannedAt: idx.scannedAt,
    notesCount,
    questionsCount: idx.questionsList.length,
    assets: {
      math: Array.from(mathSet),
      control: Array.from(controlSet),
      notes: Array.from(notesSet),
      all: Array.from(allSet),
    },
    byBook,
  };
}
