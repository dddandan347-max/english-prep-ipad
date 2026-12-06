import type { IntensiveSentenceNote, PassageLogicSkeleton } from '@/types/vocab';

export interface VideoEpisode {
  page: number;
  title: string;
  durationSec: number;
  paragraphs?: string[];
  notesBySentenceKey?: Record<string, IntensiveSentenceNote>;
  skeleton?: PassageLogicSkeleton;
}

export interface VideoCourse {
  bvid: string;
  title: string;
  author?: string;
  cover?: string;
  episodes: VideoEpisode[];
  isBuiltIn?: boolean;
}

const BUILTIN_BVIDS = ['BV1xV4y1N7hZ'];
const cache = new Map<string, Promise<VideoCourse | null>>();

export function loadPrebuiltVideoCourse(bvid: string): Promise<VideoCourse | null> {
  const existing = cache.get(bvid);
  if (existing) return existing;
  const p = (async () => {
    if (typeof fetch === 'undefined') return null;
    try {
      const res = await fetch(`./video-courses/${bvid}.json`, { cache: 'default' });
      if (!res.ok) return null;
      const data = (await res.json()) as VideoCourse;
      if (!data?.bvid || !Array.isArray(data.episodes)) return null;
      return { ...data, isBuiltIn: true };
    } catch {
      return null;
    }
  })();
  cache.set(bvid, p);
  return p;
}

export async function loadAllPrebuiltVideoCourses(): Promise<VideoCourse[]> {
  const list = await Promise.all(BUILTIN_BVIDS.map((id) => loadPrebuiltVideoCourse(id)));
  return list.filter((x): x is VideoCourse => Boolean(x));
}
