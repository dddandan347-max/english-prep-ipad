/**
 * 题型服务 · 自动判定缓存 + 用户纠正落库
 *
 * 分两层是刻意的：
 *   自动判定是**函数**（无状态、可单测、随便重算）；
 *   用户纠正是**数据**（要备份、要同步、跨设备一致）。
 *   界面上永远只读「最终类型」= 有纠正用纠正，没有才用自动值。
 */
import { db } from '@/db/database';
import { detectQuestionType, type DetectedType, type QuestionTypeId } from './questionTypes';

/** 题干 → 自动类型。题干不变就命中缓存，2000+ 题也只算一次。 */
const detectCache = new Map<string, { stem: string; result: DetectedType }>();

export function autoDetectType(
  questionId: string,
  stem: string,
  sectionType: Parameters<typeof detectQuestionType>[1]
): DetectedType {
  const hit = detectCache.get(questionId);
  if (hit && hit.stem === stem) return hit.result;
  const result = detectQuestionType(stem, sectionType);
  detectCache.set(questionId, { stem, result });
  return result;
}

export type OverrideMap = Record<string, QuestionTypeId>;

export async function loadTypeOverrides(): Promise<OverrideMap> {
  const rows = await db.questionTypeOverrides.toArray();
  const map: OverrideMap = {};
  for (const r of rows) map[r.questionId] = r.type;
  return map;
}

/**
 * 手动指定题型。传 null 表示「恢复自动判定」，此时删掉这条纠正。
 * 故意不保留「和自动值相同」的纠正，否则改动规则后旧题永远不跟着更新。
 */
export async function setTypeOverride(
  questionId: string,
  type: QuestionTypeId | null
): Promise<void> {
  if (!type) {
    await db.questionTypeOverrides.delete(questionId);
    return;
  }
  await db.questionTypeOverrides.put({ questionId, type, updatedAt: Date.now() });
}

export async function clearAllTypeOverrides(): Promise<void> {
  await db.questionTypeOverrides.clear();
}

export interface ResolvedType {
  type: QuestionTypeId;
  /** true = 这条是用户改过的 */
  overridden: boolean;
  /** 自动判定的原始结果，用来在界面上显示「自动判的是 X」 */
  auto: QuestionTypeId;
}

export function resolveQuestionType(
  questionId: string,
  stem: string,
  sectionType: Parameters<typeof detectQuestionType>[1],
  overrides: OverrideMap
): ResolvedType {
  const auto = autoDetectType(questionId, stem, sectionType).type;
  const manual = overrides[questionId];
  return manual
    ? { type: manual, overridden: true, auto }
    : { type: auto, overridden: false, auto };
}
