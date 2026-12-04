export type AnkiCardKind = 'vocab_context' | 'sentence_xray' | 'synonym_pair';

export interface AnkiQueueItem {
  id: string;
  kind: AnkiCardKind;
  deckName: string;          // e.g. "考研英语一::阅读词汇" or "考研英语一::长难句与翻译"
  tags: string[];            // e.g. ["2023英一_Text1", "熟词僻义", "高频词"]
  // Fields for 'vocab_context'
  word?: string;
  lemma?: string;
  phonetic?: string;
  contextSentence?: string;
  contextMeaning?: string;
  sentenceTranslation?: string;
  isPolysemy?: boolean;
  polysemyNote?: string;
  dictMeanings?: string;
  confusablesHtml?: string;
  pastExamExamplesHtml?: string;
  // Fields for 'sentence_xray'
  sentence?: string;
  mainTrunk?: string;
  clausesHtml?: string;
  translation?: string;
  keyPhrasesHtml?: string;
  // Fields for 'synonym_pair'
  questionStem?: string;
  synonymPairsHtml?: string;
  distractorTrap?: string;
  // Metadata
  sourceLabel: string;       // e.g. "2023 考研英语一 · Text 1"
  exportedToAnki?: boolean;
  createdAt: number;
}

export interface AppSettings {
  id: 'singleton';
  deepseekApiKey: string;
  deepseekBaseUrl: string;
  fastModel: string;         // default: 'deepseek-chat' (V3)
  reasoningModel: string;    // default: 'deepseek-reasoner' (R1)
  paperTheme: 'warm' | 'pure' | 'dark';
  fontSizeScale: number;     // 0.9 | 1.0 | 1.15 | 1.3
  splitRatio: number;        // Left pane percentage e.g. 56
  showMarginNotes: boolean;
  ankiKaoyanVocabDeck: string;
  ankiKaoyanSentenceDeck: string;
  ankiCet6VocabDeck: string;
  ankiProfileName: string;   // Optional profile parameter for AnkiMobile URL Scheme
  ankiNoteType?: string;     // Note type for URL Scheme ('Basic' or '问答题')
  ankiUrlUseDefaultDeck?: boolean; // Fallback to 'Default' for URL Scheme when custom deck isn't created yet
  pronunciationAccent: 'us' | 'uk';
  ttsVoice?: string;         // 'auto' or specific Edge Neural voice shortName
}
