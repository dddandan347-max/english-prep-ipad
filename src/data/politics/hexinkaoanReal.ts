import type { PoliticsQuestion } from '../../services/politicsHelpers';
import { HEXINKAOAN_REAL_P13 } from './hexinkaoanRealP13';
import { HEXINKAOAN_REAL_P45 } from './hexinkaoanRealP45';

export const HEXINKAOAN_REAL_QUESTIONS: PoliticsQuestion[] = [
  ...HEXINKAOAN_REAL_P13,
  ...HEXINKAOAN_REAL_P45,
];
