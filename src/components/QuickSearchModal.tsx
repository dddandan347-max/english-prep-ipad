import React, { useEffect, useMemo, useRef, useState } from 'react';
import { useLiveQuery } from 'dexie-react-hooks';
import { BookOpen, FileText, Search, Tv, X } from 'lucide-react';
import { db } from '@/db/database';
import { BUILTIN_GRAMMAR_TOPICS } from '@/services/grammarNotes';
import { loadAllPrebuiltVideoCourses, type VideoCourse } from '@/services/videoCourseService';
import { searchVault, type VaultSearchHit, type VaultSubject } from '@/services/vaultService';
import type { ExamPaper } from '@/types/exam';

interface QuickSearchModalProps {
  papers: ExamPaper[];
  onOpenPaper: (paperId: string) => void;
  onOpenGrammar: (topicId: string) => void;
  onOpenVideo: (bvid: string, page: number) => void;
  onOpenWord: (lemma: string) => void;
  onOpenVaultNote?: (rel: string, subject: VaultSubject) => void;
  onClose: () => void;
}

type SearchHit =
  | { kind: 'paper'; id: string; title: string; sub: string; paperId: string }
  | { kind: 'video'; id: string; title: string; sub: string; bvid: string; page: number }
  | { kind: 'grammar'; id: string; title: string; sub: string; topicId: string }
  | { kind: 'word'; id: string; title: string; sub: string; lemma: string }
  | { kind: 'vault'; id: string; title: string; sub: string; rel: string; subject: VaultSubject };

export const QuickSearchModal: React.FC<QuickSearchModalProps> = ({
  papers,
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
    const q = query.trim();
    if (q.length < 2) {
      setVaultHits([]);
      return;
    }
    const timer = window.setTimeout(() => {
      void searchVault(q, 'all', 10).then(setVaultHits);
    }, 180);
    return () => window.clearTimeout(timer);
  }, [query]);

  const hits: SearchHit[] = useMemo(() => {
    const q = query.trim().toLowerCase();
    const out: SearchHit[] = [];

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
  }, [query, papers, videoCourses, wordNotes, vaultHits]);

  useEffect(() => {
    setActiveIdx(0);
  }, [query]);

  const activateHit = (hit: SearchHit) => {
    onClose();
    if (hit.kind === 'paper') onOpenPaper(hit.paperId);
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
            placeholder="搜索真题年份、外刊视频集数、语法专题或生词 (Esc 关闭)…"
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
                  {hit.kind === 'paper' ? (
                    <FileText className="h-3.5 w-3.5" />
                  ) : hit.kind === 'video' ? (
                    <Tv className="h-3.5 w-3.5" />
                  ) : (
                    <BookOpen className="h-3.5 w-3.5" />
                  )}
                </span>
                <div className="min-w-0 flex-1">
                  <div className="truncate font-bold">{hit.title}</div>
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
