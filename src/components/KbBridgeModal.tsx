import React, { useEffect, useState } from 'react';
import {
  BookOpen,
  Check,
  ExternalLink,
  RefreshCw,
  Search,
  Sparkles,
  UploadCloud,
  X,
} from 'lucide-react';
import {
  buildKbOpenUrl,
  fetchKbHealth,
  pushEngPrepAndSyncVault,
  searchKbNotes,
  type KbHealth,
  type KbSearchHit,
} from '@/services/kbBridgeService';

interface KbBridgeModalProps {
  onClose: () => void;
}

const PRESET_QUERIES = [
  { label: '全部英语笔记', q: 'path:英语' },
  { label: '错因台账', q: 'path:英语 错因' },
  { label: '阅读方法', q: 'path:英语 阅读' },
  { label: '作文模板', q: 'path:英语 写作' },
  { label: '翻译技巧', q: 'path:英语 翻译' },
  { label: '词汇词档', q: 'path:英语 词汇' },
];

export const KbBridgeModal: React.FC<KbBridgeModalProps> = ({ onClose }) => {
  const [health, setHealth] = useState<KbHealth | null>(null);
  const [query, setQuery] = useState('path:英语');
  const [hits, setHits] = useState<KbSearchHit[]>([]);
  const [searching, setSearching] = useState(false);
  const [searchErr, setSearchErr] = useState<string | null>(null);

  const [syncing, setSyncing] = useState(false);
  const [syncMsg, setSyncMsg] = useState<{ ok: boolean; text: string; files?: string[] } | null>(null);

  const runSearch = async (qStr: string) => {
    setSearching(true);
    setSearchErr(null);
    try {
      const res = await searchKbNotes(qStr);
      if (!res.online) {
        setSearchErr('知识库服务（8899）当前未在线');
        setHits([]);
      } else {
        setHits(res.hits);
      }
    } catch (e) {
      setSearchErr(e instanceof Error ? e.message : '检索失败');
    } finally {
      setSearching(false);
    }
  };

  useEffect(() => {
    void fetchKbHealth().then((h) => {
      setHealth(h);
      if (h.online) void runSearch('path:英语');
    });
  }, []);

  const handleSyncVault = async () => {
    setSyncing(true);
    setSyncMsg(null);
    try {
      const res = await pushEngPrepAndSyncVault();
      setSyncMsg({
        ok: true,
        text: `已写入知识库：${(res.files || []).join('、')}`,
        files: res.files,
      });
      if (health?.online) void runSearch(query);
    } catch (e) {
      setSyncMsg({
        ok: false,
        text: e instanceof Error ? e.message : '同步失败',
      });
    } finally {
      setSyncing(false);
    }
  };

  const tsHint = health?.tsHttpsUrl;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4 backdrop-blur-xs"
      onClick={onClose}
    >
      <div
        className="flex max-h-[86vh] w-full max-w-2xl flex-col overflow-hidden rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-panel)] shadow-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="flex items-center justify-between border-b border-[var(--border-subtle)] px-5 py-3.5">
          <div className="flex items-center gap-2.5">
            <BookOpen className="h-5 w-5 text-emerald-600" />
            <div>
              <div className="flex items-center gap-2">
                <h2 className="text-sm font-extrabold">知识库 ⇄ 短短英语 互联</h2>
                <span
                  className={`inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[10px] font-bold ${
                    health?.online
                      ? 'bg-emerald-500/15 text-emerald-700 dark:text-emerald-300'
                      : 'bg-stone-500/15 text-[var(--text-secondary)]'
                  }`}
                >
                  <span
                    className={`h-1.5 w-1.5 rounded-full ${
                      health?.online ? 'bg-emerald-500' : 'bg-stone-400'
                    }`}
                  />
                  {health === null ? '检测中…' : health.online ? '知识库已连接' : '知识库离线'}
                </span>
              </div>
              <p className="text-[11px] text-[var(--text-secondary)]">
                做题复盘与词档一键写入库内《英语/》笔记 · 随时查阅方法论与错因台账
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg p-1.5 hover:bg-stone-500/15"
            aria-label="关闭"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {/* Body */}
        <div className="ipad-scroll flex-1 space-y-4 p-5">
          {/* Quick Actions */}
          <div className="rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-card)] p-4 space-y-3">
            <div className="flex flex-wrap items-center gap-2">
              <a
                href={buildKbOpenUrl({}, tsHint)}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1.5 rounded-xl bg-emerald-600 px-3.5 py-2 text-xs font-bold text-white shadow-xs hover:bg-emerald-700 active:scale-95"
              >
                <ExternalLink className="h-3.5 w-3.5" />
                <span>打开知识库首页</span>
              </a>

              <a
                href={buildKbOpenUrl({ notePath: '英语/00 英语总览.md' }, tsHint)}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1.5 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-panel)] px-3 py-2 text-xs font-semibold hover:border-emerald-500 active:scale-95"
              >
                <span>📖 打开《00 英语总览》</span>
              </a>

              <a
                href={buildKbOpenUrl({ open: 'english' }, tsHint)}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1.5 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-panel)] px-3 py-2 text-xs font-semibold hover:border-blue-500 active:scale-95"
              >
                <Sparkles className="h-3.5 w-3.5 text-blue-600" />
                <span>知识库「英语工作台」</span>
              </a>
            </div>

            <div className="flex flex-wrap items-center gap-2 border-t border-[var(--border-subtle)] pt-3">
              <button
                type="button"
                disabled={syncing}
                onClick={() => void handleSyncVault()}
                className="inline-flex items-center gap-1.5 rounded-xl bg-blue-600 px-3.5 py-2 text-xs font-bold text-white shadow-xs hover:bg-blue-700 active:scale-95 disabled:opacity-60"
              >
                {syncing ? (
                  <RefreshCw className="h-3.5 w-3.5 animate-spin" />
                ) : (
                  <UploadCloud className="h-3.5 w-3.5" />
                )}
                <span>{syncing ? '正在推送并写入知识库…' : '推送刷题与词档 → 写入知识库笔记'}</span>
              </button>
              <span className="text-[11px] text-[var(--text-secondary)]">
                自动生成《00 真题刷题同步档案》与《生词与词档同步》
              </span>
            </div>

            {syncMsg && (
              <div
                className={`rounded-xl px-3 py-2 text-xs ${
                  syncMsg.ok
                    ? 'bg-emerald-500/12 text-emerald-800 dark:text-emerald-200'
                    : 'bg-rose-500/12 text-rose-700 dark:text-rose-200'
                }`}
              >
                <div className="flex items-center gap-1.5 font-semibold">
                  {syncMsg.ok && <Check className="h-3.5 w-3.5" />}
                  <span>{syncMsg.text}</span>
                </div>
                {syncMsg.files && syncMsg.files.length > 0 && (
                  <div className="mt-1.5 flex flex-wrap gap-2">
                    {syncMsg.files.map((rel) => (
                      <a
                        key={rel}
                        href={buildKbOpenUrl({ notePath: rel }, tsHint)}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex items-center gap-1 rounded-lg bg-[var(--bg-panel)] px-2.5 py-1 text-[11px] font-semibold text-emerald-700 underline-offset-2 hover:underline dark:text-emerald-300"
                      >
                        <ExternalLink className="h-3 w-3" />
                        <span>在知识库打开 {rel.split('/').pop()}</span>
                      </a>
                    ))}
                  </div>
                )}
              </div>
            )}
          </div>

          {/* Search KB Notes */}
          <div className="rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-card)] p-4 space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className="text-xs font-extrabold">🔍 速查知识库笔记</span>
              <div className="flex flex-wrap gap-1">
                {PRESET_QUERIES.map((p) => (
                  <button
                    key={p.q}
                    type="button"
                    onClick={() => {
                      setQuery(p.q);
                      void runSearch(p.q);
                    }}
                    className={`rounded-lg px-2 py-1 text-[11px] font-semibold ${
                      query === p.q
                        ? 'bg-blue-600 text-white'
                        : 'bg-[var(--bg-panel)] text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
                    }`}
                  >
                    {p.label}
                  </button>
                ))}
              </div>
            </div>

            <form
              className="flex gap-2"
              onSubmit={(e) => {
                e.preventDefault();
                void runSearch(query);
              }}
            >
              <div className="relative flex-1">
                <Search className="pointer-events-none absolute top-1/2 left-2.5 h-3.5 w-3.5 -translate-y-1/2 text-[var(--text-secondary)]" />
                <input
                  type="text"
                  value={query}
                  onChange={(e) => setQuery(e.target.value)}
                  placeholder="搜知识库标题或正文（支持 path:英语 关键词）…"
                  className="w-full rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-panel)] py-1.5 pr-3 pl-8 text-xs focus:border-blue-500 focus:outline-none"
                />
              </div>
              <button
                type="submit"
                disabled={searching}
                className="rounded-xl bg-stone-800 px-3.5 py-1.5 text-xs font-bold text-white dark:bg-white dark:text-stone-900"
              >
                {searching ? '搜索中…' : '搜库'}
              </button>
            </form>

            {searchErr ? (
              <p className="text-xs text-amber-700 dark:text-amber-300">{searchErr}</p>
            ) : hits.length === 0 ? (
              <p className="py-3 text-center text-xs text-[var(--text-secondary)]">
                {searching ? '检索中…' : '暂无匹配笔记，换个关键词试试。'}
              </p>
            ) : (
              <div className="max-h-60 space-y-1.5 overflow-y-auto pr-1">
                {hits.slice(0, 24).map((h) => (
                  <a
                    key={h.r}
                    href={buildKbOpenUrl({ notePath: h.r }, tsHint)}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="flex items-center justify-between gap-2 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-panel)] px-3 py-2 text-xs hover:border-blue-500"
                  >
                    <div className="min-w-0">
                      <div className="truncate font-bold">{h.t || h.r.split('/').pop()}</div>
                      <div className="truncate text-[10.5px] text-[var(--text-secondary)]">{h.r}</div>
                    </div>
                    <ExternalLink className="h-3.5 w-3.5 shrink-0 text-blue-600" />
                  </a>
                ))}
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};
