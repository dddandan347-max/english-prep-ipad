import React, { useEffect, useState } from 'react';
import { Microscope, X, BookmarkPlus, ExternalLink, Check, RefreshCw, BookMarked } from 'lucide-react';
import { analyzeSentenceXray } from '@/services/deepseekService';
import { exportSingleCardApkg, sendSingleCardViaAnkiUrlScheme } from '@/services/ankiService';
import { findMatchingGrammarTopics } from '@/services/grammarNotes';
import { db, getAppSettings } from '@/db/database';
import { GrammarNoteModal } from './GrammarNoteModal';
import type { SentenceXrayAnalysis } from '@/types/vocab';
import type { AnkiQueueItem } from '@/types/anki';

interface SentenceXrayModalProps {
  sentence: string;
  sourceLabel: string;
  sectionId?: string;
  onClose: () => void;
}

const ROLE_COLOR_CLASSES: Record<string, string> = {
  blue: 'border-blue-500/50 bg-blue-500/15 text-blue-900 dark:text-blue-200',
  amber: 'border-amber-500/50 bg-amber-500/15 text-amber-900 dark:text-amber-200',
  emerald: 'border-emerald-500/50 bg-emerald-500/15 text-emerald-900 dark:text-emerald-200',
  purple: 'border-purple-500/50 bg-purple-500/15 text-purple-900 dark:text-purple-200',
  rose: 'border-rose-500/50 bg-rose-500/15 text-rose-900 dark:text-rose-200',
};

export const SentenceXrayModal: React.FC<SentenceXrayModalProps> = ({
  sentence,
  sourceLabel,
  sectionId,
  onClose,
}) => {
  const [data, setData] = useState<SentenceXrayAnalysis | null>(null);
  const [loading, setLoading] = useState<boolean>(true);
  const [error, setError] = useState<string | null>(null);
  const [addedBasket, setAddedBasket] = useState<boolean>(false);
  const [activeGrammarRole, setActiveGrammarRole] = useState<string | null>(null);

  const load = React.useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await analyzeSentenceXray(sentence, sourceLabel, sectionId);
      setData(res);
    } catch (err) {
      setError(err instanceof Error ? err.message : '长难句拆解请求失败');
    } finally {
      setLoading(false);
    }
  }, [sentence, sourceLabel, sectionId]);

  useEffect(() => {
    void load();
  }, [load]);

  const toAnkiItem = async (): Promise<AnkiQueueItem> => {
    const settings = await getAppSettings();
    const clausesHtml = (data?.clauses || [])
      .map(
        (c) =>
          `<div style="margin:5px 0;padding:6px 10px;border-left:3px solid #6366f1;background:rgba(99,102,241,0.08);border-radius:4px;"><b>[${c.role}]</b> ${c.segment}<br/><span style="font-size:13px;color:#6b7280;">${c.explanation}</span></div>`
      )
      .join('');
    const keyPhrasesHtml = (data?.keyPhrases || [])
      .map((k) => `<span style="margin-right:10px;"><b>${k.phrase}</b>: ${k.meaning}</span>`)
      .join(' · ');

    return {
      id: `anki_sent_${Date.now()}`,
      kind: 'sentence_xray',
      deckName: settings.ankiKaoyanSentenceDeck || '考研英语一::长难句与翻译',
      tags: [sourceLabel.replace(/\s+/g, '_').replace(/·/g, ''), '长难句拆解'],
      sentence,
      mainTrunk: data?.mainTrunk || '',
      clausesHtml,
      translation: data?.translation || '',
      keyPhrasesHtml,
      sourceLabel,
      exportedToAnki: false,
      createdAt: Date.now(),
    };
  };

  const matchedGrammarTopics = data
    ? findMatchingGrammarTopics(
        `${(data.clauses || []).map((c) => `${c.role} ${c.explanation}`).join(' ')}`
      )
    : [];

  return (
    <div
      onClick={onClose}
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4 backdrop-blur-[2px]"
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="flex max-h-[88vh] w-full max-w-3xl flex-col overflow-hidden rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-panel)] text-[var(--text-primary)] shadow-2xl"
      >
        <div className="flex items-center justify-between border-b border-[var(--border-subtle)] bg-[var(--bg-card)] px-5 py-3.5">
          <div className="flex items-center gap-2">
            <Microscope className="h-5 w-5 text-indigo-600" />
            <h3 className="text-lg font-bold">长难句拆解 · 主干与语法</h3>
            <span className="rounded-full bg-indigo-500/15 px-2.5 py-0.5 text-xs font-semibold text-indigo-700 dark:text-indigo-300">
              {sourceLabel}
            </span>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="rounded-xl p-1.5 text-[var(--text-secondary)] hover:bg-stone-500/15"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <div className="ipad-scroll flex-1 space-y-4 px-5 py-4">
          <div className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-card)] p-3.5 text-base leading-relaxed font-medium">
            {sentence}
          </div>

          {loading ? (
            <div className="space-y-3 py-6 text-center text-sm text-[var(--text-secondary)]">
              <div className="mx-auto h-7 w-7 animate-spin rounded-full border-2 border-indigo-600 border-t-transparent" />
              <p>DeepSeek 正在切分主谓宾核心主干与从句修饰层级…</p>
            </div>
          ) : error ? (
            <div className="rounded-xl border border-red-400/40 bg-red-500/10 p-4 text-sm text-red-600">
              <p>{error}</p>
              <button
                type="button"
                onClick={() => void load()}
                className="mt-2 inline-flex items-center gap-1 rounded-lg bg-red-600 px-3 py-1.5 text-xs font-semibold text-white"
              >
                <RefreshCw className="h-3.5 w-3.5" /> 重新分析
              </button>
            </div>
          ) : (
            data && (
              <>
                {matchedGrammarTopics.length > 0 && (
                  <div className="flex flex-wrap items-center gap-1.5">
                    <span className="inline-flex items-center gap-1 text-[11px] font-bold text-[var(--text-secondary)]">
                      <BookMarked className="h-3.5 w-3.5 text-indigo-600" />
                      本句涉及语法（点开看笔记）：
                    </span>
                    {matchedGrammarTopics.map((g) => (
                      <button
                        key={g.id}
                        type="button"
                        onClick={() => setActiveGrammarRole(g.id)}
                        className="rounded-full bg-indigo-500/15 px-2.5 py-0.5 text-[11px] font-bold text-indigo-700 underline decoration-indigo-400/50 decoration-dotted underline-offset-2 hover:bg-indigo-500/25 dark:text-indigo-300"
                      >
                        #{g.shortTag}
                      </button>
                    ))}
                  </div>
                )}

                <div className="rounded-xl border border-blue-500/30 bg-blue-500/10 p-3.5">
                  <div className="text-xs font-bold text-blue-700 uppercase dark:text-blue-300">
                    🎯 句子核心主干 (Main Trunk)
                  </div>
                  <div className="mt-1 text-base font-bold">{data.mainTrunk}</div>
                </div>

                <div className="space-y-2">
                  <div className="text-xs font-bold text-[var(--text-secondary)] uppercase">
                    🧩 语法层级色块拆解（点成分标签看语法笔记）
                  </div>
                  <div className="space-y-2">
                    {data.clauses.map((c, idx) => {
                      const cls = ROLE_COLOR_CLASSES[c.color] || ROLE_COLOR_CLASSES.blue;
                      return (
                        <div key={idx} className={`rounded-xl border-l-4 p-3 ${cls}`}>
                          <div className="flex flex-wrap items-center gap-2">
                            <button
                              type="button"
                              title={`点击查看「${c.role}」语法笔记`}
                              onClick={() => setActiveGrammarRole(c.role)}
                              className="rounded bg-white/75 px-2 py-0.5 text-xs font-bold text-stone-900 underline decoration-indigo-500/60 decoration-dotted underline-offset-2 shadow-2xs hover:bg-white dark:bg-black/35 dark:text-stone-100"
                            >
                              {c.role}
                            </button>
                            <span className="font-semibold">{c.segment}</span>
                          </div>
                          <div className="mt-1 text-xs opacity-85">{c.explanation}</div>
                        </div>
                      );
                    })}
                  </div>
                </div>

                <div className="rounded-xl border border-emerald-500/30 bg-emerald-500/10 p-3.5 space-y-1.5">
                  <div className="text-xs font-bold text-emerald-700 uppercase dark:text-emerald-300">
                    ✅ 考研英一采分标准顺译
                  </div>
                  <div className="text-sm font-semibold leading-relaxed">{data.translation}</div>
                  {data.literalTranslation && (
                    <div className="text-xs text-[var(--text-secondary)]">
                      直译对照：{data.literalTranslation}
                    </div>
                  )}
                </div>

                {data.keyPhrases?.length > 0 && (
                  <div className="flex flex-wrap gap-2">
                    {data.keyPhrases.map((kp, i) => (
                      <span
                        key={i}
                        className="rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-card)] px-2.5 py-1 text-xs"
                      >
                        <b>{kp.phrase}</b>：{kp.meaning}
                      </span>
                    ))}
                  </div>
                )}
              </>
            )
          )}
        </div>

        {data && (
          <div className="flex flex-wrap items-center justify-end gap-2 border-t border-[var(--border-subtle)] bg-[var(--bg-card)] px-5 py-3">
            <button
              type="button"
              disabled={addedBasket}
              onClick={async () => {
                const item = await toAnkiItem();
                await db.ankiQueue.put(item);
                setAddedBasket(true);
              }}
              className="inline-flex items-center gap-1.5 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-panel)] px-3 py-2 text-xs font-semibold active:scale-95 disabled:opacity-60"
            >
              {addedBasket ? (
                <>
                  <Check className="h-4 w-4 text-emerald-600" />
                  <span>已入 .apkg 长难句篮</span>
                </>
              ) : (
                <>
                  <BookmarkPlus className="h-4 w-4 text-indigo-600" />
                  <span>加入 .apkg 批量篮</span>
                </>
              )}
            </button>

            <button
              type="button"
              title="自动建好牌组与模板，推荐首次使用"
              onClick={async () => {
                const item = await toAnkiItem();
                await exportSingleCardApkg(item);
                setAddedBasket(true);
              }}
              className="inline-flex items-center gap-1.5 rounded-xl bg-emerald-600 px-3.5 py-2 text-xs font-bold text-white shadow-sm hover:bg-emerald-700 active:scale-95"
            >
              <span>导入 Anki (.apkg 自动建牌组)</span>
            </button>

            <button
              type="button"
              title="需先在 Anki 里建好同名牌组（可先导出一次 .apkg）"
              onClick={async () => {
                const item = await toAnkiItem();
                await sendSingleCardViaAnkiUrlScheme(item);
              }}
              className="inline-flex items-center gap-1.5 rounded-xl bg-indigo-600 px-3.5 py-2 text-xs font-bold text-white shadow-sm hover:bg-indigo-700 active:scale-95"
            >
              <ExternalLink className="h-4 w-4" />
              <span>URL 秒送</span>
            </button>
          </div>
        )}
      </div>

      {activeGrammarRole && (
        <GrammarNoteModal
          topicIdOrRole={activeGrammarRole}
          contextSentence={sentence}
          onClose={() => setActiveGrammarRole(null)}
        />
      )}
    </div>
  );
};
