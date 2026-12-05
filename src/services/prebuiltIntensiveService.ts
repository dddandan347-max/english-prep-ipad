import type { ExamCategory } from '@/types/exam';
import type {
  IntensiveSentenceNote,
  PassageLogicSkeleton,
  SentenceXrayAnalysis,
} from '@/types/vocab';

export interface PrebuiltSectionData {
  notesBySentenceKey: Record<string, IntensiveSentenceNote>;
  skeleton?: PassageLogicSkeleton;
}

export interface PrebuiltIntensivePack {
  version: number;
  category: ExamCategory;
  generatedAt: string;
  sections: Record<string, PrebuiltSectionData>;
}

const packCache = new Map<ExamCategory, Promise<PrebuiltIntensivePack | null>>();

/**
 * 按考试分类懒加载静态预生成的离线精读包 (`./intensive/<category>.json`)。
 * 内置内存去重缓存；404 或尚未生成的分类静默返回 null。
 */
export function loadPrebuiltPack(
  category: ExamCategory
): Promise<PrebuiltIntensivePack | null> {
  const existing = packCache.get(category);
  if (existing) return existing;

  const p = (async (): Promise<PrebuiltIntensivePack | null> => {
    if (typeof fetch === 'undefined') return null;
    try {
      const res = await fetch(`./intensive/${category}.json`, { cache: 'default' });
      if (!res.ok) return null;
      const data = (await res.json()) as PrebuiltIntensivePack;
      if (!data || !data.sections) return null;
      return data;
    } catch {
      return null;
    }
  })();

  packCache.set(category, p);
  return p;
}

export async function loadPrebuiltSection(
  category: ExamCategory,
  sectionId: string
): Promise<PrebuiltSectionData | null> {
  const pack = await loadPrebuiltPack(category);
  return pack?.sections?.[sectionId] || null;
}

export async function findPrebuiltSentenceXray(
  category: ExamCategory,
  sectionId: string,
  sentence: string,
  sourceLabel: string
): Promise<SentenceXrayAnalysis | null> {
  const sec = await loadPrebuiltSection(category, sectionId);
  if (!sec?.notesBySentenceKey) return null;
  const target = sentence.trim();
  const matched = Object.values(sec.notesBySentenceKey).find(
    (n) => n.sentence.trim() === target && (Boolean(n.mainTrunk) || (n.clauses?.length || 0) > 0)
  );
  if (!matched) return null;
  return {
    cacheKey: `prebuilt::${sectionId}::${matched.sentenceKey}`,
    sentence,
    sourceLabel,
    mainTrunk: matched.mainTrunk || '',
    translation: matched.translation || '',
    literalTranslation: '',
    clauses: Array.isArray(matched.clauses) ? matched.clauses : [],
    keyPhrases: matched.highlights
      ? [{ phrase: '精读提点', meaning: matched.highlights }]
      : [],
    createdAt: Date.now(),
  };
}
