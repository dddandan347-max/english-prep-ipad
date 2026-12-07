import React, { useEffect, useMemo, useRef, useState } from 'react';
import { useLiveQuery } from 'dexie-react-hooks';
import { BookOpen, FileText, Search, Terminal, Tv, X } from 'lucide-react';
import { db } from '@/db/database';
import { BUILTIN_GRAMMAR_TOPICS } from '@/services/grammarNotes';
import { loadAllPrebuiltVideoCourses, type VideoCourse } from '@/services/videoCourseService';
import { searchVault, type VaultSearchHit, type VaultSubject } from '@/services/vaultService';
import type { ExamPaper } from '@/types/exam';

export interface CommandPaletteAction {
  id: string;
  title: string;
  subtitle?: string;
  icon?: string;
  keywords: string[];
  run: () => void;
}

interface QuickSearchModalProps {
  papers: ExamPaper[];
  commands?: CommandPaletteAction[];
  onOpenPaper: (paperId: string) => void;
  onOpenGrammar: (topicId: string) => void;
  onOpenVideo: (bvid: string, page: number) => void;
  onOpenWord: (lemma: string) => void;
  onOpenVaultNote?: (rel: string, subject: VaultSubject) => void;
  onClose: () => void;
}

type SearchHit =
  | { kind: 'command'; id: string; title: string; sub: string; icon?: string; action: CommandPaletteAction }
  | { kind: 'paper'; id: string; title: string; sub: string; paperId: string }
  | { kind: 'video'; id: string; title: string; sub: string; bvid: string; page: number }
  | { kind: 'grammar'; id: string; title: string; sub: string; topicId: string }
  | { kind: 'word'; id: string; title: string; sub: string; lemma: string }
  | { kind: 'vault'; id: string; title: string; sub: string; rel: string; subject: VaultSubject };

export const QuickSearchModal: React.FC<QuickSearchModalProps> = ({
  papers,
  commands = [],
  onOpenPaper,
  onOpenGrammar,
  onOpenVideo,
  onOpenWord,
  onOpenVaultNote,
  onClose,
}) => {
  const [query, setQuery] = useState('');
  const [activeIdx, setActiveIdx] = useState(0);
  const [videoCourses, setVideoCourses] = useState<VideoCourse[]>([]);
  const [vaultHits, setVaultHits] = useState<VaultSearchHit[]>([]);
  const inputRef = useRef<HTMLInputElement | null>(null);

  const wordNotes = useLiveQuery(() => db.wordNotes.toArray(), [], []);

  useEffect(() => {
    inputRef.current?.focus();
    void loadAllPrebuiltVideoCourses().then(setVideoCourses);
  }, []);

  useEffect(() => {
    const raw = query.trim();
    if (raw.startsWith('>') || raw.length < 2) {
      setVaultHits([]);
      return;
    }
    const timer = window.setTimeout(() => {
      void searchVault(raw, 'all', 10).then(setVaultHits);
    }, 180);
    return () => window.clearTimeout(timer);
  }, [query]);

  const hits: SearchHit[] = useMemo(() => {
    const rawTrimmed = query.trim();
    const isCommandMode = rawTrimmed.startsWith('>');
    const q = (isCommandMode ? rawTrimmed.slice(1).trim() : rawTrimmed).toLowerCase();
    const out: SearchHit[] = [];

    for (const cmd of commands) {
      const hay = `${cmd.title} ${cmd.subtitle || ''} ${cmd.keywords.join(' ')}`.toLowerCase();
      if (isCommandMode ? !q || hay.includes(q) : q.length > 0 && hay.includes(q)) {
        out.push({
          kind: 'command',
          id: `cmd:${cmd.id}`,
          title: cmd.title,
          sub: cmd.subtitle || '快捷命令',
          icon: cmd.icon,
          action: cmd,
        });
      }
      if (!isCommandMode && out.length >= 5) break;
    }

    if (isCommandMode) {
      return out.slice(0, 24);
    }

    for (const p of papers) {
      const text = `${p.title} ${p.year} ${p.category}`.toLowerCase();
      if (!q || text.includes(q)) {
        out.push({
          kind: 'paper',
          id: `paper:${p.id}`,
          title: p.title,
          sub: `${p.year} · ${p.sections.length} 部分`,
          paperId: p.id,
        });
      }
      if (out.length >= 16) break;
    }

    for (const c of videoCourses) {
      for (const ep of c.episodes) {
        const text = `${c.title} p${ep.page} ${ep.title}`.toLowerCase();
        if (!q || text.includes(q)) {
          out.push({
            kind: 'video',
            id: `video:${c.bvid}:${ep.page}`,
            title: `P${ep.page} · ${ep.title}`,
            sub: `外刊视频 · ${c.bvid}`,
            bvid: c.bvid,
            page: ep.page,
          });
        }
        if (out.length >= 24) break;
      }
    }

    for (const g of BUILTIN_GRAMMAR_TOPICS) {
      const text = `${g.title} ${g.category}`.toLowerCase();
      if (!q || text.includes(q)) {
        out.push({
          kind: 'grammar',
          id: `grammar:${g.id}`,
          title: g.title,
          sub: `语法专题 · ${g.category}`,
          topicId: g.id,
        });
      }
      if (out.length >= 30) break;
    }

    if (q) {
      for (const w of wordNotes || []) {
        if (w.lemma.includes(q) || (w.note || '').toLowerCase().includes(q)) {
          out.push({
            kind: 'word',
            id: `word:${w.lemma}`,
            title: w.lemma,
            sub: w.note?.slice(0, 60) || '生词档案',
            lemma: w.lemma,
          });
        }
        if (out.length >= 36) break;
      }
    }

    for (const vh of vaultHits) {
      out.push({
        kind: 'vault',
        id: `vault:${vh.rel}`,
        title: vh.title,
        sub: `知识库笔记 · ${vh.rel}`,
        rel: vh.rel,
        subject: vh.subject,
      });
    }

    return out.slice(0, 24);
  }, [query, commands, papers, videoCourses, wordNotes, vaultHits]);

  useEffect(() => {
    setActiveIdx(0);
  }, [query]);

  const activateHit = (hit: SearchHit) => {
    onClose();
    if (hit.kind === 'command') hit.action.run();
    else if (hit.kind === 'paper') onOpenPaper(hit.paperId);
    else if (hit.kind === 'video') onOpenVideo(hit.bvid, hit.page);
    else if (hit.kind === 'grammar') onOpenGrammar(hit.topicId);
    else if (hit.kind === 'vault') onOpenVaultNote?.(hit.rel, hit.subject);
    else onOpenWord(hit.lemma);
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-start justify-center bg-black/55 px-4 pt-16 backdrop-blur-xs"
      onClick={onClose}
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-xl overflow-hidden rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-panel)] shadow-2xl"
      >
        <div className="flex items-center gap-2 border-b border-[var(--border-subtle)] px-4 py-3">
          <Search className="h-4 w-4 shrink-0 text-[var(--text-secondary)]" />
          <input
            ref={inputRef}
            type="text"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === 'Escape') {
                e.preventDefault();
                onClose();
              } else if (e.key === 'ArrowDown') {
                e.preventDefault();
                setActiveIdx((i) => Math.min(hits.length - 1, i + 1));
              } else if (e.key === 'ArrowUp') {
                e.preventDefault();
                setActiveIdx((i) => Math.max(0, i - 1));
              } else if (e.key === 'Enter' && hits[activeIdx]) {
                e.preventDefault();
                activateHit(hits[activeIdx]);
              }
            }}
            placeholder="搜索真题、笔记、词汇，或输入 > 执行快捷命令（如 > 816 统计 / > 极光蓝）…"
            className="flex-1 bg-transparent text-sm outline-none"
          />
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg p-1 text-[var(--text-secondary)] hover:bg-[var(--bg-card)]"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {!query.trim() && commands.length > 0 && (
          <div className="flex flex-wrap items-center gap-1.5 border-b border-[var(--border-subtle)] bg-[var(--bg-card)]/55 px-4 py-2 text-[11px]">
            <span className="font-extrabold text-indigo-600 dark:text-indigo-300">
              ⚡ 快捷命令（输入 &gt; 展开全部）：
            </span>
            {commands.slice(0, 6).map((cmd) => (
              <button
                key={cmd.id}
                type="button"
                onClick={() => {
                  onClose();
                  cmd.run();
                }}
                className="rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-panel)] px-2 py-0.5 font-semibold hover:border-indigo-500"
              >
                {cmd.icon ? `${cmd.icon} ` : ''}{cmd.title.replace(/^>\s*/, '')}
              </button>
            ))}
          </div>
        )}

        <div className="ipad-scroll max-h-[60vh] divide-y divide-[var(--border-subtle)]">
          {hits.length === 0 ? (
            <div className="p-6 text-center text-xs text-[var(--text-secondary)]">
              没有匹配的结果，换个关键词试试
            </div>
          ) : (
            hits.map((hit, idx) => (
              <button
                key={hit.id}
                type="button"
                onClick={() => activateHit(hit)}
                className={`flex w-full items-center gap-3 px-4 py-2.5 text-left text-xs transition-colors ${
                  idx === activeIdx ? 'bg-indigo-600/12' : 'hover:bg-[var(--bg-card)]'
                }`}
              >
                <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg bg-[var(--bg-card)] text-indigo-600 dark:text-indigo-300">
                  {hit.kind === 'command' ? (
                    hit.icon ? <span className="text-sm leading-none">{hit.icon}</span> : <Terminal className="h-3.5 w-3.5" />
                  ) : hit.kind === 'paper' ? (
                    <FileText className="h-3.5 w-3.5" />
                  ) : hit.kind === 'video' ? (
                    <Tv className="h-3.5 w-3.5" />
                  ) : (
                    <BookOpen className="h-3.5 w-3.5" />
                  )}
                </span>
                <div className="min-w-0 flex-1">
                  <div className="flex items-center gap-1.5">
                    <span className="truncate font-bold">{hit.title}</span>
                    {hit.kind === 'command' && (
                      <span className="shrink-0 rounded bg-indigo-500/15 px-1.5 py-0.2 text-[9px] font-extrabold text-indigo-700 dark:text-indigo-300">
                        命令
                      </span>
                    )}
                  </div>
                  <div className="truncate text-[11px] text-[var(--text-secondary)]">{hit.sub}</div>
                </div>
              </button>
            ))
          )}
        </div>
      </div>
    </div>
  );
};
