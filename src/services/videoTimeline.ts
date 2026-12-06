export interface TranscriptSegment {
  startSec: number;
  endSec: number;
  text: string;
}

export function formatClock(sec: number): string {
  const s = Math.max(0, Math.floor(Number.isFinite(sec) ? sec : 0));
  const m = Math.floor(s / 60);
  const r = s % 60;
  return `${String(m).padStart(2, '0')}:${String(r).padStart(2, '0')}`;
}

export function tokenizeEnglishWords(text: string): string[] {
  return (text.toLowerCase().match(/[a-z]{4,}/g) || []).slice(0, 14);
}

/**
 * Monotonically aligns foreign-journal paragraphs to Whisper transcript segments
 * using keyword overlap across a 3-segment sliding window.
 */
export function matchParagraphTimestamps(
  paragraphs: string[],
  segments: TranscriptSegment[]
): Array<{ paraIdx: number; startSec: number | null }> {
  if (segments.length === 0 || paragraphs.length === 0) {
    return paragraphs.map((_, paraIdx) => ({ paraIdx, startSec: null }));
  }
  const segTokens = segments.map((seg) => new Set(tokenizeEnglishWords(seg.text)));
  let minSegIdx = 0;
  return paragraphs.map((para, paraIdx) => {
    const words = tokenizeEnglishWords(para);
    if (words.length === 0) return { paraIdx, startSec: null };
    let bestScore = 0;
    let bestIdx = -1;
    for (let i = minSegIdx; i < segments.length; i++) {
      let directHits = 0;
      let score = 0;
      const windowEnd = Math.min(segments.length - 1, i + 2);
      for (const w of words) {
        if (segTokens[i].has(w)) {
          directHits++;
          score += 2;
          continue;
        }
        for (let j = i + 1; j <= windowEnd; j++) {
          if (segTokens[j].has(w)) {
            score += 1;
            break;
          }
        }
      }
      if (directHits > 0 && score > bestScore) {
        bestScore = score;
        bestIdx = i;
      }
    }
    if (bestIdx >= 0 && bestScore >= 3) {
      minSegIdx = bestIdx;
      return { paraIdx, startSec: Math.floor(segments[bestIdx].startSec) };
    }
    return { paraIdx, startSec: null };
  });
}

export type SourceJumpTarget =
  | { kind: 'video'; bvid: string; page: number }
  | { kind: 'paper'; paperId?: string; yearHint?: number; sectionId?: string };

export function parseSourceJumpTarget(
  sourceLabel: string,
  paperId?: string,
  sectionId?: string
): SourceJumpTarget | null {
  const bvMatch = sourceLabel.match(/BV[0-9A-Za-z]+/);
  const pMatch = sourceLabel.match(/P(\d+)/);
  if (bvMatch || sourceLabel.includes('精读合集')) {
    return {
      kind: 'video',
      bvid: bvMatch?.[0] || 'BV1xV4y1N7hZ',
      page: pMatch ? Math.max(1, Number(pMatch[1])) : 2,
    };
  }
  const yearMatch = sourceLabel.match(/(20\d{2})/);
  if (paperId || yearMatch) {
    return {
      kind: 'paper',
      paperId,
      yearHint: yearMatch ? Number(yearMatch[1]) : undefined,
      sectionId,
    };
  }
  return null;
}
