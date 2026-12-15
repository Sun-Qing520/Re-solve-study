import { describe, expect, it } from 'vitest';
import { findQuestionById } from '../../data/questions';
import { OPTION_IDS } from '../../types/question';
import type { VariantSnapshot } from '../../types/variant';
import { generateT13Variant } from './t13';
import { validateVariant } from './validate';

const AT = new Date('2026-11-26T10:00:00.000Z');
const SEEDS = Array.from({ length: 100 }, (_, index) => index * 71 + 59);

function params(snapshot: VariantSnapshot): Record<string, number> {
  return snapshot.params as Record<string, number>;
}

function parsePair(text: string): [number, number] {
  const matched = text.match(/^\$\\tan\\alpha=([\d.]+)\$，\$\\tan\\theta=([\d.]+)\$$/);
  if (!matched) {
    throw new Error(`选项格式不合法：${text}`);
  }
  return [Number(matched[1]), Number(matched[2])];
}

function optionPair(snapshot: VariantSnapshot, id: string): [number, number] {
  const found = snapshot.options.find((option) => option.id === id);
  if (!found) {
    throw new Error(`快照缺少选项 ${id}`);
  }
  return parsePair(found.text);
}

describe('T13 平抛偏转角变式生成', () => {
  const variants = SEEDS.map((seed) => generateT13Variant(seed, AT));

  it('100 个 seed 全部通过变式校验', () => {
    for (const snapshot of variants) {
      expect(validateVariant(snapshot)).toEqual([]);
    }
  });

  it('相同 seed 生成完全相同的内容', () => {
    for (const seed of SEEDS) {
      expect(generateT13Variant(seed, AT)).toEqual(generateT13Variant(seed, AT));
    }
  });

  it('位移、速度与两个偏转角正切用独立公式复核，且均为干净有限小数', () => {
    for (const snapshot of variants) {
      const { v0, t, g, x, y, vy, tanAlpha, tanTheta } = params(snapshot);
      expect(v0).toBeGreaterThan(0);
      expect(t).toBeGreaterThan(0);
      expect(x).toBeCloseTo(v0 * t, 6);
      expect(y).toBeCloseTo(0.5 * g * t * t, 6);
      expect(vy).toBeCloseTo(g * t, 6);
      expect(tanAlpha).toBeCloseTo((g * t) / v0, 6);
      expect(tanTheta).toBeCloseTo((g * t) / (2 * v0), 6);
      expect(tanAlpha).toBeCloseTo(2 * tanTheta, 6);
      expect(tanAlpha).not.toBe(tanTheta);
      for (const value of [x, y, vy, tanAlpha, tanTheta]) {
        expect(Math.abs(value * 100 - Math.round(value * 100))).toBeLessThan(1e-6);
      }
    }
  });

  it('正确选项是 (tanα, tanθ)，典型误选把两角混为一谈', () => {
    for (const snapshot of variants) {
      const { tanAlpha, tanTheta } = params(snapshot);
      expect(optionPair(snapshot, snapshot.correctOptionId)).toEqual([tanAlpha, tanTheta]);
      expect(optionPair(snapshot, snapshot.typicalWrongOptionId)).toEqual([tanTheta, tanTheta]);
      const pairs = snapshot.options.map((option) => parsePair(option.text));
      expect(pairs).toContainEqual([tanAlpha, tanAlpha]);
      expect(pairs).toContainEqual([tanTheta, tanAlpha]);
    }
  });

  it('四个选项编号齐全、内容互不重复', () => {
    for (const snapshot of variants) {
      expect(snapshot.options.map((option) => option.id)).toEqual([...OPTION_IDS]);
      const texts = snapshot.options.map((option) => option.text);
      expect(new Set(texts).size).toBe(4);
      for (const text of texts) {
        expect(() => parsePair(text)).not.toThrow();
      }
    }
  });

  it('三级提示按考点、过程、公式排列且不泄露答案', () => {
    for (const snapshot of variants) {
      expect(snapshot.hints.map((hint) => hint.kind)).toEqual(['concept', 'process', 'formula']);
      expect(snapshot.hints.map((hint) => hint.level)).toEqual([1, 2, 3]);
      for (const hint of snapshot.hints) {
        expect(hint.text).not.toMatch(/所以选|正确答案|故选/);
      }
    }
  });

  it('分步解析给出两个正切值并以正确选项收尾，题干与原题不同', () => {
    const original = findQuestionById('T13');
    for (const snapshot of variants) {
      const { tanAlpha, tanTheta } = params(snapshot);
      const joined = snapshot.solutionSteps.join('\n');
      expect(joined).toContain('所以选 ' + snapshot.correctOptionId);
      expect(joined).toContain(String(Number(tanAlpha.toFixed(2))));
      expect(joined).toContain(String(Number(tanTheta.toFixed(2))));
      expect(snapshot.stem).toContain('水平抛出');
      expect(snapshot.stem).not.toBe(original?.stem);
    }
  });

  it('100 个 seed 覆盖多种参数与多个正确选项位置', () => {
    expect(new Set(variants.map((snapshot) => snapshot.stem)).size).toBeGreaterThan(8);
    expect(new Set(variants.map((snapshot) => snapshot.correctOptionId)).size).toBeGreaterThan(1);
  });
});