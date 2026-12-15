import { describe, expect, it } from 'vitest';
import { findQuestionById } from '../../data/questions';
import { OPTION_IDS } from '../../types/question';
import type { VariantSnapshot } from '../../types/variant';
import { generateT07Variant } from './t07';
import { validateVariant } from './validate';

const AT = new Date('2026-11-26T10:00:00.000Z');
const SEEDS = Array.from({ length: 100 }, (_, index) => index * 43 + 31);

function params(snapshot: VariantSnapshot): Record<string, number> {
  return snapshot.params as Record<string, number>;
}

function parsePair(text: string): [number, number] {
  const matched = text.match(/^\$(-?[\d.]+)\\,\\mathrm\{m\/s\}\$，\$(-?[\d.]+)\\,\\mathrm\{J\}\$$/);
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

describe('T07 完全非弹性碰撞变式生成', () => {
  const variants = SEEDS.map((seed) => generateT07Variant(seed, AT));

  it('100 个 seed 全部通过变式校验', () => {
    for (const snapshot of variants) {
      expect(validateVariant(snapshot)).toEqual([]);
    }
  });

  it('相同 seed 生成完全相同的内容', () => {
    for (const seed of SEEDS) {
      expect(generateT07Variant(seed, AT)).toEqual(generateT07Variant(seed, AT));
    }
  });

  it('参数满足整除约束：共同速度为整数，B 初始静止', () => {
    for (const snapshot of variants) {
      const { mA, mB, v0, v } = params(snapshot);
      expect(mA).toBeGreaterThan(0);
      expect(mB).toBeGreaterThan(0);
      expect(v0).toBeGreaterThan(0);
      expect((mA * v0) % (mA + mB)).toBe(0);
      expect(Number.isInteger(v)).toBe(true);
      expect(v).toBeGreaterThan(0);
      expect(v).toBeLessThan(v0);
    }
  });

  it('动量守恒与动能损失用独立公式精确复核', () => {
    for (const snapshot of variants) {
      const { mA, mB, v0, v, ek0, ek1, dEk } = params(snapshot);
      expect(mA * v0).toBe((mA + mB) * v);
      expect(ek0).toBeCloseTo(0.5 * mA * v0 * v0, 6);
      expect(ek1).toBeCloseTo(0.5 * (mA + mB) * v * v, 6);
      expect(dEk).toBeCloseTo(ek0 - ek1, 6);
      // 独立写法：约化质量公式 ΔEk = ½·mA·mB/(mA+mB)·v0²。
      expect(dEk).toBeCloseTo((0.5 * mA * mB * v0 * v0) / (mA + mB), 6);
      expect(dEk).toBeGreaterThan(0);
      for (const value of [ek0, ek1, dEk]) {
        expect(Number.isInteger(value * 2)).toBe(true);
      }
    }
  });

  it('正确选项是共同速度与真实损失，典型误选认为动能也守恒', () => {
    for (const snapshot of variants) {
      const { v, dEk, v0, ek0 } = params(snapshot);
      expect(optionPair(snapshot, snapshot.correctOptionId)).toEqual([v, dEk]);
      expect(optionPair(snapshot, snapshot.typicalWrongOptionId)).toEqual([v, 0]);
      const pairs = snapshot.options.map((option) => parsePair(option.text));
      expect(pairs).toContainEqual([v0, 0]);
      expect(pairs).toContainEqual([v, ek0]);
    }
  });

  it('四个选项编号齐全、内容互不重复', () => {
    for (const snapshot of variants) {
      expect(snapshot.options.map((option) => option.id)).toEqual([...OPTION_IDS]);
      const texts = snapshot.options.map((option) => option.text);
      expect(new Set(texts).size).toBe(4);
      for (const text of texts) {
        const [velocity, loss] = parsePair(text);
        expect(Number.isFinite(velocity)).toBe(true);
        expect(Number.isFinite(loss)).toBe(true);
        expect(velocity).toBeGreaterThan(0);
        expect(loss).toBeGreaterThanOrEqual(0);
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

  it('分步解析包含动量守恒、前后动能与损失，并以正确选项收尾', () => {
    for (const snapshot of variants) {
      const { v, ek0, ek1, dEk } = params(snapshot);
      const joined = snapshot.solutionSteps.join('\n');
      expect(joined).toContain('所以选 ' + snapshot.correctOptionId);
      expect(joined).toContain('动量守恒');
      for (const value of [v, ek0, ek1, dEk]) {
        expect(joined).toContain(String(Number(value.toFixed(2))));
      }
    }
  });

  it('题干保持碰后粘连场景且与原题不同', () => {
    const original = findQuestionById('T07');
    expect(original).toBeDefined();
    for (const snapshot of variants) {
      expect(snapshot.templateId).toBe('T07');
      expect(snapshot.stem).toContain('粘在一起');
      expect(snapshot.stem).toContain('静止');
      expect(snapshot.stem).not.toBe(original?.stem);
    }
  });

  it('100 个 seed 覆盖多种质量组合与多个正确选项位置', () => {
    expect(new Set(variants.map((snapshot) => snapshot.stem)).size).toBeGreaterThan(10);
    expect(new Set(variants.map((snapshot) => snapshot.correctOptionId)).size).toBeGreaterThan(1);
  });
});