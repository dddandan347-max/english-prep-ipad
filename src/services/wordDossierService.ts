/**
 * 词档服务 · 单词的个人笔记 + 语境实例
 *
 * 与 aiWordCache 的分工：
 *   aiWordCache 是「AI 生成过的结果缓存」，按 lemma::sentenceHash 存，随时可丢；
 *   这里的两张表是「用户确认过的资产」，会进备份、会同步回电脑、会出现在词档页。
 *   所以这条规则要守住：AI 结果只是草稿，用户点「记入词档」才落库。
 */
import { db } from '@/db/database';
import { detectDiscourseRole } from './discourseRoles';
import { buildLemmaSummaries, type LemmaSummary } from './wordDossierAggregate';
import type { WordNote, WordOccurrence, WordPainPoint } from '@/types/vocab';

export { buildLemmaSummaries, normalizeSense } from './wordDossierAggregate';
export type { LemmaSense, LemmaSummary } from './wordDossierAggregate';

function hashSentence(text: string): string {
  let h = 5381;
  const normalized = text.trim().toLowerCase();
  for (let i = 0; i < normalized.length; i += 1) {
    h = ((h << 5) + h + normalized.charCodeAt(i)) | 0;
  }
  return (h >>> 0).toString(36);
}

export function buildOccurrenceId(
  lemma: string,
  paperId: string,
  sectionId: string,
  sentence: string
): string {
  return `${lemma.toLowerCase()}::${paperId}::${sectionId}::${hashSentence(sentence)}`;
}

export interface OccurrenceInput {
  lemma: string;
  word: string;
  paperId: string;
  sectionId: string;
  sourceLabel: string;
  sentence: string;
  sense: string;
  painPoint?: WordPainPoint;
}

/** 记一条语境实例；同一句同一个词重复点只更新释义，不重复计数 */
export async function recordOccurrence(
  input: OccurrenceInput
): Promise<{ created: boolean; record: WordOccurrence }> {
  const lemma = input.lemma.toLowerCase();
  const id = buildOccurrenceId(lemma, input.paperId, input.sectionId, input.sentence);
  const existing = await db.wordOccurrences.get(id);
  const role = detectDiscourseRole(lemma)?.role;

  const record: WordOccurrence = {
    id,
    lemma,
    word: input.word,
    paperId: input.paperId,
    sectionId: input.sectionId,
    sourceLabel: input.sourceLabel,
    sentence: input.sentence,
    sense: input.sense.trim() || existing?.sense || '',
    role: role ?? existing?.role,
    painPoint: input.painPoint ?? existing?.painPoint,
    createdAt: existing?.createdAt ?? Date.now(),
  };
  await db.wordOccurrences.put(record);
  return { created: !existing, record };
}

export async function setOccurrencePainPoint(
  id: string,
  painPoint: WordPainPoint | undefined
): Promise<void> {
  if (!painPoint) {
    await db.wordOccurrences.update(id, { painPoint: undefined });
    return;
  }
  await db.wordOccurrences.update(id, { painPoint });
}

export async function updateOccurrenceSense(id: string, sense: string): Promise<void> {
  await db.wordOccurrences.update(id, { sense: sense.trim() });
}

export async function removeOccurrence(id: string): Promise<void> {
  await db.wordOccurrences.delete(id);
}

export async function listOccurrences(lemma: string): Promise<WordOccurrence[]> {
  const list = await db.wordOccurrences.where('lemma').equals(lemma.toLowerCase()).toArray();
  return list.sort((a, b) => b.createdAt - a.createdAt);
}

export async function getWordNote(lemma: string): Promise<WordNote | undefined> {
  return db.wordNotes.get(lemma.toLowerCase());
}

/** 笔记清空且无标签时删掉记录，避免词档里堆一堆空条目 */
export async function saveWordNote(
  lemma: string,
  note: string,
  tags: string[] = []
): Promise<WordNote | null> {
  const key = lemma.toLowerCase();
  const trimmed = note.trim();
  if (!trimmed && tags.length === 0) {
    await db.wordNotes.delete(key);
    return null;
  }
  const record: WordNote = { lemma: key, note: trimmed, tags, updatedAt: Date.now() };
  await db.wordNotes.put(record);
  return record;
}

export async function listWordNotes(): Promise<WordNote[]> {
  return db.wordNotes.toArray();
}

export async function loadDossier(): Promise<LemmaSummary[]> {
  const [notes, occurrences] = await Promise.all([
    db.wordNotes.toArray(),
    db.wordOccurrences.toArray(),
  ]);
  return buildLemmaSummaries(notes, occurrences);
}
