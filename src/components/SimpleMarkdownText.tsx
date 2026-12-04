import React from 'react';

function renderInlineSpans(text: string): React.ReactNode[] {
  const parts = text.split(/(\*\*[^*]+\*\*|`[^`]+`)/g);
  return parts.map((part, idx) => {
    if (part.startsWith('**') && part.endsWith('**') && part.length > 4) {
      return (
        <strong key={idx} className="font-bold text-[var(--text-primary)]">
          {part.slice(2, -2)}
        </strong>
      );
    }
    if (part.startsWith('`') && part.endsWith('`') && part.length > 2) {
      return (
        <code
          key={idx}
          className="rounded bg-stone-500/15 px-1 py-0.5 font-mono text-[0.9em] text-blue-700 dark:text-blue-300"
        >
          {part.slice(1, -1)}
        </code>
      );
    }
    return <React.Fragment key={idx}>{part}</React.Fragment>;
  });
}

/** #79 Lightweight safe Markdown renderer for question analyses & DeepSeek Tutor replies */
export const SimpleMarkdownText: React.FC<{ text: string; className?: string }> = ({
  text,
  className = '',
}) => {
  const lines = (text || '').split('\n');
  return (
    <div className={`space-y-1.5 leading-relaxed ${className}`}>
      {lines.map((rawLine, idx) => {
        const line = rawLine.trim();
        if (!line) return <div key={idx} className="h-1" />;
        if (line.startsWith('### ')) {
          return (
            <div key={idx} className="pt-1 font-extrabold text-[var(--text-primary)]">
              {renderInlineSpans(line.slice(4))}
            </div>
          );
        }
        if (line.startsWith('## ') || line.startsWith('# ')) {
          const content = line.replace(/^#{1,3}\s+/, '');
          return (
            <div key={idx} className="pt-1 text-sm font-extrabold text-[var(--text-primary)]">
              {renderInlineSpans(content)}
            </div>
          );
        }
        if (/^[-*]\s+/.test(line)) {
          return (
            <div key={idx} className="flex items-start gap-1.5 pl-1">
              <span className="mt-1 text-[10px] text-blue-600">•</span>
              <span className="flex-1">{renderInlineSpans(line.replace(/^[-*]\s+/, ''))}</span>
            </div>
          );
        }
        return <p key={idx}>{renderInlineSpans(rawLine)}</p>;
      })}
    </div>
  );
};
