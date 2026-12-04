import React from 'react';
import { AlertTriangle, RotateCcw } from 'lucide-react';

interface State {
  hasError: boolean;
  message: string;
}

/** #86 Global React ErrorBoundary preserving local IndexedDB exam records on unexpected UI crash */
export class ErrorBoundary extends React.Component<{ children: React.ReactNode }, State> {
  constructor(props: { children: React.ReactNode }) {
    super(props);
    this.state = { hasError: false, message: '' };
  }

  static getDerivedStateFromError(error: Error): State {
    return { hasError: true, message: error?.message || '页面渲染异常' };
  }

  render() {
    if (!this.state.hasError) {
      return this.props.children;
    }
    return (
      <div className="flex min-h-screen flex-col items-center justify-center bg-[#f6f1e7] p-6 text-center text-stone-900">
        <div className="max-w-md space-y-4 rounded-2xl border border-stone-300 bg-white p-6 shadow-xl">
          <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-2xl bg-rose-500/15 text-rose-600">
            <AlertTriangle className="h-6 w-6" />
          </div>
          <h2 className="text-lg font-extrabold">界面遇到意外异常（数据已安全保留）</h2>
          <p className="rounded-xl bg-stone-100 p-3 font-mono text-xs text-stone-700">
            {this.state.message}
          </p>
          <p className="text-xs text-stone-500">
            你的所有答题记录、Apple Pencil 笔迹和 Anki 制卡篮都保存在浏览器 IndexedDB 本地库中，不会丢失。
          </p>
          <button
            type="button"
            onClick={() => window.location.reload()}
            className="inline-flex items-center gap-1.5 rounded-xl bg-blue-600 px-4 py-2 text-xs font-bold text-white"
          >
            <RotateCcw className="h-4 w-4" /> 重新加载工作台
          </button>
        </div>
      </div>
    );
  }
}
