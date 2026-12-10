import { patchFrontmatterFields, type FsrsRating } from './fsrsScheduler';
import {
  buildOfflineNotesTree,
  computeOfflineVaultStats,
  getOfflineNoteBacklinks,
  hasOfflineVaultMirror,
  isForceVaultOfflineMode,
  queryOfflineVaultQuestions,
  queryOfflineVaultReviewNotes,
  readOfflineVaultNote,
  recordOfflineNoteSave,
  recordOfflineQuestionRate,
  searchOfflineVault,
  upsertOfflineVaultNotePassive,
} from './vaultOfflineStore';
import {
  streamDirectNoteAiChat,
  streamDirectQuestionAiChat,
  streamDirectQuestionAiExplain,
  streamDirectQuestionAiVariants,
} from './vaultDirectAi';
import { db } from '../db/database';

let pcOfflineUntil = 0;

const TREE_MEM_TTL_MS = 5 * 60 * 1000;
const MAX_NOTE_MEM = 50;
const treeMemCache = new Map<string, { ts: number; tree: VaultTreeNode[] }>();
const noteMemCache = new Map<string, VaultNoteResponse>();
const backlinksMemCache = new Map<string, NoteBacklinksResponse>();
const notePrefetchInflight = new Set<string>();

function setLru<T>(map: Map<string, T>, key: string, value: T, max = MAX_NOTE_MEM): void {
  if (map.has(key)) map.delete(key);
  map.set(key, value);
  if (map.size > max) {
    const oldest = map.keys().next().value;
    if (oldest !== undefined) map.delete(oldest);
  }
}

export function clearVaultMemCaches(): void {
  treeMemCache.clear();
  noteMemCache.clear();
  backlinksMemCache.clear();
}

export function resetVaultPcOfflineHint(): void {
  pcOfflineUntil = 0;
}

async function fetchPcFast(
  input: string,
  init?: RequestInit,
  timeoutMs = 2400
): Promise<Response> {
  if (isForceVaultOfflineMode()) {
    throw new Error('FORCE_OFFLINE_MODE');
  }
  if (typeof navigator !== 'undefined' && navigator.onLine === false) {
    throw new Error('OFFLINE_NAVIGATOR');
  }
  if (Date.now() < pcOfflineUntil) {
    throw new Error('PC_OFFLINE_FASTPATH');
  }
  const ac = typeof AbortController !== 'undefined' ? new AbortController() : null;
  const timer = ac ? window.setTimeout(() => ac.abort(), timeoutMs) : null;
  try {
    const res = await fetch(input, ac ? { ...init, signal: ac.signal } : init);
    if (res.status === 502 || res.status === 503 || res.status === 504) {
      pcOfflineUntil = Date.now() + 12000;
      throw new Error(`HTTP_${res.status}`);
    }
    return res;
  } catch (err) {
    pcOfflineUntil = Date.now() + 12000;
    throw err;
  } finally {
    if (timer !== null) window.clearTimeout(timer);
  }
}

export type VaultSubject = 'math' | 'control' | 'english' | 'politics' | 'other';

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

export interface VaultNoteResponse {
  ok: boolean;
  rel?: string;
  title?: string;
  frontmatter?: Record<string, unknown>;
  content?: string;
  raw?: string;
  error?: string;
}

export interface VaultSearchHit {
  rel: string;
  title: string;
  subject: VaultSubject;
  snippet: string;
}

export interface VaultQuestionItem {
  rel: string;
  id: string;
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
  error?: string;
}

export interface VaultQuestionsResponse {
  ok: boolean;
  total: number;
  items: VaultQuestionItem[];
  books: string[];
  chapters: string[];
  qtypes: string[];
  counts: {
    total: number;
    started: number;
    due: number;
    wrong: number;
    mastered: number;
    ai: number;
  };
  error?: string;
}

export function vaultAssetUrl(nameOrRel: string): string {
  return `./api/vault/asset?name=${encodeURIComponent(nameOrRel.split('|')[0].trim())}`;
}

export async function fetchVaultTree(
  subject: VaultSubject | 'all',
  pathPrefix?: string,
  opts?: { forceRefresh?: boolean }
): Promise<VaultTreeNode[]> {
  const qs = new URLSearchParams({ subject });
  if (pathPrefix && pathPrefix.trim()) qs.set('pathPrefix', pathPrefix.trim());
  const cacheKey = qs.toString();
  const cached = !opts?.forceRefresh ? treeMemCache.get(cacheKey) : undefined;
  if (cached && Date.now() - cached.ts < TREE_MEM_TTL_MS) {
    return cached.tree;
  }
  try {
    const res = await fetchPcFast(`./api/vault/tree?${cacheKey}`);
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    const data = (await res.json()) as { ok: boolean; tree?: VaultTreeNode[]; error?: string };
    if (!data.ok) throw new Error(data.error || '目录树加载失败');
    const tree = data.tree || [];
    treeMemCache.set(cacheKey, { ts: Date.now(), tree });
    return tree;
  } catch (err) {
    if (await hasOfflineVaultMirror()) {
      const offlineTree = await buildOfflineNotesTree(subject, pathPrefix);
      treeMemCache.set(cacheKey, { ts: Date.now(), tree: offlineTree });
      return offlineTree;
    }
    throw err;
  }
}

export async function fetchVaultNote(
  params: {
    path?: string;
    link?: string;
  },
  opts?: { forceRefresh?: boolean }
): Promise<VaultNoteResponse> {
  if (!opts?.forceRefresh && params.path) {
    const hit = noteMemCache.get(params.path);
    if (hit) return hit;
  }
  const qs = new URLSearchParams();
  if (params.path) qs.set('path', params.path);
  if (params.link) qs.set('link', params.link);
  try {
    const res = await fetchPcFast(`./api/vault/note?${qs.toString()}`);
    const data = (await res.json()) as VaultNoteResponse;
    if (!res.ok || !data.ok) {
      if (res.status >= 500) throw new Error(data.error || `HTTP ${res.status}`);
      return data;
    }
    if (data.rel) setLru(noteMemCache, data.rel, data);
    void upsertOfflineVaultNotePassive(data);
    return data;
  } catch (err) {
    if (await hasOfflineVaultMirror()) {
      const offline = await readOfflineVaultNote(params);
      if (offline.ok) {
        if (offline.rel) setLru(noteMemCache, offline.rel, offline);
        return offline;
      }
    }
    throw err;
  }
}

export function prefetchVaultNote(rel: string): void {
  if (!rel || noteMemCache.has(rel) || notePrefetchInflight.has(rel)) return;
  notePrefetchInflight.add(rel);
  void fetchVaultNote({ path: rel })
    .catch(() => {})
    .finally(() => {
      notePrefetchInflight.delete(rel);
    });
}

export async function saveVaultNote(notePath: string, rawContent: string): Promise<void> {
  noteMemCache.delete(notePath);
  backlinksMemCache.delete(notePath);
  try {
    const res = await fetchPcFast('./api/vault/note', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ path: notePath, content: rawContent }),
    });
    const data = (await res.json()) as { ok?: boolean; error?: string };
    if (!res.ok || !data.ok) throw new Error(data.error || '保存失败');
    clearVaultMemCaches();
  } catch {
    await recordOfflineNoteSave(notePath, rawContent);
  }
}

export async function searchVault(
  q: string,
  subject: VaultSubject | 'all' = 'all',
  limit = 40
): Promise<VaultSearchHit[]> {
  if (!q.trim()) return [];
  try {
    const res = await fetchPcFast(
      `./api/vault/search?q=${encodeURIComponent(q.trim())}&subject=${encodeURIComponent(subject)}&limit=${limit}`
    );
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    const data = (await res.json()) as { ok?: boolean; hits?: VaultSearchHit[] };
    return data.hits || [];
  } catch {
    if (await hasOfflineVaultMirror()) {
      return searchOfflineVault(q, subject, limit);
    }
    return [];
  }
}

export async function fetchVaultReviewNotes(params: {
  subject: VaultSubject | 'all';
  status?: VaultConceptReviewStatus;
  chapter?: string;
  q?: string;
  limit?: number;
  offset?: number;
}): Promise<VaultReviewNotesResponse> {
  const qs = new URLSearchParams();
  qs.set('subject', params.subject);
  if (params.status) qs.set('status', params.status);
  if (params.chapter) qs.set('chapter', params.chapter);
  if (params.q) qs.set('q', params.q);
  if (params.limit) qs.set('limit', String(params.limit));
  if (params.offset) qs.set('offset', String(params.offset));
  try {
    const res = await fetchPcFast(`./api/vault/review-notes?${qs.toString()}`);
    const data = (await res.json()) as VaultReviewNotesResponse;
    if (!res.ok || !data.ok) throw new Error(data.error || `HTTP ${res.status}`);
    return data;
  } catch (err) {
    if (await hasOfflineVaultMirror()) {
      return queryOfflineVaultReviewNotes(params);
    }
    throw err;
  }
}

export async function fetchVaultQuestions(params: {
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
  const qs = new URLSearchParams();
  qs.set('subject', params.subject);
  if (params.book) qs.set('book', params.book);
  if (params.chapter) qs.set('chapter', params.chapter);
  if (params.qtype) qs.set('qtype', params.qtype);
  if (params.status) qs.set('status', params.status);
  if (params.mode) qs.set('mode', params.mode);
  if (params.q) qs.set('q', params.q);
  if (params.concept) qs.set('concept', params.concept);
  if (params.excludeRel) qs.set('excludeRel', params.excludeRel);
  if (params.limit) qs.set('limit', String(params.limit));
  if (params.offset) qs.set('offset', String(params.offset));
  try {
    const res = await fetchPcFast(`./api/vault/questions?${qs.toString()}`);
    const data = (await res.json()) as VaultQuestionsResponse;
    if (!res.ok || !data.ok) throw new Error(data.error || `HTTP ${res.status}`);
    return data;
  } catch (err) {
    if (await hasOfflineVaultMirror()) {
      return queryOfflineVaultQuestions(params);
    }
    throw err;
  }
}

export async function rateVaultQuestion(
  rel: string,
  rating: FsrsRating,
  errorTags?: string[]
): Promise<{ ok: boolean; offlineQueued?: boolean; updatedFields?: Record<string, string | number> }> {
  try {
    const res = await fetchPcFast('./api/vault/questions/rate', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ rel, rating, errorTags }),
    });
    const data = (await res.json()) as {
      ok?: boolean;
      updatedFields?: Record<string, string | number>;
      error?: string;
    };
    if (!res.ok || !data.ok) throw new Error(data.error || '评分写入失败');
    if (data.updatedFields) {
      clearVaultMemCaches();
      const existing = await db.vaultQuestions.get(rel).catch(() => undefined);
      if (existing) {
        const upd = data.updatedFields;
        await db.vaultQuestions
          .put({
            ...existing,
            lastRating: String(upd['上次评分'] || rating),
            lastReview: String(upd['上次复习'] || existing.lastReview),
            nextReview: String(upd['下次复习'] ?? ''),
            intervalDays: Number(upd['间隔天'] ?? existing.intervalDays),
            proficiency: Number(upd['熟练度'] ?? existing.proficiency),
            reps: Number(upd['复习次数'] ?? existing.reps + 1),
            errors: Number(upd['错误次数'] ?? existing.errors),
            ease: Number(upd['ease'] ?? existing.ease),
            errorTags: Array.isArray(errorTags) ? errorTags : existing.errorTags,
          })
          .catch(() => {});
      }
      const existingNote = await db.vaultNotes.get(rel).catch(() => undefined);
      if (existingNote) {
        const nextFm: Record<string, unknown> = { ...existingNote.frontmatter, ...data.updatedFields };
        if (Array.isArray(errorTags)) {
          nextFm['错因标签'] = errorTags.map((t) => String(t).trim()).filter(Boolean);
        }
        await db.vaultNotes
          .put({
            ...existingNote,
            frontmatter: nextFm,
            raw: patchFrontmatterFields(existingNote.raw, data.updatedFields),
            updatedAt: Date.now(),
          })
          .catch(() => {});
      }
    }
    return { ok: true, updatedFields: data.updatedFields };
  } catch {
    const offline = await recordOfflineQuestionRate(rel, rating, errorTags);
    clearVaultMemCaches();
    return { ok: true, offlineQueued: true, updatedFields: offline.updatedFields };
  }
}

export async function rescanVaultIndex(): Promise<{
  notes: number;
  mathQuestions: number;
  controlQuestions: number;
}> {
  const res = await fetch('./api/vault/rescan', { method: 'POST' });
  const data = (await res.json()) as {
    ok?: boolean;
    notes?: number;
    mathQuestions?: number;
    controlQuestions?: number;
    error?: string;
  };
  if (!res.ok || !data.ok) throw new Error(data.error || '刷新索引失败');
  clearVaultMemCaches();
  return {
    notes: data.notes || 0,
    mathQuestions: data.mathQuestions || 0,
    controlQuestions: data.controlQuestions || 0,
  };
}

async function consumeSsePost(
  url: string,
  payload: Record<string, unknown>,
  onDelta: (accumulated: string) => void,
  signal?: AbortSignal
): Promise<string> {
  const res = await fetch(url, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(payload),
    signal,
  });
  if (!res.ok) {
    throw new Error(`HTTP ${res.status}`);
  }
  if (!res.body) {
    throw new Error('流式响应体为空');
  }
  const reader = res.body.getReader();
  const decoder = new TextDecoder('utf-8');
  let buffer = '';
  let accumulated = '';

  while (true) {
    const { done, value } = await reader.read();
    if (done) break;
    buffer += decoder.decode(value, { stream: true });
    const lines = buffer.split(/\r?\n/);
    buffer = lines.pop() || '';
    for (const rawLine of lines) {
      const line = rawLine.trim();
      if (!line || !line.startsWith('data:')) continue;
      const jsonStr = line.slice(5).trim();
      if (!jsonStr || jsonStr === '[DONE]') continue;
      const evt = JSON.parse(jsonStr) as { delta?: string; done?: boolean; markdown?: string; error?: string };
      if (evt.error) throw new Error(evt.error);
      if (evt.delta) {
        accumulated += evt.delta;
        onDelta(accumulated);
      }
      if (evt.done && evt.markdown) {
        accumulated = evt.markdown;
        onDelta(accumulated);
      }
    }
  }
  return accumulated;
}

export async function streamQuestionAiExplain(
  rel: string,
  userStuck: string,
  onDelta: (text: string) => void,
  signal?: AbortSignal
): Promise<string> {
  if (isForceVaultOfflineMode()) {
    return streamDirectQuestionAiExplain(rel, userStuck, onDelta, signal);
  }
  try {
    return await consumeSsePost('./api/vault/questions/ai-explain', { rel, userStuck }, onDelta, signal);
  } catch (err) {
    if (signal?.aborted || (err as { name?: string })?.name === 'AbortError') throw err;
    return streamDirectQuestionAiExplain(rel, userStuck, onDelta, signal);
  }
}

export async function streamQuestionAiVariants(
  rel: string,
  onDelta: (text: string) => void,
  signal?: AbortSignal
): Promise<string> {
  if (isForceVaultOfflineMode()) {
    return streamDirectQuestionAiVariants(rel, onDelta, signal);
  }
  try {
    return await consumeSsePost('./api/vault/questions/ai-variants', { rel }, onDelta, signal);
  } catch (err) {
    if (signal?.aborted || (err as { name?: string })?.name === 'AbortError') throw err;
    return streamDirectQuestionAiVariants(rel, onDelta, signal);
  }
}

export async function saveQuestionAiVariants(rel: string, markdown: string): Promise<void> {
  try {
    const res = await fetchPcFast('./api/vault/questions/ai-save-variants', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ rel, markdown }),
    });
    const data = (await res.json()) as { ok?: boolean; error?: string };
    if (!res.ok || !data.ok) throw new Error(data.error || '存入题卡失败');
  } catch (err) {
    const existing = await db.vaultQuestions.get(rel).catch(() => undefined);
    if (existing) {
      await db.vaultQuestions.put({ ...existing, aiVariants: markdown });
      return;
    }
    throw err;
  }
}

export async function streamQuestionAiChat(
  rel: string,
  question: string,
  history: Array<{ role: 'user' | 'assistant'; content: string }>,
  onDelta: (text: string) => void,
  signal?: AbortSignal
): Promise<string> {
  if (isForceVaultOfflineMode()) {
    return streamDirectQuestionAiChat(rel, question, history, onDelta, signal);
  }
  try {
    return await consumeSsePost(
      './api/vault/questions/ai-chat',
      { rel, question, history },
      onDelta,
      signal
    );
  } catch (err) {
    if (signal?.aborted || (err as { name?: string })?.name === 'AbortError') throw err;
    return streamDirectQuestionAiChat(rel, question, history, onDelta, signal);
  }
}

export async function streamNoteAiChat(
  notePath: string,
  opts: {
    action?: 'summary' | 'explain' | 'quiz' | 'chat';
    question?: string;
    history?: Array<{ role: 'user' | 'assistant'; content: string }>;
  },
  onDelta: (text: string) => void,
  signal?: AbortSignal
): Promise<string> {
  if (isForceVaultOfflineMode()) {
    return streamDirectNoteAiChat(notePath, opts, onDelta, signal);
  }
  try {
    return await consumeSsePost(
      './api/vault/note/ai-chat',
      { path: notePath, ...opts },
      onDelta,
      signal
    );
  } catch (err) {
    if (signal?.aborted || (err as { name?: string })?.name === 'AbortError') throw err;
    return streamDirectNoteAiChat(notePath, opts, onDelta, signal);
  }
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
    politics?: number;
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
  errorTagCounts?: Array<{ tag: string; count: number }>;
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
    politics?: {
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
  error?: string;
}

export async function fetchVaultStats(
  subject: 'math' | 'control' | 'all',
  opts?: { skipOfflineCompute?: boolean }
): Promise<VaultSubjectStatsResponse> {
  try {
    const res = await fetchPcFast(`./api/vault/stats?subject=${encodeURIComponent(subject)}`);
    const data = (await res.json()) as VaultSubjectStatsResponse;
    if (!res.ok || !data.ok) throw new Error(data.error || `HTTP ${res.status}`);
    return data;
  } catch (err) {
    if (!opts?.skipOfflineCompute && (await hasOfflineVaultMirror())) {
      return computeOfflineVaultStats(subject);
    }
    throw err;
  }
}

export interface NoteBacklinksResponse {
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
}

export async function fetchNoteBacklinks(notePath: string): Promise<NoteBacklinksResponse> {
  const hit = backlinksMemCache.get(notePath);
  if (hit) return hit;
  try {
    const res = await fetchPcFast(`./api/vault/backlinks?path=${encodeURIComponent(notePath)}`);
    const data = (await res.json()) as NoteBacklinksResponse;
    if (!res.ok || !data.ok) throw new Error('反向链接加载失败');
    setLru(backlinksMemCache, notePath, data);
    return data;
  } catch (err) {
    if (await hasOfflineVaultMirror()) {
      const offline = await getOfflineNoteBacklinks(notePath);
      setLru(backlinksMemCache, notePath, offline);
      return offline;
    }
    throw err;
  }
}

export function streamQuestionAiDiagnose(
  rel: string,
  scratchpadDataUrl: string,
  userNote: string,
  onDelta: (text: string) => void,
  signal?: AbortSignal
): Promise<string> {
  return consumeSsePost(
    './api/vault/questions/ai-diagnose',
    { rel, scratchpadDataUrl, userNote },
    onDelta,
    signal
  );
}

export async function createVaultNoteApi(params: {
  subject: VaultSubject | 'all';
  folder?: string;
  title: string;
  content: string;
}): Promise<{ ok: boolean; rel: string; title: string }> {
  const res = await fetch('./api/vault/note/create', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(params),
  });
  const data = (await res.json()) as { ok?: boolean; rel?: string; title?: string; error?: string };
  if (!res.ok || !data.ok || !data.rel) throw new Error(data.error || '新建笔记失败');
  clearVaultMemCaches();
  return { ok: true, rel: data.rel, title: data.title || params.title };
}

export async function ocrQuestionPhotoApi(params: {
  subject: 'math' | 'control';
  imageDataUrl: string;
}): Promise<{
  ok: boolean;
  stemText: string;
  answerText: string;
  chapter: string;
  qtype: string;
  linkedConcept: string;
}> {
  const res = await fetch('./api/vault/ocr-question', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(params),
  });
  const data = (await res.json()) as {
    ok?: boolean;
    stemText?: string;
    answerText?: string;
    chapter?: string;
    qtype?: string;
    linkedConcept?: string;
    error?: string;
  };
  if (!res.ok || !data.ok) throw new Error(data.error || '识别失败');
  return {
    ok: true,
    stemText: data.stemText || '',
    answerText: data.answerText || '',
    chapter: data.chapter || '01-综合',
    qtype: data.qtype || '解答题',
    linkedConcept: data.linkedConcept || '',
  };
}

export async function createVaultQuestionCardApi(params: {
  subject: 'math' | 'control';
  book?: string;
  chapter?: string;
  qtype?: string;
  stemText?: string;
  answerText?: string;
  linkedConcept?: string;
  imageDataUrl?: string;
}): Promise<{ ok: boolean; rel: string; id: string }> {
  const res = await fetch('./api/vault/questions/create', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(params),
  });
  const data = (await res.json()) as { ok?: boolean; rel?: string; id?: string; error?: string };
  if (!res.ok || !data.ok || !data.rel) throw new Error(data.error || '创建题卡失败');
  clearVaultMemCaches();
  return { ok: true, rel: data.rel, id: data.id || '' };
}
