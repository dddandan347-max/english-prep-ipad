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
  cacheKey: string;          // `${lemma}::${sentenceHash}`
  word: string;
  lemma: string;
  sentence: string;
  contextMeaning: string;    // 在本句中的精准翻译
  sentenceTranslation: string;
  isPolysemy: boolean;       // 是否属于熟词僻义考点
  polysemyNote?: string;     // 熟词僻义说明
  grammarAndUsage: string;   // 本句搭配、词性用法拆解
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
