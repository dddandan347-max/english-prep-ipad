import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useLiveQuery } from 'dexie-react-hooks';
import {
  ArrowLeft,
  ArrowUp,
  Bot,
  ChevronDown,
  ChevronRight,
  Edit3,
  ExternalLink,
  Eye,
  FileText,
  Folder,
  FolderOpen,
  ListTree,
  PanelLeftClose,
  PanelLeftOpen,
  PenTool,
  RefreshCw,
  Save,
  Search,
  Send,
  Square,
  X,
} from 'lucide-react';
import { db } from '@/db/database';
import type { InkStroke } from '@/types/ink';
import {
  fetchVaultNote,
  fetchVaultTree,
  rescanVaultIndex,
  saveVaultNote,
  searchVault,
  streamNoteAiChat,
  type VaultNoteResponse,
  type VaultSearchHit,
  type VaultSubject,
  type VaultTreeNode,
} from '@/services/vaultService';
import { extractMarkdownHeadings } from '@/services/vaultMathProtect';
import { loadPencilOnlyPreference } from '@/services/scratchpadHelpers';
import { VaultMarkdownRenderer, type MaskMode } from './VaultMarkdownRenderer';
import { InkAnchorOverlay, type ActiveInkConfig, type InkHistoryAction } from './InkAnchorOverlay';
import { FloatingInkDock } from './FloatingInkDock';

interface VaultNotesWorkspaceProps {
  subject: VaultSubject | 'all';
  initialNotePath?: string;
  initialLink?: string;
  compact?: boolean;
  onCloseDrawer?: () => void;
}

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
  initialNotePath,
  initialLink,
  compact = false,
  onCloseDrawer,
}) => {
  const [tree, setTree] = useState<VaultTreeNode[]>([]);
  const [expandedDirs, setExpandedDirs] = useState<Set<string>>(new Set());
  const [showSidebar, setShowSidebar] = useState(!compact);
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
  const [draftRaw, setDraftRaw] = useState('');
  const [saving, setSaving] = useState(false);
  const [toast, setToast] = useState<string | null>(null);
  const [zoomImg, setZoomImg] = useState<{ src: string; alt?: string } | null>(null);
  const docScrollRef = useRef<HTMLDivElement | null>(null);
  const [showToc, setShowToc] = useState(false);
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

  const showToast = (msg: string) => {
    setToast(msg);
    window.setTimeout(() => setToast((cur) => (cur === msg ? null : cur)), 2800);
  };

  const openNote = useCallback(
    async (opts: { path?: string; link?: string }, pushHistory = true) => {
      setLoading(true);
      setErrorMsg(null);
      setEditing(false);
      setShowToc(false);
      noteAiAbortRef.current?.abort();
      setNoteAiBusy(false);
      setNoteAiMessages([]);
      setNoteAiStreaming('');
      try {
        const res = await fetchVaultNote(opts);
        if (pushHistory && activeNote?.rel && res.rel && activeNote.rel !== res.rel) {
          setHistory((prev) => [...prev.slice(-19), activeNote.rel!]);
        }
        setActiveNote(res);
        setDraftRaw(res.raw || '');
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
    [activeNote?.rel]
  );

  // Load tree when subject changes
  useEffect(() => {
    let cancelled = false;
    setSearchQuery('');
    setSearchHits(null);
    void fetchVaultTree(subject)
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
  }, [subject, initialNotePath, initialLink]);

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
      return (
        <button
          key={node.rel}
          type="button"
          onClick={() => void openNote({ path: node.rel })}
          style={{ paddingLeft: `${depth * 12 + 22}px` }}
          className={`flex w-full items-center gap-1.5 rounded-lg py-1.5 pr-2 text-left text-xs transition-colors ${
            active
              ? 'bg-indigo-600 font-bold text-white shadow-2xs'
              : 'text-[var(--text-primary)] hover:bg-[var(--bg-card)]'
          }`}
        >
          <FileText className="h-3 w-3 shrink-0 opacity-75" />
          <span className="truncate">{node.name}</span>
        </button>
      );
    });

  const frontmatterEntries = useMemo(() => {
    if (!activeNote?.frontmatter) return [];
    return Object.entries(activeNote.frontmatter).filter(
      ([k, v]) =>
        v !== '' &&
        v !== null &&
        v !== undefined &&
        !['待评分', '图片', '答案状态'].includes(k)
    );
  }, [activeNote?.frontmatter]);

  return (
    <div className="flex h-full w-full flex-1 overflow-hidden bg-[var(--bg-app)]">
      {/* Left Directory / Search Sidebar */}
      {showSidebar && (
        <aside className="flex w-72 shrink-0 flex-col border-r border-[var(--border-subtle)] bg-[var(--bg-panel)]">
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
              title="重扫 knowledge vault 目录索引"
              onClick={() => {
                void rescanVaultIndex().then((r) => {
                  showToast(`🔄 已重扫 ${r.notes} 篇笔记`);
                  void fetchVaultTree(subject).then(setTree);
                });
              }}
              className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-card)] p-1.5 hover:bg-stone-500/15"
            >
              <RefreshCw className="h-3.5 w-3.5" />
            </button>
          </div>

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
        {/* Note Toolbar */}
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[var(--border-subtle)] bg-[var(--bg-panel)] px-4 py-2 text-xs">
          <div className="flex min-w-0 items-center gap-2">
            {!compact && (
              <button
                type="button"
                onClick={() => setShowSidebar((v) => !v)}
                className="rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-card)] p-1.5"
                title={showSidebar ? '隐藏目录' : '展开目录'}
              >
                {showSidebar ? <PanelLeftClose className="h-3.5 w-3.5" /> : <PanelLeftOpen className="h-3.5 w-3.5" />}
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
              <div className="truncate font-extrabold text-sm">
                {activeNote?.title || (loading ? '加载中…' : '选择左侧笔记')}
              </div>
              {activeNote?.rel && (
                <div className="truncate text-[10px] text-[var(--text-secondary)]">{activeNote.rel}</div>
              )}
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-1.5">
            {!editing && headings.length >= 2 && (
              <div className="relative">
                <button
                  type="button"
                  onClick={() => setShowToc((v) => !v)}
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
              <span>{inkConfig.enabled ? 'Pencil 批注中' : 'Pencil 批注'}</span>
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
              <a
                href={`obsidian://open?file=${encodeURIComponent(activeNote.rel)}`}
                className="inline-flex items-center gap-1 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-card)] px-2.5 py-1 font-semibold hover:border-indigo-500"
                title="在本地 Obsidian 中打开"
              >
                <ExternalLink className="h-3 w-3" />
                <span className="hidden sm:inline">Obsidian</span>
              </a>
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

        {/* Document Body */}
        <div ref={docScrollRef} className="ipad-scroll flex-1 p-4 sm:p-6">
          {errorMsg ? (
            <div className="mx-auto max-w-2xl rounded-2xl border border-rose-500/35 bg-rose-500/10 p-4 text-xs text-rose-700 dark:text-rose-300">
              {errorMsg}
            </div>
          ) : editing ? (
            <div className="mx-auto flex max-w-4xl flex-col gap-3">
              <textarea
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
            <div className="mx-auto max-w-4xl rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-panel)] p-5 shadow-2xs">
              {frontmatterEntries.length > 0 && (
                <div className="mb-4 flex flex-wrap gap-1.5 border-b border-[var(--border-subtle)] pb-3">
                  {frontmatterEntries.slice(0, 12).map(([k, v]) => (
                    <span
                      key={k}
                      className="rounded-lg bg-[var(--bg-card)] px-2 py-0.5 text-[10px] text-[var(--text-secondary)]"
                    >
                      <span className="font-bold">{k}:</span>{' '}
                      {Array.isArray(v) ? v.join(', ') : String(v)}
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
                onPencilToggleTool={() =>
                  setInkConfig((c) => ({ ...c, tool: c.tool === 'eraser' ? 'pen' : 'eraser' }))
                }
              >
                <VaultMarkdownRenderer
                  markdown={activeNote.content}
                  maskMode={maskMode}
                  maskGeneration={maskGen}
                  forceRevealAll={forceRevealAll}
                  onNavigateLink={(target) => void openNote({ link: target })}
                  onZoomImage={(src, alt) => setZoomImg({ src, alt })}
                />
              </InkAnchorOverlay>
            </div>
          ) : (
            <div className="p-8 text-center text-xs text-[var(--text-secondary)]">
              <Eye className="mx-auto mb-2 h-6 w-6 opacity-40" />
              从左侧目录选择笔记即可阅读、遮罩默写或手写批注
            </div>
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

      {toast && (
        <div className="fixed bottom-6 left-1/2 z-50 -translate-x-1/2 rounded-full bg-stone-900/92 px-4 py-2 text-xs font-semibold text-white shadow-lg">
          {toast}
        </div>
      )}
    </div>
  );
};
