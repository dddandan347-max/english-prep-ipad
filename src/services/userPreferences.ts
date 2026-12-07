export type PencilDoubleTapAction = 'toggle_eraser' | 'toggle_red_pen' | 'undo' | 'add_page';

export interface PencilDoubleTapOption {
  value: PencilDoubleTapAction;
  label: string;
  description: string;
}

export const PENCIL_DOUBLE_TAP_OPTIONS: PencilDoubleTapOption[] = [
  { value: 'toggle_eraser', label: '切换橡皮擦 / 钢笔', description: '最常用：快速擦除笔迹后再写' },
  { value: 'toggle_red_pen', label: '切换红笔批注', description: '在当前笔色与红色纠错笔间切换' },
  { value: 'undo', label: '撤销上一笔', description: '双击立即撤回刚才写的最后一笔' },
  { value: 'add_page', label: '新增一页草稿纸', description: '做大题算不够用时双击直接加一页' },
];

const K_PENCIL_DOUBLE_TAP = 'engprep_pencil_double_tap_v1';

export function loadPencilDoubleTapAction(): PencilDoubleTapAction {
  try {
    if (typeof localStorage === 'undefined') return 'toggle_eraser';
    const raw = localStorage.getItem(K_PENCIL_DOUBLE_TAP);
    if (
      raw === 'toggle_eraser' ||
      raw === 'toggle_red_pen' ||
      raw === 'undo' ||
      raw === 'add_page'
    ) {
      return raw;
    }
  } catch {
    // ignore
  }
  return 'toggle_eraser';
}

export function savePencilDoubleTapAction(action: PencilDoubleTapAction): void {
  try {
    if (typeof localStorage === 'undefined') return;
    localStorage.setItem(K_PENCIL_DOUBLE_TAP, action);
  } catch {
    // ignore
  }
}

export type HotkeyActionId =
  | 'prevQuestion'
  | 'nextQuestion'
  | 'toggleAnswer'
  | 'aiExplain'
  | 'clearDraft'
  | 'fullscreenPad'
  | 'addPage'
  | 'toggleRedPen';

export type CustomHotkeyMap = Record<HotkeyActionId, string>;

export const DEFAULT_CUSTOM_HOTKEYS: CustomHotkeyMap = {
  prevQuestion: 'ArrowLeft',
  nextQuestion: 'ArrowRight',
  toggleAnswer: 'Space',
  aiExplain: 'KeyE',
  clearDraft: 'KeyC',
  fullscreenPad: 'KeyF',
  addPage: 'KeyN',
  toggleRedPen: 'KeyR',
};

export const HOTKEY_ACTION_LABELS: Record<HotkeyActionId, string> = {
  prevQuestion: '上一题',
  nextQuestion: '下一题',
  toggleAnswer: '展开 / 收起答案',
  aiExplain: 'AI 解析此题',
  clearDraft: '清空本页草稿',
  fullscreenPad: '全屏 / 退出演算纸',
  addPage: '新增一页草稿纸',
  toggleRedPen: '切换红笔 / 原笔色',
};

const K_HOTKEYS = 'engprep_custom_hotkeys_v1';

export function loadCustomHotkeys(): CustomHotkeyMap {
  try {
    if (typeof localStorage === 'undefined') return { ...DEFAULT_CUSTOM_HOTKEYS };
    const raw = localStorage.getItem(K_HOTKEYS);
    if (!raw) return { ...DEFAULT_CUSTOM_HOTKEYS };
    const parsed = JSON.parse(raw) as Partial<CustomHotkeyMap>;
    const merged: CustomHotkeyMap = { ...DEFAULT_CUSTOM_HOTKEYS };
    for (const key of Object.keys(DEFAULT_CUSTOM_HOTKEYS) as HotkeyActionId[]) {
      if (typeof parsed[key] === 'string' && parsed[key]!.trim()) {
        merged[key] = parsed[key]!.trim();
      }
    }
    return merged;
  } catch {
    return { ...DEFAULT_CUSTOM_HOTKEYS };
  }
}

export function saveCustomHotkeys(map: CustomHotkeyMap): void {
  try {
    if (typeof localStorage === 'undefined') return;
    localStorage.setItem(K_HOTKEYS, JSON.stringify(map));
  } catch {
    // ignore
  }
}

export function resetCustomHotkeys(): CustomHotkeyMap {
  try {
    if (typeof localStorage !== 'undefined') {
      localStorage.removeItem(K_HOTKEYS);
    }
  } catch {
    // ignore
  }
  return { ...DEFAULT_CUSTOM_HOTKEYS };
}

export function matchesHotkey(
  e: { code?: string; key?: string; ctrlKey?: boolean; metaKey?: boolean; altKey?: boolean },
  binding: string
): boolean {
  if (!binding || e.ctrlKey || e.metaKey || e.altKey) return false;
  const target = binding.trim();
  if (!target) return false;
  if (e.code && e.code.toLowerCase() === target.toLowerCase()) return true;
  if (e.key) {
    const k = e.key;
    if (target === 'Space' && (k === ' ' || k === 'Spacebar')) return true;
    if (/^Key([A-Z])$/i.test(target)) {
      const letter = target.slice(3).toLowerCase();
      if (k.toLowerCase() === letter) return true;
    }
    if (/^Digit([0-9])$/i.test(target)) {
      if (k === target.slice(5)) return true;
    }
    if (k.toLowerCase() === target.toLowerCase()) return true;
  }
  return false;
}

export function formatHotkeyLabel(code: string): string {
  const c = (code || '').trim();
  if (!c) return '未设置';
  if (c === 'ArrowLeft') return '←';
  if (c === 'ArrowRight') return '→';
  if (c === 'ArrowUp') return '↑';
  if (c === 'ArrowDown') return '↓';
  if (c === 'Space') return 'Space';
  if (c === 'Enter') return 'Enter';
  if (c === 'Escape') return 'Esc';
  if (c === 'Tab') return 'Tab';
  if (c.startsWith('Key') && c.length === 4) return c.slice(3).toUpperCase();
  if (c.startsWith('Digit') && c.length === 6) return c.slice(5);
  return c;
}

export interface CustomSubjectChannel {
  id: string;
  label: string;
  icon: string;
  pathPrefix: string;
}

const K_CUSTOM_CHANNELS = 'engprep_custom_channels_v1';

export function loadCustomChannels(): CustomSubjectChannel[] {
  try {
    if (typeof localStorage === 'undefined') return [];
    const raw = localStorage.getItem(K_CUSTOM_CHANNELS);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return parsed
      .filter(
        (c): c is CustomSubjectChannel =>
          Boolean(c) &&
          typeof c.id === 'string' &&
          typeof c.label === 'string' &&
          typeof c.pathPrefix === 'string' &&
          c.label.trim().length > 0 &&
          c.pathPrefix.trim().length > 0
      )
      .map((c) => ({
        id: c.id,
        label: c.label.trim(),
        icon: typeof c.icon === 'string' && c.icon.trim() ? c.icon.trim() : '📘',
        pathPrefix: c.pathPrefix.trim().replace(/\\/g, '/').replace(/^\/+|\/+$/g, ''),
      }));
  } catch {
    return [];
  }
}

export function saveCustomChannels(list: CustomSubjectChannel[]): void {
  try {
    if (typeof localStorage === 'undefined') return;
    localStorage.setItem(K_CUSTOM_CHANNELS, JSON.stringify(list));
    if (typeof window !== 'undefined') {
      window.dispatchEvent(new CustomEvent('engprep-custom-channels'));
    }
  } catch {
    // ignore
  }
}

export function computeVirtualWindow(
  totalCount: number,
  scrollTop: number,
  viewportHeight: number,
  itemHeight: number,
  overscan = 8
): { startIndex: number; endIndex: number; totalHeight: number; offsetTop: number } {
  const safeTotal = Math.max(0, totalCount);
  const safeItemH = Math.max(16, itemHeight);
  const safeViewportH = Math.max(safeItemH, viewportHeight || 600);
  const safeScrollTop = Math.max(0, scrollTop);
  const totalHeight = safeTotal * safeItemH;

  if (safeTotal === 0) {
    return { startIndex: 0, endIndex: 0, totalHeight: 0, offsetTop: 0 };
  }

  const rawStart = Math.floor(safeScrollTop / safeItemH) - overscan;
  const visibleCount = Math.ceil(safeViewportH / safeItemH) + overscan * 2;
  const startIndex = Math.max(0, Math.min(safeTotal - 1, rawStart));
  const endIndex = Math.min(safeTotal, startIndex + visibleCount);
  return {
    startIndex,
    endIndex,
    totalHeight,
    offsetTop: startIndex * safeItemH,
  };
}

export interface BackupCounts {
  attempts: number;
  inkStrokes: number;
  ankiQueue: number;
  wordNotes: number;
  customPapers?: number;
}

export function computeArchiveDiff(
  archive: BackupCounts,
  current: BackupCounts
): Array<{
  key: keyof BackupCounts;
  label: string;
  archiveVal: number;
  currentVal: number;
  delta: number;
}> {
  const specs: Array<{ key: keyof BackupCounts; label: string }> = [
    { key: 'attempts', label: '做题记录' },
    { key: 'inkStrokes', label: '手写笔迹' },
    { key: 'ankiQueue', label: 'Anki 制卡' },
    { key: 'wordNotes', label: '生词笔记' },
  ];
  return specs.map(({ key, label }) => {
    const archiveVal = Number(archive[key] || 0);
    const currentVal = Number(current[key] || 0);
    return {
      key,
      label,
      archiveVal,
      currentVal,
      delta: archiveVal - currentVal,
    };
  });
}
