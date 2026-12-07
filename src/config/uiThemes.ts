export type ResolvedUiThemeKey =
  | 'warm'
  | 'pure'
  | 'matcha'
  | 'sakura'
  | 'ocean'
  | 'eink'
  | 'dark'
  | 'nord'
  | 'amber_night'
  | 'oled';

export type UiThemeKey = 'auto' | ResolvedUiThemeKey;

export interface UiThemeMeta {
  key: ResolvedUiThemeKey;
  label: string;
  group: 'light' | 'dark';
  desc: string;
  isDark: boolean;
  themeColor: string;
  swatches: [string, string, string, string]; // [appBg, panelBg, textPrimary, accent]
}

export const UI_THEME_LIST: UiThemeMeta[] = [
  {
    key: 'warm',
    label: '护眼羊皮纸',
    group: 'light',
    desc: '经典暖米纸张，久读不刺眼',
    isDark: false,
    themeColor: '#f6f1e3',
    swatches: ['#f6f1e3', '#fbf8ef', '#26221b', '#1d4ed8'],
  },
  {
    key: 'pure',
    label: '极简纯白',
    group: 'light',
    desc: '清爽纸白考卷感，对比利落',
    isDark: false,
    themeColor: '#f3f4f6',
    swatches: ['#f3f4f6', '#ffffff', '#111827', '#2563eb'],
  },
  {
    key: 'matcha',
    label: '莫兰迪抹茶',
    group: 'light',
    desc: '低饱和淡雅茶绿，安静专注',
    isDark: false,
    themeColor: '#eaf1ea',
    swatches: ['#eaf1ea', '#f6faf5', '#1f2e24', '#2f7d4e'],
  },
  {
    key: 'sakura',
    label: '柔和樱花粉',
    group: 'light',
    desc: '微暖浅樱纸面，轻盈温柔',
    isDark: false,
    themeColor: '#faf0f3',
    swatches: ['#faf0f3', '#fff9fb', '#332129', '#c94978'],
  },
  {
    key: 'ocean',
    label: '冰川海盐蓝',
    group: 'light',
    desc: '清冽微蓝护眼调，条理清晰',
    isDark: false,
    themeColor: '#ebf3fa',
    swatches: ['#ebf3fa', '#f8fbff', '#172538', '#0284c7'],
  },
  {
    key: 'eink',
    label: '墨水屏高对比',
    group: 'light',
    desc: 'Kindle 质感纯黑线框零阴影',
    isDark: false,
    themeColor: '#f2f2f0',
    swatches: ['#f2f2f0', '#ffffff', '#0a0a0a', '#111111'],
  },
  {
    key: 'dark',
    label: '曜石暗夜',
    group: 'dark',
    desc: '经典柔和深灰，夜间刷题首选',
    isDark: true,
    themeColor: '#14171c',
    swatches: ['#14171c', '#1c2026', '#e5e7eb', '#60a5fa'],
  },
  {
    key: 'nord',
    label: '北欧极光蓝',
    group: 'dark',
    desc: '深海冷冽雾蓝，理工推导极佳',
    isDark: true,
    themeColor: '#1a202c',
    swatches: ['#1a202c', '#222938', '#e2e8f0', '#38bdf8'],
  },
  {
    key: 'amber_night',
    label: '深夜咖啡馆',
    group: 'dark',
    desc: '暖棕低蓝光琥珀色调，夜背护眼',
    isDark: true,
    themeColor: '#181411',
    swatches: ['#181411', '#221c17', '#f3e8d8', '#f59e0b'],
  },
  {
    key: 'oled',
    label: '纯黑 OLED',
    group: 'dark',
    desc: '极暗纯黑省电底色，锐利纤细边框',
    isDark: true,
    themeColor: '#060709',
    swatches: ['#060709', '#101216', '#f1f5f9', '#818cf8'],
  },
];

const THEME_MAP = new Map<ResolvedUiThemeKey, UiThemeMeta>(
  UI_THEME_LIST.map((t) => [t.key, t])
);

export function resolveUiTheme(
  setting: UiThemeKey | string | undefined,
  sysDark: boolean
): ResolvedUiThemeKey {
  if (!setting || setting === 'auto') {
    return sysDark ? 'dark' : 'warm';
  }
  if (THEME_MAP.has(setting as ResolvedUiThemeKey)) {
    return setting as ResolvedUiThemeKey;
  }
  return 'warm';
}

export function getUiThemeMeta(key: ResolvedUiThemeKey): UiThemeMeta {
  return THEME_MAP.get(key) || UI_THEME_LIST[0];
}
