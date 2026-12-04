const IRREGULAR_LEMMAS: Record<string, string> = {
  went: 'go',
  gone: 'go',
  goes: 'go',
  going: 'go',
  took: 'take',
  taken: 'take',
  taking: 'take',
  made: 'make',
  making: 'make',
  saw: 'see',
  seen: 'see',
  came: 'come',
  coming: 'come',
  knew: 'know',
  known: 'know',
  thought: 'think',
  brought: 'bring',
  bought: 'buy',
  caught: 'catch',
  taught: 'teach',
  sought: 'seek',
  fought: 'fight',
  wrote: 'write',
  written: 'write',
  writing: 'write',
  spoke: 'speak',
  spoken: 'speak',
  broke: 'break',
  broken: 'break',
  chose: 'choose',
  chosen: 'choose',
  drove: 'drive',
  driven: 'drive',
  rose: 'rise',
  risen: 'rise',
  fell: 'fall',
  fallen: 'fall',
  held: 'hold',
  led: 'lead',
  fed: 'feed',
  met: 'meet',
  kept: 'keep',
  slept: 'sleep',
  felt: 'feel',
  left: 'leave',
  meant: 'mean',
  sent: 'send',
  spent: 'spend',
  built: 'build',
  lent: 'lend',
  lost: 'lose',
  found: 'find',
  bound: 'bind',
  wound: 'wind',
  stood: 'stand',
  understood: 'understand',
  withstood: 'withstand',
  began: 'begin',
  begun: 'begin',
  ran: 'run',
  running: 'run',
  sang: 'sing',
  sung: 'sing',
  sank: 'sink',
  sunk: 'sink',
  shrank: 'shrink',
  shrunk: 'shrink',
  sprang: 'spring',
  sprung: 'spring',
  grew: 'grow',
  grown: 'grow',
  threw: 'throw',
  thrown: 'throw',
  flew: 'fly',
  flown: 'fly',
  drew: 'draw',
  drawn: 'draw',
  withdrew: 'withdraw',
  withdrawn: 'withdraw',
  wore: 'wear',
  worn: 'wear',
  tore: 'tear',
  torn: 'tear',
  bore: 'bear',
  borne: 'bear',
  born: 'bear',
  swore: 'swear',
  sworn: 'swear',
  stole: 'steal',
  stolen: 'steal',
  froze: 'freeze',
  frozen: 'freeze',
  woke: 'wake',
  woken: 'wake',
  shook: 'shake',
  shaken: 'shake',
  gave: 'give',
  given: 'give',
  forgave: 'forgive',
  forgiven: 'forgive',
  forbade: 'forbid',
  forbidden: 'forbid',
  hid: 'hide',
  hidden: 'hide',
  bit: 'bite',
  bitten: 'bite',
  rode: 'ride',
  ridden: 'ride',
  struck: 'strike',
  stricken: 'strike',
  dug: 'dig',
  hung: 'hang',
  swung: 'swing',
  clung: 'cling',
  flung: 'fling',
  stung: 'sting',
  spun: 'spin',
  won: 'win',
  winning: 'win',
  paid: 'pay',
  laid: 'lay',
  said: 'say',
  told: 'tell',
  sold: 'sell',
  dealt: 'deal',
  crept: 'creep',
  swept: 'sweep',
  wept: 'weep',
  leapt: 'leap',
  fled: 'flee',
  bled: 'bleed',
  sped: 'speed',
  bred: 'breed',
  children: 'child',
  men: 'man',
  women: 'woman',
  teeth: 'tooth',
  feet: 'foot',
  mice: 'mouse',
  geese: 'goose',
  oxen: 'ox',
  criteria: 'criterion',
  phenomena: 'phenomenon',
  data: 'datum',
  media: 'medium',
  analyses: 'analysis',
  crises: 'crisis',
  theses: 'thesis',
  hypotheses: 'hypothesis',
  syntheses: 'synthesis',
  emphases: 'emphasis',
  bases: 'basis',
  diagnoses: 'diagnosis',
  oases: 'oasis',
  parentheses: 'parenthesis',
  stimuli: 'stimulus',
  fungi: 'fungus',
  alumni: 'alumnus',
  nuclei: 'nucleus',
  syllabi: 'syllabus',
  curricula: 'curriculum',
  strata: 'stratum',
  bacteria: 'bacterium',
  appendices: 'appendix',
  indices: 'index',
  matrices: 'matrix',
  vertices: 'vertex',
  lives: 'life',
  wives: 'wife',
  knives: 'knife',
  wolves: 'wolf',
  halves: 'half',
  leaves: 'leaf',
  selves: 'self',
  shelves: 'shelf',
  thieves: 'thief',
  loaves: 'loaf',
  better: 'good',
  best: 'good',
  worse: 'bad',
  worst: 'bad',
  farther: 'far',
  further: 'far',
  farthest: 'far',
  furthest: 'far',
  less: 'little',
  least: 'little',
  more: 'much',
  most: 'much',
  elder: 'old',
  eldest: 'old',
  am: 'be',
  is: 'be',
  are: 'be',
  was: 'be',
  were: 'be',
  been: 'be',
  being: 'be',
  has: 'have',
  had: 'have',
  having: 'have',
  does: 'do',
  did: 'do',
  done: 'do',
};

export function cleanWordToken(raw: string): string {
  return raw
    .toLowerCase()
    .replace(/^[^a-zA-Z]+|[^a-zA-Z]+$/g, '')
    .replace(/'s$/i, '');
}

export function lemmatizeWord(raw: string, knownSet?: Set<string>): string {
  const w = cleanWordToken(raw);
  if (!w || w.length <= 2) return w;
  if (knownSet?.has(w)) return w;
  if (IRREGULAR_LEMMAS[w]) return IRREGULAR_LEMMAS[w];

  const candidates: string[] = [];

  if (w.endsWith('ies') && w.length > 4) {
    candidates.push(w.slice(0, -3) + 'y');
  }
  if (w.endsWith('ied') && w.length > 4) {
    candidates.push(w.slice(0, -3) + 'y');
  }
  if (w.endsWith('ves') && w.length > 4) {
    candidates.push(w.slice(0, -3) + 'f', w.slice(0, -3) + 'fe');
  }
  if (w.endsWith('ing') && w.length > 5) {
    const stem = w.slice(0, -3);
    candidates.push(stem, stem + 'e');
    if (stem.length >= 3 && stem[stem.length - 1] === stem[stem.length - 2]) {
      candidates.push(stem.slice(0, -1));
    }
  }
  if (w.endsWith('ed') && w.length > 4) {
    const stem = w.slice(0, -2);
    candidates.push(stem, stem + 'e', w.slice(0, -1));
    if (stem.length >= 3 && stem[stem.length - 1] === stem[stem.length - 2]) {
      candidates.push(stem.slice(0, -1));
    }
  }
  if (w.endsWith('es') && w.length > 4) {
    candidates.push(w.slice(0, -2), w.slice(0, -1));
  }
  if (w.endsWith('s') && !w.endsWith('ss') && !w.endsWith('us') && !w.endsWith('is')) {
    candidates.push(w.slice(0, -1));
  }
  if (w.endsWith('er') && w.length > 4) {
    const stem = w.slice(0, -2);
    candidates.push(stem, stem + 'e');
  }
  if (w.endsWith('est') && w.length > 5) {
    const stem = w.slice(0, -3);
    candidates.push(stem, stem + 'e');
  }

  if (knownSet) {
    for (const c of candidates) {
      if (knownSet.has(c)) return c;
    }
  }

  return candidates[0] || w;
}

export function splitParagraphIntoSentences(paragraph: string): string[] {
  if (!paragraph.trim()) return [];
  // Protect common abbreviations like U.S., Dr., Mr., Ms., Prof., vs., e.g., i.e., No., Fig.
  const protectedText = paragraph.replace(
    /\b(Mr|Mrs|Ms|Dr|Prof|Sr|Jr|vs|etc|Fig|No|St|Inc|Ltd|Co|Jan|Feb|Mar|Apr|Aug|Sept|Oct|Nov|Dec)\./gi,
    '$1∯'
  );
  const parts = protectedText
    .split(/(?<=[.!?]["'”’)\]]*)\s+(?=[A-Z(“"'\(\[\d])/)
    .map((s) => s.replace(/∯/g, '.').trim())
    .filter(Boolean);
  return parts.length > 0 ? parts : [paragraph.trim()];
}

export function computePassageComplexity(paragraphs: string[]): {
  totalWords: number;
  longSentenceCount: number;
  hardWordRatio: number;
} {
  let totalWords = 0;
  let longSentenceCount = 0;
  let longWords = 0;

  for (const para of paragraphs) {
    if (!/[A-Za-z]{2,}/.test(para)) continue;
    const sents = splitParagraphIntoSentences(para);
    for (const s of sents) {
      const words = s.match(/[A-Za-z]{2,}/g) || [];
      totalWords += words.length;
      if (words.length >= 26) longSentenceCount++;
      for (const w of words) {
        if (w.length >= 8) longWords++;
      }
    }
  }

  return {
    totalWords,
    longSentenceCount,
    hardWordRatio: totalWords > 0 ? Math.round((longWords / totalWords) * 100) : 0,
  };
}

const COMMON_PREFIXES: Array<[string, string]> = [
  ['counter', '反对/相反'],
  ['under', '在…下/不足'],
  ['super', '超级/超越'],
  ['inter', '在…之间/相互'],
  ['trans', '跨越/转移'],
  ['multi', '多…'],
  ['over', '过度/在…上'],
  ['anti', '反对/抗'],
  ['auto', '自动/自我'],
  ['fore', '预先/前面'],
  ['mis', '错误/误导'],
  ['out', '胜过/向外'],
  ['pre', '预先/在前'],
  ['pro', '向前/赞成'],
  ['sub', '在下面/次级'],
  ['dis', '否定/分离'],
  ['non', '非/不'],
  ['un', '否定/反动作'],
  ['in', '否定/向内'],
  ['im', '否定/向内'],
  ['re', '再/向后'],
  ['ex', '出/前任'],
  ['de', '去除/向下'],
  ['co', '共同'],
  ['en', '使…'],
];

const COMMON_SUFFIXES: Array<[string, string]> = [
  ['ization', '名词：…化过程'],
  ['ability', '名词：可…性'],
  ['ibility', '名词：可…性'],
  ['ation', '名词：动作/状态'],
  ['ition', '名词：行为/状态'],
  ['ment', '名词：结果/行为'],
  ['ness', '名词：性质/状态'],
  ['ity', '名词：性质/程度'],
  ['tion', '名词：行为/结果'],
  ['sion', '名词：状态/行为'],
  ['ance', '名词：性质/行为'],
  ['ence', '名词：性质/状态'],
  ['able', '形容词：可…的'],
  ['ible', '形容词：能…的'],
  ['tive', '形容词：有…倾向'],
  ['sive', '形容词：…的'],
  ['ous', '形容词：充满…的'],
  ['ful', '形容词：充满…'],
  ['less', '形容词：无/缺乏…'],
  ['ize', '动词：使…化'],
  ['ise', '动词：使…化'],
  ['ate', '动词：使/做'],
  ['ify', '动词：使成为'],
  ['ly', '副词：…地'],
  ['al', '形容词：…的'],
  ['ic', '形容词：…学的/性质'],
];

/** #65 Morphological prefix/root/suffix heuristic breakdown */
export function analyzeWordMorphology(word: string): {
  prefix?: { part: string; meaning: string };
  stem: string;
  suffix?: { part: string; meaning: string };
} | null {
  const w = word.toLowerCase().trim();
  if (w.length < 5) return null;
  let rest = w;
  let prefix: { part: string; meaning: string } | undefined;
  let suffix: { part: string; meaning: string } | undefined;

  for (const [p, m] of COMMON_PREFIXES) {
    if (rest.startsWith(p) && rest.length - p.length >= 3) {
      prefix = { part: `${p}-`, meaning: m };
      rest = rest.slice(p.length);
      break;
    }
  }
  for (const [s, m] of COMMON_SUFFIXES) {
    if (rest.endsWith(s) && rest.length - s.length >= 3) {
      suffix = { part: `-${s}`, meaning: m };
      rest = rest.slice(0, -s.length);
      break;
    }
  }
  if (!prefix && !suffix) return null;
  return { prefix, stem: rest, suffix };
}
