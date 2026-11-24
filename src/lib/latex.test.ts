import { describe, expect, it } from 'vitest';
import { findMathIssues, renderMathHtml, splitMathSegments } from './latex';

describe('splitMathSegments', () => {
  it('分离普通文本与行内公式', () => {
    expect(splitMathSegments('位移 $24\\,\\mathrm{m}$，路程')).toEqual([
      { kind: 'text', value: '位移 ' },
      { kind: 'inline', value: '24\\,\\mathrm{m}' },
      { kind: 'text', value: '，路程' },
    ]);
  });

  it('识别独立公式块', () => {
    expect(splitMathSegments('$$E_k=60-16$$')).toEqual([
      { kind: 'block', value: 'E_k=60-16' },
    ]);
  });

  it('定界符未闭合时标记为 broken 而不是当成公式', () => {
    expect(splitMathSegments('未闭合 $x=1')).toEqual([
      { kind: 'text', value: '未闭合 ' },
      { kind: 'broken', value: '$x=1' },
    ]);
  });

  it('转义的 \\$ 不作为公式定界符', () => {
    expect(splitMathSegments('价格 \\$5 元')).toEqual([{ kind: 'text', value: '价格 \\$5 元' }]);
  });
});

describe('findMathIssues', () => {
  it('题库里出现的公式写法均可渲染', () => {
    const samples = [
      '$x=v_0t+\\frac{1}{2}at^2$',
      '$N=mg-F\\sin\\theta$',
      '$v=\\sqrt{GM/r}\\propto r^{-1/2}$',
      '$W_{AB}=-\\Delta E_p=q(\\varphi_A-\\varphi_B)$',
      '$C=\\varepsilon_rS/(4\\pi kd)$',
      '$\\mathcal{E}=BLv$',
      '$\\Delta U=Q-W$',
      '$I:3\\,\\mathrm{A}\\to2\\,\\mathrm{A}$',
      '$0\\sim6\\,\\mathrm{s}$',
    ];
    for (const sample of samples) {
      expect(findMathIssues(sample), sample).toEqual([]);
    }
  });

  it('报告未闭合与非法公式', () => {
    expect(findMathIssues('$x=1')).toEqual([
      { expression: '$x=1', message: '公式定界符 $ 未闭合' },
    ]);
    expect(findMathIssues('$\\frac{1}$')[0]?.message).toContain('KaTeX');
    expect(findMathIssues('$ $')).toEqual([{ expression: ' ', message: '公式内容为空' }]);
  });
});

describe('renderMathHtml', () => {
  it('输出 KaTeX 结构而不是原始 LaTeX', () => {
    const html = renderMathHtml('E_k=60-16', false);
    expect(html).toContain('katex');
    expect(html).not.toContain('E_k=60-16');
  });

  it('非法公式不会抛异常，退化为可读文本', () => {
    expect(() => renderMathHtml('\\frac{1}', false)).not.toThrow();
  });
});
