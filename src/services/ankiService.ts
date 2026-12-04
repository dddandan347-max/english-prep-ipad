import initSqlJs from 'sql.js';
import JSZip from 'jszip';
import { shareOrDownloadFile } from './fileShare';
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
  if (item.kind === 'cloze_sentence') {
    const rawCloze = item.clozeText || item.contextSentence || '';
    const masked = rawCloze.replace(/\{\{c\d+::([^}]+)\}\}/g, '<span style="display:inline-block;min-width:64px;border-bottom:2px solid #2563eb;color:#2563eb;font-weight:700;padding:0 4px;">[ ____ ]</span>');
    const revealed = rawCloze.replace(/\{\{c\d+::([^}]+)\}\}/g, '<mark style="background:#fef08a;padding:1px 5px;border-radius:4px;font-weight:800;">$1</mark>');
    const frontHtml = `
<div class="ep-badge">🧩 真题语境挖空卡 · ${escapeHtml(item.sourceLabel)}</div>
<div class="ep-sentence">${masked}</div>
${item.lemma ? `<div style="margin-top:8px;font-size:13px;color:#6b7280;">提示词根/原型线索：${escapeHtml(item.lemma.slice(0, 2))}***</div>` : ''}
`.trim();
    const backHtml = `
<div class="ep-sec">
  <div class="ep-sec-title">🎯 还原真题原句</div>
  <div class="ep-sentence">${revealed}</div>
  ${item.contextMeaning ? `<div class="ep-ctx-meaning" style="margin-top:6px;">${escapeHtml(item.word || item.lemma || '')} → ${escapeHtml(item.contextMeaning)}</div>` : ''}
  ${item.sentenceTranslation ? `<div style="margin-top:6px;font-size:14px;color:#4b5563;">译：${escapeHtml(item.sentenceTranslation)}</div>` : ''}
</div>
`.trim();
    return { frontHtml, backHtml };
  }

  if (item.kind === 'synonym_pair') {
    const frontHtml = `
<div class="ep-badge">🔄 考研/六级同义替换卡 · ${escapeHtml(item.sourceLabel)}</div>
<div class="ep-sentence">${escapeHtml(item.questionStem || '')}</div>
<div style="margin-top:10px;font-size:13px;color:#6b7280;">回忆本题【原文原词 ⇄ 正确选项改写】与干扰项设错点</div>
`.trim();

    const backHtml = `
<div class="ep-sec">
  <div class="ep-sec-title">🎯 同义替换对照</div>
  ${item.synonymPairsHtml || ''}
</div>
${item.distractorTrap ? `<div class="ep-sec"><div class="ep-sec-title">⚠️ 干扰项设错规律</div><div>${escapeHtml(item.distractorTrap)}</div></div>` : ''}
`.trim();

    return { frontHtml, backHtml };
  }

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
 * Note: AnkiMobile URL Scheme requires the target deck & note type to already exist in Anki!
 * Uses percent-encoding (%20) rather than application/x-www-form-urlencoded (+) for iOS URLComponents.
 */
export async function sendSingleCardViaAnkiUrlScheme(item: AnkiQueueItem): Promise<void> {
  const settings = await getAppSettings();
  const { frontHtml, backHtml } = buildAnkiHtmlPair(item);
  const inlineStyledFront = `<style>${ANKI_CARD_CSS}</style>${frontHtml}`;
  const tagsStr = item.tags
    .map((t) => t.trim().replace(/\s+/g, '_'))
    .filter(Boolean)
    .join(' ');

  const targetDeck = settings.ankiUrlUseDefaultDeck
    ? 'Default'
    : item.deckName || 'Default';
  // AnkiMobile's addnote scheme requires a literal `type=` that matches a notetype NAME in the target
  // collection. Chinese builds ship the default notetype as「基础」, English builds as "Basic" — sending
  // the wrong one throws "No such notetype id" and trips Anki's consistency check on next launch.
  // 「基础」是中文版 AnkiMobile 内置的默认笔记类型（英文版叫 Basic），必然存在；
  // 「双模卡」只能靠用户先导入本 App 的 .apkg 才有，不能当兜底。
  const noteType = (settings.ankiNoteType || '').trim() || '基础';

  const frontKey = `fld${(settings.ankiFldFront || 'Front').trim() || 'Front'}`;
  const backKey = `fld${(settings.ankiFldBack || 'Back').trim() || 'Back'}`;

  const pairs: [string, string][] = [];
  if (settings.ankiProfileName.trim()) {
    pairs.push(['profile', settings.ankiProfileName.trim()]);
  }
  pairs.push(['type', noteType]);
  pairs.push(['deck', targetDeck]);
  pairs.push([frontKey, inlineStyledFront]);
  pairs.push([backKey, backHtml]);
  if (tagsStr) {
    pairs.push(['tags', tagsStr]);
  }

  const query = pairs
    .map(([k, v]) => `${encodeURIComponent(k)}=${encodeURIComponent(v)}`)
    .join('&');

  const schemeUrl = `anki://x-callback-url/addnote?${query}`;
  await db.ankiQueue.put({ ...item, exportedToAnki: true });
  window.location.href = schemeUrl;
}

function stripHtmlForChecksum(html: string): string {
  return html.replace(/<[^>]+>/g, '').trim();
}

async function computeAnkiFieldChecksum(html: string): Promise<number> {
  const clean = stripHtmlForChecksum(html);
  try {
    if (typeof crypto !== 'undefined' && crypto.subtle) {
      const bytes = new TextEncoder().encode(clean);
      const digest = await crypto.subtle.digest('SHA-1', bytes);
      const view = new DataView(digest);
      return view.getUint32(0, false);
    }
  } catch {
    // fallback below
  }
  let hash = 0;
  for (let i = 0; i < clean.length; i++) {
    hash = (hash * 31 + clean.charCodeAt(i)) >>> 0;
  }
  return hash;
}

/** #64 Smart lemma dedup when adding vocabulary flashcards */
export async function upsertVocabAnkiCard(item: AnkiQueueItem): Promise<{ merged: boolean; finalItem: AnkiQueueItem }> {
  const lemmaKey = (item.lemma || item.word || '').toLowerCase().trim();
  if (item.kind === 'vocab_context' && lemmaKey) {
    const existingAll = await db.ankiQueue.toArray();
    const match = existingAll.find(
      (x) => x.kind === 'vocab_context' && (x.lemma || x.word || '').toLowerCase().trim() === lemmaKey
    );
    if (match) {
      const mergedTags = Array.from(new Set([...(match.tags || []), ...(item.tags || [])]));
      const extraBlock = item.contextSentence && item.contextSentence !== match.contextSentence
        ? `<div class="ep-example-row"><b>[${escapeHtml(item.sourceLabel)}]</b> ${escapeHtml(item.contextSentence)}${item.contextMeaning ? ` (${escapeHtml(item.contextMeaning)})` : ''}</div>`
        : '';
      const updated: AnkiQueueItem = {
        ...match,
        tags: mergedTags,
        exportedToAnki: false,
        pastExamExamplesHtml: `${match.pastExamExamplesHtml || ''}${extraBlock}`,
        dictMeanings: match.dictMeanings || item.dictMeanings,
        polysemyNote: match.polysemyNote || item.polysemyNote,
        isPolysemy: Boolean(match.isPolysemy || item.isPolysemy),
      };
      await db.ankiQueue.put(updated);
      return { merged: true, finalItem: updated };
    }
  }
  await db.ankiQueue.put(item);
  return { merged: false, finalItem: item };
}

export async function exportSingleCardApkg(item: AnkiQueueItem): Promise<{ count: number; filename: string }> {
  return exportBatchApkg([item]);
}

/**
 * Channel 2: Pure client-side `.apkg` SQLite + ZIP package generator (`sql.js` + `jszip`)
 * Imports all selected cards into AnkiMobile or Anki Desktop in ONE tap!
 * #62 Optionally embeds Edge Neural TTS MP3 files into Anki `media`.
 */
export async function exportBatchApkg(
  items: AnkiQueueItem[],
  options?: { includeAudio?: boolean }
): Promise<{ count: number; filename: string }> {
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

  const MODEL_ID = 1709908801000;
  // Deterministic 13-digit deck ID per deck name so separate .apkg exports never collide on did
  const stableDeckId = (name: string): number => {
    let h = 2166136261;
    for (let i = 0; i < name.length; i++) {
      h ^= name.charCodeAt(i);
      h = Math.imul(h, 16777619);
    }
    return 1700000000000 + (h >>> 0);
  };
  // Map unique deck names AND every parent prefix (e.g. "考研英语一" before "考研英语一::阅读词汇")
  const deckMap: Record<string, { id: number; name: string }> = {};
  const ensureDeckHierarchy = (fullDeckName: string) => {
    const parts = fullDeckName
      .split('::')
      .map((s) => s.trim())
      .filter(Boolean);
    if (parts.length === 0) parts.push('Default');
    let accum = '';
    for (const part of parts) {
      accum = accum ? `${accum}::${part}` : part;
      if (accum === 'Default') {
        deckMap[accum] = { id: 1, name: 'Default' };
      } else if (!deckMap[accum]) {
        deckMap[accum] = { id: stableDeckId(accum), name: accum };
      }
    }
    return deckMap[parts.join('::')].id;
  };

  for (const item of items) {
    ensureDeckHierarchy(item.deckName || '考研英语一::阅读词汇');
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
    if (d.id === 1) continue;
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

  const leafDecks = Object.values(deckMap).filter((d) => d.id !== 1);
  const firstModelDeckId = (leafDecks[leafDecks.length - 1] || Object.values(deckMap)[0]).id;

  const modelsJson = {
    [String(MODEL_ID)]: {
      id: MODEL_ID,
      name: '研六精读Pro·语境与长难句双模卡',
      type: 0,
      mod: nowSec,
      usn: -1,
      sortf: 0,
      did: firstModelDeckId,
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

  const mediaFiles: { idx: string; filename: string; data: Uint8Array }[] = [];
  const mediaManifest: Record<string, string> = {};
  const settingsForAudio = options?.includeAudio ? await getAppSettings() : null;

  for (let idx = 0; idx < items.length; idx++) {
    const item = items[idx];
    const noteId = nowMs + idx * 2;
    const cardId = nowMs + idx * 2 + 1;
    const guid = `ep_${nowMs.toString(36)}_${idx}_${Math.random().toString(36).slice(2, 6)}`;
    let { frontHtml, backHtml } = buildAnkiHtmlPair(item);

    // #62 Best-effort fetch Edge Neural TTS MP3 and embed in .apkg media
    if (options?.includeAudio && settingsForAudio && mediaFiles.length < 60) {
      const spokenText = (item.word || item.lemma || item.sentence || '').trim();
      if (spokenText && /[A-Za-z]{2,}/.test(spokenText)) {
        try {
          const voice =
            settingsForAudio.ttsVoice && settingsForAudio.ttsVoice !== 'auto'
              ? settingsForAudio.ttsVoice
              : settingsForAudio.pronunciationAccent === 'uk'
              ? 'en-GB-SoniaNeural'
              : 'en-US-JennyNeural';
          const resp = await fetch(
            `./api/tts?voice=${encodeURIComponent(voice)}&rate=%2B0%25&text=${encodeURIComponent(spokenText.slice(0, 260))}`
          );
          if (resp.ok) {
            const buf = new Uint8Array(await resp.arrayBuffer());
            if (buf.byteLength > 200) {
              const mediaIdx = String(mediaFiles.length);
              const audioName = `ep_${nowSec}_${idx}.mp3`;
              mediaFiles.push({ idx: mediaIdx, filename: audioName, data: buf });
              mediaManifest[mediaIdx] = audioName;
              frontHtml = `${frontHtml}<div style="margin-top:6px;">[sound:${audioName}]</div>`;
            }
          }
        } catch {
          // Offline fallback: skip audio without aborting .apkg generation
        }
      }
    }

    const keyField = item.lemma || item.sentence?.slice(0, 40) || item.id;
    const flds = [frontHtml, backHtml, keyField].join('\x1f');
    const cleanTags = item.tags.map((t) => t.trim().replace(/\s+/g, '_')).filter(Boolean);
    const tags = cleanTags.length > 0 ? ` ${cleanTags.join(' ')} ` : '';
    const deckId = ensureDeckHierarchy(item.deckName || '考研英语一::阅读词汇');
    const csum = await computeAnkiFieldChecksum(frontHtml);

    insertNoteStmt.run([
      noteId,
      guid,
      MODEL_ID,
      nowSec,
      tags,
      flds,
      keyField,
      csum,
    ]);
    insertCardStmt.run([cardId, noteId, deckId, nowSec, idx + 1]);
  }

  insertNoteStmt.free();
  insertCardStmt.free();

  const binaryDb = sqlite.export();
  sqlite.close();

  const zip = new JSZip();
  zip.file('collection.anki2', binaryDb);
  zip.file('media', JSON.stringify(mediaManifest));
  for (const mf of mediaFiles) {
    zip.file(mf.idx, mf.data);
  }

  const dateTag = new Date().toISOString().slice(0, 10);
  const filename = `EngPrep_Anki_${dateTag}_${items.length}cards.apkg`;

  const blob = await zip.generateAsync({ type: 'blob', mimeType: 'application/octet-stream' });
  await shareOrDownloadFile(blob, filename, `导入 ${items.length} 张考研/六级真题卡到 Anki`);

  await db.ankiQueue.bulkPut(items.map((it) => ({ ...it, exportedToAnki: true })));
  return { count: items.length, filename };
}

/** #69 Export flashcard queue as TSV (for desktop Anki/Excel) or Obsidian Markdown */
export async function exportAnkiTextDeck(
  items: AnkiQueueItem[],
  format: 'tsv' | 'obsidian_md'
): Promise<string> {
  const dateTag = new Date().toISOString().slice(0, 10);
  if (format === 'tsv') {
    const cleanCell = (s: string) => s.replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ').trim();
    const lines = items.map((it) => {
      const { frontHtml, backHtml } = buildAnkiHtmlPair(it);
      const tags = it.tags.map((t) => t.replace(/\s+/g, '_')).join(' ');
      return `${cleanCell(frontHtml)}\t${cleanCell(backHtml)}\t${tags}`;
    });
    const filename = `EngPrep_Cards_${dateTag}.tsv`;
    await shareOrDownloadFile(new Blob([lines.join('\n')], { type: 'text/tab-separated-values;charset=utf-8' }), filename, 'text/tab-separated-values');
    return filename;
  }

  const mdLines: string[] = [`# 研六精读 Anki 记忆卡 (${dateTag})`, ''];
  for (const it of items) {
    const title = it.word || it.lemma || it.sentence?.slice(0, 50) || it.questionStem?.slice(0, 50) || '卡片';
    mdLines.push(`## ${title}`);
    mdLines.push(`- 来源：${it.sourceLabel} · 牌组：\`${it.deckName}\``);
    if (it.contextSentence) mdLines.push(`- 真题原句：${it.contextSentence}`);
    if (it.contextMeaning) mdLines.push(`- 语境释义：**${it.contextMeaning}**`);
    if (it.mainTrunk) mdLines.push(`- 句子主干：${it.mainTrunk}`);
    if (it.translation) mdLines.push(`- 精译：${it.translation}`);
    if (it.clozeText) mdLines.push(`- 挖空：${it.clozeText}`);
    mdLines.push('');
  }
  const filename = `EngPrep_Obsidian_${dateTag}.md`;
  await shareOrDownloadFile(new Blob([mdLines.join('\n')], { type: 'text/markdown;charset=utf-8' }), filename, 'text/markdown');
  return filename;
}
