export interface Complex {
  re: number;
  im: number;
}

export const cAdd = (a: Complex, b: Complex): Complex => ({ re: a.re + b.re, im: a.im + b.im });
export const cSub = (a: Complex, b: Complex): Complex => ({ re: a.re - b.re, im: a.im - b.im });
export const cMul = (a: Complex, b: Complex): Complex => ({
  re: a.re * b.re - a.im * b.im,
  im: a.re * b.im + a.im * b.re,
});
export const cDiv = (a: Complex, b: Complex): Complex => {
  const denom = b.re * b.re + b.im * b.im;
  if (denom < 1e-18) return { re: 1e9, im: 0 };
  return {
    re: (a.re * b.re + a.im * b.im) / denom,
    im: (a.im * b.re - a.re * b.im) / denom,
  };
};
export const cAbs = (a: Complex): number => Math.hypot(a.re, a.im);

export interface ControlSystemPreset {
  id: string;
  label: string;
  expr: string;
  num: number[];
  den: number[];
  defaultK: number;
  kMax: number;
}

export const CONTROL_816_PRESETS: ControlSystemPreset[] = [
  {
    id: 'type1_3rd',
    label: '经典三阶 I 型',
    expr: 'G(s)H(s) = K / [s(s+1)(s+2)]',
    num: [1],
    den: [1, 3, 2, 0],
    defaultK: 2,
    kMax: 15,
  },
  {
    id: 'with_zero',
    label: '含开环零点',
    expr: 'G(s)H(s) = K(s+2) / [s(s+1)(s+4)]',
    num: [1, 2],
    den: [1, 5, 4, 0],
    defaultK: 3,
    kMax: 20,
  },
  {
    id: 'type1_2nd',
    label: '典型二阶系统',
    expr: 'G(s)H(s) = K / [s(0.5s+1)]',
    num: [1],
    den: [0.5, 1, 0],
    defaultK: 2,
    kMax: 12,
  },
  {
    id: 'complex_poles',
    label: '共轭复极点',
    expr: 'G(s)H(s) = K / [s(s^2+2s+2)]',
    num: [1],
    den: [1, 2, 2, 0],
    defaultK: 1.5,
    kMax: 12,
  },
  {
    id: 'lead_comp',
    label: '超前校正后',
    expr: 'G(s)H(s) = K(0.5s+1) / [s(s+1)(0.1s+1)]',
    num: [0.5, 1],
    den: [0.1, 1.1, 1, 0],
    defaultK: 4,
    kMax: 25,
  },
  {
    id: 'non_min_phase',
    label: '右半平面零点',
    expr: 'G(s)H(s) = K(1-0.5s) / [s(s+1)]',
    num: [-0.5, 1],
    den: [1, 1, 0],
    defaultK: 1,
    kMax: 6,
  },
];

export function parseCoeffCsv(input: string): number[] {
  const nums = input
    .split(/[,，\s]+/)
    .map((s) => Number(s.trim()))
    .filter((n) => Number.isFinite(n));
  return nums.length > 0 ? nums : [1];
}

export function polyEvalComplex(coeffs: number[], s: Complex): Complex {
  let acc: Complex = { re: 0, im: 0 };
  for (const c of coeffs) {
    acc = cAdd(cMul(acc, s), { re: c, im: 0 });
  }
  return acc;
}

export function evalTransferComplex(num: number[], den: number[], K: number, s: Complex): Complex {
  const nVal = polyEvalComplex(num, s);
  const dVal = polyEvalComplex(den, s);
  const scaledN: Complex = { re: nVal.re * K, im: nVal.im * K };
  return cDiv(scaledN, dVal);
}

export interface BodePoint {
  w: number;
  logW: number;
  magDb: number;
  phaseDeg: number;
}

export interface BodePlotResult {
  points: BodePoint[];
  gainCrossoverW: number | null;
  phaseMarginDeg: number | null;
  phaseCrossoverW: number | null;
  gainMarginDb: number | null;
}

export function computeBodeData(num: number[], den: number[], K: number): BodePlotResult {
  const COUNT = 180;
  const wMin = 0.01;
  const wMax = 1000;
  const logMin = Math.log10(wMin);
  const logMax = Math.log10(wMax);

  const points: BodePoint[] = [];
  let prevRawPhase: number | null = null;
  let unwrapOffset = 0;

  for (let i = 0; i < COUNT; i++) {
    const logW = logMin + (i / (COUNT - 1)) * (logMax - logMin);
    const w = 10 ** logW;
    const val = evalTransferComplex(num, den, Math.max(1e-6, K), { re: 0, im: w });
    const mag = Math.max(1e-8, cAbs(val));
    const magDb = 20 * Math.log10(mag);
    let rawPhase = (Math.atan2(val.im, val.re) * 180) / Math.PI;
    if (i === 0) {
      // Type-N system near w=0.01 has negative phase near -90*type
      if (rawPhase > 0 && val.im <= 0) rawPhase -= 360;
      if (rawPhase > 90) rawPhase -= 360;
    } else if (prevRawPhase !== null) {
      const diff = rawPhase - prevRawPhase;
      if (diff > 180) unwrapOffset -= 360;
      else if (diff < -180) unwrapOffset += 360;
    }
    prevRawPhase = rawPhase;
    const phaseDeg = rawPhase + unwrapOffset;
    points.push({ w, logW, magDb, phaseDeg });
  }

  let gainCrossoverW: number | null = null;
  let phaseMarginDeg: number | null = null;
  let phaseCrossoverW: number | null = null;
  let gainMarginDb: number | null = null;

  for (let i = 1; i < points.length; i++) {
    const p0 = points[i - 1];
    const p1 = points[i];
    if (gainCrossoverW === null && ((p0.magDb >= 0 && p1.magDb <= 0) || (p0.magDb <= 0 && p1.magDb >= 0))) {
      const t = Math.abs(p1.magDb - p0.magDb) > 1e-6 ? (0 - p0.magDb) / (p1.magDb - p0.magDb) : 0.5;
      const clampedT = Math.max(0, Math.min(1, t));
      const logW = p0.logW + clampedT * (p1.logW - p0.logW);
      gainCrossoverW = Number((10 ** logW).toFixed(3));
      const phAtWc = p0.phaseDeg + clampedT * (p1.phaseDeg - p0.phaseDeg);
      phaseMarginDeg = Number((180 + phAtWc).toFixed(1));
    }

    if (
      phaseCrossoverW === null &&
      ((p0.phaseDeg >= -180 && p1.phaseDeg <= -180) || (p0.phaseDeg <= -180 && p1.phaseDeg >= -180))
    ) {
      const t =
        Math.abs(p1.phaseDeg - p0.phaseDeg) > 1e-6 ? (-180 - p0.phaseDeg) / (p1.phaseDeg - p0.phaseDeg) : 0.5;
      const clampedT = Math.max(0, Math.min(1, t));
      const logW = p0.logW + clampedT * (p1.logW - p0.logW);
      phaseCrossoverW = Number((10 ** logW).toFixed(3));
      const magAtWg = p0.magDb + clampedT * (p1.magDb - p0.magDb);
      gainMarginDb = Number((-magAtWg).toFixed(2));
    }
  }

  return {
    points,
    gainCrossoverW,
    phaseMarginDeg,
    phaseCrossoverW,
    gainMarginDb,
  };
}

export interface NyquistPlotResult {
  positive: Array<{ re: number; im: number; w: number }>;
  negative: Array<{ re: number; im: number; w: number }>;
  minDistToCritical: number;
}

export function computeNyquistData(num: number[], den: number[], K: number): NyquistPlotResult {
  const COUNT = 220;
  const logMin = Math.log10(0.15);
  const logMax = Math.log10(120);
  const positive: Array<{ re: number; im: number; w: number }> = [];
  let minDist = Infinity;

  const clampCoord = (v: number) => Math.max(-8, Math.min(8, v));

  for (let i = 0; i < COUNT; i++) {
    const w = 10 ** (logMin + (i / (COUNT - 1)) * (logMax - logMin));
    const g = evalTransferComplex(num, den, K, { re: 0, im: w });
    const d = Math.hypot(g.re + 1, g.im);
    if (d < minDist) minDist = d;
    if (cAbs(g) <= 8) {
      positive.push({ re: clampCoord(g.re), im: clampCoord(g.im), w });
    }
  }

  const negative = [...positive].reverse().map((p) => ({ re: p.re, im: -p.im, w: -p.w }));
  return {
    positive,
    negative,
    minDistToCritical: Number((Number.isFinite(minDist) ? minDist : 0).toFixed(3)),
  };
}

export function solvePolynomialRoots(rawCoeffs: number[]): Complex[] {
  // Trim leading near-zero coefficients
  let start = 0;
  while (start < rawCoeffs.length - 1 && Math.abs(rawCoeffs[start]) < 1e-12) start++;
  const coeffs = rawCoeffs.slice(start);
  const deg = coeffs.length - 1;
  if (deg <= 0) return [];
  if (deg === 1) return [{ re: -coeffs[1] / coeffs[0], im: 0 }];

  const lead = coeffs[0];
  const norm = coeffs.map((c) => c / lead);

  // Extract zero roots cleanly (s^m factor at origin)
  let zeroCount = 0;
  while (zeroCount < deg && Math.abs(norm[norm.length - 1 - zeroCount]) < 1e-12) {
    zeroCount++;
  }
  const roots: Complex[] = [];
  for (let z = 0; z < zeroCount; z++) roots.push({ re: 0, im: 0 });

  const reduced = norm.slice(0, norm.length - zeroCount);
  const rDeg = reduced.length - 1;
  if (rDeg <= 0) return roots;
  if (rDeg === 1) {
    roots.push({ re: -reduced[1] / reduced[0], im: 0 });
    return roots;
  }

  // Cauchy bound for initial radius
  const radius =
    1 +
    reduced.slice(1).reduce((m, c) => Math.max(m, Math.abs(c)), 0);
  const rGuess = Math.min(20, Math.max(1.2, radius * 0.65));

  const zList: Complex[] = Array.from({ length: rDeg }, (_, k) => {
    const theta = (2 * Math.PI * k) / rDeg + 0.137;
    return {
      re: rGuess * Math.cos(theta),
      im: rGuess * Math.sin(theta),
    };
  });

  for (let iter = 0; iter < 85; iter++) {
    let maxStep = 0;
    for (let i = 0; i < rDeg; i++) {
      const pVal = polyEvalComplex(reduced, zList[i]);
      let denom: Complex = { re: 1, im: 0 };
      for (let j = 0; j < rDeg; j++) {
        if (i === j) continue;
        denom = cMul(denom, cSub(zList[i], zList[j]));
      }
      const delta = cDiv(pVal, denom);
      zList[i] = cSub(zList[i], delta);
      const step = cAbs(delta);
      if (step > maxStep) maxStep = step;
    }
    if (maxStep < 1e-9) break;
  }

  for (const r of zList) {
    roots.push({
      re: Math.abs(r.re) < 1e-7 ? 0 : r.re,
      im: Math.abs(r.im) < 1e-6 ? 0 : r.im,
    });
  }
  return roots;
}

export interface RootLocusResult {
  openPoles: Complex[];
  openZeros: Complex[];
  branches: Array<{ k: number; roots: Complex[] }>;
  asymptoteCentroid: number | null;
  asymptoteAnglesDeg: number[];
}

export function computeRootLocusData(
  num: number[],
  den: number[],
  kMax: number
): RootLocusResult {
  const openPoles = solvePolynomialRoots(den);
  const openZeros = solvePolynomialRoots(num);
  const n = openPoles.length;
  const m = openZeros.length;

  let asymptoteCentroid: number | null = null;
  const asymptoteAnglesDeg: number[] = [];
  if (n > m) {
    const sumP = openPoles.reduce((s, p) => s + p.re, 0);
    const sumZ = openZeros.reduce((s, z) => s + z.re, 0);
    asymptoteCentroid = Number(((sumP - sumZ) / (n - m)).toFixed(3));
    for (let q = 0; q < n - m; q++) {
      asymptoteAnglesDeg.push(Number((((2 * q + 1) * 180) / (n - m)).toFixed(1)));
    }
  }

  // Pad num and den to same degree to form D(s) + K*N(s) = 0
  const maxLen = Math.max(den.length, num.length);
  const paddedDen = [...Array(maxLen - den.length).fill(0), ...den];
  const paddedNum = [...Array(maxLen - num.length).fill(0), ...num];

  const STEPS = 70;
  const maxK = Math.max(0.5, kMax);
  const branches: Array<{ k: number; roots: Complex[] }> = [];

  for (let i = 0; i <= STEPS; i++) {
    // Non-linear sampling denser near K=0 where breakaway & low-gain branches curve sharply
    const u = i / STEPS;
    const k = u * u * maxK;
    const charPoly = paddedDen.map((d, idx) => d + k * paddedNum[idx]);
    branches.push({
      k: Number(k.toFixed(3)),
      roots: solvePolynomialRoots(charPoly),
    });
  }

  return {
    openPoles,
    openZeros,
    branches,
    asymptoteCentroid,
    asymptoteAnglesDeg,
  };
}
