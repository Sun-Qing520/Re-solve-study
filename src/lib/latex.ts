import katex from 'katex';

export type MathSegmentKind = 'text' | 'inline' | 'block' | 'broken';

export interface MathSegment {
  readonly kind: MathSegmentKind;
  readonly value: string;
}

export interface MathIssue {
  readonly expression: string;
  readonly message: string;
}

/**
 * 把混排文本切成普通文本与 $...$（行内）、$$...$$（独立公式）片段。
 * `broken` 表示定界符没有闭合，说明源码本身有问题，不能当作公式渲染。
 */
export function splitMathSegments(source: string): MathSegment[] {
  const segments: MathSegment[] = [];
  let buffer = '';
  let index = 0;

  const flushText = () => {
    if (buffer !== '') {
      segments.push({ kind: 'text', value: buffer });
      buffer = '';
    }
  };

  while (index < source.length) {
    const char = source[index];

    if (char === '\\' && index + 1 < source.length) {
      buffer += char + source[index + 1];
      index += 2;
      continue;
    }

    if (char !== '$') {
      buffer += char;
      index += 1;
      continue;
    }

    const delimiter = source[index + 1] === '$' ? '$$' : '$';
    const start = index + delimiter.length;
    const end = source.indexOf(delimiter, start);

    if (end === -1) {
      flushText();
      segments.push({ kind: 'broken', value: source.slice(index) });
      return segments;
    }

    flushText();
    segments.push({
      kind: delimiter === '$$' ? 'block' : 'inline',
      value: source.slice(start, end),
    });
    index = end + delimiter.length;
  }

  flushText();
  return segments;
}

export function renderMathHtml(expression: string, displayMode: boolean): string {
  return katex.renderToString(expression, {
    displayMode,
    output: 'html',
    strict: 'ignore',
    throwOnError: false,
  });
}

/** 用 KaTeX 严格模式检查一段文本里的所有公式，返回无法渲染的片段。 */
export function findMathIssues(source: string): MathIssue[] {
  const issues: MathIssue[] = [];

  for (const segment of splitMathSegments(source)) {
    if (segment.kind === 'text') continue;

    if (segment.kind === 'broken') {
      issues.push({ expression: segment.value, message: '公式定界符 $ 未闭合' });
      continue;
    }

    if (segment.value.trim() === '') {
      issues.push({ expression: segment.value, message: '公式内容为空' });
      continue;
    }

    try {
      katex.renderToString(segment.value, {
        displayMode: segment.kind === 'block',
        output: 'html',
        strict: 'error',
        throwOnError: true,
      });
    } catch (error) {
      issues.push({ expression: segment.value, message: (error as Error).message.split('\n')[0] });
    }
  }

  return issues;
}
