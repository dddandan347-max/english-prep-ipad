import type { QuestionTypeId } from '@/services/questionTypes';

export type ExamCategory = 'kaoyan1' | 'kaoyan2' | 'cet6' | 'ielts';

export type SectionType =
  | 'cloze'                 // 考研完形填空 (20题四选一)
  | 'banked_cloze'          // 六级选词填空 (15选10)
  | 'reading_mcq'           // 传统仔细阅读 (四选一，Text 1-4 / Passage 1-2)
  | 'reading_match'         // 考研新题型(七选五/排序/小标题) & 六级长篇段落匹配(10题配A-O)
  | 'listening'             // 六级听力理解 (带按需缓存MP3音频与分句字幕)
  | 'translation_sentences' // 考研英一划线5句长难句英译汉
  | 'translation_passage'   // 六级整段汉译英
  | 'writing';              // 考研大小作文 / 六级作文

export type ErrorReasonTag =
  | '熟词僻义'
  | '长难句误读'
  | '定位偏差'
  | '过度推理'
  | '选项词汇不识'
  | '张冠李戴'
  | '正反混淆';

export interface OptionItem {
  key: string;   // 'A' | 'B' | 'C' | 'D' ... up to 'O'
  text: string;
}

export interface ListeningSegment {
  id: string;
  startSec: number;
  endSec: number;
  en: string;
  zh?: string;
  episode?: string;
  matchedQNumbers?: number[];
}

export interface QuestionItem {
  id: string;
  number: number;           // e.g. 21, 22 ... or 46
  stem: string;             // Question prompt or underlined target sentence
  options?: OptionItem[];   // Present for MCQ / Cloze / Match
  answer: string;           // Correct option key ('A') or reference translation / essay
  analysis: string;         // Detailed Chinese explanation & scoring points
  evidenceParaIndex?: number; // 0-based paragraph index in the section passage for jump-highlight
  keyPoints?: string[];     // Scoring rubric items for subjective translation/writing (0.5pt items)
  score: number;            // e.g. 2 for Kaoyan reading, 0.5 for Cloze, 10/20 for Writing
}

export interface ExamSection {
  id: string;
  type: SectionType;
  title: string;            // e.g. "Part A · Text 1" or "Section C · Passage 1"
  subtitle?: string;        // Topic tag e.g. "科技与就业 / AI冲击"
  suggestedMinutes: number; // e.g. 18 for a single reading text, 15 for cloze
  directions?: string;
  paragraphs: string[];     // Clean English/Chinese source paragraphs (use [1]..[20] or (46)..(50) markers)
  wordBank?: OptionItem[];  // Shared options for banked_cloze (A-O) or 7-choose-5 (A-G)
  audioUrl?: string;        // Remote MP3 URL for CET-6 listening (downloaded on-demand)
  hqAudioUrl?: string;      // Optional 192kbps original exam recording URL (e.g. 0609x/CET46-Resources)
  transcriptSegments?: ListeningSegment[];
  imageDesc?: string;       // Cartoon/picture description for Kaoyan Writing Part B
  imageUrl?: string;        // Real scanned picture/chart asset path under ./writing-images/
  imageSvg?: string;        // Optional inline illustrative SVG for charts/diagrams
  questions: QuestionItem[];
}

export interface ExamPaper {
  id: string;               // e.g. 'kaoyan1-2024', 'cet6-2024-12-1'
  category: ExamCategory;
  year: number;
  month?: number;
  setIndex?: number;        // 1, 2, 3 for CET-6
  title: string;            // e.g. "2024年全国硕士研究生招生考试英语（一）"
  totalScore: number;       // 100 for Kaoyan, 710 (or 100 raw) for CET-6
  durationMinutes: number;  // 180 for Kaoyan, 130 for CET-6
  isBuiltIn?: boolean;
  sections: ExamSection[];
}

export interface SubjectiveFeedback {
  questionId: string;
  scoreAwarded: number;
  maxScore: number;
  summary: string;
  rubricHits: { point: string; hit: boolean; comment: string }[];
  corrections: { original: string; improved: string; reason: string }[];
  modelAnswer: string;
  gradedAt: number;
}

export interface ExamAttempt {
  id: string;
  paperId: string;
  sectionId?: string;       // Set if practicing a single section ("单篇即刷"), undefined if full paper
  round: number;            // 1 = 一刷, 2 = 二刷, 3 = 三刷...
  mode: 'strict' | 'practice';
  status: 'in_progress' | 'submitted';
  startedAt: number;
  submittedAt?: number;
  elapsedSeconds: number;
  userAnswers: Record<string, string>;
  excludedOptions: Record<string, string[]>; // Long-press crossed-out options per questionId
  errorTags: Record<string, ErrorReasonTag[]>;
  blindMarkedWords: BlindWordMark[];
  aiFeedbacks: Record<string, SubjectiveFeedback>;
  marginNotes: Record<string, string>;       // Optional typed margin notes keyed by paraId
  questionNotes?: Record<string, string>;    // Reflection notes keyed by questionId
  tutorHistory?: Record<
    string,
    Array<{
      role: 'user' | 'assistant';
      content: string;
      reasoning?: string;
      createdAt: number;
    }>
  >;
}

export interface BlindWordMark {
  word: string;
  lemma: string;
  sentence: string;
  sectionId: string;
  sectionTitle: string;
  paperTitle: string;
  paraIndex: number;
  createdAt: number;
}

/**
 * 用户手动改过的题型。规则判错时点一下 chip 就能改，改完进这张表。
 * 只有「和自动判定不一致」时才落库，所以这张表天然很小。
 */
export interface QuestionTypeOverride {
  questionId: string;
  type: QuestionTypeId;
  updatedAt: number;
}

/** 题型个人攻略笔记（每种题型 + 阅读总纲一条，随全量备份与跨端自动同步） */
export interface QuestionTypeNote {
  typeId: QuestionTypeId | 'reading_general';
  content: string;
  updatedAt: number;
}
