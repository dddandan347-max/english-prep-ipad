import React, { useEffect, useRef, useState } from 'react';

interface SenseEditorProps {
  /** 已落库的义项；父组件每次从 DB 拿到新值都会回灌到这里 */
  value: string;
  /** 失焦 / 回车 / 点「存」/ 组件卸载时提交；只有内容真的变了才调 */
  onCommit: (sense: string) => void | Promise<void>;
  placeholder?: string;
}

/**
 * 「这一句里它是什么意思」的单行输入。
 *
 * 三处刻意的设计：
 * 1. 用本地 state 兜住草稿，不用 defaultValue —— 这个输入框所在的父组件会随
 *    useLiveQuery 的每次推送重渲染，非受控输入会把这半句打回空值。
 * 2. 保留一个显式「存」按钮 —— iPad 上点别处不一定稳触发 blur，
 *    笔记那边就是靠一个显式按钮才可靠的，这里同理。
 * 3. 卸载时再兜一次 —— 关面板 / 切 tab 直接卸载，blur 来不及跑。
 */
export const SenseEditor: React.FC<SenseEditorProps> = ({ value, onCommit, placeholder }) => {
  const [draft, setDraft] = useState(value);
  const draftRef = useRef(value);
  const savedRef = useRef(value);
  const commitRef = useRef<() => void>(() => {});

  // 已落库的值变了才回灌，草稿还没提交时不会被外部覆盖
  useEffect(() => {
    setDraft(value);
    draftRef.current = value;
    savedRef.current = value;
  }, [value]);

  const commit = () => {
    const next = draftRef.current.trim();
    if (!next || next === savedRef.current.trim()) return;
    savedRef.current = next;
    void onCommit(next);
  };
  commitRef.current = commit;

  useEffect(() => () => commitRef.current(), []);

  const dirty = draft.trim().length > 0 && draft.trim() !== value.trim();

  return (
    <div className="flex items-center gap-1.5">
      <input
        value={draft}
        onChange={(e) => {
          setDraft(e.target.value);
          draftRef.current = e.target.value;
        }}
        onBlur={commit}
        onKeyDown={(e) => {
          if (e.key === 'Enter') {
            commit();
            e.currentTarget.blur();
          }
        }}
        placeholder={placeholder ?? '补一句本句义'}
        className="min-w-0 flex-1 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-card)] px-2 py-1 text-xs outline-none focus:border-blue-500/60"
      />
      <button
        type="button"
        onClick={commit}
        className={`shrink-0 rounded-lg px-2 py-1 text-[11px] font-bold active:scale-95 ${
          dirty ? 'bg-blue-600 text-white' : 'bg-stone-500/15 text-[var(--text-secondary)]'
        }`}
      >
        存
      </button>
    </div>
  );
};
