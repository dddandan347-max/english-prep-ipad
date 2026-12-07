export const SCRATCHPAD_MIN_ZOOM = 0.5;
export const SCRATCHPAD_MAX_ZOOM = 3.0;
export const SCRATCHPAD_ZOOM_STEP = 0.25;
export const PAPER_BASE_W = 1100;
export const PAPER_BASE_H = 760;
export const PENCIL_ONLY_STORAGE_KEY = 'engprep_pencil_only';

export function clampScratchpadZoom(zoom: number): number {
  if (!Number.isFinite(zoom)) return 1;
  const clamped = Math.min(SCRATCHPAD_MAX_ZOOM, Math.max(SCRATCHPAD_MIN_ZOOM, zoom));
  return Math.round(clamped * 100) / 100;
}

export function stepScratchpadZoom(current: number, delta: number): number {
  return clampScratchpadZoom(current + delta);
}

export function getScratchpadAnchorId(page: number): string {
  const safePage = Math.max(1, Math.floor(page));
  return safePage <= 1 ? 'scratchpad' : `scratchpad::p${safePage}`;
}

export function detectMaxScratchpadPage(anchorIds: string[]): number {
  let max = 1;
  for (const id of anchorIds) {
    const m = /^scratchpad::p(\d+)$/.exec(id);
    if (m) {
      const p = Number(m[1]);
      if (Number.isFinite(p) && p > max) max = p;
    }
  }
  return max;
}

export function computePinchAnchorScroll(params: {
  oldZoom: number;
  newZoom: number;
  scrollLeft: number;
  scrollTop: number;
  focalX: number;
  focalY: number;
}): { scrollLeft: number; scrollTop: number } {
  const { oldZoom, newZoom, scrollLeft, scrollTop, focalX, focalY } = params;
  if (oldZoom <= 0 || newZoom <= 0) {
    return { scrollLeft, scrollTop };
  }
  const paperX = (scrollLeft + focalX) / oldZoom;
  const paperY = (scrollTop + focalY) / oldZoom;
  return {
    scrollLeft: Math.max(0, paperX * newZoom - focalX),
    scrollTop: Math.max(0, paperY * newZoom - focalY),
  };
}

export function loadPencilOnlyPreference(): boolean {
  try {
    return localStorage.getItem(PENCIL_ONLY_STORAGE_KEY) !== '0';
  } catch {
    return true;
  }
}

export function savePencilOnlyPreference(pencilOnly: boolean): void {
  try {
    localStorage.setItem(PENCIL_ONLY_STORAGE_KEY, pencilOnly ? '1' : '0');
  } catch {
    // ignore storage errors
  }
}
