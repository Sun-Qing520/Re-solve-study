import { describe, expect, it } from 'vitest';
import { findQuestionById } from '../../data/questions';
import { OPTION_IDS } from '../../types/question';
import type { VariantSnapshot } from '../../types/variant';
import { generateT22Variant } from './t22';
import { validateVariant } from './validate';

const AT = new Date('2026-11-26T10:00:00.000Z');
const SEEDS = Array.from({ length: 100 }, (_, index) => index * 131 + 113);

interface T22Params {
  readonly media: string;
  readonly n: string;
  readonly sinC: string;
  readonly C: number;
  readonly wrongAngle: number;
}

function params(snapshot: VariantSnapshot): T22Params {
  return snapshot.params as unknown as T22Params;
}

function parseOption(text: string): { angle: number; direction: 'only' | 'also' } {
  const matched = text.match(/^\$([\d.]+)\^\\circ\$，(.+)$/);
  if (!matched) {
    throw new Error(`选项格式不合法：${text}`);
  }
  const tail = matched[2] ?? '';
  const direction = tail.startsWith('只有光从该') ? 'only' : 'also';
  return { angle: Number(matched[1]), direction };
}

function optionParsed(snapshot: VariantSnapshot, id: string): { angle: number; direction: 'only' | 'also' } {
  const found = snapshot.options.find((option) => option.id === id);
  if (!found) {
    throw new Error(`快照缺少选项 ${id}`);
  }
  return parseOption(found.text);
}

describe('T22 全反射临界角变式生成', () => {
  const variants = SEEDS.map((seed) => generateT22Variant(seed, AT));

  it('100 个 seed 全部通过变式校验', () => {
    for (const snapshot of variants) {
      expect(validateVariant(snapshot)).toEqual([]);
    }
  });

  it('相同 seed 生成完全相同的内容', () => {
    for (const seed of SEEDS) {
      expect(generateT22Variant(seed, AT)).toEqual(generateT22Variant(seed, AT));
    }
  });

  it('临界角取精确映射，错算角为 90°−C（45° 时用 90°）', () => {
    for (const snapshot of variants) {
      const { C, wrongAngle, n } = params(snapshot);
      expect([30, 45, 60, 37, 53]).toContain(C);
      expect(wrongAngle).toBe(C === 45 ? 90 : 90 - C);
      expect(wrongAngle).not.toBe(C);
      // sinC = 1/n 的精确映射。
      const map: Record<string, number> = { '$2$': 30, '$\\sqrt{2}$': 45, '$\\frac{2\\sqrt{3}}{3}$': 60, '$\\frac{5}{3}$': 37, '$\\frac{5}{4}$': 53 };
      expect(map[n]).toBe(C);
    }
  });

  it('正确选项临界角正确且方向限定，典型误选方向写反', () => {
    for (const snapshot of variants) {
      const { C, wrongAngle } = params(snapshot);
      expect(optionParsed(snapshot, snapshot.correctOptionId)).toEqual({ angle: C, direction: 'only' });
      expect(optionParsed(snapshot, snapshot.typicalWrongOptionId)).toEqual({ angle: C, direction: 'also' });
      const parsed = snapshot.options.map((option) => parseOption(option.text));
      expect(parsed).toContainEqual({ angle: wrongAngle, direction: 'only' });
      expect(parsed).toContainEqual({ angle: wrongAngle, direction: 'also' });
    }
  });

  it('四个选项编号齐全、内容互不重复', () => {
    for (const snapshot of variants) {
      expect(snapshot.options.map((option) => option.id)).toEqual([...OPTION_IDS]);
      expect(new Set(snapshot.options.map((option) => option.text)).size).toBe(4);
    }
  });

  it('剔除原题「玻璃 + n=2」，三级提示不泄露答案', () => {
    const original = findQuestionById('T22');
    for (const snapshot of variants) {
      const { media, n } = params(snapshot);
      expect(media === '玻璃' && n === '$2$').toBe(false);
      expect(snapshot.stem).not.toBe(original?.stem);
      expect(snapshot.hints.map((hint) => hint.kind)).toEqual(['concept', 'process', 'formula']);
      for (const hint of snapshot.hints) {
        expect(hint.text).not.toMatch(/所以选|正确答案|故选/);
      }
    }
  });

  it('解析给出临界角与方向条件并以正确选项收尾', () => {
    for (const snapshot of variants) {
      const { C, media } = params(snapshot);
      const joined = snapshot.solutionSteps.join('\n');
      expect(joined).toContain('所以选 ' + snapshot.correctOptionId);
      expect(joined).toContain(`C=${String(C)}^\\circ`);
      expect(joined).toContain(media);
    }
  });

  it('覆盖全部 5 种临界角与 4 种介质，正确选项位置不固定', () => {
    const many = Array.from({ length: 800 }, (_, index) => generateT22Variant(index * 137 + 127, AT));
    const angles = new Set(many.map((snapshot) => params(snapshot).C));
    const media = new Set(many.map((snapshot) => params(snapshot).media));
    expect(angles.size).toBe(5);
    expect(media.size).toBe(4);
    expect(new Set(variants.map((snapshot) => snapshot.correctOptionId)).size).toBeGreaterThan(1);
  });
});