import React, { Suspense, lazy, useState, useEffect, useMemo, useRef } from 'react';
import { useLiveQuery } from 'dexie-react-hooks';
import {
  ArrowLeft,
  Clock,
  PenTool,
  Highlighter,
  Eraser,
  Undo2,
  Redo2,
  Lasso,
  FileDown,
  Maximize2,
  ArrowUp,
  Edit3,
  X,
  Eye,
  EyeOff,
  CheckCircle2,
  XCircle,
  Sparkles,
  Camera,
  Image as ImageIcon,
  MapPin,
  RotateCcw,
  Send,
  BookmarkCheck,
  ShieldAlert,
  BookOpenCheck,
  Hand,
  Microscope,
  Trash2,
  BookOpen,
  AlertTriangle,
  Headphones,
  Play,
  Pause,
  MoreHorizontal,
} from 'lucide-react';
import {
  startAmbientNoise,
  stopAmbientNoise,
  type AmbientPreset,
} from '@/services/ambientNoiseService';
import {
  db,
  deleteAttemptWithStrokes,
  reopenAttemptRecord,
} from '@/db/database';
import type {
  ExamPaper,
  ExamSection,
  ExamAttempt,
  ErrorReasonTag,
  QuestionItem,
} from '@/types/exam';
import type { AppSettings, AnkiQueueItem } from '@/types/anki';
import type { InkStroke } from '@/types/ink';
import {
  InkAnchorOverlay,
  isStylusClickBlocked,
  type ActiveInkConfig,
  type InkHistoryAction,
} from './InkAnchorOverlay';
import { exportAnnotatedPaperPdf } from '@/services/pdfExportService';
import { playSentencePronunciation, stopAllSpeech } from '@/services/speechService';
import { InteractiveParagraph } from './InteractiveParagraph';
import { ListeningPlayerBar } from './ListeningPlayerBar';
import { ExamTimerButton } from './ExamTimerButton';
import { FloatingInkDock } from './FloatingInkDock';
import { SubmitConfirmModal } from './SubmitConfirmModal';
import { READING_FONT_OPTIONS } from '@/config/readingFonts';

const WordDetailPopover = lazy(() =>
  import('./WordDetailPopover').then((m) => ({ default: m.WordDetailPopover }))
);
const SentenceXrayModal = lazy(() =>
  import('./SentenceXrayModal').then((m) => ({ default: m.SentenceXrayModal }))
);
const IntensiveReadingView = lazy(() =>
  import('./IntensiveReadingView').then((m) => ({ default: m.IntensiveReadingView }))
);
const IntensiveListeningView = lazy(() =>
  import('./IntensiveListeningView').then((m) => ({ default: m.IntensiveListeningView }))
);
const ReviewNotesPane = lazy(() =>
  import('./ReviewNotesPane').then((m) => ({ default: m.ReviewNotesPane }))
);
const WritingNotesModal = lazy(() =>
  import('./WritingNotesModal').then((m) => ({ default: m.WritingNotesModal }))
);
import { captureAndRecognizeHandwriting, enhanceHandwritingImage } from '@/services/ocrService';
import {
  gradeSubjectiveQuestion,
  askReadingTutorStream,
  extractQuestionSynonyms,
} from '@/services/deepseekService';
import type { SynonymPairExtraction } from '@/types/vocab';
import { exportBatchApkg } from '@/services/ankiService';
import { lookupLocalVocab } from '@/services/vocabIndexService';
import { SimpleMarkdownText } from './SimpleMarkdownText';
import { QuestionTypeChip, useTypeOverrides } from './QuestionTypeChip';

const ERROR_REASON_OPTIONS: ErrorReasonTag[] = [
  '熟词僻义',
  '长难句误读',
  '定位偏差',
  '过度推理',
  '选项词汇不识',
  '张冠李戴',
  '正反混淆',
];

interface ExamWorkspaceProps {
  paper: ExamPaper;
  initialSectionId?: string; // undefined = 整套连考, defined = 单篇即刷即改
  initialAttemptId?: string;
  initialViewMode?: 'exam' | 'review_notes' | 'intensive';
  settings: AppSettings;
  onUpdateSettings: (patch: Partial<AppSettings>) => void;
  onBack: () => void;
}

export const ExamWorkspace: React.FC<ExamWorkspaceProps> = ({
  paper,
  initialSectionId,
  initialAttemptId,
  initialViewMode = 'exam',
  settings,
  onUpdateSettings,
  onBack,
}) => {
  const isSingleSectionMode = Boolean(initialSectionId);
  const activeSections = useMemo(
    () =>
      isSingleSectionMode
        ? paper.sections.filter((s) => s.id === initialSectionId)
        : paper.sections,
    [paper.sections, initialSectionId, isSingleSectionMode]
  );

  const [currentSectionId, setCurrentSectionId] = useState<string>(
    activeSections[0]?.id || paper.sections[0]?.id || ''
  );

  const currentSection: ExamSection | undefined = useMemo(
    () => activeSections.find((s) => s.id === currentSectionId) || activeSections[0],
    [activeSections, currentSectionId]
  );

  // Load all attempts for this paper + mode scope (omit default so undefined = loading)
  const allMatchingAttempts = useLiveQuery(
    async () => {
      const list = await db.attempts.where('paperId').equals(paper.id).toArray();
      return list
        .filter((a) =>
          isSingleSectionMode ? a.sectionId === initialSectionId : !a.sectionId
        )
        .sort((a, b) => a.round - b.round);
    },
    [paper.id, initialSectionId, isSingleSectionMode]
  );

  const [activeAttemptId, setActiveAttemptId] = useState<string | null>(initialAttemptId || null);
  const persistedIdsRef = useRef<Set<string>>(new Set());
  const makeFreshDraft = (pId: string, secId?: string): ExamAttempt => ({
    id: `att_${pId}_${secId || 'full'}_r1_${Date.now()}`,
    paperId: pId,
    sectionId: secId,
    round: 1,
    mode: 'strict',
    status: 'in_progress',
    startedAt: Date.now(),
    elapsedSeconds: 0,
    userAnswers: {},
    excludedOptions: {},
    errorTags: {},
    blindMarkedWords: [],
    aiFeedbacks: {},
    marginNotes: {},
  });
  const [draftAttempt, setDraftAttempt] = useState<ExamAttempt>(() =>
    makeFreshDraft(paper.id, initialSectionId)
  );
  const [showWritingNotes, setShowWritingNotes] = useState(false);
  const draftAttemptRef = useRef<ExamAttempt>(draftAttempt);
  draftAttemptRef.current = draftAttempt;

  useEffect(() => {
    setDraftAttempt(makeFreshDraft(paper.id, initialSectionId));
  }, [paper.id, initialSectionId]);

  // Keep persisted ID set in sync without auto-creating DB records on browse
  useEffect(() => {
    if (allMatchingAttempts === undefined) return;
    for (const a of allMatchingAttempts) {
      persistedIdsRef.current.add(a.id);
    }
    if (allMatchingAttempts.length === 0) {
      return;
    }

    const hasActive = activeAttemptId && allMatchingAttempts.some((a) => a.id === activeAttemptId);
    if (!hasActive) {
      if (initialAttemptId && allMatchingAttempts.some((a) => a.id === initialAttemptId)) {
        setActiveAttemptId(initialAttemptId);
      } else if (initialViewMode === 'review_notes') {
        const latestSubmitted = [...allMatchingAttempts]
          .reverse()
          .find((a) => a.status === 'submitted');
        setActiveAttemptId((latestSubmitted || allMatchingAttempts[allMatchingAttempts.length - 1]).id);
      } else {
        setActiveAttemptId(allMatchingAttempts[allMatchingAttempts.length - 1].id);
      }
    }
  }, [allMatchingAttempts, activeAttemptId, paper.id, initialSectionId, initialAttemptId, initialViewMode]);

  const currentAttempt = useMemo(() => {
    if (allMatchingAttempts && allMatchingAttempts.length > 0) {
      return (
        allMatchingAttempts.find((a) => a.id === activeAttemptId) ||
        allMatchingAttempts[allMatchingAttempts.length - 1]
      );
    }
    return draftAttempt;
  }, [allMatchingAttempts, activeAttemptId, draftAttempt]);

  const isCurrentPersisted = Boolean(
    currentAttempt && allMatchingAttempts?.some((a) => a.id === currentAttempt.id)
  );

  const isReviewMode = currentAttempt?.status === 'submitted';
  const currentRound = currentAttempt?.round || 1;
  const [showQuestionFloat, setShowQuestionFloat] = useState(false);

  // Apple Pencil Ink Configuration synced with settings
  const [inkConfig, setInkConfig] = useState<ActiveInkConfig>({
    enabled: true,
    tool: 'pen',
    color: '#1d4ed8',
    size: settings.inkBaseSize ?? 3.2,
    thinning: settings.inkThinning ?? 0.45,
    allowTouchOrMouseDraw: false,
    scribbleToErase: true,
    showExamLayer: true,
    showReviewLayer: true,
  });

  useEffect(() => {
    setInkConfig((prev) => ({
      ...prev,
      thinning: settings.inkThinning ?? 0.45,
      size: prev.tool === 'highlighter' ? prev.size : (settings.inkBaseSize ?? 3.2),
    }));
  }, [settings.inkThinning, settings.inkBaseSize]);

  // Automatically switch pen color to Review Red when entering Review Mode
  useEffect(() => {
    if (isReviewMode) {
      setInkConfig((prev) => ({
        ...prev,
        tool: prev.tool === 'eraser' ? 'pen' : prev.tool,
        color: '#dc2626',
      }));
    } else {
      setInkConfig((prev) => ({
        ...prev,
        color: prev.color === '#dc2626' ? '#1d4ed8' : prev.color,
      }));
    }
  }, [isReviewMode]);

  // Live query strokes for current section & round
  const sectionStrokes = useLiveQuery(
    async () => {
      if (!currentSection) return [] as InkStroke[];
      return db.inkStrokes
        .where('[sectionId+round]')
        .equals([currentSection.id, currentRound])
        .toArray();
    },
    [currentSection?.id, currentRound],
    [] as InkStroke[]
  );

  const strokesByAnchor = useMemo(() => {
    const map: Record<string, InkStroke[]> = {};
    for (const s of sectionStrokes || []) {
      if (!map[s.anchorId]) map[s.anchorId] = [];
      map[s.anchorId].push(s);
    }
    return map;
  }, [sectionStrokes]);

  // Timer starts paused for manual launch; <ExamTimerButton /> isolates 1s ticks so ExamWorkspace never re-renders every second
  const [timerPaused, setTimerPaused] = useState(true);
  const liveElapsedRef = useRef<number>(0);
  const activeAttemptRef = useRef<{ id: string; status: string } | null>(null);

  useEffect(() => {
    if (!currentAttempt) {
      activeAttemptRef.current = null;
      return;
    }
    const prev = activeAttemptRef.current;
    if (prev && prev.id !== currentAttempt.id && prev.status === 'in_progress' && persistedIdsRef.current.has(prev.id)) {
      void db.attempts.update(prev.id, { elapsedSeconds: liveElapsedRef.current });
    }
    if (!prev || prev.id !== currentAttempt.id) {
      setTimerPaused(true);
    }
    activeAttemptRef.current = { id: currentAttempt.id, status: currentAttempt.status };
    liveElapsedRef.current = currentAttempt.elapsedSeconds || 0;
  }, [currentAttempt?.id, currentAttempt?.status]);

  // Split Pane Resize
  const [splitRatio, setSplitRatio] = useState<number>(settings.splitRatio || 56);
  const draggingSplit = useRef(false);

  useEffect(() => {
    const onMove = (e: PointerEvent) => {
      if (!draggingSplit.current) return;
      const pct = Math.min(72, Math.max(34, (e.clientX / window.innerWidth) * 100));
      setSplitRatio(Math.round(pct));
    };
    const onUp = () => {
      if (draggingSplit.current) {
        draggingSplit.current = false;
        onUpdateSettings({ splitRatio });
      }
    };
    window.addEventListener('pointermove', onMove);
    window.addEventListener('pointerup', onUp);
    return () => {
      window.removeEventListener('pointermove', onMove);
      window.removeEventListener('pointerup', onUp);
    };
  }, [splitRatio, onUpdateSettings]);

  // Popovers & Modals state
  const [selectedWordPopup, setSelectedWordPopup] = useState<{
    word: string;
    lemma: string;
    sentence: string;
  } | null>(null);
  const [xraySentence, setXraySentence] = useState<string | null>(null);
  const [highlightedParaIdx, setHighlightedParaIdx] = useState<number | null>(null);
  const [toastMsg, setToastMsg] = useState<string | null>(null);
  const [gradingQid, setGradingQid] = useState<string | null>(null);
  const [ocrLoadingQid, setOcrLoadingQid] = useState<string | null>(null);
  const [tutorOpenQid, setTutorOpenQid] = useState<string | null>(null);
  const [tutorInput, setTutorInput] = useState<string>('');
  const [tutorLoading, setTutorLoading] = useState<boolean>(false);
  const [tutorStreamText, setTutorStreamText] = useState<Record<string, { content: string; reasoning: string }>>({});
  const tutorAbortRef = useRef<AbortController | null>(null);
  const [subjectiveRubricMode, setSubjectiveRubricMode] = useState<'strict' | 'lenient'>('strict');
  const [photoEnhancedQids, setPhotoEnhancedQids] = useState<Record<string, 'contrast' | 'binarize'>>({});
  const [ambientPreset, setAmbientPreset] = useState<AmbientPreset | 'off'>('off');
  const overtimeNotifiedRef = useRef<string | null>(null);

  useEffect(() => {
    return () => stopAmbientNoise();
  }, []);
  const [batchExporting, setBatchExporting] = useState<boolean>(false);
  const [photoPreviews, setPhotoPreviews] = useState<Record<string, string>>({});
  const [intensiveMode, setIntensiveMode] = useState<boolean>(
    initialViewMode === 'review_notes' || initialViewMode === 'intensive'
  );
  const [reviewRightMode, setReviewRightMode] = useState<'questions' | 'notes'>(
    initialViewMode === 'review_notes' ? 'notes' : 'questions'
  );
  const [showSubmitConfirm, setShowSubmitConfirm] = useState<boolean>(false);
  const [deleteTargetAttempt, setDeleteTargetAttempt] = useState<ExamAttempt | null>(null);
  const [highlightSignals, setHighlightSignals] = useState<boolean>(false);
  const [synonymLoadingQid, setSynonymLoadingQid] = useState<string | null>(null);
  const [synonymAddedQids, setSynonymAddedQids] = useState<Record<string, boolean>>({});
  const [inkUndoStack, setInkUndoStack] = useState<InkHistoryAction[]>([]);
  const [inkRedoStack, setInkRedoStack] = useState<InkHistoryAction[]>([]);
  const [isCompactViewport, setIsCompactViewport] = useState<boolean>(
    typeof window !== 'undefined' ? window.innerWidth < 900 : false
  );
  const [compactTab, setCompactTab] = useState<'left' | 'right'>('left');
  const [focusedQuestionId, setFocusedQuestionId] = useState<string | null>(null);
  const [editingMarginTarget, setEditingMarginTarget] = useState<{ key: string; title: string } | null>(null);
  const [editingMarginText, setEditingMarginText] = useState<string>('');
  const [imageLightboxOpen, setImageLightboxOpen] = useState<boolean>(false);
  const [draftPadOpen, setDraftPadOpen] = useState<boolean>(true);
  const [showLeftTopBtn, setShowLeftTopBtn] = useState<boolean>(false);
  const [showRightTopBtn, setShowRightTopBtn] = useState<boolean>(false);
  const [showMoreMenu, setShowMoreMenu] = useState<boolean>(false);
  const [showInkMenu, setShowInkMenu] = useState<boolean>(false);
  const leftPaneRef = useRef<HTMLDivElement>(null);
  const rightPaneRef = useRef<HTMLDivElement>(null);
  const questionCardRefs = useRef<Record<string, HTMLDivElement | null>>({});
  const optionSwipeStartRef = useRef<{ x: number; qid: string; key: string } | null>(null);

  useEffect(() => {
    const onResize = () => setIsCompactViewport(window.innerWidth < 900);
    window.addEventListener('resize', onResize);
    return () => window.removeEventListener('resize', onResize);
  }, []);

  const ankiItems = useLiveQuery(() => db.ankiQueue.toArray(), [], []);
  // 题型：自动判定 + 手动纠正（纠正存库，跨设备一致）
  const typeOverrides = useTypeOverrides();
  // #66 Words already added to Anki Queue so passages show subtle dotted underlines
  const collectedLemmas = useMemo(() => {
    const set = new Set<string>();
    for (const item of ankiItems || []) {
      if (item.lemma) set.add(item.lemma.toLowerCase());
      if (item.word) set.add(item.word.toLowerCase());
    }
    return set;
  }, [ankiItems]);

  // #76 Inline cloze / banked_cloze word preview keyed by question number
  const inlineBlankPreview = useMemo(() => {
    const map: Record<number, { chosenWord?: string; isCorrect?: boolean }> = {};
    if (
      !currentSection ||
      (currentSection.type !== 'cloze' && currentSection.type !== 'banked_cloze') ||
      !currentAttempt
    ) {
      return map;
    }
    for (const q of currentSection.questions) {
      const chosenKey = (currentAttempt.userAnswers[q.id] || '').trim().toUpperCase();
      if (!chosenKey) continue;
      const optText =
        q.options?.find((o) => o.key.toUpperCase() === chosenKey)?.text ||
        currentSection.wordBank?.find((w) => w.key.toUpperCase() === chosenKey)?.text ||
        chosenKey;
      const firstWord = optText.split(/\s+/)[0];
      const ok = isReviewMode ? chosenKey === q.answer.trim().toUpperCase() : undefined;
      map[q.number] = { chosenWord: firstWord, isCorrect: ok };
    }
    return map;
  }, [currentSection, currentAttempt, isReviewMode]);

  // #77 Match keywords from focused matching question stem
  const matchKeywords = useMemo(() => {
    const set = new Set<string>();
    if (currentSection?.type !== 'reading_match' || !focusedQuestionId) return set;
    const focusedQ = currentSection.questions.find((q) => q.id === focusedQuestionId);
    if (!focusedQ) return set;
    const stop = new Set(['that', 'this', 'with', 'from', 'they', 'their', 'there', 'which', 'what', 'when', 'were', 'been', 'have', 'more', 'most', 'about', 'into', 'than', 'also', 'some', 'many', 'such', 'according', 'people']);
    const words = focusedQ.stem.toLowerCase().match(/[a-z]{4,}/g) || [];
    for (const w of words) {
      if (!stop.has(w)) set.add(w);
    }
    return set;
  }, [currentSection, focusedQuestionId]);

  const [writingChecks, setWritingChecks] = useState<Record<string, boolean>>({});
  const [listeningSubOffset, setListeningSubOffset] = useState<number>(0);
  const [listeningTimeSec, setListeningTimeSec] = useState<number>(0);
  const [focusedListeningSegId, setFocusedListeningSegId] = useState<string | null>(null);
  const [listeningQJump, setListeningQJump] = useState<{ qNumber: number; nonce: number } | null>(null);
  const [listeningJumpReq, setListeningJumpReq] = useState<{
    startSec: number;
    endSec?: number;
    loopSegId?: string | null;
    autoPlay?: boolean;
    nonce: number;
  } | null>(null);

  const sectionSynonyms = useLiveQuery(
    async () => {
      if (!currentSection) return [] as SynonymPairExtraction[];
      return db.synonymCache.where('sectionId').equals(currentSection.id).toArray();
    },
    [currentSection?.id],
    [] as SynonymPairExtraction[]
  );

  const synonymsByQid = useMemo(() => {
    const map: Record<string, SynonymPairExtraction> = {};
    for (const item of sectionSynonyms || []) {
      map[item.questionId] = item;
    }
    return map;
  }, [sectionSynonyms]);

  const paraRefs = useRef<Record<number, HTMLDivElement | null>>({});

  const evidenceParaIndices = useMemo(() => {
    const s = new Set<number>();
    for (const q of currentSection?.questions || []) {
      if (typeof q.evidenceParaIndex === 'number') s.add(q.evidenceParaIndex);
    }
    return s;
  }, [currentSection?.questions]);

  useEffect(() => {
    if (
      !isReviewMode &&
      currentAttempt?.mode === 'strict' &&
      initialViewMode !== 'intensive'
    ) {
      setIntensiveMode(false);
    }
  }, [isReviewMode, currentAttempt?.mode, currentSection?.id, initialViewMode]);

  // Compute Objective Score Stats (kept above early return to satisfy Rules of Hooks)
  const objectiveStats = useMemo(() => {
    let totalObj = 0;
    let correctObj = 0;
    let earnedScore = 0;
    let maxObjScore = 0;
    const answers = currentAttempt?.userAnswers || {};
    for (const sec of activeSections) {
      for (const q of sec.questions) {
        if (q.options || sec.wordBank) {
          totalObj++;
          maxObjScore += q.score;
          const u = (answers[q.id] || '').trim().toUpperCase();
          if (u && u === q.answer.trim().toUpperCase()) {
            correctObj++;
            earnedScore += q.score;
          }
        }
      }
    }
    return { totalObj, correctObj, earnedScore, maxObjScore };
  }, [activeSections, currentAttempt?.userAnswers]);

  const showToast = (msg: string) => {
    setToastMsg(msg);
    window.setTimeout(() => setToastMsg((prev) => (prev === msg ? null : prev)), 2400);
  };

  const persistAttemptPatch = async (patch: Partial<ExamAttempt>) => {
    const base = currentAttempt || draftAttemptRef.current;
    if (!base) return;
    if (persistedIdsRef.current.has(base.id)) {
      await db.attempts.update(base.id, patch);
      return;
    }
    const created: ExamAttempt = {
      ...draftAttemptRef.current,
      ...patch,
      startedAt: Date.now(),
    };
    persistedIdsRef.current.add(created.id);
    draftAttemptRef.current = created;
    setDraftAttempt(created);
    await db.attempts.put(created);
    setActiveAttemptId(created.id);
  };

  const handleSelectOption = async (questionId: string, optionKey: string) => {
    if (!currentAttempt || isReviewMode) return;
    const nextAnswers = { ...currentAttempt.userAnswers, [questionId]: optionKey };
    await persistAttemptPatch({ userAnswers: nextAnswers });
  };

  const applyInkAction = async (action: InkHistoryAction, reverse: boolean) => {
    if (action.kind === 'add') {
      if (reverse) await db.inkStrokes.bulkDelete(action.strokes.map((s) => s.id));
      else await db.inkStrokes.bulkPut(action.strokes);
    } else if (action.kind === 'delete') {
      if (reverse) await db.inkStrokes.bulkPut(action.strokes);
      else await db.inkStrokes.bulkDelete(action.strokes.map((s) => s.id));
    } else if (action.kind === 'update') {
      await db.inkStrokes.bulkPut(reverse ? action.before : action.after);
    }
  };

  const handleUndoLastStroke = async () => {
    if (inkUndoStack.length > 0) {
      const last = inkUndoStack[inkUndoStack.length - 1];
      setInkUndoStack((prev) => prev.slice(0, -1));
      setInkRedoStack((prev) => [...prev.slice(-29), last]);
      await applyInkAction(last, true);
      return;
    }
    const visibleLayerStrokes = (sectionStrokes || [])
      .filter((s) => (s.layer === 'exam' ? inkConfig.showExamLayer : inkConfig.showReviewLayer))
      .sort((a, b) => b.createdAt - a.createdAt);
    if (visibleLayerStrokes.length > 0) {
      const removed = visibleLayerStrokes[0];
      await db.inkStrokes.delete(removed.id);
      setInkRedoStack((prev) => [...prev.slice(-29), { kind: 'add', strokes: [removed] }]);
    }
  };

  const handleRedoInk = async () => {
    if (inkRedoStack.length === 0) return;
    const next = inkRedoStack[inkRedoStack.length - 1];
    setInkRedoStack((prev) => prev.slice(0, -1));
    setInkUndoStack((prev) => [...prev.slice(-29), next]);
    await applyInkAction(next, false);
  };

  // Prevent accidental browser tab close / reload when an exam is in progress
  useEffect(() => {
    if (!currentAttempt || currentAttempt.status !== 'in_progress') return;
    const onBeforeUnload = (e: BeforeUnloadEvent) => {
      if (persistedIdsRef.current.has(currentAttempt.id)) {
        void db.attempts.update(currentAttempt.id, { elapsedSeconds: liveElapsedRef.current });
      }
      e.preventDefault();
      e.returnValue = '';
    };
    window.addEventListener('beforeunload', onBeforeUnload);
    return () => window.removeEventListener('beforeunload', onBeforeUnload);
  }, [currentAttempt?.id, currentAttempt?.status]);

  // Magic Keyboard shortcuts (J/K navigate questions, A-D/1-4 select option, Cmd/Ctrl+Z undo, Esc close)
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      const tag = (e.target as HTMLElement | null)?.tagName;
      if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT') return;

      if (e.key === 'Escape') {
        setSelectedWordPopup(null);
        setXraySentence(null);
        setImageLightboxOpen(false);
        setEditingMarginTarget(null);
        setShowMoreMenu(false);
        setShowInkMenu(false);
        setShowSubmitConfirm(false);
        setDeleteTargetAttempt(null);
        return;
      }
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'z') {
        e.preventDefault();
        if (e.shiftKey) void handleRedoInk();
        else void handleUndoLastStroke();
        return;
      }

      const qs = currentSection?.questions || [];
      if (e.key === ' ' && !isReviewMode) {
        e.preventDefault();
        const nextPaused = !timerPaused;
        setTimerPaused(nextPaused);
        if (!nextPaused) {
          void persistAttemptPatch({ elapsedSeconds: liveElapsedRef.current });
        }
        return;
      }
      if (e.key === 'Enter' && currentSection && currentSection.type !== 'writing') {
        e.preventDefault();
        if (!isReviewMode && currentAttempt?.mode === 'strict') {
          if (persistedIdsRef.current.has(currentAttempt.id)) {
            void db.attempts.update(currentAttempt.id, { mode: 'practice' });
          } else {
            setDraftAttempt((prev) => ({ ...prev, mode: 'practice' }));
          }
          setIntensiveMode(true);
        } else {
          setIntensiveMode((v) => !v);
        }
        return;
      }
      if (qs.length === 0) return;

      if (e.key === 'j' || e.key === 'J' || e.key === 'ArrowDown') {
        e.preventDefault();
        const idx = qs.findIndex((q) => q.id === focusedQuestionId);
        const nextQ = qs[Math.min(qs.length - 1, idx < 0 ? 0 : idx + 1)];
        if (nextQ) {
          setFocusedQuestionId(nextQ.id);
          questionCardRefs.current[nextQ.id]?.scrollIntoView({ behavior: 'smooth', block: 'center' });
        }
        return;
      }
      if (e.key === 'k' || e.key === 'K' || e.key === 'ArrowUp') {
        e.preventDefault();
        const idx = qs.findIndex((q) => q.id === focusedQuestionId);
        const prevQ = qs[Math.max(0, idx <= 0 ? 0 : idx - 1)];
        if (prevQ) {
          setFocusedQuestionId(prevQ.id);
          questionCardRefs.current[prevQ.id]?.scrollIntoView({ behavior: 'smooth', block: 'center' });
        }
        return;
      }

      const keyMap: Record<string, string> = { a: 'A', b: 'B', c: 'C', d: 'D', '1': 'A', '2': 'B', '3': 'C', '4': 'D' };
      const mapped = keyMap[e.key.toLowerCase()];
      if (mapped && !isReviewMode) {
        const targetQ = qs.find((q) => q.id === focusedQuestionId) || qs[0];
        if (targetQ?.options?.some((o) => o.key === mapped)) {
          e.preventDefault();
          void handleSelectOption(targetQ.id, mapped);
        }
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [currentSection, currentAttempt, focusedQuestionId, isReviewMode, timerPaused, inkUndoStack, inkRedoStack]);

  const blindMarkedSet = useMemo(
    () => new Set((currentAttempt?.blindMarkedWords || []).map((b) => b.lemma.toLowerCase())),
    [currentAttempt?.blindMarkedWords]
  );

  const usedMatchKeys = useMemo(
    () => new Set((currentSection?.questions || []).map((q) => currentAttempt?.userAnswers[q.id]).filter(Boolean)),
    [currentSection?.questions, currentAttempt?.userAnswers]
  );

  if (!currentSection || !currentAttempt) {
    return (
      <div className="flex h-full items-center justify-center text-sm text-[var(--text-secondary)]">
        正在加载考场卷面…
      </div>
    );
  }

  const sourceLabel = `${paper.year} ${paper.category === 'kaoyan1' ? '考研英一' : '六级'} · ${currentSection.title}`;

  const handleTapWord = async (payload: {
    word: string;
    lemma: string;
    sentence: string;
    paraIndex: number;
  }) => {
    // In Strict Exam mode BEFORE submission -> Blind-mark word without spoiling meaning!
    if (!isReviewMode && currentAttempt.mode === 'strict') {
      const existing = currentAttempt.blindMarkedWords || [];
      const existsIdx = existing.findIndex(
        (x) => x.lemma.toLowerCase() === payload.lemma.toLowerCase()
      );
      let nextList;
      if (existsIdx >= 0) {
        nextList = existing.filter((_, i) => i !== existsIdx);
        showToast(`已取消盲标: ${payload.lemma}`);
      } else {
        nextList = [
          ...existing,
          {
            word: payload.word,
            lemma: payload.lemma,
            sentence: payload.sentence,
            sectionId: currentSection.id,
            sectionTitle: currentSection.title,
            paperTitle: paper.title,
            paraIndex: payload.paraIndex,
            createdAt: Date.now(),
          },
        ];
        showToast(`⭐ 已盲标生词「${payload.lemma}」· 交卷后可一键收割进 Anki`);
      }
      await persistAttemptPatch({ blindMarkedWords: nextList });
      return;
    }

    // Practice Mode or Review Mode -> Immediately open dual-layer smart dictionary popover!
    setSelectedWordPopup({
      word: payload.word,
      lemma: payload.lemma,
      sentence: payload.sentence,
    });
  };

  const handleToggleExcludeOption = async (questionId: string, optionKey: string) => {
    if (isReviewMode) return;
    const cur = currentAttempt.excludedOptions?.[questionId] || [];
    const next = cur.includes(optionKey)
      ? cur.filter((k) => k !== optionKey)
      : [...cur, optionKey];
    await persistAttemptPatch({
      excludedOptions: { ...currentAttempt.excludedOptions, [questionId]: next },
    });
  };

  const handleToggleErrorTag = async (questionId: string, tag: ErrorReasonTag) => {
    const cur = currentAttempt.errorTags?.[questionId] || [];
    const next = cur.includes(tag) ? cur.filter((t) => t !== tag) : [...cur, tag];
    await persistAttemptPatch({
      errorTags: { ...currentAttempt.errorTags, [questionId]: next },
    });
  };

  const pushInkHistory = (action: InkHistoryAction) => {
    if (action.kind === 'add' && !persistedIdsRef.current.has(currentAttempt.id)) {
      void persistAttemptPatch({ elapsedSeconds: liveElapsedRef.current });
    }
    setInkUndoStack((prev) => [...prev.slice(-29), action]);
    setInkRedoStack([]);
  };

  const handleSubmitExam = async () => {
    await persistAttemptPatch({
      status: 'submitted',
      submittedAt: Date.now(),
      elapsedSeconds: liveElapsedRef.current,
    });
    setShowSubmitConfirm(false);
    if (currentSection.type === 'listening') {
      setIntensiveMode(true);
      setReviewRightMode('questions');
      showToast('🎉 已交卷并解锁「四步精听工坊」（支持连读解码 / 多档听写 / 定位原声）');
    } else {
      showToast('🎉 已交卷进入批改精读模式！画笔已自动切换为复盘红笔图层');
    }
  };

  const handleReopenAttempt = async () => {
    await reopenAttemptRecord(currentAttempt.id);
    setIntensiveMode(false);
    setReviewRightMode('questions');
    showToast('↩️ 已撤回为继续作答状态（原答案与笔迹均已保留）');
  };

  const handleConfirmDeleteAttempt = async () => {
    if (!deleteTargetAttempt) return;
    const target = deleteTargetAttempt;
    const isCurrent = target.id === currentAttempt.id;
    const remaining = (allMatchingAttempts || []).filter((a) => a.id !== target.id);
    const scopeIds = isSingleSectionMode && initialSectionId
      ? [initialSectionId]
      : paper.sections.map((s) => s.id);

    await deleteAttemptWithStrokes(target, scopeIds);
    setDeleteTargetAttempt(null);

    if (remaining.length > 0 && isCurrent) {
      setActiveAttemptId(remaining[remaining.length - 1].id);
    } else if (remaining.length === 0) {
      persistedIdsRef.current.delete(target.id);
      setDraftAttempt(makeFreshDraft(paper.id, initialSectionId));
      setActiveAttemptId(null);
      setIntensiveMode(false);
      setReviewRightMode('questions');
    }
    showToast(`🗑️ 已删除第 ${target.round} 刷记录`);
  };

  const handleStartNewBrushRound = async () => {
    const nextRound = (allMatchingAttempts?.[allMatchingAttempts.length - 1]?.round || 1) + 1;
    const newId = `att_${paper.id}_${initialSectionId || 'full'}_r${nextRound}_${Date.now()}`;
    const fresh: ExamAttempt = {
      id: newId,
      paperId: paper.id,
      sectionId: initialSectionId,
      round: nextRound,
      mode: 'strict',
      status: 'in_progress',
      startedAt: Date.now(),
      elapsedSeconds: 0,
      userAnswers: {},
      excludedOptions: {},
      errorTags: {},
      blindMarkedWords: [],
      aiFeedbacks: {},
      marginNotes: {},
    };
    await db.attempts.put(fresh);
    setActiveAttemptId(newId);
    showToast(`✨ 已开启无痕第 ${nextRound} 刷！历史笔迹与旧答案已隔离隐藏`);
  };

  const handleHarvestBlindWordsToApkg = async () => {
    const marks = currentAttempt.blindMarkedWords || [];
    if (marks.length === 0) {
      showToast('本篇暂无盲标生词，可直接点击文中任意单词制卡');
      return;
    }
    setBatchExporting(true);
    try {
      const deckName =
        paper.category === 'kaoyan1'
          ? settings.ankiKaoyanVocabDeck
          : settings.ankiCet6VocabDeck;
      const items: AnkiQueueItem[] = marks.map((m, idx) => {
        const local = lookupLocalVocab(m.lemma);
        const entry = local.entry;
        const dictMeanings = entry
          ? entry.meanings.map((x) => `${x.pos} ${x.def}`).join('；')
          : '待结合语境补充';
        const confusablesHtml = entry?.confusables?.length
          ? entry.confusables.map((c) => `<div><b>${c.word}</b>: ${c.meaning}</div>`).join('')
          : '';
        return {
          id: `anki_blind_${m.lemma}_${Date.now()}_${idx}`,
          kind: 'vocab_context',
          deckName,
          tags: [
            `${paper.year}_${m.sectionTitle.replace(/\s+/g, '')}`,
            ...(entry?.polysemy ? ['熟词僻义'] : []),
          ],
          word: m.word,
          lemma: m.lemma,
          phonetic: entry?.usPhonetic || entry?.ukPhonetic || '',
          contextSentence: m.sentence,
          contextMeaning: entry?.polysemy?.examMeaning || dictMeanings,
          isPolysemy: Boolean(entry?.polysemy),
          polysemyNote: entry?.polysemy
            ? `熟义：${entry.polysemy.commonMeaning} → 考研常考僻义：${entry.polysemy.examMeaning}`
            : '',
          dictMeanings,
          confusablesHtml,
          sourceLabel: `${paper.year} ${paper.category === 'kaoyan1' ? '考研英一' : '六级'} · ${m.sectionTitle}`,
          exportedToAnki: true,
          createdAt: Date.now(),
        };
      });
      const res = await exportBatchApkg(items);
      showToast(`✅ 已打包导出 ${res.count} 张盲标生词卡 (${res.filename})`);
    } catch (err) {
      showToast(err instanceof Error ? err.message : '导出 .apkg 失败');
    } finally {
      setBatchExporting(false);
    }
  };

  const jumpToEvidenceParagraph = (paraIdx: number) => {
    setIntensiveMode(false);
    setHighlightedParaIdx(paraIdx);
    window.setTimeout(() => {
      const el = paraRefs.current[paraIdx];
      if (el) {
        el.scrollIntoView({ behavior: 'smooth', block: 'center' });
      }
    }, 60);
    window.setTimeout(() => {
      setHighlightedParaIdx((prev) => (prev === paraIdx ? null : prev));
    }, 3200);
  };

  const handleSubjectiveOcr = async (q: QuestionItem, source: 'camera' | 'photos') => {
    setOcrLoadingQid(q.id);
    try {
      const res = await captureAndRecognizeHandwriting(source);
      setPhotoPreviews((prev) => ({ ...prev, [q.id]: res.previewDataUrl }));
      showToast('📷 照片已显示在下方：长按照片 → 全选 → 拷贝，再粘贴到答题框');
    } catch (err) {
      showToast(err instanceof Error ? err.message : '拍照取消或失败');
    } finally {
      setOcrLoadingQid(null);
    }
  };

  const handleGradeSubjective = async (q: QuestionItem) => {
    const ans = (currentAttempt.userAnswers[q.id] || '').trim();
    if (!ans) {
      showToast('请先输入或拍照识别你的作答内容');
      return;
    }
    if (
      currentSection.type !== 'translation_sentences' &&
      currentSection.type !== 'translation_passage' &&
      currentSection.type !== 'writing'
    ) {
      return;
    }
    setGradingQid(q.id);
    try {
      const fb = await gradeSubjectiveQuestion({
        category: paper.category,
        sectionType: currentSection.type,
        question: q,
        userAnswer: ans,
        contextPassage: currentSection.paragraphs.join('\n'),
        rubricMode: subjectiveRubricMode,
      });
      await persistAttemptPatch({
        aiFeedbacks: { ...currentAttempt.aiFeedbacks, [q.id]: fb },
      });
      showToast(`✨ 批改完成！得分：${fb.scoreAwarded} / ${fb.maxScore}`);
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'DeepSeek 批改失败');
    } finally {
      setGradingQid(null);
    }
  };

  const scrollToPassageBlank = (qNumber: number) => {
    const el = document.querySelector<HTMLElement>(`[data-blank-num="${qNumber}"]`);
    if (!el) return;
    el.scrollIntoView({ behavior: 'smooth', block: 'center' });
    el.classList.add('ring-2', 'ring-amber-500', 'bg-amber-400/35');
    window.setTimeout(() => {
      el.classList.remove('ring-2', 'ring-amber-500', 'bg-amber-400/35');
    }, 1500);
  };

  // Suggested target seconds
  const targetMinutes = isSingleSectionMode
    ? currentSection.suggestedMinutes
    : paper.durationMinutes;
  const fmtClock = (sec: number) => {
    const abs = Math.abs(sec);
    const m = Math.floor(abs / 60);
    const s = abs % 60;
    return `${sec < 0 ? '+' : ''}${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
  };

  const fontSizePx = Math.round(17 * (settings.fontSizeScale || 1));

  return (
    <div className="flex h-full w-full flex-col bg-[var(--bg-app)] text-[var(--text-primary)] safe-area-bottom">
      {/* Row 1: Calm Primary Header */}
      <header className="safe-area-top relative z-30 flex items-center justify-between gap-2 border-b border-[var(--border-subtle)] bg-[var(--bg-panel)] px-3.5 py-2">
        <div className="flex min-w-0 items-center gap-2">
          <button
            type="button"
            onClick={() => {
              if (currentAttempt.status === 'in_progress' && persistedIdsRef.current.has(currentAttempt.id)) {
                void db.attempts.update(currentAttempt.id, {
                  elapsedSeconds: liveElapsedRef.current,
                });
              }
              onBack();
            }}
            className="inline-flex shrink-0 items-center gap-1 rounded-lg px-2 py-1 text-xs font-semibold text-[var(--text-secondary)] hover:bg-[var(--bg-card)] hover:text-[var(--text-primary)] active:scale-95"
          >
            <ArrowLeft className="h-4 w-4" />
            <span>书架</span>
          </button>

          <span className="h-4 w-px shrink-0 bg-[var(--border-subtle)]" />

          <span className="truncate text-sm font-bold tracking-tight">{paper.title}</span>

          {/* Compact Multi-round pills */}
          <div className="hidden sm:flex shrink-0 items-center gap-1 rounded-lg bg-[var(--bg-card)] p-0.5">
            {(allMatchingAttempts || []).map((att) => {
              const isActive = att.id === currentAttempt.id;
              return (
                <div
                  key={att.id}
                  className={`inline-flex items-center overflow-hidden rounded-md text-[11px] font-semibold transition-colors ${
                    isActive
                      ? 'bg-[var(--bg-panel)] text-[var(--text-primary)] shadow-2xs'
                      : 'text-[var(--text-secondary)]'
                  }`}
                >
                  <button
                    type="button"
                    onClick={() => setActiveAttemptId(att.id)}
                    className="px-2 py-0.5"
                  >
                    第{att.round}刷{att.status === 'submitted' ? ' ✓' : ''}
                  </button>
                  {isActive && (
                    <button
                      type="button"
                      title={`删除第${att.round}刷记录`}
                      onClick={(e) => {
                        e.stopPropagation();
                        setDeleteTargetAttempt(att);
                      }}
                      className="pr-1.5 text-[var(--text-secondary)] hover:text-rose-600"
                    >
                      <Trash2 className="h-2.5 w-2.5" />
                    </button>
                  )}
                </div>
              );
            })}
          </div>
        </div>

        {/* Center / Right Controls */}
        <div className="flex shrink-0 items-center gap-1.5">
          {/* Isolated 1s Timer */}
          <ExamTimerButton
            attemptId={currentAttempt.id}
            attemptStatus={currentAttempt.status}
            initialElapsedSeconds={currentAttempt.elapsedSeconds || 0}
            targetMinutes={targetMinutes}
            timerPaused={timerPaused}
            isReviewMode={isReviewMode}
            isCurrentPersisted={isCurrentPersisted}
            persistedIdsRef={persistedIdsRef}
            liveElapsedRef={liveElapsedRef}
            onTogglePause={() => {
              const nextPaused = !timerPaused;
              setTimerPaused(nextPaused);
              if (!nextPaused) {
                void persistAttemptPatch({ elapsedSeconds: liveElapsedRef.current });
              }
            }}
            onOvertime={() => {
              if (overtimeNotifiedRef.current !== currentAttempt.id) {
                overtimeNotifiedRef.current = currentAttempt.id;
                showToast('⏱️ 已达本卷建议用时，保持节奏继续作答即可');
              }
            }}
          />

          {!isReviewMode ? (
            <>
              <button
                type="button"
                title={currentAttempt.mode === 'strict' ? '严格模考：点词先标生词，交卷后查词' : '自由练习：点击单词立即查词与拆句'}
                onClick={() => {
                  const nextMode = currentAttempt.mode === 'strict' ? 'practice' : 'strict';
                  if (persistedIdsRef.current.has(currentAttempt.id)) {
                    void db.attempts.update(currentAttempt.id, { mode: nextMode });
                  } else {
                    setDraftAttempt((prev) => ({ ...prev, mode: nextMode }));
                  }
                }}
                className={`inline-flex items-center gap-1 rounded-lg px-2.5 py-1 text-xs font-semibold transition-colors ${
                  currentAttempt.mode === 'strict'
                    ? 'bg-amber-500/12 text-amber-800 dark:text-amber-300'
                    : 'bg-emerald-500/12 text-emerald-800 dark:text-emerald-300'
                }`}
              >
                {currentAttempt.mode === 'strict' ? (
                  <ShieldAlert className="h-3.5 w-3.5" />
                ) : (
                  <BookOpenCheck className="h-3.5 w-3.5" />
                )}
                <span>{currentAttempt.mode === 'strict' ? '模考' : '自由练'}</span>
              </button>

              {currentSection.type !== 'writing' && (
                <button
                  type="button"
                  title={
                    currentAttempt.mode === 'strict'
                      ? '切换为自由练并进入逐句精读/精听'
                      : undefined
                  }
                  onClick={() => {
                    if (currentAttempt.mode === 'strict') {
                      if (persistedIdsRef.current.has(currentAttempt.id)) {
                        void db.attempts.update(currentAttempt.id, { mode: 'practice' });
                      } else {
                        setDraftAttempt((prev) => ({ ...prev, mode: 'practice' }));
                      }
                      setIntensiveMode(true);
                    } else {
                      setIntensiveMode((v) => !v);
                    }
                  }}
                  className={`inline-flex items-center gap-1 rounded-lg px-2.5 py-1 text-xs font-semibold transition-colors ${
                    intensiveMode
                      ? 'bg-indigo-600 text-white'
                      : 'bg-[var(--bg-card)] text-[var(--text-primary)] hover:bg-stone-500/15'
                  }`}
                >
                  <Microscope className="h-3.5 w-3.5" />
                  <span>
                    {intensiveMode ? '原卷' : currentSection.type === 'listening' ? '精听' : '精读'}
                  </span>
                </button>
              )}

              <button
                type="button"
                onClick={() => setShowSubmitConfirm(true)}
                className="rounded-lg bg-blue-600 px-3.5 py-1 text-xs font-bold text-white shadow-2xs hover:bg-blue-700 active:scale-95"
              >
                交卷
              </button>
            </>
          ) : (
            <>
              {/* Clean 3-way segmented control replacing noisy review banner */}
              <div className="flex items-center rounded-lg bg-[var(--bg-card)] p-0.5 text-xs font-semibold">
                <button
                  type="button"
                  onClick={() => {
                    setIntensiveMode(false);
                    setReviewRightMode('questions');
                  }}
                  className={`rounded-md px-2.5 py-1 transition-colors ${
                    !intensiveMode && reviewRightMode === 'questions'
                      ? 'bg-[var(--bg-panel)] text-[var(--text-primary)] shadow-2xs'
                      : 'text-[var(--text-secondary)]'
                  }`}
                >
                  原卷批注
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setIntensiveMode(true);
                    setReviewRightMode('questions');
                  }}
                  className={`rounded-md px-2.5 py-1 transition-colors ${
                    intensiveMode && reviewRightMode === 'questions'
                      ? 'bg-[var(--bg-panel)] text-[var(--text-primary)] shadow-2xs'
                      : 'text-[var(--text-secondary)]'
                  }`}
                >
                  {currentSection.type === 'listening' ? '全篇精听' : '逐句精读'}
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setIntensiveMode(true);
                    setReviewRightMode('notes');
                  }}
                  className={`rounded-md px-2.5 py-1 transition-colors ${
                    intensiveMode && reviewRightMode === 'notes'
                      ? 'bg-[var(--bg-panel)] text-[var(--text-primary)] shadow-2xs'
                      : 'text-[var(--text-secondary)]'
                  }`}
                >
                  笔记总览
                </button>
              </div>

              <button
                type="button"
                onClick={() => void handleStartNewBrushRound()}
                className="inline-flex items-center gap-1 rounded-lg bg-indigo-600 px-2.5 py-1 text-xs font-bold text-white shadow-2xs hover:bg-indigo-700 active:scale-95"
              >
                <RotateCcw className="h-3 w-3" />
                <span>第{(allMatchingAttempts?.[allMatchingAttempts.length - 1]?.round || 1) + 1}刷</span>
              </button>
            </>
          )}

          {/* Overflow Menu for secondary workspace utilities */}
          <div className="relative">
            <button
              type="button"
              title="更多工具（白噪音 / 导出PDF / 撤回 / Anki）"
              onClick={() => {
                setShowInkMenu(false);
                setShowMoreMenu((v) => !v);
              }}
              className={`rounded-lg p-1.5 transition-colors ${
                showMoreMenu || ambientPreset !== 'off'
                  ? 'bg-indigo-500/15 text-indigo-700 dark:text-indigo-300'
                  : 'bg-[var(--bg-card)] text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
              }`}
            >
              <MoreHorizontal className="h-4 w-4" />
            </button>

            {showMoreMenu && (
              <div
                onClick={(e) => e.stopPropagation()}
                className="absolute right-0 top-9 z-40 w-52 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-panel)] p-1.5 text-xs shadow-xl space-y-1"
              >
                <button
                  type="button"
                  onClick={() => {
                    const order: Array<AmbientPreset | 'off'> = ['off', 'brown', 'rain', 'cafe'];
                    const next = order[(order.indexOf(ambientPreset) + 1) % order.length];
                    setAmbientPreset(next);
                    if (next === 'off') {
                      stopAmbientNoise();
                      showToast('🔇 已关闭沉浸白噪音');
                    } else {
                      startAmbientNoise(next);
                      showToast(
                        next === 'rain' ? '🌧️ 白噪音：细雨' : next === 'cafe' ? '☕ 白噪音：咖啡厅' : '🎧 白噪音：自习室'
                      );
                    }
                  }}
                  className="flex w-full items-center justify-between rounded-lg px-2.5 py-2 hover:bg-[var(--bg-card)]"
                >
                  <span className="inline-flex items-center gap-2 font-medium">
                    <Headphones className="h-3.5 w-3.5 text-indigo-600" /> 考场白噪音
                  </span>
                  <span className="text-[11px] text-[var(--text-secondary)]">
                    {ambientPreset === 'off' ? '关' : ambientPreset === 'rain' ? '细雨' : ambientPreset === 'cafe' ? '咖啡厅' : '自习室'}
                  </span>
                </button>

                <button
                  type="button"
                  onClick={() => {
                    const cur = settings.readingFontFamily || 'serif';
                    const idx = READING_FONT_OPTIONS.findIndex((o) => o.key === cur);
                    const next = READING_FONT_OPTIONS[(idx + 1) % READING_FONT_OPTIONS.length];
                    onUpdateSettings({ readingFontFamily: next.key });
                    showToast(`🔤 已切换字体：${next.label}`);
                  }}
                  className="flex w-full items-center justify-between rounded-lg px-2.5 py-2 hover:bg-[var(--bg-card)]"
                >
                  <span className="font-medium">🔤 阅读字体</span>
                  <span className="text-[11px] font-semibold text-indigo-600 dark:text-indigo-300">
                    {(READING_FONT_OPTIONS.find((o) => o.key === (settings.readingFontFamily || 'serif')) || READING_FONT_OPTIONS[0]).label}
                  </span>
                </button>

                <button
                  type="button"
                  onClick={() => {
                    setShowMoreMenu(false);
                    exportAnnotatedPaperPdf(paper, currentSection, currentAttempt, sectionStrokes || []);
                  }}
                  className="flex w-full items-center gap-2 rounded-lg px-2.5 py-2 font-medium hover:bg-[var(--bg-card)]"
                >
                  <FileDown className="h-3.5 w-3.5 text-blue-600" /> 导出含笔迹 PDF
                </button>

                {isReviewMode && (
                  <button
                    type="button"
                    onClick={() => {
                      setShowMoreMenu(false);
                      void handleReopenAttempt();
                    }}
                    className="flex w-full items-center gap-2 rounded-lg px-2.5 py-2 font-medium hover:bg-[var(--bg-card)]"
                  >
                    <RotateCcw className="h-3.5 w-3.5 text-amber-600" /> 撤回继续作答
                  </button>
                )}

                {isReviewMode && (currentAttempt.blindMarkedWords?.length || 0) > 0 && (
                  <button
                    type="button"
                    disabled={batchExporting}
                    onClick={() => {
                      setShowMoreMenu(false);
                      void handleHarvestBlindWordsToApkg();
                    }}
                    className="flex w-full items-center gap-2 rounded-lg px-2.5 py-2 font-semibold text-emerald-700 hover:bg-emerald-500/10 dark:text-emerald-300"
                  >
                    <BookmarkCheck className="h-3.5 w-3.5" />
                    <span>收割 {currentAttempt.blindMarkedWords.length} 个盲标词 → Anki</span>
                  </button>
                )}
              </div>
            )}
          </div>
        </div>
      </header>

      {/* Row 2: Slim GoodNotes Pen Bar + Section Switcher / Quiet Review Stats */}
      <div className="relative z-20 flex flex-wrap items-center justify-between gap-2 border-b border-[var(--border-subtle)] bg-[var(--bg-card)]/75 px-3.5 py-1.5">
        <div className="flex min-w-0 items-center gap-1.5 overflow-x-auto">
          {activeSections.length > 1 ? (
            activeSections.map((sec) => (
              <button
                key={sec.id}
                type="button"
                onClick={() => setCurrentSectionId(sec.id)}
                className={`shrink-0 rounded-lg px-2.5 py-1 text-xs font-semibold transition-colors ${
                  sec.id === currentSection.id
                    ? 'bg-[var(--bg-panel)] text-[var(--text-primary)] shadow-2xs'
                    : 'text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
                }`}
              >
                {sec.title}
              </button>
            ))
          ) : isReviewMode && objectiveStats.totalObj > 0 ? (
            <div className="flex items-center gap-2 text-xs">
              <span className="font-bold text-emerald-700 dark:text-emerald-300">
                正确率 {objectiveStats.correctObj}/{objectiveStats.totalObj}（
                {Math.round((objectiveStats.correctObj / objectiveStats.totalObj) * 100)}%）
              </span>
              <span className="text-[var(--text-secondary)]">
                得分 {objectiveStats.earnedScore}/{objectiveStats.maxObjScore}
              </span>
              {(currentAttempt.blindMarkedWords?.length || 0) > 0 && (
                <button
                  type="button"
                  disabled={batchExporting}
                  onClick={() => void handleHarvestBlindWordsToApkg()}
                  className="rounded-md bg-emerald-600/15 px-2 py-0.5 text-[11px] font-bold text-emerald-700 hover:bg-emerald-600/25 dark:text-emerald-300"
                >
                  收割 {currentAttempt.blindMarkedWords.length} 词
                </button>
              )}
            </div>
          ) : (
            <span className="text-xs font-semibold text-[var(--text-secondary)]">
              {currentSection.title} · 建议 {currentSection.suggestedMinutes} 分钟
            </span>
          )}
        </div>

        {/* GoodNotes-style Unified Compact Pen Palette */}
        <div className="flex flex-wrap items-center gap-1.5">
          <button
            type="button"
            title="开启时：Apple Pencil 落笔即写，手指只管滑屏与点词"
            onClick={() => setInkConfig((c) => ({ ...c, enabled: !c.enabled }))}
            className={`inline-flex items-center gap-1 rounded-lg px-2 py-1 text-xs font-semibold transition-colors ${
              inkConfig.enabled
                ? isReviewMode
                  ? 'bg-rose-500/15 text-rose-700 dark:text-rose-300'
                  : 'bg-blue-500/15 text-blue-700 dark:text-blue-300'
                : 'bg-[var(--bg-panel)] text-[var(--text-secondary)]'
            }`}
          >
            <PenTool className="h-3 w-3" />
            <span>{inkConfig.enabled ? (isReviewMode ? '红笔复盘' : '笔写开') : '笔暂停'}</span>
          </button>

          {/* Segmented Drawing Tools */}
          <div className="flex items-center rounded-lg bg-[var(--bg-panel)] p-0.5">
            {[
              { k: 'pen' as const, label: '钢笔', icon: PenTool, onPick: () => setInkConfig((c) => ({ ...c, tool: 'pen', size: 3.0 })) },
              { k: 'highlighter' as const, label: '荧光', icon: Highlighter, onPick: () => setInkConfig((c) => ({ ...c, tool: 'highlighter', color: '#eab308', size: 6.5 })) },
              { k: 'lasso' as const, label: '套索', icon: Lasso, onPick: () => setInkConfig((c) => ({ ...c, tool: 'lasso' })) },
              { k: 'eraser' as const, label: '橡皮', icon: Eraser, onPick: () => setInkConfig((c) => ({ ...c, tool: 'eraser' })) },
            ].map((t) => {
              const Icon = t.icon;
              const active = inkConfig.tool === t.k;
              return (
                <button
                  key={t.k}
                  type="button"
                  onClick={t.onPick}
                  className={`inline-flex items-center gap-1 rounded-md px-2 py-1 text-[11px] font-semibold transition-colors ${
                    active
                      ? t.k === 'eraser'
                        ? 'bg-rose-600 text-white'
                        : t.k === 'highlighter'
                        ? 'bg-amber-400 text-stone-950'
                        : 'bg-stone-800 text-white dark:bg-stone-100 dark:text-stone-900'
                      : 'text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
                  }`}
                >
                  <Icon className="h-3 w-3" />
                  <span className="hidden md:inline">{t.label}</span>
                </button>
              );
            })}
          </div>

          {/* Color Dots */}
          <div className="flex items-center gap-1 px-0.5">
            {[
              { c: '#1d4ed8', label: '蓝' },
              { c: '#15803d', label: '绿' },
              { c: '#eab308', label: '黄' },
              { c: '#dc2626', label: '红' },
              { c: '#1f2937', label: '黑' },
            ].map((sw) => (
              <button
                key={sw.c}
                type="button"
                title={sw.label}
                onClick={() => setInkConfig((prev) => ({ ...prev, color: sw.c }))}
                style={{ backgroundColor: sw.c }}
                className={`h-4 w-4 rounded-full border transition-transform ${
                  inkConfig.color === sw.c
                    ? 'scale-120 border-white ring-2 ring-blue-500'
                    : 'border-black/15 opacity-80 hover:opacity-100'
                }`}
              />
            ))}
          </div>

          {/* Undo / Redo */}
          <div className="flex items-center rounded-lg bg-[var(--bg-panel)] p-0.5">
            <button
              type="button"
              title="撤销 (Cmd/Ctrl+Z)"
              onClick={() => void handleUndoLastStroke()}
              className="rounded-md p-1 text-[var(--text-secondary)] hover:bg-[var(--bg-card)] hover:text-[var(--text-primary)]"
            >
              <Undo2 className="h-3.5 w-3.5" />
            </button>
            <button
              type="button"
              title="重做"
              disabled={inkRedoStack.length === 0}
              onClick={() => void handleRedoInk()}
              className="rounded-md p-1 text-[var(--text-secondary)] hover:bg-[var(--bg-card)] hover:text-[var(--text-primary)] disabled:opacity-35"
            >
              <Redo2 className="h-3.5 w-3.5" />
            </button>
          </div>

          <div className="relative">
            <button
              type="button"
              title="画笔与阅读辅助选项"
              onClick={() => {
                setShowMoreMenu(false);
                setShowInkMenu((v) => !v);
              }}
              className={`rounded-lg px-2 py-1 text-[11px] font-semibold ${
                showInkMenu || highlightSignals || inkConfig.allowTouchOrMouseDraw || !inkConfig.showExamLayer
                  ? 'bg-stone-700 text-white dark:bg-stone-200 dark:text-stone-900'
                  : 'bg-[var(--bg-panel)] text-[var(--text-secondary)]'
              }`}
            >
              辅助 ▾
            </button>

            {showInkMenu && (
              <div
                onClick={(e) => e.stopPropagation()}
                className="absolute right-0 top-8 z-40 w-52 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-panel)] p-1.5 text-xs shadow-xl space-y-1"
              >
                <button
                  type="button"
                  onClick={() => setInkConfig((c) => ({ ...c, scribbleToErase: !c.scribbleToErase }))}
                  className="flex w-full items-center justify-between rounded-lg px-2.5 py-2 hover:bg-[var(--bg-card)]"
                >
                  <span>涂抹擦除手势</span>
                  <span className={inkConfig.scribbleToErase ? 'font-bold text-blue-600' : 'text-[var(--text-secondary)]'}>
                    {inkConfig.scribbleToErase ? '开' : '关'}
                  </span>
                </button>
                <button
                  type="button"
                  onClick={() =>
                    setInkConfig((c) => ({
                      ...c,
                      showExamLayer: !c.showExamLayer,
                      showReviewLayer: !c.showExamLayer,
                    }))
                  }
                  className="flex w-full items-center justify-between rounded-lg px-2.5 py-2 hover:bg-[var(--bg-card)]"
                >
                  <span className="inline-flex items-center gap-1.5">
                    {inkConfig.showExamLayer ? <Eye className="h-3.5 w-3.5" /> : <EyeOff className="h-3.5 w-3.5" />}
                    显示手写笔迹
                  </span>
                  <span className={inkConfig.showExamLayer ? 'font-bold text-blue-600' : 'text-[var(--text-secondary)]'}>
                    {inkConfig.showExamLayer ? '开' : '隐藏'}
                  </span>
                </button>
                <button
                  type="button"
                  onClick={() => setHighlightSignals((v) => !v)}
                  className="flex w-full items-center justify-between rounded-lg px-2.5 py-2 hover:bg-[var(--bg-card)]"
                >
                  <span>路标逻辑词雷达</span>
                  <span className={highlightSignals ? 'font-bold text-rose-600' : 'text-[var(--text-secondary)]'}>
                    {highlightSignals ? '开' : '关'}
                  </span>
                </button>
                {currentSection && currentSection.questions.length > 0 && (
                  <button
                    type="button"
                    onClick={() => {
                      setShowQuestionFloat((v) => !v);
                      setShowInkMenu(false);
                    }}
                    className="flex w-full items-center justify-between rounded-lg px-2.5 py-2 hover:bg-[var(--bg-card)]"
                  >
                    <span>📌 题目对照浮窗</span>
                    <span className={showQuestionFloat ? 'font-bold text-indigo-600' : 'text-[var(--text-secondary)]'}>
                      {showQuestionFloat ? '开' : '关'}
                    </span>
                  </button>
                )}
                <button
                  type="button"
                  onClick={() =>
                    setInkConfig((c) => ({ ...c, allowTouchOrMouseDraw: !c.allowTouchOrMouseDraw }))
                  }
                  className="flex w-full items-center justify-between rounded-lg px-2.5 py-2 hover:bg-[var(--bg-card)]"
                >
                  <span className="inline-flex items-center gap-1.5">
                    <Hand className="h-3.5 w-3.5" /> 手指/鼠标绘图
                  </span>
                  <span className={inkConfig.allowTouchOrMouseDraw ? 'font-bold text-purple-600' : 'text-[var(--text-secondary)]'}>
                    {inkConfig.allowTouchOrMouseDraw ? '允许' : '仅笔'}
                  </span>
                </button>
                <button
                  type="button"
                  data-testid="clear-section-ink-btn"
                  onClick={async () => {
                    const targets = (sectionStrokes || []).filter((s) =>
                      s.layer === 'exam' ? inkConfig.showExamLayer : inkConfig.showReviewLayer
                    );
                    setShowInkMenu(false);
                    if (targets.length === 0) {
                      showToast('当前可见图层暂无可清空的手写笔迹');
                      return;
                    }
                    await db.inkStrokes.bulkDelete(targets.map((s) => s.id));
                    pushInkHistory({ kind: 'delete', strokes: targets });
                    showToast(`🧹 已清空本节 ${targets.length} 笔手写笔记（可点撤销恢复）`);
                  }}
                  className="flex w-full items-center justify-between rounded-lg border-t border-[var(--border-subtle)]/70 px-2.5 py-2 text-rose-600 hover:bg-rose-500/10 dark:text-rose-400"
                >
                  <span className="inline-flex items-center gap-1.5 font-semibold">
                    <Trash2 className="h-3.5 w-3.5" /> 清空本节手写笔迹
                  </span>
                  <span className="text-[10px] opacity-80">可撤销</span>
                </button>
              </div>
            )}
          </div>
        </div>
      </div>

      {/* Slim Review Summary Strip ONLY when multi-section paper hides accuracy above */}
      {isReviewMode && activeSections.length > 1 && objectiveStats.totalObj > 0 && (
        <div className="flex items-center justify-between border-b border-[var(--border-subtle)] bg-[var(--bg-panel)] px-4 py-1.5 text-xs">
          <span className="font-semibold text-emerald-700 dark:text-emerald-300">
            本节正确率 {objectiveStats.correctObj}/{objectiveStats.totalObj}（
            {Math.round((objectiveStats.correctObj / objectiveStats.totalObj) * 100)}% · {objectiveStats.earnedScore}/{objectiveStats.maxObjScore}分）
          </span>
          {(currentAttempt.blindMarkedWords?.length || 0) > 0 && (
            <button
              type="button"
              disabled={batchExporting}
              onClick={() => void handleHarvestBlindWordsToApkg()}
              className="rounded-md bg-emerald-600 px-2.5 py-0.5 text-[11px] font-bold text-white"
            >
              收割 {currentAttempt.blindMarkedWords.length} 盲标词
            </button>
          )}
        </div>
      )}

      {/* Compact iPad Portrait / Split-View Switcher (< 900px) */}
      {isCompactViewport && (
        <div className="flex border-b border-[var(--border-subtle)] bg-[var(--bg-panel)] px-3 py-1.5 gap-2">
          <button
            type="button"
            onClick={() => setCompactTab('left')}
            className={`flex-1 rounded-xl py-1.5 text-xs font-bold ${
              compactTab === 'left'
                ? 'bg-blue-600 text-white'
                : 'bg-[var(--bg-card)] text-[var(--text-secondary)]'
            }`}
          >
            📄 {intensiveMode ? '逐句精读与骨架' : '原文与手写批注'}
          </button>
          <button
            type="button"
            onClick={() => setCompactTab('right')}
            className={`flex-1 rounded-xl py-1.5 text-xs font-bold ${
              compactTab === 'right'
                ? 'bg-blue-600 text-white'
                : 'bg-[var(--bg-card)] text-[var(--text-secondary)]'
            }`}
          >
            📝 {isReviewMode && reviewRightMode === 'notes' ? '复习笔记全览' : `答题与解析 (${currentSection.questions.length}题)`}
          </button>
        </div>
      )}

      {/* Main Split View Container (Supports Left-Handed Mirror & Compact Viewport) */}
      <div
        className={`relative flex flex-1 overflow-hidden ${
          !isCompactViewport && settings.leftHandedMode ? 'flex-row-reverse' : ''
        }`}
      >
        {/* LEFT PANE: Source Passage / Cartoon / Listening Player + Margin Notes */}
        <div
          ref={leftPaneRef}
          onScroll={(e) => setShowLeftTopBtn((e.currentTarget.scrollTop || 0) > 260)}
          style={{ width: isCompactViewport ? '100%' : `${splitRatio}%` }}
          className={`ipad-scroll relative h-full border-r border-[var(--border-subtle)] bg-[var(--bg-panel)] p-5 ${
            isCompactViewport && compactTab !== 'left' ? 'hidden' : ''
          }`}
        >
          <div className="mx-auto max-w-4xl space-y-4 pb-20">
            <div className="flex items-baseline justify-between border-b border-[var(--border-subtle)] pb-2">
              <div>
                <h2 className="text-lg font-extrabold">{currentSection.title}</h2>
                {currentSection.subtitle && (
                  <p className="text-xs text-[var(--text-secondary)]">{currentSection.subtitle}</p>
                )}
              </div>
              <span className="text-xs text-[var(--text-secondary)]">
                建议用时 {currentSection.suggestedMinutes} 分钟
              </span>
            </div>

            {currentSection.directions && (
              <div className="rounded-xl bg-[var(--bg-card)] px-3.5 py-2.5 text-xs italic text-[var(--text-secondary)]">
                {currentSection.directions}
              </div>
            )}

            {/* Listening Player Bar for CET-6 */}
            {currentSection.type === 'listening' && (
              <ListeningPlayerBar
                sectionId={currentSection.id}
                audioUrl={currentSection.audioUrl}
                hqAudioUrl={currentSection.hqAudioUrl}
                segments={currentSection.transcriptSegments}
                isReviewMode={isReviewMode}
                compactTranscript={intensiveMode}
                subOffsetSec={listeningSubOffset}
                onSubOffsetChange={setListeningSubOffset}
                jumpRequest={listeningJumpReq}
                onTimeUpdate={(sec) => setListeningTimeSec(sec)}
              />
            )}

            {/* Cartoon / Picture Prompt Box for Kaoyan Writing Part B */}
            {(currentSection.imageDesc || currentSection.imageUrl || currentSection.imageSvg) && (
              <div className="rounded-2xl border-2 border-dashed border-amber-500/40 bg-amber-500/[0.06] p-4 space-y-2.5">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="text-xs font-bold text-amber-700 dark:text-amber-300">
                    {paper.category === 'cet6'
                      ? '📊 六级图表作文（Writing）数据图示：'
                      : paper.category === 'kaoyan2'
                      ? '📊 考研英二图表作文（Part B）数据图示：'
                      : '🖼️ 考研英一图画/图表作文（Part B）原题图示：'}
                  </div>
                  <div className="flex items-center gap-1.5">
                    {(currentSection.imageUrl || currentSection.imageSvg) && (
                      <button
                        type="button"
                        onClick={() => setImageLightboxOpen(true)}
                        className="inline-flex items-center gap-1 rounded-lg bg-[var(--bg-panel)] px-2 py-1 text-[11px] font-semibold hover:bg-amber-500/15"
                      >
                        <Maximize2 className="h-3 w-3" /> 大图查看
                      </button>
                    )}
                    <button
                      type="button"
                      onClick={() => setShowWritingNotes(true)}
                      className="inline-flex items-center gap-1 rounded-lg bg-indigo-600/12 px-2 py-1 text-[11px] font-semibold text-indigo-700 hover:bg-indigo-600/20 dark:text-indigo-300"
                    >
                      <span>✍️ 作文背诵笔记</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => setDraftPadOpen((v) => !v)}
                      className={`inline-flex items-center gap-1 rounded-lg px-2 py-1 text-[11px] font-semibold ${
                        draftPadOpen ? 'bg-amber-600 text-white' : 'bg-[var(--bg-panel)]'
                      }`}
                    >
                      <Edit3 className="h-3 w-3" /> {draftPadOpen ? '收起草稿板' : '考场提纲草稿板'}
                    </button>
                  </div>
                </div>
                {currentSection.imageUrl ? (
                  <div
                    onClick={() => setImageLightboxOpen(true)}
                    className="my-2 flex justify-center cursor-zoom-in"
                  >
                    <img
                      src={currentSection.imageUrl}
                      alt="考研写作 Part B 真题原图"
                      className="max-h-80 w-auto max-w-full rounded-xl border border-[var(--border-subtle)] bg-white p-1.5 object-contain shadow-2xs"
                    />
                  </div>
                ) : currentSection.imageSvg ? (
                  <div
                    onClick={() => setImageLightboxOpen(true)}
                    className="my-2 flex justify-center cursor-zoom-in [&>svg]:h-auto [&>svg]:w-full [&>svg]:max-w-[560px] [&>svg]:rounded-xl [&>svg]:shadow-2xs"
                    dangerouslySetInnerHTML={{ __html: currentSection.imageSvg }}
                  />
                ) : null}
                <p className="mt-1 text-sm leading-relaxed">{currentSection.imageDesc}</p>
                {draftPadOpen && (
                  <InkAnchorOverlay
                    paperId={paper.id}
                    sectionId={currentSection.id}
                    anchorId="writing-draft-pad"
                    round={currentRound}
                    currentLayer={isReviewMode ? 'review' : 'exam'}
                    inkConfig={inkConfig}
                    strokes={strokesByAnchor['writing-draft-pad'] || []}
                    onInkHistoryPush={pushInkHistory}
                    onPencilToggleTool={() =>
                      setInkConfig((c) => ({ ...c, tool: c.tool === 'eraser' ? 'pen' : 'eraser' }))
                    }
                    className="mt-2 min-h-48 rounded-xl border border-amber-500/35 bg-[var(--bg-panel)] p-3"
                  >
                    <div className="text-[11px] text-[var(--text-secondary)] select-none">
                      ✍️ 考场构思草稿区（1. 画面描述 2. 寓意阐释 3. 辩证利弊/正反 4. 对策建议 5. 总结展望）
                    </div>
                  </InkAnchorOverlay>
                )}
              </div>
            )}

            {/* Shared Word Bank / 7-Choose-5 Options Card */}
            {currentSection.wordBank && currentSection.wordBank.length > 0 && (
              <div className="rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-card)] p-3.5">
                <div className="mb-2 text-xs font-bold text-[var(--text-secondary)] uppercase">
                  📌 备选词库 / 选项池（已选选项自动半透明防重选，支持点击单词查词）
                </div>
                <div className="flex flex-wrap gap-2">
                  {currentSection.wordBank.map((wb) => {
                    const isUsed = usedMatchKeys.has(wb.key);
                    return (
                      <div
                        key={wb.key}
                        className={`flex items-center gap-1.5 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-panel)] px-2.5 py-1.5 text-xs transition-opacity ${
                          isUsed ? 'line-through opacity-45' : ''
                        }`}
                      >
                        <b className="text-blue-600 dark:text-blue-400">[{wb.key}]</b>
                        <InteractiveParagraph
                          text={wb.text}
                          paraIndex={99}
                          showParaBadge={false}
                          inline
                          blindMarkedLemmas={blindMarkedSet}
                          showSentenceXrayButton={false}
                          fontSizePx={fontSizePx - 2}
                          onTapWord={(p) => void handleTapWord(p)}
                        />
                      </div>
                    );
                  })}
                </div>
              </div>
            )}

            {/* #4 Reading Paragraph & Question Distribution Locator Bar */}
            {!intensiveMode &&
              (currentSection.type === 'reading_mcq' || currentSection.type === 'reading_match') &&
              currentSection.paragraphs.length > 1 && (
                <div className="flex flex-wrap items-center gap-1.5 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-card)]/75 px-3 py-1.5 text-[11px]">
                  <span className="font-bold text-[var(--text-secondary)]">📍 段落定位标尺：</span>
                  {currentSection.paragraphs.map((_, pIdx) => {
                    const hitQs = (isReviewMode || currentAttempt.mode === 'practice')
                      ? currentSection.questions.filter((q) => q.evidenceParaIndex === pIdx)
                      : [];
                    const hasHit = hitQs.length > 0;
                    const isFocused = highlightedParaIdx === pIdx;
                    return (
                      <button
                        key={pIdx}
                        type="button"
                        onClick={() => jumpToEvidenceParagraph(pIdx)}
                        className={`inline-flex items-center gap-1 rounded-lg px-2 py-0.5 font-mono font-semibold transition-colors ${
                          isFocused
                            ? 'bg-amber-500 text-white shadow-2xs'
                            : hasHit
                            ? 'bg-indigo-500/15 text-indigo-700 ring-1 ring-indigo-500/35 hover:bg-indigo-500/25 dark:text-indigo-200'
                            : 'bg-[var(--bg-panel)] text-[var(--text-secondary)] hover:bg-stone-500/15'
                        }`}
                      >
                        <span>P{pIdx + 1}</span>
                        {hasHit && (
                          <span className="text-[10px] font-bold">
                            ({hitQs.map((q) => `Q${q.number}`).join('/')})
                          </span>
                        )}
                      </button>
                    );
                  })}
                </div>
              )}

            {/* Unified Full-Sheet Passage + Pure-Handwriting Margin Pad (drawable between & across paragraphs!) */}
            {intensiveMode && currentSection.type === 'listening' ? (
              <Suspense fallback={<div className="p-6 text-center text-xs text-[var(--text-secondary)]">正在加载精听视图…</div>}>
                <IntensiveListeningView
                  section={currentSection}
                  paperId={paper.id}
                  round={currentRound}
                  inkConfig={inkConfig}
                  strokesByAnchor={strokesByAnchor}
                  onInkHistoryPush={pushInkHistory}
                  onPencilToggleTool={() =>
                    setInkConfig((c) => ({ ...c, tool: c.tool === 'eraser' ? 'pen' : 'eraser' }))
                  }
                  userAnswers={currentAttempt.userAnswers}
                  isReviewMode={isReviewMode}
                  blindMarkedLemmas={blindMarkedSet}
                  currentTimeSec={listeningTimeSec}
                  subOffsetSec={listeningSubOffset}
                  focusedSegId={focusedListeningSegId}
                  questionJumpRequest={listeningQJump}
                  fontSizePx={fontSizePx}
                  onJumpAudio={(seg, loop) => {
                    setFocusedListeningSegId(seg.id);
                    setListeningJumpReq({
                      startSec: Math.max(0, seg.startSec + listeningSubOffset),
                      endSec: seg.endSec + listeningSubOffset,
                      loopSegId: loop ? seg.id : null,
                      autoPlay: true,
                      nonce: Date.now() + Math.random(),
                    });
                  }}
                  onSubOffsetChange={setListeningSubOffset}
                  onTapWord={(p) => void handleTapWord(p)}
                  onJumpToQuestion={(qNum) => {
                    const targetQ = currentSection.questions.find((qq) => qq.number === qNum);
                    if (targetQ) {
                      setFocusedQuestionId(targetQ.id);
                      questionCardRefs.current[targetQ.id]?.scrollIntoView({ behavior: 'smooth', block: 'center' });
                    }
                  }}
                  onToast={showToast}
                />
              </Suspense>
            ) : intensiveMode ? (
              <Suspense fallback={<div className="p-6 text-center text-xs text-[var(--text-secondary)]">正在加载精读视图…</div>}>
                <IntensiveReadingView
                  section={currentSection}
                  category={paper.category}
                  paperId={paper.id}
                  round={currentRound}
                  inkConfig={inkConfig}
                  intensiveStrokes={strokesByAnchor['intensive-sheet'] || []}
                  onInkHistoryPush={pushInkHistory}
                  blindMarkedLemmas={blindMarkedSet}
                  highlightSignals={highlightSignals}
                  fontSizePx={fontSizePx}
                  fontFamily={settings.readingFontFamily || 'serif'}
                  evidenceParaIndices={evidenceParaIndices}
                  onTapWord={(p) => void handleTapWord(p)}
                  onToast={showToast}
                />
              </Suspense>
            ) : currentSection.type === 'listening' ? (
              <div className="space-y-4">
                {currentSection.paragraphs.length > 0 && (
                  <div className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-card)]/60 px-3.5 py-2.5 text-xs text-[var(--text-secondary)] space-y-1">
                    {currentSection.paragraphs.map((dirText, dIdx) => (
                      <div key={dIdx} className="leading-relaxed">
                        {dirText}
                      </div>
                    ))}
                  </div>
                )}

                <div className="flex items-center justify-between px-0.5 text-[11px] font-semibold text-[var(--text-secondary)]">
                  <span>听力分篇速记草稿区</span>
                </div>

                {[
                  { id: 'conv1', sec: 'Section A', title: '对话一 · Conversation 1', qRange: [1, 4] as [number, number] },
                  { id: 'conv2', sec: 'Section A', title: '对话二 · Conversation 2', qRange: [5, 8] as [number, number] },
                  { id: 'pass1', sec: 'Section B', title: '短文一 · Passage 1', qRange: [9, 11] as [number, number] },
                  { id: 'pass2', sec: 'Section B', title: '短文二 · Passage 2', qRange: [12, 15] as [number, number] },
                  { id: 'lect1', sec: 'Section C', title: '讲座一 · Recording 1', qRange: [16, 18] as [number, number] },
                  { id: 'lect2', sec: 'Section C', title: '讲座二 · Recording 2', qRange: [19, 21] as [number, number] },
                  { id: 'lect3', sec: 'Section C', title: '讲座三 · Recording 3', qRange: [22, 25] as [number, number] },
                ].map((ep) => {
                  const epQs = currentSection.questions.filter(
                    (qq) => qq.number >= ep.qRange[0] && qq.number <= ep.qRange[1]
                  );
                  if (epQs.length === 0) return null;
                  const anchorId = `listening-draft-${ep.id}`;
                  const noteKey = `listening-${ep.id}`;
                  const typedNote = currentAttempt.marginNotes?.[noteKey] || '';
                  return (
                    <div
                      key={ep.id}
                      className="rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-card)]/60 overflow-hidden shadow-2xs"
                    >
                      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[var(--border-subtle)] bg-[var(--bg-card)] px-3.5 py-2">
                        <div className="flex flex-wrap items-center gap-2">
                          <span className="rounded-md bg-blue-600/15 px-1.5 py-0.5 text-[10px] font-extrabold text-blue-700 dark:text-blue-300">
                            {ep.sec}
                          </span>
                          <span className="text-xs font-bold text-[var(--text-primary)]">{ep.title}</span>
                          <div className="flex flex-wrap items-center gap-1">
                            {epQs.map((q) => {
                              const ans = currentAttempt.userAnswers[q.id];
                              const isOk =
                                isReviewMode &&
                                ans?.trim().toUpperCase() === q.answer.trim().toUpperCase();
                              return (
                                <button
                                  key={q.id}
                                  type="button"
                                  onClick={() => {
                                    setFocusedQuestionId(q.id);
                                    questionCardRefs.current[q.id]?.scrollIntoView({
                                      behavior: 'smooth',
                                      block: 'center',
                                    });
                                  }}
                                  className={`rounded-md px-1.5 py-0.5 font-mono text-[10px] font-bold transition-colors ${
                                    isReviewMode
                                      ? isOk
                                        ? 'bg-emerald-500/20 text-emerald-700 dark:text-emerald-300'
                                        : 'bg-rose-500/20 text-rose-700 dark:text-rose-300'
                                      : ans
                                      ? 'bg-blue-600 text-white'
                                      : 'bg-[var(--bg-panel)] text-[var(--text-secondary)] hover:bg-blue-500/15'
                                  }`}
                                >
                                  Q{q.number}{ans ? `·${ans}` : ''}
                                </button>
                              );
                            })}
                          </div>
                        </div>

                        <button
                          type="button"
                          title="键入纯文字速记笔记"
                          onClick={(e) => {
                            if (isStylusClickBlocked(e)) return;
                            e.stopPropagation();
                            setEditingMarginTarget({
                              key: noteKey,
                              title: `${ep.title} (Q${ep.qRange[0]}–${ep.qRange[1]}) 速记草稿`,
                            });
                            setEditingMarginText(typedNote);
                          }}
                          className="rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-panel)] px-2 py-0.5 text-[11px] font-semibold hover:bg-stone-500/15"
                        >
                          📝 速记笔记
                        </button>
                      </div>

                      <InkAnchorOverlay
                        paperId={paper.id}
                        sectionId={currentSection.id}
                        anchorId={anchorId}
                        round={currentRound}
                        currentLayer={isReviewMode ? 'review' : 'exam'}
                        inkConfig={inkConfig}
                        strokes={strokesByAnchor[anchorId] || []}
                        onScribbleErased={(cnt) => showToast(`🧽 涂抹擦除了 ${cnt} 笔草稿`)}
                        onInkHistoryPush={pushInkHistory}
                        onPencilToggleTool={() =>
                          setInkConfig((c) => ({ ...c, tool: c.tool === 'eraser' ? 'pen' : 'eraser' }))
                        }
                        className="min-h-36 p-3"
                      >
                        <div
                          className="min-h-32 rounded-xl border border-dashed border-[var(--border-subtle)]/80 bg-[var(--bg-panel)]/45 p-2.5 flex flex-col justify-between"
                          style={{
                            backgroundImage:
                              'radial-gradient(rgba(120,113,108,0.22) 1px, transparent 1px)',
                            backgroundSize: '16px 16px',
                          }}
                        >
                          {typedNote ? (
                            <div className="rounded-lg bg-[var(--bg-panel)]/90 px-2.5 py-1.5 text-xs leading-relaxed text-[var(--text-primary)] whitespace-pre-wrap">
                              {typedNote}
                            </div>
                          ) : (
                            <div />
                          )}
                          <div className="text-[10px] text-[var(--text-secondary)]/55 select-none">
                            手写速记区
                          </div>
                        </div>
                      </InkAnchorOverlay>
                    </div>
                  );
                })}
              </div>
            ) : (
            <InkAnchorOverlay
              paperId={paper.id}
              sectionId={currentSection.id}
              anchorId="passage-sheet"
              round={currentRound}
              currentLayer={isReviewMode ? 'review' : 'exam'}
              inkConfig={inkConfig}
              strokes={strokesByAnchor['passage-sheet'] || []}
              onScribbleErased={(cnt) => showToast(`🧽 涂抹擦除了 ${cnt} 笔标注`)}
              onInkHistoryPush={pushInkHistory}
              onPencilToggleTool={() =>
                setInkConfig((c) => ({ ...c, tool: c.tool === 'eraser' ? 'pen' : 'eraser' }))
              }
              className="rounded-2xl py-2"
            >
              <div className="space-y-4">
                {currentSection.paragraphs.map((para, pIdx) => {
                  const typedNote = currentAttempt.marginNotes?.[String(pIdx)] || '';
                  return (
                  <div
                    key={pIdx}
                    ref={(el) => {
                      paraRefs.current[pIdx] = el;
                    }}
                    className="space-y-1.5"
                  >
                    <InteractiveParagraph
                      text={para}
                      paraIndex={pIdx}
                      blindMarkedLemmas={blindMarkedSet}
                      collectedLemmas={collectedLemmas}
                      matchKeywords={matchKeywords}
                      inlineBlankPreview={inlineBlankPreview}
                      onTapBlankNumber={(qNumber) => {
                        const targetQ = currentSection.questions.find((qq) => qq.number === qNumber);
                        if (targetQ) {
                          setFocusedQuestionId(targetQ.id);
                          questionCardRefs.current[targetQ.id]?.scrollIntoView({ behavior: 'smooth', block: 'center' });
                        }
                      }}
                      isHighlightedEvidence={highlightedParaIdx === pIdx}
                      showSentenceXrayButton={isReviewMode || currentAttempt.mode === 'practice'}
                      highlightSignals={highlightSignals}
                      fontSizePx={fontSizePx}
                      fontFamily={settings.readingFontFamily || 'serif'}
                      lineHeight={settings.readingLineHeight || 1.82}
                      onTapWord={(p) => void handleTapWord(p)}
                      onRequestSentenceXray={(sent) => setXraySentence(sent)}
                      onQuickSpeakSentence={(sent) => void playSentencePronunciation(sent, 0.92)}
                    />

                    {typedNote && (
                      <div className="rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-card)]/60 px-2.5 py-1 text-xs leading-relaxed text-[var(--text-primary)] whitespace-pre-wrap">
                        📝 {typedNote}
                      </div>
                    )}
                  </div>
                );})}
              </div>
            </InkAnchorOverlay>
            )}
          </div>

          {showLeftTopBtn && (
            <button
              type="button"
              onClick={() => leftPaneRef.current?.scrollTo({ top: 0, behavior: 'smooth' })}
              className="sticky bottom-3 left-full z-20 inline-flex items-center gap-1 rounded-full border border-[var(--border-subtle)] bg-[var(--bg-panel)]/95 px-2.5 py-1 text-[11px] font-semibold shadow-md"
            >
              <ArrowUp className="h-3 w-3" /> 顶部
            </button>
          )}
        </div>

        {/* DRAGGABLE DIVIDER HANDLE */}
        {!isCompactViewport && (
        <div
          onPointerDown={() => {
            draggingSplit.current = true;
          }}
          title="左右拖拽调节原文与答题卡宽度比"
          className="group z-20 flex w-3 cursor-col-resize items-center justify-center bg-[var(--bg-card)] hover:bg-blue-500/20 active:bg-blue-500/30"
        >
          <div className="h-12 w-1 rounded-full bg-stone-400/60 group-hover:bg-blue-600" />
        </div>
        )}

        {/* RIGHT PANE: Review Notes Digest OR Questions, Answer Sheet, AI Grading & Tutor */}
        <div
          ref={rightPaneRef}
          onScroll={(e) => setShowRightTopBtn((e.currentTarget.scrollTop || 0) > 260)}
          style={{ width: isCompactViewport ? '100%' : `${100 - splitRatio}%` }}
          className={`ipad-scroll relative h-full bg-[var(--bg-app)] p-5 ${
            isCompactViewport && compactTab !== 'right' ? 'hidden' : ''
          }`}
        >
          {isReviewMode && reviewRightMode === 'notes' ? (
            <Suspense fallback={<div className="p-6 text-center text-xs text-[var(--text-secondary)]">正在加载笔记总览…</div>}>
              <ReviewNotesPane
                paper={paper}
                section={currentSection}
                attempt={currentAttempt}
                allAttempts={allMatchingAttempts || []}
                strokes={sectionStrokes || []}
                synonymRecords={sectionSynonyms || []}
                objectiveStats={objectiveStats}
                onSwitchLeftToPaperInk={() => setIntensiveMode(false)}
                onSwitchLeftToIntensive={() => setIntensiveMode(true)}
                onJumpToPara={(paraIdx) => jumpToEvidenceParagraph(paraIdx)}
                onUpdateQuestionNote={(questionId, note) => {
                  void db.attempts.update(currentAttempt.id, {
                    questionNotes: { ...(currentAttempt.questionNotes || {}), [questionId]: note },
                  });
                  showToast('✍️ 题目反思笔记已保存');
                }}
                onInspectWord={(word, lemma, sentence) =>
                  setSelectedWordPopup({ word, lemma, sentence })
                }
              />
            </Suspense>
          ) : (
          <InkAnchorOverlay
            paperId={paper.id}
            sectionId={currentSection.id}
            anchorId="questions-sheet"
            round={currentRound}
            currentLayer={isReviewMode ? 'review' : 'exam'}
            inkConfig={inkConfig}
            strokes={strokesByAnchor['questions-sheet'] || []}
            onScribbleErased={(cnt) => showToast(`🧽 涂抹擦除了 ${cnt} 笔标注`)}
            onInkHistoryPush={pushInkHistory}
            onPencilToggleTool={() =>
              setInkConfig((c) => ({ ...c, tool: c.tool === 'eraser' ? 'pen' : 'eraser' }))
            }
            className="mx-auto max-w-2xl pb-24"
          >
          {/* Compact Question Jump Strip */}
          {currentSection.questions.length > 1 && (
            <div className="mb-3 flex flex-wrap items-center gap-1 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-panel)] p-2">
              <span className="mr-1 text-[10px] font-bold text-[var(--text-secondary)]">题号跳转:</span>
              {currentSection.questions.map((q) => {
                const ans = currentAttempt.userAnswers[q.id];
                const isObj = Boolean(q.options?.length || currentSection.wordBank?.length);
                const ok = isObj && ans?.trim().toUpperCase() === q.answer.trim().toUpperCase();
                return (
                  <button
                    key={q.id}
                    type="button"
                    onClick={() => {
                      setFocusedQuestionId(q.id);
                      questionCardRefs.current[q.id]?.scrollIntoView({ behavior: 'smooth', block: 'center' });
                    }}
                    className={`h-6 min-w-6 rounded-md px-1.5 font-mono text-[11px] font-bold transition-colors ${
                      isReviewMode && isObj
                        ? ok
                          ? 'bg-emerald-500/20 text-emerald-700 dark:text-emerald-300'
                          : 'bg-rose-500/20 text-rose-700 dark:text-rose-300'
                        : ans
                        ? 'bg-blue-600 text-white'
                        : 'bg-[var(--bg-card)] text-[var(--text-secondary)]'
                    }`}
                  >
                    {q.number}
                  </button>
                );
              })}
            </div>
          )}

          {/* #75 Interactive 7-choose-5 / 15-choose-10 Slot Overview Bar */}
          {(currentSection.type === 'reading_match' || currentSection.type === 'banked_cloze') &&
            currentSection.wordBank &&
            currentSection.wordBank.length > 0 && (
              <div className="mb-3 rounded-xl border border-indigo-500/25 bg-indigo-500/[0.05] p-2.5 text-xs">
                <div className="mb-1.5 flex items-center justify-between text-[11px] font-bold text-indigo-700 dark:text-indigo-300">
                  <span>🧩 匹配槽位速览（点题号直达对应题卡）</span>
                  <span>
                    已填 {currentSection.questions.filter((q) => Boolean(currentAttempt.userAnswers[q.id])).length} /{' '}
                    {currentSection.questions.length}
                  </span>
                </div>
                <div className="flex flex-wrap gap-1.5">
                  {currentSection.questions.map((q) => {
                    const chosen = currentAttempt.userAnswers[q.id];
                    const wordSnippet = chosen
                      ? currentSection.wordBank?.find((w) => w.key === chosen)?.text?.slice(0, 14) || ''
                      : '';
                    return (
                      <button
                        key={q.id}
                        type="button"
                        onClick={() => {
                          setFocusedQuestionId(q.id);
                          questionCardRefs.current[q.id]?.scrollIntoView({ behavior: 'smooth', block: 'center' });
                          scrollToPassageBlank(q.number);
                        }}
                        className={`rounded-lg border px-2 py-0.5 font-mono text-[11px] font-semibold ${
                          chosen
                            ? 'border-blue-500/40 bg-blue-500/12 text-blue-800 dark:text-blue-200'
                            : 'border-[var(--border-subtle)] bg-[var(--bg-panel)] text-[var(--text-secondary)]'
                        }`}
                      >
                        #{q.number}→{chosen || '?'}{wordSnippet ? ` ${wordSnippet}` : ''}
                      </button>
                    );
                  })}
                </div>
              </div>
            )}

          <div className="space-y-5">
            {currentSection.questions.map((q) => {
              const userAns = currentAttempt.userAnswers[q.id] || '';
              const excluded = currentAttempt.excludedOptions?.[q.id] || [];
              const isObjective = Boolean(q.options?.length || currentSection.wordBank?.length);
              const isCorrect =
                isObjective && userAns.trim().toUpperCase() === q.answer.trim().toUpperCase();
              const aiFb = currentAttempt.aiFeedbacks?.[q.id];
              const qErrorTags = currentAttempt.errorTags?.[q.id] || [];

              return (
                <div
                  key={q.id}
                  ref={(el) => {
                    questionCardRefs.current[q.id] = el;
                  }}
                  onClick={() => {
                    setFocusedQuestionId(q.id);
                    if (
                      currentSection.type === 'cloze' ||
                      currentSection.type === 'banked_cloze' ||
                      currentSection.type === 'translation_sentences'
                    ) {
                      scrollToPassageBlank(q.number);
                    }
                  }}
                  className={`rounded-2xl border bg-[var(--bg-panel)] p-4 shadow-2xs ${
                    focusedQuestionId === q.id
                      ? 'border-blue-500/60 ring-1 ring-blue-500/25'
                      : 'border-[var(--border-subtle)]'
                  }`}
                >
                  {/* Question Stem */}
                  <div className="flex items-start justify-between gap-2">
                    <div className="flex-1">
                      <span className="mr-2 inline-flex items-center justify-center rounded-lg bg-blue-600 px-2 py-0.5 font-mono text-xs font-bold text-white">
                        #{q.number}
                      </span>
                      <span className="text-xs font-medium text-[var(--text-secondary)]">
                        ({q.score} 分)
                      </span>
                      <span className="ml-2 inline-block align-middle">
                        <QuestionTypeChip
                          questionId={q.id}
                          stem={q.stem}
                          sectionType={currentSection.type}
                          overrides={typeOverrides}
                        />
                      </span>
                      <div className="mt-1.5">
                        <InteractiveParagraph
                          text={q.stem}
                          paraIndex={0}
                          showParaBadge={false}
                          blindMarkedLemmas={blindMarkedSet}
                          showSentenceXrayButton={
                            currentSection.type === 'translation_sentences' &&
                            (isReviewMode || currentAttempt.mode === 'practice')
                          }
                          fontSizePx={fontSizePx - 1}
                          onTapWord={(p) => void handleTapWord(p)}
                          onRequestSentenceXray={(sent) => setXraySentence(sent)}
                        />
                      </div>
                    </div>

                    {isReviewMode && isObjective && (
                      <span
                        className={`inline-flex shrink-0 items-center gap-1 rounded-full px-2.5 py-1 text-xs font-bold ${
                          isCorrect
                            ? 'bg-emerald-500/15 text-emerald-700 dark:text-emerald-300'
                            : 'bg-red-500/15 text-red-600 dark:text-red-400'
                        }`}
                      >
                        {isCorrect ? (
                          <>
                            <CheckCircle2 className="h-4 w-4" /> 正确
                          </>
                        ) : (
                          <>
                            <XCircle className="h-4 w-4" /> 选 {userAns || '空'} · 正解 {q.answer}
                          </>
                        )}
                      </span>
                    )}
                  </div>

                  {/* Multi-round Historical Answer Comparison */}
                  {isReviewMode && (allMatchingAttempts?.length || 0) > 1 && isObjective && (
                    <div className="mt-2 flex flex-wrap items-center gap-2 rounded-lg bg-[var(--bg-card)] px-2.5 py-1.5 text-[11px]">
                      <span className="font-bold text-[var(--text-secondary)]">历次对比：</span>
                      {(allMatchingAttempts || []).map((att) => {
                        const histAns = att.userAnswers[q.id] || '未填';
                        const ok = histAns.toUpperCase() === q.answer.toUpperCase();
                        return (
                          <span
                            key={att.id}
                            className={`rounded px-1.5 py-0.5 font-semibold ${
                              ok
                                ? 'bg-emerald-500/15 text-emerald-700 dark:text-emerald-300'
                                : 'bg-red-500/15 text-red-600 dark:text-red-300'
                            }`}
                          >
                            第{att.round}刷: {histAns} {ok ? '✓' : '✗'}
                          </span>
                        );
                      })}
                    </div>
                  )}

                  {/* Standard A/B/C/D Options */}
                  {q.options && q.options.length > 0 && (
                    <div className="mt-3 space-y-2">
                      {q.options.map((opt) => {
                        const isSelected = userAns === opt.key;
                        const isRightOpt = q.answer.trim().toUpperCase() === opt.key;
                        const isCrossed = excluded.includes(opt.key);

                        let borderCls = 'border-[var(--border-subtle)] bg-[var(--bg-card)]/60';
                        if (isReviewMode) {
                          if (isRightOpt) {
                            borderCls = 'border-emerald-500 bg-emerald-500/15 ring-1 ring-emerald-500/40';
                          } else if (isSelected && !isRightOpt) {
                            borderCls = 'border-red-500 bg-red-500/15';
                          }
                        } else if (isSelected) {
                          borderCls = 'border-blue-600 bg-blue-600/12 ring-1 ring-blue-600/40';
                        }

                        return (
                          <div
                            key={opt.key}
                            onPointerDown={(e) => {
                              if (e.pointerType !== 'pen') {
                                optionSwipeStartRef.current = { x: e.clientX, qid: q.id, key: opt.key };
                              }
                            }}
                            onPointerUp={(e) => {
                              const st = optionSwipeStartRef.current;
                              optionSwipeStartRef.current = null;
                              if (st && st.qid === q.id && st.key === opt.key && Math.abs(e.clientX - st.x) > 45 && !isReviewMode) {
                                void handleToggleExcludeOption(q.id, opt.key);
                              }
                            }}
                            onClick={(e) => {
                              if (isStylusClickBlocked(e)) return;
                              void handleSelectOption(q.id, opt.key);
                            }}
                            className={`flex items-start justify-between gap-2 rounded-xl border p-2.5 transition-all cursor-pointer ${borderCls} ${
                              isCrossed && !isReviewMode ? 'opacity-45 line-through' : ''
                            }`}
                          >
                            <div className="flex flex-1 items-start gap-2.5">
                              <span
                                className={`mt-0.5 flex h-6 w-6 shrink-0 items-center justify-center rounded-full text-xs font-bold ${
                                  isSelected
                                    ? 'bg-blue-600 text-white'
                                    : 'bg-[var(--bg-panel)] border border-[var(--border-subtle)]'
                                }`}
                              >
                                {opt.key}
                              </span>
                              <div className="flex-1 text-sm leading-relaxed">{opt.text}</div>
                            </div>

                            {!isReviewMode && (
                              <button
                                type="button"
                                title="排除此干扰项"
                                onClick={(e) => {
                                  if (isStylusClickBlocked(e)) return;
                                  e.stopPropagation();
                                  void handleToggleExcludeOption(q.id, opt.key);
                                }}
                                className="rounded-md px-1.5 py-0.5 text-[11px] text-[var(--text-secondary)] hover:bg-stone-500/15"
                              >
                                {isCrossed ? '恢复' : '排除'}
                              </button>
                            )}
                          </div>
                        );
                      })}
                    </div>
                  )}

                  {/* Word Bank / Paragraph Matching Pill Selector (A-G or A-O) */}
                  {!q.options?.length && currentSection.wordBank && (
                    <div className="mt-3 flex flex-wrap gap-1.5">
                      {currentSection.wordBank.map((wb) => {
                        const isSelected = userAns === wb.key;
                        const usedElsewhere = !isSelected && usedMatchKeys.has(wb.key);
                        return (
                          <button
                            key={wb.key}
                            type="button"
                            onClick={(e) => {
                              if (isStylusClickBlocked(e)) return;
                              void handleSelectOption(q.id, wb.key);
                            }}
                            className={`h-8 min-w-9 rounded-lg border px-2 font-mono text-xs font-bold transition-all ${
                              isSelected
                                ? 'border-blue-600 bg-blue-600 text-white'
                                : usedElsewhere
                                ? 'border-[var(--border-subtle)] opacity-35'
                                : 'border-[var(--border-subtle)] bg-[var(--bg-card)]'
                            }`}
                          >
                            {wb.key}
                          </button>
                        );
                      })}
                    </div>
                  )}

                  {/* Subjective Input + Writing Word Count & Checklist (#78) + Apple Pencil Scribble */}
                  {!isObjective && (
                    <div className="mt-3 space-y-2.5">
                      {currentSection.type === 'writing' && (() => {
                        const wordsCount = userAns.trim() ? userAns.trim().split(/\s+/).length : 0;
                        const minRec = q.score <= 15 ? 100 : 160;
                        const maxRec = q.score <= 15 ? 130 : 210;
                        const pct = Math.min(100, Math.round((wordsCount / maxRec) * 100));
                        const checkItems = [
                          '1. 审清体裁/图画寓意',
                          '2. 首段开门见山',
                          '3. 主体两论点+衔接词',
                          '4. 尾段总结建议',
                          '5. 检查时态与主谓一致',
                        ];
                        return (
                          <div className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-card)]/70 p-2.5 text-xs space-y-2">
                            <div className="flex items-center justify-between">
                              <span className="font-bold text-[var(--text-secondary)]">
                                📏 实时字数：<b className="font-mono text-[var(--text-primary)]">{wordsCount}</b> 词（建议 {minRec}–{maxRec} 词）
                              </span>
                              <span
                                className={`font-bold ${
                                  wordsCount >= minRec && wordsCount <= maxRec
                                    ? 'text-emerald-600'
                                    : wordsCount > maxRec
                                    ? 'text-amber-600'
                                    : 'text-blue-600'
                                }`}
                              >
                                {wordsCount >= minRec ? '✅ 达标' : `还差 ${minRec - wordsCount} 词`}
                              </span>
                            </div>
                            <div className="h-1.5 w-full overflow-hidden rounded-full bg-stone-500/15">
                              <div
                                style={{ width: `${pct}%` }}
                                className={`h-full rounded-full transition-all ${
                                  wordsCount >= minRec ? 'bg-emerald-500' : 'bg-blue-500'
                                }`}
                              />
                            </div>
                            <div className="flex flex-wrap gap-1.5">
                              {checkItems.map((ci) => {
                                const ckKey = `${q.id}::${ci}`;
                                const checked = Boolean(writingChecks[ckKey]);
                                return (
                                  <button
                                    key={ci}
                                    type="button"
                                    onClick={() =>
                                      setWritingChecks((prev) => ({ ...prev, [ckKey]: !checked }))
                                    }
                                    className={`rounded-lg border px-2 py-0.5 text-[10px] font-semibold ${
                                      checked
                                        ? 'border-emerald-500/40 bg-emerald-500/15 text-emerald-700 line-through dark:text-emerald-300'
                                        : 'border-[var(--border-subtle)] bg-[var(--bg-panel)] text-[var(--text-secondary)]'
                                    }`}
                                  >
                                    {checked ? '✓ ' : ''}{ci}
                                  </button>
                                );
                              })}
                            </div>
                          </div>
                        );
                      })()}

                      <textarea
                        rows={currentSection.type === 'writing' ? 8 : 4}
                        placeholder="支持键盘输入、Apple Pencil「随手写」直接手写转字；也可以拍纸质答案，长按照片用「实况文本」拷贝文字粘贴到这里…"
                        value={userAns}
                        onChange={(e) => {
                          const v = e.target.value;
                          void persistAttemptPatch({
                            userAnswers: { ...currentAttempt.userAnswers, [q.id]: v },
                          });
                        }}
                        className="w-full rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-card)] p-3 text-sm leading-relaxed focus:border-blue-500 focus:outline-none"
                      />

                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <div className="flex items-center gap-2">
                          <button
                            type="button"
                            disabled={ocrLoadingQid === q.id}
                            onClick={() => void handleSubjectiveOcr(q, 'camera')}
                            className="inline-flex items-center gap-1.5 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-card)] px-3 py-1.5 text-xs font-semibold active:scale-95"
                          >
                            <Camera className="h-3.5 w-3.5 text-blue-600" />
                            <span>
                              {ocrLoadingQid === q.id ? '打开相机…' : '拍纸质答案'}
                            </span>
                          </button>

                          <button
                            type="button"
                            disabled={ocrLoadingQid === q.id}
                            onClick={() => void handleSubjectiveOcr(q, 'photos')}
                            className="inline-flex items-center gap-1 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-card)] px-2.5 py-1.5 text-xs font-medium active:scale-95"
                          >
                            <ImageIcon className="h-3.5 w-3.5" />
                            <span>相册选图</span>
                          </button>
                        </div>

                        <div className="flex flex-wrap items-center gap-1.5">
                          {/* #55 Strict vs Lenient rubric mode switch */}
                          <button
                            type="button"
                            onClick={() =>
                              setSubjectiveRubricMode((m) => (m === 'strict' ? 'lenient' : 'strict'))
                            }
                            className={`rounded-xl border px-2.5 py-1.5 text-[11px] font-bold ${
                              subjectiveRubricMode === 'strict'
                                ? 'border-rose-500/35 bg-rose-500/10 text-rose-700 dark:text-rose-300'
                                : 'border-emerald-500/35 bg-emerald-500/10 text-emerald-700 dark:text-emerald-300'
                            }`}
                          >
                            {subjectiveRubricMode === 'strict' ? '严格判卷' : '鼓励保底'}
                          </button>
                          <button
                            type="button"
                            disabled={gradingQid === q.id}
                            onClick={() => void handleGradeSubjective(q)}
                            className="inline-flex items-center gap-1.5 rounded-xl bg-gradient-to-r from-blue-600 to-indigo-600 px-3.5 py-1.5 text-xs font-bold text-white shadow-xs active:scale-95 disabled:opacity-60"
                          >
                            <Sparkles className="h-3.5 w-3.5" />
                            <span>
                              {gradingQid === q.id ? 'DeepSeek 阅卷中…' : 'DeepSeek 考纲采分精批'}
                            </span>
                          </button>
                        </div>
                      </div>

                      {photoPreviews[q.id] && (
                        <div className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-card)] p-2">
                          <div className="mb-1 flex flex-wrap items-center justify-between gap-1 text-[11px] text-[var(--text-secondary)]">
                            <span>长按照片 → 全选 → 拷贝，再粘贴到上面的答题框</span>
                            <div className="flex items-center gap-1">
                              {/* #59 Pencil Handwriting Contrast & Binarization Preprocessor */}
                              <button
                                type="button"
                                onClick={async () => {
                                  try {
                                    const nextMode =
                                      photoEnhancedQids[q.id] === 'contrast' ? 'binarize' : 'contrast';
                                    const out = await enhanceHandwritingImage(photoPreviews[q.id], nextMode);
                                    setPhotoPreviews((prev) => ({ ...prev, [q.id]: out }));
                                    setPhotoEnhancedQids((prev) => ({ ...prev, [q.id]: nextMode }));
                                    showToast(
                                      nextMode === 'contrast'
                                        ? '✨ 已增强铅笔手写对比度'
                                        : '🖨️ 已转为高反差黑白锐化'
                                    );
                                  } catch {
                                    showToast('图片增强失败');
                                  }
                                }}
                                className="rounded bg-blue-500/15 px-1.5 py-0.5 font-semibold text-blue-700 dark:text-blue-300"
                              >
                                {photoEnhancedQids[q.id] === 'contrast' ? '黑白锐化' : '铅笔增亮'}
                              </button>
                              <button
                                type="button"
                                onClick={() =>
                                  setPhotoPreviews((prev) => {
                                    const next = { ...prev };
                                    delete next[q.id];
                                    return next;
                                  })
                                }
                                className="rounded px-1.5 py-0.5 hover:bg-stone-500/15"
                              >
                                关闭
                              </button>
                            </div>
                          </div>
                          <img
                            src={photoPreviews[q.id]}
                            alt="纸质答案照片"
                            className="max-h-96 w-full rounded-lg object-contain select-text"
                            style={{ WebkitUserSelect: 'text', WebkitTouchCallout: 'default' }}
                          />
                        </div>
                      )}

                      {/* AI Subjective Grading Report */}
                      {aiFb && (
                        <div className="mt-3 space-y-2.5 rounded-xl border border-indigo-500/30 bg-indigo-500/[0.06] p-3.5 text-xs">
                          <div className="flex items-center justify-between">
                            <span className="text-sm font-extrabold text-indigo-700 dark:text-indigo-300">
                              🎯 AI 阅卷得分：{aiFb.scoreAwarded} / {aiFb.maxScore} 分
                            </span>
                          </div>
                          <p className="leading-relaxed">{aiFb.summary}</p>

                          {aiFb.rubricHits.length > 0 && (
                            <div className="space-y-1">
                              <div className="font-bold text-[var(--text-secondary)]">采分点核验：</div>
                              {aiFb.rubricHits.map((r, idx) => (
                                <div key={idx} className="flex items-start gap-1.5">
                                  <span>{r.hit ? '✅' : '❌'}</span>
                                  <span>
                                    <b>{r.point}</b>：{r.comment}
                                  </span>
                                </div>
                              ))}
                            </div>
                          )}

                          {aiFb.corrections.length > 0 && (
                            <div className="space-y-1.5">
                              <div className="font-bold text-[var(--text-secondary)]">逐句升格修改：</div>
                              {aiFb.corrections.map((c, idx) => (
                                <div key={idx} className="rounded-lg bg-[var(--bg-panel)] p-2">
                                  <div>
                                    <span className="line-through text-red-500">{c.original}</span>{' '}
                                    → <b className="text-emerald-600">{c.improved}</b>
                                  </div>
                                  <div className="mt-0.5 text-[11px] text-[var(--text-secondary)]">
                                    原因：{c.reason}
                                  </div>
                                </div>
                              ))}
                            </div>
                          )}

                          <div className="rounded-lg bg-[var(--bg-panel)] p-2.5">
                            <div className="font-bold text-emerald-700 dark:text-emerald-300">
                              🌟 满分背诵范本：
                            </div>
                            <div className="mt-1 whitespace-pre-wrap leading-relaxed">
                              {aiFb.modelAnswer}
                            </div>
                          </div>
                        </div>
                      )}
                    </div>
                  )}

                  {/* Official Answer, Evidence Jump, Error Reason Tags & AI Tutor (Review Mode) */}
                  {isReviewMode && (
                    <div className="mt-3.5 space-y-2.5 border-t border-[var(--border-subtle)] pt-3 text-xs">
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <span className="font-bold text-emerald-700 dark:text-emerald-300">
                          ✅ 参考答案：{isObjective ? q.answer : '见下方标准译文/范文'}
                        </span>

                        {typeof q.evidenceParaIndex === 'number' && (
                          <button
                            type="button"
                            onClick={() => jumpToEvidenceParagraph(q.evidenceParaIndex!)}
                            className="inline-flex items-center gap-1 rounded-lg bg-amber-500/15 px-2.5 py-1 font-semibold text-amber-800 active:scale-95 dark:text-amber-300"
                          >
                            <MapPin className="h-3.5 w-3.5" />
                            <span>定位至原文第 {q.evidenceParaIndex + 1} 段</span>
                          </button>
                        )}

                        {currentSection.type === 'listening' &&
                          currentSection.transcriptSegments &&
                          currentSection.transcriptSegments[q.number - 1] && (
                            <button
                              type="button"
                              onClick={() => {
                                const seg = currentSection.transcriptSegments![q.number - 1];
                                setIntensiveMode(true);
                                setFocusedListeningSegId(seg.id);
                                setListeningQJump({ qNumber: q.number, nonce: Date.now() + Math.random() });
                                setListeningJumpReq({
                                  startSec: Math.max(0, seg.startSec + listeningSubOffset),
                                  endSec: seg.endSec + listeningSubOffset,
                                  loopSegId: null,
                                  autoPlay: true,
                                  nonce: Date.now() + Math.random(),
                                });
                              }}
                              className="inline-flex items-center gap-1 rounded-lg bg-indigo-500/15 px-2.5 py-1 font-semibold text-indigo-700 active:scale-95 dark:text-indigo-300"
                            >
                              <Headphones className="h-3.5 w-3.5" />
                              <span>
                                定位原声第 {q.number} 句 ({Math.floor(currentSection.transcriptSegments[q.number - 1].startSec / 60)}:
                                {String(Math.floor(currentSection.transcriptSegments[q.number - 1].startSec % 60)).padStart(2, '0')})
                              </span>
                            </button>
                          )}
                      </div>

                      {!isObjective && (
                        <div className="rounded-xl bg-[var(--bg-card)] p-2.5 leading-relaxed whitespace-pre-wrap">
                          {q.answer}
                        </div>
                      )}

                      <div className="text-[var(--text-secondary)]">
                        <div className="mb-1 font-bold text-[var(--text-primary)]">命题解析：</div>
                        <SimpleMarkdownText text={q.analysis} />
                      </div>

                      {/* Error Reason Tagging */}
                      {(!isCorrect || !isObjective) && (
                        <div className="space-y-1.5 pt-1">
                          <span className="text-[11px] font-bold text-[var(--text-secondary)]">
                            🏷️ 归档本题错因（自动汇总至学情薄弱雷达）：
                          </span>
                          <div className="flex flex-wrap gap-1.5">
                            {ERROR_REASON_OPTIONS.map((tag) => {
                              const active = qErrorTags.includes(tag);
                              return (
                                <button
                                  key={tag}
                                  type="button"
                                  onClick={() => void handleToggleErrorTag(q.id, tag)}
                                  className={`rounded-full px-2.5 py-0.5 text-[11px] font-semibold transition-colors ${
                                    active
                                      ? 'bg-rose-600 text-white'
                                      : 'border border-[var(--border-subtle)] bg-[var(--bg-card)] text-[var(--text-secondary)]'
                                  }`}
                                >
                                  #{tag}
                                </button>
                              );
                            })}
                          </div>
                        </div>
                      )}

                      {/* Synonym Paraphrase Extraction & Anki Card (Objective Questions) */}
                      {isObjective && (
                        <div className="pt-1 space-y-2">
                          <div className="flex flex-wrap items-center gap-2">
                            <button
                              type="button"
                              disabled={synonymLoadingQid === q.id}
                              onClick={async () => {
                                setSynonymLoadingQid(q.id);
                                try {
                                  await extractQuestionSynonyms({
                                    question: q,
                                    sectionId: currentSection.id,
                                    paragraphs: currentSection.paragraphs,
                                  });
                                } catch (err) {
                                  showToast(
                                    err instanceof Error ? err.message : '提炼同义替换失败'
                                  );
                                } finally {
                                  setSynonymLoadingQid(null);
                                }
                              }}
                              className="inline-flex items-center gap-1 rounded-lg border border-emerald-500/35 bg-emerald-500/10 px-2.5 py-1 text-xs font-bold text-emerald-700 hover:bg-emerald-500/20 dark:text-emerald-300"
                            >
                              <Sparkles className="h-3.5 w-3.5" />
                              <span>
                                {synonymLoadingQid === q.id
                                  ? '正在提炼同义替换…'
                                  : synonymsByQid[q.id]
                                  ? '🔄 已提炼同义替换'
                                  : '🔍 提炼同义替换 (原文 ⇄ 选项)'}
                              </span>
                            </button>

                            {synonymsByQid[q.id] && (
                              <button
                                type="button"
                                disabled={synonymAddedQids[q.id]}
                                onClick={async () => {
                                  const syn = synonymsByQid[q.id];
                                  const deckName =
                                    paper.category === 'kaoyan1'
                                      ? settings.ankiKaoyanVocabDeck
                                      : settings.ankiCet6VocabDeck;
                                  const pairsHtml = syn.pairs
                                    .map(
                                      (pr) =>
                                        `<div style="margin:4px 0;padding:6px 8px;background:rgba(16,185,129,0.08);border-radius:6px;"><b>${pr.passagePhrase}</b> ⇄ <b style="color:#1d4ed8;">${pr.optionPhrase}</b> <span style="font-size:12px;color:#6b7280;">[${pr.relationType}]</span><br/><span style="font-size:13px;">${pr.note}</span></div>`
                                    )
                                    .join('');
                                  await db.ankiQueue.put({
                                    id: `anki_syn_${q.id}_${Date.now()}`,
                                    kind: 'synonym_pair',
                                    deckName,
                                    tags: [
                                      `${paper.year}_${currentSection.title.replace(/\s+/g, '')}`,
                                      '同义替换',
                                    ],
                                    questionStem: `#${q.number} ${q.stem} (正解: ${q.answer})`,
                                    synonymPairsHtml: pairsHtml,
                                    distractorTrap: syn.distractorTrap,
                                    sourceLabel,
                                    exportedToAnki: false,
                                    createdAt: Date.now(),
                                  });
                                  setSynonymAddedQids((prev) => ({ ...prev, [q.id]: true }));
                                  showToast('✅ 同义替换对照卡已加入 Anki 制卡篮');
                                }}
                                className="inline-flex items-center gap-1 rounded-lg bg-emerald-600 px-2.5 py-1 text-xs font-bold text-white disabled:opacity-60"
                              >
                                <BookmarkCheck className="h-3.5 w-3.5" />
                                <span>
                                  {synonymAddedQids[q.id]
                                    ? '已入 Anki 篮'
                                    : '存入 Anki 同义替换卡'}
                                </span>
                              </button>
                            )}
                          </div>

                          {synonymsByQid[q.id] && (
                            <div className="space-y-1.5 rounded-xl border border-emerald-500/30 bg-emerald-500/[0.06] p-3">
                              {synonymsByQid[q.id].pairs.map((pr, idx) => (
                                <div
                                  key={idx}
                                  className="rounded-lg bg-[var(--bg-panel)] px-2.5 py-1.5"
                                >
                                  <div>
                                    <span className="font-bold text-emerald-700 dark:text-emerald-300">
                                      {pr.passagePhrase}
                                    </span>{' '}
                                    ⇄{' '}
                                    <span className="font-bold text-blue-700 dark:text-blue-300">
                                      {pr.optionPhrase}
                                    </span>
                                    <span className="ml-1.5 rounded bg-stone-500/15 px-1.5 py-0.5 text-[10px] font-semibold">
                                      {pr.relationType}
                                    </span>
                                  </div>
                                  <div className="mt-0.5 text-[11px] text-[var(--text-secondary)]">
                                    {pr.note}
                                  </div>
                                </div>
                              ))}
                              {synonymsByQid[q.id].distractorTrap && (
                                <div className="text-[11px] font-semibold text-rose-600 dark:text-rose-400">
                                  ⚠️ 干扰项套路：{synonymsByQid[q.id].distractorTrap}
                                </div>
                              )}
                            </div>
                          )}
                        </div>
                      )}

                      {/* #46 Per-question Custom Reflection Note */}
                      <div className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-card)]/60 p-2.5">
                        <div className="mb-1 text-[11px] font-bold text-[var(--text-secondary)]">
                          ✍️ 本题复盘心得（同步进入右侧「复习版笔记本」）：
                        </div>
                        <input
                          type="text"
                          value={currentAttempt.questionNotes?.[q.id] || ''}
                          onChange={(e) => {
                            const val = e.target.value;
                            void db.attempts.update(currentAttempt.id, {
                              questionNotes: {
                                ...(currentAttempt.questionNotes || {}),
                                [q.id]: val,
                              },
                            });
                          }}
                          placeholder="记下一句话错因 / 同义替换或避坑提示…"
                          className="w-full rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-panel)] px-2.5 py-1.5 text-xs focus:border-blue-500 focus:outline-none"
                        />
                      </div>

                      {/* DeepSeek Interactive Tutor (#51 Streaming, #54 Persisted History, #56 Collapsible R1 Reasoning) */}
                      {isObjective && (
                        <div className="pt-1">
                          <button
                            type="button"
                            onClick={() =>
                              setTutorOpenQid((prev) => (prev === q.id ? null : q.id))
                            }
                            className="text-xs font-semibold text-blue-600 hover:underline dark:text-blue-400"
                          >
                            🤖 没想通？追问 DeepSeek R1 解题逻辑 ({(currentAttempt.tutorHistory?.[q.id] || []).length > 0 ? `已存 ${Math.floor((currentAttempt.tutorHistory?.[q.id]?.length || 0) / 2)} 轮对话` : '支持流式多轮追问'})
                          </button>

                          {tutorOpenQid === q.id && (
                            <div className="mt-2 space-y-2 rounded-xl border border-blue-500/25 bg-blue-500/[0.05] p-3">
                              {(currentAttempt.tutorHistory?.[q.id] || []).map((msg, mIdx) => (
                                <div
                                  key={mIdx}
                                  className={`rounded-lg p-2.5 text-xs leading-relaxed ${
                                    msg.role === 'user'
                                      ? 'bg-blue-600/12 font-semibold text-blue-900 dark:text-blue-200'
                                      : 'bg-[var(--bg-panel)]'
                                  }`}
                                >
                                  {msg.role === 'user' ? (
                                    <div>🙋 {msg.content}</div>
                                  ) : (
                                    <div className="space-y-1.5">
                                      {msg.reasoning && (
                                        <details className="rounded bg-[var(--bg-card)] px-2 py-1 text-[11px] text-[var(--text-secondary)]">
                                          <summary className="cursor-pointer font-semibold">
                                            🧠 展开 DeepSeek R1 深度推理过程
                                          </summary>
                                          <div className="mt-1 whitespace-pre-wrap">{msg.reasoning}</div>
                                        </details>
                                      )}
                                      <SimpleMarkdownText text={msg.content} />
                                    </div>
                                  )}
                                </div>
                              ))}

                              {tutorStreamText[q.id] && (
                                <div className="rounded-lg bg-[var(--bg-panel)] p-2.5 text-xs leading-relaxed space-y-1.5">
                                  {tutorStreamText[q.id].reasoning && (
                                    <div className="rounded bg-[var(--bg-card)] p-2 text-[11px] text-[var(--text-secondary)] whitespace-pre-wrap">
                                      🧠 R1 推理中：{tutorStreamText[q.id].reasoning}
                                    </div>
                                  )}
                                  <SimpleMarkdownText text={tutorStreamText[q.id].content || '⏳ 正在思考…'} />
                                </div>
                              )}

                              <div className="flex gap-2">
                                <input
                                  type="text"
                                  value={tutorInput}
                                  onChange={(e) => setTutorInput(e.target.value)}
                                  placeholder={`例如：为什么我选的 ${userAns || 'B'} 属于过度推理？`}
                                  className="flex-1 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-panel)] px-2.5 py-1.5 text-xs focus:outline-none"
                                />
                                {tutorLoading ? (
                                  <button
                                    type="button"
                                    onClick={() => tutorAbortRef.current?.abort()}
                                    className="rounded-lg bg-rose-600 px-3 py-1.5 text-xs font-bold text-white"
                                  >
                                    停止
                                  </button>
                                ) : (
                                  <button
                                    type="button"
                                    onClick={async () => {
                                      const qPrompt =
                                        tutorInput.trim() ||
                                        `请详细对比为什么选 ${q.answer} 而不选 ${userAns || '其他干扰项'}，指出原文同义替换句。`;
                                      setTutorInput('');
                                      setTutorLoading(true);
                                      const ctrl = new AbortController();
                                      tutorAbortRef.current = ctrl;
                                      const prevHistory = currentAttempt.tutorHistory?.[q.id] || [];
                                      setTutorStreamText((prev) => ({
                                        ...prev,
                                        [q.id]: { content: '', reasoning: '' },
                                      }));
                                      try {
                                        const res = await askReadingTutorStream({
                                          passageText: currentSection.paragraphs.join('\n\n'),
                                          question: q,
                                          userAnswer: userAns,
                                          userPrompt: qPrompt,
                                          history: prevHistory.map((h) => ({
                                            role: h.role,
                                            content: h.content,
                                          })),
                                          signal: ctrl.signal,
                                          onDelta: (content, reasoning) =>
                                            setTutorStreamText((prev) => ({
                                              ...prev,
                                              [q.id]: { content, reasoning },
                                            })),
                                        });
                                        const now = Date.now();
                                        const nextHist = [
                                          ...prevHistory,
                                          { role: 'user' as const, content: qPrompt, createdAt: now },
                                          {
                                            role: 'assistant' as const,
                                            content: res.content,
                                            reasoning: res.reasoning || undefined,
                                            createdAt: now + 1,
                                          },
                                        ];
                                        await db.attempts.update(currentAttempt.id, {
                                          tutorHistory: {
                                            ...(currentAttempt.tutorHistory || {}),
                                            [q.id]: nextHist,
                                          },
                                        });
                                      } catch (err) {
                                        if (!(err instanceof Error && err.name === 'AbortError')) {
                                          showToast(
                                            err instanceof Error ? err.message : '追问请求失败'
                                          );
                                        }
                                      } finally {
                                        setTutorStreamText((prev) => {
                                          const next = { ...prev };
                                          delete next[q.id];
                                          return next;
                                        });
                                        setTutorLoading(false);
                                      }
                                    }}
                                    className="inline-flex items-center gap-1 rounded-lg bg-blue-600 px-3 py-1.5 text-xs font-bold text-white"
                                  >
                                    <Send className="h-3 w-3" />
                                    <span>提问</span>
                                  </button>
                                )}
                              </div>
                            </div>
                          )}
                        </div>
                      )}
                    </div>
                  )}
                </div>
              );
            })}
          </div>
          </InkAnchorOverlay>
          )}
        </div>
      </div>

      {/* Submit Confirmation Modal (prevents accidental submit) */}
      {showSubmitConfirm && (() => {
        const allQs = activeSections.flatMap((s) => s.questions);
        const answeredCount = allQs.filter(
          (q) =>
            Boolean(currentAttempt.userAnswers[q.id]?.trim()) ||
            Boolean(photoPreviews[q.id])
        ).length;
        return (
          <SubmitConfirmModal
            currentRound={currentRound}
            answeredCount={answeredCount}
            totalCount={allQs.length}
            elapsedClock={fmtClock(liveElapsedRef.current)}
            activeSections={activeSections}
            currentAttempt={currentAttempt}
            photoPreviews={photoPreviews}
            onCancel={() => setShowSubmitConfirm(false)}
            onConfirm={() => void handleSubmitExam()}
          />
        );
      })()}

      {/* Delete Attempt Confirmation Modal */}
      {deleteTargetAttempt && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/45 p-4 backdrop-blur-xs">
          <div className="w-full max-w-md rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-panel)] p-5 shadow-2xl space-y-4">
            <div className="flex items-start gap-3">
              <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-rose-500/15 text-rose-600">
                <Trash2 className="h-5 w-5" />
              </div>
              <div>
                <h3 className="text-base font-extrabold">
                  删除「第 {deleteTargetAttempt.round} 刷」记录？
                </h3>
                <p className="mt-1 text-xs leading-relaxed text-[var(--text-secondary)]">
                  将永久删除这一次刷题的选项记录、AI 主观批改和该次手写笔迹。
                  {(allMatchingAttempts?.length || 0) <= 1
                    ? '删除后将自动重置为干净的第 1 刷。'
                    : ''}
                  <br />
                  <span className="text-emerald-700 dark:text-emerald-300 font-medium">
                    放心：全篇逐句精读拆解、逻辑骨架图与 Anki 生词本都会保留！
                  </span>
                </p>
              </div>
            </div>

            <div className="flex justify-end gap-2 pt-1">
              <button
                type="button"
                onClick={() => setDeleteTargetAttempt(null)}
                className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-card)] px-4 py-2 text-xs font-semibold"
              >
                取消
              </button>
              <button
                type="button"
                onClick={() => void handleConfirmDeleteAttempt()}
                className="rounded-xl bg-rose-600 px-4 py-2 text-xs font-bold text-white shadow-xs hover:bg-rose-700"
              >
                确认删除第 {deleteTargetAttempt.round} 刷
              </button>
            </div>
          </div>
        </div>
      )}

      {showRightTopBtn && (
        <button
          type="button"
          onClick={() => rightPaneRef.current?.scrollTo({ top: 0, behavior: 'smooth' })}
          className="fixed bottom-4 right-5 z-30 inline-flex items-center gap-1 rounded-full border border-[var(--border-subtle)] bg-[var(--bg-panel)]/95 px-2.5 py-1 text-[11px] font-semibold shadow-md"
        >
          <ArrowUp className="h-3 w-3" /> 顶部
        </button>
      )}

      {/* Typed Margin / Draft Note Editor Modal */}
      {editingMarginTarget !== null && (
        <div
          onClick={() => setEditingMarginTarget(null)}
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/45 p-4 backdrop-blur-xs"
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-md rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-panel)] p-4 shadow-2xl space-y-3"
          >
            <div className="flex items-center justify-between">
              <h3 className="text-sm font-extrabold">📝 {editingMarginTarget.title}</h3>
              <button type="button" onClick={() => setEditingMarginTarget(null)} className="rounded p-1 hover:bg-stone-500/15">
                <X className="h-4 w-4" />
              </button>
            </div>
            <textarea
              rows={4}
              value={editingMarginText}
              onChange={(e) => setEditingMarginText(e.target.value)}
              placeholder="在此输入或用 Apple Pencil 随手写转成文字保存（将同步显示在复习版笔记本中）"
              className="w-full rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-card)] p-2.5 text-xs focus:outline-none"
            />
            <div className="flex items-center justify-between gap-2">
              {currentAttempt.marginNotes?.[editingMarginTarget.key] ? (
                <button
                  type="button"
                  data-testid="delete-margin-note-btn"
                  onClick={() => {
                    const key = editingMarginTarget.key;
                    const nextNotes = { ...(currentAttempt.marginNotes || {}) };
                    delete nextNotes[key];
                    void persistAttemptPatch({ marginNotes: nextNotes });
                    setEditingMarginTarget(null);
                    showToast('🗑️ 笔记已删除');
                  }}
                  className="inline-flex items-center gap-1 rounded-xl border border-rose-500/35 bg-rose-500/10 px-3 py-1.5 text-xs font-semibold text-rose-600 hover:bg-rose-500/18 dark:text-rose-300"
                >
                  <Trash2 className="h-3.5 w-3.5" />
                  <span>删除笔记</span>
                </button>
              ) : (
                <div />
              )}
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => setEditingMarginTarget(null)}
                  className="rounded-xl border border-[var(--border-subtle)] px-3 py-1.5 text-xs font-semibold"
                >
                  取消
                </button>
                <button
                  type="button"
                  onClick={() => {
                    const key = editingMarginTarget.key;
                    void persistAttemptPatch({
                      marginNotes: { ...currentAttempt.marginNotes, [key]: editingMarginText.trim() },
                    });
                    setEditingMarginTarget(null);
                    showToast('📝 草稿笔记已保存');
                  }}
                  className="rounded-xl bg-blue-600 px-3.5 py-1.5 text-xs font-bold text-white"
                >
                  保存笔记
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Cartoon Prompt Lightbox Modal */}
      {imageLightboxOpen && (currentSection.imageUrl || currentSection.imageSvg) && (
        <div
          onClick={() => setImageLightboxOpen(false)}
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 p-6 backdrop-blur-xs"
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="max-h-[88vh] w-full max-w-2xl overflow-auto rounded-2xl bg-[var(--bg-panel)] p-5 shadow-2xl space-y-3"
          >
            <div className="flex items-center justify-between">
              <h3 className="text-sm font-extrabold">🖼️ 图画 / 图表放大查看</h3>
              <button type="button" onClick={() => setImageLightboxOpen(false)} className="rounded p-1 hover:bg-stone-500/15">
                <X className="h-4 w-4" />
              </button>
            </div>
            {currentSection.imageUrl ? (
              <div className="flex justify-center">
                <img
                  src={currentSection.imageUrl}
                  alt="真题原图放大"
                  className="max-h-[65vh] w-auto max-w-full rounded-xl border border-[var(--border-subtle)] bg-white p-2 object-contain"
                />
              </div>
            ) : (
              <div className="flex justify-center [&>svg]:h-auto [&>svg]:w-full [&>svg]:max-w-[640px]" dangerouslySetInnerHTML={{ __html: currentSection.imageSvg || '' }} />
            )}
            <p className="text-xs leading-relaxed text-[var(--text-secondary)]">{currentSection.imageDesc}</p>
          </div>
        </div>
      )}

      {/* Floating Question Reference Card (for side-by-side comparison with paper/images) */}
      {showQuestionFloat && currentSection && currentSection.questions.length > 0 && (
        <div className="fixed bottom-16 right-4 z-30 flex max-h-[55vh] w-80 max-w-[90vw] flex-col overflow-hidden rounded-2xl border border-indigo-500/35 bg-[var(--bg-panel)]/96 shadow-2xl backdrop-blur-xs">
          <div className="flex items-center justify-between border-b border-[var(--border-subtle)] bg-indigo-600/10 px-3 py-2 text-xs font-bold">
            <span>📌 本节题目速览 ({currentSection.questions.length} 题)</span>
            <button
              type="button"
              onClick={() => setShowQuestionFloat(false)}
              className="rounded p-0.5 hover:bg-stone-500/15"
            >
              <X className="h-3.5 w-3.5" />
            </button>
          </div>
          <div className="ipad-scroll flex-1 space-y-2.5 p-3 text-xs">
            {currentSection.questions.map((q) => (
              <div key={q.id} className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-card)] p-2">
                <div className="font-semibold leading-snug">
                  <span className="mr-1 font-mono text-indigo-600 dark:text-indigo-300">Q{q.number}.</span>
                  {q.stem}
                </div>
                {q.options && q.options.length > 0 && (
                  <div className="mt-1 space-y-0.5 text-[11px] text-[var(--text-secondary)]">
                    {q.options.map((opt) => (
                      <div key={opt.key} className="leading-snug">
                        <span className="font-mono font-bold">{opt.key}.</span> {opt.text}
                      </div>
                    ))}
                  </div>
                )}
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Floating Pencil Brush Dock */}
      <FloatingInkDock
        inkConfig={inkConfig}
        canUndo={inkUndoStack.length > 0}
        onChangeInk={setInkConfig}
        onUndo={() => void handleUndoLastStroke()}
      />

      {/* Toast Notification */}
      {toastMsg && (
        <div className="fixed bottom-6 left-1/2 z-50 -translate-x-1/2 rounded-full bg-stone-900/92 px-4 py-2 text-xs font-semibold text-white shadow-lg">
          {toastMsg}
        </div>
      )}

      {/* Word Detail Popover */}
      <Suspense fallback={null}>
        {selectedWordPopup && (
          <WordDetailPopover
            word={selectedWordPopup.word}
            lemma={selectedWordPopup.lemma}
            sentence={selectedWordPopup.sentence}
            category={paper.category}
            sourceLabel={sourceLabel}
            paperId={paper.id}
            sectionId={currentSection?.id}
            onClose={() => setSelectedWordPopup(null)}
          />
        )}

        {/* Sentence X-Ray Modal */}
        {xraySentence && (
          <SentenceXrayModal
            sentence={xraySentence}
            sourceLabel={sourceLabel}
            sectionId={currentSection?.id}
            category={paper.category}
            onClose={() => setXraySentence(null)}
          />
        )}

        {/* Standalone Writing Recitation Notes Modal */}
        {showWritingNotes && (
          <WritingNotesModal
            initialCategory={
              paper.category === 'kaoyan1'
                ? 'kaoyan1_essay'
                : paper.category === 'kaoyan2'
                ? 'kaoyan2_chart'
                : paper.category === 'cet6'
                ? 'cet6_essay'
                : 'all'
            }
            onClose={() => setShowWritingNotes(false)}
          />
        )}
      </Suspense>
    </div>
  );
};
