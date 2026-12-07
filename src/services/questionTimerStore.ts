export interface QuestionTimingRecord {
  rel: string;
  subject: 'math' | 'control';
  book: string;
  chapter: string;
  qtype: string;
  totalSec: number;
  sessions: number;
  lastAt: number;
}

const K_QUESTION_TIMINGS = 'engprep_qbank_timing_v1';
const MAX_TIMING_RECORDS = 2000;

export function getRecommendedQuestionSeconds(
  subject: 'math' | 'control',
  qtype: string
): number {
  const qt = (qtype || '').trim();
  if (/选|填|客观|判断/.test(qt)) return 300; // 5 分钟
  if (/计算|分析|校正|证明|综合|解答|大题/.test(qt)) {
    return subject === 'control' ? 1080 : 900; // 自控综合 18 分钟 / 数学大题 15 分钟
  }
  return subject === 'control' ? 720 : 600;
}

export function formatDurationBrief(totalSeconds: number): string {
  const sec = Math.max(0, Math.round(totalSeconds));
  if (sec < 60) return `${sec}s`;
  const m = Math.floor(sec / 60);
  const s = sec % 60;
  if (m >= 60) {
    const h = Math.floor(m / 60);
    const remM = m % 60;
    return `${h}h ${String(remM).padStart(2, '0')}m`;
  }
  return `${m}m ${String(s).padStart(2, '0')}s`;
}

export function loadQuestionTimings(): Record<string, QuestionTimingRecord> {
  try {
    if (typeof localStorage === 'undefined') return {};
    const raw = localStorage.getItem(K_QUESTION_TIMINGS);
    if (!raw) return {};
    const parsed = JSON.parse(raw);
    if (!parsed || typeof parsed !== 'object') return {};
    return parsed as Record<string, QuestionTimingRecord>;
  } catch {
    return {};
  }
}

function saveQuestionTimings(map: Record<string, QuestionTimingRecord>): void {
  try {
    if (typeof localStorage === 'undefined') return;
    const entries = Object.entries(map);
    if (entries.length > MAX_TIMING_RECORDS) {
      entries.sort((a, b) => (b[1].lastAt || 0) - (a[1].lastAt || 0));
      const trimmed: Record<string, QuestionTimingRecord> = {};
      for (const [k, v] of entries.slice(0, MAX_TIMING_RECORDS)) {
        trimmed[k] = v;
      }
      localStorage.setItem(K_QUESTION_TIMINGS, JSON.stringify(trimmed));
      return;
    }
    localStorage.setItem(K_QUESTION_TIMINGS, JSON.stringify(map));
  } catch {
    /* ignore storage quota */
  }
}

export function recordQuestionElapsed(
  meta: Omit<QuestionTimingRecord, 'totalSec' | 'sessions' | 'lastAt'>,
  deltaSec: number
): QuestionTimingRecord | null {
  const cleanDelta = Math.round(deltaSec);
  if (!meta.rel || cleanDelta < 3) return null;
  const map = loadQuestionTimings();
  const prev = map[meta.rel];
  const next: QuestionTimingRecord = {
    rel: meta.rel,
    subject: meta.subject,
    book: meta.book,
    chapter: meta.chapter,
    qtype: meta.qtype,
    totalSec: (prev?.totalSec || 0) + Math.min(7200, cleanDelta),
    sessions: (prev?.sessions || 0) + 1,
    lastAt: Date.now(),
  };
  map[meta.rel] = next;
  saveQuestionTimings(map);
  return next;
}

export interface TimingAnalyticsSummary {
  trackedCount: number;
  totalSec: number;
  avgSec: number;
  overBudgetCount: number;
  slowestChapters: Array<{ chapter: string; count: number; avgSec: number }>;
  slowestQtypes: Array<{ qtype: string; count: number; avgSec: number }>;
  slowestQuestions: Array<QuestionTimingRecord & { targetSec: number }>;
}

export function computeTimingAnalytics(
  records: QuestionTimingRecord[],
  subject: 'math' | 'control' | 'all'
): TimingAnalyticsSummary {
  const list = records.filter((r) => (subject === 'all' ? true : r.subject === subject));
  if (list.length === 0) {
    return {
      trackedCount: 0,
      totalSec: 0,
      avgSec: 0,
      overBudgetCount: 0,
      slowestChapters: [],
      slowestQtypes: [],
      slowestQuestions: [],
    };
  }

  let totalSec = 0;
  let overBudgetCount = 0;
  const chapAgg = new Map<string, { count: number; totalSec: number }>();
  const qtAgg = new Map<string, { count: number; totalSec: number }>();

  const enriched: Array<QuestionTimingRecord & { targetSec: number }> = [];
  for (const r of list) {
    const avgPerSession = r.sessions > 0 ? r.totalSec / r.sessions : r.totalSec;
    const targetSec = getRecommendedQuestionSeconds(r.subject, r.qtype);
    totalSec += r.totalSec;
    if (avgPerSession > targetSec) overBudgetCount++;

    const ch = chapAgg.get(r.chapter || '综合') || { count: 0, totalSec: 0 };
    ch.count++;
    ch.totalSec += avgPerSession;
    chapAgg.set(r.chapter || '综合', ch);

    const qt = qtAgg.get(r.qtype || '综合') || { count: 0, totalSec: 0 };
    qt.count++;
    qt.totalSec += avgPerSession;
    qtAgg.set(r.qtype || '综合', qt);

    enriched.push({ ...r, targetSec });
  }

  const slowestChapters = Array.from(chapAgg.entries())
    .map(([chapter, v]) => ({ chapter, count: v.count, avgSec: Math.round(v.totalSec / v.count) }))
    .sort((a, b) => b.avgSec - a.avgSec)
    .slice(0, 6);

  const slowestQtypes = Array.from(qtAgg.entries())
    .map(([qtype, v]) => ({ qtype, count: v.count, avgSec: Math.round(v.totalSec / v.count) }))
    .sort((a, b) => b.avgSec - a.avgSec)
    .slice(0, 5);

  const slowestQuestions = enriched
    .sort((a, b) => b.totalSec / Math.max(1, b.sessions) - a.totalSec / Math.max(1, a.sessions))
    .slice(0, 6);

  return {
    trackedCount: list.length,
    totalSec,
    avgSec: Math.round(
      list.reduce((s, r) => s + r.totalSec / Math.max(1, r.sessions), 0) / list.length
    ),
    overBudgetCount,
    slowestChapters,
    slowestQtypes,
    slowestQuestions,
  };
}

export function computeExamPaceStatus(
  elapsedSec: number,
  totalBudgetSec: number,
  currentIdx: number,
  totalQuestions: number
): {
  expectedIdx: number;
  deltaSec: number;
  status: 'ahead' | 'on_track' | 'behind';
  label: string;
} {
  const safeTotal = Math.max(1, totalQuestions);
  const perQuestionSec = Math.max(60, totalBudgetSec / safeTotal);
  const expectedProgress = elapsedSec / perQuestionSec;
  const expectedIdx = Math.min(safeTotal - 1, Math.floor(expectedProgress));
  const targetByCurrentDone = (currentIdx + 1) * perQuestionSec;
  const deltaSec = Math.round(elapsedSec - expectedProgress * perQuestionSec);
  const leadSec = Math.round(targetByCurrentDone - elapsedSec);

  if (currentIdx + 1 - expectedProgress >= 0.45) {
    return {
      expectedIdx,
      deltaSec,
      status: 'ahead',
      label: `节奏领先（裕量 ${formatDurationBrief(Math.max(0, leadSec - perQuestionSec))}）`,
    };
  }
  if (expectedProgress - (currentIdx + 0.35) >= 0.85) {
    return {
      expectedIdx,
      deltaSec,
      status: 'behind',
      label: `已落后建议进度 ${Math.max(1, expectedIdx - currentIdx)} 题，注意果断取舍`,
    };
  }
  return {
    expectedIdx,
    deltaSec,
    status: 'on_track',
    label: `节奏稳健 · 本题建议 ${formatDurationBrief(perQuestionSec)}`,
  };
}
