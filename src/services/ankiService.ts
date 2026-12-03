import initSqlJs from 'sql.js';
import JSZip from 'jszip';
import { Capacitor } from '@capacitor/core';
import { Filesystem, Directory } from '@capacitor/filesystem';
import { Share } from '@capacitor/share';
import type { AnkiQueueItem } from '@/types/anki';
import { db, getAppSettings } from '@/db/database';

function escapeHtml(text: string): string {
  return text
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

function highlightTargetWordInSentence(sentence: string, word: string, lemma?: string): string {
  const escapedSentence = escapeHtml(sentence);
  const targets = Array.from(new Set([word, lemma].filter(Boolean) as string[])).map((t) =>
    t.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')
  );
  if (targets.length === 0) return escapedSentence;
  const regex = new RegExp(`\\b(${targets.join('|')})(?:s|es|ed|ing|d)?\\b`, 'gi');
  return escapedSentence.replace(
    regex,
    '<span class="ep-hl">$&</span>'
  );
}

const ANKI_CARD_CSS = `
.card {
  font-family: -apple-system, BlinkMacSystemFont, "SF Pro Text", "PingFang SC", sans-serif;
  font-size: 17px;
  line-height: 1.65;
  color: #1f2937;
  background-color: #fbf8ef;
  padding: 20px;
  text-align: left;
}
.nightMode.card {
  background-color: #181b20;
  color: #e5e7eb;
}
.ep-badge {
  display: inline-block;
  font-size: 12px;
  font-weight: 600;
  padding: 2px 8px;
  border-radius: 999px;
  background: #dbeafe;
  color: #1d4ed8;
  margin-bottom: 10px;
}
.nightMode .ep-badge {
  background: #1e3a8a;
  color: #93c5fd;
}
.ep-poly-badge {
  display: inline-block;
  font-size: 12px;
  font-weight: 700;
  padding: 2px 8px;
  border-radius: 6px;
  background: #fee2e2;
  color: #dc2626;
  margin-left: 6px;
}
.ep-word {
  font-size: 28px;
  font-weight: 800;
  color: #111827;
  letter-spacing: -0.02em;
}
.nightMode .ep-word { color: #f9fafb; }
.ep-phonetic {
  font-size: 15px;
  color: #6b7280;
  margin-left: 8px;
}
.ep-sentence {
  margin-top: 14px;
  padding: 14px 16px;
  border-left: 4px solid #2563eb;
  background: rgba(37, 99, 235, 0.06);
  border-radius: 0 10px 10px 0;
  font-size: 17px;
}
.ep-hl {
  font-weight: 800;
  color: #1d4ed8;
  background: rgba(251, 191, 36, 0.35);
  padding: 0 4px;
  border-radius: 4px;
}
.nightMode .ep-hl { color: #93c5fd; background: rgba(245, 158, 11, 0.28); }
.ep-sec {
  margin-top: 14px;
  padding-top: 12px;
  border-top: 1px dashed rgba(156, 163, 175, 0.4);
}
.ep-sec-title {
  font-size: 13px;
  font-weight: 700;
  color: #4b5563;
  text-transform: uppercase;
  margin-bottom: 4px;
}
.nightMode .ep-sec-title { color: #9ca3af; }
.ep-ctx-meaning {
  font-size: 20px;
  font-weight: 700;
  color: #b45309;
}
.nightMode .ep-ctx-meaning { color: #fbbf24; }
`;

export function buildAnkiHtmlPair(item: AnkiQueueItem): { frontHtml: string; backHtml: string } {
  if (item.kind === 'sentence_xray') {
    const frontHtml = `
<div class="ep-badge">🔬 考研长难句拆解 · ${escapeHtml(item.sourceLabel)}</div>
<div class="ep-sentence">${escapeHtml(item.sentence || '')}</div>
<div style="margin-top:10px;font-size:13px;color:#6b7280;">请先在脑海中切分【主谓宾主干】与【修饰从句】并口译</div>
`.trim();

    const backHtml = `
<div class="ep-sec">
  <div class="ep-sec-title">🎯 句子核心主干 (Main Trunk)</div>
  <div class="ep-ctx-meaning">${escapeHtml(item.mainTrunk || '')}</div>
</div>
${item.clausesHtml ? `<div class="ep-sec"><div class="ep-sec-title">🧩 从句与修饰层级</div>${item.clausesHtml}</div>` : ''}
<div class="ep-sec">
  <div class="ep-sec-title">✅ 采分标准精译</div>
  <div>${escapeHtml(item.translation || '')}</div>
</div>
${item.keyPhrasesHtml ? `<div class="ep-sec"><div class="ep-sec-title">📌 核心词组亮点</div>${item.keyPhrasesHtml}</div>` : ''}
`.trim();

    return { frontHtml, backHtml };
  }

  // vocab_context card
  const highlighted = highlightTargetWordInSentence(
    item.contextSentence || '',
    item.word || '',
    item.lemma
  );
  const frontHtml = `
<div class="ep-badge">📖 真题语境词汇 · ${escapeHtml(item.sourceLabel)}</div>
<div>
  <span class="ep-word">${escapeHtml(item.lemma || item.word || '')}</span>
  ${item.phonetic ? `<span class="ep-phonetic">${escapeHtml(item.phonetic)}</span>` : ''}
</div>
<div class="ep-sentence">${highlighted}</div>
`.trim();

  const backHtml = `
<div class="ep-sec">
  <div class="ep-sec-title">🎯 本句精准语境义 ${item.isPolysemy ? '<span class="ep-poly-badge">⚠️ 熟词僻义考点</span>' : ''}</div>
  <div class="ep-ctx-meaning">${escapeHtml(item.contextMeaning || item.dictMeanings || '')}</div>
  ${item.polysemyNote ? `<div style="font-size:14px;color:#dc2626;margin-top:4px;">💡 ${escapeHtml(item.polysemyNote)}</div>` : ''}
  ${item.sentenceTranslation ? `<div style="margin-top:6px;font-size:15px;color:#4b5563;">译：${escapeHtml(item.sentenceTranslation)}</div>` : ''}
</div>
${item.dictMeanings ? `<div class="ep-sec"><div class="ep-sec-title">📚 大纲核心释义</div><div>${escapeHtml(item.dictMeanings)}</div></div>` : ''}
${item.confusablesHtml ? `<div class="ep-sec"><div class="ep-sec-title">⚡ 形近易混词对比</div>${item.confusablesHtml}</div>` : ''}
${item.pastExamExamplesHtml ? `<div class="ep-sec"><div class="ep-sec-title">🔥 历年真题同源例句</div>${item.pastExamExamplesHtml}</div>` : ''}
`.trim();

  return { frontHtml, backHtml };
}

/**
 * Channel 1: Direct iPadOS AnkiMobile URL Scheme (`anki://x-callback-url/addnote`)
 * Jumps to AnkiMobile, creates the formatted card in 0.3s, and automatically returns via `x-success=engprep://`
 */
export async function sendSingleCardViaAnkiUrlScheme(item: AnkiQueueItem): Promise<void> {
  const settings = await getAppSettings();
  const { frontHtml, backHtml } = buildAnkiHtmlPair(item);
  const inlineStyledFront = `<style>${ANKI_CARD_CSS}</style>${frontHtml}`;
  const tagsStr = item.tags.map((t) => t.replace(/\s+/g, '_')).join(' ');

  const params = new URLSearchParams();
  if (settings.ankiProfileName.trim()) {
    params.set('profile', settings.ankiProfileName.trim());
  }
  params.set('type', 'Basic');
  params.set('deck', item.deckName);
  params.set('fldFront', inlineStyledFront);
  params.set('fldBack', backHtml);
  if (tagsStr) {
    params.set('tags', tagsStr);
  }
  params.set('x-success', 'engprep://anki-added');

  const schemeUrl = `anki://x-callback-url/addnote?${params.toString()}`;
  await db.ankiQueue.put({ ...item, exportedToAnki: true });
  window.location.href = schemeUrl;
}

function sha1FieldChecksum(str: string): number {
  let hash = 0;
  for (let i = 0; i < str.length; i++) {
    hash = (hash * 31 + str.charCodeAt(i)) >>> 0;
  }
  return hash;
}

/**
 * Channel 2: Pure client-side `.apkg` SQLite + ZIP package generator (`sql.js` + `jszip`)
 * Imports all selected cards into AnkiMobile or Anki Desktop in ONE tap!
 */
export async function exportBatchApkg(items: AnkiQueueItem[]): Promise<{ count: number; filename: string }> {
  if (items.length === 0) {
    throw new Error('当前待导出卡片篮为空');
  }

  const SQL = await initSqlJs({
    locateFile: () => './sql-wasm.wasm',
  });

  const sqlite = new SQL.Database();
  const nowSec = Math.floor(Date.now() / 1000);
  const nowMs = Date.now();

  sqlite.run(`
    CREATE TABLE col (
      id integer primary key,
      crt integer not null,
      mod integer not null,
      scm integer not null,
      ver integer not null,
      dty integer not null,
      usn integer not null,
      ls integer not null,
      conf text not null,
      models text not null,
      decks text not null,
      dconf text not null,
      tags text not null
    );
    CREATE TABLE notes (
      id integer primary key,
      guid text not null,
      mid integer not null,
      mod integer not null,
      usn integer not null,
      tags text not null,
      flds text not null,
      sfld integer not null,
      csum integer not null,
      flags integer not null,
      data text not null
    );
    CREATE TABLE cards (
      id integer primary key,
      nid integer not null,
      did integer not null,
      ord integer not null,
      mod integer not null,
      usn integer not null,
      type integer not null,
      queue integer not null,
      due integer not null,
      ivl integer not null,
      factor integer not null,
      reps integer not null,
      lapses integer not null,
      left integer not null,
      odue integer not null,
      odid integer not null,
      flags integer not null,
      data text not null
    );
    CREATE TABLE revlog (
      id integer primary key,
      cid integer not null,
      usn integer not null,
      ease integer not null,
      ivl integer not null,
      lastIvl integer not null,
      factor integer not null,
      time integer not null,
      type integer not null
    );
    CREATE TABLE graves (
      usn integer not null,
      oid integer not null,
      type integer not null
    );
  `);

  const MODEL_ID = 1709908801;
  // Map unique deck names to deterministic deck IDs
  const deckMap: Record<string, { id: number; name: string }> = {};
  let deckSeq = 1709910001;
  for (const item of items) {
    const dName = item.deckName || '考研英语一::阅读词汇';
    if (!deckMap[dName]) {
      deckMap[dName] = { id: deckSeq++, name: dName };
    }
  }

  const decksJson: Record<string, unknown> = {
    '1': {
      id: 1,
      mod: nowSec,
      name: 'Default',
      usn: -1,
      lrnToday: [0, 0],
      revToday: [0, 0],
      newToday: [0, 0],
      timeToday: [0, 0],
      collapsed: false,
      browserCollapsed: false,
      desc: '',
      dyn: 0,
      conf: 1,
      extendNew: 10,
      extendRev: 50,
    },
  };

  for (const d of Object.values(deckMap)) {
    decksJson[String(d.id)] = {
      id: d.id,
      mod: nowSec,
      name: d.name,
      usn: -1,
      lrnToday: [0, 0],
      revToday: [0, 0],
      newToday: [0, 0],
      timeToday: [0, 0],
      collapsed: false,
      browserCollapsed: false,
      desc: '由「研六精读 Pro」iPad App 自动导出的真题语境生词与长难句牌组',
      dyn: 0,
      conf: 1,
      extendNew: 20,
      extendRev: 100,
    };
  }

  const modelsJson = {
    [String(MODEL_ID)]: {
      id: MODEL_ID,
      name: '研六精读Pro·语境与长难句双模卡',
      type: 0,
      mod: nowSec,
      usn: -1,
      sortf: 0,
      did: Object.values(deckMap)[0].id,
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
      css: ANKI_CARD_CSS,
      latexPre: '',
      latexPost: '',
      latexsvg: false,
      req: [[0, 'any', [0]]],
      tags: [],
      vers: [],
    },
  };

  const confJson = {
    nextPos: 1,
    estTimes: true,
    activeDecks: [1],
    sortType: 'noteFld',
    timeLim: 0,
    sortBackwards: false,
    addToCur: true,
    curDeck: 1,
    newBury: true,
    newSpread: 0,
    dueCounts: true,
    curModel: String(MODEL_ID),
    collapseTime: 1200,
  };

  const dconfJson = {
    '1': {
      id: 1,
      mod: 0,
      name: 'Default',
      usn: 0,
      maxTaken: 60,
      autoplay: true,
      timer: 0,
      replayq: true,
      new: { bury: false, delays: [1, 10], initialFactor: 2500, ints: [1, 4, 7], order: 1, perDay: 30 },
      rev: { bury: false, ease4: 1.3, ivlFct: 1, maxIvl: 36500, perDay: 200, hardFactor: 1.2 },
      lapse: { delays: [10], leechAction: 0, leechFails: 8, minInt: 1, mult: 0 },
      dyn: false,
    },
  };

  sqlite.run(
    `INSERT INTO col VALUES (1, ?, ?, ?, 11, 0, 0, 0, ?, ?, ?, ?, '{}')`,
    [
      nowSec,
      nowMs,
      nowMs,
      JSON.stringify(confJson),
      JSON.stringify(modelsJson),
      JSON.stringify(decksJson),
      JSON.stringify(dconfJson),
    ]
  );

  const insertNoteStmt = sqlite.prepare(
    `INSERT INTO notes VALUES (?, ?, ?, ?, -1, ?, ?, ?, ?, 0, '')`
  );
  const insertCardStmt = sqlite.prepare(
    `INSERT INTO cards VALUES (?, ?, ?, 0, ?, -1, 0, 0, ?, 0, 0, 0, 0, 0, 0, 0, 0, '')`
  );

  items.forEach((item, idx) => {
    const noteId = nowMs + idx * 2;
    const cardId = nowMs + idx * 2 + 1;
    const guid = `ep_${item.id.slice(-10)}_${idx}`;
    const { frontHtml, backHtml } = buildAnkiHtmlPair(item);
    const keyField = item.lemma || item.sentence?.slice(0, 40) || item.id;
    const flds = [frontHtml, backHtml, keyField].join('\x1f');
    const tags = ` ${item.tags.map((t) => t.replace(/\s+/g, '_')).join(' ')} `;
    const deckId = deckMap[item.deckName || '考研英语一::阅读词汇'].id;

    insertNoteStmt.run([
      noteId,
      guid,
      MODEL_ID,
      nowSec,
      tags,
      flds,
      keyField,
      sha1FieldChecksum(frontHtml),
    ]);
    insertCardStmt.run([cardId, noteId, deckId, nowSec, idx + 1]);
  });

  insertNoteStmt.free();
  insertCardStmt.free();

  const binaryDb = sqlite.export();
  sqlite.close();

  const zip = new JSZip();
  zip.file('collection.anki2', binaryDb);
  zip.file('media', '{}');

  const dateTag = new Date().toISOString().slice(0, 10);
  const filename = `EngPrep_Anki_${dateTag}_${items.length}cards.apkg`;

  if (Capacitor.isNativePlatform()) {
    const base64Zip = await zip.generateAsync({ type: 'base64' });
    const saved = await Filesystem.writeFile({
      path: filename,
      data: base64Zip,
      directory: Directory.Cache,
    });
    await Share.share({
      title: `导入 ${items.length} 张考研/六级真题卡到 Anki`,
      url: saved.uri,
      dialogTitle: '选择「Anki」一键批量导入卡片',
    });
  } else {
    const blob = await zip.generateAsync({ type: 'blob' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = filename;
    document.body.appendChild(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 5000);
  }

  await db.ankiQueue.bulkPut(items.map((it) => ({ ...it, exportedToAnki: true })));
  return { count: items.length, filename };
}
