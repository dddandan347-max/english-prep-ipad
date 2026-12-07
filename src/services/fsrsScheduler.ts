/**
 * Pure TypeScript FSRS-5 Scheduler + Safe YAML Frontmatter Patcher
 * Bit-compatible with G:\_知识库网页\vault\考研复习\_算法核心.js & _算法核心.json
 */

export const FSRS_RATINGS = ['忘了', '困难', '良好', '简单', '完全理解'] as const;
export type FsrsRating = (typeof FSRS_RATINGS)[number];

export interface FsrsConfig {
  考试日期?: string;
  边界?: {
    间隔天?: [number, number];
    ease?: [number, number];
    熟练度?: [number, number];
  };
  上限策略?: {
    系数?: number;
    兜底?: number;
  };
  模糊化?: {
    幅度?: number;
  };
  同日守卫?: boolean;
  默认?: {
    ease?: number;
    间隔天?: number;
    复习次数?: number;
    错误次数?: number;
    熟练度?: number;
  };
  fsrs?: {
    目标记忆率?: number;
    最大间隔?: number;
    权重?: number[];
    熟练度增减?: Partial<Record<FsrsRating, number>>;
  };
}

export const DEFAULT_FSRS_CONFIG: FsrsConfig = {
  考试日期: '2027-12-18',
  边界: { 间隔天: [1, 90], ease: [1.3, 2.8], 熟练度: [0, 100] },
  上限策略: { 系数: 0.7, 兜底: 90 },
  模糊化: { 幅度: 0.04 },
  同日守卫: true,
  默认: { ease: 2.5, 间隔天: 0, 复习次数: 0, 错误次数: 0, 熟练度: 0 },
  fsrs: {
    目标记忆率: 0.9,
    最大间隔: 90,
    权重: [
      0.40255, 1.18385, 3.173, 15.69105, 7.1949, 0.5345, 1.4604, 0.0046,
      1.54575, 0.1192, 1.01925, 1.9395, 0.11, 0.29605, 2.2698, 0.2315,
      2.9898, 0.51655, 0.6621,
    ],
    熟练度增减: { 忘了: -22, 困难: 3, 良好: 8, 简单: 12, 完全理解: 100 },
  },
};

export interface FsrsScheduleResult {
  上次评分: FsrsRating;
  上次复习: string;
  下次复习: string;
  间隔天: number;
  熟练度: number;
  复习次数: number;
  错误次数: number;
  ease: number;
}

const DEFAULT_W = DEFAULT_FSRS_CONFIG.fsrs!.权重!;
const GRADE_MAP: Record<FsrsRating, number> = {
  忘了: 1,
  困难: 2,
  良好: 3,
  简单: 4,
  完全理解: 4,
};
const DECAY = -0.5;
const FACTOR = 19 / 81;

function num(v: unknown, fallback: number): number {
  if (v === null || v === undefined || v === '') return fallback;
  const n = Number(v);
  return Number.isFinite(n) ? n : fallback;
}

function pad2(n: number): string {
  return String(n).padStart(2, '0');
}

export function formatIsoDate(d: Date): string {
  return `${d.getFullYear()}-${pad2(d.getMonth() + 1)}-${pad2(d.getDate())}`;
}

function clamp(x: number, lo: number, hi: number): number {
  return Math.max(lo, Math.min(hi, x));
}

function rnd(x: number): number {
  return Math.floor(x + 0.5);
}

export function isoVal(v: unknown): string {
  if (v === null || v === undefined || v === '') return '';
  if (v instanceof Date) return Number.isNaN(v.getTime()) ? '' : formatIsoDate(v);
  const m = String(v).trim().match(/^(\d{4}-\d{2}-\d{2})/);
  return m ? m[1] : '';
}

function examCap(today: Date, cfg: FsrsConfig): number {
  const bound = cfg.边界?.间隔天 || [1, 90];
  const hi = bound[1];
  const capCfg = cfg.上限策略 || {};
  const fallback = capCfg.兜底 === undefined ? hi : capCfg.兜底;
  const ex = isoVal(cfg.考试日期);
  if (!ex) return Math.min(hi, fallback);
  const e = new Date(`${ex}T00:00:00`);
  if (Number.isNaN(e.getTime())) return Math.min(hi, fallback);
  const t0 = new Date(today.getTime());
  t0.setHours(0, 0, 0, 0);
  const left = Math.round((e.getTime() - t0.getTime()) / 86400000);
  if (left <= 0) return Math.min(hi, fallback);
  const coef = Number(capCfg.系数 === undefined ? 0.7 : capCfg.系数);
  return clamp(rnd(left * coef), bound[0], hi);
}

function seedUnit(s: string): number {
  const str = String(s ?? '');
  let h = 0;
  for (let i = 0; i < str.length; i++) {
    h = (h * 131 + str.charCodeAt(i)) % 1000003;
  }
  return h / 1000003;
}

export function scheduleFsrsCard(
  fm: Record<string, unknown>,
  rating: FsrsRating,
  today: Date = new Date(),
  cfg: FsrsConfig = DEFAULT_FSRS_CONFIG,
  seed = ''
): FsrsScheduleResult {
  const F = cfg.fsrs || DEFAULT_FSRS_CONFIG.fsrs!;
  const dflt = { ...DEFAULT_FSRS_CONFIG.默认!, ...(cfg.默认 || {}) };
  const bound = {
    间隔天: cfg.边界?.间隔天 || ([1, 90] as [number, number]),
    ease: cfg.边界?.ease || ([1.3, 2.8] as [number, number]),
    熟练度: cfg.边界?.熟练度 || ([0, 100] as [number, number]),
  };
  const w = Array.isArray(F.权重) && F.权重.length >= 17 ? F.权重 : DEFAULT_W;
  const g = GRADE_MAP[rating];
  if (!g) throw new Error(`未知评分：${rating}`);

  const reps0 = num(fm['复习次数'], dflt.复习次数!);
  const err0 = num(fm['错误次数'], dflt.错误次数!);
  const prof0 = num(fm['熟练度'], dflt.熟练度!);
  const ease0 = num(fm.ease, dflt.ease!) || dflt.ease!;

  const target = Number(F.目标记忆率 === undefined ? 0.9 : F.目标记忆率);
  let maxIv = Number(F.最大间隔 === undefined ? bound.间隔天[1] : F.最大间隔);
  if (!Number.isFinite(maxIv) || maxIv < 1) maxIv = bound.间隔天[1];
  maxIv = Math.max(1, Math.min(maxIv, bound.间隔天[1]));

  const bump = (F.熟练度增减 || DEFAULT_FSRS_CONFIG.fsrs!.熟练度增减!)[rating] || 0;
  const prof = Math.round(clamp(prof0 + bump, bound.熟练度[0], bound.熟练度[1]));
  const err = err0 + (g === 1 ? 1 : 0);
  const todayIso = formatIsoDate(today);
  const [easeLo, easeHi] = bound.ease;

  const d0 = (grade: number) => clamp(w[4] - Math.exp(w[5] * (grade - 1)) + 1, 1, 10);
  const easeToD = (e: number) => clamp(11 - (Number(e) - 1.3) * 6, 1, 10);
  const dToEase = (d: number) => clamp(Math.round((1.3 + (11 - d) / 6) * 100) / 100, easeLo, easeHi);
  const retrievability = (t: number, s: number) =>
    s > 0 ? Math.pow(1 + (FACTOR * Math.max(0, t)) / s, DECAY) : 0;
  const intervalFor = (s: number) => {
    const r = Math.min(Math.max(target || 0.9, 0.05), 0.99);
    return (s / FACTOR) * (Math.pow(r, 1 / DECAY) - 1);
  };

  let raw: number;
  let s: number;
  let d: number;

  if (reps0 < 1) {
    s = Math.max(0.1, w[g - 1]);
    d = d0(g);
    raw = intervalFor(s);
  } else {
    const iv0 = Math.max(1, Math.round(num(fm['间隔天'], 1)));
    s = (iv0 * FACTOR) / (Math.pow(target, 1 / DECAY) - 1);
    const last = isoVal(fm['上次复习']);
    let elapsed = iv0;
    if (last) {
      const el = Math.round(
        (new Date(`${todayIso}T00:00:00`).getTime() - new Date(`${last}T00:00:00`).getTime()) / 86400000
      );
      if (Number.isFinite(el)) elapsed = Math.max(1, el);
    }
    const r = retrievability(elapsed, s);
    d = easeToD(ease0);

    if (cfg.同日守卫 && rating !== '忘了' && last === todayIso && rating !== '完全理解') {
      const oldDue = isoVal(fm['下次复习']);
      return {
        上次评分: rating,
        上次复习: todayIso,
        下次复习: oldDue,
        间隔天: Math.max(0, iv0),
        熟练度: prof,
        复习次数: reps0,
        错误次数: err0,
        ease: dToEase(d),
      };
    }

    d = clamp(w[7] * d0(4) + (1 - w[7]) * (d - w[6] * (g - 3)), 1, 10);
    let s2: number;
    if (g === 1) {
      s2 = w[11] * Math.pow(d, -w[12]) * (Math.pow(s + 1, w[13]) - 1) * Math.exp((1 - r) * w[14]);
    } else {
      const hard = g === 2 ? w[15] : 1;
      const easy = g === 4 ? w[16] : 1;
      s2 =
        s *
        (1 +
          Math.exp(w[8]) * (11 - d) * Math.pow(s, -w[9]) * (Math.exp((1 - r) * w[10]) - 1) * hard * easy);
    }
    s = Math.max(0.1, s2);
    raw = intervalFor(s);
  }

  const ease = dToEase(d);
  const amp = cfg.模糊化?.幅度 ?? 0;
  if (seed && amp > 0) {
    raw = raw * (1 + amp * (2 * seedUnit(seed) - 1));
  }

  if (rating === '完全理解') {
    return {
      上次评分: rating,
      上次复习: todayIso,
      下次复习: '',
      间隔天: 0,
      熟练度: bound.熟练度[1],
      复习次数: reps0 + 1,
      错误次数: err,
      ease,
    };
  }

  const hiI = Math.max(1, Math.min(maxIv, examCap(today, cfg)));
  const inter = clamp(rnd(raw), bound.间隔天[0], hiI);
  const due = new Date(today.getTime() + inter * 86400000);
  return {
    上次评分: rating,
    上次复习: todayIso,
    下次复习: formatIsoDate(due),
    间隔天: inter,
    熟练度: prof,
    复习次数: reps0 + 1,
    错误次数: err,
    ease,
  };
}

/**
 * Patches YAML frontmatter key/value pairs in-place, preserving line endings,
 * existing key order, comments, and Markdown body verbatim.
 */
export function patchFrontmatterFields(
  markdownText: string,
  patch: Record<string, string | number>
): string {
  const eol = markdownText.includes('\r\n') ? '\r\n' : '\n';
  const match = markdownText.match(/^---[ \t]*\r?\n([\s\S]*?)\r?\n---([ \t]*(?:\r?\n|$))/);
  const keys = Object.keys(patch);

  if (!match) {
    const headerLines = keys.map((k) => `${k}: ${patch[k]}`);
    return `---${eol}${headerLines.join(eol)}${eol}---${eol}${markdownText}`;
  }

  const yamlLines = match[1].split(/\r?\n/);
  const updated = new Set<string>();
  const outLines = yamlLines.map((line) => {
    const kv = line.match(/^([^\s:#][^:]*?):(.*)$/);
    if (!kv) return line;
    const key = kv[1].trim();
    if (!Object.prototype.hasOwnProperty.call(patch, key)) return line;
    updated.add(key);
    const val = patch[key];
    return val === '' ? `${key}: ` : `${key}: ${val}`;
  });

  for (const k of keys) {
    if (!updated.has(k)) {
      const val = patch[k];
      outLines.push(val === '' ? `${k}: ` : `${k}: ${val}`);
    }
  }

  const body = markdownText.slice(match[0].length);
  return `---${eol}${outLines.join(eol)}${eol}---${match[2]}${body}`;
}
