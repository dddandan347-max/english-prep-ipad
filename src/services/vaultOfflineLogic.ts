import type { OfflineVaultNoteRecord } from '../db/database';
import type {
  NoteBacklinksResponse,
  VaultConceptReviewStatus,
  VaultQuestionItem,
  VaultQuestionsResponse,
  VaultReviewNoteItem,
  VaultReviewNotesResponse,
  VaultSearchHit,
  VaultSubject,
  VaultSubjectStatsResponse,
  VaultTreeNode,
} from './vaultService';

export interface OfflineVaultMeta {
  syncedAt: number;
  scannedAt: number;
  notesCount: number;
  questionsCount: number;
}

const K_VAULT_OFFLINE_META = 'engprep_vault_offline_meta_v1';
const K_FORCE_VAULT_OFFLINE = 'engprep_force_vault_offline_v1';

export function isForceVaultOfflineMode(): boolean {
  try {
    if (typeof localStorage === 'undefined') return false;
    return localStorage.getItem(K_FORCE_VAULT_OFFLINE) === '1';
  } catch {
    return false;
  }
}

export function setForceVaultOfflineMode(enabled: boolean): void {
  try {
    if (typeof localStorage === 'undefined') return;
    if (enabled) localStorage.setItem(K_FORCE_VAULT_OFFLINE, '1');
    else localStorage.removeItem(K_FORCE_VAULT_OFFLINE);
    if (typeof window !== 'undefined') {
      window.dispatchEvent(new CustomEvent('engprep-vault-offline-change'));
    }
  } catch {
    /* ignore */
  }
}

export function getOfflineVaultMeta(): OfflineVaultMeta | null {
  try {
    if (typeof localStorage === 'undefined') return null;
    const raw = localStorage.getItem(K_VAULT_OFFLINE_META);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as Partial<OfflineVaultMeta>;
    if (typeof parsed.syncedAt === 'number' && typeof parsed.notesCount === 'number') {
      return {
        syncedAt: parsed.syncedAt,
        scannedAt: Number(parsed.scannedAt || 0),
        notesCount: parsed.notesCount,
        questionsCount: Number(parsed.questionsCount || 0),
      };
    }
  } catch {
    /* ignore */
  }
  return null;
}

export function saveOfflineVaultMeta(meta: OfflineVaultMeta): void {
  try {
    if (typeof localStorage === 'undefined') return;
    localStorage.setItem(K_VAULT_OFFLINE_META, JSON.stringify(meta));
  } catch {
    /* ignore */
  }
}

export function clearOfflineVaultMeta(): void {
  try {
    if (typeof localStorage === 'undefined') return;
    localStorage.removeItem(K_VAULT_OFFLINE_META);
  } catch {
    /* ignore */
  }
}

export function posixBasename(rel: string): string {
  const idx = rel.lastIndexOf('/');
  return idx >= 0 ? rel.slice(idx + 1) : rel;
}

export function stripMdExt(name: string): string {
  return name.replace(/\.md$/i, '');
}

export function splitFrontmatterClient(rawText: string): {
  frontmatter: Record<string, unknown>;
  content: string;
} {
  const match = rawText.match(/^---\r?\n([\s\S]*?)\r?\n---\r?\n?([\s\S]*)$/);
  if (!match) return { frontmatter: {}, content: rawText };
  const fm: Record<string, unknown> = {};
  for (const line of match[1].split(/\r?\n/)) {
    const colon = line.indexOf(':');
    if (colon <= 0) continue;
    const key = line.slice(0, colon).trim();
    let val = line.slice(colon + 1).trim();
    if (val.startsWith('[') && val.endsWith(']')) {
      fm[key] = val
        .slice(1, -1)
        .split(',')
        .map((s) => s.trim())
        .filter(Boolean);
    } else if (/^-?\d+(\.\d+)?$/.test(val)) {
      fm[key] = Number(val);
    } else {
      if ((val.startsWith('"') && val.endsWith('"')) || (val.startsWith("'") && val.endsWith("'"))) {
        val = val.slice(1, -1);
      }
      fm[key] = val;
    }
  }
  return { frontmatter: fm, content: match[2] };
}

export function buildNotesTreeFromData(
  notes: Array<Pick<OfflineVaultNoteRecord, 'rel' | 'title' | 'subject' | 'sp'>>,
  questions: VaultQuestionItem[],
  subject: VaultSubject | 'all',
  pathPrefix?: string
): VaultTreeNode[] {
  const normPrefix = (pathPrefix || '')
    .trim()
    .replace(/\\/g, '/')
    .replace(/^\/+|\/+$/g, '');

  const conceptStatsByPath = new Map<
    string,
    { total: number; started: number; wrong: number; profSum: number }
  >();
  const conceptStatsByName = new Map<
    string,
    { total: number; started: number; wrong: number; profSum: number }
  >();

  for (const q of questions) {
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

  const rootMap = new Map<string, VaultTreeNode>();
  const rootChildren: VaultTreeNode[] = [];

  const getOrCreateDir = (
    dirPath: string,
    name: string,
    parentChildren: VaultTreeNode[]
  ): VaultTreeNode => {
    let existing = rootMap.get(dirPath);
    if (!existing) {
      existing = { name, rel: dirPath, kind: 'dir', sp: name.includes('总览') ? -1 : 0, children: [] };
      rootMap.set(dirPath, existing);
      parentChildren.push(existing);
    }
    return existing;
  };

  for (const meta of notes) {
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

export function searchNotesFromData(
  notes: OfflineVaultNoteRecord[],
  q: string,
  subject: VaultSubject | 'all' = 'all',
  limit = 40
): VaultSearchHit[] {
  const query = q.trim().toLowerCase();
  if (!query) return [];
  const terms = query.split(/\s+/).filter(Boolean);
  const hits: Array<VaultSearchHit & { score: number }> = [];

  for (const note of notes) {
    if (subject !== 'all' && note.subject !== subject) continue;
    const titleLower = `${note.rel} ${note.title}`.toLowerCase();
    if (terms.every((t) => titleLower.includes(t))) {
      hits.push({
        rel: note.rel,
        title: note.title,
        subject: note.subject,
        snippet: note.rel,
        score: note.title.toLowerCase() === query ? 180 : 100,
      });
    }
  }

  if (hits.length < limit) {
    const seen = new Set(hits.map((h) => h.rel));
    for (const note of notes) {
      if (hits.length >= limit * 2) break;
      if (seen.has(note.rel)) continue;
      if (subject !== 'all' && note.subject !== subject) continue;
      const body = note.raw || note.content || '';
      const lower = body.toLowerCase();
      if (terms.every((t) => lower.includes(t))) {
        const firstPos = lower.indexOf(terms[0]);
        const start = Math.max(0, firstPos - 40);
        hits.push({
          rel: note.rel,
          title: note.title,
          subject: note.subject,
          snippet: body.slice(start, start + 140).replace(/\s+/g, ' ').trim(),
          score: 20,
        });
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

export function queryQuestionsFromData(
  questions: VaultQuestionItem[],
  params: {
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
  }
): VaultQuestionsResponse {
  const todayIso = new Date().toISOString().slice(0, 10);
  const subjectFilter = params.subject || 'math';
  const baseList = questions.filter((item) =>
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
      if (params.status === 'due' && (item.reps < 1 || !item.nextReview || item.nextReview > todayIso)) {
        return false;
      }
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
      if (a.errors !== b.errors) return b.errors - a.errors;
      return a.proficiency - b.proficiency;
    });
  }

  const offset = Math.max(0, Number(params.offset || 0));
  const limit = Math.max(1, Math.min(500, Number(params.limit || 200)));

  return {
    ok: true,
    total: filtered.length,
    items: filtered.slice(offset, offset + limit),
    books: Array.from(bookSet).sort((a, b) => a.localeCompare(b, 'zh-CN')),
    chapters: Array.from(chapterSet).sort((a, b) => a.localeCompare(b, 'zh-CN', { numeric: true })),
    qtypes: Array.from(qtypeSet).sort((a, b) => a.localeCompare(b, 'zh-CN')),
    counts: { total: baseList.length, started, due, wrong, mastered, ai: aiCount },
  };
}

function isoDateOffset(base: Date, daysOffset: number): string {
  const d = new Date(base.getTime() + daysOffset * 86400 * 1000);
  return d.toISOString().slice(0, 10);
}

function isExcludedReviewNoteClient(relPosix: string): boolean {
  const parts = relPosix.split('/');
  for (const seg of parts) {
    if (seg.startsWith('_备份') || seg.startsWith('_归档') || seg.startsWith('_模板')) {
      return true;
    }
  }
  const base = parts[parts.length - 1] || '';
  return base.startsWith('_模板');
}

function extractClientNoteFsrsFields(
  meta: Pick<OfflineVaultNoteRecord, 'rel' | 'subject'> & {
    title?: string;
    sp?: number;
    tags?: string[];
    frontmatter?: Record<string, unknown>;
  }
) {
  const fm = meta.frontmatter || {};
  const parts = meta.rel.split('/');
  const title = meta.title || stripMdExt(posixBasename(meta.rel));
  const tags = Array.isArray(meta.tags)
    ? meta.tags.map(String)
    : Array.isArray(fm.tags)
    ? fm.tags.map(String)
    : [];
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
    rel: meta.rel,
    title,
    subject: meta.subject,
    sp: Number(meta.sp ?? 999999) || 999999,
    tags,
    hasFsrs: hasFsrsKeys && !isExcludedReviewNoteClient(meta.rel),
    chapter:
      String(fm['章节'] || fm.chapter || '').trim() ||
      (parts.length >= 3 ? parts[1] || parts[0] || '其他' : parts[0] || '其他'),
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

function diffIsoDaysClient(fromIso: string, toIso: string): number {
  if (!fromIso || !toIso) return 0;
  const a = Date.parse(`${fromIso}T00:00:00Z`);
  const b = Date.parse(`${toIso}T00:00:00Z`);
  if (!Number.isFinite(a) || !Number.isFinite(b)) return 0;
  return Math.max(0, Math.round((b - a) / 86400000));
}

export function queryReviewNotesFromData(
  notes: Array<
    Pick<OfflineVaultNoteRecord, 'rel' | 'subject'> & {
      title?: string;
      sp?: number;
      tags?: string[];
      frontmatter?: Record<string, unknown>;
    }
  >,
  params: {
    subject?: VaultSubject | 'all';
    status?: VaultConceptReviewStatus;
    chapter?: string;
    q?: string;
    limit?: number;
    offset?: number;
  }
): VaultReviewNotesResponse {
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

  for (const rawMeta of notes) {
    const meta = extractClientNoteFsrsFields(rawMeta);
    if (!meta.hasFsrs) continue;
    if (subjectFilter !== 'all' && meta.subject !== subjectFilter) continue;

    const isStarted = meta.reps >= 1;
    const isDue = isStarted && Boolean(meta.nextReview) && meta.nextReview <= todayIso;
    const isOverdue = isStarted && Boolean(meta.nextReview) && meta.nextReview < todayIso;
    const overdueDays = isOverdue ? diffIsoDaysClient(meta.nextReview, todayIso) : 0;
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

  const offset = Math.max(0, Number(params.offset || 0));
  const limit = Math.max(1, Math.min(500, Number(params.limit || 200)));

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

export function computeStatsFromData(
  notes: Array<Pick<OfflineVaultNoteRecord, 'rel' | 'subject'> & { frontmatter?: Record<string, unknown> }>,
  questions: VaultQuestionItem[],
  subject: 'math' | 'control' | 'all' = 'all'
): VaultSubjectStatsResponse {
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
  let conceptQueue = 0;

  for (const rawMeta of notes) {
    notesBySubject.total++;
    notesBySubject[rawMeta.subject]++;
    const meta = extractClientNoteFsrsFields(rawMeta);
    if (meta.hasFsrs) {
      const c = conceptBySubj[meta.subject];
      c.notesFsrs++;
      if (meta.reps >= 1) {
        c.notesStarted++;
        c.profSum += meta.proficiency;
      }
      const isDue = meta.reps >= 1 && Boolean(meta.nextReview) && meta.nextReview <= todayIso;
      const isWrong = meta.errors > 0 || meta.lastRating === '忘了';
      if (isDue) c.notesDue++;
      if (meta.reps >= 1 && Boolean(meta.nextReview) && meta.nextReview < todayIso) c.notesOverdue++;
      if (isWrong) c.notesWrong++;
      if (meta.reps >= 1 && meta.proficiency >= 100) c.notesMastered++;
      if ((subject === 'all' || meta.subject === subject) && (isDue || isWrong)) conceptQueue++;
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

  const buildSubStats = (subj: 'math' | 'control') => {
    const qs = questions.filter((q) => q.subject === subj);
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

  const list = questions.filter((item) => (subject === 'all' ? true : item.subject === subject));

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
  const qtypeAgg = new Map<string, { total: number; started: number; wrong: number; profSum: number }>();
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

  return {
    ok: true,
    subject,
    scannedAt: getOfflineVaultMeta()?.scannedAt || Date.now(),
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
    upcomingDue7Days: Array.from(upcomingMap.entries()).map(([date, count], idx) => ({
      date,
      label: idx === 0 ? '今天' : idx === 1 ? '明天' : date.slice(5),
      count,
    })),
    recentActivity14Days: Array.from(activityMap.entries()).map(([date, count], idx, arr) => ({
      date,
      label: idx === arr.length - 1 ? '今天' : date.slice(5),
      count,
    })),
    byBook: Array.from(bookAgg.entries())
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
      .sort((a, b) => b.total - a.total),
    byChapter: Array.from(chapterAgg.entries())
      .map(([chapter, v]) => ({
        chapter,
        total: v.total,
        started: v.started,
        mastered: v.mastered,
        due: v.due,
        wrong: v.wrong,
        avgProficiency: v.started > 0 ? Math.round(v.profSum / v.started) : 0,
      }))
      .sort((a, b) => a.chapter.localeCompare(b.chapter, 'zh-CN', { numeric: true })),
    byQtype: Array.from(qtypeAgg.entries())
      .map(([qtype, v]) => ({
        qtype,
        total: v.total,
        started: v.started,
        wrong: v.wrong,
        avgProficiency: v.started > 0 ? Math.round(v.profSum / v.started) : 0,
      }))
      .sort((a, b) => b.total - a.total),
    weakConcepts: Array.from(conceptAgg.entries())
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
        return b.total - a.total;
      })
      .slice(0, 12),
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

export function computeBacklinksFromData(
  notes: OfflineVaultNoteRecord[],
  questions: VaultQuestionItem[],
  noteRel: string
): NoteBacklinksResponse {
  const cleanRel = noteRel.replace(/\\/g, '/').replace(/^\/+/, '');
  const title = stripMdExt(posixBasename(cleanRel));
  const titleLower = title.toLowerCase();

  const linkedQuestions = questions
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

  for (const n of notes) {
    if (n.rel === cleanRel) continue;
    const lower = (n.raw || n.content || '').toLowerCase();
    if (lower.includes(tokenA) || lower.includes(tokenB) || lower.includes(tokenC)) {
      referencingNotes.push({ rel: n.rel, title: n.title, subject: n.subject });
      if (referencingNotes.length >= 25) break;
    }
  }

  return { ok: true, rel: cleanRel, title, linkedQuestions, referencingNotes };
}
