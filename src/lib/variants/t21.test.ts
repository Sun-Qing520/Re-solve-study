import { describe, expect, it } from 'vitest';
import { findQuestionById } from '../../data/questions';
import { OPTION_IDS } from '../../types/question';
import type { VariantSnapshot } from '../../types/variant';
import { generateT21Variant } from './t21';
import { validateVariant } from './validate';

const AT = new Date('2026-11-26T10:00:00.000Z');
const SEEDS = Array.from({ length: 100 }, (_, index) => index * 127 + 109);

function params(snapshot: VariantSnapshot): Record<string, number> {
  return snapshot.params as Record<string, number>;
}

function parsePair(text: string): [number, number] {
  const matched = text.match(/^\$([\d.]+)\\,\\mathrm\{m\/s\}\$，\$([\d.]+)\\,\\mathrm\{m\}\$$/);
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

describe('T21 简谐横波变式生成', () => {
  const variants = SEEDS.map((seed) => generateT21Variant(seed, AT));

  it('100 个 seed 全部通过变式校验', () => {
    for (const snapshot of variants) {
      expect(validateVariant(snapshot)).toEqual([]);
    }
  });

  it('相同 seed 生成完全相同的内容', () => {
    for (const seed of SEEDS) {
      expect(generateT21Variant(seed, AT)).toEqual(generateT21Variant(seed, AT));
    }
  });

  it('时间为半周期整数倍，波速与质点路程用独立公式复核', () => {
    for (const snapshot of variants) {
      const { lambda, T, A, halfCycles, t, v, s, d } = params(snapshot);
      expect([2, 3, 4, 5, 6, 7, 8]).toContain(halfCycles);
      expect(t).toBeCloseTo((halfCycles * T) / 2, 6);
      expect(v).toBeCloseTo(lambda / T, 6);
      expect(s).toBeCloseTo(2 * halfCycles * A, 6);
      expect(d).toBeCloseTo(v * t, 6);
      expect(s).not.toBe(d);
      expect(s / 2).not.toBe(d);
      for (const value of [v, s, d, t]) {
        expect(Math.abs(value * 100 - Math.round(value * 100))).toBeLessThan(1e-6);
      }
    }
  });

  it('正确选项是 (v, s)，典型误选把波传播距离当质点路程', () => {
    for (const snapshot of variants) {
      const { v, s, d, vWrong, sHalf } = params(snapshot);
      expect(optionPair(snapshot, snapshot.correctOptionId)).toEqual([v, s]);
      expect(optionPair(snapshot, snapshot.typicalWrongOptionId)).toEqual([v, d]);
      const pairs = snapshot.options.map((option) => parsePair(option.text));
      expect(pairs).toContainEqual([vWrong, s]);
      expect(pairs).toContainEqual([v, sHalf]);
    }
  });

  it('四个选项编号齐全、内容互不重复', () => {
    for (const snapshot of variants) {
      expect(snapshot.options.map((option) => option.id)).toEqual([...OPTION_IDS]);
      expect(new Set(snapshot.options.map((option) => option.text)).size).toBe(4);
      for (const option of snapshot.options) {
        expect(() => parsePair(option.text)).not.toThrow();
      }
    }
  });

  it('三级提示按考点、过程、公式排列且不泄露答案', () => {
    for (const snapshot of variants) {
      expect(snapshot.hints.map((hint) => hint.kind)).toEqual(['concept', 'process', 'formula']);
      for (const hint of snapshot.hints) {
        expect(hint.text).not.toMatch(/所以选|正确答案|故选/);
      }
    }
  });

  it('解析强调质点不随波迁移并以正确选项收尾，题干与原题不同', () => {
    const original = findQuestionById('T21');
    for (const snapshot of variants) {
      const { v, s } = params(snapshot);
      const joined = snapshot.solutionSteps.join('\n');
      expect(joined).toContain('所以选 ' + snapshot.correctOptionId);
      expect(joined).toContain('质点并不随波迁移');
      expect(joined).toContain(String(Number(v.toFixed(2))));
      expect(joined).toContain(String(Number(s.toFixed(2))));
      expect(snapshot.stem).not.toBe(original?.stem);
    }
  });

  it('100 个 seed 覆盖多种参数与多个正确选项位置', () => {
    expect(new Set(variants.map((snapshot) => snapshot.stem)).size).toBeGreaterThan(10);
    expect(new Set(variants.map((snapshot) => snapshot.correctOptionId)).size).toBeGreaterThan(1);
  });
});