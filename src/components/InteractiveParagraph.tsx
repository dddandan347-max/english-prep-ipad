import React, { useRef, useState } from 'react';
import { Microscope, Volume2, Star } from 'lucide-react';
import { cleanWordToken, splitParagraphIntoSentences } from '@/services/lemmatizer';
import { lookupLocalVocab } from '@/services/vocabIndexService';
import { detectSignalWordKind, SIGNAL_WORD_CLASSES } from '@/services/signalWordDetector';
import { isStylusClickBlocked } from './InkAnchorOverlay';

interface InteractiveParagraphProps {
  text: string;
  paraIndex: number;
  blindMarkedLemmas: Set<string>;
  collectedLemmas?: Set<string>;
  matchKeywords?: Set<string>;
  inlineBlankPreview?: Record<number, { chosenWord?: string; isCorrect?: boolean }>;
  onTapBlankNumber?: (qNumber: number) => void;
  isHighlightedEvidence?: boolean;
  showSentenceXrayButton?: boolean;
  highlightSignals?: boolean;
  fontSizePx: number;
  fontFamily?: 'serif' | 'sans';
  lineHeight?: number;
  onTapWord: (payload: {
    word: string;
    lemma: string;
    sentence: string;
    paraIndex: number;
    anchorRect: DOMRect;
  }) => void;
  onRequestSentenceXray?: (sentence: string) => void;
  onQuickSpeakSentence?: (sentence: string) => void;
  onQuickMarkSentenceHard?: (paraIndex: number, sentIdx: number) => void;
}

export const InteractiveParagraph: React.FC<InteractiveParagraphProps> = ({
  text,
  paraIndex,
  blindMarkedLemmas,
  collectedLemmas,
  matchKeywords,
  inlineBlankPreview,
  onTapBlankNumber,
  isHighlightedEvidence = false,
  showSentenceXrayButton = true,
  highlightSignals = false,
  fontSizePx,
  fontFamily = 'serif',
  lineHeight = 1.82,
  onTapWord,
  onRequestSentenceXray,
  onQuickSpeakSentence,
  onQuickMarkSentenceHard,
}) => {
  const [quickMenu, setQuickMenu] = useState<{ sIdx: number; sentence: string } | null>(null);
  const longPressTimerRef = useRef<number | null>(null);
  const pressOriginRef = useRef<{ x: number; y: number } | null>(null);

  const clearLongPress = () => {
    if (longPressTimerRef.current !== null) {
      window.clearTimeout(longPressTimerRef.current);
      longPressTimerRef.current = null;
    }
  };
  // Pure Chinese text (e.g. CET-6 Translation prompt or Chinese instructions)
  const hasEnglish = /[A-Za-z]{2,}/.test(text);
  if (!hasEnglish) {
    return (
      <p
        style={{ fontSize: `${fontSizePx}px`, lineHeight: 1.8 }}
        className={`rounded-lg px-2 py-1 transition-colors ${
          isHighlightedEvidence ? 'bg-amber-200/50 ring-2 ring-amber-400' : ''
        }`}
      >
        {text}
      </p>
    );
  }

  const sentences = splitParagraphIntoSentences(text);

  return (
    <p
      style={{ fontSize: `${fontSizePx}px`, lineHeight }}
      className={`rounded-xl px-2.5 py-1.5 transition-all duration-300 ${
        fontFamily === 'sans' ? 'font-sans' : 'font-serif'
      } ${
        isHighlightedEvidence
          ? 'bg-amber-300/35 ring-2 ring-amber-500/70 shadow-sm'
          : ''
      }`}
    >
      <span className="mr-2 inline-flex h-5 w-5 items-center justify-center rounded bg-stone-500/15 text-[11px] font-bold text-stone-500 align-middle select-none">
        ¶{paraIndex + 1}
      </span>

      {sentences.map((sentence, sIdx) => {
        // Split into tokens while keeping punctuation and markers like [1], (46)
        const tokens = sentence.split(/(\s+)/);
        const wordCount = sentence.split(/\s+/).length;

        return (
          <span
            key={sIdx}
            className="group/sent relative inline"
            onPointerDown={(e) => {
              if (e.pointerType === 'pen') return;
              clearLongPress();
              pressOriginRef.current = { x: e.clientX, y: e.clientY };
              longPressTimerRef.current = window.setTimeout(() => {
                setQuickMenu({ sIdx, sentence });
              }, 460);
            }}
            onPointerMove={(e) => {
              if (!pressOriginRef.current || longPressTimerRef.current === null) return;
              if (Math.hypot(e.clientX - pressOriginRef.current.x, e.clientY - pressOriginRef.current.y) > 8) {
                clearLongPress();
              }
            }}
            onPointerUp={clearLongPress}
            onPointerCancel={clearLongPress}
          >
            {quickMenu?.sIdx === sIdx && (
              <span
                onClick={(e) => e.stopPropagation()}
                className="mb-1 mr-1 inline-flex items-center gap-1 rounded-full border border-indigo-500/40 bg-[var(--bg-panel)] px-2 py-0.5 text-[11px] font-semibold shadow-md align-middle"
              >
                {onQuickSpeakSentence && (
                  <button
                    type="button"
                    onClick={() => {
                      onQuickSpeakSentence(sentence);
                      setQuickMenu(null);
                    }}
                    className="inline-flex items-center gap-0.5 rounded px-1.5 py-0.5 text-blue-700 hover:bg-blue-500/10 dark:text-blue-300"
                  >
                    <Volume2 className="h-3 w-3" /> 朗读
                  </button>
                )}
                {onRequestSentenceXray && (
                  <button
                    type="button"
                    onClick={() => {
                      onRequestSentenceXray(sentence);
                      setQuickMenu(null);
                    }}
                    className="inline-flex items-center gap-0.5 rounded px-1.5 py-0.5 text-indigo-700 hover:bg-indigo-500/10 dark:text-indigo-300"
                  >
                    <Microscope className="h-3 w-3" /> X光拆句
                  </button>
                )}
                {onQuickMarkSentenceHard && (
                  <button
                    type="button"
                    onClick={() => {
                      onQuickMarkSentenceHard(paraIndex, sIdx);
                      setQuickMenu(null);
                    }}
                    className="inline-flex items-center gap-0.5 rounded px-1.5 py-0.5 text-amber-700 hover:bg-amber-500/10 dark:text-amber-300"
                  >
                    <Star className="h-3 w-3" /> 标难句
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => setQuickMenu(null)}
                  className="px-1 text-[var(--text-secondary)]"
                >
                  ✕
                </button>
              </span>
            )}
            {tokens.map((tok, tIdx) => {
              if (/^\s+$/.test(tok)) {
                return <span key={tIdx}>{tok}</span>;
              }

              // #76 Cloze / Translation markers like [1], [20], (46), [A] with inline word preview
              const blankMatch = tok.trim().match(/^\[(\d+)\]$|^\((\d+)\)$/);
              if (/^(\[\d+\]|\(\d+\)|\[[A-O]\])$/.test(tok.trim())) {
                const qNum = blankMatch ? Number(blankMatch[1] || blankMatch[2]) : NaN;
                const preview = !Number.isNaN(qNum) ? inlineBlankPreview?.[qNum] : undefined;
                return (
                  <span
                    key={tIdx}
                    onClick={(e) => {
                      if (!Number.isNaN(qNum) && onTapBlankNumber) {
                        e.stopPropagation();
                        onTapBlankNumber(qNum);
                      }
                    }}
                    className={`mx-0.5 inline-flex items-center gap-1 rounded px-1.5 py-0.5 font-mono text-[0.88em] font-bold ${
                      preview?.chosenWord
                        ? preview.isCorrect === true
                          ? 'bg-emerald-500/20 text-emerald-700 dark:text-emerald-300'
                          : preview.isCorrect === false
                          ? 'bg-rose-500/20 text-rose-700 dark:text-rose-300'
                          : 'bg-indigo-600 text-white'
                        : 'bg-blue-600/15 text-blue-700 dark:text-blue-300'
                    } ${onTapBlankNumber && !Number.isNaN(qNum) ? 'cursor-pointer hover:ring-1 hover:ring-blue-500' : ''}`}
                  >
                    <span>{tok}</span>
                    {preview?.chosenWord && (
                      <span className="font-serif font-semibold underline decoration-white/60">
                        {preview.chosenWord}
                      </span>
                    )}
                  </span>
                );
              }

              const cleaned = cleanWordToken(tok);
              if (!cleaned || cleaned.length < 2) {
                return <span key={tIdx}>{tok}</span>;
              }

              const { lemma } = lookupLocalVocab(cleaned);
              const isBlindMarked = blindMarkedLemmas.has(lemma);
              const isCollectedAnki = Boolean(collectedLemmas?.has(lemma) || collectedLemmas?.has(cleaned));
              const isMatchKeyword = Boolean(matchKeywords?.has(cleaned) || matchKeywords?.has(lemma));
              const signalKind = highlightSignals ? detectSignalWordKind(cleaned) : null;

              return (
                <span
                  key={tIdx}
                  onClick={(e) => {
                    if (isStylusClickBlocked(e)) return;
                    e.stopPropagation();
                    const rect = (e.currentTarget as HTMLElement).getBoundingClientRect();
                    onTapWord({
                      word: cleaned,
                      lemma,
                      sentence,
                      paraIndex,
                      anchorRect: rect,
                    });
                  }}
                  className={`cursor-pointer rounded px-0.5 transition-colors active:bg-blue-500/25 hover:bg-blue-500/10 ${
                    isBlindMarked
                      ? 'underline decoration-amber-500 decoration-wavy decoration-2 underline-offset-4 bg-amber-500/10 font-medium'
                      : isMatchKeyword
                      ? 'bg-purple-500/18 underline decoration-purple-500/80 decoration-2 underline-offset-4'
                      : signalKind
                      ? SIGNAL_WORD_CLASSES[signalKind]
                      : isCollectedAnki
                      ? 'underline decoration-teal-500/75 decoration-dotted underline-offset-4'
                      : ''
                  }`}
                >
                  {tok}
                </span>
              );
            })}

            {showSentenceXrayButton && onRequestSentenceXray && wordCount >= 12 && (
              <button
                type="button"
                title="长难句 X 光主干拆解"
                onClick={(e) => {
                  if (isStylusClickBlocked(e)) return;
                  e.stopPropagation();
                  onRequestSentenceXray(sentence);
                }}
                className="ml-1 mr-1.5 inline-flex items-center gap-0.5 rounded-full border border-indigo-400/40 bg-indigo-500/10 px-1.5 py-0.5 text-[11px] font-medium text-indigo-600 opacity-75 hover:opacity-100 active:scale-95 align-middle dark:text-indigo-300"
              >
                <Microscope className="h-3 w-3" />
                <span>拆句</span>
              </button>
            )}
            {sIdx < sentences.length - 1 ? ' ' : ''}
          </span>
        );
      })}
    </p>
  );
};
