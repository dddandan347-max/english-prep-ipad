import React from 'react';

/**
 * 作文背诵卡 `detail` 字段的 Markdown 渲染器。
 *
 * 覆盖本项目 course detail 实际用到的语法（185 张卡全量扫描结果）：
 *   ### 标题 / | 表格 | / > 引用块 / - 无序列表 / 1. 有序列表 / ``` 英文范文围栏 /
 *   **加粗** / `行内代码` / --- 分隔线
 * 不解析 HTML、不执行任何脚本，输出纯 React 节点。
 */

function renderInline(text: string): React.ReactNode[] {
  const parts = text.split(/(`[^`]+`|\*\*.+?\*\*)/g);
  return parts.map((part, idx) => {
    if (part.length > 2 && part.startsWith('`') && part.endsWith('`')) {
      return (
        <code
          key={idx}
          className="rounded bg-stone-500/15 px-1 py-0.5 font-mono text-[0.92em] text-blue-700 dark:text-blue-300"
        >
          {part.slice(1, -1)}
        </code>
      );
    }
    if (part.length > 4 && part.startsWith('**') && part.endsWith('**')) {
      return (
        <strong key={idx} className="font-bold text-[var(--text-primary)]">
          {part.slice(2, -2)}
        </strong>
      );
    }
    return <React.Fragment key={idx}>{part}</React.Fragment>;
  });
}

function splitRow(line: string): string[] {
  const trimmed = line.trim().replace(/^\|/, '').replace(/\|$/, '');
  return trimmed
    .split(/(?<!\\)\|/)
    .map((cell) => cell.trim().replace(/\\\|/g, '|'));
}

const isTableSep = (line: string) => /^\|?[\s:|-]+\|?$/.test(line.trim()) && line.includes('-');

/**
 * 识别 ``` 围栏行。数据里存在 `✅ ``` ` 这种带标记前缀的围栏行，
 * 所以不能只判断行首；前缀只允许是少量符号/emoji，且行内不能有其它反引号。
 */
function fencePrefix(raw: string): string | null {
  const t = raw.trim();
  const idx = t.indexOf('```');
  if (idx < 0) return null;
  const prefix = t.slice(0, idx);
  if (prefix.includes('`')) return null;
  if (prefix.trim().length > 4) return null;
  return prefix.trim();
}

export const WritingNoteDetail: React.FC<{ text: string }> = ({ text }) => {
  const lines = (text || '').split('\n');
  const blocks: React.ReactNode[] = [];
  let i = 0;

  while (i < lines.length) {
    const raw = lines[i];
    const line = raw.trim();

    // 空行
    if (!line) {
      i += 1;
      continue;
    }

    // ``` 围栏（英文范文 / 示例句）
    const openPrefix = fencePrefix(raw);
    if (openPrefix !== null) {
      const body: string[] = [];
      i += 1;
      while (i < lines.length && fencePrefix(lines[i]) === null) {
        body.push(lines[i]);
        i += 1;
      }
      i += 1; // 跳过收尾围栏（缺失时到末尾自然结束）
      blocks.push(
        <div key={`pre-${i}`} className="space-y-1">
          {openPrefix && (
            <div className="text-[12px] font-bold text-emerald-700 dark:text-emerald-300">
              {openPrefix}
            </div>
          )}
          <pre className="overflow-x-auto rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-card)] px-3 py-2.5 font-serif text-[13px] leading-relaxed whitespace-pre-wrap break-words text-[var(--text-primary)] select-text">
            {body.join('\n').replace(/^\n+|\n+$/g, '')}
          </pre>
        </div>
      );
      continue;
    }

    // 表格
    if (line.startsWith('|')) {
      const rows: string[] = [];
      while (i < lines.length && lines[i].trim().startsWith('|')) {
        rows.push(lines[i]);
        i += 1;
      }
      const hasHeader = rows.length > 1 && isTableSep(rows[1]);
      const headerCells = hasHeader ? splitRow(rows[0]) : null;
      const bodyRows = (hasHeader ? rows.slice(2) : rows).filter((r) => !isTableSep(r));
      blocks.push(
        <div
          key={`tb-${i}`}
          className="overflow-x-auto rounded-xl border border-[var(--border-subtle)]"
        >
          <table className="w-full border-collapse text-left text-[12px] leading-relaxed">
            {headerCells && (
              <thead>
                <tr className="bg-[var(--bg-card)]">
                  {headerCells.map((cell, ci) => (
                    <th
                      key={ci}
                      className="border-b border-[var(--border-subtle)] px-2.5 py-1.5 font-extrabold text-[var(--text-primary)]"
                    >
                      {renderInline(cell)}
                    </th>
                  ))}
                </tr>
              </thead>
            )}
            <tbody>
              {bodyRows.map((row, ri) => (
                <tr key={ri} className="even:bg-stone-500/[0.04]">
                  {splitRow(row).map((cell, ci) => (
                    <td
                      key={ci}
                      className="border-t border-[var(--border-subtle)] px-2.5 py-1.5 align-top text-[var(--text-primary)]"
                    >
                      {renderInline(cell)}
                    </td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      );
      continue;
    }

    // 标题
    const heading = line.match(/^(#{1,6})\s+(.*)$/);
    if (heading) {
      const level = heading[1].length;
      i += 1;
      blocks.push(
        <div
          key={`h-${i}`}
          className={`pt-1 font-extrabold text-[var(--text-primary)] ${
            level <= 2 ? 'text-sm' : 'text-[13px]'
          }`}
        >
          {renderInline(heading[2])}
        </div>
      );
      continue;
    }

    // 分隔线
    if (/^(-{3,}|\*{3,}|_{3,})$/.test(line)) {
      i += 1;
      blocks.push(<hr key={`hr-${i}`} className="border-[var(--border-subtle)]" />);
      continue;
    }

    // 引用块
    if (line.startsWith('>')) {
      const quoted: string[] = [];
      while (
        i < lines.length &&
        lines[i].trim().startsWith('>') &&
        fencePrefix(lines[i]) === null
      ) {
        quoted.push(lines[i].trim().replace(/^>\s?/, ''));
        i += 1;
      }
      blocks.push(
        <blockquote
          key={`q-${i}`}
          className="space-y-1 rounded-r-xl border-l-[3px] border-indigo-500/60 bg-indigo-500/[0.06] px-3 py-2 text-[var(--text-primary)]"
        >
          {quoted.map((q, qi) => (
            <div key={qi}>{renderInline(q)}</div>
          ))}
        </blockquote>
      );
      continue;
    }

    // 无序列表
    if (/^\s*[-*+]\s+/.test(raw)) {
      const items: { text: string; indent: number }[] = [];
      while (
        i < lines.length &&
        /^\s*[-*+]\s+/.test(lines[i]) &&
        fencePrefix(lines[i]) === null
      ) {
        const cur = lines[i];
        const indent = cur.length - cur.trimStart().length;
        items.push({ text: cur.trim().replace(/^[-*+]\s+/, ''), indent });
        i += 1;
      }
      blocks.push(
        <ul key={`ul-${i}`} className="space-y-1">
          {items.map((it, li) => (
            <li key={li} className={`flex items-start gap-1.5 ${it.indent > 1 ? 'pl-4' : ''}`}>
              <span className="mt-1.5 h-1.5 w-1.5 shrink-0 rounded-full bg-indigo-500/70" />
              <span className="flex-1">{renderInline(it.text)}</span>
            </li>
          ))}
        </ul>
      );
      continue;
    }

    // 有序列表
    if (/^\s*\d+[.)]\s+/.test(raw)) {
      const items: { text: string; indent: number }[] = [];
      while (
        i < lines.length &&
        /^\s*\d+[.)]\s+/.test(lines[i]) &&
        fencePrefix(lines[i]) === null
      ) {
        const cur = lines[i];
        const indent = cur.length - cur.trimStart().length;
        items.push({ text: cur.trim().replace(/^\d+[.)]\s+/, ''), indent });
        i += 1;
      }
      blocks.push(
        <ol key={`ol-${i}`} className="space-y-1">
          {items.map((it, li) => (
            <li key={li} className={`flex items-start gap-1.5 ${it.indent > 1 ? 'pl-4' : ''}`}>
              <span className="mt-0.5 inline-flex h-4 w-4 shrink-0 items-center justify-center rounded-full bg-indigo-500/15 font-mono text-[10px] font-bold text-indigo-700 dark:text-indigo-300">
                {li + 1}
              </span>
              <span className="flex-1">{renderInline(it.text)}</span>
            </li>
          ))}
        </ol>
      );
      continue;
    }

    // 普通段落（连续非空普通行合并，行内换行保留）
    const para: string[] = [];
    while (
      i < lines.length &&
      lines[i].trim() &&
      fencePrefix(lines[i]) === null &&
      !lines[i].trim().startsWith('|') &&
      !lines[i].trim().startsWith('>') &&
      !/^\s*[-*+]\s+/.test(lines[i]) &&
      !/^\s*\d+[.)]\s+/.test(lines[i]) &&
      !/^#{1,6}\s+/.test(lines[i].trim()) &&
      !/^(-{3,}|\*{3,}|_{3,})$/.test(lines[i].trim())
    ) {
      para.push(lines[i].trim());
      i += 1;
    }
    blocks.push(
      <p key={`p-${i}`} className="leading-relaxed text-[var(--text-primary)]">
        {para.map((p, pi) => (
          <React.Fragment key={pi}>
            {pi > 0 && <br />}
            {renderInline(p)}
          </React.Fragment>
        ))}
      </p>
    );
  }

  return <div className="space-y-2 text-[13px] leading-relaxed">{blocks}</div>;
};
