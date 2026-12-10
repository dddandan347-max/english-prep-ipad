import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useLiveQuery } from 'dexie-react-hooks';
import {
  ArrowLeft,
  ArrowUp,
  Bot,
  CheckCircle2,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  Columns2,
  Edit3,
  ExternalLink,
  Eye,
  FileText,
  Folder,
  FolderOpen,
  History,
  Layers,
  Link2,
  ListTree,
  MoreVertical,
  PanelLeftClose,
  PanelLeftOpen,
  PenTool,
  Plus,
  Printer,
  RefreshCw,
  Save,
  Search,
  Send,
  Square,
  Star,
  Volume2,
  X,
} from 'lucide-react';
import { db } from '@/db/database';
import type { InkStroke } from '@/types/ink';
import {
  fetchNoteBacklinks,
  fetchVaultNote,
  fetchVaultTree,
  prefetchVaultNote,
  rateVaultQuestion,
  rescanVaultIndex,
  saveVaultNote,
  searchVault,
  streamNoteAiChat,
  type NoteBacklinksResponse,
  type VaultNoteResponse,
  type VaultSearchHit,
  type VaultSubject,
  type VaultTreeNode,
} from '@/services/vaultService';
import { extractMarkdownHeadings } from '@/services/vaultMathProtect';
import {
  FSRS_RATINGS,
  patchFrontmatterFields,
  type FsrsRating,
} from '@/services/fsrsScheduler';
import { loadPencilOnlyPreference } from '@/services/scratchpadHelpers';
import { loadPencilDoubleTapAction } from '@/services/userPreferences';
import {
  buildAnnotatedNotePrintHtml,
  loadFavoriteNotes,
  loadNoteFontSize,
  loadNoteScrollPos,
  loadRecentNotes,
  pushRecentNote,
  saveLastStudyContext,
  saveNoteFontSize,
  saveNoteScrollPos,
  toggleFavoriteNote,
  type NoteFontSize,
} from '@/services/vaultNoteTools';
import { shareOrDownloadFile } from '@/services/fileShare';
import { VaultMarkdownRenderer, type MaskMode } from './VaultMarkdownRenderer';
import { InkAnchorOverlay, type ActiveInkConfig, type InkHistoryAction } from './InkAnchorOverlay';
import { FloatingInkDock } from './FloatingInkDock';
import { NoteFlashcardModal } from './NoteFlashcardModal';
import { CreateVaultItemModal } from './CreateVaultItemModal';

interface VaultNotesWorkspaceProps {
  subject: VaultSubject | 'all';
  pathPrefix?: string;
  initialNotePath?: string;
  initialLink?: string;
  compact?: boolean;
  onCloseDrawer?: () => void;
  onJumpToQuestion?: (q: { rel: string; id: string; book: string; chapter: string }) => void;
}

const NOTE_RATING_STYLE: Record<FsrsRating, { hint: string; cls: string }> = {
  忘了: { hint: '重来', cls: 'bg-rose-600 hover:bg-rose-700 text-white' },
  困难: { hint: '偏难', cls: 'bg-amber-600 hover:bg-amber-700 text-white' },
  良好: { hint: '正常', cls: 'bg-blue-600 hover:bg-blue-700 text-white' },
  简单: { hint: '轻松', cls: 'bg-emerald-600 hover:bg-emerald-700 text-white' },
  完全理解: { hint: '毕业', cls: 'bg-violet-600 hover:bg-violet-700 text-white' },
};

const NOTE_ERROR_CHIPS = [
  '计算粗心',
  '公式记混',
  '边界漏判',
  '思路卡死',
  '审题偏差',
  '概念模糊',
] as const;

const POLITICS_NOTE_ERROR_CHIPS = [
  '帽子记混',
  '易混辨析',
  '时序记错',
  '原话漏记',
  '概念模糊',
  '审题偏差',
] as const;

function findFirstPreferredNote(nodes: VaultTreeNode[]): string | null {
  for (const n of nodes) {
    if (n.kind === 'file' && (n.name.includes('总览') || n.name.startsWith('00'))) {
      return n.rel;
    }
  }
  for (const n of nodes) {
    if (n.kind === 'file') return n.rel;
    if (n.children) {
      const hit = findFirstPreferredNote(n.children);
      if (hit) return hit;
    }
  }
  return null;
}

export const VaultNotesWorkspace: React.FC<VaultNotesWorkspaceProps> = ({
  subject,
  pathPrefix,
  initialNotePath,
  initialLink,
  compact = false,
  onCloseDrawer,
  onJumpToQuestion,
}) => {
  const [tree, setTree] = useState<VaultTreeNode[]>([]);
  const [expandedDirs, setExpandedDirs] = useState<Set<string>>(new Set());
  const [isNarrowViewport, setIsNarrowViewport] = useState<boolean>(
    () => typeof window !== 'undefined' && window.innerWidth < 960
  );
  const [showSidebar, setShowSidebar] = useState<boolean>(false);
  const [pinSidebar, setPinSidebar] = useState<boolean>(false);
  const [searchQuery, setSearchQuery] = useState('');
  const [searchHits, setSearchHits] = useState<VaultSearchHit[] | null>(null);

  const [activeNote, setActiveNote] = useState<VaultNoteResponse | null>(null);
  const [history, setHistory] = useState<string[]>([]);
  const [loading, setLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const [maskMode, setMaskMode] = useState<MaskMode>('off');
  const [maskGen, setMaskGen] = useState(0);
  const [forceRevealAll, setForceRevealAll] = useState(false);

  const [editing, setEditing] = useState(false);
  const [splitPreview, setSplitPreview] = useState(true);
  const [draftRaw, setDraftRaw] = useState('');
  const [saving, setSaving] = useState(false);
  const [toast, setToast] = useState<string | null>(null);
  const [zoomImg, setZoomImg] = useState<{ src: string; alt?: string } | null>(null);
  const docScrollRef = useRef<HTMLDivElement | null>(null);
  const noteArticleRef = useRef<HTMLDivElement | null>(null);
  const ratingCardRef = useRef<HTMLDivElement | null>(null);
  const editTextareaRef = useRef<HTMLTextAreaElement | null>(null);
  const [showToc, setShowToc] = useState(false);
  const [showMoreActions, setShowMoreActions] = useState(false);
  const [noteFontSize, setNoteFontSize] = useState<NoteFontSize>(() => loadNoteFontSize());
  const [scrollProgress, setScrollProgress] = useState(0);
  const [showScrollTop, setShowScrollTop] = useState(false);
  const [ratingBusy, setRatingBusy] = useState(false);
  const [selectedErrorTags, setSelectedErrorTags] = useState<string[]>([]);
  const [lastRateNotice, setLastRateNotice] = useState<string | null>(null);

  // #11 Backlinks, #13 Flashcards, #15 Selection menu, #16 TTS, #17 Favorites/Recent, #20 Create modal
  const [backlinks, setBacklinks] = useState<NoteBacklinksResponse | null>(null);
  const [showFlashcards, setShowFlashcards] = useState(false);
  const [showCreateModal, setShowCreateModal] = useState(false);
  const [favorites, setFavorites] = useState<string[]>(() => loadFavoriteNotes());
  const [recentNotes, setRecentNotes] = useState(() => loadRecentNotes());
  const [showQuickStrip, setShowQuickStrip] = useState(false);
  const [selectedSnippet, setSelectedSnippet] = useState('');
  const [ttsSpeaking, setTtsSpeaking] = useState(false);
  const [ttsRate, setTtsRate] = useState<1 | 1.25 | 1.5>(1);

  const headings = useMemo(
    () => extractMarkdownHeadings(activeNote?.content || ''),
    [activeNote?.content]
  );

  // Note AI Assistant Drawer
  const noteAiAbortRef = useRef<AbortController | null>(null);
  const [showNoteAi, setShowNoteAi] = useState(false);
  const [noteAiBusy, setNoteAiBusy] = useState(false);
  const [noteAiMessages, setNoteAiMessages] = useState<Array<{ role: 'user' | 'assistant'; content: string }>>([]);
  const [noteAiStreaming, setNoteAiStreaming] = useState('');
  const [noteAiInput, setNoteAiInput] = useState('');

  const [inkConfig, setInkConfig] = useState<ActiveInkConfig>(() => ({
    enabled: false,
    tool: 'pen',
    color: '#2563eb',
    size: 2.8,
    thinning: 0.45,
    allowTouchOrMouseDraw: !loadPencilOnlyPreference(),
    scribbleToErase: true,
    showExamLayer: true,
    showReviewLayer: true,
  }));
  const [inkUndoStack, setInkUndoStack] = useState<InkHistoryAction[]>([]);

  const showToast = useCallback((msg: string) => {
    setToast(msg);
    window.setTimeout(() => setToast((cur) => (cur === msg ? null : cur)), 2800);
  }, []);

  const openNote = useCallback(
    async (opts: { path?: string; link?: string }, pushHistory = true) => {
      if (activeNote?.rel && docScrollRef.current) {
        saveNoteScrollPos(activeNote.rel, docScrollRef.current.scrollTop);
      }
      if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
        window.speechSynthesis.cancel();
      }
      setTtsSpeaking(false);
      setSelectedSnippet('');
      setSelectedErrorTags([]);
      setLastRateNotice(null);
      setLoading(true);
      setErrorMsg(null);
      setEditing(false);
      setShowToc(false);
      noteAiAbortRef.current?.abort();
      setNoteAiBusy(false);
      setNoteAiMessages([]);
      setNoteAiStreaming('');
      try {
        let res: VaultNoteResponse;
        try {
          res = await fetchVaultNote(opts);
        } catch (firstErr) {
          if (opts.link) {
            const fuzzy = await searchVault(opts.link, subject, 5);
            const preferred = fuzzy.find((h) => h.title.includes('总览')) || fuzzy[0];
            if (preferred) {
              res = await fetchVaultNote({ path: preferred.rel });
            } else {
              throw firstErr;
            }
          } else {
            throw firstErr;
          }
        }
        if (pushHistory && activeNote?.rel && res.rel && activeNote.rel !== res.rel) {
          setHistory((prev) => [...prev.slice(-19), activeNote.rel!]);
        }
        setActiveNote(res);
        setDraftRaw(res.raw || '');
        if (res.rel && res.title) {
          if (!pinSidebar || isNarrowViewport) setShowSidebar(false);
          setRecentNotes(pushRecentNote(res.rel, res.title));
          if (!compact) {
            const ctxSubject =
              subject === 'math' || subject === 'control' || subject === 'english' || subject === 'politics'
                ? subject
                : 'vault';
            saveLastStudyContext({
              subject: ctxSubject,
              mode: 'notes',
              notePath: res.rel,
              noteTitle: res.title,
            });
          }
          void fetchNoteBacklinks(res.rel)
            .then(setBacklinks)
            .catch(() => setBacklinks(null));
          const savedScroll = loadNoteScrollPos(res.rel);
          setScrollProgress(0);
          setShowScrollTop(savedScroll > 360);
          window.requestAnimationFrame(() => {
            if (docScrollRef.current) {
              docScrollRef.current.scrollTop = savedScroll;
              const maxScroll = Math.max(1, docScrollRef.current.scrollHeight - docScrollRef.current.clientHeight);
              setScrollProgress(savedScroll > 0 ? Math.min(100, Math.round((savedScroll / maxScroll) * 100)) : 0);
            }
          });
        } else {
          setBacklinks(null);
        }
        if (res.rel) {
          const parts = res.rel.split('/');
          setExpandedDirs((prev) => {
            const next = new Set(prev);
            let acc = '';
            for (let i = 0; i < parts.length - 1; i++) {
              acc = acc ? `${acc}/${parts[i]}` : parts[i];
              next.add(acc);
            }
            return next;
          });
        }
      } catch (err) {
        setErrorMsg(err instanceof Error ? err.message : '加载笔记失败');
      } finally {
        setLoading(false);
      }
    },
    [activeNote?.rel, subject, isNarrowViewport, pinSidebar]
  );

  const handleRateNote = useCallback(
    async (rating: FsrsRating) => {
      if (!activeNote?.rel || ratingBusy) return;
      setRatingBusy(true);
      try {
        const tagsToSave = selectedErrorTags.length > 0 ? selectedErrorTags : undefined;
        const res = await rateVaultQuestion(activeNote.rel, rating, tagsToSave);
        if (res.updatedFields) {
          const upd = res.updatedFields;
          setActiveNote((prev) => {
            if (!prev || prev.rel !== activeNote.rel) return prev;
            const nextFm: Record<string, unknown> = { ...(prev.frontmatter || {}), ...upd };
            if (tagsToSave) nextFm['错因标签'] = tagsToSave;
            const nextRaw = prev.raw ? patchFrontmatterFields(prev.raw, upd) : prev.raw;
            if (!editing && nextRaw) setDraftRaw(nextRaw);
            return {
              ...prev,
              frontmatter: nextFm,
              raw: nextRaw,
            };
          });
          const nextRev = String(upd['下次复习'] || '').trim();
          const prof = Number(upd['熟练度'] ?? 0);
          const intervalDays = Number(upd['间隔天'] ?? 0);
          const prefix = res.offlineQueued ? '📡 离线记录' : '✅ 已写回 YAML';
          const notice = `${prefix}：${rating} · 熟练度 ${prof}%${
            nextRev ? ` · 下次 ${nextRev}（${intervalDays} 天）` : ' · 已毕业'
          }`;
          setLastRateNotice(notice);
          showToast(notice);
          setSelectedErrorTags([]);
        }
      } catch (err) {
        showToast(err instanceof Error ? err.message : '考点评分失败');
      } finally {
        setRatingBusy(false);
      }
    },
    [activeNote?.rel, ratingBusy, selectedErrorTags, editing, showToast]
  );

  useEffect(() => {
    const onResize = () => {
      const narrow = window.innerWidth < 960;
      setIsNarrowViewport(narrow);
      if (narrow) setShowSidebar(false);
    };
    window.addEventListener('resize', onResize);
    return () => window.removeEventListener('resize', onResize);
  }, []);

  // Load tree when subject or pathPrefix changes
  useEffect(() => {
    let cancelled = false;
    setSearchQuery('');
    setSearchHits(null);
    void fetchVaultTree(subject, pathPrefix)
      .then((nodes) => {
        if (cancelled) return;
        setTree(nodes);
        const autoExpand = new Set<string>();
        for (const n of nodes.slice(0, 6)) {
          if (n.kind === 'dir') autoExpand.add(n.rel);
        }
        setExpandedDirs(autoExpand);
        if (initialNotePath) {
          void openNote({ path: initialNotePath }, false);
        } else if (initialLink) {
          void openNote({ link: initialLink }, false);
        } else {
          const first = findFirstPreferredNote(nodes);
          if (first) void openNote({ path: first }, false);
        }
      })
      .catch((err) => {
        if (!cancelled) setErrorMsg(err instanceof Error ? err.message : '目录树加载失败');
      });
    return () => {
      cancelled = true;
    };
  }, [subject, pathPrefix, initialNotePath, initialLink]);

  // Debounced vault search
  useEffect(() => {
    const q = searchQuery.trim();
    if (!q) {
      setSearchHits(null);
      return;
    }
    const timer = window.setTimeout(() => {
      void searchVault(q, subject, 40).then(setSearchHits);
    }, 220);
    return () => window.clearTimeout(timer);
  }, [searchQuery, subject]);

  const noteSectionId = activeNote?.rel ? `vault::${activeNote.rel}` : '';
  const noteStrokes = useLiveQuery(
    async () => {
      if (!noteSectionId) return [] as InkStroke[];
      return db.inkStrokes.where('[sectionId+round]').equals([noteSectionId, 1]).toArray();
    },
    [noteSectionId],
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

  const handleSaveEdit = async () => {
    if (!activeNote?.rel) return;
    setSaving(true);
    try {
      await saveVaultNote(activeNote.rel, draftRaw);
      await openNote({ path: activeNote.rel }, false);
      setEditing(false);
      showToast('✅ 已原子写回 vault Markdown（已自动备份原件）');
    } catch (err) {
      showToast(err instanceof Error ? err.message : '保存失败');
    } finally {
      setSaving(false);
    }
  };

  const runNoteAi = async (opts: {
    action: 'summary' | 'explain' | 'quiz' | 'chat';
    label: string;
    question?: string;
  }) => {
    if (!activeNote?.rel || noteAiBusy) return;
    noteAiAbortRef.current?.abort();
    const ac = new AbortController();
    noteAiAbortRef.current = ac;
    const historySnap = [...noteAiMessages];
    setNoteAiMessages((prev) => [...prev, { role: 'user', content: opts.label }]);
    setNoteAiBusy(true);
    setNoteAiStreaming('');
    try {
      const reply = await streamNoteAiChat(
        activeNote.rel,
        { action: opts.action, question: opts.question, history: historySnap },
        (txt) => setNoteAiStreaming(txt),
        ac.signal
      );
      if (reply.trim()) {
        setNoteAiMessages((prev) => [...prev, { role: 'assistant', content: reply }]);
      }
      setNoteAiStreaming('');
    } catch (err) {
      if (!ac.signal.aborted) {
        showToast(err instanceof Error ? err.message : 'AI 助教请求失败');
      }
    } finally {
      setNoteAiBusy(false);
    }
  };

  useEffect(() => {
    return () => {
      if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
        window.speechSynthesis.cancel();
      }
    };
  }, []);

  const toggleNoteTts = () => {
    if (typeof window === 'undefined' || !('speechSynthesis' in window)) {
      showToast('当前浏览器不支持语音朗读');
      return;
    }
    if (ttsSpeaking) {
      window.speechSynthesis.cancel();
      setTtsSpeaking(false);
      return;
    }
    const raw = (activeNote?.content || '')
      .replace(/```[\s\S]*?```/g, ' ')
      .replace(/\$\$[\s\S]*?\$\$/g, ' 公式略 ')
      .replace(/\$[^$\n]+\$/g, ' 公式 ')
      .replace(/!\[\[[^\]]+\]\]/g, '')
      .replace(/\[\[([^\]|]+)\|([^\]]+)\]\]/g, '$2')
      .replace(/\[\[([^\]]+)\]\]/g, '$1')
      .replace(/[#>*`=-]+/g, ' ')
      .replace(/\s+/g, ' ')
      .trim()
      .slice(0, 4500);
    if (!raw) return;
    window.speechSynthesis.cancel();
    const utter = new SpeechSynthesisUtterance(raw);
    utter.rate = ttsRate;
    utter.lang = /[\u4e00-\u9fa5]/.test(raw) ? 'zh-CN' : 'en-US';
    utter.onend = () => setTtsSpeaking(false);
    utter.onerror = () => setTtsSpeaking(false);
    setTtsSpeaking(true);
    window.speechSynthesis.speak(utter);
  };

  const handleExportAnnotatedPdf = async () => {
    if (!activeNote?.rel || !noteArticleRef.current) return;
    const html = buildAnnotatedNotePrintHtml({
      title: activeNote.title || '考研笔记',
      rel: activeNote.rel,
      bodyHtml: noteArticleRef.current.innerHTML,
      strokes: noteStrokes || [],
      canvasWidth: noteArticleRef.current.clientWidth || 800,
      canvasHeight: noteArticleRef.current.clientHeight || 1000,
    });
    const blob = new Blob([html], { type: 'text/html;charset=utf-8' });
    await shareOrDownloadFile(blob, `${(activeNote.title || 'note').replace(/[\\/:*?"<>|]/g, '_')}_批注打印.html`, 'text/html');
    showToast('🖨️ 已生成含批注可打印 PDF 文档');
  };

  const insertSnippetAtCursor = (snippet: string) => {
    const el = editTextareaRef.current;
    if (!el) {
      setDraftRaw((prev) => `${prev}${snippet}`);
      return;
    }
    const start = el.selectionStart || 0;
    const end = el.selectionEnd || 0;
    const next = draftRaw.slice(0, start) + snippet + draftRaw.slice(end);
    setDraftRaw(next);
    window.requestAnimationFrame(() => {
      el.focus();
      el.setSelectionRange(start + snippet.length, start + snippet.length);
    });
  };

  const handleSaveSelectedToAnki = async () => {
    if (!selectedSnippet || !activeNote?.rel) return;
    await db.ankiQueue.put({
      id: `vault_anki_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
      kind: 'cloze_sentence',
      deckName:
        subject === 'control'
          ? '816自控::核心笔记'
          : subject === 'math'
          ? '考研数学::核心笔记'
          : subject === 'politics'
          ? '考研政治::核心考案笔记'
          : '考研全科::核心笔记',
      tags: ['知识库摘录', activeNote.title || '笔记'],
      clozeText: `${activeNote.title}：{{c1::${selectedSnippet.slice(0, 320)}}}`,
      sentenceTranslation: `来源笔记：${activeNote.rel}`,
      sourceLabel: `${activeNote.title || activeNote.rel}`,
      exportedToAnki: false,
      createdAt: Date.now(),
    });
    setSelectedSnippet('');
    showToast('🗂️ 已存为 Anki 挖空卡片并加入制卡篮');
  };

  const renderTreeNodes = (nodes: VaultTreeNode[], depth = 0): React.ReactNode =>
    nodes.map((node) => {
      if (node.kind === 'dir') {
        const isOpen = expandedDirs.has(node.rel);
        return (
          <div key={node.rel}>
            <button
              type="button"
              onClick={() =>
                setExpandedDirs((prev) => {
                  const next = new Set(prev);
                  if (next.has(node.rel)) next.delete(node.rel);
                  else next.add(node.rel);
                  return next;
                })
              }
              style={{ paddingLeft: `${depth * 12 + 8}px` }}
              className="flex w-full items-center gap-1.5 rounded-lg py-1.5 pr-2 text-left text-xs font-bold hover:bg-[var(--bg-card)]"
            >
              {isOpen ? (
                <ChevronDown className="h-3.5 w-3.5 shrink-0 text-[var(--text-secondary)]" />
              ) : (
                <ChevronRight className="h-3.5 w-3.5 shrink-0 text-[var(--text-secondary)]" />
              )}
              {isOpen ? (
                <FolderOpen className="h-3.5 w-3.5 shrink-0 text-amber-600" />
              ) : (
                <Folder className="h-3.5 w-3.5 shrink-0 text-amber-600" />
              )}
              <span className="truncate">{node.name}</span>
            </button>
            {isOpen && node.children && <div>{renderTreeNodes(node.children, depth + 1)}</div>}
          </div>
        );
      }

      const active = activeNote?.rel === node.rel;
      const heatDot =
        node.mastery === 'red'
          ? 'bg-rose-500'
          : node.mastery === 'amber'
          ? 'bg-amber-400'
          : node.mastery === 'green'
          ? 'bg-emerald-500'
          : '';
      const heatTitle =
        node.questionCount && node.questionCount > 0
          ? `关联 ${node.questionCount} 题 · 错 ${node.wrongCount || 0} 题`
          : undefined;
      return (
        <button
          key={node.rel}
          type="button"
          title={heatTitle}
          onClick={() => void openNote({ path: node.rel })}
          style={{ paddingLeft: `${depth * 12 + 22}px` }}
          className={`flex w-full items-center gap-1.5 rounded-lg py-1.5 pr-2 text-left text-xs transition-colors ${
            active
              ? 'bg-indigo-600 font-bold text-white shadow-2xs'
              : 'text-[var(--text-primary)] hover:bg-[var(--bg-card)]'
          }`}
        >
          {heatDot ? (
            <span className={`h-2 w-2 shrink-0 rounded-full ${heatDot}`} />
          ) : (
            <FileText className="h-3 w-3 shrink-0 opacity-75" />
          )}
          <span className="flex-1 truncate">{node.name}</span>
          {node.questionCount && node.questionCount > 0 && (
            <span className={`shrink-0 font-mono text-[10px] ${active ? 'text-white/80' : 'text-[var(--text-secondary)]'}`}>
              {node.questionCount}题
            </span>
          )}
        </button>
      );
    });

  const flatFiles = useMemo(() => {
    const out: Array<{ rel: string; name: string }> = [];
    const walk = (nodes: VaultTreeNode[]) => {
      for (const n of nodes) {
        if (n.kind === 'file') out.push({ rel: n.rel, name: n.name });
        else if (n.children) walk(n.children);
      }
    };
    walk(tree);
    return out;
  }, [tree]);

  const currentFileIdx = useMemo(
    () => (activeNote?.rel ? flatFiles.findIndex((f) => f.rel === activeNote.rel) : -1),
    [flatFiles, activeNote?.rel]
  );
  const prevFile = currentFileIdx > 0 ? flatFiles[currentFileIdx - 1] : null;
  const nextFile =
    currentFileIdx >= 0 && currentFileIdx + 1 < flatFiles.length ? flatFiles[currentFileIdx + 1] : null;

  // Silently prefetch adjacent prev/next notes so paging is 0ms instant
  useEffect(() => {
    if (!activeNote?.rel) return;
    const t = window.setTimeout(() => {
      if (nextFile) prefetchVaultNote(nextFile.rel);
      if (prevFile) prefetchVaultNote(prevFile.rel);
    }, 220);
    return () => window.clearTimeout(t);
  }, [activeNote?.rel, nextFile, prevFile]);

  const frontmatterMeta = useMemo(() => {
    const fm = activeNote?.frontmatter || {};
    const textbook = typeof fm.textbook === 'string' ? fm.textbook.trim() : '';
    const frequency = typeof fm.frequency === 'string' ? fm.frequency.trim() : '';
    const tags = Array.isArray(fm.tags)
      ? fm.tags.map(String).filter((t) => !t.startsWith('type/') && t !== '二级结论').slice(0, 4)
      : [];
    const reps = Number(fm['复习次数'] ?? 0) || 0;
    const proficiency = Number(fm['熟练度'] ?? 0) || 0;
    const lastRating = String(fm['上次评分'] || '未做').trim() || '未做';
    const lastReview = String(fm['上次复习'] || '').trim();
    const nextReview = String(fm['下次复习'] || '').trim();
    const intervalDays = Number(fm['间隔天'] ?? 0) || 0;
    const errors = Number(fm['错误次数'] ?? 0) || 0;
    const hasFsrs = Boolean(
      activeNote?.rel &&
        ('上次评分' in fm ||
          '熟练度' in fm ||
          '复习次数' in fm ||
          '下次复习' in fm ||
          '待评分' in fm ||
          (activeNote?.content || '').includes('考点评分按钮'))
    );
    return {
      textbook,
      frequency,
      tags,
      reps,
      proficiency,
      lastRating,
      lastReview,
      nextReview,
      intervalDays,
      errors,
      hasFsrs,
    };
  }, [activeNote?.frontmatter, activeNote?.rel, activeNote?.content]);

  // Keyboard shortcuts for Prev/Next note (Alt+ArrowLeft/Right or [ / ]) and FSRS 1-5 rating
  useEffect(() => {
    if (compact || editing) return;
    const onKeyDown = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null;
      if (
        target &&
        (target.tagName === 'INPUT' || target.tagName === 'TEXTAREA' || target.isContentEditable)
      ) {
        return;
      }
      if ((e.altKey && e.key === 'ArrowLeft') || (!e.metaKey && !e.ctrlKey && !e.altKey && e.key === '[')) {
        if (prevFile) {
          e.preventDefault();
          void openNote({ path: prevFile.rel });
        }
      } else if (
        (e.altKey && e.key === 'ArrowRight') ||
        (!e.metaKey && !e.ctrlKey && !e.altKey && e.key === ']')
      ) {
        if (nextFile) {
          e.preventDefault();
          void openNote({ path: nextFile.rel });
        }
      } else if (
        frontmatterMeta.hasFsrs &&
        !e.metaKey &&
        !e.ctrlKey &&
        !e.altKey &&
        ['1', '2', '3', '4', '5'].includes(e.key)
      ) {
        const rating = FSRS_RATINGS[Number(e.key) - 1];
        if (rating) {
          e.preventDefault();
          void handleRateNote(rating);
        }
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [compact, editing, prevFile, nextFile, openNote, frontmatterMeta.hasFsrs, handleRateNote]);

  return (
    <div className="flex h-full w-full flex-1 overflow-hidden bg-[var(--bg-app)]">
      {/* Left Directory / Search Sidebar (slide-over by default for 100% full-width reading) */}
      {showSidebar && (!pinSidebar || isNarrowViewport) && (
        <div
          className="fixed inset-0 z-30 bg-stone-950/35 backdrop-blur-[1px]"
          onClick={() => setShowSidebar(false)}
        />
      )}
      {showSidebar && (
        <aside
          data-testid="vault-sidebar-drawer"
          className={
            !pinSidebar || isNarrowViewport
              ? 'fixed inset-y-0 left-0 z-40 flex w-72 max-w-[85vw] shrink-0 flex-col border-r border-[var(--border-subtle)] bg-[var(--bg-panel)] shadow-2xl'
              : 'flex w-68 shrink-0 flex-col border-r border-[var(--border-subtle)] bg-[var(--bg-panel)]'
          }
        >
          <div className="flex items-center justify-between border-b border-[var(--border-subtle)] px-3 py-2 text-xs font-extrabold">
            <span>📁 笔记目录</span>
            <div className="flex items-center gap-1">
              {!isNarrowViewport && (
                <button
                  type="button"
                  onClick={() => setPinSidebar((v) => !v)}
                  className={`rounded-lg border px-2 py-0.5 text-[11px] font-bold ${
                    pinSidebar
                      ? 'border-indigo-500 bg-indigo-600 text-white'
                      : 'border-[var(--border-subtle)] bg-[var(--bg-card)] text-[var(--text-secondary)]'
                  }`}
                >
                  {pinSidebar ? '取消固定' : '固定边栏'}
                </button>
              )}
              <button
                type="button"
                onClick={() => setShowSidebar(false)}
                className="rounded-lg p-1 hover:bg-[var(--bg-card)]"
                aria-label="收起目录"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
          </div>
          <div className="flex items-center gap-1.5 border-b border-[var(--border-subtle)] p-2.5">
            <div className="flex flex-1 items-center gap-1.5 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-card)] px-2.5 py-1.5">
              <Search className="h-3.5 w-3.5 text-[var(--text-secondary)]" />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="搜标题或正文…"
                className="w-full bg-transparent text-xs outline-none"
              />
              {searchQuery && (
                <button type="button" onClick={() => setSearchQuery('')} className="text-[var(--text-secondary)]">
                  <X className="h-3 w-3" />
                </button>
              )}
            </div>
            <button
              type="button"
              title="新建笔记或拍题 OCR 生成 FSRS 错题卡"
              onClick={() => setShowCreateModal(true)}
              className="rounded-xl border border-indigo-500/35 bg-indigo-500/10 p-1.5 text-indigo-700 hover:bg-indigo-500/20 dark:text-indigo-300"
            >
              <Plus className="h-3.5 w-3.5" />
            </button>
            <button
              type="button"
              title="查看 ⭐ 收藏与 🕒 最近浏览笔记"
              onClick={() => setShowQuickStrip((v) => !v)}
              className={`rounded-xl border p-1.5 ${
                showQuickStrip
                  ? 'border-amber-500 bg-amber-500/15 text-amber-700 dark:text-amber-300'
                  : 'border-[var(--border-subtle)] bg-[var(--bg-card)]'
              }`}
            >
              <History className="h-3.5 w-3.5" />
            </button>
            <button
              type="button"
              title="重扫 knowledge vault 目录索引"
              onClick={() => {
                void rescanVaultIndex().then((r) => {
                  showToast(`🔄 已重扫 ${r.notes} 篇笔记`);
                  void fetchVaultTree(subject, pathPrefix, { forceRefresh: true }).then(setTree);
                });
              }}
              className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-card)] p-1.5 hover:bg-stone-500/15"
            >
              <RefreshCw className="h-3.5 w-3.5" />
            </button>
          </div>

          {/* #17 Favorites + Recent Quick Access Panel */}
          {showQuickStrip && (
            <div className="max-h-56 space-y-2 overflow-y-auto border-b border-[var(--border-subtle)] bg-[var(--bg-card)]/60 p-2 text-[11px]">
              <div>
                <div className="mb-1 font-extrabold text-amber-700 dark:text-amber-300">
                  ⭐ 收藏置顶（{favorites.length}）
                </div>
                {favorites.length === 0 ? (
                  <div className="text-[10px] text-[var(--text-secondary)]">点笔记栏「⭐」可置顶常用考点</div>
                ) : (
                  <div className="space-y-0.5">
                    {favorites.slice(0, 8).map((rel) => (
                      <button
                        key={rel}
                        type="button"
                        onClick={() => void openNote({ path: rel })}
                        className="block w-full truncate rounded-lg px-2 py-1 text-left font-semibold hover:bg-[var(--bg-panel)]"
                      >
                        ⭐ {rel.split('/').pop()?.replace(/\.md$/i, '')}
                      </button>
                    ))}
                  </div>
                )}
              </div>
              {recentNotes.length > 0 && (
                <div className="border-t border-[var(--border-subtle)] pt-1.5">
                  <div className="mb-1 font-extrabold text-[var(--text-secondary)]">🕒 最近浏览</div>
                  <div className="space-y-0.5">
                    {recentNotes.slice(0, 6).map((rn) => (
                      <button
                        key={rn.rel}
                        type="button"
                        onClick={() => void openNote({ path: rn.rel })}
                        className="block w-full truncate rounded-lg px-2 py-1 text-left hover:bg-[var(--bg-panel)]"
                      >
                        {rn.title}
                      </button>
                    ))}
                  </div>
                </div>
              )}
            </div>
          )}

          <div className="ipad-scroll flex-1 p-2 space-y-0.5">
            {searchHits !== null ? (
              searchHits.length === 0 ? (
                <div className="p-4 text-center text-xs text-[var(--text-secondary)]">无匹配笔记</div>
              ) : (
                searchHits.map((hit) => (
                  <button
                    key={hit.rel}
                    type="button"
                    onClick={() => void openNote({ path: hit.rel })}
                    className={`block w-full rounded-xl p-2 text-left text-xs ${
                      activeNote?.rel === hit.rel ? 'bg-indigo-600 text-white' : 'hover:bg-[var(--bg-card)]'
                    }`}
                  >
                    <div className="truncate font-bold">{hit.title}</div>
                    <div className="truncate text-[10px] opacity-75">{hit.snippet}</div>
                  </button>
                ))
              )
            ) : tree.length === 0 ? (
              <div className="p-4 text-center text-xs text-[var(--text-secondary)]">正在索引笔记树…</div>
            ) : (
              renderTreeNodes(tree)
            )}
          </div>
        </aside>
      )}

      {/* Right Document Pane */}
      <section className="flex min-w-0 flex-1 flex-col overflow-hidden">
        {/* Slim Note Toolbar */}
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[var(--border-subtle)] bg-[var(--bg-panel)] px-3 py-1.5 text-xs">
          <div className="flex min-w-0 items-center gap-2">
            {!compact && (
              <button
                type="button"
                data-testid="vault-sidebar-toggle"
                onClick={() => setShowSidebar((v) => !v)}
                className={`ui-press inline-flex items-center gap-1 rounded-lg border px-2 py-1 font-bold ${
                  showSidebar
                    ? 'border-indigo-500 bg-indigo-600 text-white'
                    : 'border-[var(--border-subtle)] bg-[var(--bg-card)] hover:border-indigo-500/60'
                }`}
                title={showSidebar ? '隐藏目录' : '展开笔记目录'}
              >
                {showSidebar ? <PanelLeftClose className="h-3.5 w-3.5" /> : <PanelLeftOpen className="h-3.5 w-3.5" />}
                <span>目录</span>
              </button>
            )}
            {history.length > 0 && (
              <button
                type="button"
                onClick={() => {
                  const prev = history[history.length - 1];
                  setHistory((h) => h.slice(0, -1));
                  if (prev) void openNote({ path: prev }, false);
                }}
                className="inline-flex items-center gap-1 rounded-lg bg-[var(--bg-card)] px-2 py-1 font-semibold hover:bg-stone-500/15"
              >
                <ArrowLeft className="h-3 w-3" /> 返回上页
              </button>
            )}
            <div className="min-w-0">
              <div className="flex items-center gap-2">
                <div className="truncate text-sm font-extrabold">
                  {activeNote?.title || (loading ? '加载中…' : '选择左侧笔记')}
                </div>
                {currentFileIdx >= 0 && flatFiles.length > 0 && (
                  <span className="hidden shrink-0 rounded-full bg-[var(--bg-card)] px-2 py-0.5 font-mono text-[10px] font-bold text-[var(--text-secondary)] sm:inline-block">
                    {currentFileIdx + 1} / {flatFiles.length}
                  </span>
                )}
              </div>
              {activeNote?.rel && (
                <div className="truncate text-[10px] text-[var(--text-secondary)]">
                  {activeNote.rel.split('/').slice(0, -1).join(' › ')}
                </div>
              )}
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-1.5">
            {!editing && headings.length >= 2 && (
              <div className="relative">
                <button
                  type="button"
                  onClick={() => {
                    setShowMoreActions(false);
                    setShowToc((v) => !v);
                  }}
                  className={`inline-flex items-center gap-1 rounded-xl px-2.5 py-1 font-semibold ${
                    showToc
                      ? 'bg-indigo-600 text-white'
                      : 'border border-[var(--border-subtle)] bg-[var(--bg-card)] hover:border-indigo-500'
                  }`}
                >
                  <ListTree className="h-3.5 w-3.5" />
                  <span>目录 ({headings.length})</span>
                </button>
                {showToc && (
                  <div className="ipad-scroll absolute left-0 top-full z-40 mt-1.5 max-h-72 w-64 rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-panel)] p-2 shadow-xl">
                    <div className="mb-1 flex items-center justify-between px-2 py-1 text-[10px] font-bold text-[var(--text-secondary)]">
                      <span>📑 本页目录</span>
                      <button
                        type="button"
                        onClick={() => {
                          docScrollRef.current?.scrollTo({ top: 0, behavior: 'smooth' });
                          setShowToc(false);
                        }}
                        className="inline-flex items-center gap-0.5 text-indigo-600 hover:underline dark:text-indigo-300"
                      >
                        <ArrowUp className="h-3 w-3" /> 顶部
                      </button>
                    </div>
                    <div className="space-y-0.5">
                      {headings.map((h) => (
                        <button
                          key={h.id}
                          type="button"
                          onClick={() => {
                            document.getElementById(h.id)?.scrollIntoView({ behavior: 'smooth', block: 'start' });
                            setShowToc(false);
                          }}
                          className={`block w-full truncate rounded-lg px-2 py-1 text-left text-[11px] hover:bg-[var(--bg-card)] ${
                            h.level === 1
                              ? 'font-bold text-[var(--text-primary)]'
                              : h.level === 2
                              ? 'pl-3 font-semibold text-indigo-700 dark:text-indigo-300'
                              : 'pl-5 text-[var(--text-secondary)]'
                          }`}
                        >
                          {h.text}
                        </button>
                      ))}
                    </div>
                  </div>
                )}
              </div>
            )}

            {/* 字号切换 */}
            <div className="inline-flex items-center rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-card)] p-0.5 text-[11px]">
              {(
                [
                  ['sm', '小'],
                  ['md', '中'],
                  ['lg', '大'],
                ] as const
              ).map(([sz, lbl]) => (
                <button
                  key={sz}
                  type="button"
                  title={`字号：${lbl}`}
                  onClick={() => {
                    setNoteFontSize(sz);
                    saveNoteFontSize(sz);
                  }}
                  className={`rounded-lg px-1.5 py-0.5 font-semibold ${
                    noteFontSize === sz ? 'bg-indigo-600 text-white' : 'text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
                  }`}
                >
                  {lbl}
                </button>
              ))}
            </div>

            {/* ◫ 遮罩默写 */}
            <div className="inline-flex items-center rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-card)] p-0.5 text-[11px]">
              <span className="px-1.5 font-bold text-[var(--text-secondary)]">◫ 遮罩</span>
              {(
                [
                  ['off', '关'],
                  ['all', '全遮'],
                  ['math', '公式'],
                  ['bold', '重点'],
                ] as const
              ).map(([k, lbl]) => (
                <button
                  key={k}
                  type="button"
                  onClick={() => {
                    setMaskMode(k);
                    setForceRevealAll(false);
                    setMaskGen((g) => g + 1);
                  }}
                  className={`rounded-lg px-2 py-0.5 font-semibold ${
                    maskMode === k ? 'bg-indigo-600 text-white' : 'hover:bg-[var(--bg-panel)]'
                  }`}
                >
                  {lbl}
                </button>
              ))}
              {maskMode !== 'off' && (
                <button
                  type="button"
                  onClick={() => setForceRevealAll((v) => !v)}
                  className="ml-1 rounded-lg bg-emerald-600/15 px-2 py-0.5 font-bold text-emerald-700 dark:text-emerald-300"
                >
                  {forceRevealAll ? '重遮' : '全开'}
                </button>
              )}
            </div>

            {activeNote?.rel && (
              <button
                type="button"
                onClick={() => {
                  const next = toggleFavoriteNote(activeNote.rel!);
                  setFavorites(next);
                }}
                title={favorites.includes(activeNote.rel) ? '取消收藏置顶' : '收藏置顶到侧边栏'}
                className={`inline-flex items-center gap-1 rounded-xl px-2 py-1 font-semibold ${
                  favorites.includes(activeNote.rel)
                    ? 'bg-amber-500/20 text-amber-700 dark:text-amber-300'
                    : 'border border-[var(--border-subtle)] bg-[var(--bg-card)]'
                }`}
              >
                <Star className={`h-3.5 w-3.5 ${favorites.includes(activeNote.rel) ? 'fill-current' : ''}`} />
              </button>
            )}

            <button
              type="button"
              onClick={() => setInkConfig((c) => ({ ...c, enabled: !c.enabled }))}
              className={`inline-flex items-center gap-1 rounded-xl px-2.5 py-1 font-semibold ${
                inkConfig.enabled
                  ? 'bg-blue-600 text-white'
                  : 'border border-[var(--border-subtle)] bg-[var(--bg-card)]'
              }`}
            >
              <PenTool className="h-3.5 w-3.5" />
              <span className="hidden sm:inline">{inkConfig.enabled ? 'Pencil 批注中' : 'Pencil'}</span>
            </button>

            {activeNote?.rel && (
              <button
                type="button"
                onClick={() => setShowNoteAi((v) => !v)}
                className={`inline-flex items-center gap-1 rounded-xl px-2.5 py-1 font-bold ${
                  showNoteAi
                    ? 'bg-indigo-600 text-white'
                    : 'border border-indigo-500/35 bg-indigo-500/10 text-indigo-700 dark:text-indigo-300'
                }`}
              >
                <Bot className="h-3.5 w-3.5" />
                <span>AI 助教</span>
              </button>
            )}

            {activeNote?.rel && (
              <button
                type="button"
                onClick={() => {
                  setDraftRaw(activeNote.raw || '');
                  setEditing((v) => !v);
                }}
                className={`inline-flex items-center gap-1 rounded-xl px-2.5 py-1 font-semibold ${
                  editing
                    ? 'bg-amber-600 text-white'
                    : 'border border-[var(--border-subtle)] bg-[var(--bg-card)]'
                }`}
              >
                <Edit3 className="h-3.5 w-3.5" />
                <span>{editing ? '退出编辑' : '编辑'}</span>
              </button>
            )}

            {activeNote?.rel && (
              <div className="relative">
                <button
                  type="button"
                  onClick={() => {
                    setShowToc(false);
                    setShowMoreActions((v) => !v);
                  }}
                  className={`inline-flex items-center gap-1 rounded-xl px-2 py-1 font-semibold ${
                    showMoreActions
                      ? 'bg-indigo-600 text-white'
                      : 'border border-[var(--border-subtle)] bg-[var(--bg-card)] hover:border-indigo-500'
                  }`}
                  title="更多操作（抽认卡 / 朗读 / 导出 PDF / Obsidian）"
                >
                  <MoreVertical className="h-3.5 w-3.5" />
                  <span className="hidden md:inline">更多</span>
                </button>
                {showMoreActions && (
                  <div className="absolute right-0 top-full z-40 mt-1.5 w-52 space-y-1 rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-panel)] p-2 text-xs shadow-xl">
                    <button
                      type="button"
                      onClick={() => {
                        setShowMoreActions(false);
                        setShowFlashcards(true);
                      }}
                      className="flex w-full items-center gap-2 rounded-xl px-2.5 py-2 text-left font-semibold hover:bg-[var(--bg-card)]"
                    >
                      <Layers className="h-3.5 w-3.5 text-emerald-600" />
                      <span>全屏速测抽认卡</span>
                    </button>
                    <div className="flex items-center justify-between rounded-xl px-2.5 py-1.5 hover:bg-[var(--bg-card)]">
                      <button
                        type="button"
                        onClick={toggleNoteTts}
                        className="flex flex-1 items-center gap-2 text-left font-semibold"
                      >
                        <Volume2 className={`h-3.5 w-3.5 ${ttsSpeaking ? 'text-blue-600' : ''}`} />
                        <span>{ttsSpeaking ? '停止语音朗读' : '语音朗读笔记'}</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => setTtsRate((r) => (r === 1 ? 1.25 : r === 1.25 ? 1.5 : 1))}
                        className="rounded-md bg-[var(--bg-panel)] px-1.5 py-0.5 font-mono text-[10px] font-bold text-[var(--text-secondary)]"
                      >
                        {ttsRate}x
                      </button>
                    </div>
                    <button
                      type="button"
                      onClick={() => {
                        setShowMoreActions(false);
                        void handleExportAnnotatedPdf();
                      }}
                      className="flex w-full items-center gap-2 rounded-xl px-2.5 py-2 text-left font-semibold hover:bg-[var(--bg-card)]"
                    >
                      <Printer className="h-3.5 w-3.5 text-indigo-600" />
                      <span>导出含批注 PDF</span>
                    </button>
                    <a
                      href={`obsidian://open?file=${encodeURIComponent(activeNote.rel)}`}
                      onClick={() => setShowMoreActions(false)}
                      className="flex w-full items-center gap-2 rounded-xl px-2.5 py-2 font-semibold hover:bg-[var(--bg-card)]"
                    >
                      <ExternalLink className="h-3.5 w-3.5 text-violet-600" />
                      <span>在 Obsidian 中打开</span>
                    </a>
                  </div>
                )}
              </div>
            )}

            {onCloseDrawer && (
              <button
                type="button"
                onClick={onCloseDrawer}
                className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-card)] p-1.5 hover:bg-stone-500/15"
              >
                <X className="h-4 w-4" />
              </button>
            )}
          </div>
        </div>

        {/* Reading progress hairline */}
        <div className="h-0.5 w-full bg-[var(--border-subtle)]/40">
          <div
            className="h-full bg-indigo-600 transition-all duration-150"
            style={{ width: `${scrollProgress}%` }}
          />
        </div>

        {/* Document Body */}
        <div
          ref={docScrollRef}
          onScroll={(e) => {
            const el = e.currentTarget;
            if (activeNote?.rel && !editing) {
              saveNoteScrollPos(activeNote.rel, el.scrollTop);
            }
            const maxScroll = Math.max(1, el.scrollHeight - el.clientHeight);
            setScrollProgress(Math.min(100, Math.round((el.scrollTop / maxScroll) * 100)));
            setShowScrollTop(el.scrollTop > 360);
          }}
          onMouseUp={() => {
            const sel = window.getSelection()?.toString().trim() || '';
            setSelectedSnippet(sel.length >= 4 ? sel.slice(0, 400) : '');
          }}
          onTouchEnd={() => {
            const sel = window.getSelection()?.toString().trim() || '';
            setSelectedSnippet(sel.length >= 4 ? sel.slice(0, 400) : '');
          }}
          className="ipad-scroll relative flex-1 px-2.5 py-2 sm:px-4 sm:py-3"
        >
          {/* #15 Selection Floating Action Bar */}
          {selectedSnippet && !editing && (
            <div className="sticky top-2 z-30 mx-auto mb-3 flex w-fit flex-wrap items-center gap-1.5 rounded-2xl border border-indigo-500/40 bg-[var(--bg-panel)]/95 px-3 py-1.5 text-xs shadow-lg backdrop-blur-xs">
              <span className="max-w-[160px] truncate text-[11px] text-[var(--text-secondary)]">
                已选：{selectedSnippet}
              </span>
              <button
                type="button"
                onClick={() => {
                  const snippet = selectedSnippet;
                  setSelectedSnippet('');
                  setShowNoteAi(true);
                  void runNoteAi({
                    action: 'chat',
                    label: `通俗讲解：${snippet.slice(0, 48)}`,
                    question: `请用直观易懂的例子讲透下面这段内容，并指出最容易出错的点：\n\n${snippet}`,
                  });
                }}
                className="rounded-lg bg-indigo-600 px-2.5 py-1 text-[11px] font-bold text-white"
              >
                🤖 AI 通俗讲
              </button>
              <button
                type="button"
                onClick={() => void handleSaveSelectedToAnki()}
                className="rounded-lg bg-emerald-600 px-2.5 py-1 text-[11px] font-bold text-white"
              >
                🗂️ 存 Anki 卡
              </button>
              <button
                type="button"
                onClick={() => setSelectedSnippet('')}
                className="rounded-lg px-1.5 py-0.5 text-[var(--text-secondary)] hover:bg-[var(--bg-card)]"
              >
                ✕
              </button>
            </div>
          )}

          {errorMsg ? (
            <div className="mx-auto max-w-2xl rounded-2xl border border-rose-500/35 bg-rose-500/10 p-4 text-xs text-rose-700 dark:text-rose-300">
              {errorMsg}
            </div>
          ) : editing ? (
            <div className="flex w-full flex-col gap-3">
              {/* #14 Quick LaTeX Toolbar + Split Preview Toggle */}
              <div className="flex flex-wrap items-center justify-between gap-2 rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-panel)] px-3 py-2 text-xs">
                <div className="flex flex-wrap items-center gap-1">
                  <span className="mr-1 font-bold text-[var(--text-secondary)]">快捷公式：</span>
                  {[
                    ['分式', '\\frac{a}{b}'],
                    ['积分', '\\int_{a}^{b} f(x)\\,dx'],
                    ['极限', '\\lim_{x \\to 0} '],
                    ['求和', '\\sum_{n=1}^{\\infty} '],
                    ['矩阵', '\\begin{pmatrix} a & b \\\\ c & d \\end{pmatrix}'],
                    ['块公式', '\n$$\n\n$$\n'],
                    ['高亮', '==重点=='],
                  ].map(([lbl, snip]) => (
                    <button
                      key={lbl}
                      type="button"
                      onClick={() => insertSnippetAtCursor(snip)}
                      className="rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-card)] px-2 py-0.5 font-mono text-[11px] hover:border-indigo-500"
                    >
                      {lbl}
                    </button>
                  ))}
                </div>
                <button
                  type="button"
                  onClick={() => setSplitPreview((v) => !v)}
                  className={`inline-flex items-center gap-1 rounded-lg px-2.5 py-1 text-[11px] font-bold ${
                    splitPreview ? 'bg-indigo-600 text-white' : 'border border-[var(--border-subtle)] bg-[var(--bg-card)]'
                  }`}
                >
                  <Columns2 className="h-3.5 w-3.5" />
                  <span>{splitPreview ? '分屏预览中' : '开启实时预览'}</span>
                </button>
              </div>

              <div className={splitPreview ? 'grid grid-cols-1 gap-3 lg:grid-cols-2' : ''}>
                <textarea
                  ref={editTextareaRef}
                  rows={22}
                  value={draftRaw}
                  onChange={(e) => setDraftRaw(e.target.value)}
                  onKeyDown={(e) => {
                    if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 's') {
                      e.preventDefault();
                      void handleSaveEdit();
                    }
                  }}
                  className="w-full rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-panel)] p-4 font-mono text-xs leading-relaxed outline-none focus:border-indigo-500"
                />
                {splitPreview && (
                  <div className="ipad-scroll max-h-[540px] rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-panel)] p-4">
                    <div className="mb-2 border-b border-[var(--border-subtle)] pb-1 text-[11px] font-bold text-[var(--text-secondary)]">
                      ✨ KaTeX 实时渲染预览
                    </div>
                    <VaultMarkdownRenderer markdown={draftRaw.replace(/^---[\s\S]*?---\s*/, '')} />
                  </div>
                )}
              </div>

              <div className="flex justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setEditing(false)}
                  className="rounded-xl border border-[var(--border-subtle)] px-4 py-2 text-xs font-semibold"
                >
                  取消
                </button>
                <button
                  type="button"
                  disabled={saving}
                  onClick={() => void handleSaveEdit()}
                  className="inline-flex items-center gap-1.5 rounded-xl bg-emerald-600 px-4 py-2 text-xs font-bold text-white hover:bg-emerald-700 disabled:opacity-50"
                >
                  <Save className="h-3.5 w-3.5" />
                  <span>{saving ? '原子写入中…' : '保存回写 vault/*.md (Ctrl+S)'}</span>
                </button>
              </div>
            </div>
          ) : activeNote?.content !== undefined ? (
            <div className="w-full space-y-3">
              <div
                ref={noteArticleRef}
                className="ui-card text-pretty rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-panel)] p-4 sm:p-6"
              >
                {(frontmatterMeta.textbook ||
                  frontmatterMeta.frequency ||
                  frontmatterMeta.tags.length > 0 ||
                  frontmatterMeta.hasFsrs ||
                  frontmatterMeta.reps > 0) && (
                  <div className="mb-4 flex flex-wrap items-center gap-1.5 border-b border-[var(--border-subtle)] pb-3 text-[11px]">
                    {frontmatterMeta.textbook && (
                      <span className="inline-flex items-center gap-1 rounded-lg bg-[var(--bg-card)] px-2.5 py-0.5 font-semibold text-[var(--text-secondary)]">
                        📖 {frontmatterMeta.textbook}
                      </span>
                    )}
                    {frontmatterMeta.frequency && (
                      <span
                        className={`inline-flex items-center gap-1 rounded-lg px-2.5 py-0.5 font-bold ${
                          frontmatterMeta.frequency.includes('极高')
                            ? 'bg-rose-500/12 text-rose-700 dark:text-rose-300'
                            : frontmatterMeta.frequency.includes('高')
                            ? 'bg-amber-500/12 text-amber-800 dark:text-amber-300'
                            : 'bg-[var(--bg-card)] text-[var(--text-secondary)]'
                        }`}
                      >
                        🔥 {frontmatterMeta.frequency}
                      </span>
                    )}
                    {frontmatterMeta.hasFsrs && (
                      <button
                        type="button"
                        onClick={() =>
                          ratingCardRef.current?.scrollIntoView({ behavior: 'smooth', block: 'center' })
                        }
                        className={`inline-flex items-center gap-1 rounded-lg px-2.5 py-0.5 font-bold transition-colors hover:opacity-90 ${
                          frontmatterMeta.reps > 0
                            ? 'bg-emerald-500/12 text-emerald-700 dark:text-emerald-300'
                            : 'bg-indigo-500/12 text-indigo-700 dark:text-indigo-300'
                        }`}
                      >
                        {frontmatterMeta.reps > 0
                          ? `📊 已刷 ${frontmatterMeta.reps} 次 · 熟练度 ${frontmatterMeta.proficiency}% · 上次 ${frontmatterMeta.lastRating}${
                              frontmatterMeta.nextReview ? ` · 下次 ${frontmatterMeta.nextReview}` : ''
                            }`
                          : '🎯 未评分 · 点击跳到底部评分'}
                      </button>
                    )}
                    {frontmatterMeta.tags.map((t) => (
                      <span
                        key={t}
                        className="rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-panel)] px-2 py-0.5 text-[10px] font-medium text-[var(--text-secondary)]"
                      >
                        #{t}
                      </span>
                    ))}
                  </div>
                )}

                <InkAnchorOverlay
                  paperId="vault"
                  sectionId={noteSectionId}
                  anchorId="note-body"
                  round={1}
                  currentLayer="exam"
                  inkConfig={inkConfig}
                  strokes={noteStrokes || []}
                  onInkHistoryPush={pushInkHistory}
                  onPencilToggleTool={() => {
                    const action = loadPencilDoubleTapAction();
                    if (action === 'undo') {
                      void handleUndoInk();
                      showToast('↩️ Apple Pencil 双击：已撤销上一笔');
                    } else if (action === 'toggle_red_pen') {
                      setInkConfig((c) => ({
                        ...c,
                        tool: 'pen',
                        color: c.color === '#dc2626' ? '#2563eb' : '#dc2626',
                      }));
                    } else {
                      setInkConfig((c) => ({ ...c, tool: c.tool === 'eraser' ? 'pen' : 'eraser' }));
                    }
                  }}
                >
                  <VaultMarkdownRenderer
                    markdown={activeNote.content}
                    maskMode={maskMode}
                    maskGeneration={maskGen}
                    forceRevealAll={forceRevealAll}
                    fontSize={noteFontSize}
                    onNavigateLink={(target) => void openNote({ link: target })}
                    onZoomImage={(src, alt) => setZoomImg({ src, alt })}
                  />
                </InkAnchorOverlay>
              </div>

              {/* Native FSRS-5 考点复习评分面板 */}
              {frontmatterMeta.hasFsrs && (
                <div
                  ref={ratingCardRef}
                  data-testid="note-fsrs-rating-card"
                  className="space-y-3 rounded-2xl border border-indigo-500/30 bg-[var(--bg-panel)] p-4 shadow-2xs"
                >
                  <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                    <div className="flex items-center gap-1.5 font-extrabold">
                      <CheckCircle2 className="h-4 w-4 text-indigo-600 dark:text-indigo-300" />
                      <span>考点复习评分（FSRS-5 · 实时写回 Obsidian YAML）</span>
                    </div>
                    <div className="flex flex-wrap items-center gap-1.5 text-[11px] font-semibold text-[var(--text-secondary)]">
                      <span className="rounded-md bg-[var(--bg-card)] px-2 py-0.5">
                        上次：{frontmatterMeta.lastRating}
                      </span>
                      <span className="rounded-md bg-[var(--bg-card)] px-2 py-0.5">
                        熟练度 {frontmatterMeta.proficiency}%
                      </span>
                      <span className="rounded-md bg-[var(--bg-card)] px-2 py-0.5">
                        已刷 {frontmatterMeta.reps} 次
                      </span>
                      {frontmatterMeta.nextReview && (
                        <span
                          className={`rounded-md px-2 py-0.5 font-bold ${
                            frontmatterMeta.nextReview <= new Date().toISOString().slice(0, 10)
                              ? 'bg-amber-500/15 text-amber-800 dark:text-amber-300'
                              : 'bg-emerald-500/12 text-emerald-700 dark:text-emerald-300'
                          }`}
                        >
                          下次：{frontmatterMeta.nextReview}
                        </span>
                      )}
                    </div>
                  </div>

                  <div className="h-1.5 w-full overflow-hidden rounded-full bg-[var(--border-subtle)]/70">
                    <div
                      className="h-full rounded-full bg-indigo-600 transition-all duration-300"
                      style={{ width: `${Math.min(100, Math.max(0, frontmatterMeta.proficiency))}%` }}
                    />
                  </div>

                  <div className="flex flex-wrap items-center gap-1.5 text-[11px]">
                    <span className="font-bold text-[var(--text-secondary)]">可选错因标签：</span>
                    {(subject === 'politics' ? POLITICS_NOTE_ERROR_CHIPS : NOTE_ERROR_CHIPS).map((tag) => {
                      const active = selectedErrorTags.includes(tag);
                      return (
                        <button
                          key={tag}
                          type="button"
                          onClick={() =>
                            setSelectedErrorTags((prev) =>
                              prev.includes(tag) ? prev.filter((t) => t !== tag) : [...prev, tag]
                            )
                          }
                          className={`rounded-lg px-2 py-0.5 font-semibold transition-colors ${
                            active
                              ? 'bg-rose-600 text-white'
                              : 'border border-[var(--border-subtle)] bg-[var(--bg-card)] hover:border-rose-400'
                          }`}
                        >
                          {active ? `✓ ${tag}` : tag}
                        </button>
                      );
                    })}
                  </div>

                  <div className="grid grid-cols-5 gap-2">
                    {FSRS_RATINGS.map((r, idx) => (
                      <button
                        key={r}
                        type="button"
                        disabled={ratingBusy}
                        onClick={() => void handleRateNote(r)}
                        className={`flex flex-col items-center rounded-xl py-2 text-xs font-bold shadow-2xs transition-transform active:scale-95 disabled:opacity-50 ${NOTE_RATING_STYLE[r].cls}`}
                      >
                        <span>{r}</span>
                        <span className="text-[10px] font-normal opacity-85">
                          {NOTE_RATING_STYLE[r].hint}
                          {!compact && <span className="ml-1 hidden md:inline">({idx + 1})</span>}
                        </span>
                      </button>
                    ))}
                  </div>

                  {lastRateNotice && (
                    <div className="fade-in-soft flex flex-wrap items-center justify-between gap-2 rounded-xl border border-emerald-500/35 bg-emerald-500/10 px-3 py-2 text-xs font-semibold text-emerald-800 dark:text-emerald-200">
                      <span>{lastRateNotice}</span>
                      {nextFile && !compact && (
                        <button
                          type="button"
                          onClick={() => void openNote({ path: nextFile.rel })}
                          className="rounded-lg bg-emerald-600 px-2.5 py-1 text-[11px] font-bold text-white hover:bg-emerald-700"
                        >
                          下一篇 →
                        </button>
                      )}
                    </div>
                  )}
                </div>
              )}

              {/* #11 Obsidian Backlinks & Linked Question Cards */}
              {backlinks && (backlinks.linkedQuestions.length > 0 || backlinks.referencingNotes.length > 0) && (
                <div className="rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-panel)] p-4 text-xs shadow-2xs">
                  <div className="mb-2.5 flex items-center gap-1.5 font-extrabold">
                    <Link2 className="h-4 w-4 text-indigo-600 dark:text-indigo-300" />
                    <span>
                      🔗 反向链接（关联题卡 {backlinks.linkedQuestions.length} 道 · 引用本页笔记 {backlinks.referencingNotes.length} 篇）
                    </span>
                  </div>
                  {backlinks.linkedQuestions.length > 0 && (
                    <div className="mb-3">
                      <div className="mb-1.5 text-[11px] font-bold text-[var(--text-secondary)]">
                        关联到本考点的题卡{onJumpToQuestion ? '（点击直达刷题）' : ''}：
                      </div>
                      <div className="flex flex-wrap gap-1.5">
                        {backlinks.linkedQuestions.slice(0, 18).map((lq) =>
                          onJumpToQuestion ? (
                            <button
                              key={lq.rel}
                              type="button"
                              onClick={() => onJumpToQuestion(lq)}
                              className={`inline-flex items-center gap-1 rounded-lg border px-2.5 py-1 text-[11px] font-semibold transition-colors hover:border-indigo-500 ${
                                lq.errors > 0
                                  ? 'border-rose-500/35 bg-rose-500/10 text-rose-700 dark:text-rose-300'
                                  : 'border-[var(--border-subtle)] bg-[var(--bg-card)]'
                              }`}
                            >
                              <span>✍️ {lq.id}</span>
                              <span className="opacity-75">
                                ({lq.book} · {lq.reps === 0 ? '未刷' : `${lq.proficiency}%`})
                              </span>
                            </button>
                          ) : (
                            <span
                              key={lq.rel}
                              className={`inline-flex items-center gap-1 rounded-lg border px-2 py-1 text-[11px] font-semibold ${
                                lq.errors > 0
                                  ? 'border-rose-500/35 bg-rose-500/10 text-rose-700 dark:text-rose-300'
                                  : 'border-[var(--border-subtle)] bg-[var(--bg-card)]'
                              }`}
                            >
                              <span>{lq.id}</span>
                              <span className="opacity-75">
                                ({lq.book} · {lq.reps === 0 ? '未刷' : `${lq.proficiency}%`})
                              </span>
                            </span>
                          )
                        )}
                      </div>
                    </div>
                  )}
                  {backlinks.referencingNotes.length > 0 && (
                    <div>
                      <div className="mb-1.5 text-[11px] font-bold text-[var(--text-secondary)]">
                        引用了本页的其他笔记：
                      </div>
                      <div className="flex flex-wrap gap-1.5">
                        {backlinks.referencingNotes.map((rn) => (
                          <button
                            key={rn.rel}
                            type="button"
                            onClick={() => void openNote({ path: rn.rel })}
                            className="rounded-lg border border-indigo-500/30 bg-indigo-500/10 px-2.5 py-1 text-[11px] font-semibold text-indigo-700 hover:bg-indigo-500/20 dark:text-indigo-300"
                          >
                            ↗ {rn.title}
                          </button>
                        ))}
                      </div>
                    </div>
                  )}
                </div>
              )}

              {/* Bottom Prev/Next sequential navigation bar */}
              {(prevFile || nextFile) && (
                <div
                  data-testid="note-prev-next-bar"
                  className="grid grid-cols-1 gap-2.5 pt-1 sm:grid-cols-2"
                >
                  {prevFile ? (
                    <button
                      type="button"
                      onClick={() => void openNote({ path: prevFile.rel })}
                      className="flex items-center gap-2.5 rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-panel)] p-3.5 text-left transition-colors hover:border-indigo-500 active:scale-[0.99]"
                    >
                      <ChevronLeft className="h-4 w-4 shrink-0 text-indigo-600 dark:text-indigo-300" />
                      <div className="min-w-0 flex-1">
                        <div className="text-[10px] font-bold text-[var(--text-secondary)]">
                          上一篇（Alt + ←）
                        </div>
                        <div className="truncate text-xs font-extrabold">{prevFile.name}</div>
                      </div>
                    </button>
                  ) : (
                    <div />
                  )}

                  {nextFile && (
                    <button
                      type="button"
                      onClick={() => void openNote({ path: nextFile.rel })}
                      className="flex items-center justify-end gap-2.5 rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-panel)] p-3.5 text-right transition-colors hover:border-indigo-500 active:scale-[0.99]"
                    >
                      <div className="min-w-0 flex-1">
                        <div className="text-[10px] font-bold text-[var(--text-secondary)]">
                          下一篇（Alt + →）
                        </div>
                        <div className="truncate text-xs font-extrabold">{nextFile.name}</div>
                      </div>
                      <ChevronRight className="h-4 w-4 shrink-0 text-indigo-600 dark:text-indigo-300" />
                    </button>
                  )}
                </div>
              )}
            </div>
          ) : (
            <div className="p-8 text-center text-xs text-[var(--text-secondary)]">
              <Eye className="mx-auto mb-2 h-6 w-6 opacity-40" />
              从左侧目录选择笔记即可阅读、遮罩默写或手写批注
            </div>
          )}

          {showScrollTop && !editing && (
            <button
              type="button"
              onClick={() => docScrollRef.current?.scrollTo({ top: 0, behavior: 'smooth' })}
              title="回到顶部"
              className="fixed bottom-6 right-6 z-30 inline-flex items-center gap-1 rounded-full border border-[var(--border-subtle)] bg-[var(--bg-panel)]/95 px-3 py-2 text-xs font-bold shadow-lg backdrop-blur-xs hover:border-indigo-500"
            >
              <ArrowUp className="h-3.5 w-3.5 text-indigo-600 dark:text-indigo-300" />
              <span>顶部</span>
            </button>
          )}
        </div>
      </section>

      {/* Right Note AI Assistant Drawer */}
      {showNoteAi && activeNote?.rel && (
        <aside className="flex w-96 max-w-[44vw] shrink-0 flex-col border-l border-[var(--border-subtle)] bg-[var(--bg-panel)]">
          <div className="flex items-center justify-between border-b border-[var(--border-subtle)] px-3.5 py-2.5 text-xs font-extrabold">
            <span className="inline-flex items-center gap-1.5">
              <Bot className="h-4 w-4 text-indigo-600 dark:text-indigo-300" />
              <span>AI 笔记助教</span>
            </span>
            <div className="flex items-center gap-1.5">
              {noteAiBusy && (
                <button
                  type="button"
                  onClick={() => {
                    noteAiAbortRef.current?.abort();
                    setNoteAiBusy(false);
                  }}
                  className="inline-flex items-center gap-1 rounded-lg bg-rose-600 px-2 py-0.5 text-[10px] font-bold text-white"
                >
                  <Square className="h-2.5 w-2.5" /> 停止
                </button>
              )}
              <button
                type="button"
                onClick={() => setShowNoteAi(false)}
                className="rounded-lg p-1 hover:bg-stone-500/15"
              >
                <X className="h-3.5 w-3.5" />
              </button>
            </div>
          </div>

          <div className="flex flex-wrap gap-1.5 border-b border-[var(--border-subtle)] bg-[var(--bg-card)]/60 p-2.5 text-[11px]">
            <button
              type="button"
              disabled={noteAiBusy}
              onClick={() => void runNoteAi({ action: 'summary', label: '📋 总结本页重点' })}
              className="rounded-lg bg-[var(--bg-panel)] px-2.5 py-1 font-semibold hover:bg-indigo-500/15 disabled:opacity-50"
            >
              📋 总结重点
            </button>
            <button
              type="button"
              disabled={noteAiBusy}
              onClick={() => void runNoteAi({ action: 'explain', label: '🧠 讲清难点推导' })}
              className="rounded-lg bg-[var(--bg-panel)] px-2.5 py-1 font-semibold hover:bg-indigo-500/15 disabled:opacity-50"
            >
              🧠 讲清难点
            </button>
            <button
              type="button"
              disabled={noteAiBusy}
              onClick={() => void runNoteAi({ action: 'quiz', label: '📝 出 3 道自测题' })}
              className="rounded-lg bg-[var(--bg-panel)] px-2.5 py-1 font-semibold hover:bg-indigo-500/15 disabled:opacity-50"
            >
              📝 出自测题
            </button>
          </div>

          <div className="ipad-scroll flex-1 space-y-2.5 p-3 text-xs">
            {noteAiMessages.length === 0 && !noteAiStreaming ? (
              <div className="p-4 text-center text-[11px] text-[var(--text-secondary)]">
                点上方快捷指令或直接提问，AI 会基于当前笔记用 KaTeX 公式为你推导拆解。
              </div>
            ) : (
              <>
                {noteAiMessages.map((m, idx) => (
                  <div
                    key={idx}
                    className={`rounded-xl px-3 py-2 ${
                      m.role === 'user'
                        ? 'ml-6 bg-indigo-600/12 font-semibold'
                        : 'border border-[var(--border-subtle)] bg-[var(--bg-card)]/40'
                    }`}
                  >
                    {m.role === 'user' ? (
                      m.content
                    ) : (
                      <VaultMarkdownRenderer
                        markdown={m.content}
                        onNavigateLink={(target) => void openNote({ link: target })}
                      />
                    )}
                  </div>
                ))}
                {noteAiStreaming && (
                  <div className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-card)]/40 px-3 py-2">
                    <VaultMarkdownRenderer
                      markdown={noteAiStreaming}
                      onNavigateLink={(target) => void openNote({ link: target })}
                    />
                  </div>
                )}
              </>
            )}
          </div>

          <div className="flex items-center gap-1.5 border-t border-[var(--border-subtle)] p-2.5">
            <input
              type="text"
              value={noteAiInput}
              onChange={(e) => setNoteAiInput(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === 'Enter' && !e.shiftKey && noteAiInput.trim()) {
                  e.preventDefault();
                  const q = noteAiInput.trim();
                  setNoteAiInput('');
                  void runNoteAi({ action: 'chat', label: q, question: q });
                }
              }}
              placeholder="针对本页笔记提问…"
              className="flex-1 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-card)] px-2.5 py-1.5 text-xs outline-none focus:border-indigo-500"
            />
            <button
              type="button"
              disabled={noteAiBusy || !noteAiInput.trim()}
              onClick={() => {
                const q = noteAiInput.trim();
                setNoteAiInput('');
                void runNoteAi({ action: 'chat', label: q, question: q });
              }}
              className="rounded-xl bg-indigo-600 p-2 text-white disabled:opacity-40"
            >
              <Send className="h-3.5 w-3.5" />
            </button>
          </div>
        </aside>
      )}

      {inkConfig.enabled && (
        <FloatingInkDock
          inkConfig={inkConfig}
          canUndo={inkUndoStack.length > 0}
          onChangeInk={setInkConfig}
          onUndo={() => void handleUndoInk()}
        />
      )}

      {zoomImg && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/82 p-4"
          onClick={() => setZoomImg(null)}
        >
          <div className="relative max-w-5xl" onClick={(e) => e.stopPropagation()}>
            <button
              type="button"
              onClick={() => setZoomImg(null)}
              className="absolute -top-3 -right-3 flex h-8 w-8 items-center justify-center rounded-full bg-white text-black shadow"
            >
              <X className="h-4 w-4" />
            </button>
            <img src={zoomImg.src} alt={zoomImg.alt || ''} className="max-h-[88vh] rounded-xl bg-white p-1" />
          </div>
        </div>
      )}

      {showFlashcards && activeNote?.content !== undefined && (
        <NoteFlashcardModal
          title={activeNote.title || '本页笔记'}
          markdown={activeNote.content}
          onClose={() => setShowFlashcards(false)}
        />
      )}

      {showCreateModal && (
        <CreateVaultItemModal
          defaultSubject={subject}
          onClose={() => setShowCreateModal(false)}
          onCreatedNote={(rel) => {
            setShowCreateModal(false);
            showToast('✅ 新笔记已保存至知识库');
            void fetchVaultTree(subject, pathPrefix).then(setTree);
            void openNote({ path: rel });
          }}
          onCreatedQuestion={(id) => {
            setShowCreateModal(false);
            showToast(`✅ 题卡 ${id} 已入库，可在做题模式刷新查看`);
          }}
        />
      )}

      {toast && (
        <div className="fixed bottom-6 left-1/2 z-50 -translate-x-1/2 rounded-full bg-stone-900/92 px-4 py-2 text-xs font-semibold text-white shadow-lg">
          {toast}
        </div>
      )}
    </div>
  );
};
