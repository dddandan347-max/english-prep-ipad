import fs from 'node:fs';
import path from 'node:path';

const root = path.resolve(path.dirname(new URL(import.meta.url).pathname.replace(/^\/([A-Za-z]:)/, '$1')), '..');
const k1Path = path.join(root, 'src', 'data', 'papers', 'kaoyan1.ts');
const c6Path = path.join(root, 'src', 'data', 'papers', 'cet6.ts');

const FONT = `font-family="PingFang SC, Microsoft YaHei, system-ui, sans-serif"`;

const frame = (title, body, h = 300) =>
  `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 560 ${h}" fill="none">` +
  `<rect width="560" height="${h}" rx="12" fill="#FFFDF7" stroke="#CBD5E1" stroke-width="2"/>` +
  body +
  (title
    ? `<rect x="130" y="${h - 32}" width="300" height="22" rx="6" fill="#F1F5F9" stroke="#94A3B8" stroke-width="1"/>` +
      `<text x="280" y="${h - 17}" text-anchor="middle" fill="#1E293B" font-size="12" font-weight="700" ${FONT}>${title}</text>`
    : '') +
  `</svg>`;

const bubble = (x, y, w, h, lines, tailX, tailY, bg = '#FFFFFF') => {
  const txt = lines
    .map(
      (ln, idx) =>
        `<text x="${x + w / 2}" y="${y + 18 + idx * 15}" text-anchor="middle" fill="#0F172A" font-size="11.5" font-weight="600" ${FONT}>${ln}</text>`
    )
    .join('');
  return (
    `<path d="M${x + 10},${y} H${x + w - 10} Q${x + w},${y} ${x + w},${y + 10} V${y + h - 10} Q${x + w},${y + h} ${x + w - 10},${y + h} H${Math.min(x + w - 16, tailX + 8)} L${tailX},${tailY} L${Math.max(x + 16, tailX - 6)},${y + h} H${x + 10} Q${x},${y + h} ${x},${y + h - 10} V${y + 10} Q${x},${y} ${x + 10},${y}Z" fill="${bg}" stroke="#334155" stroke-width="1.5"/>` +
    txt
  );
};

const person = (cx, cy, { shirt = '#60A5FA', hair = '#1E293B', scale = 1, smile = true, glasses = false, cap = false, sitting = false } = {}) => {
  const s = scale;
  const g = [];
  if (cap) {
    g.push(`<polygon points="${cx - 18 * s},${cy - 24 * s} ${cx},${cy - 32 * s} ${cx + 18 * s},${cy - 24 * s} ${cx},${cy - 17 * s}" fill="#1E293B"/>`);
    g.push(`<line x1="${cx + 14 * s}" y1="${cy - 24 * s}" x2="${cx + 16 * s}" y2="${cy - 13 * s}" stroke="#F59E0B" stroke-width="2"/>`);
  }
  // Head & hair
  g.push(`<circle cx="${cx}" cy="${cy - 14 * s}" r="${12 * s}" fill="#FDE68A" stroke="#334155" stroke-width="1.8"/>`);
  g.push(`<path d="M${cx - 12 * s},${cy - 16 * s} Q${cx},${cy - 30 * s} ${cx + 12 * s},${cy - 16 * s} Q${cx + 6 * s},${cy - 22 * s} ${cx - 12 * s},${cy - 16 * s}Z" fill="${hair}"/>`);
  // Eyes & mouth
  g.push(`<circle cx="${cx - 4 * s}" cy="${cy - 14 * s}" r="${1.4 * s}" fill="#1E293B"/>`);
  g.push(`<circle cx="${cx + 4 * s}" cy="${cy - 14 * s}" r="${1.4 * s}" fill="#1E293B"/>`);
  if (glasses) {
    g.push(`<rect x="${cx - 8 * s}" y="${cy - 17 * s}" width="${6 * s}" height="${5 * s}" rx="1" stroke="#334155" stroke-width="1.2"/>`);
    g.push(`<rect x="${cx + 2 * s}" y="${cy - 17 * s}" width="${6 * s}" height="${5 * s}" rx="1" stroke="#334155" stroke-width="1.2"/>`);
    g.push(`<line x1="${cx - 2 * s}" y1="${cy - 15 * s}" x2="${cx + 2 * s}" y2="${cy - 15 * s}" stroke="#334155" stroke-width="1.2"/>`);
  }
  g.push(
    smile
      ? `<path d="M${cx - 4 * s},${cy - 9 * s} Q${cx},${cy - 6 * s} ${cx + 4 * s},${cy - 9 * s}" stroke="#334155" stroke-width="1.5" stroke-linecap="round"/>`
      : `<path d="M${cx - 4 * s},${cy - 7 * s} Q${cx},${cy - 10 * s} ${cx + 4 * s},${cy - 7 * s}" stroke="#334155" stroke-width="1.5" stroke-linecap="round"/>`
  );
  // Torso
  g.push(`<path d="M${cx - 13 * s},${cy - 1 * s} Q${cx},${cy - 4 * s} ${cx + 13 * s},${cy - 1 * s} L${cx + 15 * s},${cy + 26 * s} H${cx - 15 * s}Z" fill="${shirt}" stroke="#334155" stroke-width="1.8"/>`);
  if (!sitting) {
    g.push(`<line x1="${cx - 6 * s}" y1="${cy + 26 * s}" x2="${cx - 7 * s}" y2="${cy + 50 * s}" stroke="#334155" stroke-width="3" stroke-linecap="round"/>`);
    g.push(`<line x1="${cx + 6 * s}" y1="${cy + 26 * s}" x2="${cx + 7 * s}" y2="${cy + 50 * s}" stroke="#334155" stroke-width="3" stroke-linecap="round"/>`);
  }
  return g.join('');
};

const KAOYAN1_SVGS = {
  // 2025: Statistical Table + Bar summary (Consumer Durables 2014-2023)
  'kaoyan1-2025-writing': (() => {
    const rows = [
      ['2014', '75.2', '83.7', '85.5'],
      ['2017', '96.1', '91.7', '95.3'],
      ['2020', '117.7', '96.7', '101.8'],
      ['2023', '145.9', '98.2', '103.4'],
    ];
    let t = `<rect x="28" y="42" width="316" height="170" rx="8" fill="#FFFFFF" stroke="#64748B" stroke-width="1.6"/>`;
    t += `<rect x="28" y="42" width="316" height="34" rx="8" fill="#E0E7FF"/>`;
    const cols = [68, 146, 224, 302];
    ['年份', '空调(台)', '洗衣机(台)', '电冰箱(台)'].forEach((h, i) => {
      t += `<text x="${cols[i]}" y="64" text-anchor="middle" fill="#1E1B4B" font-size="12" font-weight="700" ${FONT}>${h}</text>`;
    });
    rows.forEach((r, ri) => {
      const y = 76 + ri * 34;
      t += `<line x1="28" y1="${y}" x2="344" y2="${y}" stroke="#CBD5E1" stroke-width="1"/>`;
      r.forEach((v, ci) => {
        t += `<text x="${cols[ci]}" y="${y + 22}" text-anchor="middle" fill="${ci === 0 ? '#334155' : '#0F172A'}" font-size="12.5" font-weight="${ci === 1 && ri === 3 ? '800' : '600'}" ${FONT}>${v}</text>`;
      });
    });
    [106, 184, 262].forEach((vx) => {
      t += `<line x1="${vx}" y1="42" x2="${vx}" y2="212" stroke="#CBD5E1" stroke-width="1"/>`;
    });
    // Mini visual bar comparison for Air Conditioner jump
    let bars = `<rect x="364" y="42" width="168" height="170" rx="8" fill="#F8FAFC" stroke="#CBD5E1" stroke-width="1.5"/>`;
    bars += `<text x="448" y="62" text-anchor="middle" fill="#1E293B" font-size="11.5" font-weight="700" ${FONT}>空调每百户变化趋势</text>`;
    const acVals = [
      { y: '2014', v: 75.2, c: '#93C5FD' },
      { y: '2017', v: 96.1, c: '#60A5FA' },
      { y: '2020', v: 117.7, c: '#3B82F6' },
      { y: '2023', v: 145.9, c: '#1D4ED8' },
    ];
    acVals.forEach((d, idx) => {
      const bx = 382 + idx * 36;
      const bh = Math.round((d.v / 160) * 100);
      const by = 186 - bh;
      bars += `<rect x="${bx}" y="${by}" width="22" height="${bh}" rx="3" fill="${d.c}"/>`;
      bars += `<text x="${bx + 11}" y="${by - 4}" text-anchor="middle" fill="#1E293B" font-size="10" font-weight="700" ${FONT}>${d.v}</text>`;
      bars += `<text x="${bx + 11}" y="201" text-anchor="middle" fill="#475569" font-size="10" ${FONT}>${d.y}</text>`;
    });
    return frame(
      '近年来全国居民平均每百户年末主要耐用消费品拥有量',
      `<text x="280" y="28" text-anchor="middle" fill="#0F172A" font-size="13.5" font-weight="800" ${FONT}>2025 考研英语（一）Part B 真题统计表</text>` + t + bars,
      268
    );
  })(),

  // 2024: Split Park Cartoon + City Park Bar Chart
  'kaoyan1-2024-writing': (() => {
    const left =
      `<rect x="18" y="20" width="268" height="232" rx="10" fill="#ECFDF5" stroke="#64748B" stroke-width="1.6"/>` +
      `<path d="M18,190 Q140,165 286,195 V242 Q286,252 276,252 H28 Q18,252 18,242Z" fill="#BBF7D0"/>` +
      `<path d="M50,252 Q145,205 260,210" stroke="#FDE68A" stroke-width="18" stroke-linecap="round" fill="none"/>` +
      // Trees
      `<rect x="44" y="95" width="10" height="55" fill="#92400E"/><circle cx="49" cy="84" r="24" fill="#22C55E"/>` +
      `<rect x="235" y="102" width="10" height="50" fill="#92400E"/><circle cx="240" cy="92" r="22" fill="#16A34A"/>` +
      // Running children & strolling parent + resident
      person(105, 180, { shirt: '#F472B6', scale: 0.72 }) +
      person(140, 185, { shirt: '#38BDF8', scale: 0.68 }) +
      person(196, 172, { shirt: '#FB923C', scale: 0.9 }) +
      bubble(92, 34, 178, 38, ['“家门口新建的小公园', '真不错！”'], 185, 118, '#FFFFFF');

    const right =
      `<rect x="300" y="20" width="242" height="232" rx="10" fill="#F8FAFC" stroke="#64748B" stroke-width="1.6"/>` +
      `<text x="421" y="42" text-anchor="middle" fill="#0F172A" font-size="12.5" font-weight="700" ${FONT}>某市近三年公园数量（个）</text>` +
      `<line x1="336" y1="62" x2="336" y2="216" stroke="#334155" stroke-width="1.6"/>` +
      `<line x1="336" y1="216" x2="522" y2="216" stroke="#334155" stroke-width="1.6"/>` +
      [
        { y: '2020年', v: 406, c: '#93C5FD' },
        { y: '2021年', v: 532, c: '#3B82F6' },
        { y: '2022年', v: 670, c: '#1D4ED8' },
      ]
        .map((b, i) => {
          const bx = 358 + i * 54;
          const bh = Math.round((b.v / 750) * 135);
          const by = 216 - bh;
          return (
            `<rect x="${bx}" y="${by}" width="32" height="${bh}" rx="4" fill="${b.c}"/>` +
            `<text x="${bx + 16}" y="${by - 6}" text-anchor="middle" fill="#1E293B" font-size="11.5" font-weight="800" ${FONT}>${b.v}</text>` +
            `<text x="${bx + 16}" y="234" text-anchor="middle" fill="#475569" font-size="11" font-weight="600" ${FONT}>${b.y}</text>`
          );
        })
        .join('');

    return frame('2024 考研英语（一）Part B 图画与柱状图组合题', left + right, 294);
  })(),

  // 2023: Dragon Boat Race
  'kaoyan1-2023-writing': (() => {
    const sky = `<rect x="18" y="18" width="524" height="236" rx="10" fill="#EFF6FF" stroke="#64748B" stroke-width="1.5"/>`;
    const river = `<path d="M18,128 Q160,115 320,128 T542,122 V254 H18Z" fill="#BAE6FD"/>`;
    const bridge = `<path d="M170,115 Q280,68 390,115 H365 Q280,86 195,115Z" fill="#CBD5E1" stroke="#475569" stroke-width="1.5"/>`;
    const boat = (x, y, col) =>
      `<path d="M${x},${y} Q${x + 65},${y + 14} ${x + 140},${y} L${x + 128},${y + 12} Q${x + 65},${y + 22} ${x + 10},${y + 10}Z" fill="${col}" stroke="#1E293B" stroke-width="1.5"/>` +
      `<path d="M${x},${y} L${x - 14},${y - 12} Q${x - 4},${y - 16} ${x + 4},${y - 4}Z" fill="#DC2626"/>` +
      [25, 50, 75, 100].map((dx) => `<circle cx="${x + dx}" cy="${y - 6}" r="5" fill="#FDE68A" stroke="#334155"/><line x1="${x + dx}" y1="${y}" x2="${x + dx - 8}" y2="${y + 18}" stroke="#92400E" stroke-width="2"/>`).join('');
    const elders =
      `<rect x="18" y="196" width="524" height="58" fill="#DCFCE7"/>` +
      person(395, 200, { shirt: '#F59E0B', hair: '#94A3B8', scale: 0.9 }) +
      person(445, 202, { shirt: '#10B981', hair: '#CBD5E1', scale: 0.9 }) +
      bubble(200, 178, 175, 40, ['“咱村的龙舟赛', '越来越热闹了！”'], 380, 195, '#FFFFFF');
    return frame('2023 考研英语（一）Part B · 龙舟赛', sky + river + bridge + boat(75, 146, '#EF4444') + boat(220, 162, '#2563EB') + elders);
  })(),

  // 2022: Campus Academic Lecture Poster & Two Students
  'kaoyan1-2022-writing': (() => {
    const bg = `<rect x="18" y="18" width="524" height="236" rx="10" fill="#F8FAFC" stroke="#64748B" stroke-width="1.5"/>`;
    const board =
      `<rect x="190" y="34" width="180" height="106" rx="6" fill="#92400E" stroke="#451A03" stroke-width="2"/>` +
      `<rect x="200" y="44" width="160" height="86" rx="4" fill="#FEF3C7"/>` +
      `<text x="280" y="72" text-anchor="middle" fill="#9A3412" font-size="14" font-weight="800" ${FONT}>学术讲座通知</text>` +
      `<line x1="218" y1="86" x2="342" y2="86" stroke="#D97706" stroke-width="2"/>` +
      `<line x1="218" y1="100" x2="320" y2="100" stroke="#D97706" stroke-width="2"/>` +
      `<line x1="218" y1="114" x2="300" y2="114" stroke="#D97706" stroke-width="2"/>`;
    const p1 = person(175, 194, { shirt: '#F87171', scale: 1.0, smile: false });
    const p2 = person(385, 194, { shirt: '#34D399', scale: 1.0, smile: true });
    const b1 = bubble(32, 86, 152, 48, ['“讲座内容与专业无关，', '听了也没多大用。”'], 162, 174);
    const b2 = bubble(376, 86, 154, 48, ['“去听听跨学科讲座，', '肯定会有收获！”'], 395, 174);
    return frame('2022 考研英语（一）Part B · 跨学科讲座', bg + board + p1 + p2 + b1 + b2);
  })(),

  // 2021: Peking Opera Kid & Father
  'kaoyan1-2021-writing': (() => {
    const bg = `<rect x="18" y="18" width="524" height="236" rx="10" fill="#FFFBEB" stroke="#64748B" stroke-width="1.5"/>`;
    // Boy with pheasant feathers
    const feathers = `<path d="M196,144 Q168,95 142,88" stroke="#D97706" stroke-width="2.5"/><path d="M204,144 Q228,95 256,88" stroke="#D97706" stroke-width="2.5"/>`;
    const kid = feathers + person(200, 178, { shirt: '#EF4444', scale: 0.85, smile: false });
    const dad = person(340, 172, { shirt: '#3B82F6', scale: 1.08, smile: true });
    const bk = bubble(30, 34, 198, 44, ['“爸爸，班里很多同学', '觉得学唱戏不好玩。”'], 185, 146);
    const bd = bubble(318, 34, 210, 44, ['“别人怎么看没关系，', '你自己不是觉得有趣吗？”'], 348, 142);
    return frame('2021 考研英语（一）Part B · 坚持热爱', bg + kid + dad + bk + bd);
  })(),

  // 2020: Habits Split Contrast (Do Now vs Procrastinate)
  'kaoyan1-2020-writing': (() => {
    const bg = `<rect x="18" y="18" width="256" height="236" rx="10" fill="#ECFDF5" stroke="#64748B" stroke-width="1.5"/>` +
      `<rect x="286" y="18" width="256" height="236" rx="10" fill="#FEF2F2" stroke="#64748B" stroke-width="1.5"/>`;
    // Left girl at desk
    const leftDesk = `<rect x="64" y="182" width="160" height="14" rx="3" fill="#B45309"/>` +
      `<rect x="120" y="168" width="44" height="14" fill="#FFFFFF" stroke="#334155"/>` +
      person(145, 144, { shirt: '#3B82F6', scale: 0.95, sitting: true }) +
      bubble(42, 36, 208, 42, ['“尽早完成，心里踏实！”'], 145, 114);
    // Right boy slouching with phone
    const rightCouch = `<rect x="330" y="166" width="168" height="46" rx="10" fill="#CBD5E1" stroke="#475569"/>` +
      person(414, 144, { shirt: '#FB923C', scale: 0.95, smile: false, sitting: true }) +
      `<rect x="406" y="148" width="16" height="24" rx="2" fill="#0F172A"/>` +
      bubble(308, 36, 212, 42, ['“不急，拖到最后一刻再说。”'], 414, 114);
    return frame('《习惯》（2020 考研英语一）', bg + leftDesk + rightCouch);
  })(),

  // 2019: Climbers on Stone Steps ("途中")
  'kaoyan1-2019-writing': (() => {
    const bg = `<rect x="18" y="18" width="524" height="236" rx="10" fill="#F0F9FF" stroke="#64748B" stroke-width="1.5"/>`;
    const mtn = `<polygon points="18,254 220,76 420,165 542,48 542,254" fill="#E2E8F0" stroke="#94A3B8"/>`;
    const stairs = [0, 1, 2, 3, 4, 5].map((i) => `<rect x="${90 + i * 52}" y="${220 - i * 24}" width="60" height="12" fill="#94A3B8" stroke="#475569"/>`).join('');
    const pTired = person(155, 186, { shirt: '#9CA3AF', scale: 0.9, smile: false, sitting: true });
    const pUp = person(310, 116, { shirt: '#22C55E', scale: 0.95, smile: true });
    const b1 = bubble(32, 76, 152, 40, ['“太累了，我不爬了…”'], 142, 160);
    const b2 = bubble(332, 34, 192, 42, ['“歇会儿，咱们接着往上爬！”'], 322, 92);
    return frame('《途中》（2019 考研英语一）', bg + mtn + stairs + pTired + pUp + b1 + b2);
  })(),

  // 2018: Course Selection Laptop Screen ("选课进行时")
  'kaoyan1-2018-writing': (() => {
    const bg = `<rect x="18" y="18" width="524" height="236" rx="10" fill="#F8FAFC" stroke="#64748B" stroke-width="1.5"/>`;
    const screen = `<rect x="86" y="34" width="388" height="160" rx="10" fill="#1E293B"/><rect x="98" y="46" width="364" height="134" rx="6" fill="#FFFFFF"/>`;
    const cols =
      `<text x="280" y="68" text-anchor="middle" fill="#1D4ED8" font-size="13.5" font-weight="800" ${FONT}>高校选课系统</text>` +
      `<rect x="114" y="82" width="154" height="84" rx="8" fill="#EFF6FF" stroke="#3B82F6"/>` +
      `<text x="191" y="106" text-anchor="middle" fill="#1E3A8A" font-size="12" font-weight="700" ${FONT}>课程类型 A</text>` +
      `<text x="191" y="128" text-anchor="middle" fill="#334155" font-size="11.5" ${FONT}>知识新 · 重创新</text>` +
      `<text x="191" y="148" text-anchor="middle" fill="#DC2626" font-size="11.5" font-weight="700" ${FONT}>有难度</text>` +
      `<rect x="292" y="82" width="154" height="84" rx="8" fill="#ECFDF5" stroke="#10B981"/>` +
      `<text x="369" y="106" text-anchor="middle" fill="#065F46" font-size="12" font-weight="700" ${FONT}>课程类型 B</text>` +
      `<text x="369" y="128" text-anchor="middle" fill="#334155" font-size="11.5" ${FONT}>给分高 · 易通过</text>` +
      `<text x="369" y="148" text-anchor="middle" fill="#059669" font-size="11.5" font-weight="700" ${FONT}>作业少</text>`;
    const stu = person(280, 224, { shirt: '#6366F1', scale: 0.78, smile: false, sitting: true });
    return frame('《选课进行时》（2018 考研英语一）', bg + screen + cols + stu);
  })(),

  // 2017: Having Books vs Reading Books
  'kaoyan1-2017-writing': (() => {
    const bg =
      `<rect x="18" y="18" width="256" height="236" rx="10" fill="#FFF7ED" stroke="#64748B" stroke-width="1.5"/>` +
      `<rect x="286" y="18" width="256" height="236" rx="10" fill="#EFF6FF" stroke="#64748B" stroke-width="1.5"/>`;
    const shelf = `<rect x="34" y="64" width="102" height="148" fill="#92400E" stroke="#451A03"/>` +
      [88, 126, 164].map((y) => `<line x1="34" y1="${y}" x2="136" y2="${y}" stroke="#FEF3C7" stroke-width="3"/><rect x="42" y="${y - 18}" width="12" height="18" fill="#EF4444"/><rect x="58" y="${y - 16}" width="14" height="16" fill="#3B82F6"/><rect x="76" y="${y - 20}" width="12" height="20" fill="#10B981"/>`).join('');
    const leftMan = person(205, 166, { shirt: '#F59E0B', scale: 0.95, sitting: true }) +
      bubble(128, 30, 134, 42, ['“看，我有这么多书！”'], 196, 138);
    const rightStudy =
      `<rect x="340" y="184" width="150" height="12" fill="#92400E"/>` +
      `<rect x="385" y="170" width="54" height="14" fill="#FFFFFF" stroke="#334155"/>` +
      person(415, 146, { shirt: '#2563EB', scale: 0.95, sitting: true }) +
      bubble(310, 30, 212, 42, ['“我要一年读完20本书！”'], 415, 118);
    return frame('《有书与读书》（2017 考研英语一）', bg + shelf + leftMan + rightStudy);
  })(),

  // 2016: Model vs Demands
  'kaoyan1-2016-writing': (() => {
    const bg =
      `<rect x="18" y="18" width="256" height="236" rx="10" fill="#FEF2F2" stroke="#64748B" stroke-width="1.5"/>` +
      `<rect x="286" y="18" width="256" height="236" rx="10" fill="#ECFDF5" stroke="#64748B" stroke-width="1.5"/>`;
    const leftPanel =
      person(82, 168, { shirt: '#64748B', scale: 0.95, smile: false, sitting: true }) +
      `<rect x="34" y="182" width="44" height="28" fill="#0F172A"/>` +
      person(215, 174, { shirt: '#60A5FA', scale: 0.78, smile: false, sitting: true }) +
      `<rect x="176" y="190" width="80" height="10" fill="#B45309"/>` +
      bubble(42, 32, 184, 42, ['“儿子，你要好好学习！”'], 92, 138);
    const rightPanel =
      `<rect x="330" y="186" width="168" height="12" fill="#92400E"/>` +
      person(378, 152, { shirt: '#10B981', scale: 0.98, sitting: true }) +
      person(448, 160, { shirt: '#60A5FA', scale: 0.78, sitting: true }) +
      bubble(320, 32, 188, 40, ['（父子一同安静读书）'], 412, 124);
    return frame('《与其只提要求，不如做个榜样》（2016）', bg + leftPanel + rightPanel);
  })(),

  // 2015: Dinner Table with Smartphones
  'kaoyan1-2015-writing': (() => {
    const bg = `<rect x="18" y="18" width="524" height="236" rx="10" fill="#FFFBEB" stroke="#64748B" stroke-width="1.5"/>`;
    const tbl = `<ellipse cx="280" cy="176" rx="158" ry="48" fill="#FDE68A" stroke="#B45309" stroke-width="2"/>` +
      `<circle cx="240" cy="172" r="14" fill="#FCA5A5"/><circle cx="282" cy="166" r="15" fill="#86EFAC"/><circle cx="322" cy="174" r="14" fill="#93C5FD"/>`;
    const friends = [148, 226, 334, 412].map((x) =>
      person(x, 128, { shirt: '#6366F1', scale: 0.85, smile: false, sitting: true }) +
      `<rect x="${x - 6}" y="132" width="12" height="18" rx="2" fill="#0F172A"/>`
    ).join('');
    return frame('《手机时代的聚会》（2015 考研英语一）', bg + friends + tbl + `<text x="280" y="50" text-anchor="middle" fill="#991B1B" font-size="13" font-weight="700" ${FONT}>菜已上齐，四人全程低头刷手机，鸦雀无声</text>`);
  })(),

  // 2014: Holding Hands Across 30 Years ("相携")
  'kaoyan1-2014-writing': (() => {
    const bg =
      `<rect x="18" y="18" width="256" height="236" rx="10" fill="#FFF7ED" stroke="#64748B" stroke-width="1.5"/>` +
      `<rect x="286" y="18" width="256" height="236" rx="10" fill="#EFF6FF" stroke="#64748B" stroke-width="1.5"/>`;
    const lbl = `<text x="146" y="46" text-anchor="middle" fill="#B45309" font-size="14" font-weight="800" ${FONT}>三十年前</text>` +
      `<text x="414" y="46" text-anchor="middle" fill="#1D4ED8" font-size="14" font-weight="800" ${FONT}>现在</text>`;
    const l = person(120, 148, { shirt: '#F472B6', scale: 1.05 }) + person(178, 174, { shirt: '#FBBF24', scale: 0.68 }) +
      `<line x1="133" y1="158" x2="167" y2="174" stroke="#334155" stroke-width="2.5"/>`;
    const r = person(388, 148, { shirt: '#34D399', scale: 1.02 }) + person(446, 154, { shirt: '#94A3B8', hair: '#E2E8F0', scale: 0.95 }) +
      `<line x1="402" y1="158" x2="432" y2="160" stroke="#334155" stroke-width="2.5"/>`;
    return frame('《相携》（2014 考研英语一）', bg + lbl + l + r);
  })(),

  // 2013: Graduates at Crossroads ("选择")
  'kaoyan1-2013-writing': (() => {
    const bg = `<rect x="18" y="18" width="524" height="236" rx="10" fill="#F0FDF4" stroke="#64748B" stroke-width="1.5"/>`;
    const roads = [
      { label: '求职', x: 96 },
      { label: '考研', x: 212 },
      { label: '出国', x: 348 },
      { label: '创业', x: 464 },
    ].map((d) =>
      `<path d="M280,192 L${d.x},74" stroke="#94A3B8" stroke-width="22" stroke-linecap="round"/>` +
      `<rect x="${d.x - 30}" y="42" width="60" height="26" rx="5" fill="#1D4ED8"/>` +
      `<text x="${d.x}" y="60" text-anchor="middle" fill="#FFFFFF" font-size="12.5" font-weight="700" ${FONT}>${d.label}</text>`
    ).join('');
    const grads = person(252, 198, { shirt: '#1E293B', scale: 0.85, cap: true }) + person(306, 198, { shirt: '#1E293B', scale: 0.85, cap: true });
    return frame('《选择》（2013 考研英语一）', bg + roads + grads);
  })(),

  // 2012: Half-Spilled Water Bottle
  'kaoyan1-2012-writing': (() => {
    const bg = `<rect x="18" y="18" width="524" height="236" rx="10" fill="#F8FAFC" stroke="#64748B" stroke-width="1.5"/>`;
    const bottle =
      `<path d="M235,176 H312 L322,184 V196 L312,204 H235 Q225,190 235,176Z" fill="#BAE6FD" stroke="#0284C7" stroke-width="2"/>` +
      `<ellipse cx="348" cy="202" rx="34" ry="10" fill="#7DD3FC" opacity="0.75"/>`;
    const leftMan = person(128, 178, { shirt: '#64748B', scale: 0.95, smile: false, sitting: true }) +
      bubble(56, 46, 146, 40, ['“全完了！”'], 128, 146, '#FEE2E2');
    const rightMan = person(432, 174, { shirt: '#22C55E', scale: 0.95, smile: true }) +
      bubble(342, 46, 168, 40, ['“幸好还剩点儿！”'], 425, 142, '#DCFCE7');
    return frame('乐观与悲观（2012 考研英语一）', bg + bottle + leftMan + rightMan);
  })(),

  // 2011: Tourists Littering from Boat ("旅程之余")
  'kaoyan1-2011-writing': (() => {
    const bg = `<rect x="18" y="18" width="524" height="236" rx="10" fill="#E0F2FE" stroke="#64748B" stroke-width="1.5"/>`;
    const hills = `<path d="M18,120 Q130,52 260,115 T542,102 V145 H18Z" fill="#86EFAC"/>`;
    const boat = `<path d="M150,162 H410 L382,196 H178Z" fill="#92400E" stroke="#451A03" stroke-width="2"/>`;
    const tourists = person(235, 134, { shirt: '#F472B6', scale: 0.9, sitting: true }) + person(325, 134, { shirt: '#3B82F6', scale: 0.9, sitting: true });
    const trash = `<circle cx="132" cy="218" r="6" fill="#EF4444"/><rect x="195" y="222" width="16" height="8" rx="2" fill="#FDE047"/><rect x="355" y="216" width="18" height="9" rx="2" fill="#FFFFFF" stroke="#64748B"/><circle cx="428" cy="224" r="6" fill="#22C55E"/>`;
    return frame('《旅程之“余”》（2011 考研英语一）', bg + hills + tourists + boat + trash);
  })(),

  // 2010: Cultural Hotpot ("文化火锅")
  'kaoyan1-2010-writing': (() => {
    const bg = `<rect x="18" y="18" width="524" height="236" rx="10" fill="#FFF7ED" stroke="#64748B" stroke-width="1.5"/>`;
    const pot =
      `<ellipse cx="280" cy="186" rx="145" ry="42" fill="#EA580C" stroke="#7C2D12" stroke-width="2.5"/>` +
      `<ellipse cx="280" cy="176" rx="134" ry="30" fill="#FEF3C7" stroke="#DC2626" stroke-width="2"/>` +
      `<path d="M280,146 Q296,176 280,206" stroke="#DC2626" stroke-width="2"/>`;
    const cnTags = ['佛', '功夫', '礼', '道', '京剧', '老舍', '梁祝', '毕昇'].map((t, i) => {
      const col = i % 2;
      const row = Math.floor(i / 2);
      const x = 68 + col * 68;
      const y = 44 + row * 28;
      return `<rect x="${x}" y="${y}" width="58" height="22" rx="6" fill="#FEE2E2" stroke="#EF4444"/><text x="${x + 29}" y="${y + 15}" text-anchor="middle" fill="#991B1B" font-size="11.5" font-weight="700" ${FONT}>${t}</text>`;
    }).join('');
    const westTags = ['Shakespeare', 'Einstein', '天鹅湖', '启蒙', '后现代', '歌德', '解构', '幽默'].map((t, i) => {
      const col = i % 2;
      const row = Math.floor(i / 2);
      const x = 354 + col * 86;
      const y = 44 + row * 28;
      return `<rect x="${x}" y="${y}" width="78" height="22" rx="6" fill="#DBEAFE" stroke="#3B82F6"/><text x="${x + 39}" y="${y + 15}" text-anchor="middle" fill="#1E3A8A" font-size="10.5" font-weight="700" ${FONT}>${t}</text>`;
    }).join('');
    return frame('《文化“火锅”，既美味又营养》（2010）', bg + pot + cnTags + westTags);
  })(),
};

const CET6_VISUALS = {
  'cet6-2021-06-1-writing': {
    imageDesc: '【折线图 · 1980–2019年中国城镇化率变化】图画展示中国城镇人口比例自1980年19.39%持续攀升，2000年后加速增长，至2019年达60.6%，直观反映改革开放以来中国城镇化建设的巨大成就。',
    imageSvg: (() => {
      const pts = [
        { year: '1980', val: 19.39, x: 96 },
        { year: '1990', val: 26.41, x: 184 },
        { year: '2000', val: 36.22, x: 272 },
        { year: '2010', val: 49.95, x: 360 },
        { year: '2019', val: 60.6, x: 458 },
      ];
      const coords = pts.map((p) => ({ ...p, y: Math.round(212 - (p.val / 70) * 145) }));
      const poly = coords.map((p) => `${p.x},${p.y}`).join(' ');
      const dots = coords
        .map(
          (p) =>
            `<circle cx="${p.x}" cy="${p.y}" r="4.5" fill="#2563EB" stroke="#FFFFFF" stroke-width="1.5"/>` +
            `<text x="${p.x}" y="${p.y - 9}" text-anchor="middle" fill="#1E3A8A" font-size="11.5" font-weight="800" ${FONT}>${p.val}%</text>` +
            `<text x="${p.x}" y="230" text-anchor="middle" fill="#475569" font-size="11.5" font-weight="600" ${FONT}>${p.year}</text>`
        )
        .join('');
      return frame(
        'Urbanization Rate in China (1980–2019)',
        `<text x="280" y="34" text-anchor="middle" fill="#0F172A" font-size="13.5" font-weight="800" ${FONT}>中国城镇化率变化趋势图（1980–2019）</text>` +
          `<line x1="72" y1="58" x2="72" y2="212" stroke="#334155" stroke-width="1.8"/>` +
          `<line x1="72" y1="212" x2="495" y2="212" stroke="#334155" stroke-width="1.8"/>` +
          `<polyline points="${poly}" fill="none" stroke="#2563EB" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"/>` +
          dots,
        280
      );
    })(),
  },
  'cet6-2021-06-2-writing': {
    imageDesc: '【折线图 · 1990–2019年中国高等教育毛入学率变化】图画展示中国高等教育毛入学率自1990年仅3.4%稳步攀升，2000年超11%，2012年达30%，2019年跃升至51.6%（较1990年增长约15倍），展现高等教育跨越式发展成就。',
    imageSvg: (() => {
      const pts = [
        { year: '1990', val: 3.4, x: 96 },
        { year: '2000', val: 11.0, x: 210 },
        { year: '2012', val: 30.0, x: 334 },
        { year: '2019', val: 51.6, x: 458 },
      ];
      const coords = pts.map((p) => ({ ...p, y: Math.round(212 - (p.val / 60) * 145) }));
      const poly = coords.map((p) => `${p.x},${p.y}`).join(' ');
      const dots = coords
        .map(
          (p) =>
            `<circle cx="${p.x}" cy="${p.y}" r="4.5" fill="#059669" stroke="#FFFFFF" stroke-width="1.5"/>` +
            `<text x="${p.x}" y="${p.y - 9}" text-anchor="middle" fill="#065F46" font-size="11.5" font-weight="800" ${FONT}>${p.val}%</text>` +
            `<text x="${p.x}" y="230" text-anchor="middle" fill="#475569" font-size="11.5" font-weight="600" ${FONT}>${p.year}</text>`
        )
        .join('');
      return frame(
        'Gross Enrolment Ratio in Higher Education in China (1990–2019)',
        `<text x="280" y="34" text-anchor="middle" fill="#0F172A" font-size="13.5" font-weight="800" ${FONT}>中国高等教育毛入学率变化图（1990–2019）</text>` +
          `<line x1="72" y1="58" x2="72" y2="212" stroke="#334155" stroke-width="1.8"/>` +
          `<line x1="72" y1="212" x2="495" y2="212" stroke="#334155" stroke-width="1.8"/>` +
          `<polyline points="${poly}" fill="none" stroke="#059669" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"/>` +
          dots,
        280
      );
    })(),
  },
};

// Update kaoyan1.ts cleanly by replacing stub imageSvg values per section id
let k1Text = fs.readFileSync(k1Path, 'utf8');
let k1Updated = 0;
for (const [id, svg] of Object.entries(KAOYAN1_SVGS)) {
  const escapedSvg = JSON.stringify(svg); // includes outer quotes
  const re = new RegExp(`("id":\\s*"${id}"[\\s\\S]{0,6000}?"imageSvg":\\s*)"(?:[^"\\\\]|\\\\.)*"`, 'g');
  const next = k1Text.replace(re, (_, prefix) => `${prefix}${escapedSvg}`);
  if (next !== k1Text) {
    k1Text = next;
    k1Updated++;
  } else {
    console.error('Missed kaoyan1:', id);
  }
}
fs.writeFileSync(k1Path, k1Text, 'utf8');
console.log(`Updated ${k1Updated}/${Object.keys(KAOYAN1_SVGS).length} Kaoyan1 writing visuals.`);

// Update cet6.ts cleanly by injecting imageDesc & imageSvg right after paragraphs array on the 2 chart essays
let c6Text = fs.readFileSync(c6Path, 'utf8');
let c6Updated = 0;
for (const [id, payload] of Object.entries(CET6_VISUALS)) {
  const re = new RegExp(`("id":\\s*"${id}"[\\s\\S]{0,1200}?"paragraphs":\\s*\\[[\\s\\S]{0,900}?\\])(,[\\s\\S]{0,60}"questions":)`, 'g');
  const already = new RegExp(`"id":\\s*"${id}"[\\s\\S]{0,1600}?"imageSvg":`);
  if (already.test(c6Text)) {
    // replace existing
    const repRe = new RegExp(`("id":\\s*"${id}"[\\s\\S]{0,2000}?"imageSvg":\\s*)"(?:[^"\\\\]|\\\\.)*"`, 'g');
    c6Text = c6Text.replace(repRe, (_, p) => `${p}${JSON.stringify(payload.imageSvg)}`);
    c6Updated++;
  } else {
    const next = c6Text.replace(
      re,
      (_, before, after) =>
        `${before},\n        "imageDesc": ${JSON.stringify(payload.imageDesc)},\n        "imageSvg": ${JSON.stringify(payload.imageSvg)}${after}`
    );
    if (next !== c6Text) {
      c6Text = next;
      c6Updated++;
    } else {
      console.error('Missed cet6:', id);
    }
  }
}
fs.writeFileSync(c6Path, c6Text, 'utf8');
console.log(`Updated ${c6Updated}/${Object.keys(CET6_VISUALS).length} CET-6 chart writing visuals.`);
