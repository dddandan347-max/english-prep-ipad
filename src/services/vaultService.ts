import type { FsrsRating } from './fsrsScheduler';

export type VaultSubject = 'math' | 'control' | 'english' | 'other';

export interface VaultTreeNode {
  name: string;
  rel: string;
  kind: 'dir' | 'file';
  subject?: VaultSubject;
  sp?: number;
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
  aiExplain: string;
  aiVariants: string;
  userStuck: string;
  hasAiExplain: boolean;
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

export async function fetchVaultTree(subject: VaultSubject | 'all'): Promise<VaultTreeNode[]> {
  const res = await fetch(`./api/vault/tree?subject=${encodeURIComponent(subject)}`);
  if (!res.ok) throw new Error(`HTTP ${res.status}`);
  const data = (await res.json()) as { ok: boolean; tree?: VaultTreeNode[]; error?: string };
  if (!data.ok) throw new Error(data.error || '目录树加载失败');
  return data.tree || [];
}

export async function fetchVaultNote(params: {
  path?: string;
  link?: string;
}): Promise<VaultNoteResponse> {
  const qs = new URLSearchParams();
  if (params.path) qs.set('path', params.path);
  if (params.link) qs.set('link', params.link);
  const res = await fetch(`./api/vault/note?${qs.toString()}`);
  const data = (await res.json()) as VaultNoteResponse;
  if (!res.ok || !data.ok) {
    throw new Error(data.error || `HTTP ${res.status}`);
  }
  return data;
}

export async function saveVaultNote(notePath: string, rawContent: string): Promise<void> {
  const res = await fetch('./api/vault/note', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ path: notePath, content: rawContent }),
  });
  const data = (await res.json()) as { ok?: boolean; error?: string };
  if (!res.ok || !data.ok) throw new Error(data.error || '保存失败');
}

export async function searchVault(
  q: string,
  subject: VaultSubject | 'all' = 'all',
  limit = 40
): Promise<VaultSearchHit[]> {
  if (!q.trim()) return [];
  const res = await fetch(
    `./api/vault/search?q=${encodeURIComponent(q.trim())}&subject=${encodeURIComponent(subject)}&limit=${limit}`
  );
  if (!res.ok) return [];
  const data = (await res.json()) as { ok?: boolean; hits?: VaultSearchHit[] };
  return data.hits || [];
}

export async function fetchVaultQuestions(params: {
  subject: 'math' | 'control' | 'all';
  book?: string;
  chapter?: string;
  qtype?: string;
  status?: 'all' | 'todo' | 'done' | 'due' | 'wrong' | 'ai';
  mode?: 'practice' | 'review';
  q?: string;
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
  if (params.limit) qs.set('limit', String(params.limit));
  if (params.offset) qs.set('offset', String(params.offset));
  const res = await fetch(`./api/vault/questions?${qs.toString()}`);
  const data = (await res.json()) as VaultQuestionsResponse;
  if (!res.ok || !data.ok) throw new Error(data.error || `HTTP ${res.status}`);
  return data;
}

export async function rateVaultQuestion(
  rel: string,
  rating: FsrsRating
): Promise<{ ok: boolean; updatedFields?: Record<string, string | number> }> {
  const res = await fetch('./api/vault/questions/rate', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ rel, rating }),
  });
  const data = (await res.json()) as {
    ok?: boolean;
    updatedFields?: Record<string, string | number>;
    error?: string;
  };
  if (!res.ok || !data.ok) throw new Error(data.error || '评分写入失败');
  return { ok: true, updatedFields: data.updatedFields };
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

export function streamQuestionAiExplain(
  rel: string,
  userStuck: string,
  onDelta: (text: string) => void,
  signal?: AbortSignal
): Promise<string> {
  return consumeSsePost('./api/vault/questions/ai-explain', { rel, userStuck }, onDelta, signal);
}

export function streamQuestionAiVariants(
  rel: string,
  onDelta: (text: string) => void,
  signal?: AbortSignal
): Promise<string> {
  return consumeSsePost('./api/vault/questions/ai-variants', { rel }, onDelta, signal);
}

export async function saveQuestionAiVariants(rel: string, markdown: string): Promise<void> {
  const res = await fetch('./api/vault/questions/ai-save-variants', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ rel, markdown }),
  });
  const data = (await res.json()) as { ok?: boolean; error?: string };
  if (!res.ok || !data.ok) throw new Error(data.error || '存入题卡失败');
}

export function streamQuestionAiChat(
  rel: string,
  question: string,
  history: Array<{ role: 'user' | 'assistant'; content: string }>,
  onDelta: (text: string) => void,
  signal?: AbortSignal
): Promise<string> {
  return consumeSsePost(
    './api/vault/questions/ai-chat',
    { rel, question, history },
    onDelta,
    signal
  );
}

export function streamNoteAiChat(
  notePath: string,
  opts: {
    action?: 'summary' | 'explain' | 'quiz' | 'chat';
    question?: string;
    history?: Array<{ role: 'user' | 'assistant'; content: string }>;
  },
  onDelta: (text: string) => void,
  signal?: AbortSignal
): Promise<string> {
  return consumeSsePost(
    './api/vault/note/ai-chat',
    { path: notePath, ...opts },
    onDelta,
    signal
  );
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
    };
    english: { notes: number };
    other: { notes: number };
  };
  error?: string;
}

export async function fetchVaultStats(
  subject: 'math' | 'control' | 'all'
): Promise<VaultSubjectStatsResponse> {
  const res = await fetch(`./api/vault/stats?subject=${encodeURIComponent(subject)}`);
  const data = (await res.json()) as VaultSubjectStatsResponse;
  if (!res.ok || !data.ok) throw new Error(data.error || `HTTP ${res.status}`);
  return data;
}
