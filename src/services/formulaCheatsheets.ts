export interface CheatSheetSection {
  id: string;
  subject: 'math' | 'control';
  title: string;
  tags: string[];
  markdown: string;
}

export interface RouthTableResult {
  rows: number[][];
  signChanges: number;
  stable: boolean;
  summary: string;
}

/**
 * Computes the Routh-Hurwitz array for characteristic polynomial coefficients
 * ordered from highest power s^n down to s^0. Handles zero first-column pivot via epsilon.
 */
export function computeRouthTable(coeffs: number[]): RouthTableResult {
  const clean = coeffs.filter((n) => Number.isFinite(n));
  if (clean.length < 2) {
    return {
      rows: [],
      signChanges: 0,
      stable: false,
      summary: '至少输入 2 个系数（从高次到低次，如 1, 2, 3, 4）',
    };
  }

  const n = clean.length - 1;
  const cols = Math.ceil(clean.length / 2);
  const rows: number[][] = [];

  const row0: number[] = [];
  const row1: number[] = [];
  for (let c = 0; c < cols; c++) {
    row0.push(clean[c * 2] ?? 0);
    row1.push(clean[c * 2 + 1] ?? 0);
  }
  rows.push(row0, row1);

  const EPS = 1e-6;
  let hadZeroRow = false;

  for (let r = 2; r <= n; r++) {
    const prev2 = rows[r - 2];
    const prev1 = rows[r - 1];
    let pivot = prev1[0];

    if (Math.abs(pivot) < 1e-12) {
      const allZero = prev1.every((v) => Math.abs(v) < 1e-12);
      if (allZero) {
        hadZeroRow = true;
        // Differentiate auxiliary polynomial constructed from row r-2
        const deg = n - (r - 2);
        for (let c = 0; c < cols; c++) {
          const power = deg - c * 2;
          prev1[c] = power > 0 ? prev2[c] * power : 0;
        }
        pivot = Math.abs(prev1[0]) < 1e-12 ? EPS : prev1[0];
      } else {
        pivot = EPS * (prev2[0] >= 0 ? 1 : -1);
      }
    }

    const nextRow: number[] = [];
    for (let c = 0; c < cols - 1; c++) {
      const val = (pivot * (prev2[c + 1] ?? 0) - (prev2[0] ?? 0) * (prev1[c + 1] ?? 0)) / pivot;
      nextRow.push(Math.round(val * 10000) / 10000);
    }
    nextRow.push(0);
    rows.push(nextRow);
  }

  const firstCol = rows.map((r) => (Math.abs(r[0]) < 1e-12 ? EPS : r[0]));
  let signChanges = 0;
  for (let i = 1; i < firstCol.length; i++) {
    if (firstCol[i - 1] * firstCol[i] < 0) signChanges++;
  }

  const stable = signChanges === 0 && !hadZeroRow;
  const summary = stable
    ? `稳定：第一列无符号变化（全部同号），无右半平面极点`
    : hadZeroRow
    ? `临界/不稳定：出现全零行（存在对称/虚轴根），第一列符号变化 ${signChanges} 次`
    : `不稳定：第一列符号变化 ${signChanges} 次，右半平面极点数为 ${signChanges}`;

  return { rows, signChanges, stable, summary };
}

export const MATH_CHEATSHEETS: CheatSheetSection[] = [
  {
    id: 'math-taylor',
    subject: 'math',
    title: '10 大麦克劳林展开（极限与中值核心）',
    tags: ['泰勒', '高数', '极限'],
    markdown: [
      '- $e^x = 1 + x + \\frac{x^2}{2!} + \\frac{x^3}{3!} + o(x^3)$',
      '- $\\sin x = x - \\frac{x^3}{3!} + \\frac{x^5}{5!} + o(x^5)$',
      '- $\\cos x = 1 - \\frac{x^2}{2!} + \\frac{x^4}{4!} + o(x^4)$',
      '- $\\ln(1+x) = x - \\frac{x^2}{2} + \\frac{x^3}{3} - \\frac{x^4}{4} + o(x^4)$',
      '- $(1+x)^\\alpha = 1 + \\alpha x + \\frac{\\alpha(\\alpha-1)}{2!}x^2 + o(x^2)$',
      '- $\\tan x = x + \\frac{1}{3}x^3 + o(x^3)$，$\\arcsin x = x + \\frac{1}{6}x^3 + o(x^3)$，$\\arctan x = x - \\frac{1}{3}x^3 + o(x^3)$',
    ].join('\n'),
  },
  {
    id: 'math-equiv',
    subject: 'math',
    title: '高阶等价无穷小替换（$x\\to 0$）',
    tags: ['等价无穷小', '高数'],
    markdown: [
      '- $x - \\sin x \\sim \\frac{1}{6}x^3$，$\\arcsin x - x \\sim \\frac{1}{6}x^3$',
      '- $\\tan x - x \\sim \\frac{1}{3}x^3$，$x - \\arctan x \\sim \\frac{1}{3}x^3$',
      '- $\\tan x - \\sin x \\sim \\frac{1}{2}x^3$，$1 - \\cos x \\sim \\frac{1}{2}x^2$',
      '- $e^x - 1 \\sim x$，$\\ln(1+x) \\sim x$，$a^x - 1 \\sim x\\ln a$',
      '- $x - \\ln(1+x) \\sim \\frac{1}{2}x^2$，$(1+x)^\\alpha - 1 \\sim \\alpha x$',
    ].join('\n'),
  },
  {
    id: 'math-integral',
    subject: 'math',
    title: '常用积分与 Wallis 点火公式',
    tags: ['积分', '点火公式', '高数'],
    markdown: [
      '- $\\int \\frac{1}{\\sqrt{x^2 \\pm a^2}}\\,dx = \\ln|x + \\sqrt{x^2 \\pm a^2}| + C$',
      '- $\\int \\frac{1}{x^2+a^2}\\,dx = \\frac{1}{a}\\arctan\\frac{x}{a}+C$，$\\int \\sec x\\,dx = \\ln|\\sec x + \\tan x|+C$',
      '- Wallis 公式：$\\int_0^{\\pi/2}\\sin^n x\\,dx = \\int_0^{\\pi/2}\\cos^n x\\,dx = \\frac{n-1}{n}\\cdot\\frac{n-3}{n-2}\\cdots\\times(\\text{偶}\\to\\frac{\\pi}{2},\\text{奇}\\to 1)$',
      '- Γ 函数：$\\Gamma(\\alpha+1)=\\alpha\\Gamma(\\alpha)$，$\\Gamma(1/2)=\\sqrt{\\pi}$，$\\int_0^{+\\infty}x^n e^{-x}dx = n!$',
    ].join('\n'),
  },
  {
    id: 'math-linalg',
    subject: 'math',
    title: '线代秩与矩阵核心结论',
    tags: ['线代', '秩', '特征值'],
    markdown: [
      '- $r(A+B) \\le r(A) + r(B)$；$r(AB) \\le \\min\\{r(A), r(B)\\}$',
      '- 若 $AB = O$，则 $r(A) + r(B) \\le n$；Sylvester 不等式：$r(AB) \\ge r(A) + r(B) - n$',
      '- 伴随矩阵：$AA^* = A^*A = |A|E$，$|A^*| = |A|^{n-1}$，$(A^*)^* = |A|^{n-2}A$',
      '- 实对称矩阵：不同特征值对应特征向量正交；必可正交相似对角化；正定 $\\iff$ 全部顺序主子式 $>0 \\iff$ 全部 $\\lambda_i > 0$',
    ].join('\n'),
  },
  {
    id: 'math-prob',
    subject: 'math',
    title: '八大分布期望方差速查',
    tags: ['概率', '期望', '方差'],
    markdown: [
      '| 分布 | 期望 $E(X)$ | 方差 $D(X)$ |',
      '|---|---|---|',
      '| $B(n,p)$ | $np$ | $np(1-p)$ |',
      '| $P(\\lambda)$ | $\\lambda$ | $\\lambda$ |',
      '| $G(p)$（几何） | $1/p$ | $(1-p)/p^2$ |',
      '| $U(a,b)$ | $(a+b)/2$ | $(b-a)^2/12$ |',
      '| $E(\\lambda)$（指数） | $1/\\lambda$ | $1/\\lambda^2$ |',
      '| $N(\\mu,\\sigma^2)$ | $\\mu$ | $\\sigma^2$ |',
      '| $\\chi^2(n)$ | $n$ | $2n$ |',
    ].join('\n'),
  },
];

export const CONTROL_816_CHEATSHEETS: CheatSheetSection[] = [
  {
    id: 'ctrl-laplace',
    subject: 'control',
    title: '常用拉氏变换对照表',
    tags: ['拉氏变换', '传递函数'],
    markdown: [
      '- $\\mathcal{L}[\\delta(t)] = 1$，$\\mathcal{L}[1(t)] = \\frac{1}{s}$，$\\mathcal{L}[t^n] = \\frac{n!}{s^{n+1}}$',
      '- $\\mathcal{L}[e^{-at}] = \\frac{1}{s+a}$，$\\mathcal{L}[t e^{-at}] = \\frac{1}{(s+a)^2}$',
      '- $\\mathcal{L}[\\sin\\omega t] = \\frac{\\omega}{s^2+\\omega^2}$，$\\mathcal{L}[\\cos\\omega t] = \\frac{s}{s^2+\\omega^2}$',
      '- $\\mathcal{L}[e^{-at}\\sin\\omega t] = \\frac{\\omega}{(s+a)^2+\\omega^2}$',
      '- 初值定理：$\\lim_{t\\to 0^+}f(t) = \\lim_{s\\to\\infty} sF(s)$；终值定理（全部极点在左半平面）：$\\lim_{t\\to\\infty}f(t)=\\lim_{s\\to 0}sF(s)$',
    ].join('\n'),
  },
  {
    id: 'ctrl-bode',
    subject: 'control',
    title: '典型环节 Bode 图斜率与相角速查',
    tags: ['频域', 'Bode', '斜率'],
    markdown: [
      '- 积分 $1/s^\\nu$：斜率 $-20\\nu\\text{ dB/dec}$，相角恒为 $-90^\\circ\\nu$',
      '- 一阶惯性 $1/(Ts+1)$：转折 $\\omega = 1/T$，斜率变 $-20\\text{ dB/dec}$，相角 $0^\\circ \\to -90^\\circ$（转折处 $-45^\\circ$）',
      '- 二阶振荡 $1/(s^2/\\omega_n^2 + 2\\zeta s/\\omega_n + 1)$：转折 $\\omega_n$，斜率变 $-40\\text{ dB/dec}$，相角 $0^\\circ \\to -180^\\circ$（谐振峰值条件 $\\zeta < 0.707$）',
      '- 稳定裕度：相角裕度 $\\gamma = 180^\\circ + \\angle G(j\\omega_c) > 0$，幅值裕度 $K_g = \\frac{1}{|G(j\\omega_g)|} > 1$（dB 为正）',
    ].join('\n'),
  },
  {
    id: 'ctrl-rlocus',
    subject: 'control',
    title: '根轨迹 8 大绘制法则速记',
    tags: ['根轨迹', '渐近线', '分离点'],
    markdown: [
      '1. 分支数 = $\\max(n, m)$，起于开环极点，止于开环零点（$n-m$ 条趋向无穷）。',
      '2. 实轴上区域：**右侧开环零极点个数之和为奇数**。',
      '3. 渐近线倾角 $\\varphi_a = \\frac{(2k+1)\\pi}{n-m}$，交点 $\\sigma_a = \\frac{\\sum p_i - \\sum z_j}{n-m}$。',
      '4. 分离/会合点：$\\sum \\frac{1}{d - p_i} = \\sum \\frac{1}{d - z_j}$（或 $d(N D\' - N\' D) = 0$）。',
      '5. 出射角：$\\theta_{p_k} = 180^\\circ + \\sum \\angle(p_k - z_j) - \\sum_{i\\ne k} \\angle(p_k - p_i)$。',
    ].join('\n'),
  },
  {
    id: 'ctrl-modern',
    subject: 'control',
    title: '现代控制理论核心判据',
    tags: ['现控', '能控', '能观', '李雅普诺夫'],
    markdown: [
      '- 线性定常能控阵 $Q_c = [B\\ AB\\ \\cdots\\ A^{n-1}B]$，满秩 $r(Q_c)=n$ 充分必要',
      '- 能观阵 $Q_o = [C^T\\ A^TC^T\\ \\cdots\\ (A^T)^{n-1}C^T]^T$，满秩 $r(Q_o)=n$ 充分必要',
      '- 状态反馈极点任意配置 $\\iff (A,B)$ 完全能控；状态反馈不改变系统零点与能控性（可能破坏能观性）',
      '- 李雅普诺夫第二法：$V(x)>0$ 正定且 $\\dot{V}(x)<0$ 负定 $\\implies$ 大范围渐近稳定；$\\dot{V}\\le 0$ 且不含除原点外整条轨线（LaSalle）仍渐近稳定',
    ].join('\n'),
  },
];
