import fs from 'node:fs';
import path from 'node:path';
import test from 'node:test';
import assert from 'node:assert/strict';
import {
  getUiThemeMeta,
  resolveUiTheme,
  UI_THEME_LIST,
} from '../src/config/uiThemes.ts';
import {
  clampScratchpadHeight,
  clampScratchpadZoom,
  computePinchAnchorScroll,
  computeResponsivePaperSize,
  detectMaxScratchpadPage,
  findScribbleErasedStrokeIds,
  getScratchpadAnchorId,
  isStrokeVisibleInConfig,
  PAPER_BASE_H,
  PAPER_BASE_W,
  SCRATCHPAD_DEFAULT_HEIGHT,
  SCRATCHPAD_MAX_HEIGHT,
  SCRATCHPAD_MIN_HEIGHT,
  snapStrokeToGeometricShape,
  stepScratchpadZoom,
} from '../src/services/scratchpadHelpers.ts';
import { computeRouthTable } from '../src/services/formulaCheatsheets.ts';
import {
  extractNoteFlashcards,
  loadLastStudyContext,
  loadNoteFontSize,
  parseDataviewFlashcards,
  saveLastStudyContext,
  saveNoteFontSize,
} from '../src/services/vaultNoteTools.ts';
import {
  computeArchiveDiff,
  computeVirtualWindow,
  formatHotkeyLabel,
  matchesHotkey,
} from '../src/services/userPreferences.ts';
import {
  extractMarkdownHeadings,
  parseSimpleMermaidGraph,
  protectMarkdownMath,
  renderProtectedKatex,
  splitTableRowSafe,
} from '../src/services/vaultMathProtect.ts';
import {
  DEFAULT_FSRS_CONFIG,
  FSRS_RATINGS,
  patchFrontmatterFields,
  scheduleFsrsCard,
} from '../src/services/fsrsScheduler.ts';
import {
  atomicWriteVaultFile,
  buildNotesTree,
  classifySubject,
  computeVaultSubjectStats,
  exportVaultOfflineBundle,
  exportVaultOfflineManifest,
  extractH2Section,
  getNoteBacklinks,
  getVaultIndex,
  getVaultRoot,
  queryVaultQuestions,
  queryVaultReviewNotes,
  rateVaultQuestion,
  resolveVaultAsset,
  upsertMarkdownSection,
} from '../server/vaultEngine.ts';
import {
  buildNotesTreeFromData,
  computeBacklinksFromData,
  computeStatsFromData,
  queryQuestionsFromData,
  queryReviewNotesFromData,
  searchNotesFromData,
  splitFrontmatterClient,
} from '../src/services/vaultOfflineLogic.ts';
import {
  applyPoliticsRating,
  buildPoliticsMockExam,
  BUILTIN_POLITICS_COUNT,
  computePoliticsStats,
  gradePoliticsQuestion,
  parseImportedPoliticsQuestions,
} from '../src/services/politicsHelpers.ts';
import { BUILTIN_POLITICS_QUESTIONS } from '../src/data/politicsQuestions.ts';
import {
  computeExamPaceStatus,
  computeTimingAnalytics,
  formatDurationBrief,
  getRecommendedQuestionSeconds,
} from '../src/services/questionTimerStore.ts';
import {
  computeBodeData,
  computeNyquistData,
  computeRootLocusData,
  solvePolynomialRoots,
} from '../src/services/controlSystemsMath.ts';
import {
  formatClock,
  matchParagraphTimestamps,
  parseSourceJumpTarget,
} from '../src/services/videoTimeline.ts';
import {
  cleanWordToken,
  lemmatizeWord,
  splitParagraphIntoSentences,
  computePassageComplexity,
  analyzeWordMorphology,
} from '../src/services/lemmatizer.ts';
import { detectDiscourseRole } from '../src/services/discourseRoles.ts';
import { buildLemmaSummaries, normalizeSense } from '../src/services/wordDossierAggregate.ts';
import {
  detectQuestionType,
  QUESTION_TYPE_META,
  QUESTION_TYPE_ORDER,
  READING_METHODOLOGY_OVERVIEW,
} from '../src/services/questionTypes.ts';
import {
  BUILTIN_GRAMMAR_TOPICS,
  GRAMMAR_CATEGORIES,
  findMatchingGrammarTopics,
  resolveGrammarTopic,
} from '../src/services/grammarNotes.ts';
import {
  READING_FONT_OPTIONS,
  resolveReadingFontCss,
} from '../src/config/readingFonts.ts';
import {
  redactSettingsForBackup,
  mergeSettingsKeepingLocalKey,
} from '../src/services/backupRedaction.ts';
import { shouldApplyBuiltinKey } from '../src/config/builtinApiKey.ts';
import { migrateLegacyExamTarget, EXAM_TARGET, LEGACY_EXAM_DATES } from '../src/config/examTarget.ts';
import {
  matchChineseClauseSpan,
  splitClausesForDiagram,
} from '../src/components/SentenceStructureDiagram.tsx';
import {
  buildDeepWordAnalysisPrompt,
  DEEP_WORD_ANALYSIS_VERSION,
  normalizeDeepWordAnalysis,
} from '../src/services/wordAnalysisFormat.ts';
import { KAOYAN1_PAPERS } from '../src/data/papers/kaoyan1.ts';
import { KAOYAN2_PAPERS } from '../src/data/papers/kaoyan2.ts';
import { CET6_PAPERS } from '../src/data/papers/cet6.ts';

test('lemmatizer cleans punctuation and restores common inflections', () => {
  assert.equal(cleanWordToken('“running,”'), 'running');
  const known = new Set(['policy', 'study', 'economy', 'analyze', 'run', 'adapt']);
  assert.equal(lemmatizeWord('policies', known), 'policy');
  assert.equal(lemmatizeWord('studied', known), 'study');
  assert.equal(lemmatizeWord('running', known), 'run');
  assert.equal(lemmatizeWord('adapts', known), 'adapt');
});

test('splitParagraphIntoSentences protects abbreviations like U.S. and Dr.', () => {
  const sents = splitParagraphIntoSentences(
    'Dr. Smith visited the U.S. yesterday. Economic policy shifted quickly! Did it work?'
  );
  assert.equal(sents.length, 3);
  assert.ok(sents[0].includes('Dr. Smith'));
});

test('computePassageComplexity counts words, long sentences, and hard-word ratio', () => {
  const longSent =
    'Contemporary macroeconomic globalization disproportionately challenges traditional regulatory institutions across industrialized municipalities throughout continental Europe and North America today.';
  const stats = computePassageComplexity([longSent]);
  assert.ok(stats.totalWords >= 18);
  assert.equal(stats.longSentenceCount, 0); // 19 words < 26 threshold
  assert.ok(stats.hardWordRatio > 50);
});

test('analyzeWordMorphology extracts prefixes and suffixes cleanly', () => {
  const res = analyzeWordMorphology('unpredictability');
  assert.ok(res);
  assert.equal(res.prefix?.part, 'un-');
  assert.equal(res.suffix?.part, '-ability');
  assert.equal(res.stem, 'predict');
});

test('discourse roles map signal words to the eight closed categories', () => {
  assert.equal(detectDiscourseRole('However')?.role, 'contrast');
  assert.equal(detectDiscourseRole('admittedly')?.role, 'concession');
  assert.equal(detectDiscourseRole('therefore')?.role, 'cause');
  assert.equal(detectDiscourseRole('argues')?.role, 'attribution');
  assert.equal(detectDiscourseRole('this')?.role, 'reference');
  assert.equal(detectDiscourseRole('flawed')?.role, 'attitude');
  assert.equal(detectDiscourseRole('largely')?.role, 'degree');
  assert.equal(detectDiscourseRole('some')?.role, 'scope');
  assert.equal(detectDiscourseRole('laboratory'), null);
});

test('discourse role lookup strips punctuation and respects priority order', () => {
  assert.equal(detectDiscourseRole('“Yet,”')?.role, 'contrast');
  // still 同时像程度词，但按优先级归入逻辑转向
  assert.equal(detectDiscourseRole('still')?.role, 'contrast');
});

test('buildLemmaSummaries groups senses, counts pain points, and keeps note-only words', () => {
  const notes = [
    { lemma: 'address', note: '先看它后面接什么', tags: [], updatedAt: 10 },
    { lemma: 'threshold', note: '只写了笔记，还没记语境', tags: [], updatedAt: 12 },
  ];
  const occ = (id, sense, createdAt, sourceLabel, painPoint) => ({
    id,
    lemma: 'address',
    word: 'address',
    paperId: 'kaoyan1-2021',
    sectionId: 'text-2',
    sourceLabel,
    sentence: 'sentence ' + id,
    sense,
    painPoint,
    createdAt,
  });
  const occurrences = [
    occ('a1', 'v. 处理，应对', 5, '2021 考研英一 · Text 2', 'misread'),
    occ('a2', 'v. 处理，应对', 6, '2023 考研英一 · Text 1'),
    occ('a3', 'n. 地址', 7, '2016 考研英一 · Text 1', 'unknown'),
  ];

  const list = buildLemmaSummaries(notes, occurrences);
  assert.equal(list.length, 2);

  const address = list.find((x) => x.lemma === 'address');
  assert.equal(address.total, 3);
  assert.equal(address.painCount, 2);
  assert.equal(address.senses.length, 2);
  assert.equal(address.senses[0].sense, 'v. 处理，应对');
  assert.equal(address.senses[0].count, 2);
  assert.equal(address.senses[0].sources.length, 2);
  assert.equal(address.occurrences[0].id, 'a3'); // 最近一次排最前

  const threshold = list.find((x) => x.lemma === 'threshold');
  assert.equal(threshold.total, 0);
  assert.equal(threshold.note.note, '只写了笔记，还没记语境');
});

test('same sense typed with or without trailing punctuation is counted once', () => {
  assert.equal(normalizeSense('  conj. 但是。 '), 'conj. 但是');
  assert.equal(normalizeSense('conj. 但是'), 'conj. 但是');
  assert.equal(normalizeSense('n. 地址；'), 'n. 地址');
  assert.equal(normalizeSense('   '), '');

  const occ = (id, sense, sourceLabel, createdAt) => ({
    id,
    lemma: 'but',
    word: 'but',
    paperId: 'kaoyan1-2025',
    sectionId: 'text-1',
    sourceLabel,
    sentence: 'sentence ' + id,
    sense,
    createdAt,
  });
  const [summary] = buildLemmaSummaries(
    [],
    [
      occ('b1', 'conj. 但是。', '2025 考研英一 · Text 1', 2),
      occ('b2', 'conj. 但是', '2019 考研英一 · Text 3', 1),
      occ('b3', '', '2018 考研英一 · Text 2', 3), // 空义项不参与归类
    ]
  );
  assert.equal(summary.total, 3);
  assert.equal(summary.senses.length, 1);
  assert.equal(summary.senses[0].sense, 'conj. 但是');
  assert.equal(summary.senses[0].count, 2);
  assert.equal(summary.senses[0].sources.length, 2);
});

test('question types: module sections map to their own type without guessing', () => {
  assert.equal(detectQuestionType('x', 'cloze').type, 'cloze');
  assert.equal(detectQuestionType('x', 'banked_cloze').type, 'banked_cloze');
  assert.equal(detectQuestionType('x', 'reading_match').type, 'match');
  assert.equal(detectQuestionType('x', 'translation_sentences').type, 'translation');
  assert.equal(detectQuestionType('x', 'writing').type, 'writing');
  // 模块型不看题干，source 一定标 module
  assert.equal(detectQuestionType('任意题干', 'writing').source, 'module');
});

test('question types: the more specific question pattern wins over the generic one', () => {
  // 例证目的 > 细节补全：问的是「举这个例子为了什么」，不是例子里说了什么
  assert.equal(detectQuestionType('The author mentions two books in Paragraph 1 to present', 'reading_mcq').type, 'example');
  assert.equal(detectQuestionType('The weather in Texas is mentioned to', 'reading_mcq').type, 'example');
  // 是非判断 > 细节补全：四个选项要分头回原文验
  assert.equal(detectQuestionType('Which of the following statements would the author agree with?', 'reading_mcq').type, 'detail_judge');
  // 单点定位 + 挖空 = 补全
  assert.equal(detectQuestionType('According to Paragraph 1, legitimate streaming services ____', 'reading_mcq').type, 'detail_fill');
  // 推断
  assert.equal(detectQuestionType('It can be inferred from the last paragraph that ____', 'reading_mcq').type, 'inference');
  // 因果的方向感
  assert.equal(detectQuestionType('Why did Waterstones shops retire PRH books?', 'reading_mcq').type, 'cause');
});

test('question types: 观点归属 needs a named person, not "the author"', () => {
  assert.equal(detectQuestionType('What does Quinn think of Hardy?', 'reading_mcq').type, 'view_holder');
  assert.equal(detectQuestionType('Hom holds that imposing registration requirements is', 'reading_mcq').type, 'view_holder');
  // 作者自己说什么 = 文章立场，本质是细节题，不能进观点归属
  assert.equal(detectQuestionType('The author holds that the state lawmakers should', 'reading_mcq').type, 'detail_fill');
  // 小写 to + find 不能被误判成「某人 + find」
  assert.equal(
    detectQuestionType('The study divided the pupils into two groups to find whether ____', 'reading_mcq').type,
    'detail_fill'
  );
});

test('backup: API Key never leaves the device inside a backup', () => {
  const source = [
    { id: 'singleton', deepseekApiKey: 'sk-secret-value', fontSizeScale: 1.12, targetExamDate: '2026-12-20' },
  ];
  const safe = redactSettingsForBackup(source);

  // Key 必须被清空
  assert.equal(safe[0].deepseekApiKey, '');
  // 其它设置项要原样保留，否则备份恢复出来设置就丢了
  assert.equal(safe[0].fontSizeScale, 1.12);
  assert.equal(safe[0].targetExamDate, '2026-12-20');
  // 不能就地改原对象：原数组还在被 UI 状态引用
  assert.equal(source[0].deepseekApiKey, 'sk-secret-value');
  assert.notEqual(safe[0], source[0]);
  // 整个序列化结果里不该出现 key 片段
  assert.equal(JSON.stringify(safe).includes('sk-secret'), false);
});

test('backup: restoring a backup must not wipe the key already on this device', () => {
  const fromBackup = [{ id: 'singleton', deepseekApiKey: '', fontSizeScale: 1.12 }];
  const merged = mergeSettingsKeepingLocalKey(fromBackup, 'sk-local-device');

  // 本机 Key 补回来，设置项仍以备份为准
  assert.equal(merged[0].deepseekApiKey, 'sk-local-device');
  assert.equal(merged[0].fontSizeScale, 1.12);

  // 老备份里若真带了 Key（旧版本导出 / 手改文件），尊重它，别覆盖
  const legacy = mergeSettingsKeepingLocalKey([{ id: 'singleton', deepseekApiKey: 'sk-from-old-backup' }], 'sk-local-device');
  assert.equal(legacy[0].deepseekApiKey, 'sk-from-old-backup');

  // 本机本来也没填，就保持为空，不能变成 undefined
  const empty = mergeSettingsKeepingLocalKey([{ id: 'singleton', deepseekApiKey: '' }], '');
  assert.equal(empty[0].deepseekApiKey, '');
});

test('builtin key: fills empty devices but never overwrites a hand-typed key', () => {
  const A = 'sk-builtin-v1';
  const C = 'sk-builtin-v2';

  // iPad 首次打开：库里没值 → 补内置
  assert.equal(shouldApplyBuiltinKey({ deepseekApiKey: '' }, A), true);
  assert.equal(shouldApplyBuiltinKey({}, A), true);

  // 已经是当前内置 → 不做无谓写库
  assert.equal(shouldApplyBuiltinKey({ deepseekApiKey: A, builtinKeyApplied: A }, A), false);

  // 内置换了新 Key，设备上还是旧内置值 → 自动跟到新值
  assert.equal(shouldApplyBuiltinKey({ deepseekApiKey: A, builtinKeyApplied: A }, C), true);

  // 用户自己手填了别的 Key → 尊重用户，内置不许覆盖
  assert.equal(shouldApplyBuiltinKey({ deepseekApiKey: 'sk-my-own', builtinKeyApplied: A }, C), false);

  // 内置常量被清空（准备放公网）→ 一律不动
  assert.equal(shouldApplyBuiltinKey({ deepseekApiKey: '' }, ''), false);
});

test('exam target: legacy default date migrates, a hand-set date does not', () => {
  // 旧默认值 —— 说明用户从没配过，应该升级到新的目标
  for (const legacy of LEGACY_EXAM_DATES) {
    const s = { targetExamDate: legacy, targetExamName: '2027 考研英语初试' };
    assert.equal(migrateLegacyExamTarget(s), true);
    assert.equal(s.targetExamDate, EXAM_TARGET.date);
    assert.equal(s.targetExamName, EXAM_TARGET.name);
  }

  // 从未设置 —— 补上
  const empty = { targetExamDate: undefined, targetExamName: undefined };
  assert.equal(migrateLegacyExamTarget(empty), true);
  assert.equal(empty.targetExamDate, EXAM_TARGET.date);

  // 用户自己设过别的日期 —— 一个字都不许动
  const custom = { targetExamDate: '2028-06-15', targetExamName: '我的二战日' };
  assert.equal(migrateLegacyExamTarget(custom), false);
  assert.equal(custom.targetExamDate, '2028-06-15');
  assert.equal(custom.targetExamName, '我的二战日');

  // 已经是最新值 —— 幂等，不能反复写库
  const fresh = { targetExamDate: EXAM_TARGET.date, targetExamName: EXAM_TARGET.name };
  assert.equal(migrateLegacyExamTarget(fresh), false);
});

test('question types: all 14 types, reading overview, and rich extraCards are complete', () => {
  assert.equal(QUESTION_TYPE_ORDER.length, 14);
  for (const id of QUESTION_TYPE_ORDER) {
    const meta = QUESTION_TYPE_META[id];
    assert.ok(meta, `missing meta for ${id}`);
    assert.ok(meta.signals.length > 0, `empty signals for ${id}`);
    assert.ok(meta.tactic.length > 0, `empty tactic for ${id}`);
    assert.ok(meta.trap.trim().length > 0, `empty trap for ${id}`);
    assert.ok(meta.mantra.trim().length > 0, `empty mantra for ${id}`);
  }
  assert.ok(READING_METHODOLOGY_OVERVIEW.sections.length >= 3);
  assert.ok((QUESTION_TYPE_META.attitude.extraCards?.length || 0) > 0);
  assert.ok((QUESTION_TYPE_META.cause.extraCards?.length || 0) > 0);
  assert.ok((QUESTION_TYPE_META.writing.extraCards?.length || 0) > 0);
});

test('grammar notes: 30 builtin topics across 6 categories provide complete sections and routing', () => {
  assert.equal(GRAMMAR_CATEGORIES.length, 6);
  assert.equal(BUILTIN_GRAMMAR_TOPICS.length, 30);
  for (const t of BUILTIN_GRAMMAR_TOPICS) {
    assert.ok(t.coreFormula.trim().length > 0, `empty coreFormula for ${t.id}`);
    assert.ok(t.signals.length > 0, `empty signals for ${t.id}`);
    assert.ok(t.subtypes.length > 0, `empty subtypes for ${t.id}`);
    assert.ok(t.howToSplit.length > 0, `empty howToSplit for ${t.id}`);
    assert.ok(t.pitfalls.length > 0, `empty pitfalls for ${t.id}`);
    assert.ok(t.translationRule.trim().length > 0, `empty translationRule for ${t.id}`);
    assert.ok(t.examples.length >= 2, `need >=2 examples for ${t.id}`);
    for (const ex of t.examples) {
      assert.ok(ex.en.trim() && ex.breakdown.trim() && ex.zh.trim(), `incomplete example for ${t.id}`);
    }
  }

  assert.equal(resolveGrammarTopic('让步状语从句')?.id, 'adverbial_concession_contrast');
  assert.equal(resolveGrammarTopic('条件状语从句')?.id, 'adverbial_condition_time');
  assert.equal(resolveGrammarTopic('原因状语从句')?.id, 'adverbial_cause_result_purpose');
  assert.equal(resolveGrammarTopic('过去分词作后置定语')?.id, 'participle_gerund');
  assert.equal(resolveGrammarTopic('不定式作目的状语')?.id, 'infinitive');
  assert.equal(resolveGrammarTopic('非限制性定语从句')?.id, 'attributive_clause');
  assert.equal(resolveGrammarTopic('同位语从句')?.id, 'appositive_predicative_clause');
  assert.equal(resolveGrammarTopic('主语从句')?.id, 'subject_object_clause');
  assert.equal(resolveGrammarTopic('双逗号插入语')?.id, 'parenthesis_split');
  assert.equal(resolveGrammarTopic('部分倒装句')?.id, 'inversion');
  assert.equal(resolveGrammarTopic('独立主格结构')?.id, 'absolute_construction');
  assert.equal(resolveGrammarTopic('形式主语')?.id, 'dummy_it');
  assert.equal(resolveGrammarTopic('被动语态')?.id, 'passive_voice');
  assert.equal(resolveGrammarTopic('标点断句')?.id, 'split_by_punctuation');
  assert.equal(resolveGrammarTopic('连接词断句')?.id, 'split_by_conjunctions');
  assert.equal(resolveGrammarTopic('主谓模型')?.id, 'split_by_subject_verb');
  assert.equal(resolveGrammarTopic('两步分析法')?.id, 'simplify_long_sentence');
  assert.equal(resolveGrammarTopic('多层嵌套结构')?.id, 'nested_split_structures');
  assert.equal(resolveGrammarTopic('限定词与形容词')?.id, 'determiners_adj_adv');
  // Legacy ID compatibility
  assert.equal(resolveGrammarTopic('noun_clause')?.id, 'subject_object_clause');
  assert.equal(resolveGrammarTopic('核心主干'), null);

  const tags = findMatchingGrammarTopics(
    '包含非限制性定语从句、过去分词后置定语和双破折号插入语'
  ).map((t) => t.shortTag);
  assert.ok(tags.includes('定语从句'));
  assert.ok(tags.includes('分词/动名词'));
  assert.ok(tags.includes('插入/分隔'));
});

test('splitClausesForDiagram separates trunks from modifier branches while preserving original indices', () => {
  const sample = [
    { segment: 'Although policy shifted,', role: '让步状语从句', color: 'emerald', explanation: '背景让步' },
    { segment: 'the central bank', role: '主干主语', color: 'blue', explanation: '句子主语' },
    { segment: 'which faced inflation', role: '非限制性定语从句', color: 'amber', explanation: '修饰主语' },
    { segment: 'raised rates', role: '核心主干', color: 'amber', explanation: '颜色误标但角色为主干' },
    { segment: 'to cool demand', role: '不定式目的状语', color: 'purple', explanation: '表目的' },
    { segment: '— a rare move —', role: '插入语', color: 'rose', explanation: '补充评价' },
    { segment: 'what mattered most', role: '主语从句', color: 'amber', explanation: '不以主干开头' },
  ];

  const { trunks, branches } = splitClausesForDiagram(sample);
  assert.deepEqual(
    trunks.map((t) => [t.origIdx, t.clause.role]),
    [
      [1, '主干主语'],
      [3, '核心主干'],
    ]
  );
  assert.deepEqual(
    branches.map((b) => [b.origIdx, b.clause.role]),
    [
      [0, '让步状语从句'],
      [2, '非限制性定语从句'],
      [4, '不定式目的状语'],
      [5, '插入语'],
      [6, '主语从句'],
    ]
  );

  const empty = splitClausesForDiagram([]);
  assert.deepEqual(empty, { trunks: [], branches: [] });
});

test('prebuilt intensive packs (kaoyan1, kaoyan2 & cet6) provide complete skeletons, sentences, and valid clause colors', () => {
  const validColors = new Set(['blue', 'amber', 'emerald', 'purple', 'rose']);
  const specs = [
    {
      category: 'kaoyan1',
      file: path.resolve('public/intensive/kaoyan1.json'),
      expectedSections: KAOYAN1_PAPERS.flatMap((p) => p.sections)
        .filter((s) => ['cloze', 'reading_mcq', 'reading_match', 'translation_sentences'].includes(s.type))
        .map((s) => s.id),
      expectedSectionCount: 112,
      expectedSentenceCount: 2196,
    },
    {
      category: 'kaoyan2',
      file: path.resolve('public/intensive/kaoyan2.json'),
      expectedSections: KAOYAN2_PAPERS.flatMap((p) => p.sections)
        .filter((s) => ['cloze', 'reading_mcq', 'reading_match', 'translation_passage'].includes(s.type))
        .map((s) => s.id),
      expectedSectionCount: 112,
      expectedSentenceCount: 2058,
    },
    {
      category: 'cet6',
      file: path.resolve('public/intensive/cet6.json'),
      expectedSections: CET6_PAPERS.flatMap((p) => p.sections)
        .filter((s) => ['banked_cloze', 'reading_match', 'reading_mcq'].includes(s.type))
        .map((s) => s.id),
      expectedSectionCount: 92,
      expectedSentenceCount: 2648,
    },
  ];

  for (const spec of specs) {
    assert.ok(fs.existsSync(spec.file), `missing pack file ${spec.file}`);
    const pack = JSON.parse(fs.readFileSync(spec.file, 'utf8'));
    assert.equal(pack.version, 1);
    assert.equal(pack.category, spec.category);
    assert.ok(String(pack.generatedAt || '').trim().length > 0);
    assert.equal(Object.keys(pack.sections).length, spec.expectedSectionCount);
    assert.equal(spec.expectedSections.length, spec.expectedSectionCount);

    let totalNotes = 0;
    for (const sid of spec.expectedSections) {
      const sec = pack.sections[sid];
      assert.ok(sec, `missing section ${sid} in ${spec.category}`);
      assert.ok(sec.skeleton, `missing skeleton for ${sid}`);
      assert.equal(sec.skeleton.sectionId, sid);
      assert.ok(sec.skeleton.mainIdea?.trim(), `empty mainIdea for ${sid}`);
      assert.ok(sec.skeleton.authorAttitude?.trim(), `empty authorAttitude for ${sid}`);
      assert.ok(sec.skeleton.logicArc?.trim(), `empty logicArc for ${sid}`);
      assert.ok(Array.isArray(sec.skeleton.paraRoles) && sec.skeleton.paraRoles.length > 0, `empty paraRoles for ${sid}`);

      const notes = Object.values(sec.notesBySentenceKey || {});
      assert.ok(notes.length > 0, `empty notes for ${sid}`);
      for (const note of notes) {
        totalNotes++;
        assert.ok(note.sentenceKey && note.sentence?.trim(), `missing sentence text in ${sid}`);
        assert.ok(note.mainTrunk?.trim(), `empty mainTrunk in ${sid}/${note.sentenceKey}`);
        assert.ok(note.translation?.trim(), `empty translation in ${sid}/${note.sentenceKey}`);
        assert.ok(Array.isArray(note.clauses) && note.clauses.length > 0, `empty clauses in ${sid}/${note.sentenceKey}`);
        for (const cl of note.clauses) {
          assert.ok(cl.segment && validColors.has(cl.color), `invalid clause color ${cl.color} in ${sid}/${note.sentenceKey}`);
        }
      }
    }
    assert.equal(totalNotes, spec.expectedSentenceCount, `sentence count mismatch in ${spec.category}`);
  }
});

test('readingFonts provides 6 distinct font presets and falls back cleanly', () => {
  assert.equal(READING_FONT_OPTIONS.length, 6);
  const keys = new Set(READING_FONT_OPTIONS.map((f) => f.key));
  assert.equal(keys.size, 6);
  for (const opt of READING_FONT_OPTIONS) {
    assert.ok(opt.label && opt.desc && opt.cssFamily);
    assert.equal(resolveReadingFontCss(opt.key), opt.cssFamily);
  }
  assert.equal(resolveReadingFontCss('unknown-font'), READING_FONT_OPTIONS[0].cssFamily);
});

test('matchChineseClauseSpan locates matching Chinese clause for diagram hover sync', () => {
  const translation = '虽然人工智能大幅提升了效率，但它依然无法替代人类的深度共情。';
  const span = matchChineseClauseSpan(translation, {
    segment: 'Although AI greatly improves efficiency,',
    role: '让步状语从句',
    color: 'amber',
    explanation: '让步状语从句：虽然人工智能提升效率',
  });
  assert.ok(span);
  assert.equal(translation.slice(span.start, span.end), '虽然人工智能大幅提升了效率');
  assert.equal(matchChineseClauseSpan(translation, null), null);
});

test('KAOYAN2_PAPERS provides complete 2010-2025 papers, sections, and questions', () => {
  assert.equal(KAOYAN2_PAPERS.length, 16);
  const years = KAOYAN2_PAPERS.map((p) => p.year);
  assert.equal(years[0], 2025);
  assert.equal(years[years.length - 1], 2010);
  let totalSecs = 0;
  let totalQs = 0;
  for (const p of KAOYAN2_PAPERS) {
    assert.equal(p.category, 'kaoyan2');
    assert.equal(p.sections.length, 8);
    for (const s of p.sections) {
      totalSecs++;
      assert.ok(s.paragraphs.length > 0, `empty paragraphs in ${s.id}`);
      assert.ok(s.questions.length > 0, `empty questions in ${s.id}`);
      for (const q of s.questions) {
        totalQs++;
        assert.ok(q.answer?.trim(), `empty answer in ${q.id}`);
      }
    }
  }
  assert.equal(totalSecs, 128);
  assert.equal(totalQs, 768);
});

test('prebuilt BV1xV4y1N7hZ video course provides 28 episodes with intensive reading breakdowns', () => {
  const coursePath = path.join(process.cwd(), 'public', 'video-courses', 'BV1xV4y1N7hZ.json');
  assert.ok(fs.existsSync(coursePath), 'missing public/video-courses/BV1xV4y1N7hZ.json');
  const course = JSON.parse(fs.readFileSync(coursePath, 'utf8'));
  assert.equal(course.bvid, 'BV1xV4y1N7hZ');
  assert.equal(course.episodes.length, 28);
  for (const ep of course.episodes.slice(1)) {
    assert.ok(Array.isArray(ep.paragraphs) && ep.paragraphs.length > 0, `empty paragraphs in p${ep.page}`);
    assert.ok(ep.notesBySentenceKey && Object.keys(ep.notesBySentenceKey).length > 0, `empty notesBySentenceKey in p${ep.page}`);
    assert.ok(ep.skeleton && ep.skeleton.mainIdea?.trim(), `empty skeleton.mainIdea in p${ep.page}`);
  }
});

test('videoTimeline formats clocks, aligns monotonic timestamps, and parses source jump targets', () => {
  assert.equal(formatClock(0), '00:00');
  assert.equal(formatClock(125.9), '02:05');
  assert.equal(formatClock(-5), '00:00');

  const aligned = matchParagraphTimestamps(
    ['Universities expand meritocratic admissions across rural regions.'],
    [
      { startSec: 10, endSec: 15, text: '欢迎来到第一段讲解' },
      { startSec: 45, endSec: 52, text: 'universities expand meritocratic admissions' },
    ]
  );
  assert.equal(aligned.length, 1);
  assert.equal(aligned[0].startSec, 45);

  assert.deepEqual(parseSourceJumpTarget('【精读合集】外刊 · P12'), {
    kind: 'video',
    bvid: 'BV1xV4y1N7hZ',
    page: 12,
  });
  assert.deepEqual(parseSourceJumpTarget('BV1xV4y1N7hZ · P5'), {
    kind: 'video',
    bvid: 'BV1xV4y1N7hZ',
    page: 5,
  });
  assert.deepEqual(parseSourceJumpTarget('2023 考研二 Text 1'), {
    kind: 'paper',
    paperId: undefined,
    yearHint: 2023,
    sectionId: undefined,
  });
});

test('precache-manifest.json includes offline video courses and keeps woff2 while excluding sw.js & ttf/woff duplicates', () => {
  const manifestPath = path.join(process.cwd(), 'dist', 'precache-manifest.json');
  assert.ok(fs.existsSync(manifestPath), 'missing dist/precache-manifest.json');
  const manifest = JSON.parse(fs.readFileSync(manifestPath, 'utf8'));
  assert.ok(Array.isArray(manifest.files) && manifest.files.length > 0);
  assert.ok(manifest.files.includes('./video-courses/BV1xV4y1N7hZ.json'));
  assert.ok(!manifest.files.includes('./sw.js'));
  assert.ok(manifest.files.some((f) => /KaTeX_.*\.woff2$/i.test(f)), 'expected KaTeX woff2 fonts');
  assert.ok(!manifest.files.some((f) => /KaTeX_.*\.(ttf|woff)$/i.test(f)), 'redundant KaTeX ttf/woff should be excluded');
});

test('fsrsScheduler computes all 5 grades, graduation state, same-day guard, and YAML patching', () => {
  const day = new Date('2026-12-06T00:00:00');
  const fresh = { 复习次数: 0, 错误次数: 0, 熟练度: 0, ease: 2.5, 间隔天: 0 };

  for (const r of FSRS_RATINGS) {
    const out = scheduleFsrsCard(fresh, r, day, DEFAULT_FSRS_CONFIG, 'test-seed');
    assert.equal(out.上次评分, r);
    assert.equal(out.上次复习, '2026-12-06');
    assert.equal(out.复习次数, 1);
    if (r === '完全理解') {
      assert.equal(out.下次复习, '');
      assert.equal(out.间隔天, 0);
      assert.equal(out.熟练度, 100);
    } else {
      assert.ok(out.间隔天 >= 1);
      assert.ok(/^\d{4}-\d{2}-\d{2}$/.test(out.下次复习));
    }
  }

  // Same-day guard keeps interval/due unchanged when rating != 忘了 and != 完全理解
  const repeated = scheduleFsrsCard(
    { 复习次数: 2, 错误次数: 0, 熟练度: 40, ease: 2.5, 间隔天: 7, 上次复习: '2026-12-06', 下次复习: '2026-12-13' },
    '良好',
    day,
    DEFAULT_FSRS_CONFIG,
    'test-seed'
  );
  assert.equal(repeated.间隔天, 7);
  assert.equal(repeated.下次复习, '2026-12-13');
  assert.equal(repeated.复习次数, 2);

  // patchFrontmatterFields preserves comments and body
  const sampleMd = `---\n# comment\n题号: gs-01\n熟练度: 10\n复习次数: 1\n---\n\n# Title\nBody stays intact.\n`;
  const patched = patchFrontmatterFields(sampleMd, { 熟练度: 18, 复习次数: 2, 下次复习: '2026-12-10' });
  assert.ok(patched.includes('# comment'));
  assert.ok(patched.includes('熟练度: 18'));
  assert.ok(patched.includes('下次复习: 2026-12-10'));
  assert.ok(patched.includes('# Title\nBody stays intact.'));
});

test('vaultEngine safely indexes vault math & control banks (read-only)', async () => {
  const idx = await getVaultIndex();
  const mathQs = idx.questionsList.filter((q) => q.subject === 'math');
  const ctrlQs = idx.questionsList.filter((q) => q.subject === 'control');
  assert.ok(mathQs.length >= 3000, `expected >= 3000 math questions, got ${mathQs.length}`);
  assert.ok(ctrlQs.length >= 2000, `expected >= 2000 control questions, got ${ctrlQs.length}`);
  const imgQ = await resolveVaultAsset('gs-01-F1-001-q.png');
  const imgA = await resolveVaultAsset('gs-01-F1-001-a.png');
  assert.ok(imgQ && imgQ.contentType === 'image/png');
  assert.ok(imgA && imgA.contentType === 'image/png');
});

test('vaultMathProtect protects math pipes in tables, bold/highlight math, callouts, and macros', () => {
  const md = [
    '| 性质 | 公式 | 条件概率 |',
    '| --- | --- | --- |',
    '| 绝对值 | $|x| \\le 1$ | $P(A|B)$ |',
    '',
    '**重要结论：$f\'(x)=0$** 与 ==$e^x \\ge x+1$==',
    '',
    '> [!note] 多行公式',
    '> $$',
    '> \\int_a^b \\dd x = b - a \\tag{1}',
    '> $$',
    '',
    '行内括号 \\(\\C\\) 与块括号 \\[\\Z\\]',
    '```bash',
    'echo $HOME',
    '```',
  ].join('\n');

  const res = protectMarkdownMath(md);
  // Code block with $HOME must NOT enter mathStore
  assert.equal(res.codeBlocks.length, 1);
  assert.equal(res.mathStore.length, 7);

  // Table row splitting must preserve 3 exact cells and keep $|x|\le 1$ + $P(A|B)$ intact
  const tableLine = res.text.split('\n')[2];
  const cells = splitTableRowSafe(tableLine);
  assert.equal(cells.length, 3);
  assert.equal(cells[0], '绝对值');
  assert.match(cells[1], /^\u0000MATH_\d+\u0000$/);
  assert.match(cells[2], /^\u0000MATH_\d+\u0000$/);

  // Bold & highlight preserve math placeholders inside formatting
  assert.match(res.text, /\*\*重要结论：\u0000MATH_\d+\u0000\*\*/);
  assert.match(res.text, /==\u0000MATH_\d+\u0000==/);

  // Callout multiline $$ stripped inner "> " cleanly and renders without KaTeX error
  for (const item of res.mathStore) {
    assert.ok(!item.tex.includes('\n> '), `unstripped blockquote prefix in ${item.tex}`);
    const html = renderProtectedKatex(item.tex, item.display);
    assert.ok(html.includes('katex'), 'expected rendered katex markup');
    assert.ok(!html.includes('katex-error'), `unexpected katex-error for ${item.tex}`);
  }
});

test('vaultEngine extracts & upserts AI sections safely without touching 我的批注 and indexes existing AI math cards', async () => {
  const raw = [
    '---',
    '题号: demo-01',
    '---',
    '',
    '# 题-demo-01',
    '',
    '## 评分',
    '```dataviewjs',
    '```',
    '',
    '---',
    '',
    '> [!success]- 答案与解析',
    '> ![[demo-a.png]]',
    '',
    '## 我的批注',
    '',
    '这是用户手写思路，绝对不能覆盖。',
    '',
    '## 关联考点',
    '',
    '- [[考点-测试]]',
  ].join('\n');

  const withStuck = upsertMarkdownSection(raw, '我卡在哪', '洛必达求导少乘了内层导数', 'after_rating');
  assert.equal(extractH2Section(withStuck, '我卡在哪'), '洛必达求导少乘了内层导数');
  assert.ok(withStuck.includes('这是用户手写思路，绝对不能覆盖。'));

  const withAi = upsertMarkdownSection(withStuck, 'AI 深挖（自动生成）', '### 完整思路\n第一步展开。', 'after_answer');
  assert.equal(extractH2Section(withAi, 'AI 深挖（自动生成）'), '### 完整思路\n第一步展开。');
  const replacedAi = upsertMarkdownSection(withAi, 'AI 深挖（自动生成）', '### 完整思路\n第二步更新。', 'after_answer');
  assert.equal(extractH2Section(replacedAi, 'AI 深挖（自动生成）'), '### 完整思路\n第二步更新。');
  assert.ok(replacedAi.includes('这是用户手写思路，绝对不能覆盖。'));

  const withVars = upsertMarkdownSection(replacedAi, '变式阶梯（自动生成）', '### 变式 1｜基础\n练一题', 'before_tail');
  assert.equal(extractH2Section(withVars, '变式阶梯（自动生成）'), '### 变式 1｜基础\n练一题');
  assert.ok(withVars.indexOf('## 变式阶梯（自动生成）') < withVars.indexOf('## 关联考点'));

  const idx = await getVaultIndex();
  const aiCards = idx.questionsList.filter((q) => q.subject === 'math' && q.hasAiExplain);
  assert.ok(aiCards.length >= 20, `expected >= 20 math cards with AI explain, got ${aiCards.length}`);
  assert.ok(aiCards[0].aiExplain.length > 50);
});

test('uiThemes provides 10 unique themes (6 light + 4 dark) with clean auto & unknown fallback', () => {
  assert.equal(UI_THEME_LIST.length, 10);
  const keys = new Set(UI_THEME_LIST.map((t) => t.key));
  assert.equal(keys.size, 10);
  assert.equal(UI_THEME_LIST.filter((t) => t.group === 'light').length, 6);
  assert.equal(UI_THEME_LIST.filter((t) => t.group === 'dark').length, 4);
  for (const t of UI_THEME_LIST) {
    assert.match(t.themeColor, /^#[0-9a-f]{6}$/i);
    assert.equal(t.swatches.length, 4);
    assert.equal(getUiThemeMeta(t.key).label, t.label);
  }
  assert.equal(resolveUiTheme('auto', true), 'dark');
  assert.equal(resolveUiTheme('auto', false), 'warm');
  assert.equal(resolveUiTheme('nord', false), 'nord');
  assert.equal(resolveUiTheme('unknown-style', false), 'warm');
});

test('public/sw.js uses Network-First with timeout for navigate app shell requests', () => {
  const swPath = path.join(process.cwd(), 'public', 'sw.js');
  const swText = fs.readFileSync(swPath, 'utf8');
  assert.ok(swText.includes("request.mode === 'navigate'"));
  assert.ok(swText.includes('AbortController'));
  assert.ok(swText.includes("cache: 'no-cache'"));
  assert.ok(swText.includes('activeCache.match(shellUrl'));
});

test('extractMarkdownHeadings creates deterministic vault-h IDs and skips code blocks and blockquotes', () => {
  const sample = [
    '# 第一章 **极限与连续**',
    '```python',
    '# not a heading',
    '```',
    '> [!note] callout',
    '> ## heading inside callout should be skipped',
    '## 定义 $f(x)$ 与 [[洛必达法则|洛必达]]',
    '### ==重要推论==',
  ].join('\n');
  const heads = extractMarkdownHeadings(sample);
  assert.equal(heads.length, 3);
  assert.deepEqual(heads[0], { id: 'vault-h-0', level: 1, text: '第一章 极限与连续' });
  assert.deepEqual(heads[1], { id: 'vault-h-1', level: 2, text: '定义 $f(x)$ 与 洛必达' });
  assert.deepEqual(heads[2], { id: 'vault-h-2', level: 3, text: '重要推论' });
});

test('scratchpadHelpers handles zoom bounds, multi-page anchors, and focal pinch anchoring', () => {
  assert.equal(clampScratchpadZoom(0.1), 0.5);
  assert.equal(clampScratchpadZoom(5.2), 3);
  assert.equal(clampScratchpadZoom(Number.NaN), 1);
  assert.equal(stepScratchpadZoom(1, 0.25), 1.25);
  assert.equal(stepScratchpadZoom(0.5, -0.25), 0.5);

  assert.equal(getScratchpadAnchorId(1), 'scratchpad');
  assert.equal(getScratchpadAnchorId(2), 'scratchpad::p2');
  assert.equal(detectMaxScratchpadPage(['scratchpad', 'scratchpad::p3', 'other']), 3);
  assert.equal(detectMaxScratchpadPage(['scratchpad']), 1);

  const anchored = computePinchAnchorScroll({
    oldZoom: 1,
    newZoom: 2,
    scrollLeft: 50,
    scrollTop: 40,
    focalX: 200,
    focalY: 160,
  });
  // Unscaled point (250, 200) at 2x is (500, 400); minus focal (200, 160) => (300, 240)
  assert.deepEqual(anchored, { scrollLeft: 300, scrollTop: 240 });

  // Responsive proportional paper sizing preserves canonical aspect ratio across narrow, standard & widescreen
  const baseRatio = PAPER_BASE_H / PAPER_BASE_W;
  for (const vpW of [500, 1240, 1880]) {
    const sz = computeResponsivePaperSize(vpW);
    assert.ok(sz.width >= Math.max(640, vpW));
    assert.ok(Math.abs(sz.height - Math.round(sz.width * baseRatio)) <= 1);
  }
  assert.deepEqual(computeResponsivePaperSize(Number.NaN), { width: PAPER_BASE_W, height: PAPER_BASE_H });

  // Draggable viewport height bounds
  assert.equal(clampScratchpadHeight(120), SCRATCHPAD_MIN_HEIGHT);
  assert.equal(clampScratchpadHeight(1400), SCRATCHPAD_MAX_HEIGHT);
  assert.equal(clampScratchpadHeight(Number.NaN), SCRATCHPAD_DEFAULT_HEIGHT);
  assert.equal(clampScratchpadHeight(612.4), 612);
});

test('parseSimpleMermaidGraph parses subgraphs & labeled edges and notes renderer avoids solid black boxes', () => {
  const sample = [
    'graph TD',
    '  subgraph 高数',
    '  A1[01 函数极限连续] --> A2[02 一元函数微分学]',
    '  end',
    '  subgraph 概率',
    '  P3[第3讲 多维RV]',
    '  end',
    '  A2 -.变限.-> P3',
  ].join('\n');
  const parsed = parseSimpleMermaidGraph(sample);
  assert.ok(parsed);
  assert.equal(parsed.groups.length, 3);
  assert.equal(parsed.groups[0].title, '高数');
  assert.deepEqual(parsed.groups[0].edges[0], {
    from: '01 函数极限连续',
    to: '02 一元函数微分学',
    label: undefined,
    dashed: false,
  });
  assert.deepEqual(parsed.groups[2].edges[0], {
    from: '02 一元函数微分学',
    to: '第3讲 多维RV',
    label: '变限',
    dashed: true,
  });

  const rendererSrc = fs.readFileSync(
    path.join(process.cwd(), 'src', 'components', 'VaultMarkdownRenderer.tsx'),
    'utf8'
  );
  assert.ok(!rendererSrc.includes('bg-stone-900'));
});

test('computeVaultSubjectStats aggregates math, control, and overall vault metrics cleanly', async () => {
  const mathStats = await computeVaultSubjectStats('math');
  const ctrlStats = await computeVaultSubjectStats('control');
  const allStats = await computeVaultSubjectStats('all');

  assert.equal(mathStats.ok, true);
  assert.ok(mathStats.summary.totalQuestions > 3000);
  assert.ok(ctrlStats.summary.totalQuestions > 2000);
  assert.equal(
    allStats.summary.totalQuestions,
    mathStats.summary.totalQuestions + ctrlStats.summary.totalQuestions
  );
  assert.equal(mathStats.upcomingDue7Days.length, 7);
  assert.equal(mathStats.recentActivity14Days.length, 14);
  assert.equal(mathStats.ratingDistribution.length, 6);
  assert.ok(mathStats.byBook.length > 0 && mathStats.byChapter.length > 0);
  assert.ok(ctrlStats.byBook.length > 0 && ctrlStats.byChapter.length > 0);
  assert.equal(allStats.subjectBreakdown.math.questions, mathStats.summary.totalQuestions);
  assert.equal(allStats.subjectBreakdown.control.questions, ctrlStats.summary.totalQuestions);
});

test('snapStrokeToGeometricShape, computeRouthTable, and extractNoteFlashcards work reliably', () => {
  const linePts = Array.from({ length: 12 }, (_, idx) => ({
    x: 0.1 + idx * 0.04,
    y: 0.5 + (idx % 2) * 0.004,
    pressure: 0.5,
  }));
  const snappedLine = snapStrokeToGeometricShape(linePts, 1000, 700);
  assert.ok(snappedLine && snappedLine.isStraightLine);
  assert.equal(snappedLine.shapeName, '直线');

  const circlePts = Array.from({ length: 24 }, (_, idx) => {
    const theta = (idx / 23) * Math.PI * 2;
    return {
      x: 0.5 + 0.1 * Math.cos(theta),
      y: 0.5 + 0.1 * Math.sin(theta),
      pressure: 0.5,
    };
  });
  const snappedCircle = snapStrokeToGeometricShape(circlePts, 1000, 1000);
  assert.ok(snappedCircle);
  assert.equal(snappedCircle.shapeName, '圆');

  const routhStable = computeRouthTable([1, 2, 3, 4, 5]);
  assert.equal(routhStable.stable, false); // s^4+2s^3+3s^2+4s+5 has RHP roots
  assert.ok(routhStable.rows.length === 5);

  const routhOk = computeRouthTable([1, 3, 3, 1]); // (s+1)^3
  assert.equal(routhOk.stable, true);
  assert.equal(routhOk.signChanges, 0);

  const sampleNote = [
    '> [!question]- 为什么闭区间连续一定一致连续？',
    '> 因为 Cantor 定理：紧集上连续必一致连续。',
    '',
    '- 中值定理应用前务必检查 ==端点函数值与闭区间连续性==。',
    '- **洛必达法则** 使用前提是 $0/0$ 或 $\\infty/\\infty$ 且导数极限存在。',
  ].join('\n');
  const cards = extractNoteFlashcards(sampleNote);
  assert.equal(cards.length, 3);
  assert.equal(cards[0].tag, '自测题');
  assert.equal(cards[1].tag, '高亮记忆');
});

test('vault backlinks, tree mastery dots, and concept drill filtering work on real vault', async () => {
  const tree = await buildNotesTree('math');
  const collectFiles = (nodes, out = []) => {
    for (const n of nodes) {
      if (n.kind === 'file') out.push(n);
      if (n.children) collectFiles(n.children, out);
    }
    return out;
  };
  const files = collectFiles(tree);
  const withQuestions = files.filter((f) => (f.questionCount || 0) > 0);
  assert.ok(withQuestions.length > 20, `expected >20 concept notes with questionCount, got ${withQuestions.length}`);

  const target = withQuestions[0];
  const bl = await getNoteBacklinks(target.rel);
  assert.equal(bl.ok, true);
  assert.ok(bl.linkedQuestions.length > 0);

  const drill = await queryVaultQuestions({
    subject: 'math',
    concept: target.name,
    limit: 3,
  });
  assert.ok(drill.items.length > 0);
});

test('features 44-50 helpers: virtual window, custom hotkeys, archive diff, custom pathPrefix tree & sw offline pack', async () => {
  // #46 Virtual list windowing keeps visible DOM slices bounded even for 3886 items
  const emptyWin = computeVirtualWindow(0, 0, 600, 60);
  assert.equal(emptyWin.startIndex, 0);
  assert.equal(emptyWin.endIndex, 0);
  assert.equal(emptyWin.totalHeight, 0);

  const midWin = computeVirtualWindow(3886, 6000, 600, 60, 8);
  assert.equal(midWin.totalHeight, 3886 * 60);
  assert.ok(midWin.endIndex - midWin.startIndex <= 30);
  assert.ok(midWin.startIndex >= 90 && midWin.endIndex <= 130);
  assert.equal(midWin.offsetTop, midWin.startIndex * 60);

  // #49 Custom hotkeys matcher & formatter
  assert.equal(matchesHotkey({ code: 'KeyE', key: 'e' }, 'KeyE'), true);
  assert.equal(matchesHotkey({ code: 'KeyE', key: 'e', ctrlKey: true }, 'KeyE'), false);
  assert.equal(matchesHotkey({ code: 'Space', key: ' ' }, 'Space'), true);
  assert.equal(matchesHotkey({ code: 'ArrowLeft', key: 'ArrowLeft' }, 'ArrowLeft'), true);
  assert.equal(formatHotkeyLabel('ArrowLeft'), '←');
  assert.equal(formatHotkeyLabel('KeyE'), 'E');
  assert.equal(formatHotkeyLabel('Space'), 'Space');

  // #48 Time Machine archive diff computation
  const diffs = computeArchiveDiff(
    { attempts: 18, inkStrokes: 120, ankiQueue: 40, wordNotes: 55 },
    { attempts: 15, inkStrokes: 140, ankiQueue: 40, wordNotes: 50 }
  );
  assert.equal(diffs.find((d) => d.key === 'attempts')?.delta, 3);
  assert.equal(diffs.find((d) => d.key === 'inkStrokes')?.delta, -20);
  assert.equal(diffs.find((d) => d.key === 'ankiQueue')?.delta, 0);
  assert.equal(diffs.find((d) => d.key === 'wordNotes')?.delta, 5);

  // #50 Custom subject channel pathPrefix filtering
  const filteredTree = await buildNotesTree('all', '816复试项目库');
  assert.ok(filteredTree.length > 0, 'expected notes under 816复试项目库 prefix');
  const collectRels = (nodes, out = []) => {
    for (const n of nodes) {
      if (n.kind === 'file') out.push(n.rel);
      if (n.children) collectRels(n.children, out);
    }
    return out;
  };
  const filteredRels = collectRels(filteredTree);
  assert.ok(filteredRels.length > 0);
  assert.ok(
    filteredRels.every((r) => r.startsWith('816复试项目库/')),
    'all filtered notes must stay inside custom pathPrefix'
  );

  // #44 Service worker preserves engprep-vault-offline-v1 cache across updates & intercepts /api/vault/asset
  const swText = fs.readFileSync(path.join(process.cwd(), 'public', 'sw.js'), 'utf8');
  assert.ok(swText.includes('engprep-vault-offline-v1'));
  assert.ok(swText.includes("k === CACHE_NAME || k === VAULT_OFFLINE_CACHE"));
  assert.ok(swText.includes("url.pathname === '/api/vault/asset'"));
});

test('full-vault offline bundle, manifest & client offline query/stats/backlinks/tree parity', async () => {
  const [bundle, manifest] = await Promise.all([
    exportVaultOfflineBundle(),
    exportVaultOfflineManifest(),
  ]);
  assert.equal(bundle.ok, true);
  assert.ok(bundle.notes.length > 1500, `expected >1500 notes in offline bundle, got ${bundle.notes.length}`);
  assert.ok(bundle.questions.length > 5000, `expected >5000 questions in offline bundle, got ${bundle.questions.length}`);

  assert.equal(manifest.ok, true);
  assert.ok(manifest.assets.all.length > 10000);
  assert.ok(manifest.assets.math.length > 5000);
  assert.ok(manifest.assets.control.length > 3000);
  assert.ok(manifest.byBook.length >= 5);

  const clientNotes = bundle.notes.map((n) => ({ ...n, updatedAt: Date.now() }));
  const offlineMathTree = buildNotesTreeFromData(clientNotes, bundle.questions, 'math');
  assert.ok(offlineMathTree.length > 0);
  const offlinePrefixTree = buildNotesTreeFromData(clientNotes, bundle.questions, 'all', '816复试项目库');
  assert.ok(offlinePrefixTree.length > 0);

  const offlineMathQs = queryQuestionsFromData(bundle.questions, { subject: 'math', limit: 50 });
  const serverMathQs = await queryVaultQuestions({ subject: 'math', limit: 50 });
  assert.equal(offlineMathQs.total, serverMathQs.total);
  assert.equal(offlineMathQs.counts.ai, serverMathQs.counts.ai);

  const offlineStats = computeStatsFromData(clientNotes, bundle.questions, 'control');
  const serverStats = await computeVaultSubjectStats('control');
  assert.equal(offlineStats.summary.totalQuestions, serverStats.summary.totalQuestions);
  assert.equal(offlineStats.summary.notesCount, serverStats.summary.notesCount);

  const firstLinked = bundle.questions.find((q) => q.linkedConceptPath);
  assert.ok(firstLinked?.linkedConceptPath);
  const blOffline = computeBacklinksFromData(clientNotes, bundle.questions, firstLinked.linkedConceptPath);
  assert.equal(blOffline.ok, true);
  assert.ok(blOffline.linkedQuestions.length > 0);

  const hits = searchNotesFromData(clientNotes, '拉普拉斯', 'control', 10);
  assert.ok(hits.length > 0);

  const parsed = splitFrontmatterClient('---\ntags: [test, math]\n评分: 80\n---\n\n# 标题\n正文');
  assert.deepEqual(parsed.frontmatter.tags, ['test', 'math']);
  assert.equal(parsed.frontmatter['评分'], 80);
  assert.ok(parsed.content.includes('# 标题'));

  const swText = fs.readFileSync(path.join(process.cwd(), 'public', 'sw.js'), 'utf8');
  assert.ok(swText.includes('setTimeout(() => controller.abort(), 4000)'));
  assert.ok(swText.includes('setTimeout(() => controller.abort(), 2500)'));
});

test('questionTimerStore analytics & pace coach and controlSystemsMath Root Locus / Bode / Nyquist solver', () => {
  assert.equal(getRecommendedQuestionSeconds('math', '选择题'), 300);
  assert.equal(getRecommendedQuestionSeconds('math', '解答题'), 900);
  assert.equal(getRecommendedQuestionSeconds('control', '综合分析题'), 1080);
  assert.equal(formatDurationBrief(45), '45s');
  assert.equal(formatDurationBrief(125), '2m 05s');
  assert.equal(formatDurationBrief(3900), '1h 05m');

  const analytics = computeTimingAnalytics(
    [
      { rel: 'q1', subject: 'math', book: '1000', chapter: '第1章 极限', qtype: '选择题', totalSec: 620, sessions: 1, lastAt: 1 },
      { rel: 'q2', subject: 'math', book: '1000', chapter: '第3章 积分', qtype: '解答题', totalSec: 400, sessions: 1, lastAt: 2 },
    ],
    'math'
  );
  assert.equal(analytics.trackedCount, 2);
  assert.equal(analytics.overBudgetCount, 1);
  assert.equal(analytics.slowestChapters[0].chapter, '第1章 极限');

  assert.equal(computeExamPaceStatus(1800, 10800, 6, 22).status, 'ahead');
  assert.equal(computeExamPaceStatus(7200, 10800, 3, 22).status, 'behind');

  const roots = solvePolynomialRoots([1, 6, 11, 6]).map((r) => Number(r.re.toFixed(2))).sort((a, b) => a - b);
  assert.deepEqual(roots, [-3, -2, -1]);

  const bodeStable = computeBodeData([1], [1, 3, 2, 0], 1);
  assert.ok(bodeStable.gainCrossoverW !== null && bodeStable.gainCrossoverW > 0);
  assert.ok(bodeStable.phaseMarginDeg !== null && bodeStable.phaseMarginDeg > 0);

  const bodeUnstable = computeBodeData([1], [1, 3, 2, 0], 10);
  assert.ok(bodeUnstable.phaseMarginDeg !== null && bodeUnstable.phaseMarginDeg < 0);

  const nyq = computeNyquistData([1], [1, 3, 2, 0], 1);
  assert.ok(nyq.positive.length > 50);
  assert.ok(nyq.minDistToCritical > 0.2);

  const rl = computeRootLocusData([1], [1, 3, 2, 0], 10);
  assert.equal(rl.openPoles.length, 3);
  assert.equal(rl.asymptoteCentroid, -1);
  assert.deepEqual(rl.asymptoteAnglesDeg, [60, 180, 300]);
});

test('startup performance & SW cross-generation cache reuse invariants', () => {
  const swText = fs.readFileSync(path.join(process.cwd(), 'public', 'sw.js'), 'utf8');
  assert.ok(swText.includes('engprep-assets-v1'), 'sw.js should persist immutable assets across releases');
  assert.ok(swText.includes('getCachedUrlSet'), 'sw.js should batch cache keys check in O(1) IPC');
  assert.ok(swText.includes('findInOldCaches'), 'sw.js should keep cross-generation helper');
  assert.ok(swText.includes('isImmutableAssetUrl'), 'sw.js should detect immutable /assets/ files');
  assert.ok(swText.includes('precacheCoreOnInstall'), 'sw.js should precache only core shell during install');
  assert.ok(swText.includes('precacheDeferredInBackground'), 'sw.js should defer heavy chunks after activation');

  const autoSyncText = fs.readFileSync(path.join(process.cwd(), 'src', 'services', 'autoSyncService.ts'), 'utf8');
  assert.ok(autoSyncText.includes('24 * 60 * 60 * 1000'), 'autoSync should not pull 11MB offline bundle every 6h');
  assert.ok(autoSyncText.includes('25000'), 'autoSync should defer full offline bundle refresh well past first paint');

  const hubText = fs.readFileSync(path.join(process.cwd(), 'src', 'components', 'SubjectHubPage.tsx'), 'utf8');
  assert.ok(hubText.includes('skipOfflineCompute: true'), 'SubjectHubPage should avoid heavy main-thread offline stats recompute');

  const manifestPath = path.join(process.cwd(), 'dist', 'precache-manifest.json');
  const distHtmlPath = path.join(process.cwd(), 'dist', 'index.html');
  assert.ok(fs.existsSync(manifestPath), 'dist/precache-manifest.json must exist after build');
  const manifest = JSON.parse(fs.readFileSync(manifestPath, 'utf8'));
  assert.ok(Array.isArray(manifest.coreFiles) && manifest.coreFiles.length > 0 && manifest.coreFiles.length < 30);
  assert.ok(manifest.files.length > 100);
  assert.ok(!manifest.coreFiles.some((f) => f.includes('data-kaoyan1') || f.includes('data-cet6') || f.includes('vendor-anki')));

  assert.ok(fs.existsSync(distHtmlPath), 'dist/index.html must exist after build');
  const html = fs.readFileSync(distHtmlPath, 'utf8');
  assert.ok(!html.includes('vendor-anki'), 'dist/index.html should not eagerly modulepreload vendor-anki');
  assert.ok(!html.includes('data-kaoyan1'), 'dist/index.html should not eagerly modulepreload data-kaoyan1');
  assert.ok(!html.includes('data-cet6'), 'dist/index.html should not eagerly modulepreload data-cet6');
  assert.ok(!html.includes('vendor-katex'), 'dist/index.html should not eagerly modulepreload vendor-katex');

  const dataIndexText = fs.readFileSync(path.join(process.cwd(), 'src', 'data', 'index.ts'), 'utf8');
  assert.ok(
    !dataIndexText.includes("from './papers/kaoyan1'"),
    'src/data/index.ts must not statically import kaoyan1'
  );
  assert.ok(
    !dataIndexText.includes("from './papers/cet6'"),
    'src/data/index.ts must not statically import cet6'
  );
});

test('inline dataviewjs flashcards, study context persistence, and clean markdown guards', () => {
  const realCardCode = [
    'await dv.view("考研复习/_组件/考点速测", {',
    '  cards: JSON.parse(String.raw`[{"q":"拉氏变换 $\\\\mathcal{L}[\\\\delta(t)]$ 等于多少？<br>写出收敛域","a":"等于 $1$，收敛域全平面"}]`)',
    '})',
  ].join('\n');
  const cards = parseDataviewFlashcards(realCardCode);
  assert.equal(cards.length, 1);
  assert.ok(cards[0].q.includes('\n写出收敛域'), 'should convert <br> to newline');
  assert.equal(cards[0].a, '等于 $1$，收敛域全平面');

  assert.deepEqual(
    parseDataviewFlashcards('await dv.view("考研复习/_组件/考点评分按钮", {})'),
    []
  );
  assert.deepEqual(
    parseDataviewFlashcards('await dv.view("考研复习/_组件/考点速测", { cards: JSON.parse(String.raw`{bad json`) })'),
    []
  );

  const md = [
    '# 测试笔记',
    '<!-- internal comment -->',
    '```dataviewjs',
    realCardCode,
    '```',
  ].join('\n');
  const extracted = extractNoteFlashcards(md);
  assert.equal(extracted.length, 1);
  assert.equal(extracted[0].tag, '速测卡');
  assert.equal(extracted[0].answer, '等于 $1$，收敛域全平面');

  const hadLocalStorage = Object.prototype.hasOwnProperty.call(globalThis, 'localStorage');
  const prevDescriptor = hadLocalStorage
    ? Object.getOwnPropertyDescriptor(globalThis, 'localStorage')
    : undefined;
  try {
    if (hadLocalStorage) {
      delete globalThis.localStorage;
    }
    assert.equal(loadLastStudyContext(), null);
    assert.equal(loadNoteFontSize(), 'md');

    const store = new Map();
    Object.defineProperty(globalThis, 'localStorage', {
      configurable: true,
      value: {
        getItem: (k) => (store.has(k) ? store.get(k) : null),
        setItem: (k, v) => { store.set(k, String(v)); },
        removeItem: (k) => { store.delete(k); },
      },
    });

    saveLastStudyContext({
      subject: 'control',
      mode: 'notes',
      notePath: '考研自控/02-数学模型/03 拉氏变换的定义与常用变换对.md',
      noteTitle: '03 拉氏变换的定义与常用变换对',
    });
    const ctx = loadLastStudyContext();
    assert.ok(ctx);
    assert.equal(ctx.subject, 'control');
    assert.equal(ctx.mode, 'notes');
    assert.equal(ctx.notePath, '考研自控/02-数学模型/03 拉氏变换的定义与常用变换对.md');
    assert.equal(ctx.noteTitle, '03 拉氏变换的定义与常用变换对');
    assert.ok(typeof ctx.updatedAt === 'number' && ctx.updatedAt > 0);

    saveNoteFontSize('lg');
    assert.equal(loadNoteFontSize(), 'lg');
  } finally {
    if (hadLocalStorage && prevDescriptor) {
      Object.defineProperty(globalThis, 'localStorage', prevDescriptor);
    } else {
      delete globalThis.localStorage;
    }
  }

  const rendererText = fs.readFileSync(
    path.join(process.cwd(), 'src', 'components', 'VaultMarkdownRenderer.tsx'),
    'utf8'
  );
  assert.ok(rendererText.includes('const InlineFlashcardDeck'), 'VaultMarkdownRenderer should define InlineFlashcardDeck');
  assert.ok(rendererText.includes('<InlineFlashcardDeck'), 'VaultMarkdownRenderer should render InlineFlashcardDeck');
  assert.ok(rendererText.includes('<!--'), 'VaultMarkdownRenderer should strip HTML comment blocks');
  assert.ok(!rendererText.includes('bg-stone-900'), 'VaultMarkdownRenderer should avoid solid dark bg-stone-900 boxes');

  const hubText = fs.readFileSync(
    path.join(process.cwd(), 'src', 'components', 'SubjectHubPage.tsx'),
    'utf8'
  );
  assert.ok(hubText.includes('data-testid="hub-resume-bar"'), 'SubjectHubPage should expose hub-resume-bar');
  assert.ok(!hubText.includes('bg-stone-900'), 'SubjectHubPage should avoid solid dark bg-stone-900 boxes');
});

test('note FSRS-5 rating panel, YAML frontmatter patching, and offline note store sync', () => {
  const sampleNoteMd = [
    '---',
    'tags: [考研自控, 816, 数学模型, 考点]',
    'type: 笔记',
    'textbook: 杨明§2.1',
    'seq: 3',
    '待评分: ',
    '上次评分: 未做',
    '上次复习: ',
    '下次复习: ',
    '间隔天: 0',
    '熟练度: 0',
    '复习次数: 0',
    '错误次数: 0',
    'ease: 2.5',
    '---',
    '',
    '# 拉氏变换的定义与常用变换对',
    '',
    '> [!abstract] 一句话',
    '> 正文内容保持原样不丢失。',
  ].join('\n');

  const { frontmatter } = splitFrontmatterClient(sampleNoteMd);
  const scheduled = scheduleFsrsCard(
    frontmatter,
    '良好',
    new Date('2026-12-08T12:00:00Z'),
    DEFAULT_FSRS_CONFIG,
    '03 拉氏变换的定义与常用变换对'
  );
  assert.equal(scheduled.上次评分, '良好');
  assert.equal(scheduled.复习次数, 1);
  assert.equal(scheduled.错误次数, 0);
  assert.ok(scheduled.熟练度 > 0);
  assert.ok(scheduled.间隔天 >= 1);
  assert.match(scheduled.下次复习, /^\d{4}-\d{2}-\d{2}$/);

  const patchedRaw = patchFrontmatterFields(sampleNoteMd, {
    上次评分: scheduled.上次评分,
    上次复习: scheduled.上次复习,
    下次复习: scheduled.下次复习,
    间隔天: scheduled.间隔天,
    熟练度: scheduled.熟练度,
    复习次数: scheduled.复习次数,
    错误次数: scheduled.错误次数,
    ease: scheduled.ease,
  });

  assert.ok(patchedRaw.includes('tags: [考研自控, 816, 数学模型, 考点]'), 'should preserve tags line');
  assert.ok(patchedRaw.includes('textbook: 杨明§2.1'), 'should preserve textbook line');
  assert.ok(patchedRaw.includes('seq: 3'), 'should preserve seq line');
  assert.ok(patchedRaw.includes('待评分:'), 'should preserve 待评分 line');
  assert.ok(!patchedRaw.includes('错因标签'), 'should not add empty 错因标签 key when omitted');
  assert.ok(patchedRaw.includes('上次评分: 良好'), 'should write updated rating');
  assert.ok(patchedRaw.includes('正文内容保持原样不丢失。'), 'should preserve markdown body');

  const wsText = fs.readFileSync(
    path.join(process.cwd(), 'src', 'components', 'VaultNotesWorkspace.tsx'),
    'utf8'
  );
  assert.ok(wsText.includes('data-testid="note-fsrs-rating-card"'), 'VaultNotesWorkspace should render native rating card');
  assert.ok(wsText.includes('FSRS_RATINGS') && wsText.includes('rateVaultQuestion'), 'VaultNotesWorkspace should wire FSRS ratings to vaultService');
  const ratingCardSection = wsText.slice(wsText.indexOf('data-testid="note-fsrs-rating-card"'));
  assert.ok(!ratingCardSection.slice(0, 3200).includes('bg-stone-900'), 'note rating card should not use solid bg-stone-900 dark boxes');

  const offlineStoreText = fs.readFileSync(
    path.join(process.cwd(), 'src', 'services', 'vaultOfflineStore.ts'),
    'utf8'
  );
  assert.ok(offlineStoreText.includes('db.vaultNotes.put'), 'offline rating should update db.vaultNotes');

  const vaultSvcText = fs.readFileSync(
    path.join(process.cwd(), 'src', 'services', 'vaultService.ts'),
    'utf8'
  );
  assert.ok(
    vaultSvcText.includes('db.vaultNotes.get') && /db\.vaultNotes[\s\S]{0,120}\.put\(/.test(vaultSvcText),
    'online rating should sync db.vaultNotes'
  );
});

test('quick refresh button & offline-safe SW update handling', () => {
  const swText = fs.readFileSync(path.join(process.cwd(), 'public', 'sw.js'), 'utf8');
  assert.ok(swText.includes('SKIP_WAITING') && swText.includes('self.skipWaiting()'), 'sw.js should handle SKIP_WAITING message');

  const appText = fs.readFileSync(path.join(process.cwd(), 'src', 'App.tsx'), 'utf8');
  assert.ok(appText.includes('data-testid="quick-refresh-btn"'), 'App.tsx should render quick-refresh-btn');
  assert.ok(appText.includes('reg.update()'), 'handleQuickRefreshApp should trigger reg.update()');
  assert.ok(appText.includes("type: 'SKIP_WAITING'"), 'handleQuickRefreshApp should promote waiting SW via SKIP_WAITING');
  assert.ok(
    appText.includes("fetch('./index.html'") && appText.includes("cache: 'no-store'"),
    'handleQuickRefreshApp should probe ./index.html before clearing shell cache'
  );
  assert.ok(
    appText.includes("k.startsWith('engprep-offline-')"),
    'handleQuickRefreshApp should clear only engprep-offline- shell caches while preserving offline assets and vault cache'
  );
  assert.ok(appText.includes('window.location.reload()'), 'handleQuickRefreshApp should reload page');
});

test('CET-6 data integrity: zero passage/question swaps, zero leaked questions/analysis, complete matching labels & clean options', () => {
  assert.equal(CET6_PAPERS.length, 23);
  const stop = new Set([
    'the', 'and', 'for', 'that', 'with', 'from', 'this', 'have', 'been', 'were', 'they',
    'their', 'what', 'does', 'author', 'passage', 'according', 'which', 'following', 'about',
    'most', 'more', 'into', 'only', 'than', 'will', 'would', 'could', 'should', 'when',
    'where', 'there', 'these', 'those', 'some', 'many', 'much', 'such', 'also', 'very',
    'just', 'make', 'made', 'being', 'other', 'because', 'through', 'between', 'after',
  ]);
  const kw = (str) => [
    ...new Set(
      (String(str || '').toLowerCase().match(/[a-z]{4,}/g) || []).filter((w) => !stop.has(w))
    ),
  ];
  const overlap = (qSec, pSec) => {
    const ws = kw(
      qSec.questions
        .map((q) => `${q.stem} ${(q.options || []).map((o) => o.text).join(' ')}`)
        .join(' ')
    );
    const pLow = (pSec.paragraphs || []).join(' ').toLowerCase();
    return ws.filter((w) => pLow.includes(w.slice(0, 5))).length / Math.max(1, ws.length);
  };

  const intensive = JSON.parse(
    fs.readFileSync(path.resolve('public/intensive/cet6.json'), 'utf8')
  );

  for (const p of CET6_PAPERS) {
    const r1 = p.sections.find((s) => s.id.endsWith('-reading-1'));
    const r2 = p.sections.find((s) => s.id.endsWith('-reading-2'));
    assert.ok(r1 && r2, `${p.id} missing reading sections`);
    assert.ok(overlap(r1, r1) > overlap(r1, r2), `${p.id} reading-1 passage/question mismatch`);
    assert.ok(overlap(r2, r2) > overlap(r2, r1), `${p.id} reading-2 passage/question mismatch`);

    for (const s of p.sections) {
      if (s.type === 'banked_cloze' || s.type === 'reading_match' || s.type === 'reading_mcq') {
        assert.ok(s.paragraphs.length > 0, `${s.id} empty paragraphs`);
        for (let idx = 0; idx < s.paragraphs.length; idx++) {
          const para = s.paragraphs[idx];
          const noGloss = para.replace(
            /[A-Za-z0-9'\-\s]+["”]?[\(（]\s*[\u4e00-\u9fff·、，；\s/]+[\)）]/g,
            ''
          );
          assert.ok(!/[\u4e00-\u9fff]/.test(noGloss), `${s.id}[${idx}] leaked Chinese text`);
          assert.ok(
            !/\b[A-D]\)\s|\b(?:3[6-9]|4[6-9]|5[0-5])\.\s|Questions?\s+\d+|Directions:|Part\s+IV|Section\s+[ABC]\b|S\s+E\s+N\s+T\s+E\s+N\s+C\s+E/i.test(
              para
            ),
            `${s.id}[${idx}] leaked header or question into passage`
          );
          assert.ok(
            /[.?!。？！"'”’)\]]$/.test(para.trim()),
            `${s.id}[${idx}] truncated sentence ending`
          );
          if (s.type === 'reading_match') {
            assert.ok(
              !/\s(?:\[[A-Z]\]|[A-Z]\))\s/.test(para),
              `${s.id}[${idx}] merged matching label`
            );
          }
        }
        // Check exact intensive key coverage matches splitParagraphIntoSentences
        const iSec = intensive.sections[s.id];
        assert.ok(iSec, `missing intensive section ${s.id}`);
        let expectedKeys = 0;
        for (let pIdx = 0; pIdx < s.paragraphs.length; pIdx++) {
          const sents = splitParagraphIntoSentences(s.paragraphs[pIdx]);
          for (let sIdx = 0; sIdx < sents.length; sIdx++) {
            expectedKeys++;
            assert.ok(
              iSec.notesBySentenceKey[`${pIdx}-${sIdx}`],
              `missing intensive key ${s.id}:${pIdx}-${sIdx}`
            );
          }
        }
        assert.equal(Object.keys(iSec.notesBySentenceKey).length, expectedKeys);
      }

      if (s.type === 'banked_cloze') {
        const joined = s.paragraphs.join('\n');
        for (let n = 26; n <= 35; n++) {
          assert.ok(joined.includes(`[${n}]`), `${s.id} missing blank [${n}]`);
        }
        const wbMap = new Map((s.wordBank || []).map((w) => [w.key, w.text]));
        assert.equal(wbMap.size, 15, `${s.id} expected 15 wordBank entries`);
        for (const q of s.questions) {
          assert.ok(wbMap.has(String(q.answer).trim()), `${s.id} Q${q.number} invalid answer`);
        }
      }

      if (s.type === 'reading_match') {
        const labels = new Set(
          s.paragraphs.map((x) => x.trim().match(/^\[([A-Z])\]\s/)?.[1]).filter(Boolean)
        );
        for (const q of s.questions) {
          assert.ok(
            labels.has(String(q.answer).trim().toUpperCase()),
            `${s.id} Q${q.number} missing paragraph [${q.answer}]`
          );
          assert.ok(!String(q.stem || '').includes('【锚点】'), `${s.id} Q${q.number} stem spoiler`);
        }
      }

      for (const q of s.questions || []) {
        for (const opt of q.options || []) {
          const t = String(opt.text || '');
          assert.ok(
            !/Questions?\s+\d+|Section\s+[ABC]\b|Part\s+IV|Directions:|[\u4e00-\u9fff]|^[A-D]\)\s|\b(?:4[6-9]|5[0-5])\.\s/i.test(
              t
            ) && t.length <= 160,
            `${s.id} Q${q.number} corrupted option: ${t}`
          );
        }
        assert.ok(
          !/Questions?\s+\d+\s+to\s+\d+|Part\s+IV\s+Translation|S\s+E\s+N\s+T\s+E\s+N\s+C\s+E|\n\n[^\n]{0,40}\b(?:3[6-9]|4[0-9]|5[0-5])\.\s+[A-Z]/i.test(
            String(q.analysis || '')
          ),
          `${s.id} Q${q.number} leaked block in analysis`
        );
      }
    }
  }
});

test('review mode allows erasing exam-layer ink, undoing across layers, and deleting margin notes', () => {
  assert.equal(isStrokeVisibleInConfig({ layer: 'exam' }, true, true), true);
  assert.equal(isStrokeVisibleInConfig({ layer: 'exam' }, false, true), false);
  assert.equal(isStrokeVisibleInConfig({ layer: 'review' }, true, true), true);
  assert.equal(isStrokeVisibleInConfig({ layer: 'review' }, true, false), false);

  const examStroke = {
    id: 'exam-stroke-1',
    paperId: 'p1',
    sectionId: 's1',
    anchorId: 'passage-sheet',
    round: 1,
    layer: 'exam',
    tool: 'pen',
    color: '#2563eb',
    size: 3,
    isStraightLine: true,
    points: [
      { x: 0.2, y: 0.3, pressure: 0.5 },
      { x: 0.5, y: 0.3, pressure: 0.5 },
    ],
    createdAt: 1000,
  };
  const scribblePts = [
    { x: 0.22, y: 0.29, pressure: 0.5 },
    { x: 0.34, y: 0.31, pressure: 0.5 },
    { x: 0.24, y: 0.29, pressure: 0.5 },
    { x: 0.36, y: 0.31, pressure: 0.5 },
    { x: 0.25, y: 0.29, pressure: 0.5 },
    { x: 0.37, y: 0.31, pressure: 0.5 },
    { x: 0.26, y: 0.29, pressure: 0.5 },
    { x: 0.38, y: 0.31, pressure: 0.5 },
    { x: 0.27, y: 0.29, pressure: 0.5 },
  ];
  assert.deepEqual(
    findScribbleErasedStrokeIds(scribblePts, [examStroke], true, true, 1000, 1000),
    ['exam-stroke-1'],
    'should scribble-erase exam-layer strokes when exam layer is visible in review mode'
  );
  assert.deepEqual(
    findScribbleErasedStrokeIds(scribblePts, [examStroke], false, true, 1000, 1000),
    [],
    'should respect showExamLayer=false when hidden'
  );

  const overlayText = fs.readFileSync(
    path.join(process.cwd(), 'src', 'components', 'InkAnchorOverlay.tsx'),
    'utf8'
  );
  assert.ok(
    !overlayText.includes('if (s.layer !== currentLayer) continue;'),
    'InkAnchorOverlay should not restrict erasing/lasso to currentLayer only'
  );

  const examWsText = fs.readFileSync(
    path.join(process.cwd(), 'src', 'components', 'ExamWorkspace.tsx'),
    'utf8'
  );
  assert.ok(
    examWsText.includes('data-testid="clear-section-ink-btn"'),
    'ExamWorkspace should expose clear-section-ink-btn'
  );
  assert.ok(
    examWsText.includes('data-testid="delete-margin-note-btn"'),
    'ExamWorkspace should expose delete-margin-note-btn'
  );
  assert.ok(
    !examWsText.includes('.filter((s) => s.layer === activeLayer)'),
    'ExamWorkspace fallback undo should not restrict undo to activeLayer only'
  );
});

test('deep word analysis prompt & normalizer cover all meanings, current meaning, exam points & UI rendering', () => {
  assert.equal(DEEP_WORD_ANALYSIS_VERSION, 2);
  const prompt = buildDeepWordAnalysisPrompt(
    'addressed',
    'address',
    'Governments must address climate inequality.'
  );
  for (const key of [
    'allMeanings',
    'contextMeaning',
    'examPoints',
    'collocations',
    'synonyms',
    'wordFamily',
    'confusables',
  ]) {
    assert.ok(prompt.includes(key), `prompt should request ${key}`);
  }

  const normalized = normalizeDeepWordAnalysis(
    {
      phonetic: 'US /əˈdres/',
      contextMeaning: 'v. 处理，解决，应对',
      sentenceTranslation: '各国政府必须解决气候不平等问题。',
      isPolysemy: true,
      polysemyNote: '熟义：地址/演讲 → 考义：v. 设法解决',
      allMeanings: [
        { pos: 'v.', defs: ['处理，设法解决', '向……发表演说', '写姓名地址'], isCurrent: true },
        { pos: 'n.', defs: ['地址，住址', '演讲，致辞'], isCurrent: false },
      ],
      examPoints: ['阅读高频熟词僻义：address a problem = solve/tackle', '写作升级表达替换 solve'],
      grammarAndUsage: '及物动词直接接问题/挑战作宾语',
      collocations: [{ phrase: 'address the issue', meaning: '解决该问题' }],
      synonyms: ['tackle (处理)', 'cope with (应对)'],
      wordFamily: ['addressable (adj. 可处理的)'],
      confusables: [{ word: 'redress', meaning: 'v. 纠正，补偿', diff: '侧重纠正不公或过错' }],
      pitfalls: '不要机械译成“演讲”或“写地址”',
    },
    {
      cacheKey: 'v2::address::abc',
      word: 'addressed',
      lemma: 'address',
      sentence: 'Governments must address climate inequality.',
    }
  );
  assert.equal(normalized.schemaVersion, 2);
  assert.equal(normalized.allMeanings?.length, 2);
  assert.equal(normalized.allMeanings?.[0]?.isCurrent, true);
  assert.equal(normalized.examPoints?.length, 2);
  assert.equal(normalized.collocations?.[0]?.phrase, 'address the issue');
  assert.equal(normalized.synonyms?.length, 2);
  assert.equal(normalized.wordFamily?.length, 1);
  assert.equal(normalized.confusables?.[0]?.word, 'redress');

  const partial = normalizeDeepWordAnalysis(
    { contextMeaning: 'n. 测试', allMeanings: 'invalid', examPoints: '考点A；考点B' },
    { cacheKey: 'v2::x::y', word: 'x', lemma: 'x', sentence: 'x' }
  );
  assert.equal(partial.schemaVersion, 2);
  assert.deepEqual(partial.examPoints, ['考点A', '考点B']);
  assert.equal(partial.allMeanings, undefined);

  const popoverText = fs.readFileSync(
    path.join(process.cwd(), 'src', 'components', 'WordDetailPopover.tsx'),
    'utf8'
  );
  assert.ok(popoverText.includes('data-testid="ai-all-meanings"'));
  assert.ok(popoverText.includes('data-testid="ai-exam-points"'));
  assert.ok(popoverText.includes('data-testid="ai-word-refresh-btn"'));

  const dsText = fs.readFileSync(
    path.join(process.cwd(), 'src', 'services', 'deepseekService.ts'),
    'utf8'
  );
  assert.ok(dsText.includes('v${DEEP_WORD_ANALYSIS_VERSION}::'));
});

test('politics Vault notes (56 files), 298 MCQs (118 Core Case real + 180 core), grading, mock exam, FSRS & importer invariants', async () => {
  const vaultRoot = getVaultRoot();
  const politicsRoot = path.join(vaultRoot, '考研政治');
  assert.ok(fs.existsSync(politicsRoot), '考研政治 vault directory must exist');

  // Walk all .md files under 考研政治
  const mdFiles = [];
  const walkMd = (dir) => {
    for (const ent of fs.readdirSync(dir, { withFileTypes: true })) {
      const full = path.join(dir, ent.name);
      if (ent.isDirectory()) walkMd(full);
      else if (ent.isFile() && ent.name.endsWith('.md')) mdFiles.push(full);
    }
  };
  walkMd(politicsRoot);
  assert.equal(mdFiles.length, 56, `expected 56 politics Vault lecture files, got ${mdFiles.length}`);

  const watermarkRe = /(研大|1931637|萌兔|酷酷学|KUKU|送草稿纸|线上快印|包邮到家|5分\/张)/;
  let chapterFilesChecked = 0;
  for (const abs of mdFiles) {
    const raw = fs.readFileSync(abs, 'utf8');
    assert.ok(raw.includes('上次评分:'), `${abs} missing FSRS 上次评分`);
    assert.ok(raw.includes('熟练度:'), `${abs} missing FSRS 熟练度`);
    assert.ok(raw.includes('复习次数:'), `${abs} missing FSRS 复习次数`);
    assert.ok(!watermarkRe.test(raw), `${abs} leaked PDF watermark/ad text`);
    const cards = extractNoteFlashcards(raw);
    assert.ok(cards.length >= 2, `${abs} should yield >= 2 flashcards, got ${cards.length}`);
    const relPosix = path.relative(vaultRoot, abs).replace(/\\/g, '/');
    if (/^考研政治\/0[1-5]-/.test(relPosix)) {
      chapterFilesChecked++;
      assert.ok(/###\s*考点\d+/.test(raw), `${abs} missing ### 考点N section heading`);
    }
  }
  assert.equal(chapterFilesChecked, 53);

  assert.equal(
    classifySubject('考研政治/01-马克思主义基本原理/01-导论-马克思主义是关于无产阶级和人类解放的科学.md'),
    'politics'
  );
  const tree = await buildNotesTree('politics');
  const treeFiles = [];
  const walkTree = (nodes) => {
    for (const n of nodes) {
      if (n.kind === 'file') treeFiles.push(n);
      else if (n.children) walkTree(n.children);
    }
  };
  walkTree(tree);
  assert.equal(treeFiles.length, mdFiles.length);

  // Verify 298 built-in MCQs (118 Core Case authentic past exam + 180 core curated)
  assert.equal(BUILTIN_POLITICS_QUESTIONS.length, BUILTIN_POLITICS_COUNT);
  assert.equal(BUILTIN_POLITICS_COUNT, 298);
  const realCount = BUILTIN_POLITICS_QUESTIONS.filter((q) => q.source.includes('核心考案')).length;
  assert.equal(realCount, 118);

  const seenIds = new Set();
  const seenStemPrefixes = new Map();
  let singleCount = 0;
  let multiCount = 0;
  const modCounts = new Map();
  for (const q of BUILTIN_POLITICS_QUESTIONS) {
    assert.ok(!seenIds.has(q.id), `duplicate politics question id: ${q.id}`);
    seenIds.add(q.id);
    const stemNorm = q.stem.replace(/[\s（）()，。、“”"：；？]/g, '').slice(0, 28);
    assert.ok(
      !seenStemPrefixes.has(stemNorm),
      `duplicate politics stem prefix on ${q.id} vs ${seenStemPrefixes.get(stemNorm)}: ${stemNorm}`
    );
    seenStemPrefixes.set(stemNorm, q.id);
    assert.ok(q.stem.trim().length > 5, `empty stem on ${q.id}`);
    assert.ok(q.options.A && q.options.B && q.options.C && q.options.D, `missing A-D on ${q.id}`);
    assert.ok(q.analysis.trim().length > 10, `empty analysis on ${q.id}`);
    if (q.kind === 'single') {
      singleCount++;
      assert.equal(q.answer.length, 1, `single ${q.id} answer must have length 1`);
    } else {
      multiCount++;
      assert.ok(q.answer.length >= 2 && q.answer.length <= 4, `multi ${q.id} invalid answer length`);
    }
    const targetAbs = path.join(vaultRoot, ...q.linkedNoteRel.split('/'));
    assert.ok(fs.existsSync(targetAbs), `${q.id} linkedNoteRel missing on disk: ${q.linkedNoteRel}`);
    modCounts.set(q.module, (modCounts.get(q.module) || 0) + 1);
  }
  assert.ok(singleCount >= 120 && multiCount >= 150, `unexpected single/multi split: ${singleCount}/${multiCount}`);
  for (const mod of ['马原', '毛中特', '习思想', '史纲', '思法']) {
    assert.ok((modCounts.get(mod) || 0) >= 39, `module ${mod} should have >= 39 questions`);
  }

  // Strict grading rules
  const sampleSingle = BUILTIN_POLITICS_QUESTIONS.find((q) => q.kind === 'single');
  const sampleMulti = BUILTIN_POLITICS_QUESTIONS.find((q) => q.kind === 'multi' && q.answer.length >= 2);
  assert.ok(sampleSingle && sampleMulti);
  const gSingleOk = gradePoliticsQuestion(sampleSingle, sampleSingle.answer);
  assert.equal(gSingleOk.correct, true);
  assert.equal(gSingleOk.score, 1);

  const partial = sampleMulti.answer.slice(0, 1);
  const gMultiPartial = gradePoliticsQuestion(sampleMulti, partial);
  assert.equal(gMultiPartial.correct, false);
  assert.equal(gMultiPartial.score, 0);
  assert.equal(gMultiPartial.missedOptions.length, sampleMulti.answer.length - 1);

  const wrongOpt = ['A', 'B', 'C', 'D'].find((x) => !sampleMulti.answer.includes(x));
  if (wrongOpt) {
    const gMultiExtra = gradePoliticsQuestion(sampleMulti, [...sampleMulti.answer, wrongOpt]);
    assert.equal(gMultiExtra.correct, false);
    assert.equal(gMultiExtra.score, 0);
    assert.deepEqual(gMultiExtra.extraOptions, [wrongOpt]);
  }
  const gMultiOk = gradePoliticsQuestion(sampleMulti, sampleMulti.answer);
  assert.equal(gMultiOk.correct, true);
  assert.equal(gMultiOk.score, 2);

  // 50-point mock exam assembly
  const mock = buildPoliticsMockExam(BUILTIN_POLITICS_QUESTIONS, 42);
  assert.equal(mock.singleCount, 16);
  assert.equal(mock.multiCount, 17);
  assert.equal(mock.questions.length, 33);
  assert.equal(mock.maxScore, 50);
  assert.equal(new Set(mock.questions.map((q) => q.id)).size, 33);

  // FSRS & stats
  const fixedDate = new Date('2026-12-08T08:00:00Z');
  const rec1 = applyPoliticsRating(undefined, sampleMulti.id, sampleMulti.answer, true, '良好', [], fixedDate);
  assert.equal(rec1.reps, 1);
  assert.equal(rec1.attempts, 1);
  assert.equal(rec1.correctCount, 1);
  assert.ok(rec1.nextReview >= '2026-12-08');
  const progressMap = new Map([[rec1.questionId, rec1]]);
  const stats = computePoliticsStats(BUILTIN_POLITICS_QUESTIONS, progressMap, '2026-12-08');
  assert.equal(stats.total, 298);
  assert.equal(stats.attempted, 1);
  assert.equal(stats.overallAcc, 100);

  // External importer (JSON, CSV, Text)
  const textBank = [
    '1. [多选] 下列关于实践与认识关系正确的有',
    'A. 实践是认识的来源',
    'B. 实践是认识的动力',
    'C. 实践是检验真理的唯一标准',
    'D. 认识决定实践',
    '答案：ABC',
    '解析：实践决定认识，D选项颠倒主次。',
  ].join('\n');
  const impText = parseImportedPoliticsQuestions(textBank, '马原', '肖1000');
  assert.equal(impText.questions.length, 1);
  assert.equal(impText.questions[0].kind, 'multi');
  assert.deepEqual(impText.questions[0].answer, ['A', 'B', 'C']);

  const csvBank = [
    'module,chapter,kind,stem,A,B,C,D,answer,analysis',
    '史纲,第三章,single,"辛亥革命爆发于哪一年？","1905","1911","1919","1921",B,"1911年10月10日武昌起义"',
  ].join('\n');
  const impCsv = parseImportedPoliticsQuestions(csvBank, '史纲');
  assert.equal(impCsv.questions.length, 1);
  assert.deepEqual(impCsv.questions[0].answer, ['B']);

  // Test splitTableRowSafe handles both [[target|alias]] and escaped [[target\|alias]]
  assert.deepEqual(
    splitTableRowSafe('| [[01-导论|导论]] | [[02-章\\|第二章]] | 普通列 |'),
    ['[[01-导论|导论]]', '[[02-章|第二章]]', '普通列']
  );

  // Zero print-book boilerplate in Politics Vault notes
  for (const mf of mdFiles) {
    const rawMd = fs.readFileSync(mf, 'utf8');
    assert.ok(!/优题库|课后作业/.test(rawMd), `unexpected print-book boilerplate in ${path.basename(mf)}`);
  }

  // Bundle isolation & VaultNotesWorkspace Politics routing checks
  const hubSrc = fs.readFileSync(path.join(process.cwd(), 'src', 'components', 'SubjectHubPage.tsx'), 'utf8');
  const appSrc = fs.readFileSync(path.join(process.cwd(), 'src', 'App.tsx'), 'utf8');
  const notesSrc = fs.readFileSync(path.join(process.cwd(), 'src', 'components', 'VaultNotesWorkspace.tsx'), 'utf8');
  assert.ok(!hubSrc.includes('politicsQuestions'));
  assert.ok(!hubSrc.includes('politicsHelpers'), 'SubjectHubPage must not statically import politicsHelpers');
  assert.ok(!appSrc.includes('politicsQuestions'));
  assert.ok(notesSrc.includes("'考研政治::核心考案笔记'"), 'VaultNotesWorkspace missing Politics Anki deck name');
  assert.ok(
    notesSrc.includes("subject === 'politics'") && notesSrc.includes('saveLastStudyContext'),
    'VaultNotesWorkspace must preserve politics in LastStudyContext'
  );
});

test('concept review mode: pure query/stats parity, exclusion, priority sort & incremental FSRS rating refresh', async () => {
  const todayIso = new Date().toISOString().slice(0, 10);
  const yesterdayIso = new Date(Date.now() - 86400000).toISOString().slice(0, 10);
  const nextWeekIso = new Date(Date.now() + 7 * 86400000).toISOString().slice(0, 10);

  const mkNote = (rel, subject, fm = {}) => ({
    rel,
    title: path.posix.basename(rel, '.md'),
    subject,
    sp: 10,
    tags: [],
    frontmatter: fm,
    content: '# test',
    raw: '# test',
    updatedAt: Date.now(),
  });

  const sampleNotes = [
    mkNote('考研数学/01-极限/考点-未学新考点.md', 'math', {
      上次评分: '未做',
      复习次数: 0,
      熟练度: 0,
      错误次数: 0,
    }),
    mkNote('考研数学/01-极限/考点-今日到期.md', 'math', {
      上次评分: '良好',
      上次复习: yesterdayIso,
      下次复习: todayIso,
      复习次数: 2,
      熟练度: 65,
      错误次数: 0,
    }),
    mkNote('考研数学/01-极限/考点-历史逾期.md', 'math', {
      上次评分: '困难',
      上次复习: yesterdayIso,
      下次复习: yesterdayIso,
      复习次数: 2,
      熟练度: 40,
      错误次数: 1,
    }),
    mkNote('考研数学/01-极限/考点-仅错未到期.md', 'math', {
      上次评分: '忘了',
      上次复习: todayIso,
      下次复习: nextWeekIso,
      复习次数: 3,
      熟练度: 30,
      错误次数: 2,
    }),
    mkNote('考研数学/01-极限/考点-已排未来.md', 'math', {
      上次评分: '简单',
      上次复习: todayIso,
      下次复习: nextWeekIso,
      复习次数: 4,
      熟练度: 100,
      错误次数: 0,
    }),
    mkNote('考研数学/01-极限/01 总览无FSRS.md', 'math', { tags: ['总览'] }),
    mkNote('考研复习/_备份-归档幽灵页-20261101/幽灵.md', 'other', {
      上次评分: '困难',
      下次复习: yesterdayIso,
      复习次数: 1,
    }),
    mkNote('考研政治/01-马原/01-导论.md', 'politics', {
      上次评分: '未做',
      复习次数: 0,
      熟练度: 0,
    }),
    mkNote('离散数学/01-命题逻辑-考点精讲.md', 'other', {
      上次评分: '未做',
      复习次数: 0,
      熟练度: 0,
    }),
  ];

  // Queue excludes future-scheduled non-wrong notes, non-FSRS notes, and _备份 ghost notes
  const mathQueue = queryReviewNotesFromData(sampleNotes, { subject: 'math', status: 'queue' });
  assert.equal(mathQueue.counts.total, 5);
  assert.equal(mathQueue.counts.started, 4);
  assert.equal(mathQueue.counts.due, 2);
  assert.equal(mathQueue.counts.overdue, 1);
  assert.equal(mathQueue.counts.wrong, 2);
  assert.equal(mathQueue.counts.queue, 3);
  assert.equal(mathQueue.counts.unstarted, 1);
  assert.deepEqual(
    mathQueue.items.map((x) => x.title),
    ['考点-历史逾期', '考点-今日到期', '考点-仅错未到期']
  );

  // _备份 ghost note must be excluded even under all
  const allNotes = queryReviewNotesFromData(sampleNotes, { subject: 'all', status: 'all' });
  assert.ok(!allNotes.items.some((x) => x.rel.includes('_备份')));
  assert.ok(allNotes.items.some((x) => x.subject === 'politics'));
  assert.ok(allNotes.items.some((x) => x.rel.startsWith('离散数学/')));

  // Offline stats includes conceptSummary and subjectBreakdown concept counts
  const sampleStats = computeStatsFromData(sampleNotes, [], 'all');
  assert.equal(sampleStats.conceptSummary?.dueToday, 2);
  assert.equal(sampleStats.subjectBreakdown.math.notesDue, 2);
  assert.equal(sampleStats.subjectBreakdown.politics?.notesFsrs, 1);
  assert.equal(sampleStats.subjectBreakdown.other.notesFsrs, 1);

  // Server queryVaultReviewNotes vs offline queryReviewNotesFromData parity on real Vault
  const [bundle, serverMathQueue, serverPolUnstarted, serverAllStats] = await Promise.all([
    exportVaultOfflineBundle(),
    queryVaultReviewNotes({ subject: 'math', status: 'queue', limit: 300 }),
    queryVaultReviewNotes({ subject: 'politics', status: 'unstarted', limit: 100 }),
    computeVaultSubjectStats('all'),
  ]);
  assert.equal(serverMathQueue.ok, true);
  assert.ok(serverMathQueue.counts.total > 500, 'real math vault should have >500 FSRS concept notes');
  assert.ok(serverMathQueue.items.length > 0, 'real math vault should have due/wrong concept notes');
  assert.ok(
    !serverMathQueue.items.some((it) => it.rel.includes('_备份') || it.rel.includes('_归档')),
    'concept review queue must exclude _备份 / _归档 files'
  );
  assert.ok(serverPolUnstarted.items.length >= 50, 'politics unstarted concepts should cover core case notes');
  assert.ok((serverAllStats.conceptSummary?.total || 0) > 800);

  const clientNotes = bundle.notes.map((n) => ({ ...n, updatedAt: Date.now() }));
  const offlineMathQueue = queryReviewNotesFromData(clientNotes, { subject: 'math', status: 'queue', limit: 300 });
  assert.equal(offlineMathQueue.total, serverMathQueue.total);
  assert.equal(offlineMathQueue.counts.due, serverMathQueue.counts.due);

  // Isolated temp vault incremental cache refresh test on rateVaultQuestion
  const os = await import('node:os');
  const tmpVault = fs.mkdtempSync(path.join(os.tmpdir(), 'engprep-concept-review-'));
  const prevKbRoot = process.env.KB_VAULT_ROOT;
  try {
    const relNote = '考研数学/01-测试/考点-增量刷新验证.md';
    const absNote = path.join(tmpVault, ...relNote.split('/'));
    fs.mkdirSync(path.dirname(absNote), { recursive: true });
    fs.writeFileSync(
      absNote,
      [
        '---',
        'tags: [考研数学, 核心考点]',
        '上次评分: 未做',
        '上次复习: ',
        '下次复习: ',
        '间隔天: 0',
        '熟练度: 0',
        '复习次数: 0',
        '错误次数: 0',
        'ease: 2.5',
        '---',
        '',
        '# 考点-增量刷新验证',
        '',
        '内容正文',
      ].join('\n'),
      'utf8'
    );
    process.env.KB_VAULT_ROOT = tmpVault;
    await getVaultIndex(true);

    const before = await queryVaultReviewNotes({ subject: 'math', status: 'unstarted' });
    assert.equal(before.items.length, 1);
    assert.equal(before.items[0].reps, 0);

    // Rate "忘了" -> reps becomes 1, errors becomes 1 -> immediately appears in queue without rescan!
    const rateRes = await rateVaultQuestion(relNote, '忘了', ['概念混淆']);
    assert.equal(rateRes.ok, true);

    const after = await queryVaultReviewNotes({ subject: 'math', status: 'queue' });
    assert.equal(after.counts.unstarted, 0);
    assert.equal(after.items.length, 1);
    assert.equal(after.items[0].reps, 1);
    assert.equal(after.items[0].errors, 1);
    assert.deepEqual(after.items[0].errorTags, ['概念混淆']);
  } finally {
    if (prevKbRoot === undefined) delete process.env.KB_VAULT_ROOT;
    else process.env.KB_VAULT_ROOT = prevKbRoot;
    await getVaultIndex(true);
    fs.rmSync(tmpVault, { recursive: true, force: true });
  }
});
