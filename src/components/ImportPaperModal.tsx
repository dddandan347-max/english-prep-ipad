import React, { useState } from 'react';
import { X, FilePlus2, Sparkles, Upload, Camera, Image as ImageIcon } from 'lucide-react';
import { db } from '@/db/database';
import { parseRawTextIntoExamPaper } from '@/services/deepseekService';
import { captureAndRecognizeHandwriting, enhanceHandwritingImage } from '@/services/ocrService';
import type { ExamCategory, ExamPaper } from '@/types/exam';

interface ImportPaperModalProps {
  onClose: () => void;
  onImported: () => void;
}

const IMPORT_CATEGORIES: Array<{ key: ExamCategory; label: string }> = [
  { key: 'kaoyan1', label: '考研英语（一）' },
  { key: 'kaoyan2', label: '考研英语（二）' },
  { key: 'cet6', label: '大学英语六级' },
  { key: 'ielts', label: 'IELTS 雅思' },
];

export const ImportPaperModal: React.FC<ImportPaperModalProps> = ({ onClose, onImported }) => {
  const [category, setCategory] = useState<ExamCategory>('kaoyan1');
  const [rawText, setRawText] = useState('');
  const [photoUrl, setPhotoUrl] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleAiParseImport = async () => {
    if (!rawText.trim()) return;
    setLoading(true);
    setError(null);
    try {
      // Check if user pasted direct ExamPaper JSON first
      if (rawText.trim().startsWith('{')) {
        const direct = JSON.parse(rawText) as ExamPaper;
        if (direct.sections && direct.title) {
          await db.customPapers.put({ ...direct, isBuiltIn: false });
          onImported();
          onClose();
          return;
        }
      }

      const paper = await parseRawTextIntoExamPaper(rawText, category);
      await db.customPapers.put({ ...paper, isBuiltIn: false });
      onImported();
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : '解析导入失败');
    } finally {
      setLoading(false);
    }
  };

  const handleJsonFileImport = () => {
    const input = document.createElement('input');
    input.type = 'file';
    input.accept = '.json,.txt,.md';
    input.onchange = () => {
      const file = input.files?.[0];
      if (!file) return;
      const reader = new FileReader();
      reader.onload = () => setRawText(String(reader.result || ''));
      reader.readAsText(file);
    };
    input.click();
  };

  const handlePhotoPick = async (source: 'camera' | 'photos') => {
    try {
      const res = await captureAndRecognizeHandwriting(source);
      const enhanced = await enhanceHandwritingImage(res.previewDataUrl, 'contrast');
      setPhotoUrl(enhanced);
    } catch (err) {
      setError(err instanceof Error ? err.message : '选择图片失败');
    }
  };

  return (
    <div
      onClick={onClose}
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4 backdrop-blur-[2px]"
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="flex max-h-[88vh] w-full max-w-2xl flex-col overflow-hidden rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-panel)] text-[var(--text-primary)] shadow-2xl"
      >
        <div className="flex items-center justify-between border-b border-[var(--border-subtle)] bg-[var(--bg-card)] px-5 py-4">
          <div className="flex items-center gap-2">
            <FilePlus2 className="h-5 w-5 text-blue-600" />
            <h3 className="text-base font-extrabold">AI 智能新题导入工作台（图文 / 文本 / JSON）</h3>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="rounded-xl p-1.5 text-[var(--text-secondary)] hover:bg-stone-500/15"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <div className="ipad-scroll flex-1 space-y-4 p-5 text-xs">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex flex-wrap gap-1.5">
              {IMPORT_CATEGORIES.map((c) => (
                <button
                  key={c.key}
                  type="button"
                  onClick={() => setCategory(c.key)}
                  className={`rounded-xl px-3 py-1.5 font-bold ${
                    category === c.key
                      ? 'bg-blue-600 text-white'
                      : 'bg-[var(--bg-card)] text-[var(--text-secondary)]'
                  }`}
                >
                  {c.label}
                </button>
              ))}
            </div>

            <div className="flex flex-wrap gap-1.5">
              <button
                type="button"
                onClick={() => void handlePhotoPick('camera')}
                className="inline-flex items-center gap-1 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-card)] px-2.5 py-1.5 font-semibold"
              >
                <Camera className="h-3.5 w-3.5 text-blue-600" /> 拍试卷图
              </button>
              <button
                type="button"
                onClick={() => void handlePhotoPick('photos')}
                className="inline-flex items-center gap-1 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-card)] px-2.5 py-1.5 font-semibold"
              >
                <ImageIcon className="h-3.5 w-3.5 text-indigo-600" /> 相册图
              </button>
              <button
                type="button"
                onClick={handleJsonFileImport}
                className="inline-flex items-center gap-1 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-card)] px-2.5 py-1.5 font-semibold"
              >
                <Upload className="h-3.5 w-3.5" /> 选文件
              </button>
            </div>
          </div>

          {photoUrl && (
            <div className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-card)] p-2.5 space-y-1.5">
              <div className="flex items-center justify-between text-[11px] text-[var(--text-secondary)]">
                <span>💡 iPadOS 长按下方增强图 → 全选文字 → 拷贝并粘贴到输入框，AI 自动排成交互考卷</span>
                <button type="button" onClick={() => setPhotoUrl(null)} className="text-rose-600">
                  移除图片
                </button>
              </div>
              <img
                src={photoUrl}
                alt="待识别真题图"
                className="max-h-56 w-full rounded-lg object-contain select-text"
              />
            </div>
          )}

          <textarea
            rows={11}
            value={rawText}
            onChange={(e) => setRawText(e.target.value)}
            placeholder="除了系统内置历年真题外，可在此粘贴任意考研英语一/二、六级、雅思模拟卷或 2026 真题原文+选项+答案（或标准 JSON），DeepSeek 会自动切分段落、选项与解析并存入本地题库…"
            className="w-full rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-card)] p-3.5 text-sm leading-relaxed focus:border-blue-500 focus:outline-none"
          />

          {error && (
            <div className="rounded-xl bg-red-500/10 p-3 text-red-600">{error}</div>
          )}
        </div>

        <div className="flex justify-end gap-2 border-t border-[var(--border-subtle)] bg-[var(--bg-card)] px-5 py-3">
          <button
            type="button"
            onClick={onClose}
            className="rounded-xl px-4 py-2 text-xs font-semibold text-[var(--text-secondary)]"
          >
            取消
          </button>
          <button
            type="button"
            disabled={loading || !rawText.trim()}
            onClick={() => void handleAiParseImport()}
            className="inline-flex items-center gap-1.5 rounded-xl bg-blue-600 px-4 py-2 text-xs font-bold text-white shadow-xs disabled:opacity-50"
          >
            <Sparkles className="h-4 w-4" />
            <span>{loading ? 'DeepSeek 正在切分结构入库…' : '解析并导入本地题库'}</span>
          </button>
        </div>
      </div>
    </div>
  );
};
