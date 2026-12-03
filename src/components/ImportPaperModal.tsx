import React, { useState } from 'react';
import { X, FilePlus2, Sparkles, Upload } from 'lucide-react';
import { db } from '@/db/database';
import { parseRawTextIntoExamPaper } from '@/services/deepseekService';
import type { ExamCategory, ExamPaper } from '@/types/exam';

interface ImportPaperModalProps {
  onClose: () => void;
  onImported: () => void;
}

export const ImportPaperModal: React.FC<ImportPaperModalProps> = ({ onClose, onImported }) => {
  const [category, setCategory] = useState<ExamCategory>('kaoyan1');
  const [rawText, setRawText] = useState('');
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

  return (
    <div
      onClick={onClose}
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4 backdrop-blur-[2px]"
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="flex max-h-[86vh] w-full max-w-2xl flex-col overflow-hidden rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-panel)] text-[var(--text-primary)] shadow-2xl"
      >
        <div className="flex items-center justify-between border-b border-[var(--border-subtle)] bg-[var(--bg-card)] px-5 py-4">
          <div className="flex items-center gap-2">
            <FilePlus2 className="h-5 w-5 text-blue-600" />
            <h3 className="text-base font-extrabold">AI 智能新题导入工作台</h3>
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
          <div className="flex items-center justify-between">
            <div className="flex gap-2">
              <button
                type="button"
                onClick={() => setCategory('kaoyan1')}
                className={`rounded-xl px-3.5 py-1.5 font-bold ${
                  category === 'kaoyan1'
                    ? 'bg-blue-600 text-white'
                    : 'bg-[var(--bg-card)] text-[var(--text-secondary)]'
                }`}
              >
                考研英语（一）
              </button>
              <button
                type="button"
                onClick={() => setCategory('cet6')}
                className={`rounded-xl px-3.5 py-1.5 font-bold ${
                  category === 'cet6'
                    ? 'bg-blue-600 text-white'
                    : 'bg-[var(--bg-card)] text-[var(--text-secondary)]'
                }`}
              >
                大学英语六级
              </button>
            </div>

            <button
              type="button"
              onClick={handleJsonFileImport}
              className="inline-flex items-center gap-1.5 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-card)] px-3 py-1.5 font-semibold"
            >
              <Upload className="h-3.5 w-3.5" /> 选择本地文本 / JSON 文件
            </button>
          </div>

          <textarea
            rows={12}
            value={rawText}
            onChange={(e) => setRawText(e.target.value)}
            placeholder="除了系统已内置的 2010–2025 考研英一与近5年六级真题外，你可在此粘贴任意最新模拟卷/2026真题原文、题目与答案（或直接粘贴标准 JSON），DeepSeek 会自动切分段落、选项与解析并存入本地题库…"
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
