import { KAOYAN1_PAPERS } from './papers/kaoyan1';
import { CET6_PAPERS } from './papers/cet6';
import type { ExamPaper } from '@/types/exam';

export const BUILTIN_PAPERS: ExamPaper[] = [...KAOYAN1_PAPERS, ...CET6_PAPERS];
