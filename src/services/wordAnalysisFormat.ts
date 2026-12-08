import type { ContextAiWordAnalysis } from '../types/vocab';

export const DEEP_WORD_ANALYSIS_VERSION = 2;

export function buildDeepWordAnalysisPrompt(word: string, lemma: string, sentence: string): string {
  return `你是顶尖的考研英语（一）与大学英语六级命题研究与词典编纂专家。请对目标词做「完整词典全义项 + 当前真题语境义 + 考研/六级实战考点」全面精析，严格返回合法 JSON 对象（不要输出 Markdown 代码围栏以外的多余解释）：
目标词形: "${word}" (原型/词目: "${lemma}")
当前真题原句: "${sentence}"

请严格按以下 JSON 结构与详实度输出（务必给全该词在考纲中的所有词性与常见义项+僻义，不要偷工减料）：
{
  "phonetic": "音标（如 US /əˈdres/）",
  "contextMeaning": "该词在本句中最精准的中文释义（含词性，如 'v. 处理，解决，应对'）",
  "sentenceTranslation": "整句真题原句的地道中文精译",
  "isPolysemy": true或false（判断本句是否考查了考研/六级高频【熟词僻义】、词类活用或非第一常见义）,
  "polysemyNote": "若isPolysemy为true，明确写出：日常熟义是什么 → 本句真题考义是什么 + 逻辑引申/记忆钩子；否则填空字符串",
  "allMeanings": [
    {
      "pos": "词性（如 n. / v. / vt. / vi. / adj. / adv. / prep.）",
      "defs": ["该词性下核心义项1", "核心义项2", "真题僻义/引申义（如有）"],
      "isCurrent": true或false（若本句恰好用到该词性则标true，否则false）
    }
  ],
  "examPoints": [
    "考点1（真题考频与常见设题角度：如完形辨析/阅读同义替换/翻译采分点/写作升级词）",
    "考点2（若有一词多义或熟词僻义切换线索，指出上下文判断信号）",
    "考点3（与真题题干或选项的同义改写规律）"
  ],
  "grammarAndUsage": "结合当前原句详析该词充当的句子成分、固定句型、及物/不及物与介词搭配规则（完整讲透，不要截断）",
  "collocations": [
    { "phrase": "核心高频固定搭配1", "meaning": "中文意思与考点提醒" },
    { "phrase": "核心高频固定搭配2", "meaning": "中文意思" },
    { "phrase": "核心高频固定搭配3", "meaning": "中文意思" }
  ],
  "synonyms": ["同义替换1 (中文)", "同义替换2 (中文)", "同义替换3 (中文)"],
  "wordFamily": ["派生词1 (词性·中文)", "派生词2 (词性·中文)", "派生词3 (词性·中文)"],
  "confusables": [
    { "word": "形近/易混词1", "meaning": "中文释义", "diff": "一句话点透区别（词根/用法差异）" }
  ],
  "pitfalls": "考生在阅读/翻译/写作中最易踩坑的误区或近义词混淆陷阱提醒"
}`;
}

function asTrimmedString(val: unknown): string {
  return typeof val === 'string' ? val.trim() : '';
}

function asStringArray(val: unknown): string[] {
  if (!Array.isArray(val)) {
    if (typeof val === 'string' && val.trim()) {
      return val
        .split(/\r?\n|[；;]+/)
        .map((x) => x.trim())
        .filter(Boolean);
    }
    return [];
  }
  return val
    .map((item) => (typeof item === 'string' ? item.trim() : ''))
    .filter(Boolean);
}

export function normalizeDeepWordAnalysis(
  rawParsed: Record<string, unknown>,
  meta: { cacheKey: string; word: string; lemma: string; sentence: string }
): ContextAiWordAnalysis {
  const rawMeanings = Array.isArray(rawParsed.allMeanings) ? rawParsed.allMeanings : [];
  const allMeanings: Array<{ pos: string; defs: string[]; isCurrent?: boolean }> = [];
  for (const item of rawMeanings) {
    if (!item || typeof item !== 'object') continue;
    const obj = item as Record<string, unknown>;
    const pos = asTrimmedString(obj.pos) || '释义';
    let defs = asStringArray(obj.defs);
    if (defs.length === 0) {
      const single = asTrimmedString(obj.def || obj.meaning);
      if (single) defs = [single];
    }
    if (defs.length > 0) {
      allMeanings.push({
        pos,
        defs,
        ...(obj.isCurrent ? { isCurrent: true } : {}),
      });
    }
  }

  const rawCollocations = Array.isArray(rawParsed.collocations) ? rawParsed.collocations : [];
  const collocations: Array<{ phrase: string; meaning: string }> = [];
  for (const item of rawCollocations) {
    if (typeof item === 'string' && item.trim()) {
      collocations.push({ phrase: item.trim(), meaning: '' });
    } else if (item && typeof item === 'object') {
      const obj = item as Record<string, unknown>;
      const phrase = asTrimmedString(obj.phrase || obj.collocation);
      const meaning = asTrimmedString(obj.meaning || obj.def);
      if (phrase) collocations.push({ phrase, meaning });
    }
  }

  const rawConfusables = Array.isArray(rawParsed.confusables) ? rawParsed.confusables : [];
  const confusables: Array<{ word: string; meaning: string; diff: string }> = [];
  for (const item of rawConfusables) {
    if (!item || typeof item !== 'object') continue;
    const obj = item as Record<string, unknown>;
    const w = asTrimmedString(obj.word);
    if (!w) continue;
    confusables.push({
      word: w,
      meaning: asTrimmedString(obj.meaning || obj.def),
      diff: asTrimmedString(obj.diff || obj.tip),
    });
  }

  return {
    cacheKey: meta.cacheKey,
    word: meta.word,
    lemma: meta.lemma,
    sentence: meta.sentence,
    schemaVersion: DEEP_WORD_ANALYSIS_VERSION,
    phonetic: asTrimmedString(rawParsed.phonetic) || undefined,
    contextMeaning: asTrimmedString(rawParsed.contextMeaning),
    sentenceTranslation: asTrimmedString(rawParsed.sentenceTranslation),
    isPolysemy: Boolean(rawParsed.isPolysemy),
    polysemyNote: asTrimmedString(rawParsed.polysemyNote),
    ...(allMeanings.length > 0 ? { allMeanings } : {}),
    ...(asStringArray(rawParsed.examPoints).length > 0
      ? { examPoints: asStringArray(rawParsed.examPoints) }
      : {}),
    grammarAndUsage: asTrimmedString(rawParsed.grammarAndUsage),
    ...(collocations.length > 0 ? { collocations } : {}),
    ...(asStringArray(rawParsed.synonyms).length > 0
      ? { synonyms: asStringArray(rawParsed.synonyms) }
      : {}),
    ...(asStringArray(rawParsed.wordFamily).length > 0
      ? { wordFamily: asStringArray(rawParsed.wordFamily) }
      : {}),
    ...(confusables.length > 0 ? { confusables } : {}),
    pitfalls: asTrimmedString(rawParsed.pitfalls),
    createdAt: Date.now(),
  };
}
