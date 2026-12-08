import React, { useState } from 'react';
import { Camera, FilePlus2, Sparkles, X } from 'lucide-react';
import {
  createVaultNoteApi,
  createVaultQuestionCardApi,
  ocrQuestionPhotoApi,
  type VaultSubject,
} from '@/services/vaultService';

interface CreateVaultItemModalProps {
  defaultSubject: VaultSubject | 'all';
  onClose: () => void;
  onCreatedNote: (rel: string) => void;
  onCreatedQuestion: (id: string) => void;
}

export const CreateVaultItemModal: React.FC<CreateVaultItemModalProps> = ({
  defaultSubject,
  onClose,
  onCreatedNote,
  onCreatedQuestion,
}) => {
  const [tab, setTab] = useState<'note' | 'ocr'>('note');
  const [subject, setSubject] = useState<VaultSubject | 'all'>(defaultSubject === 'all' ? 'math' : defaultSubject);
  const [folder, setFolder] = useState('个人整理');
  const [title, setTitle] = useState('');
  const [content, setContent] = useState('## 核心结论\n\n- \n\n## 易错点\n\n- ');
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);

  // OCR Card state
  const [qSubj, setQSubj] = useState<'math' | 'control'>(defaultSubject === 'control' ? 'control' : 'math');
  const [imageDataUrl, setImageDataUrl] = useState('');
  const [ocrBusy, setOcrBusy] = useState(false);
  const [book, setBook] = useState('手录错题');
  const [chapter, setChapter] = useState('01-综合');
  const [qtype, setQtype] = useState('解答题');
  const [linkedConcept, setLinkedConcept] = useState('');
  const [stemText, setStemText] = useState('');
  const [answerText, setAnswerText] = useState('');

  const handleSaveNote = async () => {
    if (!title.trim()) {
      setErr('请填写笔记标题');
      return;
    }
    setBusy(true);
    setErr(null);
    try {
      const res = await createVaultNoteApi({ subject, folder, title: title.trim(), content });
      onCreatedNote(res.rel);
    } catch (e) {
      setErr(e instanceof Error ? e.message : '新建笔记失败');
    } finally {
      setBusy(false);
    }
  };

  const handleSelectPhoto = (file: File | undefined) => {
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') {
        setImageDataUrl(reader.result);
      }
    };
    reader.readAsDataURL(file);
  };

  const handleRunOcr = async () => {
    if (!imageDataUrl) {
      setErr('请先拍照或选择题目图片');
      return;
    }
    setOcrBusy(true);
    setErr(null);
    try {
      const res = await ocrQuestionPhotoApi({ subject: qSubj, imageDataUrl });
      setStemText(res.stemText);
      if (res.answerText) setAnswerText(res.answerText);
      if (res.chapter) setChapter(res.chapter);
      if (res.qtype) setQtype(res.qtype);
      if (res.linkedConcept) setLinkedConcept(res.linkedConcept);
    } catch (e) {
      setErr(e instanceof Error ? e.message : 'OCR 识别失败');
    } finally {
      setOcrBusy(false);
    }
  };

  const handleCreateCard = async () => {
    if (!stemText.trim() && !imageDataUrl) {
      setErr('请上传题图或填写题干文本');
      return;
    }
    setBusy(true);
    setErr(null);
    try {
      const res = await createVaultQuestionCardApi({
        subject: qSubj,
        book,
        chapter,
        qtype,
        stemText,
        answerText,
        linkedConcept,
        imageDataUrl: imageDataUrl || undefined,
      });
      onCreatedQuestion(res.id);
    } catch (e) {
      setErr(e instanceof Error ? e.message : '创建题卡失败');
    } finally {
      setBusy(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/55 p-4 backdrop-blur-xs"
      onClick={onClose}
    >
      <div
        className="flex max-h-[90vh] w-full max-w-2xl flex-col rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-panel)] shadow-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between border-b border-[var(--border-subtle)] px-5 py-3.5 text-xs">
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => {
                setTab('note');
                setErr(null);
              }}
              className={`inline-flex items-center gap-1 rounded-xl px-3 py-1.5 font-bold ${
                tab === 'note' ? 'bg-indigo-600 text-white' : 'bg-[var(--bg-card)]'
              }`}
            >
              <FilePlus2 className="h-3.5 w-3.5" />
              <span>新建知识笔记</span>
            </button>
            <button
              type="button"
              onClick={() => {
                setTab('ocr');
                setErr(null);
              }}
              className={`inline-flex items-center gap-1 rounded-xl px-3 py-1.5 font-bold ${
                tab === 'ocr' ? 'bg-indigo-600 text-white' : 'bg-[var(--bg-card)]'
              }`}
            >
              <Camera className="h-3.5 w-3.5" />
              <span>拍题 OCR 录错题卡</span>
            </button>
          </div>
          <button type="button" onClick={onClose} className="rounded-lg p-1.5 hover:bg-[var(--bg-card)]">
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="ipad-scroll flex-1 space-y-3 p-5 text-xs">
          {err && (
            <div className="rounded-xl border border-rose-500/35 bg-rose-500/10 px-3 py-2 font-semibold text-rose-700 dark:text-rose-300">
              {err}
            </div>
          )}

          {tab === 'note' ? (
            <>
              <div className="grid grid-cols-2 gap-2.5">
                <label className="space-y-1">
                  <span className="font-bold">所属科目目录</span>
                  <select
                    value={subject}
                    onChange={(e) => setSubject(e.target.value as VaultSubject)}
                    className="w-full rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-card)] px-3 py-2 font-semibold"
                  >
                    <option value="math">考研数学</option>
                    <option value="control">考研自控（816）</option>
                    <option value="english">英语</option>
                    <option value="politics">考研政治</option>
                    <option value="other">复试与综合</option>
                  </select>
                </label>
                <label className="space-y-1">
                  <span className="font-bold">子文件夹</span>
                  <input
                    type="text"
                    value={folder}
                    onChange={(e) => setFolder(e.target.value)}
                    placeholder="如：个人整理 或 01-函数极限连续/技巧"
                    className="w-full rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-card)] px-3 py-2 outline-none focus:border-indigo-500"
                  />
                </label>
              </div>
              <label className="block space-y-1">
                <span className="font-bold">笔记标题（自动生成 .md 文件名）</span>
                <input
                  type="text"
                  value={title}
                  onChange={(e) => setTitle(e.target.value)}
                  placeholder="如：考点-海涅定理专题复盘"
                  className="w-full rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-card)] px-3 py-2 outline-none focus:border-indigo-500"
                />
              </label>
              <label className="block space-y-1">
                <span className="font-bold">Markdown 正文（支持 `$公式$` 与 `[[双链]]`）</span>
                <textarea
                  rows={9}
                  value={content}
                  onChange={(e) => setContent(e.target.value)}
                  className="w-full rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-card)] p-3 font-mono text-xs leading-relaxed outline-none focus:border-indigo-500"
                />
              </label>
              <button
                type="button"
                disabled={busy}
                onClick={() => void handleSaveNote()}
                className="w-full rounded-xl bg-emerald-600 py-2.5 font-bold text-white hover:bg-emerald-700 disabled:opacity-50"
              >
                {busy ? '正在写入知识库…' : '创建并立即打开笔记'}
              </button>
            </>
          ) : (
            <>
              <div className="flex flex-wrap items-center gap-2">
                <select
                  value={qSubj}
                  onChange={(e) => setQSubj(e.target.value as 'math' | 'control')}
                  className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-card)] px-3 py-2 font-bold"
                >
                  <option value="math">考研数学题库</option>
                  <option value="control">816 自控题库</option>
                </select>
                <label className="inline-flex cursor-pointer items-center gap-1.5 rounded-xl border border-indigo-500/40 bg-indigo-500/10 px-3 py-2 font-bold text-indigo-700 dark:text-indigo-300">
                  <Camera className="h-3.5 w-3.5" />
                  <span>拍照 / 选纸质题截图</span>
                  <input
                    type="file"
                    accept="image/*"
                    capture="environment"
                    onChange={(e) => handleSelectPhoto(e.target.files?.[0])}
                    className="hidden"
                  />
                </label>
                {imageDataUrl && (
                  <button
                    type="button"
                    disabled={ocrBusy}
                    onClick={() => void handleRunOcr()}
                    className="inline-flex items-center gap-1 rounded-xl bg-gradient-to-r from-indigo-600 to-violet-600 px-3 py-2 font-bold text-white disabled:opacity-50"
                  >
                    <Sparkles className="h-3.5 w-3.5" />
                    <span>{ocrBusy ? 'AI 识图转换 LaTeX 中…' : 'AI 识别题干与考点'}</span>
                  </button>
                )}
              </div>

              {imageDataUrl && (
                <img
                  src={imageDataUrl}
                  alt="待录错题图"
                  className="mx-auto max-h-44 rounded-xl border border-[var(--border-subtle)] bg-white p-1 object-contain"
                />
              )}

              <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
                <input
                  type="text"
                  value={book}
                  onChange={(e) => setBook(e.target.value)}
                  placeholder="书目（如手录错题）"
                  className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-card)] px-2.5 py-1.5"
                />
                <input
                  type="text"
                  value={chapter}
                  onChange={(e) => setChapter(e.target.value)}
                  placeholder="章节"
                  className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-card)] px-2.5 py-1.5"
                />
                <input
                  type="text"
                  value={qtype}
                  onChange={(e) => setQtype(e.target.value)}
                  placeholder="题型"
                  className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-card)] px-2.5 py-1.5"
                />
                <input
                  type="text"
                  value={linkedConcept}
                  onChange={(e) => setLinkedConcept(e.target.value)}
                  placeholder="关联考点（选填）"
                  className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-card)] px-2.5 py-1.5"
                />
              </div>

              <textarea
                rows={4}
                value={stemText}
                onChange={(e) => setStemText(e.target.value)}
                placeholder="题干文本 / LaTeX 公式（AI 识别后可微调）"
                className="w-full rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-card)] p-2.5 font-mono text-xs outline-none focus:border-indigo-500"
              />
              <textarea
                rows={4}
                value={answerText}
                onChange={(e) => setAnswerText(e.target.value)}
                placeholder="答案与核心思路（选填）"
                className="w-full rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-card)] p-2.5 font-mono text-xs outline-none focus:border-indigo-500"
              />

              <button
                type="button"
                disabled={busy}
                onClick={() => void handleCreateCard()}
                className="w-full rounded-xl bg-emerald-600 py-2.5 font-bold text-white hover:bg-emerald-700 disabled:opacity-50"
              >
                {busy ? '正在生成标准 FSRS 题卡…' : '保存为 FSRS 题卡并加入题库'}
              </button>
            </>
          )}
        </div>
      </div>
    </div>
  );
};
