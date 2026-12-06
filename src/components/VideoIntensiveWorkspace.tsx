import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useLiveQuery } from 'dexie-react-hooks';
import {
  ArrowLeft,
  Camera,
  Captions,
  DownloadCloud,
  ExternalLink,
  EyeOff,
  FileText,
  ListVideo,
  PenTool,
  Plus,
  Repeat,
  Sparkles,
  Trash2,
  X,
} from 'lucide-react';
import { db } from '@/db/database';
import { callDeepSeekChat } from '@/services/deepseekService';
import {
  loadAllPrebuiltVideoCourses,
  type VideoCourse,
  type VideoEpisode,
} from '@/services/videoCourseService';
import type { ExamSection } from '@/types/exam';
import type { InkStroke } from '@/types/ink';
import { IntensiveReadingView } from './IntensiveReadingView';
import { WordDetailPopover } from './WordDetailPopover';
import { InkAnchorOverlay, type ActiveInkConfig, type InkHistoryAction } from './InkAnchorOverlay';
import { FloatingInkDock } from './FloatingInkDock';
import type { ReadingFontKey } from '@/config/readingFonts';

interface VideoIntensiveWorkspaceProps {
  fontSizePx?: number;
  fontFamily?: ReadingFontKey;
  initialBvid?: string;
  initialPage?: number;
  onBack: () => void;
}

const COURSE_PREFIX = 'video_course::';
const EP_PREFIX = 'video_ep::';
const PROG_PREFIX = 'video_prog::';
const SNAP_PREFIX = 'video_snap::';
const EMPTY_BLIND = new Set<string>();
const EMPTY_EVIDENCE = new Set<number>();
const PLAYBACK_RATES = [0.75, 1, 1.25, 1.5, 2];

interface TranscriptSegment {
  startSec: number;
  endSec: number;
  text: string;
}

interface VideoSnapshot {
  id: string;
  timeSec: number;
  dataUrl: string;
  createdAt: number;
}

function formatClock(sec: number): string {
  const s = Math.max(0, Math.floor(sec));
  const m = Math.floor(s / 60);
  const r = s % 60;
  return `${String(m).padStart(2, '0')}:${String(r).padStart(2, '0')}`;
}

function tokenizeEnglishWords(text: string): string[] {
  return (text.toLowerCase().match(/[a-z]{4,}/g) || []).slice(0, 14);
}

function matchParagraphTimestamps(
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
      let score = 0;
      const windowEnd = Math.min(segments.length - 1, i + 2);
      for (const w of words) {
        for (let j = i; j <= windowEnd; j++) {
          if (segTokens[j].has(w)) {
            score++;
            break;
          }
        }
      }
      if (score > bestScore) {
        bestScore = score;
        bestIdx = i;
      }
    }
    if (bestIdx >= 0 && bestScore >= 2) {
      minSegIdx = bestIdx;
      return { paraIdx, startSec: Math.floor(segments[bestIdx].startSec) };
    }
    return { paraIdx, startSec: null };
  });
}

export const VideoIntensiveWorkspace: React.FC<VideoIntensiveWorkspaceProps> = ({
  fontSizePx = 17,
  fontFamily = 'serif',
  initialBvid,
  initialPage,
  onBack,
}) => {
  const [prebuiltCourses, setPrebuiltCourses] = useState<VideoCourse[]>([]);
  const [activeBvid, setActiveBvid] = useState<string>(initialBvid || 'BV1xV4y1N7hZ');
  const [activePage, setActivePage] = useState<number>(initialPage || 2);
  const [showEpisodeList, setShowEpisodeList] = useState(true);
  const [playerMode, setPlayerMode] = useState<'native' | 'bilibili'>('native');
  const [videoReady, setVideoReady] = useState<boolean>(false);
  const [videoDownloading, setVideoDownloading] = useState<boolean>(false);
  const [videoError, setVideoError] = useState<string | null>(null);
  const [showImportBox, setShowImportBox] = useState(false);
  const [importUrl, setImportUrl] = useState('');
  const [importing, setImporting] = useState(false);

  // Playback rate, AB loop, transcript/subtitles, snapshots, batch cache, & Apple Pencil
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const restoredSeekRef = useRef<string>('');
  const lastProgSaveRef = useRef<number>(0);
  const [playbackRate, setPlaybackRate] = useState<number>(() => {
    try {
      const r = Number(localStorage.getItem('engprep_video_rate'));
      return PLAYBACK_RATES.includes(r) ? r : 1;
    } catch {
      return 1;
    }
  });
  const [abStart, setAbStart] = useState<number | null>(null);
  const [abEnd, setAbEnd] = useState<number | null>(null);
  const [currentSec, setCurrentSec] = useState<number>(0);
  const [transcriptSegments, setTranscriptSegments] = useState<TranscriptSegment[]>([]);
  const [showSubtitles, setShowSubtitles] = useState<boolean>(true);
  const [blindMaskSubtitles, setBlindMaskSubtitles] = useState<boolean>(false);
  const [revealSubOnce, setRevealSubOnce] = useState<boolean>(false);
  const [zoomSnap, setZoomSnap] = useState<VideoSnapshot | null>(null);
  const [batchStatus, setBatchStatus] = useState<{
    running: boolean;
    cachedCount: number;
    total: number;
    currentPage: number | null;
  } | null>(null);

  const [inkConfig, setInkConfig] = useState<ActiveInkConfig>({
    enabled: false,
    tool: 'pen',
    color: '#2563eb',
    size: 2.8,
    thinning: 0.45,
    allowTouchOrMouseDraw: true,
    scribbleToErase: true,
    showExamLayer: true,
    showReviewLayer: true,
  });
  const [inkUndoStack, setInkUndoStack] = useState<InkHistoryAction[]>([]);

  const [extracting, setExtracting] = useState(false);
  const [editingText, setEditingText] = useState(false);
  const [draftParagraphs, setDraftParagraphs] = useState('');
  const [toast, setToast] = useState<string | null>(null);
  const [wordPopup, setWordPopup] = useState<{
    word: string;
    lemma: string;
    sentence: string;
  } | null>(null);

  const showToast = (msg: string) => {
    setToast(msg);
    window.setTimeout(() => setToast((cur) => (cur === msg ? null : cur)), 3200);
  };

  useEffect(() => {
    void loadAllPrebuiltVideoCourses().then((list) => {
      setPrebuiltCourses(list);
      if (list.length > 0 && !list.some((c) => c.bvid === activeBvid)) {
        setActiveBvid(list[0].bvid);
      }
    });
  }, []);

  const storedCourseRows = useLiveQuery(
    () => db.grammarNotes.where('id').startsWith(COURSE_PREFIX).toArray(),
    [],
    []
  );
  const storedEpRows = useLiveQuery(
    () => db.grammarNotes.where('id').startsWith(EP_PREFIX).toArray(),
    [],
    []
  );
  const storedProgRows = useLiveQuery(
    () => db.grammarNotes.where('id').startsWith(PROG_PREFIX).toArray(),
    [],
    []
  );

  const progMap = useMemo(() => {
    const m = new Map<string, { lastSec: number; durationSec: number }>();
    for (const row of storedProgRows || []) {
      try {
        const p = JSON.parse(row.content || '{}') as { lastSec?: number; durationSec?: number };
        m.set(row.id, { lastSec: p.lastSec || 0, durationSec: p.durationSec || 0 });
      } catch {
        // ignore
      }
    }
    return m;
  }, [storedProgRows]);

  const customCourses: VideoCourse[] = useMemo(() => {
    return (storedCourseRows || [])
      .map((row) => {
        try {
          return JSON.parse(row.content || '{}') as VideoCourse;
        } catch {
          return null;
        }
      })
      .filter((c): c is VideoCourse => Boolean(c?.bvid));
  }, [storedCourseRows]);

  const allCourses = useMemo(() => {
    const map = new Map<string, VideoCourse>();
    for (const c of prebuiltCourses) map.set(c.bvid, c);
    for (const c of customCourses) map.set(c.bvid, c);
    return Array.from(map.values());
  }, [prebuiltCourses, customCourses]);

  const activeCourse = useMemo(
    () => allCourses.find((c) => c.bvid === activeBvid) || allCourses[0] || null,
    [allCourses, activeBvid]
  );

  const activeEp: VideoEpisode | null = useMemo(() => {
    if (!activeCourse) return null;
    return (
      activeCourse.episodes.find((e) => e.page === activePage) ||
      activeCourse.episodes[0] ||
      null
    );
  }, [activeCourse, activePage]);

  const customEpMap = useMemo(() => {
    const m = new Map<string, string[]>();
    for (const row of storedEpRows || []) {
      try {
        const parsed = JSON.parse(row.content || '{}') as { paragraphs?: string[] };
        if (Array.isArray(parsed.paragraphs)) m.set(row.id, parsed.paragraphs);
      } catch {
        // ignore
      }
    }
    return m;
  }, [storedEpRows]);

  const activeEpKey = activeCourse && activeEp ? `${EP_PREFIX}${activeCourse.bvid}::p${activeEp.page}` : '';
  const activeParagraphs = useMemo(() => {
    if (!activeEp) return [];
    const custom = customEpMap.get(activeEpKey);
    if (custom && custom.length > 0) return custom;
    return activeEp.paragraphs || [];
  }, [activeEp, customEpMap, activeEpKey]);

  const virtualSection: ExamSection | null = useMemo(() => {
    if (!activeCourse || !activeEp) return null;
    return {
      id: `video::${activeCourse.bvid}::p${activeEp.page}`,
      type: 'reading_mcq',
      title: activeEp.title,
      subtitle: activeCourse.title,
      suggestedMinutes: Math.max(10, Math.round((activeEp.durationSec || 900) / 60)),
      paragraphs: activeParagraphs,
      questions: [],
    };
  }, [activeCourse, activeEp, activeParagraphs]);

  const snapRow = useLiveQuery(
    async () =>
      activeCourse && activeEp
        ? await db.grammarNotes.get(`${SNAP_PREFIX}${activeCourse.bvid}::p${activeEp.page}`)
        : undefined,
    [activeCourse?.bvid, activeEp?.page]
  );

  const activeSnaps: VideoSnapshot[] = useMemo(() => {
    if (!snapRow?.content) return [];
    try {
      const arr = JSON.parse(snapRow.content);
      return Array.isArray(arr) ? arr : [];
    } catch {
      return [];
    }
  }, [snapRow]);

  const videoInkStrokes = useLiveQuery(
    async () => {
      if (!virtualSection) return [] as InkStroke[];
      return db.inkStrokes.where('[sectionId+round]').equals([virtualSection.id, 1]).toArray();
    },
    [virtualSection?.id],
    [] as InkStroke[]
  );

  const pushInkHistory = useCallback((action: InkHistoryAction) => {
    setInkUndoStack((prev) => [...prev.slice(-29), action]);
  }, []);

  const handleUndoInk = useCallback(async () => {
    const last = inkUndoStack[inkUndoStack.length - 1];
    if (!last) return;
    setInkUndoStack((prev) => prev.slice(0, -1));
    if (last.kind === 'add') {
      await db.inkStrokes.bulkDelete(last.strokes.map((s) => s.id));
    } else if (last.kind === 'delete') {
      await db.inkStrokes.bulkPut(last.strokes);
    } else if (last.kind === 'update') {
      await db.inkStrokes.bulkPut(last.before);
    }
  }, [inkUndoStack]);

  // Fetch Whisper transcript segments for timeline sync & subtitles
  useEffect(() => {
    if (!activeCourse || !activeEp) return;
    setAbStart(null);
    setAbEnd(null);
    setCurrentSec(0);
    setTranscriptSegments([]);
    setRevealSubOnce(false);
    let cancelled = false;
    void fetch(
      `./api/video/transcript?bvid=${encodeURIComponent(activeCourse.bvid)}&page=${activeEp.page}`
    )
      .then((r) => (r.ok ? r.json() : null))
      .then((d: { ok?: boolean; segments?: TranscriptSegment[] } | null) => {
        if (!cancelled && d?.ok && Array.isArray(d.segments)) {
          setTranscriptSegments(d.segments);
        }
      })
      .catch(() => {});
    return () => {
      cancelled = true;
    };
  }, [activeCourse?.bvid, activeEp?.page]);

  // Poll batch cache status for active course
  useEffect(() => {
    if (!activeCourse) return;
    let cancelled = false;
    let timer: number | null = null;
    const poll = async () => {
      try {
        const res = await fetch(
          `./api/video/batch-status?bvid=${encodeURIComponent(activeCourse.bvid)}&total=${activeCourse.episodes.length}`
        );
        if (!res.ok) return;
        const d = (await res.json()) as {
          ok?: boolean;
          running?: boolean;
          cachedCount?: number;
          total?: number;
          currentPage?: number | null;
        };
        if (cancelled || !d.ok) return;
        setBatchStatus({
          running: Boolean(d.running),
          cachedCount: d.cachedCount || 0,
          total: d.total || activeCourse.episodes.length,
          currentPage: d.currentPage ?? null,
        });
        if (d.running && !cancelled) {
          timer = window.setTimeout(() => void poll(), 2500);
        }
      } catch {
        // ignore
      }
    };
    void poll();
    return () => {
      cancelled = true;
      if (timer !== null) window.clearTimeout(timer);
    };
  }, [activeCourse?.bvid, activeCourse?.episodes.length]);

  const paraTimestamps = useMemo(
    () => matchParagraphTimestamps(activeParagraphs, transcriptSegments),
    [activeParagraphs, transcriptSegments]
  );

  const activeParaIdx = useMemo(() => {
    let active = -1;
    for (const pt of paraTimestamps) {
      if (pt.startSec !== null && currentSec >= pt.startSec - 1) {
        active = pt.paraIdx;
      }
    }
    return active;
  }, [paraTimestamps, currentSec]);

  const currentSubtitle = useMemo(() => {
    if (transcriptSegments.length === 0) return '';
    const hit = transcriptSegments.find(
      (s) => currentSec >= s.startSec && currentSec <= s.endSec + 0.5
    );
    return hit?.text || '';
  }, [transcriptSegments, currentSec]);

  const seekToVideo = (sec: number) => {
    if (playerMode !== 'native') setPlayerMode('native');
    const v = videoRef.current;
    if (v) {
      v.currentTime = Math.max(0, sec);
      void v.play().catch(() => {});
    }
  };

  const handleChangeRate = (rate: number) => {
    setPlaybackRate(rate);
    try {
      localStorage.setItem('engprep_video_rate', String(rate));
    } catch {
      // ignore
    }
    if (videoRef.current) videoRef.current.playbackRate = rate;
  };

  const handleCaptureFrame = async () => {
    const v = videoRef.current;
    if (!v || !activeCourse || !activeEp || v.videoWidth === 0) {
      showToast('请先等待内置 1080P 视频加载出画面');
      return;
    }
    const canvas = document.createElement('canvas');
    const scale = Math.min(1, 960 / v.videoWidth);
    canvas.width = Math.round(v.videoWidth * scale);
    canvas.height = Math.round(v.videoHeight * scale);
    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    ctx.drawImage(v, 0, 0, canvas.width, canvas.height);
    const dataUrl = canvas.toDataURL('image/jpeg', 0.85);
    const nextSnap: VideoSnapshot = {
      id: `snap_${Date.now()}`,
      timeSec: Math.floor(v.currentTime),
      dataUrl,
      createdAt: Date.now(),
    };
    const key = `${SNAP_PREFIX}${activeCourse.bvid}::p${activeEp.page}`;
    await db.grammarNotes.put({
      id: key,
      content: JSON.stringify([...activeSnaps, nextSnap].slice(-24)),
      updatedAt: Date.now(),
    });
    showToast(`📸 已截取 ${formatClock(nextSnap.timeSec)} 关键帧并保存至本集笔记`);
  };

  const handleDeleteSnap = async (snapId: string) => {
    if (!activeCourse || !activeEp) return;
    const key = `${SNAP_PREFIX}${activeCourse.bvid}::p${activeEp.page}`;
    await db.grammarNotes.put({
      id: key,
      content: JSON.stringify(activeSnaps.filter((s) => s.id !== snapId)),
      updatedAt: Date.now(),
    });
  };

  const handleStartBatchCache = async () => {
    if (!activeCourse) return;
    await fetch('./api/video/batch-cache', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        bvid: activeCourse.bvid,
        pages: activeCourse.episodes.map((e) => e.page),
      }),
    });
    setBatchStatus((prev) => ({
      running: true,
      cachedCount: prev?.cachedCount || 0,
      total: activeCourse.episodes.length,
      currentPage: 1,
    }));
    showToast('⚡ 已加入后台 1080P 全集批量缓存队列');
  };

  // Seed prebuilt episode notes/skeleton into IntensiveReadingView via local intensiveCache fallback if needed
  useEffect(() => {
    if (!activeEp || !virtualSection) return;
    if (!activeEp.notesBySentenceKey && !activeEp.skeleton) return;
    void (async () => {
      if (activeEp.notesBySentenceKey && Object.keys(activeEp.notesBySentenceKey).length > 0) {
        const existing = await db.intensiveCache.get(virtualSection.id);
        if (!existing) {
          await db.intensiveCache.put({
            sectionId: virtualSection.id,
            notesBySentenceKey: activeEp.notesBySentenceKey,
            updatedAt: Date.now(),
          });
        }
      }
      if (activeEp.skeleton) {
        const existingSk = await db.structureCache.get(virtualSection.id);
        if (!existingSk) {
          await db.structureCache.put(activeEp.skeleton);
        }
      }
    })();
  }, [activeEp, virtualSection]);

  // Poll/prepare built-in 1080p MP4 stream for the active episode
  useEffect(() => {
    if (!activeCourse || !activeEp || playerMode !== 'native') return;
    let cancelled = false;
    let timer: number | null = null;
    setVideoReady(false);
    setVideoDownloading(false);
    setVideoError(null);

    const checkAndPrepare = async (triggerDownloadIfMissing: boolean) => {
      try {
        const res = await fetch(
          `./api/video/status?bvid=${encodeURIComponent(activeCourse.bvid)}&page=${activeEp.page}`
        );
        if (!res.ok) throw new Error(`HTTP ${res.status}`);
        const data = (await res.json()) as {
          ok?: boolean;
          ready?: boolean;
          downloading?: boolean;
          error?: string | null;
        };
        if (cancelled) return;
        if (data.ready) {
          setVideoReady(true);
          setVideoDownloading(false);
          setVideoError(null);
          return;
        }
        if (data.error) {
          setVideoError(data.error);
          setVideoDownloading(false);
          return;
        }
        if (triggerDownloadIfMissing && !data.downloading) {
          setVideoDownloading(true);
          await fetch('./api/video/download', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ bvid: activeCourse.bvid, page: activeEp.page }),
          });
        } else {
          setVideoDownloading(true);
        }
        if (!cancelled) {
          timer = window.setTimeout(() => void checkAndPrepare(false), 1800);
        }
      } catch (err) {
        if (!cancelled) {
          setVideoError(err instanceof Error ? err.message : '无法连接本地高清视频服务');
          setVideoDownloading(false);
        }
      }
    };

    void checkAndPrepare(true);
    return () => {
      cancelled = true;
      if (timer !== null) window.clearTimeout(timer);
    };
  }, [activeCourse, activeEp, playerMode]);

  const handleImportCourse = async () => {
    if (!importUrl.trim()) return;
    setImporting(true);
    try {
      const res = await fetch('./api/video/import', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ urlOrBvid: importUrl.trim() }),
      });
      const data = (await res.json()) as VideoCourse & { ok?: boolean; error?: string };
      if (!res.ok || !data.ok || !data.bvid) {
        throw new Error(data.error || '导入 B 站视频失败');
      }
      const course: VideoCourse = {
        bvid: data.bvid,
        title: data.title,
        author: data.author,
        cover: data.cover,
        episodes: data.episodes || [],
      };
      await db.grammarNotes.put({
        id: `${COURSE_PREFIX}${course.bvid}`,
        content: JSON.stringify(course),
        updatedAt: Date.now(),
      });
      setActiveBvid(course.bvid);
      setActivePage(course.episodes[0]?.page || 1);
      setImportUrl('');
      setShowImportBox(false);
      showToast(`✅ 已导入「${course.title}」（共 ${course.episodes.length} 集）`);
    } catch (err) {
      showToast(err instanceof Error ? err.message : '导入失败');
    } finally {
      setImporting(false);
    }
  };

  const handleExtractFromVideo = async () => {
    if (!activeCourse || !activeEp) return;
    setExtracting(true);
    showToast('⏳ 正在用 yt-dlp + Whisper 识别视频中的外刊英文段落…');
    try {
      const res = await fetch('./api/video/extract', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ bvid: activeCourse.bvid, page: activeEp.page }),
      });
      const data = (await res.json()) as { ok?: boolean; rawText?: string; error?: string };
      if (!res.ok || !data.ok || !data.rawText) {
        throw new Error(data.error || '视频转写失败');
      }

      showToast('🧠 Whisper 识别完成，正在调用 DeepSeek 提炼纯净英文外刊原文…');
      const cleaned = await callDeepSeekChat(
        [
          {
            role: 'system',
            content:
              '你是英语外刊编辑。下面是一段双语外刊精读视频的语音识别文字（包含中文讲解与英文外刊原文）。请从中准确提取并还原出完整的【英文外刊原文段落】，去掉中文讲解与口语重复，保持自然段落划分，只返回 JSON：{"paragraphs":["Paragraph 1...","Paragraph 2..."]}',
          },
          {
            role: 'user',
            content: `视频标题：${activeEp.title}\n\n识别文本：\n${data.rawText.slice(0, 14000)}`,
          },
        ],
        { jsonMode: true }
      );
      const parsed = JSON.parse(cleaned) as { paragraphs?: string[] };
      const paras = (parsed.paragraphs || []).map((p) => String(p).trim()).filter(Boolean);
      if (paras.length === 0) throw new Error('未能提取到有效英文段落，可改用手动粘贴原文');

      await db.grammarNotes.put({
        id: activeEpKey,
        content: JSON.stringify({ paragraphs: paras }),
        updatedAt: Date.now(),
      });
      showToast(`✅ 已提取 ${paras.length} 段外刊原文，可直接在下方点击 AI 精拆全篇`);
    } catch (err) {
      showToast(err instanceof Error ? err.message : '自动提取失败');
    } finally {
      setExtracting(false);
    }
  };

  const handleSaveManualParagraphs = async () => {
    if (!activeEpKey) return;
    const paras = draftParagraphs
      .split(/\n{2,}/)
      .map((p) => p.replace(/\n+/g, ' ').trim())
      .filter(Boolean);
    if (paras.length === 0) return;
    await db.grammarNotes.put({
      id: activeEpKey,
      content: JSON.stringify({ paragraphs: paras }),
      updatedAt: Date.now(),
    });
    setEditingText(false);
    showToast(`✅ 已保存 ${paras.length} 段外刊原文`);
  };

  return (
    <div className="fixed inset-0 z-40 flex h-full w-full flex-col bg-[var(--bg-app)] text-[var(--text-primary)] safe-area-bottom">
      {/* Header */}
      <header className="safe-area-top flex flex-wrap items-center justify-between gap-2 border-b border-[var(--border-subtle)] bg-[var(--bg-panel)] px-4 py-2.5">
        <div className="flex min-w-0 items-center gap-2.5">
          <button
            type="button"
            onClick={onBack}
            className="inline-flex items-center gap-1 rounded-xl bg-[var(--bg-card)] px-3 py-1.5 text-xs font-bold hover:bg-stone-500/15 active:scale-95"
          >
            <ArrowLeft className="h-4 w-4" />
            <span>书架</span>
          </button>
          <div className="min-w-0">
            <div className="flex items-center gap-2">
              <span className="text-sm font-extrabold">📺 外刊视频精读</span>
              {allCourses.length > 1 && (
                <select
                  value={activeCourse?.bvid || ''}
                  onChange={(e) => {
                    const next = allCourses.find((c) => c.bvid === e.target.value);
                    if (next) {
                      setActiveBvid(next.bvid);
                      setActivePage(next.episodes[0]?.page || 1);
                    }
                  }}
                  className="max-w-[260px] truncate rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-card)] px-2 py-1 text-xs font-semibold"
                >
                  {allCourses.map((c) => (
                    <option key={c.bvid} value={c.bvid}>
                      {c.title} ({c.episodes.length}集)
                    </option>
                  ))}
                </select>
              )}
            </div>
            {activeEp && (
              <div className="truncate text-[11px] text-[var(--text-secondary)]">
                当前第 P{activeEp.page} 集 · {activeEp.title}
              </div>
            )}
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-1.5">
          {activeCourse && (
            <button
              type="button"
              disabled={batchStatus?.running}
              onClick={() => void handleStartBatchCache()}
              className="inline-flex items-center gap-1 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-card)] px-2.5 py-1.5 text-xs font-semibold disabled:opacity-70"
              title="后台排队缓存本合集全部 1080P 高清视频"
            >
              <DownloadCloud className="h-3.5 w-3.5 text-emerald-600" />
              <span>
                {batchStatus?.running
                  ? `缓存中 ${batchStatus.cachedCount}/${batchStatus.total} (P${batchStatus.currentPage || 1})`
                  : batchStatus
                  ? `1080P 已缓存 ${batchStatus.cachedCount}/${batchStatus.total}`
                  : '批量缓存全集'}
              </span>
            </button>
          )}
          <button
            type="button"
            onClick={() => setShowEpisodeList((v) => !v)}
            className="inline-flex items-center gap-1 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-card)] px-2.5 py-1.5 text-xs font-semibold"
          >
            <ListVideo className="h-3.5 w-3.5 text-blue-600" />
            <span>{showEpisodeList ? '隐藏选集' : '显示选集'}</span>
          </button>
          <button
            type="button"
            onClick={() => setShowImportBox((v) => !v)}
            className="inline-flex items-center gap-1 rounded-xl bg-indigo-600 px-3 py-1.5 text-xs font-bold text-white hover:bg-indigo-700"
          >
            <Plus className="h-3.5 w-3.5" />
            <span>导入 B 站链接</span>
          </button>
        </div>
      </header>

      {/* Import Bilibili URL bar */}
      {showImportBox && (
        <div className="border-b border-indigo-500/30 bg-indigo-500/[0.06] px-5 py-3">
          <div className="mx-auto flex max-w-4xl flex-wrap items-center gap-2 text-xs">
            <input
              type="text"
              value={importUrl}
              onChange={(e) => setImportUrl(e.target.value)}
              placeholder="粘贴任意 B 站视频或合集链接（如 https://www.bilibili.com/video/BV...）"
              className="flex-1 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-panel)] px-3 py-2 focus:border-indigo-500 focus:outline-none"
            />
            <button
              type="button"
              disabled={importing}
              onClick={() => void handleImportCourse()}
              className="rounded-xl bg-indigo-600 px-4 py-2 font-bold text-white disabled:opacity-50"
            >
              {importing ? '解析目录中…' : '解析并加入书架'}
            </button>
          </div>
        </div>
      )}

      {/* Dual-Pane Workspace */}
      {!activeCourse || !activeEp ? (
        <div className="flex flex-1 items-center justify-center p-8 text-xs text-[var(--text-secondary)]">
          正在加载外刊视频合集…
        </div>
      ) : (
        <div className="grid flex-1 grid-cols-1 overflow-hidden lg:grid-cols-12">
          {/* Left Pane: Built-in 1080p Native Player (with Bilibili fallback) + Episode List */}
          <div className="flex flex-col border-b border-[var(--border-subtle)] bg-[var(--bg-panel)] lg:col-span-5 lg:border-b-0 lg:border-r overflow-hidden">
            <div className="relative aspect-video w-full bg-black">
              {playerMode === 'native' ? (
                videoReady ? (
                  <video
                    ref={videoRef}
                    key={`${activeCourse.bvid}-${activeEp.page}-native`}
                    src={`./api/video/stream?bvid=${encodeURIComponent(activeCourse.bvid)}&page=${activeEp.page}`}
                    controls
                    playsInline
                    crossOrigin="anonymous"
                    preload="metadata"
                    onLoadedMetadata={(e) => {
                      const v = e.currentTarget;
                      v.playbackRate = playbackRate;
                      const epKey = `${PROG_PREFIX}${activeCourse.bvid}::p${activeEp.page}`;
                      if (restoredSeekRef.current !== epKey) {
                        restoredSeekRef.current = epKey;
                        const saved = progMap.get(epKey);
                        if (saved && saved.lastSec > 8 && saved.lastSec < (v.duration || 99999) - 10) {
                          v.currentTime = saved.lastSec;
                        }
                      }
                    }}
                    onTimeUpdate={(e) => {
                      const v = e.currentTarget;
                      const t = v.currentTime;
                      setCurrentSec(t);
                      setRevealSubOnce(false);
                      if (abStart !== null && abEnd !== null && abEnd > abStart && t >= abEnd) {
                        v.currentTime = abStart;
                      }
                      const now = Date.now();
                      if (now - lastProgSaveRef.current > 5000 && v.duration > 0) {
                        lastProgSaveRef.current = now;
                        void db.grammarNotes.put({
                          id: `${PROG_PREFIX}${activeCourse.bvid}::p${activeEp.page}`,
                          content: JSON.stringify({ lastSec: t, durationSec: v.duration }),
                          updatedAt: now,
                        });
                      }
                    }}
                    onPause={(e) => {
                      const v = e.currentTarget;
                      if (v.duration > 0) {
                        void db.grammarNotes.put({
                          id: `${PROG_PREFIX}${activeCourse.bvid}::p${activeEp.page}`,
                          content: JSON.stringify({ lastSec: v.currentTime, durationSec: v.duration }),
                          updatedAt: Date.now(),
                        });
                      }
                    }}
                    className="h-full w-full bg-black object-contain"
                  />
                ) : (
                  <div className="flex h-full w-full flex-col items-center justify-center gap-2 px-4 text-center text-xs text-stone-200">
                    {videoError ? (
                      <>
                        <div className="font-semibold text-rose-400">高清视频缓存失败：{videoError}</div>
                        <div className="flex items-center gap-2">
                          <button
                            type="button"
                            onClick={() => {
                              setVideoError(null);
                              setVideoDownloading(true);
                              void fetch('./api/video/download', {
                                method: 'POST',
                                headers: { 'Content-Type': 'application/json' },
                                body: JSON.stringify({ bvid: activeCourse.bvid, page: activeEp.page }),
                              });
                            }}
                            className="rounded-lg bg-indigo-600 px-3 py-1.5 font-bold text-white hover:bg-indigo-700"
                          >
                            重试缓存 1080P
                          </button>
                          <button
                            type="button"
                            onClick={() => setPlayerMode('bilibili')}
                            className="rounded-lg border border-stone-600 px-3 py-1.5 font-semibold text-stone-200 hover:bg-stone-800"
                          >
                            切到 B 站播放器
                          </button>
                        </div>
                      </>
                    ) : (
                      <>
                        <div className="h-6 w-6 animate-spin rounded-full border-2 border-indigo-400 border-t-transparent" />
                        <div className="font-semibold">
                          {videoDownloading
                            ? `正在后台缓存 P${activeEp.page} 1080P 高清视频…`
                            : `正在检查本地 1080P 视频缓存…`}
                        </div>
                        <div className="text-[11px] text-stone-400">
                          首次缓存约需几秒，完成后支持高清无损播放与进度条秒拖
                        </div>
                      </>
                    )}
                  </div>
                )
              ) : (
                <iframe
                  key={`${activeCourse.bvid}-${activeEp.page}-bili`}
                  src={`https://player.bilibili.com/player.html?bvid=${activeCourse.bvid}&page=${activeEp.page}&high_quality=1&danmaku=0&as_wide=1`}
                  allowFullScreen
                  className="h-full w-full border-0"
                  title={activeEp.title}
                />
              )}
            </div>
            <div className="flex items-center justify-between gap-2 border-b border-[var(--border-subtle)] px-3 py-2 text-[11px] text-[var(--text-secondary)]">
              <span className="truncate font-semibold">
                {activeCourse.author ? `UP主：${activeCourse.author}` : activeCourse.bvid}
              </span>
              <div className="flex shrink-0 items-center gap-2">
                <div className="inline-flex rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-card)] p-0.5 text-[10px]">
                  <button
                    type="button"
                    onClick={() => setPlayerMode('native')}
                    className={`rounded-md px-2 py-0.5 font-bold transition-colors ${
                      playerMode === 'native'
                        ? 'bg-indigo-600 text-white'
                        : 'text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
                    }`}
                  >
                    内置 1080P
                  </button>
                  <button
                    type="button"
                    onClick={() => setPlayerMode('bilibili')}
                    className={`rounded-md px-2 py-0.5 font-bold transition-colors ${
                      playerMode === 'bilibili'
                        ? 'bg-indigo-600 text-white'
                        : 'text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
                    }`}
                  >
                    B 站嵌入
                  </button>
                </div>
                <a
                  href={`https://www.bilibili.com/video/${activeCourse.bvid}?p=${activeEp.page}`}
                  target="_blank"
                  rel="noreferrer"
                  className="inline-flex shrink-0 items-center gap-1 font-semibold text-blue-600 hover:underline dark:text-blue-400"
                >
                  <span>B 站原链</span>
                  <ExternalLink className="h-3 w-3" />
                </a>
              </div>
            </div>

            {/* Playback Rate + AB Repeat + Keyframe Snapshot + Subtitles Bar */}
            {playerMode === 'native' && (
              <div className="space-y-1.5 border-b border-[var(--border-subtle)] bg-[var(--bg-card)]/60 px-3 py-2 text-[11px]">
                <div className="flex flex-wrap items-center justify-between gap-1.5">
                  <div className="flex items-center gap-1">
                    {PLAYBACK_RATES.map((r) => (
                      <button
                        key={r}
                        type="button"
                        onClick={() => handleChangeRate(r)}
                        className={`rounded-md px-1.5 py-0.5 font-mono text-[10px] font-bold ${
                          playbackRate === r
                            ? 'bg-indigo-600 text-white'
                            : 'bg-[var(--bg-panel)] text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
                        }`}
                      >
                        {r}x
                      </button>
                    ))}
                  </div>
                  <div className="flex flex-wrap items-center gap-1">
                    <button
                      type="button"
                      onClick={() => setAbStart(currentSec)}
                      className={`inline-flex items-center gap-0.5 rounded-md px-1.5 py-0.5 text-[10px] font-semibold ${
                        abStart !== null ? 'bg-amber-500/20 text-amber-700 dark:text-amber-300' : 'bg-[var(--bg-panel)]'
                      }`}
                    >
                      <Repeat className="h-2.5 w-2.5" />
                      {abStart !== null ? `A:${formatClock(abStart)}` : '设A点'}
                    </button>
                    <button
                      type="button"
                      onClick={() => setAbEnd(currentSec)}
                      className={`rounded-md px-1.5 py-0.5 text-[10px] font-semibold ${
                        abEnd !== null ? 'bg-amber-500/20 text-amber-700 dark:text-amber-300' : 'bg-[var(--bg-panel)]'
                      }`}
                    >
                      {abEnd !== null ? `B:${formatClock(abEnd)}` : '设B点'}
                    </button>
                    {(abStart !== null || abEnd !== null) && (
                      <button
                        type="button"
                        onClick={() => {
                          setAbStart(null);
                          setAbEnd(null);
                        }}
                        className="rounded-md bg-rose-500/15 px-1.5 py-0.5 text-[10px] font-semibold text-rose-600"
                      >
                        清AB
                      </button>
                    )}
                    <button
                      type="button"
                      onClick={() => void handleCaptureFrame()}
                      className="inline-flex items-center gap-0.5 rounded-md bg-[var(--bg-panel)] px-1.5 py-0.5 text-[10px] font-semibold hover:bg-indigo-500/15"
                      title="抓取当前视频关键帧到本集板书笔记"
                    >
                      <Camera className="h-3 w-3 text-indigo-600" />
                      <span>抓帧</span>
                    </button>
                    {transcriptSegments.length > 0 && (
                      <>
                        <button
                          type="button"
                          onClick={() => setShowSubtitles((v) => !v)}
                          className={`inline-flex items-center gap-0.5 rounded-md px-1.5 py-0.5 text-[10px] font-semibold ${
                            showSubtitles ? 'bg-indigo-600/15 text-indigo-700 dark:text-indigo-300' : 'bg-[var(--bg-panel)]'
                          }`}
                        >
                          <Captions className="h-3 w-3" />
                          <span>字幕</span>
                        </button>
                        {showSubtitles && (
                          <button
                            type="button"
                            onClick={() => setBlindMaskSubtitles((v) => !v)}
                            className={`inline-flex items-center gap-0.5 rounded-md px-1.5 py-0.5 text-[10px] font-semibold ${
                              blindMaskSubtitles ? 'bg-amber-600 text-white' : 'bg-[var(--bg-panel)]'
                            }`}
                          >
                            <EyeOff className="h-3 w-3" />
                            <span>盲听</span>
                          </button>
                        )}
                      </>
                    )}
                  </div>
                </div>

                {showSubtitles && transcriptSegments.length > 0 && (
                  <div
                    onClick={() => setRevealSubOnce((v) => !v)}
                    className={`min-h-[28px] cursor-pointer rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-panel)] px-2.5 py-1 text-center text-xs leading-snug ${
                      blindMaskSubtitles && !revealSubOnce ? 'blur-xs select-none' : ''
                    }`}
                    title={blindMaskSubtitles ? '点击显示当前字幕' : undefined}
                  >
                    {currentSubtitle || <span className="opacity-50">播放视频即可同步显示当前讲解字幕…</span>}
                  </div>
                )}

                {activeSnaps.length > 0 && (
                  <div className="flex items-center gap-1.5 overflow-x-auto pt-0.5">
                    <span className="shrink-0 text-[10px] font-semibold text-[var(--text-secondary)]">
                      板书截图({activeSnaps.length}):
                    </span>
                    {activeSnaps.map((snap) => (
                      <div key={snap.id} className="group relative shrink-0">
                        <img
                          src={snap.dataUrl}
                          alt={formatClock(snap.timeSec)}
                          onClick={() => setZoomSnap(snap)}
                          className="h-10 w-16 cursor-zoom-in rounded border border-[var(--border-subtle)] object-cover"
                        />
                        <span className="pointer-events-none absolute bottom-0.5 left-0.5 rounded bg-black/70 px-1 text-[9px] text-white">
                          {formatClock(snap.timeSec)}
                        </span>
                        <button
                          type="button"
                          onClick={() => void handleDeleteSnap(snap.id)}
                          className="absolute -top-1 -right-1 hidden h-4 w-4 items-center justify-center rounded-full bg-rose-600 text-[9px] text-white group-hover:flex"
                        >
                          ×
                        </button>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            )}

            {showEpisodeList && (
              <div className="ipad-scroll flex-1 space-y-1 p-2.5">
                {activeCourse.episodes.map((ep) => {
                  const isActive = ep.page === activeEp.page;
                  const hasText =
                    (ep.paragraphs?.length || 0) > 0 ||
                    (customEpMap.get(`${EP_PREFIX}${activeCourse.bvid}::p${ep.page}`)?.length || 0) > 0;
                  return (
                    <button
                      key={ep.page}
                      type="button"
                      onClick={() => {
                        setActivePage(ep.page);
                        setEditingText(false);
                      }}
                      className={`flex w-full items-center justify-between gap-2 rounded-xl px-3 py-2 text-left text-xs transition-colors ${
                        isActive
                          ? 'bg-indigo-600 font-bold text-white shadow-2xs'
                          : 'hover:bg-[var(--bg-card)]'
                      }`}
                    >
                      <span className="truncate">
                        <span className="mr-1.5 font-mono opacity-75">P{ep.page}</span>
                        {ep.title}
                      </span>
                      <span className="flex shrink-0 items-center gap-1.5 text-[10px]">
                        {(() => {
                          const prog = progMap.get(`${PROG_PREFIX}${activeCourse.bvid}::p${ep.page}`);
                          const pct =
                            prog && prog.durationSec > 0
                              ? Math.min(100, Math.round((prog.lastSec / prog.durationSec) * 100))
                              : 0;
                          if (pct < 3) return null;
                          return (
                            <span
                              className={`rounded px-1.5 py-0.5 font-mono font-bold ${
                                isActive
                                  ? 'bg-white/20 text-white'
                                  : pct >= 90
                                  ? 'bg-blue-500/15 text-blue-700 dark:text-blue-300'
                                  : 'bg-amber-500/15 text-amber-700 dark:text-amber-300'
                              }`}
                            >
                              {pct >= 90 ? '已看完' : `${pct}%`}
                            </span>
                          );
                        })()}
                        {hasText && (
                          <span
                            className={`rounded px-1.5 py-0.5 font-bold ${
                              isActive
                                ? 'bg-white/20 text-white'
                                : 'bg-emerald-500/15 text-emerald-700 dark:text-emerald-300'
                            }`}
                          >
                            已提取
                          </span>
                        )}
                        <span className="font-mono opacity-70">
                          {Math.floor((ep.durationSec || 0) / 60)}m
                        </span>
                      </span>
                    </button>
                  );
                })}
                {!activeCourse.isBuiltIn && (
                  <button
                    type="button"
                    onClick={() => void db.grammarNotes.delete(`${COURSE_PREFIX}${activeCourse.bvid}`)}
                    className="mt-2 inline-flex w-full items-center justify-center gap-1 rounded-xl border border-rose-500/30 py-1.5 text-[11px] font-semibold text-rose-600 hover:bg-rose-500/10"
                  >
                    <Trash2 className="h-3 w-3" /> 删除当前导入合集
                  </button>
                )}
              </div>
            )}
          </div>

          {/* Right Pane: Extracted Passage + IntensiveReadingView + Structure Diagram */}
          <div className="ipad-scroll flex-1 space-y-3 p-4 lg:col-span-7">
            <div className="flex flex-wrap items-center justify-between gap-2 rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-panel)] px-3.5 py-2.5 text-xs">
              <div className="font-bold">
                {activeParagraphs.length > 0
                  ? `📄 已加载外刊原文（${activeParagraphs.length} 段）`
                  : '尚未提取本集英文原文，可点击右侧一键识别或粘贴原文'}
              </div>
              <div className="flex flex-wrap items-center gap-1.5">
                <button
                  type="button"
                  disabled={extracting}
                  onClick={() => void handleExtractFromVideo()}
                  className="inline-flex items-center gap-1 rounded-lg bg-indigo-600 px-2.5 py-1 font-bold text-white hover:bg-indigo-700 disabled:opacity-50"
                >
                  <Sparkles className="h-3.5 w-3.5" />
                  <span>{extracting ? '识别提炼中…' : '自动提取本集原文'}</span>
                </button>
                <button
                  type="button"
                  onClick={() => setInkConfig((c) => ({ ...c, enabled: !c.enabled }))}
                  className={`inline-flex items-center gap-1 rounded-lg px-2.5 py-1 font-semibold ${
                    inkConfig.enabled
                      ? 'bg-blue-600 text-white'
                      : 'border border-[var(--border-subtle)] bg-[var(--bg-card)]'
                  }`}
                >
                  <PenTool className="h-3.5 w-3.5" />
                  <span>{inkConfig.enabled ? 'Pencil 批注中' : 'Pencil 批注'}</span>
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setDraftParagraphs(activeParagraphs.join('\n\n'));
                    setEditingText((v) => !v);
                  }}
                  className="inline-flex items-center gap-1 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-card)] px-2.5 py-1 font-semibold"
                >
                  <FileText className="h-3.5 w-3.5 text-emerald-600" />
                  <span>{editingText ? '取消编辑' : '手动粘贴/修改原文'}</span>
                </button>
              </div>
            </div>

            {editingText && (
              <div className="space-y-2 rounded-2xl border border-emerald-500/35 bg-emerald-500/[0.06] p-3.5 text-xs">
                <textarea
                  rows={8}
                  value={draftParagraphs}
                  onChange={(e) => setDraftParagraphs(e.target.value)}
                  placeholder="直接粘贴本集的外刊英文原文，段落之间用空行隔开…"
                  className="w-full rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-panel)] p-3 font-serif text-sm leading-relaxed focus:outline-none"
                />
                <div className="flex justify-end gap-2">
                  <button
                    type="button"
                    onClick={() => setEditingText(false)}
                    className="rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-panel)] px-3 py-1 font-semibold"
                  >
                    取消
                  </button>
                  <button
                    type="button"
                    onClick={() => void handleSaveManualParagraphs()}
                    className="rounded-lg bg-emerald-600 px-3 py-1 font-bold text-white"
                  >
                    保存原文并进入精读
                  </button>
                </div>
              </div>
            )}

            {paraTimestamps.some((p) => p.startSec !== null) && (
              <div className="flex flex-wrap items-center gap-1.5 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-panel)] px-3 py-2 text-[11px]">
                <span className="font-bold text-[var(--text-secondary)]">🎯 视频段落定位：</span>
                {paraTimestamps.map((pt) =>
                  pt.startSec !== null ? (
                    <button
                      key={pt.paraIdx}
                      type="button"
                      onClick={() => seekToVideo(pt.startSec!)}
                      className={`rounded-lg px-2 py-0.5 font-mono font-bold transition-colors ${
                        activeParaIdx === pt.paraIdx
                          ? 'bg-indigo-600 text-white'
                          : 'bg-[var(--bg-card)] text-indigo-700 hover:bg-indigo-500/15 dark:text-indigo-300'
                      }`}
                    >
                      P{pt.paraIdx + 1} · {formatClock(pt.startSec)}
                    </button>
                  ) : null
                )}
              </div>
            )}

            {virtualSection && activeParagraphs.length > 0 && (
              <InkAnchorOverlay
                paperId={`video::${activeCourse.bvid}`}
                sectionId={virtualSection.id}
                anchorId="video-reading"
                round={1}
                currentLayer="exam"
                inkConfig={inkConfig}
                strokes={videoInkStrokes || []}
                onInkHistoryPush={pushInkHistory}
                onPencilToggleTool={() =>
                  setInkConfig((c) => ({ ...c, tool: c.tool === 'eraser' ? 'pen' : 'eraser' }))
                }
                className="rounded-2xl"
              >
                <IntensiveReadingView
                  key={virtualSection.id}
                  section={virtualSection}
                  category="kaoyan1"
                  blindMarkedLemmas={EMPTY_BLIND}
                  highlightSignals={true}
                  fontSizePx={fontSizePx}
                  fontFamily={fontFamily}
                  evidenceParaIndices={EMPTY_EVIDENCE}
                  onTapWord={(p) =>
                    setWordPopup({
                      word: p.word,
                      lemma: p.lemma,
                      sentence: p.sentence,
                    })
                  }
                  onToast={showToast}
                />
              </InkAnchorOverlay>
            )}
          </div>
        </div>
      )}

      {toast && (
        <div className="fixed bottom-6 left-1/2 z-50 -translate-x-1/2 rounded-full bg-stone-900/92 px-4 py-2 text-xs font-semibold text-white shadow-lg">
          {toast}
        </div>
      )}

      {inkConfig.enabled && (
        <FloatingInkDock
          inkConfig={inkConfig}
          canUndo={inkUndoStack.length > 0}
          onChangeInk={setInkConfig}
          onUndo={() => void handleUndoInk()}
        />
      )}

      {zoomSnap && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 p-4"
          onClick={() => setZoomSnap(null)}
        >
          <div className="relative max-w-4xl" onClick={(e) => e.stopPropagation()}>
            <button
              type="button"
              onClick={() => setZoomSnap(null)}
              className="absolute -top-3 -right-3 flex h-8 w-8 items-center justify-center rounded-full bg-white text-black shadow"
            >
              <X className="h-4 w-4" />
            </button>
            <img src={zoomSnap.dataUrl} alt="板书截图放大" className="max-h-[82vh] rounded-xl shadow-2xl" />
            <div className="mt-2 flex items-center justify-between text-xs text-white">
              <span>截取于 {formatClock(zoomSnap.timeSec)}</span>
              <button
                type="button"
                onClick={() => {
                  seekToVideo(zoomSnap.timeSec);
                  setZoomSnap(null);
                }}
                className="rounded-lg bg-indigo-600 px-3 py-1 font-bold text-white"
              >
                跳回该画面播放
              </button>
            </div>
          </div>
        </div>
      )}

      {wordPopup && activeCourse && activeEp && (
        <WordDetailPopover
          word={wordPopup.word}
          lemma={wordPopup.lemma}
          sentence={wordPopup.sentence}
          category="kaoyan1"
          sourceLabel={`${activeCourse.title} · P${activeEp.page}`}
          onClose={() => setWordPopup(null)}
        />
      )}
    </div>
  );
};
