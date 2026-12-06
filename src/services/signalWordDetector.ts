export type SignalWordKind = 'contrast' | 'cause' | 'positive' | 'negative';

const CONTRAST_WORDS = new Set([
  'however', 'yet', 'but', 'nonetheless', 'nevertheless', 'whereas', 'although',
  'though', 'albeit', 'despite', 'instead', 'rather', 'ironically', 'paradoxically',
  'admittedly', 'unfortunately', 'contrary', 'conversely', 'unlike', 'still', 'while',
]);

const CAUSE_WORDS = new Set([
  'therefore', 'thus', 'hence', 'consequently', 'accordingly', 'thereby',
  'because', 'since', 'result', 'results', 'resulted', 'lead', 'leads',
  'trigger', 'triggers', 'triggered', 'prompt', 'prompts', 'prompted',
  'owing', 'due', 'attributable', 'stems', 'stem',
]);

export const POSITIVE_ATTITUDE_WORDS = new Set([
  'promising', 'vital', 'crucial', 'essential', 'compelling', 'valid', 'sound',
  'remarkable', 'unprecedented', 'beneficial', 'effective', 'efficient', 'reliable',
  'robust', 'encouraging', 'justified', 'warranted', 'indispensable', 'profound',
  'authentic', 'ingenious', 'laudable', 'favorable', 'optimistic', 'prudent',
]);

export const NEGATIVE_ATTITUDE_WORDS = new Set([
  'flawed', 'dubious', 'skeptical', 'sceptical', 'questionable', 'misleading',
  'superficial', 'exaggerated', 'futile', 'elusive', 'undermine', 'undermines',
  'undermined', 'overlook', 'overlooks', 'overlooked', 'fail', 'fails', 'failed',
  'failure', 'biased', 'fallacy', 'illusory', 'precarious', 'shortcoming',
  'shortcomings', 'unfounded', 'reckless', 'trivial', 'vulnerable', 'detrimental',
  'hamper', 'hampers', 'impede', 'curb', 'curbs', 'diminish', 'erode', 'erodes',
]);

export function detectSignalWordKind(cleanedLowerWord: string): SignalWordKind | null {
  if (!cleanedLowerWord) return null;
  if (CONTRAST_WORDS.has(cleanedLowerWord)) return 'contrast';
  if (CAUSE_WORDS.has(cleanedLowerWord)) return 'cause';
  if (POSITIVE_ATTITUDE_WORDS.has(cleanedLowerWord)) return 'positive';
  if (NEGATIVE_ATTITUDE_WORDS.has(cleanedLowerWord)) return 'negative';
  return null;
}

export const SIGNAL_WORD_CLASSES: Record<SignalWordKind, string> = {
  contrast: 'bg-rose-500/18 text-rose-800 dark:text-rose-300 border-b-2 border-rose-500/70 font-semibold',
  cause: 'bg-sky-500/15 text-sky-800 dark:text-sky-300 border-b-2 border-sky-500/70 font-semibold',
  positive: 'bg-emerald-500/15 text-emerald-800 dark:text-emerald-300 border-b-2 border-emerald-500/70 font-semibold',
  negative: 'bg-purple-500/18 text-purple-800 dark:text-purple-300 border-b-2 border-purple-500/70 font-semibold',
};
