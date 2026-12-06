/**
 * 篇章功能词表 · 回答「碰到这个词要注意它对文章有什么用」
 *
 * 为什么做成封闭词表而不是每次调 AI：
 *   考研阅读里的功能词是封闭集合，八类基本盖住 80% 的情况。
 *   本地词表零延迟、离线可用、结果稳定；只有表外生词才值得调一次 AI 兜底。
 *
 * 排序即优先级：同一个词若命中多类，取靠前的一类（如 still 既是转折也是程度，取转折）。
 */
import type { DiscourseRole } from '@/types/vocab';
import { NEGATIVE_ATTITUDE_WORDS, POSITIVE_ATTITUDE_WORDS } from './signalWordDetector';

export interface DiscourseRoleMeta {
  role: DiscourseRole;
  /** 四字标签，用作 chip */
  label: string;
  /** 这个词对文章的作用 */
  effect: string;
  /** 做题时该拿它干什么 */
  tactic: string;
}

export const DISCOURSE_ROLE_META: Record<DiscourseRole, DiscourseRoleMeta> = {
  contrast: {
    role: 'contrast',
    label: '逻辑转向',
    effect: '后文要推翻前文。看到它，先把前半句的判断挂起，作者真正的立场通常在转折之后。',
    tactic: '细节题与推理题的答案常落在转折后；but 之前的内容多是铺垫或他人观点。',
  },
  concession: {
    role: 'concession',
    label: '让步',
    effect: '先退一步再反驳。让步本身不是观点，让步之后（but / yet / however）才是作者站的位置。',
    tactic: '问作者态度时，让步句是干扰项的高发来源——别把退让当成立场。',
  },
  cause: {
    role: 'cause',
    label: '因果推演',
    effect: '前后句是论据与结论的关系，文章的逻辑链在这里闭合。',
    tactic: '问原因或结果的题先找它；正确项通常是同义改写，不是原词照搬。',
  },
  attribution: {
    role: 'attribution',
    label: '观点归属',
    effect: '标记这句话是谁说的：作者、研究者，还是被批评的一方。',
    tactic: '观点题先问「谁」；张冠李戴是最高频的设错方式。',
  },
  reference: {
    role: 'reference',
    label: '指代回指',
    effect: '回指上半句或上一段说过的内容，本身没有新信息。',
    tactic: '词句含义题、指代题几乎都在这里出。必须回上一句找先行词，代入原句读一遍，看单复数和逻辑是否都成立。',
  },
  attitude: {
    role: 'attitude',
    label: '态度评价',
    effect: '作者或引述者的褒贬评价，态度题的答案往往就是它。',
    tactic: '先分清是作者的态度还是被引用者的态度；转折词之后的那个才是最终态度。',
  },
  degree: {
    role: 'degree',
    label: '程度限定',
    effect: '限定论断的强度：是「主要」还是「部分」，是「几乎」还是「完全」。',
    tactic: '排除 all / only / never 这类绝对化选项时，回原文找程度词，选项强度不能超过原文。',
  },
  scope: {
    role: 'scope',
    label: '范围与频率',
    effect: '划定主语或时间的边界：some 不是 all，sometimes 不是 always。',
    tactic: '扩大或缩小范围是最常见的设错方式；选项范围必须与原文严格对齐。',
  },
};

/** 顺序即优先级 */
const ROLE_ORDER: DiscourseRole[] = [
  'contrast',
  'concession',
  'cause',
  'attribution',
  'reference',
  'attitude',
  'degree',
  'scope',
];

const ROLE_WORDS: Record<DiscourseRole, string[]> = {
  contrast: [
    'however', 'yet', 'but', 'nonetheless', 'nevertheless', 'whereas', 'although', 'though',
    'albeit', 'despite', 'instead', 'rather', 'ironically', 'paradoxically', 'conversely',
    'contrary', 'unlike', 'still', 'while', 'notwithstanding', 'otherwise',
  ],
  concession: [
    'admittedly', 'granted', 'certainly', 'indeed', 'obviously', 'undeniably', 'naturally',
    'true', 'sure', 'frankly',
  ],
  cause: [
    'therefore', 'thus', 'hence', 'consequently', 'accordingly', 'thereby', 'because', 'since',
    'result', 'results', 'resulted', 'lead', 'leads', 'led', 'trigger', 'triggers', 'triggered',
    'prompt', 'prompts', 'prompted', 'owing', 'due', 'stem', 'stems', 'attributable',
  ],
  attribution: [
    'argue', 'argues', 'argued', 'claim', 'claims', 'claimed', 'contend', 'contends',
    'maintain', 'maintains', 'suggest', 'suggests', 'suggested', 'assert', 'asserts',
    'acknowledge', 'acknowledges', 'concede', 'concedes', 'note', 'notes', 'noted',
    'insist', 'insists', 'believe', 'believes', 'regard', 'regards', 'consider', 'considers',
    'according',
  ],
  reference: [
    'this', 'that', 'these', 'those', 'such', 'former', 'latter', 'which', 'another', 'others',
  ],
  attitude: [...POSITIVE_ATTITUDE_WORDS, ...NEGATIVE_ATTITUDE_WORDS],
  degree: [
    'largely', 'mostly', 'mainly', 'partly', 'partially', 'slightly', 'somewhat', 'virtually',
    'practically', 'nearly', 'almost', 'essentially', 'fundamentally', 'considerably',
    'significantly', 'increasingly', 'highly', 'extremely', 'absolutely', 'entirely',
    'completely', 'thoroughly',
  ],
  scope: [
    'all', 'most', 'many', 'some', 'few', 'several', 'only', 'just', 'merely', 'even', 'also',
    'particularly', 'especially', 'majority', 'minority', 'every', 'any', 'none', 'nothing',
    'always', 'never', 'often', 'sometimes',
  ],
};

const WORD_TO_ROLE = new Map<string, DiscourseRole>();
for (const role of ROLE_ORDER) {
  for (const word of ROLE_WORDS[role]) {
    if (!WORD_TO_ROLE.has(word)) WORD_TO_ROLE.set(word, role);
  }
}

/** 传入选中的词或 lemma，命中则返回该类功能的标签、作用与打法 */
export function detectDiscourseRole(rawWord: string): DiscourseRoleMeta | null {
  if (!rawWord) return null;
  const key = rawWord.toLowerCase().replace(/[^a-z'-]/g, '');
  if (!key) return null;
  const role = WORD_TO_ROLE.get(key);
  return role ? DISCOURSE_ROLE_META[role] : null;
}

/** 标签配色，词详情与词档页共用 */
export const DISCOURSE_ROLE_TONE: Record<DiscourseRole, string> = {
  contrast: 'bg-rose-500/15 text-rose-700 dark:text-rose-300',
  concession: 'bg-orange-500/15 text-orange-700 dark:text-orange-300',
  cause: 'bg-sky-500/15 text-sky-700 dark:text-sky-300',
  attribution: 'bg-indigo-500/15 text-indigo-700 dark:text-indigo-300',
  reference: 'bg-amber-500/15 text-amber-700 dark:text-amber-300',
  attitude: 'bg-purple-500/15 text-purple-700 dark:text-purple-300',
  degree: 'bg-teal-500/15 text-teal-700 dark:text-teal-300',
  scope: 'bg-stone-500/15 text-stone-700 dark:text-stone-300',
};

export const DISCOURSE_ROLE_LIST: DiscourseRoleMeta[] = ROLE_ORDER.map(
  (role) => DISCOURSE_ROLE_META[role]
);
