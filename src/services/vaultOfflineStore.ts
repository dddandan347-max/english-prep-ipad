import { db, type OfflineVaultNoteRecord } from '../db/database';
import {
  DEFAULT_FSRS_CONFIG,
  patchFrontmatterFields,
  scheduleFsrsCard,
  type FsrsRating,
} from './fsrsScheduler';
import {
  buildNotesTreeFromData,
  clearOfflineVaultMeta,
  computeBacklinksFromData,
  computeStatsFromData,
  getOfflineVaultMeta,
  isForceVaultOfflineMode,
  posixBasename,
  queryQuestionsFromData,
  queryReviewNotesFromData,
  saveOfflineVaultMeta,
  searchNotesFromData,
  setForceVaultOfflineMode,
  splitFrontmatterClient,
  stripMdExt,
  type OfflineVaultMeta,
} from './vaultOfflineLogic';
import type {
  NoteBacklinksResponse,
  VaultConceptReviewStatus,
  VaultNoteResponse,
  VaultQuestionItem,
  VaultQuestionsResponse,
  VaultReviewNotesResponse,
  VaultSearchHit,
  VaultSubject,
  VaultSubjectStatsResponse,
} from './vaultService';

export {
  buildNotesTreeFromData,
  computeBacklinksFromData,
  computeStatsFromData,
  getOfflineVaultMeta,
  isForceVaultOfflineMode,
  queryQuestionsFromData,
  queryReviewNotesFromData,
  searchNotesFromData,
  setForceVaultOfflineMode,
  splitFrontmatterClient,
  type OfflineVaultMeta,
};

export function emitVaultOfflineChange(): void {
  try {
    if (typeof window !== 'undefined') {
      window.dispatchEvent(new CustomEvent('engprep-vault-offline-change'));
    }
  } catch {
    /* ignore */
  }
}

export async function hasOfflineVaultMirror(): Promise<boolean> {
  const [n, q] = await Promise.all([db.vaultNotes.count(), db.vaultQuestions.count()]);
  return n > 0 || q > 0;
}

export async function syncFullVaultTextBundle(
  onStage?: (msg: string) => void
): Promise<OfflineVaultMeta> {
  onStage?.('正在从电脑端压缩拉取全库文字与题库…');
  const res = await fetch('./api/vault/offline-bundle', { cache: 'no-store' });
  if (!res.ok) throw new Error(`拉取全库离线包失败 (HTTP ${res.status})`);
  const bundle = (await res.json()) as {
    ok?: boolean;
    scannedAt?: number;
    notesCount?: number;
    questionsCount?: number;
    notes?: Array<Omit<OfflineVaultNoteRecord, 'updatedAt'>>;
    questions?: VaultQuestionItem[];
    error?: string;
  };
  if (!bundle.ok || !Array.isArray(bundle.notes) || !Array.isArray(bundle.questions)) {
    throw new Error(bundle.error || '全库离线包格式无效');
  }
  const notesArr = bundle.notes;
  const questionsArr = bundle.questions;

  onStage?.(`正在写入本地 IndexedDB（${notesArr.length} 篇笔记 · ${questionsArr.length} 道题卡）…`);
  const now = Date.now();
  const pendingOps = await db.vaultPendingOps.toArray();
  const pendingRateRels = new Set(pendingOps.filter((op) => op.kind === 'rate').map((op) => op.rel));
  const pendingNoteRels = new Set(pendingOps.filter((op) => op.kind === 'save_note').map((op) => op.rel));

  const incomingNotes: OfflineVaultNoteRecord[] = notesArr
    .filter((n) => !pendingNoteRels.has(n.rel))
    .map((n) => ({ ...n, updatedAt: now }));
  const incomingQuestions: VaultQuestionItem[] = questionsArr.filter(
    (q) => !pendingRateRels.has(q.rel)
  );

  const CHUNK = 200;
  const incomingNoteKeys = new Set(notesArr.map((n) => n.rel));
  const existingNoteKeys = await db.vaultNotes.toCollection().primaryKeys();
  const staleNoteKeys = existingNoteKeys.filter((k) => !incomingNoteKeys.has(k) && !pendingNoteRels.has(k));
  if (staleNoteKeys.length > 0) await db.vaultNotes.bulkDelete(staleNoteKeys);

  for (let i = 0; i < incomingNotes.length; i += CHUNK) {
    await db.vaultNotes.bulkPut(incomingNotes.slice(i, i + CHUNK));
    await new Promise((r) => setTimeout(r, 0));
  }

  const incomingQKeys = new Set(questionsArr.map((q) => q.rel));
  const existingQKeys = await db.vaultQuestions.toCollection().primaryKeys();
  const staleQKeys = existingQKeys.filter((k) => !incomingQKeys.has(k) && !pendingRateRels.has(k));
  if (staleQKeys.length > 0) await db.vaultQuestions.bulkDelete(staleQKeys);

  for (let i = 0; i < incomingQuestions.length; i += CHUNK) {
    await db.vaultQuestions.bulkPut(incomingQuestions.slice(i, i + CHUNK));
    await new Promise((r) => setTimeout(r, 0));
  }

  try {
    await navigator.storage?.persist?.();
  } catch {
    /* ignore */
  }

  const meta: OfflineVaultMeta = {
    syncedAt: now,
    scannedAt: Number(bundle.scannedAt || now),
    notesCount: notesArr.length,
    questionsCount: questionsArr.length,
  };
  saveOfflineVaultMeta(meta);
  emitVaultOfflineChange();
  onStage?.('完成');
  return meta;
}

export async function clearOfflineVaultMirror(): Promise<void> {
  await db.transaction('rw', [db.vaultNotes, db.vaultQuestions], async () => {
    await db.vaultNotes.clear();
    await db.vaultQuestions.clear();
  });
  clearOfflineVaultMeta();
  emitVaultOfflineChange();
}

export async function buildOfflineNotesTree(
  subject: VaultSubject | 'all',
  pathPrefix?: string
) {
  const [notes, questions] = await Promise.all([
    db.vaultNotes.toArray(),
    db.vaultQuestions.toArray(),
  ]);
  return buildNotesTreeFromData(notes, questions, subject, pathPrefix);
}

export async function readOfflineVaultNote(query: {
  path?: string;
  link?: string;
}): Promise<VaultNoteResponse> {
  if (query.path) {
    const clean = query.path.replace(/\\/g, '/').replace(/^\/+/, '');
    const hit = await db.vaultNotes.get(clean);
    if (hit) {
      return {
        ok: true,
        rel: hit.rel,
        title: hit.title,
        frontmatter: hit.frontmatter,
        content: hit.content,
        raw: hit.raw,
      };
    }
  }
  if (query.link) {
    const cleanLink = stripMdExt(
      query.link
        .replace(/^\[\[|\]\]$/g, '')
        .split('|')[0]
        .split('#')[0]
        .trim()
    ).toLowerCase();
    const all = await db.vaultNotes.toArray();
    const baseTarget = posixBasename(cleanLink);
    const exact =
      all.find((n) => stripMdExt(n.rel).toLowerCase() === cleanLink) ||
      all.find((n) => n.title.toLowerCase() === cleanLink) ||
      all.find((n) => n.title.toLowerCase() === baseTarget);
    if (exact) {
      return {
        ok: true,
        rel: exact.rel,
        title: exact.title,
        frontmatter: exact.frontmatter,
        content: exact.content,
        raw: exact.raw,
      };
    }
  }
  return { ok: false, error: '当前离线镜像中未找到该笔记（请先联网同步全库文字镜像）' };
}

export async function searchOfflineVault(
  q: string,
  subject: VaultSubject | 'all' = 'all',
  limit = 40
): Promise<VaultSearchHit[]> {
  const notes = await db.vaultNotes.toArray();
  return searchNotesFromData(notes, q, subject, limit);
}

export async function queryOfflineVaultQuestions(params: {
  subject: 'math' | 'control' | 'all';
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
}): Promise<VaultQuestionsResponse> {
  const questions = await db.vaultQuestions.toArray();
  return queryQuestionsFromData(questions, params);
}

export async function queryOfflineVaultReviewNotes(params: {
  subject?: VaultSubject | 'all';
  status?: VaultConceptReviewStatus;
  chapter?: string;
  q?: string;
  limit?: number;
  offset?: number;
}): Promise<VaultReviewNotesResponse> {
  const notes = await db.vaultNotes.toArray();
  return queryReviewNotesFromData(notes, params);
}

export async function computeOfflineVaultStats(
  subject: 'math' | 'control' | 'all'
): Promise<VaultSubjectStatsResponse> {
  const [notes, questions] = await Promise.all([
    db.vaultNotes.toArray(),
    db.vaultQuestions.toArray(),
  ]);
  return computeStatsFromData(notes, questions, subject);
}

export async function getOfflineNoteBacklinks(notePath: string): Promise<NoteBacklinksResponse> {
  const [notes, questions] = await Promise.all([
    db.vaultNotes.toArray(),
    db.vaultQuestions.toArray(),
  ]);
  return computeBacklinksFromData(notes, questions, notePath);
}

export async function upsertOfflineVaultNotePassive(res: VaultNoteResponse): Promise<void> {
  if (!res.ok || !res.rel || res.content === undefined) return;
  const rel = res.rel;
  const title = res.title || stripMdExt(posixBasename(rel));
  const top = rel.split('/')[0] || '';
  const subject: VaultSubject =
    top === '考研数学'
      ? 'math'
      : top === '考研自控'
      ? 'control'
      : top === '英语'
      ? 'english'
      : top === '考研政治'
      ? 'politics'
      : 'other';
  const existing = await db.vaultNotes.get(rel);
  await db.vaultNotes.put({
    rel,
    title,
    subject: existing?.subject || subject,
    sp: existing?.sp ?? 999999,
    tags: existing?.tags || [],
    frontmatter: res.frontmatter || {},
    content: res.content,
    raw: res.raw || res.content,
    updatedAt: Date.now(),
  });
}

export async function recordOfflineQuestionRate(
  rel: string,
  rating: FsrsRating,
  errorTags?: string[]
): Promise<{ ok: boolean; updatedFields: Record<string, string | number> }> {
  const cleanRel = rel.replace(/\\/g, '/').replace(/^\/+/, '');
  const current = await db.vaultQuestions.get(cleanRel);
  const currentNote = current ? undefined : await db.vaultNotes.get(cleanRel);
  const noteFm = currentNote?.frontmatter || {};
  const now = new Date();
  const scheduled = scheduleFsrsCard(
    current
      ? {
          复习次数: current.reps || 0,
          错误次数: current.errors || 0,
          熟练度: current.proficiency || 0,
          ease: current.ease || 2.5,
          间隔天: current.intervalDays || 0,
          上次复习: current.lastReview || '',
          下次复习: current.nextReview || '',
        }
      : {
          复习次数: Number(noteFm['复习次数'] ?? 0) || 0,
          错误次数: Number(noteFm['错误次数'] ?? 0) || 0,
          熟练度: Number(noteFm['熟练度'] ?? 0) || 0,
          ease: Number(noteFm['ease'] ?? 2.5) || 2.5,
          间隔天: Number(noteFm['间隔天'] ?? 0) || 0,
          上次复习: typeof noteFm['上次复习'] === 'string' ? noteFm['上次复习'] : '',
          下次复习: typeof noteFm['下次复习'] === 'string' ? noteFm['下次复习'] : '',
        },
    rating,
    now,
    DEFAULT_FSRS_CONFIG,
    cleanRel
  );

  const patch: Record<string, string | number> = {
    上次评分: scheduled.上次评分,
    上次复习: scheduled.上次复习,
    下次复习: scheduled.下次复习,
    间隔天: scheduled.间隔天,
    熟练度: scheduled.熟练度,
    复习次数: scheduled.复习次数,
    错误次数: scheduled.错误次数,
    ease: scheduled.ease,
  };

  const cleanTags = Array.isArray(errorTags)
    ? errorTags.map((t) => String(t).trim()).filter(Boolean)
    : current?.errorTags || [];

  if (current) {
    await db.vaultQuestions.put({
      ...current,
      lastRating: scheduled.上次评分,
      lastReview: scheduled.上次复习,
      nextReview: scheduled.下次复习,
      intervalDays: scheduled.间隔天,
      proficiency: scheduled.熟练度,
      reps: scheduled.复习次数,
      errors: scheduled.错误次数,
      ease: scheduled.ease,
      errorTags: cleanTags,
    });
  } else if (currentNote) {
    const rawPatch: Record<string, string | number> = { ...patch };
    const nextFm: Record<string, unknown> = { ...noteFm, ...patch };
    if (Array.isArray(errorTags) && cleanTags.length > 0) {
      rawPatch.错因标签 = `[${cleanTags.join(', ')}]`;
      nextFm.错因标签 = cleanTags;
    }
    await db.vaultNotes.put({
      ...currentNote,
      frontmatter: nextFm,
      raw: patchFrontmatterFields(currentNote.raw, rawPatch),
      updatedAt: Date.now(),
    });
  }

  await db.vaultPendingOps.add({
    kind: 'rate',
    rel: cleanRel,
    payload: { rel: cleanRel, rating, errorTags },
    createdAt: Date.now(),
  });
  emitVaultOfflineChange();
  return { ok: true, updatedFields: patch };
}

export async function recordOfflineNoteSave(rel: string, rawContent: string): Promise<void> {
  const cleanRel = rel.replace(/\\/g, '/').replace(/^\/+/, '');
  const existing = await db.vaultNotes.get(cleanRel);
  const { frontmatter, content } = splitFrontmatterClient(rawContent);
  const title = existing?.title || stripMdExt(posixBasename(cleanRel));
  const top = cleanRel.split('/')[0] || '';
  const subject: VaultSubject =
    top === '考研数学'
      ? 'math'
      : top === '考研自控'
      ? 'control'
      : top === '英语'
      ? 'english'
      : top === '考研政治'
      ? 'politics'
      : 'other';

  await db.vaultNotes.put({
    rel: cleanRel,
    title,
    subject: existing?.subject || subject,
    sp: existing?.sp ?? 999999,
    tags: existing?.tags || [],
    frontmatter,
    content,
    raw: rawContent,
    updatedAt: Date.now(),
  });

  await db.vaultPendingOps.add({
    kind: 'save_note',
    rel: cleanRel,
    payload: { path: cleanRel, content: rawContent },
    createdAt: Date.now(),
  });
  emitVaultOfflineChange();
}

export async function getPendingVaultOpsCount(): Promise<number> {
  return db.vaultPendingOps.count();
}

export async function flushPendingVaultOps(): Promise<{ flushed: number; remaining: number }> {
  const ops = await db.vaultPendingOps.orderBy('seq').toArray();
  if (ops.length === 0) return { flushed: 0, remaining: 0 };

  let flushed = 0;
  for (const op of ops) {
    try {
      const url = op.kind === 'rate' ? './api/vault/questions/rate' : './api/vault/note';
      const res = await fetch(url, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(op.payload),
      });
      if (!res.ok) break;
      if (op.seq !== undefined) {
        await db.vaultPendingOps.delete(op.seq);
      }
      flushed++;
    } catch {
      break;
    }
  }

  const remaining = await db.vaultPendingOps.count();
  if (flushed > 0) emitVaultOfflineChange();
  return { flushed, remaining };
}
