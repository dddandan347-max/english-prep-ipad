export interface ConfusableWord {
  word: string;
  phonetic?: string;
  meaning: string;
  tip?: string;
}

export interface PolysemyAlert {
  commonMeaning: string;     // 常见熟义，如 "地址；演讲"
  examMeaning: string;       // 考研/六级高频僻义，如 "v. 处理，应对，设法解决"
  exampleEn: string;
  exampleZh: string;
}

export interface CoreVocabEntry {
  word: string;
  ukPhonetic?: string;
  usPhonetic?: string;
  tags: ('kaoyan' | 'cet6' | 'high_freq' | 'polysemy')[];
  meanings: { pos: string; def: string }[];
  collocations?: string[];
  etymology?: string;
  polysemy?: PolysemyAlert;
  confusables?: ConfusableWord[];
}

export interface ContextAiWordAnalysis {
  cacheKey: string;          // `v2::${lemma}::${sentenceHash}`
  word: string;
  lemma: string;
  sentence: string;
  schemaVersion?: number;
  phonetic?: string;
  contextMeaning: string;    // 在本句中的精准翻译
  sentenceTranslation: string;
  isPolysemy: boolean;       // 是否属于熟词僻义考点
  polysemyNote?: string;     // 熟词僻义说明
  allMeanings?: Array<{ pos: string; defs: string[]; isCurrent?: boolean }>;
  examPoints?: string[];     // 考研/六级高频考点、命题规律与同义替换提示
  grammarAndUsage: string;   // 本句搭配、词性用法拆解
  collocations?: Array<{ phrase: string; meaning: string }>;
  synonyms?: string[];       // 阅读高频同义替换词/短语
  wordFamily?: string[];     // 同根词族派生词
  confusables?: Array<{ word: string; meaning: string; diff: string }>;
  pitfalls: string;          // 易错点或形近词提示
  createdAt: number;
}

export interface SentenceXrayAnalysis {
  cacheKey: string;
  sentence: string;
  sourceLabel: string;
  mainTrunk: string;         // 主谓宾核心主干
  translation: string;       // 顺畅采分标准译文
  literalTranslation?: string;
  clauses: {
    segment: string;
    role: string;            // 如 "主干" | "定语从句" | "让步状语从句" | "非谓语伴随" | "同位语"
    color: 'blue' | 'amber' | 'emerald' | 'purple' | 'rose';
    explanation: string;
  }[];
  keyPhrases: { phrase: string; meaning: string }[];
  createdAt: number;
}

export interface SentenceClausePart {
  segment: string;
  role: string;
  color: 'blue' | 'amber' | 'emerald' | 'purple' | 'rose';
  explanation: string;
}

export interface IntensiveSentenceNote {
  sentenceKey: string;       // `${paraIndex}-${sentIndex}`
  sentence: string;
  logicRole: string;         // e.g. '段落主旨' | '转折态度' | '例证细节' | '因果结论' | '背景引入'
  mainTrunk: string;         // 主谓宾核心主干
  translation: string;       // 精准中文译文
  highlights: string;        // 本句熟词僻义 / 核心搭配 / 长难句切分点
  clauses?: SentenceClausePart[];
}

export interface PassageIntensiveCache {
  sectionId: string;
  notesBySentenceKey: Record<string, IntensiveSentenceNote>;
  updatedAt: number;
}

export interface SentenceMasteryRecord {
  id: string;                // `${sectionId}::${paraIndex}-${sentIndex}`
  sectionId: string;
  status: 'mastered' | 'vocab_hard' | 'syntax_hard' | 'note_only';
  userNote?: string;
  updatedAt: number;
}

export interface SynonymPairExtraction {
  questionId: string;
  sectionId: string;
  pairs: {
    passagePhrase: string;   // 原文定位原词/短语
    optionPhrase: string;    // 正确选项改写表达
    relationType: string;    // 如 '同义词替换' | '词性转换' | '正话反说' | '抽象概括'
    note: string;
  }[];
  distractorTrap: string;    // 干扰项设错套路总结
  createdAt: number;
}

export interface PassageLogicSkeleton {
  sectionId: string;
  mainIdea: string;          // 中心主旨
  authorAttitude: string;    // 作者核心态度
  logicArc: string;          // 脉络链条：A → B → C
  paraRoles: {
    paraIndex: number;
    functionTag: string;     // 如 '抛出现象' | '转折立论' | '例证支撑' | '反方让步' | '总结呼吁'
    summary: string;
  }[];
  createdAt: number;
}

export interface SentenceImitationResult {
  formula: string;           // 提取的高分句型框架
  imitatedSentence: string;  // 仿写出的考研高分英文句
  chineseMeaning: string;
  highlightPhrases: string[];
}

/** 词在篇章里承担的功能 —— 封闭的八类，不靠 AI 每次现生成 */
export type DiscourseRole =
  | 'contrast'
  | 'concession'
  | 'cause'
  | 'attribution'
  | 'reference'
  | 'attitude'
  | 'degree'
  | 'scope';

/** 用户自己给这个词写的一段话（不是 AI 缓存，是资产） */
export interface WordNote {
  lemma: string;   // 主键，统一小写
  note: string;
  tags: string[];
  updatedAt: number;
}

/** 卡住的原因：不认识 / 认识但读错了 / 认识但反应慢 */
export type WordPainPoint = 'unknown' | 'misread' | 'slow';

/** 语境实例：这个词在这篇文章的这句话里，是什么意思、起什么作用 */
export interface WordOccurrence {
  id: string;              // `${lemma}::${paperId}::${sectionId}::${sentenceHash}`
  lemma: string;
  word: string;            // 文中实际词形
  paperId: string;
  sectionId: string;
  sourceLabel: string;     // e.g. "2021 考研英一 · Text 2"
  sentence: string;
  sense: string;           // 本句里的意思
  role?: DiscourseRole;
  painPoint?: WordPainPoint;
  createdAt: number;
}

/** 语法攻略个人笔记（内置 14 个核心语法点 + 用户自定义语法条目） */
export interface GrammarNoteRecord {
  id: string;
  isCustom?: boolean;
  title?: string;
  shortTag?: string;
  signals?: string;
  howToSplit?: string;
  translationRule?: string;
  content: string;
  updatedAt: number;
}
