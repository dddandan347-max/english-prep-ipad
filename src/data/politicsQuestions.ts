import type { PoliticsQuestion } from '../services/politicsHelpers';
import { HEXINKAOAN_REAL_QUESTIONS } from './politics/hexinkaoanReal';
import { MAYUAN_QUESTIONS } from './politics/mayuan';
import { MAOZHONGT_QUESTIONS } from './politics/maozhongte';
import { XISIXIANG_QUESTIONS } from './politics/xisixiang';
import { SHIGANG_QUESTIONS } from './politics/shigang';
import { SIFA_QUESTIONS } from './politics/sifa';

export const BUILTIN_POLITICS_QUESTIONS: PoliticsQuestion[] = [
  ...HEXINKAOAN_REAL_QUESTIONS,
  ...MAYUAN_QUESTIONS,
  ...MAOZHONGT_QUESTIONS,
  ...XISIXIANG_QUESTIONS,
  ...SHIGANG_QUESTIONS,
  ...SIFA_QUESTIONS,
];
