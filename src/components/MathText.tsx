import { useMemo } from 'react';
import { renderMathHtml, splitMathSegments } from '../lib/latex';

interface MathTextProps {
  readonly text: string;
  readonly className?: string;
}

/** 渲染混排文本：$...$ 与 $$...$$ 交给 KaTeX，其余按普通文本输出。 */
export function MathText({ text, className }: MathTextProps) {
  const segments = useMemo(() => splitMathSegments(text), [text]);

  return (
    <span className={className}>
      {segments.map((segment, index) =>
        segment.kind === 'inline' || segment.kind === 'block' ? (
          <span
            key={`${segment.kind}-${index}`}
            className={segment.kind === 'block' ? 'math-block block' : undefined}
            dangerouslySetInnerHTML={{
              __html: renderMathHtml(segment.value, segment.kind === 'block'),
            }}
          />
        ) : (
          <span key={`text-${index}`}>{segment.value}</span>
        ),
      )}
    </span>
  );
}
