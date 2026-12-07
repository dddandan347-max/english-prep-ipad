import React, { useMemo, useState } from 'react';
import {
  CONTROL_816_PRESETS,
  computeBodeData,
  computeNyquistData,
  computeRootLocusData,
  parseCoeffCsv,
} from '@/services/controlSystemsMath';

type PlotKind = 'rlocus' | 'bode' | 'nyquist';

const BRANCH_COLORS = ['#2563eb', '#059669', '#d97706', '#9333ea', '#dc2626', '#0891b2'];

export const ControlPlotLab: React.FC = () => {
  const [presetId, setPresetId] = useState(CONTROL_816_PRESETS[0].id);
  const [numText, setNumText] = useState(CONTROL_816_PRESETS[0].num.join(', '));
  const [denText, setDenText] = useState(CONTROL_816_PRESETS[0].den.join(', '));
  const [gainK, setGainK] = useState(CONTROL_816_PRESETS[0].defaultK);
  const [kMax, setKMax] = useState(CONTROL_816_PRESETS[0].kMax);
  const [plotKind, setPlotKind] = useState<PlotKind>('rlocus');

  const num = useMemo(() => parseCoeffCsv(numText), [numText]);
  const den = useMemo(() => parseCoeffCsv(denText), [denText]);

  const bode = useMemo(() => computeBodeData(num, den, gainK), [num, den, gainK]);
  const nyquist = useMemo(() => computeNyquistData(num, den, gainK), [num, den, gainK]);
  const rlocus = useMemo(() => computeRootLocusData(num, den, kMax), [num, den, kMax]);

  const applyPreset = (id: string) => {
    const p = CONTROL_816_PRESETS.find((x) => x.id === id);
    if (!p) return;
    setPresetId(p.id);
    setNumText(p.num.join(', '));
    setDenText(p.den.join(', '));
    setGainK(p.defaultK);
    setKMax(p.kMax);
  };

  // Root locus bounds
  const rlBounds = useMemo(() => {
    let minRe = -5;
    let maxRe = 2;
    let maxIm = 3.5;
    for (const r of [...rlocus.openPoles, ...rlocus.openZeros]) {
      minRe = Math.min(minRe, r.re - 1);
      maxRe = Math.max(maxRe, r.re + 1);
      maxIm = Math.max(maxIm, Math.abs(r.im) + 1);
    }
    for (const s of rlocus.branches) {
      for (const r of s.roots) {
        if (Math.abs(r.re) < 15 && Math.abs(r.im) < 15) {
          minRe = Math.min(minRe, r.re - 0.6);
          maxRe = Math.max(maxRe, r.re + 0.6);
          maxIm = Math.max(maxIm, Math.abs(r.im) + 0.6);
        }
      }
    }
    minRe = Math.max(-12, minRe);
    maxRe = Math.min(8, maxRe);
    maxIm = Math.min(10, Math.max(2.5, maxIm));
    return { minRe, maxRe, minIm: -maxIm, maxIm };
  }, [rlocus]);

  const W = 430;
  const H_RL = 260;
  const PAD = 28;
  const mapRlX = (re: number) =>
    PAD + ((re - rlBounds.minRe) / Math.max(1e-6, rlBounds.maxRe - rlBounds.minRe)) * (W - PAD * 2);
  const mapRlY = (im: number) =>
    H_RL - PAD - ((im - rlBounds.minIm) / Math.max(1e-6, rlBounds.maxIm - rlBounds.minIm)) * (H_RL - PAD * 2);

  // Closest closed-loop roots at current gainK
  const currentClRoots = useMemo(() => {
    if (rlocus.branches.length === 0) return [];
    let best = rlocus.branches[0];
    let bestDiff = Math.abs(best.k - gainK);
    for (const b of rlocus.branches) {
      const d = Math.abs(b.k - gainK);
      if (d < bestDiff) {
        best = b;
        bestDiff = d;
      }
    }
    return best.roots;
  }, [rlocus, gainK]);

  // Bode paths (w in [0.01, 1000] -> logW in [-2, 3])
  const H_BODE = 145;
  const mapLogX = (logW: number) => PAD + ((logW - -2) / 5) * (W - PAD * 2);
  const mapMagY = (db: number) => {
    const clamped = Math.max(-60, Math.min(60, db));
    return H_BODE - 18 - ((clamped - -60) / 120) * (H_BODE - 32);
  };
  const mapPhaseY = (deg: number) => {
    const clamped = Math.max(-270, Math.min(0, deg));
    return H_BODE - 18 - ((clamped - -270) / 270) * (H_BODE - 32);
  };

  const bodeMagPath = useMemo(
    () =>
      bode.points
        .map((p, i) => `${i === 0 ? 'M' : 'L'}${mapLogX(p.logW).toFixed(1)},${mapMagY(p.magDb).toFixed(1)}`)
        .join(' '),
    [bode.points]
  );
  const bodePhasePath = useMemo(
    () =>
      bode.points
        .map((p, i) => `${i === 0 ? 'M' : 'L'}${mapLogX(p.logW).toFixed(1)},${mapPhaseY(p.phaseDeg).toFixed(1)}`)
        .join(' '),
    [bode.points]
  );

  // Nyquist coords
  const H_NYQ = 260;
  const nyqBounds = useMemo(() => {
    let maxCoord = 2.5;
    for (const p of nyquist.positive) {
      maxCoord = Math.max(maxCoord, Math.abs(p.re) + 0.4, Math.abs(p.im) + 0.4);
    }
    const c = Math.min(5.5, maxCoord);
    return { minX: -c, maxX: c * 0.7, minY: -c, maxY: c };
  }, [nyquist]);
  const mapNyqX = (re: number) =>
    PAD + ((re - nyqBounds.minX) / Math.max(1e-6, nyqBounds.maxX - nyqBounds.minX)) * (W - PAD * 2);
  const mapNyqY = (im: number) =>
    H_NYQ - PAD - ((im - nyqBounds.minY) / Math.max(1e-6, nyqBounds.maxY - nyqBounds.minY)) * (H_NYQ - PAD * 2);
  const nyqPosPath = useMemo(
    () =>
      nyquist.positive
        .map((p, i) => `${i === 0 ? 'M' : 'L'}${mapNyqX(p.re).toFixed(1)},${mapNyqY(p.im).toFixed(1)}`)
        .join(' '),
    [nyquist.positive, nyqBounds]
  );
  const nyqNegPath = useMemo(
    () =>
      nyquist.negative
        .map((p, i) => `${i === 0 ? 'M' : 'L'}${mapNyqX(p.re).toFixed(1)},${mapNyqY(p.im).toFixed(1)}`)
        .join(' '),
    [nyquist.negative, nyqBounds]
  );

  return (
    <div data-testid="control-plot-lab" className="space-y-3 text-xs">
      {/* Presets */}
      <div className="flex flex-wrap gap-1">
        {CONTROL_816_PRESETS.map((p) => (
          <button
            key={p.id}
            type="button"
            onClick={() => applyPreset(p.id)}
            className={`rounded-lg px-2 py-1 text-[11px] font-semibold transition-colors ${
              presetId === p.id
                ? 'bg-indigo-600 text-white shadow-2xs'
                : 'border border-[var(--border-subtle)] bg-[var(--bg-card)] hover:border-indigo-500'
            }`}
          >
            {p.label}
          </button>
        ))}
      </div>

      {/* Transfer Function + Gain K Controls */}
      <div className="space-y-2 rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-card)]/70 p-3">
        <div className="grid grid-cols-2 gap-2">
          <label className="space-y-1">
            <span className="text-[11px] font-bold text-[var(--text-secondary)]">
              分子 N(s) 降幂系数
            </span>
            <input
              type="text"
              value={numText}
              onChange={(e) => {
                setPresetId('custom');
                setNumText(e.target.value);
              }}
              className="w-full rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-panel)] px-2.5 py-1 font-mono text-xs outline-none focus:border-indigo-500"
            />
          </label>
          <label className="space-y-1">
            <span className="text-[11px] font-bold text-[var(--text-secondary)]">
              分母 D(s) 降幂系数
            </span>
            <input
              type="text"
              value={denText}
              onChange={(e) => {
                setPresetId('custom');
                setDenText(e.target.value);
              }}
              className="w-full rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-panel)] px-2.5 py-1 font-mono text-xs outline-none focus:border-indigo-500"
            />
          </label>
        </div>

        <div className="flex flex-wrap items-center gap-2 pt-0.5">
          <span className="font-mono font-bold text-indigo-700 dark:text-indigo-300">
            K = {gainK.toFixed(2)}
          </span>
          <input
            type="range"
            min={0.1}
            max={kMax}
            step={0.1}
            value={Math.min(kMax, gainK)}
            onChange={(e) => setGainK(Number(e.target.value))}
            className="flex-1 accent-indigo-600"
          />
          <label className="flex items-center gap-1 text-[11px] text-[var(--text-secondary)]">
            <span>K上限</span>
            <input
              type="number"
              min={2}
              max={100}
              value={kMax}
              onChange={(e) => setKMax(Math.max(2, Number(e.target.value) || 10))}
              className="w-12 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-panel)] px-1.5 py-0.5 text-right font-mono text-[11px]"
            />
          </label>
        </div>
      </div>

      {/* Live Stability Metrics Strip */}
      <div className="grid grid-cols-2 gap-1.5 sm:grid-cols-4">
        <div className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-panel)] px-2.5 py-1.5">
          <div className="text-[10px] text-[var(--text-secondary)]">剪切频率 ωc</div>
          <div className="font-mono font-extrabold">
            {bode.gainCrossoverW !== null ? `${bode.gainCrossoverW}` : '—'}
          </div>
        </div>
        <div
          className={`rounded-xl border px-2.5 py-1.5 ${
            bode.phaseMarginDeg !== null && bode.phaseMarginDeg > 0
              ? 'border-emerald-500/35 bg-emerald-500/10 text-emerald-700 dark:text-emerald-300'
              : bode.phaseMarginDeg !== null
              ? 'border-rose-500/35 bg-rose-500/10 text-rose-700 dark:text-rose-300'
              : 'border-[var(--border-subtle)] bg-[var(--bg-panel)]'
          }`}
        >
          <div className="text-[10px] opacity-80">相角裕度 γ</div>
          <div className="font-mono font-extrabold">
            {bode.phaseMarginDeg !== null ? `${bode.phaseMarginDeg}°` : '—'}
          </div>
        </div>
        <div className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-panel)] px-2.5 py-1.5">
          <div className="text-[10px] text-[var(--text-secondary)]">穿越频率 ωg</div>
          <div className="font-mono font-extrabold">
            {bode.phaseCrossoverW !== null ? `${bode.phaseCrossoverW}` : '—'}
          </div>
        </div>
        <div className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-panel)] px-2.5 py-1.5">
          <div className="text-[10px] text-[var(--text-secondary)]">幅值裕度 h</div>
          <div className="font-mono font-extrabold">
            {bode.gainMarginDb !== null ? `${bode.gainMarginDb} dB` : '∞'}
          </div>
        </div>
      </div>

      {/* Sub-plot Selector */}
      <div className="grid grid-cols-3 gap-1 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-card)] p-0.5 text-[11px] font-bold">
        {[
          { k: 'rlocus' as const, label: '📈 根轨迹' },
          { k: 'bode' as const, label: '🌊 Bode 图' },
          { k: 'nyquist' as const, label: '🌀 Nyquist 图' },
        ].map((item) => (
          <button
            key={item.k}
            type="button"
            onClick={() => setPlotKind(item.k)}
            className={`rounded-lg py-1.5 transition-colors ${
              plotKind === item.k ? 'bg-indigo-600 text-white' : 'hover:bg-[var(--bg-panel)]'
            }`}
          >
            {item.label}
          </button>
        ))}
      </div>

      {/* Plot Canvas */}
      {plotKind === 'rlocus' && (
        <div className="space-y-2 rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-panel)] p-3">
          <svg viewBox={`0 0 ${W} ${H_RL}`} className="w-full rounded-xl bg-[var(--bg-card)]/45">
            {/* Axes */}
            <line
              x1={PAD}
              y1={mapRlY(0)}
              x2={W - PAD}
              y2={mapRlY(0)}
              stroke="currentColor"
              strokeOpacity="0.28"
              strokeDasharray="3 3"
            />
            <line
              x1={mapRlX(0)}
              y1={PAD}
              x2={mapRlX(0)}
              y2={H_RL - PAD}
              stroke="currentColor"
              strokeOpacity="0.45"
            />
            <text x={mapRlX(0) + 4} y={PAD + 10} fontSize="9" fill="currentColor" opacity="0.6">
              jω
            </text>
            <text x={W - PAD - 16} y={mapRlY(0) - 4} fontSize="9" fill="currentColor" opacity="0.6">
              σ
            </text>

            {/* Asymptotes */}
            {rlocus.asymptoteCentroid !== null &&
              rlocus.asymptoteAnglesDeg.map((ang) => {
                const rad = (ang * Math.PI) / 180;
                const x1 = mapRlX(rlocus.asymptoteCentroid!);
                const y1 = mapRlY(0);
                const x2 = mapRlX(rlocus.asymptoteCentroid! + 12 * Math.cos(rad));
                const y2 = mapRlY(12 * Math.sin(rad));
                return (
                  <line
                    key={ang}
                    x1={x1}
                    y1={y1}
                    x2={x2}
                    y2={y2}
                    stroke="#94a3b8"
                    strokeOpacity="0.45"
                    strokeDasharray="4 4"
                  />
                );
              })}

            {/* Root Locus Sample Dots */}
            {rlocus.branches.map((step, sIdx) =>
              step.roots.map((r, rIdx) => {
                if (
                  r.re < rlBounds.minRe ||
                  r.re > rlBounds.maxRe ||
                  r.im < rlBounds.minIm ||
                  r.im > rlBounds.maxIm
                ) {
                  return null;
                }
                return (
                  <circle
                    key={`${sIdx}-${rIdx}`}
                    cx={mapRlX(r.re)}
                    cy={mapRlY(r.im)}
                    r={1.7}
                    fill={BRANCH_COLORS[rIdx % BRANCH_COLORS.length]}
                    fillOpacity="0.78"
                  />
                );
              })
            )}

            {/* Open-Loop Poles (X) */}
            {rlocus.openPoles.map((p, idx) => {
              const x = mapRlX(p.re);
              const y = mapRlY(p.im);
              return (
                <g key={`p-${idx}`} stroke="#dc2626" strokeWidth="1.8">
                  <line x1={x - 4} y1={y - 4} x2={x + 4} y2={y + 4} />
                  <line x1={x - 4} y1={y + 4} x2={x + 4} y2={y - 4} />
                </g>
              );
            })}

            {/* Open-Loop Zeros (O) */}
            {rlocus.openZeros.map((z, idx) => (
              <circle
                key={`z-${idx}`}
                cx={mapRlX(z.re)}
                cy={mapRlY(z.im)}
                r={4.5}
                fill="none"
                stroke="#059669"
                strokeWidth="1.8"
              />
            ))}

            {/* Current Closed-Loop Poles at gainK */}
            {currentClRoots.map((r, idx) => (
              <circle
                key={`cl-${idx}`}
                cx={mapRlX(r.re)}
                cy={mapRlY(r.im)}
                r={4}
                fill="#4f46e5"
                stroke="#ffffff"
                strokeWidth="1.2"
              />
            ))}
          </svg>
          <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] text-[var(--text-secondary)]">
            <span>
              <b className="text-rose-600">×</b> 开环极点 · <b className="text-emerald-600">○</b> 零点 ·{' '}
              <b className="text-indigo-600">●</b> 当前 K={gainK.toFixed(1)} 闭环极点
            </span>
            {rlocus.asymptoteCentroid !== null && (
              <span className="font-mono">
                渐近线 σa={rlocus.asymptoteCentroid} · φa={rlocus.asymptoteAnglesDeg.join('°,')}°
              </span>
            )}
          </div>
        </div>
      )}

      {plotKind === 'bode' && (
        <div className="space-y-2 rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-panel)] p-3">
          <div className="text-[10px] font-bold text-[var(--text-secondary)]">
            对数幅频 L(ω) [dB]（ω: 0.01 → 1000 rad/s）
          </div>
          <svg viewBox={`0 0 ${W} ${H_BODE}`} className="w-full rounded-xl bg-[var(--bg-card)]/45">
            {[-2, -1, 0, 1, 2, 3].map((lw) => (
              <line
                key={lw}
                x1={mapLogX(lw)}
                y1={12}
                x2={mapLogX(lw)}
                y2={H_BODE - 16}
                stroke="currentColor"
                strokeOpacity="0.14"
              />
            ))}
            <line
              x1={PAD}
              y1={mapMagY(0)}
              x2={W - PAD}
              y2={mapMagY(0)}
              stroke="#dc2626"
              strokeOpacity="0.55"
              strokeDasharray="4 3"
            />
            <text x={4} y={mapMagY(0) + 3} fontSize="8.5" fill="#dc2626">
              0dB
            </text>
            <path d={bodeMagPath} fill="none" stroke="#2563eb" strokeWidth="2" />
          </svg>

          <div className="text-[10px] font-bold text-[var(--text-secondary)]">
            对数相频 φ(ω) [deg]
          </div>
          <svg viewBox={`0 0 ${W} ${H_BODE}`} className="w-full rounded-xl bg-[var(--bg-card)]/45">
            {[-2, -1, 0, 1, 2, 3].map((lw) => (
              <g key={lw}>
                <line
                  x1={mapLogX(lw)}
                  y1={12}
                  x2={mapLogX(lw)}
                  y2={H_BODE - 18}
                  stroke="currentColor"
                  strokeOpacity="0.14"
                />
                <text
                  x={mapLogX(lw)}
                  y={H_BODE - 5}
                  textAnchor="middle"
                  fontSize="8.5"
                  fill="currentColor"
                  opacity="0.6"
                >
                  {10 ** lw}
                </text>
              </g>
            ))}
            <line
              x1={PAD}
              y1={mapPhaseY(-180)}
              x2={W - PAD}
              y2={mapPhaseY(-180)}
              stroke="#dc2626"
              strokeOpacity="0.55"
              strokeDasharray="4 3"
            />
            <text x={2} y={mapPhaseY(-180) + 3} fontSize="8.5" fill="#dc2626">
              -180°
            </text>
            <path d={bodePhasePath} fill="none" stroke="#059669" strokeWidth="2" />
          </svg>
        </div>
      )}

      {plotKind === 'nyquist' && (
        <div className="space-y-2 rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-panel)] p-3">
          <svg viewBox={`0 0 ${W} ${H_NYQ}`} className="w-full rounded-xl bg-[var(--bg-card)]/45">
            <line
              x1={PAD}
              y1={mapNyqY(0)}
              x2={W - PAD}
              y2={mapNyqY(0)}
              stroke="currentColor"
              strokeOpacity="0.28"
            />
            <line
              x1={mapNyqX(0)}
              y1={PAD}
              x2={mapNyqX(0)}
              y2={H_NYQ - PAD}
              stroke="currentColor"
              strokeOpacity="0.28"
            />
            <path d={nyqNegPath} fill="none" stroke="#94a3b8" strokeWidth="1.5" strokeDasharray="4 3" />
            <path d={nyqPosPath} fill="none" stroke="#2563eb" strokeWidth="2.2" />

            {/* Critical (-1, j0) point */}
            <circle cx={mapNyqX(-1)} cy={mapNyqY(0)} r={4.2} fill="#dc2626" />
            <text x={mapNyqX(-1) + 6} y={mapNyqY(0) - 6} fontSize="9.5" fill="#dc2626" fontWeight="bold">
              (-1, j0)
            </text>
          </svg>
          <div className="flex items-center justify-between text-[11px] text-[var(--text-secondary)]">
            <span>实线 ω&gt;0 · 虚线 ω&lt;0</span>
            <span className="font-mono">距 (-1, j0) 最近距离: {nyquist.minDistToCritical}</span>
          </div>
        </div>
      )}
    </div>
  );
};
