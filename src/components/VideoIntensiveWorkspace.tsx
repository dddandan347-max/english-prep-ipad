import React, { useEffect, useMemo, useState } from 'react';
import { useLiveQuery } from 'dexie-react-hooks';
import {
  ArrowLeft,
  ExternalLink,
  FileText,
  ListVideo,
  Plus,
  Sparkles,
  Trash2,
} from 'lucide-react';
import { db } from '@/db/database';
import { callDeepSeekChat } from '@/services/deepseekService';
import {
  loadAllPrebuiltVideoCourses,
  type VideoCourse,
  type VideoEpisode,
} from '@/services/videoCourseService';
import type { ExamSection } from '@/types/exam';
import { IntensiveReadingView } from './IntensiveReadingView';
import { WordDetailPopover } from './WordDetailPopover';
import type { ReadingFontKey } from '@/config/readingFonts';

interface VideoIntensiveWorkspaceProps {
  fontSizePx?: number;
  fontFamily?: ReadingFontKey;
  onBack: () => void;
}

const COURSE_PREFIX = 'video_course::';
const EP_PREFIX = 'video_ep::';
const EMPTY_BLIND = new Set<string>();
const EMPTY_EVIDENCE = new Set<number>();

export const VideoIntensiveWorkspace: React.FC<VideoIntensiveWorkspaceProps> = ({
  fontSizePx = 17,
  fontFamily = 'serif',
  onBack,
}) => {
  const [prebuiltCourses, setPrebuiltCourses] = useState<VideoCourse[]>([]);
  const [activeBvid, setActiveBvid] = useState<string>('BV1xV4y1N7hZ');
  const [activePage, setActivePage] = useState<number>(2);
  const [showEpisodeList, setShowEpisodeList] = useState(true);
  const [playerMode, setPlayerMode] = useState<'native' | 'bilibili'>('native');
  const [videoReady, setVideoReady] = useState<boolean>(false);
  const [videoDownloading, setVideoDownloading] = useState<boolean>(false);
  const [videoError, setVideoError] = useState<string | null>(null);
  const [showImportBox, setShowImportBox] = useState(false);
  const [importUrl, setImportUrl] = useState('');
  const [importing, setImporting] = useState(false);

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
                    key={`${activeCourse.bvid}-${activeEp.page}-native`}
                    src={`./api/video/stream?bvid=${encodeURIComponent(activeCourse.bvid)}&page=${activeEp.page}`}
                    controls
                    playsInline
                    preload="metadata"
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

            {virtualSection && activeParagraphs.length > 0 && (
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
            )}
          </div>
        </div>
      )}

      {toast && (
        <div className="fixed bottom-6 left-1/2 z-50 -translate-x-1/2 rounded-full bg-stone-900/92 px-4 py-2 text-xs font-semibold text-white shadow-lg">
          {toast}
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
