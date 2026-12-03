import React, { useState, useMemo } from 'react';
import { useLiveQuery } from 'dexie-react-hooks';
import {
  Volume2,
  Microscope,
  Sparkles,
  Eye,
  EyeOff,
  AlertTriangle,
  Filter,
  CheckCircle2,
  HelpCircle,
  BookOpen,
} from 'lucide-react';
import { db } from '@/db/database';
import { cleanWordToken, splitParagraphIntoSentences } from '@/services/lemmatizer';
import { lookupLocalVocab } from '@/services/vocabIndexService';
import { generateParagraphIntensiveNotes } from '@/services/deepseekService';
import { playSentencePronunciation, stopAllSpeech } from '@/services/speechService';
import type { ExamCategory, ExamSection } from '@/types/exam';
import type { SentenceMasteryRecord } from '@/types/vocab';

interface IntensiveReadingViewProps {
  section: ExamSection;
  category: ExamCategory;
  blindMarkedLemmas: Set<string>;
  fontSizePx: number;
  evidenceParaIndices: Set<number>;
  onTapWord: (payload: {
    word: string;
    lemma: string;
    sentence: string;
    paraIndex: number;
  }) => void;
  onRequestSentenceXray: (sentence: string) => void;
  onToast: (msg: string) => void;
}

const LOGIC_ROLE_STYLE: Record<string, string> = {
  段落主旨: 'bg-blue-500/15 text-blue-700 dark:text-blue-300',
  转折态度: 'bg-rose-500/15 text-rose-700 dark:text-rose-300',
  因果结论: 'bg-emerald-500/15 text-emerald-700 dark:text-emerald-300',
  引用观点: 'bg-purple-500/15 text-purple-700 dark:text-purple-300',
  例证细节: 'bg-amber-500/15 text-amber-800 dark:text-amber-300',
  背景引入: 'bg-stone-500/15 text-stone-700 dark:text-stone-300',
};

export const IntensiveReadingView: React.FC<IntensiveReadingViewProps> = ({
  section,
  category,
  blindMarkedLemmas,
  fontSizePx,
  evidenceParaIndices,
  onTapWord,
  onRequestSentenceXray,
  onToast,
}) => {
  const intensiveCache = useLiveQuery(
    () => db.intensiveCache.get(section.id),
    [section.id]
  );

  const masteryRecords = useLiveQuery(
    () => db.sentenceMastery.where('sectionId').equals(section.id).toArray(),
    [section.id],
    [] as SentenceMasteryRecord[]
  );

  const masteryMap = useMemo(() => {
    const m = new Map<string, SentenceMasteryRecord['status']>();
    for (const r of masteryRecords || []) {
      m.set(r.id, r.status);
    }
    return m;
  }, [masteryRecords]);

  // Self-test mask: hide Chinese translations so user tries translating mentally first
  const [maskTranslations, setMaskTranslations] = useState(true);
  const [revealedKeys, setRevealedKeys] = useState<Record<string, boolean>>({});
  const [onlyHardFilter, setOnlyHardFilter] = useState(false);
  const [generatingPara, setGeneratingPara] = useState<number | 'all' | null>(null);
  const [genProgress, setGenProgress] = useState<string>('');
  const [speakingKey, setSpeakingKey] = useState<string | null>(null);

  const parsedParagraphs = useMemo(() => {
    return section.paragraphs
      .map((para, pIdx) => ({
        pIdx,
        hasEnglish: /[A-Za-z]{2,}/.test(para),
        sentences: splitParagraphIntoSentences(para),
      }))
      .filter((p) => p.hasEnglish);
  }, [section.paragraphs]);

  const notesMap = intensiveCache?.notesBySentenceKey || {};

  const handleGenerateParagraph = async (pIdx: number, sentences: string[]) => {
    setGeneratingPara(pIdx);
    try {
      await generateParagraphIntensiveNotes({
        sectionId: section.id,
        paraIndex: pIdx,
        sentences,
        category,
      });
      onToast(`✅ 第 ${pIdx + 1} 段逐句精读已生成并缓存`);
    } catch (err) {
      onToast(err instanceof Error ? err.message : '生成精读失败');
    } finally {
      setGeneratingPara(null);
    }
  };

  const handleGenerateAll = async () => {
    setGeneratingPara('all');
    try {
      for (let i = 0; i < parsedParagraphs.length; i++) {
        const p = parsedParagraphs[i];
        // Skip paragraphs already cached completely
        const allCached = p.sentences.every((_, sIdx) => Boolean(notesMap[`${p.pIdx}-${sIdx}`]));
        if (allCached) continue;
        setGenProgress(`正在精析第 ${i + 1}/${parsedParagraphs.length} 段…`);
        await generateParagraphIntensiveNotes({
          sectionId: section.id,
          paraIndex: p.pIdx,
          sentences: p.sentences,
          category,
        });
      }
      onToast('🎉 全篇逐句精读已全部生成并永久离线缓存！');
    } catch (err) {
      onToast(err instanceof Error ? err.message : '批量精读中断（请检查 DeepSeek Key）');
    } finally {
      setGeneratingPara(null);
      setGenProgress('');
    }
  };

  const setSentenceStatus = async (
    sKey: string,
    status: SentenceMasteryRecord['status']
  ) => {
    const id = `${section.id}::${sKey}`;
    const current = masteryMap.get(id);
    if (current === status) {
      await db.sentenceMastery.delete(id);
    } else {
      await db.sentenceMastery.put({
        id,
        sectionId: section.id,
        status,
        updatedAt: Date.now(),
      });
    }
  };

  const toggleSpeak = (sKey: string, sentence: string, rate = 0.92) => {
    if (speakingKey === sKey) {
      stopAllSpeech();
      setSpeakingKey(null);
      return;
    }
    setSpeakingKey(sKey);
    void playSentencePronunciation(sentence, rate);
  };

  return (
    <div className="space-y-4">
      {/* Control Strip */}
      <div className="flex flex-wrap items-center justify-between gap-2 rounded-2xl border border-indigo-500/25 bg-indigo-500/[0.06] p-3">
        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            disabled={generatingPara !== null}
            onClick={() => void handleGenerateAll()}
            className="inline-flex items-center gap-1.5 rounded-xl bg-indigo-600 px-3.5 py-1.5 text-xs font-bold text-white shadow-xs hover:bg-indigo-700 disabled:opacity-55"
          >
            <Sparkles className="h-3.5 w-3.5" />
            <span>
              {generatingPara === 'all'
                ? genProgress || '正在生成全篇精读…'
                : '✨ AI 一键生成全篇逐句精读（永久缓存）'}
            </span>
          </button>

          <button
            type="button"
            onClick={() => setMaskTranslations((v) => !v)}
            className={`inline-flex items-center gap-1 rounded-xl border px-3 py-1.5 text-xs font-semibold ${
              maskTranslations
                ? 'border-amber-500/40 bg-amber-500/15 text-amber-800 dark:text-amber-300'
                : 'border-[var(--border-subtle)] bg-[var(--bg-panel)]'
            }`}
          >
            {maskTranslations ? <EyeOff className="h-3.5 w-3.5" /> : <Eye className="h-3.5 w-3.5" />}
            <span>{maskTranslations ? '盲译自测：隐藏译文' : '译文全展开'}</span>
          </button>

          <button
            type="button"
            onClick={() => setOnlyHardFilter((v) => !v)}
            className={`inline-flex items-center gap-1 rounded-xl border px-3 py-1.5 text-xs font-semibold ${
              onlyHardFilter
                ? 'border-rose-500/40 bg-rose-500/15 text-rose-700 dark:text-rose-300'
                : 'border-[var(--border-subtle)] bg-[var(--bg-panel)]'
            }`}
          >
            <Filter className="h-3.5 w-3.5" />
            <span>{onlyHardFilter ? '仅看卡壳句/出题段' : '显示全部句子'}</span>
          </button>
        </div>

        <span className="text-[11px] text-[var(--text-secondary)]">
          💡 点句中任意词可查词/加 Anki · 切换回原卷不丢手写笔迹
        </span>
      </div>

      {/* Sentence Cards by Paragraph */}
      {parsedParagraphs.map(({ pIdx, sentences }) => {
        const isEvidencePara = evidenceParaIndices.has(pIdx);
        const paraAllCached = sentences.every((_, sIdx) =>
          Boolean(notesMap[`${pIdx}-${sIdx}`])
        );

        const visibleSentences = sentences
          .map((sentence, sIdx) => ({ sentence, sIdx }))
          .filter(({ sentence, sIdx }) => {
            if (!onlyHardFilter) return true;
            const sKey = `${pIdx}-${sIdx}`;
            const status = masteryMap.get(`${section.id}::${sKey}`);
            if (status === 'vocab_hard' || status === 'syntax_hard') return true;
            if (isEvidencePara) return true;
            // Also include sentences containing blind-marked words
            const toks = sentence.match(/[A-Za-z][A-Za-z'-]{2,}/g) || [];
            return toks.some((t) => blindMarkedLemmas.has(lookupLocalVocab(t).lemma));
          });

        if (onlyHardFilter && visibleSentences.length === 0) return null;

        return (
          <div key={pIdx} className="space-y-2.5">
            <div className="flex items-center justify-between border-b border-[var(--border-subtle)] pb-1.5">
              <div className="flex items-center gap-2">
                <span className="rounded-lg bg-stone-500/15 px-2 py-0.5 text-xs font-extrabold">
                  第 {pIdx + 1} 段（共 {sentences.length} 句）
                </span>
                {isEvidencePara && (
                  <span className="rounded-full bg-amber-500/15 px-2.5 py-0.5 text-[11px] font-bold text-amber-800 dark:text-amber-300">
                    🎯 本段含真题出题定位句
                  </span>
                )}
              </div>

              {!paraAllCached && (
                <button
                  type="button"
                  disabled={generatingPara !== null}
                  onClick={() => void handleGenerateParagraph(pIdx, sentences)}
                  className="inline-flex items-center gap-1 rounded-lg border border-indigo-400/40 bg-indigo-500/10 px-2.5 py-1 text-[11px] font-bold text-indigo-700 hover:bg-indigo-500/20 dark:text-indigo-300 disabled:opacity-50"
                >
                  <Sparkles className="h-3 w-3" />
                  <span>
                    {generatingPara === pIdx ? '精析中…' : 'AI 精读本段'}
                  </span>
                </button>
              )}
            </div>

            {visibleSentences.map(({ sentence, sIdx }) => {
              const sKey = `${pIdx}-${sIdx}`;
              const note = notesMap[sKey];
              const mastery = masteryMap.get(`${section.id}::${sKey}`);
              const isRevealed = !maskTranslations || Boolean(revealedKeys[sKey]);

              // Offline scan for high-risk polysemy / confusable / blind-marked words in this sentence
              const detectedTraps: { word: string; lemma: string; badge: string }[] = [];
              const seenTrap = new Set<string>();
              const tokens = sentence.split(/(\s+)/);
              for (const tok of tokens) {
                const cleaned = cleanWordToken(tok);
                if (!cleaned || cleaned.length < 3) continue;
                const { lemma, entry } = lookupLocalVocab(cleaned);
                if (seenTrap.has(lemma)) continue;
                if (blindMarkedLemmas.has(lemma)) {
                  seenTrap.add(lemma);
                  detectedTraps.push({ word: cleaned, lemma, badge: '⭐ 盲标生词' });
                } else if (entry?.polysemy) {
                  seenTrap.add(lemma);
                  detectedTraps.push({
                    word: cleaned,
                    lemma,
                    badge: `⚠️ 熟词僻义: ${entry.polysemy.examMeaning.slice(0, 14)}`,
                  });
                } else if (entry?.confusables?.length) {
                  seenTrap.add(lemma);
                  detectedTraps.push({
                    word: cleaned,
                    lemma,
                    badge: `⚡ 易混词(${entry.confusables[0].word})`,
                  });
                }
              }

              return (
                <div
                  key={sKey}
                  className={`rounded-2xl border p-3.5 transition-colors ${
                    mastery === 'syntax_hard'
                      ? 'border-rose-400/50 bg-rose-500/[0.04]'
                      : mastery === 'vocab_hard'
                      ? 'border-amber-400/50 bg-amber-500/[0.04]'
                      : mastery === 'mastered'
                      ? 'border-emerald-400/40 bg-emerald-500/[0.04]'
                      : 'border-[var(--border-subtle)] bg-[var(--bg-card)]/45'
                  }`}
                >
                  {/* Top meta bar */}
                  <div className="mb-2 flex flex-wrap items-center justify-between gap-2">
                    <div className="flex flex-wrap items-center gap-1.5">
                      <span className="font-mono text-[11px] font-bold text-[var(--text-secondary)]">
                        P{pIdx + 1}-S{sIdx + 1}
                      </span>
                      {note?.logicRole && (
                        <span
                          className={`rounded-full px-2 py-0.5 text-[11px] font-bold ${
                            LOGIC_ROLE_STYLE[note.logicRole] || LOGIC_ROLE_STYLE['例证细节']
                          }`}
                        >
                          {note.logicRole}
                        </span>
                      )}
                    </div>

                    {/* Sentence Actions */}
                    <div className="flex flex-wrap items-center gap-1">
                      <button
                        type="button"
                        onClick={() => toggleSpeak(sKey, sentence, 0.92)}
                        className={`inline-flex items-center gap-1 rounded-lg px-2 py-1 text-[11px] font-semibold ${
                          speakingKey === sKey
                            ? 'bg-blue-600 text-white'
                            : 'bg-[var(--bg-panel)] hover:bg-stone-500/15'
                        }`}
                      >
                        <Volume2 className="h-3 w-3" />
                        <span>{speakingKey === sKey ? '停止' : '朗读'}</span>
                      </button>

                      <button
                        type="button"
                        onClick={() => onRequestSentenceXray(sentence)}
                        className="inline-flex items-center gap-1 rounded-lg bg-indigo-500/10 px-2 py-1 text-[11px] font-semibold text-indigo-700 hover:bg-indigo-500/20 dark:text-indigo-300"
                      >
                        <Microscope className="h-3 w-3" />
                        <span>X光拆句</span>
                      </button>

                      <button
                        type="button"
                        title="已吃透"
                        onClick={() => void setSentenceStatus(sKey, 'mastered')}
                        className={`inline-flex items-center gap-0.5 rounded-lg px-2 py-1 text-[11px] font-semibold ${
                          mastery === 'mastered'
                            ? 'bg-emerald-600 text-white'
                            : 'bg-[var(--bg-panel)] text-[var(--text-secondary)]'
                        }`}
                      >
                        <CheckCircle2 className="h-3 w-3" />
                        <span>吃透</span>
                      </button>

                      <button
                        type="button"
                        title="生词卡壳"
                        onClick={() => void setSentenceStatus(sKey, 'vocab_hard')}
                        className={`inline-flex items-center gap-0.5 rounded-lg px-2 py-1 text-[11px] font-semibold ${
                          mastery === 'vocab_hard'
                            ? 'bg-amber-500 text-white'
                            : 'bg-[var(--bg-panel)] text-[var(--text-secondary)]'
                        }`}
                      >
                        <BookOpen className="h-3 w-3" />
                        <span>生词</span>
                      </button>

                      <button
                        type="button"
                        title="长难句卡壳"
                        onClick={() => void setSentenceStatus(sKey, 'syntax_hard')}
                        className={`inline-flex items-center gap-0.5 rounded-lg px-2 py-1 text-[11px] font-semibold ${
                          mastery === 'syntax_hard'
                            ? 'bg-rose-600 text-white'
                            : 'bg-[var(--bg-panel)] text-[var(--text-secondary)]'
                        }`}
                      >
                        <HelpCircle className="h-3 w-3" />
                        <span>难句</span>
                      </button>
                    </div>
                  </div>

                  {/* Clickable English Sentence */}
                  <div
                    style={{ fontSize: `${fontSizePx}px`, lineHeight: 1.75 }}
                    className="font-medium"
                  >
                    {tokens.map((tok, tIdx) => {
                      if (/^\s+$/.test(tok)) return <span key={tIdx}>{tok}</span>;
                      const cleaned = cleanWordToken(tok);
                      if (!cleaned || cleaned.length < 2) return <span key={tIdx}>{tok}</span>;
                      const { lemma } = lookupLocalVocab(cleaned);
                      const isBlind = blindMarkedLemmas.has(lemma);
                      return (
                        <span
                          key={tIdx}
                          onClick={() =>
                            onTapWord({ word: cleaned, lemma, sentence, paraIndex: pIdx })
                          }
                          className={`cursor-pointer rounded px-0.5 hover:bg-blue-500/15 ${
                            isBlind
                              ? 'underline decoration-amber-500 decoration-wavy decoration-2 underline-offset-4 bg-amber-500/10'
                              : ''
                          }`}
                        >
                          {tok}
                        </span>
                      );
                    })}
                  </div>

                  {/* Offline Auto-Detected Polysemy / Confusable / Blind Traps */}
                  {detectedTraps.length > 0 && (
                    <div className="mt-2 flex flex-wrap gap-1.5">
                      {detectedTraps.map((tr) => (
                        <button
                          key={tr.lemma}
                          type="button"
                          onClick={() =>
                            onTapWord({
                              word: tr.word,
                              lemma: tr.lemma,
                              sentence,
                              paraIndex: pIdx,
                            })
                          }
                          className="inline-flex items-center gap-1 rounded-lg border border-amber-500/30 bg-amber-500/10 px-2 py-0.5 text-[11px] font-semibold text-amber-800 hover:bg-amber-500/20 dark:text-amber-300"
                        >
                          <AlertTriangle className="h-3 w-3 shrink-0" />
                          <span>
                            <b>{tr.lemma}</b> · {tr.badge}
                          </span>
                        </button>
                      ))}
                    </div>
                  )}

                  {/* AI Sentence Breakdown & Translation */}
                  {note && (
                    <div className="mt-2.5 space-y-1.5 border-t border-[var(--border-subtle)] pt-2.5 text-xs">
                      <div className="text-[var(--text-primary)]">
                        <span className="font-bold text-indigo-600 dark:text-indigo-300">
                          主干：
                        </span>
                        <span>{note.mainTrunk}</span>
                      </div>

                      {isRevealed ? (
                        <div className="leading-relaxed text-[var(--text-secondary)]">
                          <span className="font-bold text-emerald-700 dark:text-emerald-300">
                            译文：
                          </span>
                          <span>{note.translation}</span>
                        </div>
                      ) : (
                        <button
                          type="button"
                          onClick={() =>
                            setRevealedKeys((prev) => ({ ...prev, [sKey]: true }))
                          }
                          className="inline-flex items-center gap-1 rounded-lg bg-[var(--bg-panel)] px-2.5 py-1 text-[11px] font-semibold text-blue-600 hover:bg-blue-500/10 dark:text-blue-300"
                        >
                          <Eye className="h-3 w-3" />
                          <span>先自己口译一遍，点此揭晓参考译文</span>
                        </button>
                      )}

                      {note.highlights && (
                        <div className="text-[11px] text-amber-700 dark:text-amber-300">
                          💡 精读提点：{note.highlights}
                        </div>
                      )}
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        );
      })}
    </div>
  );
};
