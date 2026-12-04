import test from 'node:test';
import assert from 'node:assert/strict';
import {
  cleanWordToken,
  lemmatizeWord,
  splitParagraphIntoSentences,
  computePassageComplexity,
  analyzeWordMorphology,
} from '../src/services/lemmatizer.ts';

test('lemmatizer cleans punctuation and restores common inflections', () => {
  assert.equal(cleanWordToken('“running,”'), 'running');
  const known = new Set(['policy', 'study', 'economy', 'analyze', 'run', 'adapt']);
  assert.equal(lemmatizeWord('policies', known), 'policy');
  assert.equal(lemmatizeWord('studied', known), 'study');
  assert.equal(lemmatizeWord('running', known), 'run');
  assert.equal(lemmatizeWord('adapts', known), 'adapt');
});

test('splitParagraphIntoSentences protects abbreviations like U.S. and Dr.', () => {
  const sents = splitParagraphIntoSentences(
    'Dr. Smith visited the U.S. yesterday. Economic policy shifted quickly! Did it work?'
  );
  assert.equal(sents.length, 3);
  assert.ok(sents[0].includes('Dr. Smith'));
});

test('computePassageComplexity counts words, long sentences, and hard-word ratio', () => {
  const longSent =
    'Contemporary macroeconomic globalization disproportionately challenges traditional regulatory institutions across industrialized municipalities throughout continental Europe and North America today.';
  const stats = computePassageComplexity([longSent]);
  assert.ok(stats.totalWords >= 18);
  assert.equal(stats.longSentenceCount, 0); // 19 words < 26 threshold
  assert.ok(stats.hardWordRatio > 50);
});

test('analyzeWordMorphology extracts prefixes and suffixes cleanly', () => {
  const res = analyzeWordMorphology('unpredictability');
  assert.ok(res);
  assert.equal(res.prefix?.part, 'un-');
  assert.equal(res.suffix?.part, '-ability');
  assert.equal(res.stem, 'predict');
});
