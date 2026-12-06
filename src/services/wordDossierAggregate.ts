/**
 * 词档聚合 · 纯函数，不碰数据库
 * 把「笔记 + 语境实例」合成为词档条目：几种意思、各几次、最近一次在哪。
 */
import type { WordNote, WordOccurrence } from '@/types/vocab';

export interface LemmaSense {
  sense: string;
  count: number;
  lastAt: number;
  sources: string[];
}

/**
 * 义项归一化：去掉首尾空白和句末标点，让「conj. 转折」和「conj. 转折。」
 * 归成同一个义项。面板和词档页必须共用这一个口径，否则两处会数出不同的「N 种意思」。
 */
export function normalizeSense(raw: string): string {
  return raw.trim().replace(/[。；;，,、.\s]+$/, '');
}

export interface LemmaSummary {
  lemma: string;
  note: WordNote | null;
  occurrences: WordOccurrence[];
  senses: LemmaSense[];
  total: number;
  painCount: number;
  lastAt: number;
}

export function buildLemmaSummaries(
  notes: WordNote[],
  occurrences: WordOccurrence[]
): LemmaSummary[] {
  const map = new Map<string, LemmaSummary>();

  const ensure = (lemma: string): LemmaSummary => {
    let item = map.get(lemma);
    if (!item) {
      item = {
        lemma,
        note: null,
        occurrences: [],
        senses: [],
        total: 0,
        painCount: 0,
        lastAt: 0,
      };
      map.set(lemma, item);
    }
    return item;
  };

  for (const note of notes) {
    const item = ensure(note.lemma);
    item.note = note;
    item.lastAt = Math.max(item.lastAt, note.updatedAt);
  }

  for (const occ of occurrences) {
    const item = ensure(occ.lemma);
    item.occurrences.push(occ);
    item.total += 1;
    if (occ.painPoint) item.painCount += 1;
    item.lastAt = Math.max(item.lastAt, occ.createdAt);
  }

  for (const item of map.values()) {
    item.occurrences.sort((a, b) => b.createdAt - a.createdAt);
    const senseMap = new Map<string, LemmaSense>();
    for (const occ of item.occurrences) {
      const key = normalizeSense(occ.sense);
      if (!key) continue;
      const hit = senseMap.get(key);
      if (hit) {
        hit.count += 1;
        hit.lastAt = Math.max(hit.lastAt, occ.createdAt);
        if (!hit.sources.includes(occ.sourceLabel)) hit.sources.push(occ.sourceLabel);
      } else {
        senseMap.set(key, {
          sense: key,
          count: 1,
          lastAt: occ.createdAt,
          sources: [occ.sourceLabel],
        });
      }
    }
    item.senses = [...senseMap.values()].sort(
      (a, b) => b.count - a.count || b.lastAt - a.lastAt
    );
  }

  return [...map.values()].sort((a, b) => b.lastAt - a.lastAt);
}
