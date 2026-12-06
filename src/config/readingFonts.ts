export type ReadingFontKey =
  | 'serif'
  | 'literary'
  | 'sans'
  | 'humanist'
  | 'mono'
  | 'rounded';

export interface ReadingFontOption {
  key: ReadingFontKey;
  label: string;
  desc: string;
  cssFamily: string;
}

export const READING_FONT_OPTIONS: ReadingFontOption[] = [
  {
    key: 'serif',
    label: '考卷衬线',
    desc: 'Times / New York 经典真题印刷感',
    cssFamily: '"New York", "Times New Roman", Georgia, "Songti SC", "SimSun", serif',
  },
  {
    key: 'literary',
    label: '英伦书卷',
    desc: 'Palatino / Baskerville 经济学人杂志体',
    cssFamily: 'Palatino, "Palatino Linotype", "Book Antiqua", Baskerville, Georgia, "Songti SC", serif',
  },
  {
    key: 'sans',
    label: '现代无衬线',
    desc: 'SF Pro / Segoe 清晰干练屏显',
    cssFamily: '-apple-system, BlinkMacSystemFont, "SF Pro Text", "Segoe UI", "PingFang SC", system-ui, sans-serif',
  },
  {
    key: 'humanist',
    label: '人文护眼',
    desc: 'Avenir / Optima 柔和久读不累',
    cssFamily: '"Avenir Next", Avenir, Optima, "Gill Sans", "Trebuchet MS", "PingFang SC", sans-serif',
  },
  {
    key: 'mono',
    label: '等宽对齐',
    desc: 'SF Mono / Consolas 抓词与断句利器',
    cssFamily: '"SF Mono", ui-monospace, "Cascadia Mono", Consolas, Menlo, "PingFang SC", monospace',
  },
  {
    key: 'rounded',
    label: '圆润手账',
    desc: 'SF Rounded 轻松柔和笔记体',
    cssFamily: '"SF Pro Rounded", ui-rounded, "Hiragino Maru Gothic ProN", "Yuanti SC", "PingFang SC", sans-serif',
  },
];

export function resolveReadingFontCss(key?: ReadingFontKey | string): string {
  const hit = READING_FONT_OPTIONS.find((item) => item.key === key);
  return (hit || READING_FONT_OPTIONS[0]).cssFamily;
}
