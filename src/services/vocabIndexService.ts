import { CORE_VOCAB_LIST } from '@/data/vocab/coreVocab';
import { loadBuiltinPapersByCategory } from '@/data';
import { cleanWordToken, lemmatizeWord, splitParagraphIntoSentences } from './lemmatizer';
import type { CoreVocabEntry } from '@/types/vocab';
import type { ExamCategory, ExamPaper } from '@/types/exam';

export interface PastExamOccurrence {
  paperId: string;
  category: ExamCategory;
  sourceLabel: string; // e.g. "2021 考研英一 · Text 2"
  sentence: string;
  matchedForm: string;
}

let vocabMap: Map<string, CoreVocabEntry> | null = null;
let knownWordSet: Set<string> | null = null;
let examSentenceIndex: Map<string, PastExamOccurrence[]> | null = null;
let preloadPromise: Promise<void> | null = null;
let loadedBuiltinPapers: ExamPaper[] = [];

function ensureVocabMap(): {
  map: Map<string, CoreVocabEntry>;
  set: Set<string>;
} {
  if (!vocabMap || !knownWordSet) {
    vocabMap = new Map();
    knownWordSet = new Set();
    for (const entry of CORE_VOCAB_LIST) {
      const k = entry.word.toLowerCase().trim();
      vocabMap.set(k, entry);
      knownWordSet.add(k);
    }
  }
  return { map: vocabMap, set: knownWordSet };
}

export function lookupLocalVocab(rawWord: string): {
  cleaned: string;
  lemma: string;
  entry?: CoreVocabEntry;
} {
  const { map, set } = ensureVocabMap();
  const cleaned = cleanWordToken(rawWord);
  const lemma = lemmatizeWord(cleaned, set);
  const entry = map.get(lemma) || map.get(cleaned);
  return { cleaned, lemma: entry ? entry.word.toLowerCase() : lemma, entry };
}

export async function preloadExamSentenceIndex(): Promise<void> {
  if (examSentenceIndex) return;
  if (!preloadPromise) {
    preloadPromise = Promise.all([
      loadBuiltinPapersByCategory('kaoyan1'),
      loadBuiltinPapersByCategory('kaoyan2'),
      loadBuiltinPapersByCategory('cet6'),
    ])
      .then(([k1, k2, c6]) => {
        loadedBuiltinPapers = [...k1, ...k2, ...c6];
        ensureExamSentenceIndex();
      })
      .catch(() => {
        /* ignore offline chunk load failure */
      });
  }
  await preloadPromise;
}

function ensureExamSentenceIndex(extraPapers: ExamPaper[] = []): Map<string, PastExamOccurrence[]> {
  if (examSentenceIndex && extraPapers.length === 0) {
    return examSentenceIndex;
  }

  const { set } = ensureVocabMap();
  const index = new Map<string, PastExamOccurrence[]>();
  const allPapers = [...loadedBuiltinPapers, ...extraPapers];

  for (const paper of allPapers) {
    const shortPaper =
      paper.category === 'kaoyan1'
        ? `${paper.year} 考研英一`
        : `${paper.year}${paper.month ? `.${paper.month}` : ''} 六级${paper.setIndex ? `(套${paper.setIndex})` : ''}`;

    for (const sec of paper.sections) {
      const sourceLabel = `${shortPaper} · ${sec.title}`;
      for (const para of sec.paragraphs) {
        // Skip pure Chinese paragraphs
        if (!/[a-zA-Z]{3,}/.test(para)) continue;
        const sentences = splitParagraphIntoSentences(para);
        for (const sent of sentences) {
          const seenInSent = new Set<string>();
          const tokens = sent.match(/[A-Za-z][A-Za-z'-]{2,}/g) || [];
          for (const tok of tokens) {
            const lemma = lemmatizeWord(tok, set);
            if (lemma.length < 3 || seenInSent.has(lemma)) continue;
            seenInSent.add(lemma);
            let list = index.get(lemma);
            if (!list) {
              list = [];
              index.set(lemma, list);
            }
            if (list.length < 24) {
              list.push({
                paperId: paper.id,
                category: paper.category,
                sourceLabel,
                sentence: sent,
                matchedForm: tok,
              });
            }
          }
        }
      }
    }
  }

  if (extraPapers.length === 0 && loadedBuiltinPapers.length > 0) {
    examSentenceIndex = index;
  }
  return index;
}

export function searchPastExamOccurrences(
  lemma: string,
  excludeSentence?: string
): {
  kaoyanCount: number;
  cet6Count: number;
  examples: PastExamOccurrence[];
} {
  if (!examSentenceIndex) {
    void preloadExamSentenceIndex();
  }
  const index = ensureExamSentenceIndex();
  const all = index.get(lemma.toLowerCase()) || [];
  let kaoyanCount = 0;
  let cet6Count = 0;
  for (const item of all) {
    if (item.category === 'kaoyan1') kaoyanCount++;
    else cet6Count++;
  }
  const filtered = excludeSentence
    ? all.filter((x) => x.sentence.trim() !== excludeSentence.trim())
    : all;

  return {
    kaoyanCount,
    cet6Count,
    examples: filtered.slice(0, 6),
  };
}
