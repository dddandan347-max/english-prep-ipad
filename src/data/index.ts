import type { ExamCategory, ExamPaper } from '@/types/exam';

/** #80 Code-split dynamic category loader (no static mega-chunk imports on startup) */
export async function loadBuiltinPapersByCategory(category: ExamCategory): Promise<ExamPaper[]> {
  if (category === 'kaoyan1') {
    const mod = await import('./papers/kaoyan1');
    return mod.KAOYAN1_PAPERS;
  }
  if (category === 'kaoyan2') {
    const mod = await import('./papers/kaoyan2');
    return mod.KAOYAN2_PAPERS;
  }
  if (category === 'cet6') {
    const mod = await import('./papers/cet6');
    return mod.CET6_PAPERS;
  }
  return [];
}
