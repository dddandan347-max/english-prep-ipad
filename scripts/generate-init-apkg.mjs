import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import { createRequire } from 'node:module';
import initSqlJs from 'sql.js';
import JSZip from 'jszip';

const require = createRequire(import.meta.url);
const wasmPath = path.resolve(process.cwd(), 'public/sql-wasm.wasm');

function stableDeckId(name) {
  let h = 2166136261;
  for (let i = 0; i < name.length; i++) {
    h ^= name.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return 1700000000000 + (h >>> 0);
}

function fieldChecksum(html) {
  const clean = html.replace(/<[^>]+>/g, '').trim();
  const digest = crypto.createHash('sha1').update(clean, 'utf8').digest();
  return digest.readUInt32BE(0);
}

const STARTER_CARDS = [
  {
    deckName: '考研英语一::阅读词汇',
    front: `<div style="font-size:12px;font-weight:700;color:#2563eb;">📖 考研英语一 · 真题熟词僻义示例卡</div><div style="font-size:26px;font-weight:800;margin-top:6px;">address</div><div style="margin-top:8px;padding:10px;border-left:4px solid #2563eb;background:#f8fafc;">Courts must <b>address</b> the structural root of digital monopolies rather than impose nominal fines.</div>`,
    back: `<div><b>v. 设法解决，处理，应对</b>（考场熟词僻义，非“地址/演讲”）</div><div style="margin-top:6px;color:#475569;">译：法院必须着手解决数字垄断的结构性根源，而不是只处以象征性罚款。</div>`,
    keyId: 'address',
    tags: '考研英一 熟词僻义 初始化',
  },
  {
    deckName: '考研英语一::长难句与翻译',
    front: `<div style="font-size:12px;font-weight:700;color:#4f46e5;">🔬 考研长难句 · 初始化示例卡</div><div style="margin-top:8px;padding:10px;border-left:4px solid #4f46e5;background:#f8fafc;">What is harder to establish is whether the productivity paradox stems from delayed organizational adaptation.</div>`,
    back: `<div><b>主干：</b>What is harder to establish (主语从句) + is + whether... (表语从句)</div><div style="margin-top:6px;"><b>精译：</b>更难确定的是，生产率悖论是否源于组织适应的滞后。</div>`,
    keyId: 'productivity_paradox_xray',
    tags: '考研英一 长难句 初始化',
  },
  {
    deckName: '英语六级::核心词汇',
    front: `<div style="font-size:12px;font-weight:700;color:#059669;">✨ 大学英语六级 · 核心高频词示例卡</div><div style="font-size:26px;font-weight:800;margin-top:6px;">resilient</div><div style="margin-top:8px;padding:10px;border-left:4px solid #059669;background:#f8fafc;">Urban ecosystems become more <b>resilient</b> when green corridors connect fragmented parks.</div>`,
    back: `<div><b>adj. 有韧性的；能迅速恢复的</b></div><div style="margin-top:6px;color:#475569;">译：当绿色走廊连接起碎片化的公园时，城市生态系统会更具韧性。</div>`,
    keyId: 'resilient',
    tags: '英语六级 核心词 初始化',
  },
];

async function main() {
  const SQL = await initSqlJs({
    locateFile: () => wasmPath,
  });
  const sqlite = new SQL.Database();
  const nowSec = Math.floor(Date.now() / 1000);
  const nowMs = Date.now();

  sqlite.run(`
    CREATE TABLE col (
      id integer primary key, crt integer not null, mod integer not null, scm integer not null,
      ver integer not null, dty integer not null, usn integer not null, ls integer not null,
      conf text not null, models text not null, decks text not null, dconf text not null, tags text not null
    );
    CREATE TABLE notes (
      id integer primary key, guid text not null, mid integer not null, mod integer not null,
      usn integer not null, tags text not null, flds text not null, sfld integer not null,
      csum integer not null, flags integer not null, data text not null
    );
    CREATE TABLE cards (
      id integer primary key, nid integer not null, did integer not null, ord integer not null,
      mod integer not null, usn integer not null, type integer not null, queue integer not null,
      due integer not null, ivl integer not null, factor integer not null, reps integer not null,
      lapses integer not null, left integer not null, odue integer not null, odid integer not null,
      flags integer not null, data text not null
    );
    CREATE TABLE revlog (
      id integer primary key, cid integer not null, usn integer not null, ease integer not null,
      ivl integer not null, lastIvl integer not null, factor integer not null, time integer not null, type integer not null
    );
    CREATE TABLE graves (usn integer not null, oid integer not null, type integer not null);
  `);

  const MODEL_ID = 1709908801000;
  const deckMap = {};
  const ensureDeckHierarchy = (fullName) => {
    const parts = fullName.split('::').map((s) => s.trim()).filter(Boolean);
    let accum = '';
    for (const part of parts) {
      accum = accum ? `${accum}::${part}` : part;
      if (!deckMap[accum]) {
        deckMap[accum] = { id: stableDeckId(accum), name: accum };
      }
    }
    return deckMap[fullName].id;
  };

  for (const c of STARTER_CARDS) {
    ensureDeckHierarchy(c.deckName);
  }

  const decksJson = {
    '1': {
      id: 1, mod: nowSec, name: 'Default', usn: 0,
      lrnToday: [0, 0], revToday: [0, 0], newToday: [0, 0], timeToday: [0, 0],
      collapsed: false, browserCollapsed: false, desc: '', dyn: 0, conf: 1, extendNew: 10, extendRev: 50,
    },
  };
  for (const d of Object.values(deckMap)) {
    decksJson[String(d.id)] = {
      id: d.id, mod: nowSec, name: d.name, usn: 0,
      lrnToday: [0, 0], revToday: [0, 0], newToday: [0, 0], timeToday: [0, 0],
      collapsed: false, browserCollapsed: false,
      desc: '研六精读 Pro 初始化牌组（导入后可在 iPad 用 URL 秒送直接加卡）',
      dyn: 0, conf: 1, extendNew: 20, extendRev: 100,
    };
  }

  const modelsJson = {
    [String(MODEL_ID)]: {
      id: MODEL_ID,
      name: '研六精读Pro·语境与长难句双模卡',
      type: 0,
      mod: nowSec,
      usn: 0,
      sortf: 0,
      did: ensureDeckHierarchy('考研英语一::阅读词汇'),
      tmpls: [
        {
          name: '真题语境记忆卡',
          ord: 0,
          qfmt: '{{Front}}',
          afmt: '{{FrontSide}}\n\n<hr id="answer">\n\n{{Back}}',
          bqfmt: '',
          bafmt: '',
          did: null,
          bfont: '',
          bsize: 0,
        },
      ],
      flds: [
        { name: 'Front', ord: 0, sticky: false, rtl: false, font: 'Arial', size: 20, media: [] },
        { name: 'Back', ord: 1, sticky: false, rtl: false, font: 'Arial', size: 20, media: [] },
        { name: 'KeyId', ord: 2, sticky: false, rtl: false, font: 'Arial', size: 12, media: [] },
      ],
      css: '.card { font-family: -apple-system, sans-serif; font-size: 17px; text-align: left; padding: 18px; }',
      latexPre: '',
      latexPost: '',
      latexsvg: false,
      req: [[0, 'any', [0]]],
      tags: [],
      vers: [],
    },
  };

  const confJson = {
    nextPos: 1, estTimes: true, activeDecks: [1], sortType: 'noteFld', timeLim: 0,
    sortBackwards: false, addToCur: true, curDeck: 1, newBury: true, newSpread: 0,
    dueCounts: true, curModel: String(MODEL_ID), collapseTime: 1200,
  };
  const dconfJson = {
    '1': {
      id: 1, mod: 0, name: 'Default', usn: 0, maxTaken: 60, autoplay: true, timer: 0, replayq: true,
      new: { bury: false, delays: [1, 10], initialFactor: 2500, ints: [1, 4, 7], order: 1, perDay: 30 },
      rev: { bury: false, ease4: 1.3, ivlFct: 1, maxIvl: 36500, perDay: 200, hardFactor: 1.2 },
      lapse: { delays: [10], leechAction: 0, leechFails: 8, minInt: 1, mult: 0 }, dyn: false,
    },
  };

  sqlite.run(`INSERT INTO col VALUES (1, ?, ?, ?, 11, 0, 0, 0, ?, ?, ?, ?, '{}')`, [
    nowSec, nowMs, nowMs,
    JSON.stringify(confJson), JSON.stringify(modelsJson),
    JSON.stringify(decksJson), JSON.stringify(dconfJson),
  ]);

  const noteStmt = sqlite.prepare(`INSERT INTO notes VALUES (?, ?, ?, ?, 0, ?, ?, ?, ?, 0, '')`);
  const cardStmt = sqlite.prepare(`INSERT INTO cards VALUES (?, ?, ?, 0, ?, 0, 0, 0, ?, 0, 0, 0, 0, 0, 0, 0, 0, '')`);

  STARTER_CARDS.forEach((c, idx) => {
    const nid = nowMs + idx * 2;
    const cid = nowMs + idx * 2 + 1;
    const did = ensureDeckHierarchy(c.deckName);
    const flds = [c.front, c.back, c.keyId].join('\x1f');
    noteStmt.run([nid, `ep_init_${nowSec}_${idx}`, MODEL_ID, nowSec, ` ${c.tags} `, flds, c.keyId, fieldChecksum(c.front)]);
    cardStmt.run([cid, nid, did, nowSec, idx + 1]);
  });
  noteStmt.free();
  cardStmt.free();

  const dbBytes = sqlite.export();
  sqlite.close();

  const zip = new JSZip();
  zip.file('collection.anki2', dbBytes);
  zip.file('media', '{}');

  const outPath = path.resolve(process.cwd(), 'EngPrep_Decks_Initializer.apkg');
  const buf = await zip.generateAsync({ type: 'nodebuffer' });
  fs.writeFileSync(outPath, buf);

  // Self-verify written .apkg integrity
  const verifyZip = await JSZip.loadAsync(fs.readFileSync(outPath));
  const checkBytes = await verifyZip.file('collection.anki2').async('uint8array');
  const checkDb = new SQL.Database(checkBytes);
  const colRow = checkDb.exec('SELECT decks, models FROM col')[0].values[0];
  const parsedDecks = JSON.parse(colRow[0]);
  const parsedModels = JSON.parse(colRow[1]);
  const cards = checkDb.exec('SELECT id, nid, did FROM cards')[0].values;
  for (const [cid, nid, did] of cards) {
    if (!parsedDecks[String(did)]) {
      throw new Error(`Card ${cid} references missing did=${did}`);
    }
  }
  console.log('Generated:', outPath, 'bytes:', buf.length);
  console.log('Decks:', Object.values(parsedDecks).map((d) => `${d.id}:${d.name}`));
  console.log('Cards verified:', cards.length, 'Model keys:', Object.keys(parsedModels));
  checkDb.close();
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
