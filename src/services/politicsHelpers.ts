import { BUILTIN_POLITICS_COUNT } from '../config/politicsMeta';
import {
  DEFAULT_FSRS_CONFIG,
  scheduleFsrsCard,
  type FsrsRating,
} from './fsrsScheduler';

export type PoliticsModule = '马原' | '毛中特' | '习思想' | '史纲' | '思法' | '时政';
export type PoliticsQuestionKind = 'single' | 'multi';
export type OptionLetter = 'A' | 'B' | 'C' | 'D';

export const POLITICS_MODULES: PoliticsModule[] = ['马原', '毛中特', '习思想', '史纲', '思法', '时政'];
export const POLITICS_CORE_MODULES: PoliticsModule[] = ['马原', '毛中特', '习思想', '史纲', '思法'];
export const OPTION_LETTERS: OptionLetter[] = ['A', 'B', 'C', 'D'];
export { BUILTIN_POLITICS_COUNT };

export interface PoliticsQuestion {
  id: string;
  module: PoliticsModule;
  chapter: string;
  kind: PoliticsQuestionKind;
  source: string;
  stem: string;
  options: { A: string; B: string; C: string; D: string };
  answer: OptionLetter[];
  analysis: string;
  linkedNoteRel: string;
  tags?: string[];
  isCustom?: boolean;
}

export interface PoliticsProgressRecord {
  questionId: string;
  lastSelected: OptionLetter[];
  lastCorrect: boolean;
  attempts: number;
  correctCount: number;
  wrongCount: number;
  lastRating: string;
  lastReview: string;
  nextReview: string;
  intervalDays: number;
  proficiency: number;
  reps: number;
  errors: number;
  ease: number;
  errorTags: string[];
  note?: string;
  updatedAt: number;
}

export interface PoliticsGradeResult {
  correct: boolean;
  score: number;
  maxScore: number;
  selected: OptionLetter[];
  answer: OptionLetter[];
  missedOptions: OptionLetter[];
  extraOptions: OptionLetter[];
}

export function normalizeOptionSelection(letters: Iterable<string>): OptionLetter[] {
  const valid = new Set<OptionLetter>();
  for (const ch of letters) {
    const up = String(ch || '').trim().toUpperCase();
    if (up === 'A' || up === 'B' || up === 'C' || up === 'D') {
      valid.add(up);
    }
  }
  return OPTION_LETTERS.filter((k) => valid.has(k));
}

export function gradePoliticsQuestion(
  question: Pick<PoliticsQuestion, 'kind' | 'answer'>,
  selectedInput: Iterable<string>
): PoliticsGradeResult {
  const answer = normalizeOptionSelection(question.answer);
  const selected = normalizeOptionSelection(selectedInput);
  const answerSet = new Set(answer);
  const selectedSet = new Set(selected);

  const missedOptions = answer.filter((k) => !selectedSet.has(k));
  const extraOptions = selected.filter((k) => !answerSet.has(k));
  const correct =
    selected.length > 0 &&
    missedOptions.length === 0 &&
    extraOptions.length === 0;

  const maxScore = question.kind === 'multi' ? 2 : 1;
  return {
    correct,
    score: correct ? maxScore : 0,
    maxScore,
    selected,
    answer,
    missedOptions,
    extraOptions,
  };
}

export function applyPoliticsRating(
  existing: PoliticsProgressRecord | undefined,
  questionId: string,
  selected: OptionLetter[],
  isCorrect: boolean,
  rating: FsrsRating,
  errorTags?: string[],
  now: Date = new Date()
): PoliticsProgressRecord {
  const prevFm: Record<string, unknown> = existing
    ? {
        上次评分: existing.lastRating,
        上次复习: existing.lastReview,
        下次复习: existing.nextReview,
        间隔天: existing.intervalDays,
        熟练度: existing.proficiency,
        复习次数: existing.reps,
        错误次数: existing.errors,
        ease: existing.ease,
      }
    : {};

  // FSRS-5 same-day guard only suppresses repeat reviews when last review matches today;
  // for newly wrong answers (`忘了`), `scheduleFsrsCard` resets stability cleanly.
  const scheduled = scheduleFsrsCard(prevFm, rating, now, DEFAULT_FSRS_CONFIG, questionId);

  return {
    questionId,
    lastSelected: normalizeOptionSelection(selected),
    lastCorrect: isCorrect,
    attempts: (existing?.attempts || 0) + 1,
    correctCount: (existing?.correctCount || 0) + (isCorrect ? 1 : 0),
    wrongCount: (existing?.wrongCount || 0) + (isCorrect ? 0 : 1),
    lastRating: scheduled.上次评分,
    lastReview: scheduled.上次复习,
    nextReview: scheduled.下次复习,
    intervalDays: scheduled.间隔天,
    proficiency: scheduled.熟练度,
    reps: scheduled.复习次数,
    errors: scheduled.错误次数,
    ease: scheduled.ease,
    errorTags: errorTags !== undefined ? errorTags : existing?.errorTags || [],
    note: existing?.note,
    updatedAt: now.getTime(),
  };
}

function seededShuffle<T>(arr: T[], seed: number): T[] {
  const out = [...arr];
  let s = (Math.abs(Math.floor(seed)) || 1) % 2147483647;
  if (s <= 0) s = 1;
  for (let i = out.length - 1; i > 0; i--) {
    s = (s * 48271) % 2147483647;
    const j = s % (i + 1);
    const tmp = out[i];
    out[i] = out[j];
    out[j] = tmp;
  }
  return out;
}

export interface PoliticsMockExamPaper {
  questions: PoliticsQuestion[];
  singleCount: number;
  multiCount: number;
  maxScore: number;
}

/**
 * Builds an authentic 50-point Kaoyan Politics objective mock exam:
 * 16 single-choice (1pt each = 16) + 17 multi-choice (2pts each = 34) = 33 questions, 50 points.
 */
export function buildPoliticsMockExam(
  questions: PoliticsQuestion[],
  seed: number = Date.now()
): PoliticsMockExamPaper {
  const singleTargets: Array<[PoliticsModule, number]> = [
    ['马原', 4],
    ['毛中特', 2],
    ['习思想', 4],
    ['史纲', 3],
    ['思法', 3],
  ];
  const multiTargets: Array<[PoliticsModule, number]> = [
    ['马原', 5],
    ['毛中特', 2],
    ['习思想', 4],
    ['史纲', 3],
    ['思法', 3],
  ];

  const pickByQuota = (kind: PoliticsQuestionKind, targets: Array<[PoliticsModule, number]>, totalWant: number) => {
    const pool = seededShuffle(
      questions.filter((q) => q.kind === kind),
      seed + (kind === 'single' ? 17 : 53)
    );
    const picked: PoliticsQuestion[] = [];
    const usedIds = new Set<string>();

    for (const [mod, count] of targets) {
      let taken = 0;
      for (const q of pool) {
        if (taken >= count) break;
        if (q.module === mod && !usedIds.has(q.id)) {
          picked.push(q);
          usedIds.add(q.id);
          taken++;
        }
      }
    }

    for (const q of pool) {
      if (picked.length >= totalWant) break;
      if (!usedIds.has(q.id)) {
        picked.push(q);
        usedIds.add(q.id);
      }
    }
    return picked;
  };

  const singles = pickByQuota('single', singleTargets, 16);
  const multis = pickByQuota('multi', multiTargets, 17);
  const combined = [...singles, ...multis];

  return {
    questions: combined,
    singleCount: singles.length,
    multiCount: multis.length,
    maxScore: singles.length + multis.length * 2,
  };
}

export interface PoliticsModuleStats {
  module: PoliticsModule;
  total: number;
  attempted: number;
  mastered: number;
  due: number;
  wrong: number;
  accuracy: number;
}

export interface PoliticsChapterWeakness {
  module: PoliticsModule;
  chapter: string;
  linkedNoteRel: string;
  total: number;
  attempted: number;
  wrong: number;
  due: number;
  accuracy: number;
}

export interface PoliticsOverallStats {
  total: number;
  attempted: number;
  mastered: number;
  due: number;
  wrong: number;
  overallAcc: number;
  singleTotal: number;
  singleAttempted: number;
  singleAcc: number;
  multiTotal: number;
  multiAttempted: number;
  multiAcc: number;
  byModule: PoliticsModuleStats[];
  weakChapters: PoliticsChapterWeakness[];
}

export function computePoliticsStats(
  questions: PoliticsQuestion[],
  progressMap: Map<string, PoliticsProgressRecord>,
  todayIso: string = new Date().toISOString().slice(0, 10)
): PoliticsOverallStats {
  let attempted = 0;
  let mastered = 0;
  let due = 0;
  let wrong = 0;
  let totalAttemptCalls = 0;
  let totalCorrectCalls = 0;

  let singleTotal = 0;
  let singleAttempted = 0;
  let singleAttemptCalls = 0;
  let singleCorrectCalls = 0;

  let multiTotal = 0;
  let multiAttempted = 0;
  let multiAttemptCalls = 0;
  let multiCorrectCalls = 0;

  const modMap = new Map<
    PoliticsModule,
    { total: number; attempted: number; mastered: number; due: number; wrong: number; calls: number; okCalls: number }
  >();
  for (const m of POLITICS_MODULES) {
    modMap.set(m, { total: 0, attempted: 0, mastered: 0, due: 0, wrong: 0, calls: 0, okCalls: 0 });
  }

  const chapMap = new Map<
    string,
    {
      module: PoliticsModule;
      chapter: string;
      linkedNoteRel: string;
      total: number;
      attempted: number;
      wrong: number;
      due: number;
      calls: number;
      okCalls: number;
    }
  >();

  for (const q of questions) {
    const p = progressMap.get(q.id);
    const isAttempted = Boolean(p && p.attempts > 0);
    const isMastered = Boolean(p && p.reps > 0 && (p.proficiency >= 80 || p.lastRating === '完全理解'));
    const isDue = Boolean(p && p.reps > 0 && p.nextReview && p.nextReview <= todayIso);
    const isWrong = Boolean(p && (p.wrongCount > 0 && !p.lastCorrect));

    if (q.kind === 'single') singleTotal++;
    else multiTotal++;

    if (isAttempted && p) {
      attempted++;
      totalAttemptCalls += p.attempts;
      totalCorrectCalls += p.correctCount;
      if (q.kind === 'single') {
        singleAttempted++;
        singleAttemptCalls += p.attempts;
        singleCorrectCalls += p.correctCount;
      } else {
        multiAttempted++;
        multiAttemptCalls += p.attempts;
        multiCorrectCalls += p.correctCount;
      }
    }
    if (isMastered) mastered++;
    if (isDue) due++;
    if (isWrong) wrong++;

    const modEntry = modMap.get(q.module) || {
      total: 0,
      attempted: 0,
      mastered: 0,
      due: 0,
      wrong: 0,
      calls: 0,
      okCalls: 0,
    };
    modEntry.total++;
    if (isAttempted && p) {
      modEntry.attempted++;
      modEntry.calls += p.attempts;
      modEntry.okCalls += p.correctCount;
    }
    if (isMastered) modEntry.mastered++;
    if (isDue) modEntry.due++;
    if (isWrong) modEntry.wrong++;
    modMap.set(q.module, modEntry);

    const chapKey = `${q.module}::${q.chapter}`;
    const chEntry = chapMap.get(chapKey) || {
      module: q.module,
      chapter: q.chapter,
      linkedNoteRel: q.linkedNoteRel,
      total: 0,
      attempted: 0,
      wrong: 0,
      due: 0,
      calls: 0,
      okCalls: 0,
    };
    chEntry.total++;
    if (isAttempted && p) {
      chEntry.attempted++;
      chEntry.calls += p.attempts;
      chEntry.okCalls += p.correctCount;
    }
    if (isWrong) chEntry.wrong++;
    if (isDue) chEntry.due++;
    chapMap.set(chapKey, chEntry);
  }

  const byModule: PoliticsModuleStats[] = POLITICS_MODULES.map((mod) => {
    const v = modMap.get(mod)!;
    return {
      module: mod,
      total: v.total,
      attempted: v.attempted,
      mastered: v.mastered,
      due: v.due,
      wrong: v.wrong,
      accuracy: v.calls > 0 ? Math.round((v.okCalls / v.calls) * 100) : 0,
    };
  });

  const weakChapters: PoliticsChapterWeakness[] = Array.from(chapMap.values())
    .filter((c) => c.attempted > 0)
    .map((c) => ({
      module: c.module,
      chapter: c.chapter,
      linkedNoteRel: c.linkedNoteRel,
      total: c.total,
      attempted: c.attempted,
      wrong: c.wrong,
      due: c.due,
      accuracy: c.calls > 0 ? Math.round((c.okCalls / c.calls) * 100) : 0,
    }))
    .sort((a, b) => {
      if (b.wrong !== a.wrong) return b.wrong - a.wrong;
      return a.accuracy - b.accuracy;
    })
    .slice(0, 10);

  return {
    total: questions.length,
    attempted,
    mastered,
    due,
    wrong,
    overallAcc: totalAttemptCalls > 0 ? Math.round((totalCorrectCalls / totalAttemptCalls) * 100) : 0,
    singleTotal,
    singleAttempted,
    singleAcc: singleAttemptCalls > 0 ? Math.round((singleCorrectCalls / singleAttemptCalls) * 100) : 0,
    multiTotal,
    multiAttempted,
    multiAcc: multiAttemptCalls > 0 ? Math.round((multiCorrectCalls / multiAttemptCalls) * 100) : 0,
    byModule,
    weakChapters,
  };
}

function normalizeModuleName(raw: unknown, fallback: PoliticsModule): PoliticsModule {
  const s = String(raw || '').trim();
  if (s.includes('马原') || s.includes('马克思')) return '马原';
  if (s.includes('毛中特') || s.includes('毛泽东')) return '毛中特';
  if (s.includes('习思想') || s.includes('习近平') || s.includes('新思想')) return '习思想';
  if (s.includes('史纲') || s.includes('近现代史')) return '史纲';
  if (s.includes('思法') || s.includes('思修') || s.includes('道德') || s.includes('法治')) return '思法';
  if (s.includes('时政') || s.includes('当代')) return '时政';
  return fallback;
}

function defaultNoteRelForModule(mod: PoliticsModule): string {
  switch (mod) {
    case '马原':
      return '考研政治/01-马克思主义基本原理/01-导论-马克思主义是关于无产阶级和人类解放的科学.md';
    case '毛中特':
      return '考研政治/02-毛中特/01-导论-马克思主义中国化时代化的历史进程与理论成果.md';
    case '习思想':
      return '考研政治/03-习思想/01-导论-习近平新时代中国特色社会主义思想概论.md';
    case '史纲':
      return '考研政治/04-中国近现代史纲要/01-第一章-进入近代后中华民族的磨难与抗争.md';
    case '思法':
      return '考研政治/05-思想道德与法治/01-绪论-担当复兴大任成就时代新人.md';
    case '时政':
      return '考研政治/06-当代与时政/02-28考研（2027年度）时政热点与重要会议追踪清单.md';
  }
}

function parseAnswerField(rawAns: unknown): OptionLetter[] {
  if (Array.isArray(rawAns)) {
    return normalizeOptionSelection(rawAns.map(String));
  }
  const s = String(rawAns || '').toUpperCase();
  return normalizeOptionSelection(s.split(''));
}

function parseCsvRow(line: string): string[] {
  const cells: string[] = [];
  let cur = '';
  let inQuotes = false;
  for (let i = 0; i < line.length; i++) {
    const ch = line[i];
    if (ch === '"') {
      if (inQuotes && line[i + 1] === '"') {
        cur += '"';
        i++;
      } else {
        inQuotes = !inQuotes;
      }
    } else if (ch === ',' && !inQuotes) {
      cells.push(cur.trim());
      cur = '';
    } else {
      cur += ch;
    }
  }
  cells.push(cur.trim());
  return cells;
}

/**
 * Parses imported external Politics MCQ banks (JSON array, CSV, or structured plain text)
 * so users can import肖1000题 / 模拟卷选择题 in one click.
 */
export function parseImportedPoliticsQuestions(
  rawText: string,
  defaultModule: PoliticsModule = '马原',
  sourceLabel = '自定义导入题库'
): { questions: PoliticsQuestion[]; warnings: string[] } {
  const text = String(rawText || '').trim();
  const warnings: string[] = [];
  const questions: PoliticsQuestion[] = [];
  if (!text) return { questions, warnings: ['导入内容为空'] };

  const stamp = Date.now().toString(36);

  // 1) JSON mode
  if (text.startsWith('[') || text.startsWith('{')) {
    try {
      const parsed = JSON.parse(text) as unknown;
      const arr = Array.isArray(parsed)
        ? parsed
        : parsed && typeof parsed === 'object' && Array.isArray((parsed as { questions?: unknown[] }).questions)
        ? (parsed as { questions: unknown[] }).questions
        : null;
      if (!arr) {
        return { questions: [], warnings: ['JSON 需为题目数组或 { questions: [...] }'] };
      }
      arr.forEach((raw, idx) => {
        if (!raw || typeof raw !== 'object') return;
        const item = raw as Record<string, unknown>;
        const stem = String(item.stem || item.question || '').trim();
        const rawOpts = (item.options && typeof item.options === 'object'
          ? item.options
          : item) as Record<string, unknown>;
        const A = String(rawOpts.A || rawOpts.a || '').trim();
        const B = String(rawOpts.B || rawOpts.b || '').trim();
        const C = String(rawOpts.C || rawOpts.c || '').trim();
        const D = String(rawOpts.D || rawOpts.d || '').trim();
        const answer = parseAnswerField(item.answer);
        if (!stem || !A || !B || !C || !D || answer.length === 0) {
          warnings.push(`第 ${idx + 1} 条缺少题干、A-D选项或有效答案`);
          return;
        }
        const mod = normalizeModuleName(item.module || item.subject, defaultModule);
        const rawKind = String(item.kind || '').toLowerCase();
        const kind: PoliticsQuestionKind =
          rawKind === 'multi' || rawKind.includes('多') || answer.length > 1 ? 'multi' : 'single';
        questions.push({
          id: String(item.id || `pol-imp-${stamp}-${idx + 1}`),
          module: mod,
          chapter: String(item.chapter || '外部导入专题').trim(),
          kind,
          source: String(item.source || sourceLabel).trim(),
          stem,
          options: { A, B, C, D },
          answer: kind === 'single' ? [answer[0]] : answer,
          analysis: String(item.analysis || '暂无解析，可在做题后点击 AI 助教追问。').trim(),
          linkedNoteRel: String(item.linkedNoteRel || defaultNoteRelForModule(mod)).trim(),
          tags: Array.isArray(item.tags) ? item.tags.map(String) : ['外部导入'],
          isCustom: true,
        });
      });
      return { questions, warnings };
    } catch (err) {
      warnings.push(`JSON 解析失败：${err instanceof Error ? err.message : '语法错误'}`);
      return { questions: [], warnings };
    }
  }

  // 2) CSV mode (first line looks like header containing stem & answer or A,B,C,D)
  const lines = text.replace(/\r\n/g, '\n').split('\n').filter((l) => l.trim().length > 0);
  if (lines.length >= 2 && /stem|题干/.test(lines[0]) && /,/.test(lines[0])) {
    const headers = parseCsvRow(lines[0]).map((h) => h.toLowerCase());
    const idxOf = (...names: string[]) => headers.findIndex((h) => names.some((n) => h === n.toLowerCase()));
    const iMod = idxOf('module', '模块', 'subject');
    const iChap = idxOf('chapter', '章节');
    const iKind = idxOf('kind', '题型');
    const iStem = idxOf('stem', '题干', 'question');
    const iA = idxOf('a', '选项a');
    const iB = idxOf('b', '选项b');
    const iC = idxOf('c', '选项c');
    const iD = idxOf('d', '选项d');
    const iAns = idxOf('answer', '答案');
    const iAna = idxOf('analysis', '解析');

    for (let r = 1; r < lines.length; r++) {
      const cells = parseCsvRow(lines[r]);
      const stem = iStem >= 0 ? (cells[iStem] || '').trim() : '';
      const A = iA >= 0 ? (cells[iA] || '').trim() : '';
      const B = iB >= 0 ? (cells[iB] || '').trim() : '';
      const C = iC >= 0 ? (cells[iC] || '').trim() : '';
      const D = iD >= 0 ? (cells[iD] || '').trim() : '';
      const answer = parseAnswerField(iAns >= 0 ? cells[iAns] : '');
      if (!stem || !A || !B || !C || !D || answer.length === 0) {
        warnings.push(`CSV 第 ${r + 1} 行数据不完整`);
        continue;
      }
      const mod = normalizeModuleName(iMod >= 0 ? cells[iMod] : '', defaultModule);
      const kindRaw = iKind >= 0 ? (cells[iKind] || '').toLowerCase() : '';
      const kind: PoliticsQuestionKind =
        kindRaw === 'multi' || kindRaw.includes('多') || answer.length > 1 ? 'multi' : 'single';
      questions.push({
        id: `pol-imp-${stamp}-${r}`,
        module: mod,
        chapter: (iChap >= 0 ? cells[iChap] : '') || '外部导入专题',
        kind,
        source: sourceLabel,
        stem,
        options: { A, B, C, D },
        answer: kind === 'single' ? [answer[0]] : answer,
        analysis: (iAna >= 0 ? cells[iAna] : '') || '暂无解析。',
        linkedNoteRel: defaultNoteRelForModule(mod),
        tags: ['CSV导入'],
        isCustom: true,
      });
    }
    return { questions, warnings };
  }

  // 3) Structured plain text blocks (supports Xiao 1000 copy-paste style)
  // Splits on numbered lines like "1." / "1、" / "【1】"
  const normalized = text.replace(/\r\n/g, '\n');
  const blocks = normalized
    .split(/(?:^|\n)(?=(?:【?\d+】?[\.\、\s]|第\d+题))/)
    .map((b) => b.trim())
    .filter(Boolean);

  blocks.forEach((block, idx) => {
    const bLines = block.split('\n').map((l) => l.trim()).filter(Boolean);
    if (bLines.length < 5) return;

    const firstLine = bLines[0]
      .replace(/^【?\d+】?[\.\、\s]*/, '')
      .replace(/^第\d+题[:：\s]*/, '')
      .trim();

    const optMap: Partial<Record<OptionLetter, string>> = {};
    let ansRaw = '';
    let analysisRaw = '';
    const stemParts: string[] = [firstLine];
    let inOpts = false;

    for (let i = 1; i < bLines.length; i++) {
      const line = bLines[i];
      const optMatch = line.match(/^([A-Da-d])[\.\、\:：\s]+(.+)$/);
      if (optMatch) {
        inOpts = true;
        optMap[optMatch[1].toUpperCase() as OptionLetter] = optMatch[2].trim();
        continue;
      }
      const ansMatch = line.match(/^(?:【?答案】?|正确答案|参考答案)[:：\s]*(.+)$/);
      if (ansMatch) {
        ansRaw = ansMatch[1].trim();
        continue;
      }
      const anaMatch = line.match(/^(?:【?解析】?|答案解析|思路点拨)[:：\s]*(.+)$/);
      if (anaMatch) {
        analysisRaw = anaMatch[1].trim();
        continue;
      }
      if (analysisRaw) {
        analysisRaw += '\n' + line;
      } else if (!inOpts && !ansRaw) {
        stemParts.push(line);
      }
    }

    const answer = parseAnswerField(ansRaw);
    if (!optMap.A || !optMap.B || !optMap.C || !optMap.D || answer.length === 0) {
      warnings.push(`文本第 ${idx + 1} 题缺少完整 A-D 选项或「答案：」行`);
      return;
    }

    const cleanStem = stemParts
      .join(' ')
      .replace(/^[\[【(（]?(单选|多选|单项选择题|多项选择题)[\]】)）\s]*/i, '')
      .trim();
    const isMultiHint = /多选/.test(block);
    const kind: PoliticsQuestionKind = isMultiHint || answer.length > 1 ? 'multi' : 'single';

    questions.push({
      id: `pol-imp-${stamp}-${idx + 1}`,
      module: defaultModule,
      chapter: '外部导入专题',
      kind,
      source: sourceLabel,
      stem: cleanStem,
      options: {
        A: optMap.A,
        B: optMap.B,
        C: optMap.C,
        D: optMap.D,
      },
      answer: kind === 'single' ? [answer[0]] : answer,
      analysis: analysisRaw || '暂无解析。',
      linkedNoteRel: defaultNoteRelForModule(defaultModule),
      tags: ['文本导入'],
      isCustom: true,
    });
  });

  if (questions.length === 0 && warnings.length === 0) {
    warnings.push('未能识别出合法题目格式，请检查是否包含题号、A-D选项和“答案：”行');
  }
  return { questions, warnings };
}
