import Dexie, { type EntityTable } from 'dexie';
import type {
  ExamPaper,
  ExamAttempt,
  QuestionTypeOverride,
  QuestionTypeNote,
} from '@/types/exam';
import type { InkStroke } from '@/types/ink';
import type {
  ContextAiWordAnalysis,
  SentenceXrayAnalysis,
  PassageIntensiveCache,
  SentenceMasteryRecord,
  SynonymPairExtraction,
  PassageLogicSkeleton,
  WordNote,
  WordOccurrence,
  GrammarNoteRecord,
} from '@/types/vocab';
import type { AnkiQueueItem, AppSettings } from '@/types/anki';
import type { VaultQuestionItem, VaultSubject } from '@/services/vaultService';
import type { PoliticsProgressRecord, PoliticsQuestion } from '@/services/politicsHelpers';
import { mergeSettingsKeepingLocalKey, redactSettingsForBackup } from '@/services/backupRedaction';
import {
  BUILTIN_API_KEY,
  shouldApplyBuiltinKey,
} from '@/config/builtinApiKey';
import { EXAM_TARGET, migrateLegacyExamTarget } from '@/config/examTarget';

export interface CachedAudioItem {
  sectionId: string;
  audioUrl: string;
  base64DataUrl: string;
  cachedAt: number;
}

export interface OfflineVaultNoteRecord {
  rel: string;
  title: string;
  subject: VaultSubject;
  sp: number;
  tags: string[];
  frontmatter: Record<string, unknown>;
  content: string;
  raw: string;
  updatedAt: number;
}

export interface VaultPendingOp {
  seq?: number;
  kind: 'rate' | 'save_note';
  rel: string;
  payload: Record<string, unknown>;
  createdAt: number;
}

class EngPrepDatabase extends Dexie {
  customPapers!: EntityTable<ExamPaper, 'id'>;
  attempts!: EntityTable<ExamAttempt, 'id'>;
  inkStrokes!: EntityTable<InkStroke, 'id'>;
  aiWordCache!: EntityTable<ContextAiWordAnalysis, 'cacheKey'>;
  sentenceXrayCache!: EntityTable<SentenceXrayAnalysis, 'cacheKey'>;
  ankiQueue!: EntityTable<AnkiQueueItem, 'id'>;
  settings!: EntityTable<AppSettings, 'id'>;
  cachedAudios!: EntityTable<CachedAudioItem, 'sectionId'>;
  intensiveCache!: EntityTable<PassageIntensiveCache, 'sectionId'>;
  sentenceMastery!: EntityTable<SentenceMasteryRecord, 'id'>;
  synonymCache!: EntityTable<SynonymPairExtraction, 'questionId'>;
  structureCache!: EntityTable<PassageLogicSkeleton, 'sectionId'>;
  wordNotes!: EntityTable<WordNote, 'lemma'>;
  wordOccurrences!: EntityTable<WordOccurrence, 'id'>;
  questionTypeOverrides!: EntityTable<QuestionTypeOverride, 'questionId'>;
  questionTypeNotes!: EntityTable<QuestionTypeNote, 'typeId'>;
  grammarNotes!: EntityTable<GrammarNoteRecord, 'id'>;
  vaultNotes!: EntityTable<OfflineVaultNoteRecord, 'rel'>;
  vaultQuestions!: EntityTable<VaultQuestionItem, 'rel'>;
  vaultPendingOps!: EntityTable<VaultPendingOp, 'seq'>;
  politicsProgress!: EntityTable<PoliticsProgressRecord, 'questionId'>;
  politicsCustomQuestions!: EntityTable<PoliticsQuestion, 'id'>;

  constructor() {
    super('EngPrepProDB_v1');
    this.version(1).stores({
      customPapers: 'id, category, year',
      attempts: 'id, paperId, sectionId, round, status, startedAt',
      inkStrokes: 'id, paperId, sectionId, [sectionId+anchorId], [sectionId+round], layer',
      aiWordCache: 'cacheKey, lemma, createdAt',
      sentenceXrayCache: 'cacheKey, createdAt',
      ankiQueue: 'id, kind, deckName, exportedToAnki, createdAt',
      settings: 'id',
      cachedAudios: 'sectionId, cachedAt',
    });
    this.version(2).stores({
      customPapers: 'id, category, year',
      attempts: 'id, paperId, sectionId, round, status, startedAt',
      inkStrokes: 'id, paperId, sectionId, [sectionId+anchorId], [sectionId+round], layer',
      aiWordCache: 'cacheKey, lemma, createdAt',
      sentenceXrayCache: 'cacheKey, createdAt',
      ankiQueue: 'id, kind, deckName, exportedToAnki, createdAt',
      settings: 'id',
      cachedAudios: 'sectionId, cachedAt',
      intensiveCache: 'sectionId, updatedAt',
      sentenceMastery: 'id, sectionId, status',
    });
    this.version(3).stores({
      customPapers: 'id, category, year',
      attempts: 'id, paperId, sectionId, round, status, startedAt',
      inkStrokes: 'id, paperId, sectionId, [sectionId+anchorId], [sectionId+round], layer',
      aiWordCache: 'cacheKey, lemma, createdAt',
      sentenceXrayCache: 'cacheKey, createdAt',
      ankiQueue: 'id, kind, deckName, exportedToAnki, createdAt',
      settings: 'id',
      cachedAudios: 'sectionId, cachedAt',
      intensiveCache: 'sectionId, updatedAt',
      sentenceMastery: 'id, sectionId, status',
      synonymCache: 'questionId, sectionId, createdAt',
      structureCache: 'sectionId, createdAt',
    });
    // v4 · 修正 Anki URL 秒送的默认笔记类型：
    // 中文版 AnkiMobile 的默认笔记类型名是「基础」，旧默认值 'Basic' 只存在于英文界面，
    // 直接发 anki://…&type=Basic 会触发 "No such notetype id: 'Basic'" 并连带破坏 collection 一致性检查。
    // 注意：v4 必须重复声明完整表结构，传空对象会被 Dexie 视为「删除所有表」。
    this.version(4)
      .stores({
        customPapers: 'id, category, year',
        attempts: 'id, paperId, sectionId, round, status, startedAt',
        inkStrokes: 'id, paperId, sectionId, [sectionId+anchorId], [sectionId+round], layer',
        aiWordCache: 'cacheKey, lemma, createdAt',
        sentenceXrayCache: 'cacheKey, createdAt',
        ankiQueue: 'id, kind, deckName, exportedToAnki, createdAt',
        settings: 'id',
        cachedAudios: 'sectionId, cachedAt',
        intensiveCache: 'sectionId, updatedAt',
        sentenceMastery: 'id, sectionId, status',
        synonymCache: 'questionId, sectionId, createdAt',
        structureCache: 'sectionId, createdAt',
      })
      .upgrade(async (tx) => {
        await tx
          .table('settings')
          .toCollection()
          .modify((s: Partial<AppSettings>) => {
            if (s.ankiNoteType === 'Basic') s.ankiNoteType = '基础';
          });
      });
    // v5 · 词档：单词的个人笔记 + 语境实例（同一个词在不同文章里的不同效果）
    this.version(5).stores({
      customPapers: 'id, category, year',
      attempts: 'id, paperId, sectionId, round, status, startedAt',
      inkStrokes: 'id, paperId, sectionId, [sectionId+anchorId], [sectionId+round], layer',
      aiWordCache: 'cacheKey, lemma, createdAt',
      sentenceXrayCache: 'cacheKey, createdAt',
      ankiQueue: 'id, kind, deckName, exportedToAnki, createdAt',
      settings: 'id',
      cachedAudios: 'sectionId, cachedAt',
      intensiveCache: 'sectionId, updatedAt',
      sentenceMastery: 'id, sectionId, status',
      synonymCache: 'questionId, sectionId, createdAt',
      structureCache: 'sectionId, createdAt',
      wordNotes: 'lemma, updatedAt',
      wordOccurrences: 'id, lemma, paperId, sectionId, createdAt',
    });
    // v6 · 题型：规则自动判 + 用户手动纠正（纠正单独存表，避免被设置对象整体覆盖冲掉）
    this.version(6).stores({
      customPapers: 'id, category, year',
      attempts: 'id, paperId, sectionId, round, status, startedAt',
      inkStrokes: 'id, paperId, sectionId, [sectionId+anchorId], [sectionId+round], layer',
      aiWordCache: 'cacheKey, lemma, createdAt',
      sentenceXrayCache: 'cacheKey, createdAt',
      ankiQueue: 'id, kind, deckName, exportedToAnki, createdAt',
      settings: 'id',
      cachedAudios: 'sectionId, cachedAt',
      intensiveCache: 'sectionId, updatedAt',
      sentenceMastery: 'id, sectionId, status',
      synonymCache: 'questionId, sectionId, createdAt',
      structureCache: 'sectionId, createdAt',
      wordNotes: 'lemma, updatedAt',
      wordOccurrences: 'id, lemma, paperId, sectionId, createdAt',
      questionTypeOverrides: 'questionId, type, updatedAt',
    });
    // v7 · 题型个人笔记 + 语法个人笔记（含自定义语法条目）
    this.version(7).stores({
      customPapers: 'id, category, year',
      attempts: 'id, paperId, sectionId, round, status, startedAt',
      inkStrokes: 'id, paperId, sectionId, [sectionId+anchorId], [sectionId+round], layer',
      aiWordCache: 'cacheKey, lemma, createdAt',
      sentenceXrayCache: 'cacheKey, createdAt',
      ankiQueue: 'id, kind, deckName, exportedToAnki, createdAt',
      settings: 'id',
      cachedAudios: 'sectionId, cachedAt',
      intensiveCache: 'sectionId, updatedAt',
      sentenceMastery: 'id, sectionId, status',
      synonymCache: 'questionId, sectionId, createdAt',
      structureCache: 'sectionId, createdAt',
      wordNotes: 'lemma, updatedAt',
      wordOccurrences: 'id, lemma, paperId, sectionId, createdAt',
      questionTypeOverrides: 'questionId, type, updatedAt',
      questionTypeNotes: 'typeId, updatedAt',
      grammarNotes: 'id, isCustom, updatedAt',
    });
    // v8 · 全库离线镜像（全部笔记 + 全部数学/816题卡 + 离线评分/编辑待补传队列）
    this.version(8).stores({
      customPapers: 'id, category, year',
      attempts: 'id, paperId, sectionId, round, status, startedAt',
      inkStrokes: 'id, paperId, sectionId, [sectionId+anchorId], [sectionId+round], layer',
      aiWordCache: 'cacheKey, lemma, createdAt',
      sentenceXrayCache: 'cacheKey, createdAt',
      ankiQueue: 'id, kind, deckName, exportedToAnki, createdAt',
      settings: 'id',
      cachedAudios: 'sectionId, cachedAt',
      intensiveCache: 'sectionId, updatedAt',
      sentenceMastery: 'id, sectionId, status',
      synonymCache: 'questionId, sectionId, createdAt',
      structureCache: 'sectionId, createdAt',
      wordNotes: 'lemma, updatedAt',
      wordOccurrences: 'id, lemma, paperId, sectionId, createdAt',
      questionTypeOverrides: 'questionId, type, updatedAt',
      questionTypeNotes: 'typeId, updatedAt',
      grammarNotes: 'id, isCustom, updatedAt',
      vaultNotes: 'rel, subject, title',
      vaultQuestions: 'rel, subject, book, chapter, nextReview',
      vaultPendingOps: '++seq, kind, rel, createdAt',
    });
    // v9 · 考研政治刷题进度（FSRS-5）与用户外部导入题库（如肖1000题）
    this.version(9).stores({
      customPapers: 'id, category, year',
      attempts: 'id, paperId, sectionId, round, status, startedAt',
      inkStrokes: 'id, paperId, sectionId, [sectionId+anchorId], [sectionId+round], layer',
      aiWordCache: 'cacheKey, lemma, createdAt',
      sentenceXrayCache: 'cacheKey, createdAt',
      ankiQueue: 'id, kind, deckName, exportedToAnki, createdAt',
      settings: 'id',
      cachedAudios: 'sectionId, cachedAt',
      intensiveCache: 'sectionId, updatedAt',
      sentenceMastery: 'id, sectionId, status',
      synonymCache: 'questionId, sectionId, createdAt',
      structureCache: 'sectionId, createdAt',
      wordNotes: 'lemma, updatedAt',
      wordOccurrences: 'id, lemma, paperId, sectionId, createdAt',
      questionTypeOverrides: 'questionId, type, updatedAt',
      questionTypeNotes: 'typeId, updatedAt',
      grammarNotes: 'id, isCustom, updatedAt',
      vaultNotes: 'rel, subject, title',
      vaultQuestions: 'rel, subject, book, chapter, nextReview',
      vaultPendingOps: '++seq, kind, rel, createdAt',
      politicsProgress: 'questionId, nextReview, lastCorrect, updatedAt',
      politicsCustomQuestions: 'id, module, kind',
    });
  }
}

export const db = new EngPrepDatabase();

export const DEFAULT_SETTINGS: AppSettings = {
  id: 'singleton',
  // 内置 Key 作为默认值：新装的设备（含 iPad 首次打开）直接可用，不必手填。
  // 见 config/builtinApiKey.ts 的风险说明。
  deepseekApiKey: BUILTIN_API_KEY,
  builtinKeyApplied: BUILTIN_API_KEY,
  deepseekBaseUrl: 'https://api.deepseek.com',
  fastModel: 'deepseek-chat',
  reasoningModel: 'deepseek-reasoner',
  paperTheme: 'warm',
  fontSizeScale: 1.0,
  readingFontFamily: 'serif',
  readingLineHeight: 1.82,
  targetExamDate: EXAM_TARGET.date,
  targetExamName: EXAM_TARGET.name,
  dailyGoalMinutes: 45,
  splitRatio: 56,
  showMarginNotes: true,
  ankiKaoyanVocabDeck: '考研英语一::阅读词汇',
  ankiKaoyanSentenceDeck: '考研英语一::长难句与翻译',
  ankiCet6VocabDeck: '英语六级::核心词汇',
  ankiProfileName: '',
  // AnkiMobile 的 addnote 必须带一个「本机真实存在」的笔记类型名。中文版内置默认类型叫「基础」，
  // 英文版才叫 Basic；「双模卡」要等用户导入过一次本 App 的 .apkg 后才存在，不能做兜底默认值，
  // 否则新设备第一次秒送就会报 No such notetype id。
  ankiNoteType: '基础',
  ankiUrlUseDefaultDeck: false,
  ankiFldFront: 'Front',
  ankiFldBack: 'Back',
  pronunciationAccent: 'us',
  ttsVoice: 'auto',
  inkThinning: 0.45,
  inkBaseSize: 3.2,
  leftHandedMode: false,
  autoSyncEnabled: true,
};

export async function getAppSettings(): Promise<AppSettings> {
  const existing = await db.settings.get('singleton');
  if (existing) {
    const merged = { ...DEFAULT_SETTINGS, ...existing };

    let dirty = false;

    // 内置 Key 兜底：iPad 是独立浏览器存储，电脑上填的推不过去；
    // 这里让「没填过的设备」和「内置 Key 升级过的设备」自动拿到值，
    // 用户自己填过别的 Key 则尊重用户（见 shouldApplyBuiltinKey）。
    if (shouldApplyBuiltinKey(merged)) {
      merged.deepseekApiKey = BUILTIN_API_KEY;
      merged.builtinKeyApplied = BUILTIN_API_KEY;
      dirty = true;
    }

    if (!merged.ankiNoteType || merged.ankiNoteType === 'Basic') {
      merged.ankiNoteType = DEFAULT_SETTINGS.ankiNoteType;
      merged.ankiFldFront = 'Front';
      merged.ankiFldBack = 'Back';
      dirty = true;
    }

    // 目标考试日期改到 2027 年 12 月（28 考研）。
    // 已有设备库里存的是旧默认值 2026-12-20，只改 DEFAULT_SETTINGS 是没用的
    // —— 合并时 existing 会盖掉默认值，倒计时会一直停在今年。这里显式迁移。
    if (migrateLegacyExamTarget(merged)) dirty = true;

    if (dirty) await db.settings.put(merged);
    return merged;
  }
  await db.settings.put(DEFAULT_SETTINGS);
  return DEFAULT_SETTINGS;
}

export async function updateAppSettings(patch: Partial<AppSettings>): Promise<AppSettings> {
  const current = await getAppSettings();
  const updated = { ...current, ...patch, id: 'singleton' as const };
  await db.settings.put(updated);
  return updated;
}

export async function deleteAttemptWithStrokes(
  attempt: { id: string; paperId: string; sectionId?: string; round: number },
  scopeSectionIds?: string[]
): Promise<void> {
  await db.transaction('rw', db.attempts, db.inkStrokes, async () => {
    await db.attempts.delete(attempt.id);
    const paperStrokes = await db.inkStrokes
      .where('paperId')
      .equals(attempt.paperId)
      .toArray();
    const strokes = paperStrokes.filter((s) => s.round === attempt.round);
    const targetIds = scopeSectionIds
      ? strokes.filter((s) => scopeSectionIds.includes(s.sectionId)).map((s) => s.id)
      : attempt.sectionId
      ? strokes.filter((s) => s.sectionId === attempt.sectionId).map((s) => s.id)
      : strokes.map((s) => s.id);
    if (targetIds.length > 0) {
      await db.inkStrokes.bulkDelete(targetIds);
    }
  });
}

export async function reopenAttemptRecord(attemptId: string): Promise<void> {
  await db.attempts.update(attemptId, {
    status: 'in_progress',
    submittedAt: undefined,
  });
}

export async function cleanupEmptyDuplicateAttempts(paperId?: string): Promise<number> {
  const attempts = paperId
    ? await db.attempts.where('paperId').equals(paperId).toArray()
    : await db.attempts.toArray();
  const strokes = paperId
    ? await db.inkStrokes.where('paperId').equals(paperId).toArray()
    : await db.inkStrokes.toArray();

  const strokeScopeRounds = new Set(
    strokes.map((s) => `${s.paperId}::${s.sectionId}::${s.round}`)
  );
  const paperStrokeRounds = new Set(strokes.map((s) => `${s.paperId}::${s.round}`));

  const byScope = new Map<string, ExamAttempt[]>();
  for (const att of attempts) {
    const key = `${att.paperId}::${att.sectionId || 'full'}`;
    const list = byScope.get(key) || [];
    list.push(att);
    byScope.set(key, list);
  }

  const toDelete: string[] = [];
  for (const list of byScope.values()) {
    const sorted = [...list].sort(
      (a, b) => (b.submittedAt || b.startedAt) - (a.submittedAt || a.startedAt)
    );

    for (const att of sorted) {
      if (att.status === 'submitted') continue;
      const hasAnswers = Object.values(att.userAnswers || {}).some((v) => Boolean(v?.trim()));
      const hasMarks = (att.blindMarkedWords?.length || 0) > 0;
      const hasFeedbacks = Object.keys(att.aiFeedbacks || {}).length > 0;
      const hasNotes = Object.values(att.marginNotes || {}).some((v) => Boolean(v?.trim()));
      const hasTime = (att.elapsedSeconds || 0) > 0;
      const hasStrokes = att.sectionId
        ? strokeScopeRounds.has(`${att.paperId}::${att.sectionId}::${att.round}`)
        : paperStrokeRounds.has(`${att.paperId}::${att.round}`);

      const isEmptyUnstarted =
        !hasAnswers && !hasMarks && !hasFeedbacks && !hasNotes && !hasTime && !hasStrokes;
      if (isEmptyUnstarted) {
        toDelete.push(att.id);
      }
    }
  }

  if (toDelete.length > 0) {
    await db.attempts.bulkDelete(toDelete);
  }
  return toDelete.length;
}

export async function exportFullBackupJson(): Promise<string> {
  const [
    customPapers,
    attempts,
    inkStrokes,
    aiWordCache,
    sentenceXrayCache,
    ankiQueue,
    settings,
    intensiveCache,
    sentenceMastery,
    synonymCache,
    structureCache,
    wordNotes,
    wordOccurrences,
    questionTypeOverrides,
    questionTypeNotes,
    grammarNotes,
    politicsProgress,
    politicsCustomQuestions,
  ] = await Promise.all([
    db.customPapers.toArray(),
    db.attempts.toArray(),
    db.inkStrokes.toArray(),
    db.aiWordCache.toArray(),
    db.sentenceXrayCache.toArray(),
    db.ankiQueue.toArray(),
    db.settings.toArray(),
    db.intensiveCache.toArray(),
    db.sentenceMastery.toArray(),
    db.synonymCache.toArray(),
    db.structureCache.toArray(),
    db.wordNotes.toArray(),
    db.wordOccurrences.toArray(),
    db.questionTypeOverrides.toArray(),
    db.questionTypeNotes.toArray(),
    db.grammarNotes.toArray(),
    db.politicsProgress.toArray(),
    db.politicsCustomQuestions.toArray(),
  ]);

  // 密钥不进备份：API Key 是「设备凭证」，不是「学习资产」。
  // 备份会被推到电脑落成明文 JSON（/api/sync 归档），若混进 Key 等于把密钥抄在磁盘上，
  // 一旦目录被云盘同步或误分享就泄露。恢复时由各设备自己填一次即可。
  const safeSettings = redactSettingsForBackup(settings);

  return JSON.stringify(
    {
      version: 2,
      exportedAt: new Date().toISOString(),
      app: 'EngPrepPro',
      data: {
        customPapers,
        attempts,
        inkStrokes,
        aiWordCache,
        sentenceXrayCache,
        ankiQueue,
        settings: safeSettings,
        intensiveCache,
        sentenceMastery,
        synonymCache,
        structureCache,
        wordNotes,
        wordOccurrences,
        questionTypeOverrides,
        questionTypeNotes,
        grammarNotes,
        politicsProgress,
        politicsCustomQuestions,
      },
    },
    null,
    2
  );
}

export async function importFullBackupJson(
  jsonText: string,
  mode: 'merge' | 'overwrite' = 'merge'
): Promise<{
  attemptsCount: number;
  strokesCount: number;
  ankiCount: number;
}> {
  const parsed = JSON.parse(jsonText);
  const d = parsed?.data;
  if (!d) {
    throw new Error('备份文件格式无效，缺少 data 字段');
  }

  // 备份里的 Key 一律是空的（导出时已脱敏），导入时保留本机已有的 Key，
  // 否则「恢复一次备份」会把本机填好的 Key 冲掉，用户还得重填。
  const localKey =
    (await db.settings.get('singleton').catch(() => undefined))?.deepseekApiKey || '';
  const incomingSettings: AppSettings[] = Array.isArray(d.settings)
    ? mergeSettingsKeepingLocalKey(d.settings as AppSettings[], localKey)
    : [];

  await db.transaction(
    'rw',
    [
      db.customPapers,
      db.attempts,
      db.inkStrokes,
      db.aiWordCache,
      db.sentenceXrayCache,
      db.ankiQueue,
      db.settings,
      db.intensiveCache,
      db.sentenceMastery,
      db.synonymCache,
      db.structureCache,
      db.wordNotes,
      db.wordOccurrences,
      db.questionTypeOverrides,
      db.questionTypeNotes,
      db.grammarNotes,
      db.politicsProgress,
      db.politicsCustomQuestions,
    ],
    async () => {
      if (mode === 'overwrite') {
        await Promise.all([
          db.customPapers.clear(),
          db.attempts.clear(),
          db.inkStrokes.clear(),
          db.aiWordCache.clear(),
          db.sentenceXrayCache.clear(),
          db.ankiQueue.clear(),
          db.intensiveCache.clear(),
          db.sentenceMastery.clear(),
          db.synonymCache.clear(),
          db.structureCache.clear(),
          db.wordNotes.clear(),
          db.wordOccurrences.clear(),
          db.questionTypeOverrides.clear(),
          db.questionTypeNotes.clear(),
          db.grammarNotes.clear(),
          db.politicsProgress.clear(),
          db.politicsCustomQuestions.clear(),
        ]);
      }
      if (Array.isArray(d.customPapers)) await db.customPapers.bulkPut(d.customPapers);
      if (Array.isArray(d.attempts)) await db.attempts.bulkPut(d.attempts);
      if (Array.isArray(d.inkStrokes)) await db.inkStrokes.bulkPut(d.inkStrokes);
      if (Array.isArray(d.aiWordCache)) await db.aiWordCache.bulkPut(d.aiWordCache);
      if (Array.isArray(d.sentenceXrayCache))
        await db.sentenceXrayCache.bulkPut(d.sentenceXrayCache);
      if (Array.isArray(d.ankiQueue)) await db.ankiQueue.bulkPut(d.ankiQueue);
      if (Array.isArray(d.settings) && incomingSettings.length > 0)
        await db.settings.bulkPut(incomingSettings);
      if (Array.isArray(d.intensiveCache)) await db.intensiveCache.bulkPut(d.intensiveCache);
      if (Array.isArray(d.sentenceMastery)) await db.sentenceMastery.bulkPut(d.sentenceMastery);
      if (Array.isArray(d.synonymCache)) await db.synonymCache.bulkPut(d.synonymCache);
      if (Array.isArray(d.structureCache)) await db.structureCache.bulkPut(d.structureCache);
      if (Array.isArray(d.wordNotes)) await db.wordNotes.bulkPut(d.wordNotes);
      if (Array.isArray(d.wordOccurrences)) await db.wordOccurrences.bulkPut(d.wordOccurrences);
      if (Array.isArray(d.questionTypeOverrides))
        await db.questionTypeOverrides.bulkPut(d.questionTypeOverrides);
      if (Array.isArray(d.questionTypeNotes))
        await db.questionTypeNotes.bulkPut(d.questionTypeNotes);
      if (Array.isArray(d.grammarNotes))
        await db.grammarNotes.bulkPut(d.grammarNotes);
      if (Array.isArray(d.politicsProgress))
        await db.politicsProgress.bulkPut(d.politicsProgress);
      if (Array.isArray(d.politicsCustomQuestions))
        await db.politicsCustomQuestions.bulkPut(d.politicsCustomQuestions);
    }
  );

  return {
    attemptsCount: d.attempts?.length || 0,
    strokesCount: d.inkStrokes?.length || 0,
    ankiCount: d.ankiQueue?.length || 0,
  };
}

/** #57 Export AI intensive/skeleton/synonym caches as a shareable lightweight JSON pack */
export async function exportIntensiveCachePack(): Promise<string> {
  const [intensiveCache, structureCache, synonymCache, sentenceXrayCache] = await Promise.all([
    db.intensiveCache.toArray(),
    db.structureCache.toArray(),
    db.synonymCache.toArray(),
    db.sentenceXrayCache.toArray(),
  ]);
  return JSON.stringify(
    {
      version: 1,
      type: 'EngPrepPro_IntensiveCachePack',
      exportedAt: new Date().toISOString(),
      data: { intensiveCache, structureCache, synonymCache, sentenceXrayCache },
    },
    null,
    2
  );
}

export async function importIntensiveCachePack(jsonText: string): Promise<{
  intensiveCount: number;
  structureCount: number;
  synonymCount: number;
}> {
  const parsed = JSON.parse(jsonText);
  const d = parsed?.data;
  if (!d) throw new Error('精读缓存包格式无效');
  await db.transaction(
    'rw',
    [db.intensiveCache, db.structureCache, db.synonymCache, db.sentenceXrayCache],
    async () => {
      if (Array.isArray(d.intensiveCache)) await db.intensiveCache.bulkPut(d.intensiveCache);
      if (Array.isArray(d.structureCache)) await db.structureCache.bulkPut(d.structureCache);
      if (Array.isArray(d.synonymCache)) await db.synonymCache.bulkPut(d.synonymCache);
      if (Array.isArray(d.sentenceXrayCache)) await db.sentenceXrayCache.bulkPut(d.sentenceXrayCache);
    }
  );
  return {
    intensiveCount: d.intensiveCache?.length || 0,
    structureCount: d.structureCache?.length || 0,
    synonymCount: d.synonymCache?.length || 0,
  };
}
