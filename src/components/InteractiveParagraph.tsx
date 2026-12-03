import React from 'react';
import { Microscope } from 'lucide-react';
import { cleanWordToken, splitParagraphIntoSentences } from '@/services/lemmatizer';
import { lookupLocalVocab } from '@/services/vocabIndexService';
import { detectSignalWordKind, SIGNAL_WORD_CLASSES } from '@/services/signalWordDetector';
import { isStylusClickBlocked } from './InkAnchorOverlay';

interface InteractiveParagraphProps {
  text: string;
  paraIndex: number;
  blindMarkedLemmas: Set<string>;
  isHighlightedEvidence?: boolean;
  showSentenceXrayButton?: boolean;
  highlightSignals?: boolean;
  fontSizePx: number;
  onTapWord: (payload: {
    word: string;
    lemma: string;
    sentence: string;
    paraIndex: number;
    anchorRect: DOMRect;
  }) => void;
  onRequestSentenceXray?: (sentence: string) => void;
}

export const InteractiveParagraph: React.FC<InteractiveParagraphProps> = ({
  text,
  paraIndex,
  blindMarkedLemmas,
  isHighlightedEvidence = false,
  showSentenceXrayButton = true,
  highlightSignals = false,
  fontSizePx,
  onTapWord,
  onRequestSentenceXray,
}) => {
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
      style={{ fontSize: `${fontSizePx}px`, lineHeight: 1.82 }}
      className={`rounded-xl px-2.5 py-1.5 transition-all duration-300 ${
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
          <span key={sIdx} className="group/sent inline">
            {tokens.map((tok, tIdx) => {
              if (/^\s+$/.test(tok)) {
                return <span key={tIdx}>{tok}</span>;
              }

              // Cloze / Translation markers like [1], [20], (46), [A]
              if (/^(\[\d+\]|\(\d+\)|\[[A-O]\])$/.test(tok.trim())) {
                return (
                  <span
                    key={tIdx}
                    className="mx-0.5 inline-block rounded bg-blue-600/15 px-1.5 py-0.5 font-mono text-[0.88em] font-bold text-blue-700 dark:text-blue-300"
                  >
                    {tok}
                  </span>
                );
              }

              const cleaned = cleanWordToken(tok);
              if (!cleaned || cleaned.length < 2) {
                return <span key={tIdx}>{tok}</span>;
              }

              const { lemma } = lookupLocalVocab(cleaned);
              const isBlindMarked = blindMarkedLemmas.has(lemma);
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
                      : signalKind
                      ? SIGNAL_WORD_CLASSES[signalKind]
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
