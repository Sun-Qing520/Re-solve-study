import { describe, expect, it } from 'vitest';
import { findQuestionById } from '../../data/questions';
import { OPTION_IDS } from '../../types/question';
import type { VariantSnapshot } from '../../types/variant';
import { generateT02Variant } from './t02';
import { validateVariant } from './validate';

const AT = new Date('2026-11-26T10:00:00.000Z');
const SEEDS = Array.from({ length: 100 }, (_, index) => index * 29 + 11);

function metres(text: string): number {
  const matched = text.match(/^\$(-?[\d.]+)\\,\\mathrm\{m\}\$/);
  if (!matched) {
    throw new Error(`选项格式不合法：${text}`);
  }
  return Number(matched[1]);
}

function optionValue(snapshot: VariantSnapshot, id: string): number {
  const found = snapshot.options.find((option) => option.id === id);
  if (!found) {
    throw new Error(`快照缺少选项 ${id}`);
  }
  return metres(found.text);
}

function params(snapshot: VariantSnapshot): Record<string, number> {
  return snapshot.params as Record<string, number>;
}

describe('T02 汽车刹车变式生成', () => {
  const variants = SEEDS.map((seed) => generateT02Variant(seed, AT));

  it('100 个 seed 全部通过变式校验', () => {
    for (const snapshot of variants) {
      expect(validateVariant(snapshot)).toEqual([]);
    }
  });

  it('相同 seed 生成完全相同的内容', () => {
    for (const seed of SEEDS) {
      expect(generateT02Variant(seed, AT)).toEqual(generateT02Variant(seed, AT));
    }
  });

  it('v0、a、T 均为正，且询问时间大于实际停车时间', () => {
    for (const snapshot of variants) {
      const { v0, a, T, t0 } = params(snapshot);
      expect(v0).toBeGreaterThan(0);
      expect(a).toBeGreaterThan(0);
      expect(T).toBeGreaterThan(0);
      expect(t0).toBeCloseTo(v0 / a, 10);
      expect(T).toBeGreaterThan(t0);
      expect(T).toBeLessThan(2 * t0);
    }
  });

  it('正确位移用速度三角形面积独立交叉验证', () => {
    for (const snapshot of variants) {
      const { v0, a, t0, x } = params(snapshot);
      expect(x).toBeCloseTo((v0 * t0) / 2, 6);
      expect(x).toBeCloseTo((v0 * v0) / (2 * a), 6);
      expect(optionValue(snapshot, snapshot.correctOptionId)).toBeCloseTo(x, 2);
    }
  });

  it('典型误选等于直接代入完整时间 T', () => {
    for (const snapshot of variants) {
      const { v0, a, T, t0, x, naive } = params(snapshot);
      expect(naive).toBeCloseTo(v0 * T - 0.5 * a * T * T, 6);
      // 独立写法：刹车位移减去停车后那段不存在的反向位移。
      expect(naive).toBeCloseTo(x - 0.5 * a * (T - t0) * (T - t0), 6);
      expect(naive).toBeGreaterThan(0);
      expect(naive).toBeLessThan(x);
      expect(optionValue(snapshot, snapshot.typicalWrongOptionId)).toBeCloseTo(naive, 2);
    }
  });

  it('四个选项数值互不重复且都是正数', () => {
    for (const snapshot of variants) {
      expect(snapshot.options.map((option) => option.id)).toEqual([...OPTION_IDS]);
      const values = snapshot.options.map((option) => metres(option.text));
      expect(new Set(values).size).toBe(4);
      for (const value of values) {
        expect(Number.isFinite(value)).toBe(true);
        expect(value).toBeGreaterThan(0);
      }
    }
  });

  it('题干明确刹车直至停止，不出现停车后反向的表述', () => {
    const original = findQuestionById('T02');
    for (const snapshot of variants) {
      expect(snapshot.templateId).toBe('T02');
      expect(snapshot.stem).toContain('直至停止');
      expect(snapshot.stem).not.toContain('反向');
      expect(snapshot.stem).not.toBe(original?.stem);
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

  it('分步解析包含停车时间与两种位移算法', () => {
    for (const snapshot of variants) {
      const { t0, T, x, naive } = params(snapshot);
      const joined = snapshot.solutionSteps.join('\n');
      expect(joined).toContain('所以选 ' + snapshot.correctOptionId);
      expect(joined).toContain(String(Number(t0.toFixed(2))));
      expect(joined).toContain(String(Number(T.toFixed(2))));
      expect(joined).toContain(String(Number(x.toFixed(2))));
      expect(joined).toContain(String(Number(naive.toFixed(2))));
    }
  });

  it('100 个 seed 覆盖多种参数与多个正确选项位置', () => {
    expect(new Set(variants.map((snapshot) => snapshot.stem)).size).toBeGreaterThan(10);
    expect(new Set(variants.map((snapshot) => snapshot.correctOptionId)).size).toBeGreaterThan(1);
  });

  it('扩展后的减速度参数池被覆盖，且所有数值都是 0.25 的整数倍（无浮点误差）', () => {
    const decelerations = new Set(variants.map((snapshot) => params(snapshot).a));
    expect(decelerations.size).toBeGreaterThanOrEqual(4);
    expect(decelerations.has(2.5)).toBe(true);
    expect(decelerations.has(5)).toBe(true);
    for (const snapshot of variants) {
      for (const value of Object.values(params(snapshot))) {
        expect(Number.isInteger(value * 4)).toBe(true);
      }
    }
  });
});
