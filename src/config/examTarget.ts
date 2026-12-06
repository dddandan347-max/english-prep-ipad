/**
 * 备考目标考试（书架顶部倒计时用）。
 *
 * 口径：2027 年 12 月初试，录取后 2028 年 9 月入学，也就是考生口中的「28 考研 /
 * 2028 考研」。名字按届次写（2028 考研），不按年份写 —— 按年份写会出现
 * 「2027 考研」实际在 2026 年底考试这种容易搞混的表述。
 */

export const EXAM_TARGET = {
  /** 初试日期。教育部惯例是 12 月倒数第二个周末，2027 年为 12/18（周六）—12/19（周日）。 */
  date: '2027-12-18',
  name: '2028 考研英语初试',
} as const;

/**
 * 历次版本里出现过的「默认值」。
 * 库里存着这些值，说明用户从没自己配过，可以安全地升级到最新目标；
 * 如果存的是别的日期，说明是用户手动设的，不许动。
 */
export const LEGACY_EXAM_DATES = ['2026-12-20'];

/**
 * 把旧默认值迁移到当前目标。
 * 就地修改传入对象（和 getAppSettings 里的合并流程配合），返回是否发生了改动。
 */
export function migrateLegacyExamTarget(settings: {
  targetExamDate?: string;
  targetExamName?: string;
}): boolean {
  const current = settings.targetExamDate;
  const isUnset = !current || LEGACY_EXAM_DATES.includes(current);
  if (!isUnset) return false;
  settings.targetExamDate = EXAM_TARGET.date;
  settings.targetExamName = EXAM_TARGET.name;
  return true;
}
