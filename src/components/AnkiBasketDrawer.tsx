import React, { useState } from 'react';
import { useLiveQuery } from 'dexie-react-hooks';
import { X, PackageCheck, ExternalLink, Trash2, Layers } from 'lucide-react';
import { db } from '@/db/database';
import { exportBatchApkg, sendSingleCardViaAnkiUrlScheme } from '@/services/ankiService';

interface AnkiBasketDrawerProps {
  onClose: () => void;
}

export const AnkiBasketDrawer: React.FC<AnkiBasketDrawerProps> = ({ onClose }) => {
  const allItems = useLiveQuery(
    () => db.ankiQueue.orderBy('createdAt').reverse().toArray(),
    [],
    []
  );

  const [filterMode, setFilterMode] = useState<'unexported' | 'all'>('unexported');
  const [exporting, setExporting] = useState(false);
  const [statusMsg, setStatusMsg] = useState<string | null>(null);

  const displayed = (allItems || []).filter((it) =>
    filterMode === 'unexported' ? !it.exportedToAnki : true
  );

  const handleBatchExport = async () => {
    if (displayed.length === 0) return;
    setExporting(true);
    setStatusMsg(null);
    try {
      const res = await exportBatchApkg(displayed);
      setStatusMsg(`✅ 成功生成 ${res.filename}（共 ${res.count} 张卡），在分享菜单点「Anki」即可一键入库！`);
    } catch (err) {
      setStatusMsg(err instanceof Error ? err.message : '生成 .apkg 失败');
    } finally {
      setExporting(false);
    }
  };

  return (
    <div
      onClick={onClose}
      className="fixed inset-0 z-50 flex justify-end bg-black/35 backdrop-blur-[2px]"
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="flex h-full w-full max-w-xl flex-col border-l border-[var(--border-subtle)] bg-[var(--bg-panel)] text-[var(--text-primary)] shadow-2xl"
      >
        <div className="flex items-center justify-between border-b border-[var(--border-subtle)] bg-[var(--bg-card)] px-5 py-4">
          <div className="flex items-center gap-2">
            <Layers className="h-5 w-5 text-blue-600" />
            <div>
              <h3 className="text-base font-extrabold">Anki 双模制卡篮</h3>
              <p className="text-xs text-[var(--text-secondary)]">
                支持单张 URL Scheme 秒跳回 · 或批量打包生成标准 .apkg 牌组
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="rounded-xl p-1.5 text-[var(--text-secondary)] hover:bg-stone-500/15"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <div className="flex items-center justify-between border-b border-[var(--border-subtle)] px-5 py-2.5 text-xs">
          <div className="flex gap-1.5">
            <button
              type="button"
              onClick={() => setFilterMode('unexported')}
              className={`rounded-lg px-3 py-1 font-semibold ${
                filterMode === 'unexported'
                  ? 'bg-blue-600 text-white'
                  : 'bg-[var(--bg-card)] text-[var(--text-secondary)]'
              }`}
            >
              待导出 ({(allItems || []).filter((i) => !i.exportedToAnki).length})
            </button>
            <button
              type="button"
              onClick={() => setFilterMode('all')}
              className={`rounded-lg px-3 py-1 font-semibold ${
                filterMode === 'all'
                  ? 'bg-blue-600 text-white'
                  : 'bg-[var(--bg-card)] text-[var(--text-secondary)]'
              }`}
            >
              全部历史 ({allItems?.length || 0})
            </button>
          </div>

          <button
            type="button"
            disabled={displayed.length === 0 || exporting}
            onClick={() => void handleBatchExport()}
            className="inline-flex items-center gap-1.5 rounded-xl bg-emerald-600 px-3.5 py-1.5 font-bold text-white shadow-xs hover:bg-emerald-700 disabled:opacity-45"
          >
            <PackageCheck className="h-4 w-4" />
            <span>{exporting ? '打包中…' : `一键导出 ${displayed.length} 张 (.apkg)`}</span>
          </button>
        </div>

        {statusMsg && (
          <div className="border-b border-emerald-500/30 bg-emerald-500/10 px-5 py-2.5 text-xs font-medium text-emerald-800 dark:text-emerald-300">
            {statusMsg}
          </div>
        )}

        <div className="ipad-scroll flex-1 space-y-3 p-5">
          {displayed.length === 0 ? (
            <div className="py-16 text-center text-sm text-[var(--text-secondary)]">
              制卡篮暂无卡片。精读时点击任意生词或长难句即可加入！
            </div>
          ) : (
            displayed.map((item) => (
              <div
                key={item.id}
                className="rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-card)] p-3.5 text-xs space-y-2"
              >
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <span
                      className={`mr-2 inline-block rounded px-2 py-0.5 font-bold ${
                        item.kind === 'vocab_context'
                          ? 'bg-blue-500/15 text-blue-700 dark:text-blue-300'
                          : item.kind === 'synonym_pair'
                          ? 'bg-emerald-500/15 text-emerald-700 dark:text-emerald-300'
                          : 'bg-indigo-500/15 text-indigo-700 dark:text-indigo-300'
                      }`}
                    >
                      {item.kind === 'vocab_context'
                        ? '📖 语境词汇卡'
                        : item.kind === 'synonym_pair'
                        ? '🔄 同义替换卡'
                        : '🔬 长难句拆解卡'}
                    </span>
                    <span className="text-[var(--text-secondary)]">{item.deckName}</span>
                  </div>

                  <div className="flex items-center gap-1.5">
                    <button
                      type="button"
                      onClick={() => void sendSingleCardViaAnkiUrlScheme(item)}
                      className="inline-flex items-center gap-1 rounded-lg bg-blue-600 px-2.5 py-1 font-semibold text-white"
                    >
                      <ExternalLink className="h-3 w-3" /> 秒送Anki
                    </button>
                    <button
                      type="button"
                      onClick={() => void db.ankiQueue.delete(item.id)}
                      className="rounded-lg p-1 text-red-500 hover:bg-red-500/10"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  </div>
                </div>

                {item.kind === 'vocab_context' ? (
                  <>
                    <div className="text-base font-extrabold">
                      {item.lemma}{' '}
                      <span className="text-xs font-normal text-[var(--text-secondary)]">
                        {item.phonetic}
                      </span>
                      {item.isPolysemy && (
                        <span className="ml-2 rounded bg-red-500/15 px-1.5 py-0.5 text-[11px] font-bold text-red-600">
                          ⚠️ 熟词僻义
                        </span>
                      )}
                    </div>
                    <div className="italic text-[var(--text-secondary)]">{item.contextSentence}</div>
                    <div className="font-semibold text-amber-700 dark:text-amber-300">
                      🎯 {item.contextMeaning}
                    </div>
                  </>
                ) : item.kind === 'synonym_pair' ? (
                  <>
                    <div className="font-medium leading-relaxed">{item.questionStem}</div>
                    {item.distractorTrap && (
                      <div className="text-rose-600 dark:text-rose-400">
                        ⚠️ 陷阱：{item.distractorTrap}
                      </div>
                    )}
                  </>
                ) : (
                  <>
                    <div className="font-medium leading-relaxed">{item.sentence}</div>
                    <div className="font-semibold text-indigo-700 dark:text-indigo-300">
                      主干：{item.mainTrunk}
                    </div>
                  </>
                )}
              </div>
            ))
          )}
        </div>
      </div>
    </div>
  );
};
