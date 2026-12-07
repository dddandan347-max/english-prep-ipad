import type { ReadingFontKey } from '@/config/readingFonts';
import type { UiThemeKey } from '@/config/uiThemes';

export type AnkiCardKind = 'vocab_context' | 'sentence_xray' | 'synonym_pair' | 'cloze_sentence';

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
  // #63 Cloze sentence card field: e.g. "Economic {{c1::disparity}} widens..."
  clozeText?: string;
  // #61 In-app SM-2 / FSRS lightweight scheduling state
  srsDueAt?: number;
  srsIntervalDays?: number;
  srsEase?: number;
  srsReps?: number;
  // Metadata
  sourceLabel: string;       // e.g. "2023 考研英语一 · Text 1"
  exportedToAnki?: boolean;
  createdAt: number;
}

export interface AppSettings {
  id: 'singleton';
  deepseekApiKey: string;
  /** 上次由内置常量写入的 Key 值，用于区分「内置给的」与「用户手填的」（见 config/builtinApiKey.ts） */
  builtinKeyApplied?: string;
  deepseekBaseUrl: string;
  fastModel: string;         // default: 'deepseek-chat' (V3)
  reasoningModel: string;    // default: 'deepseek-reasoner' (R1)
  paperTheme: UiThemeKey;
  fontSizeScale: number;     // 0.9 | 1.0 | 1.15 | 1.3
  readingFontFamily?: ReadingFontKey;   // #93 6-font reading switcher
  readingLineHeight?: number;           // #93 1.65 | 1.82 | 2.0
  targetExamDate?: string;              // #91 e.g. '2027-12-18'
  targetExamName?: string;              // #91 e.g. '考研初试'
  dailyGoalMinutes?: number;            // #91 default 45
  splitRatio: number;        // Left pane percentage e.g. 56
  showMarginNotes: boolean;
  ankiKaoyanVocabDeck: string;
  ankiKaoyanSentenceDeck: string;
  ankiCet6VocabDeck: string;
  ankiProfileName: string;   // Optional profile parameter for AnkiMobile URL Scheme
  ankiNoteType?: string;     // Note type NAME for URL Scheme: 中文 Anki 为「基础」, 英文版为 'Basic'
  ankiUrlUseDefaultDeck?: boolean; // Fallback to 'Default' for URL Scheme when custom deck isn't created yet
  ankiFldFront?: string;     // Configurable front field name (default 'Front')
  ankiFldBack?: string;      // Configurable back field name (default 'Back')
  pronunciationAccent: 'us' | 'uk';
  ttsVoice?: string;         // 'auto' or specific Edge Neural voice shortName
  inkThinning?: number;      // 0..0.85 Apple Pencil pressure thinning
  inkBaseSize?: number;      // 1.5..6.0 base pen size
  leftHandedMode?: boolean;  // Mirror margin pad & panes for left-handed writing
  autoSyncEnabled?: boolean; // iPad 联网时自动把全量快照推回电脑（默认 true）
}
