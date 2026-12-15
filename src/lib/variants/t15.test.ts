import { describe, expect, it } from 'vitest';
import { findQuestionById } from '../../data/questions';
import { OPTION_IDS } from '../../types/question';
import type { VariantSnapshot } from '../../types/variant';
import { generateT15Variant } from './t15';
import { validateVariant } from './validate';

const AT = new Date('2026-11-26T10:00:00.000Z');
const SEEDS = Array.from({ length: 100 }, (_, index) => index * 79 + 67);

function params(snapshot: VariantSnapshot): Record<string, number> {
  return snapshot.params as Record<string, number>;
}

function parseForce(text: string): [number, string] {
  const matched = text.match(/^\$([\d.]+)\\,\\mathrm\{N\}\$，方向与初速度(相反|相同)$/);
  if (!matched) {
    throw new Error(`选项格式不合法：${text}`);
  }
  return [Number(matched[1]), matched[2] ?? ''];
}

function optionForce(snapshot: VariantSnapshot, id: string): [number, string] {
  const found = snapshot.options.find((option) => option.id === id);
  if (!found) {
    throw new Error(`快照缺少选项 ${id}`);
  }
  return parseForce(found.text);
}

describe('T15 反弹冲量变式生成', () => {
  const variants = SEEDS.map((seed) => generateT15Variant(seed, AT));

  it('100 个 seed 全部通过变式校验', () => {
    for (const snapshot of variants) {
      expect(validateVariant(snapshot)).toEqual([]);
    }
  });

  it('相同 seed 生成完全相同的内容', () => {
    for (const seed of SEEDS) {
      expect(generateT15Variant(seed, AT)).toEqual(generateT15Variant(seed, AT));
    }
  });

  it('v1>v2>0，动量变化与平均作用力用动量定理独立复核', () => {
    for (const snapshot of variants) {
      const { m, v1, v2, dt, p1, p2, dp, F, fWrong } = params(snapshot);
      expect(v1).toBeGreaterThan(v2);
      expect(v2).toBeGreaterThan(0);
      expect(p1).toBeCloseTo(m * v1, 6);
      expect(p2).toBeCloseTo(-m * v2, 6);
      expect(dp).toBeCloseTo(-m * (v1 + v2), 6);
      expect(F).toBeCloseTo((m * (v1 + v2)) / dt, 6);
      expect(fWrong).toBeCloseTo((m * (v1 - v2)) / dt, 6);
      expect(F).toBeGreaterThan(fWrong);
      expect(fWrong).toBeGreaterThan(0);
      for (const value of [p1, p2, dp, F, fWrong]) {
        expect(Math.abs(value * 100 - Math.round(value * 100))).toBeLessThan(1e-6);
      }
    }
  });

  it('正确选项大小正确且方向相反，典型误选漏掉反弹负号', () => {
    for (const snapshot of variants) {
      const { F, fWrong } = params(snapshot);
      expect(optionForce(snapshot, snapshot.correctOptionId)).toEqual([F, '相反']);
      expect(optionForce(snapshot, snapshot.typicalWrongOptionId)).toEqual([fWrong, '相反']);
      const forces = snapshot.options.map((option) => parseForce(option.text));
      expect(forces).toContainEqual([F, '相同']);
      expect(forces).toContainEqual([fWrong, '相同']);
    }
  });

  it('四个选项编号齐全、内容互不重复', () => {
    for (const snapshot of variants) {
      expect(snapshot.options.map((option) => option.id)).toEqual([...OPTION_IDS]);
      expect(new Set(snapshot.options.map((option) => option.text)).size).toBe(4);
      for (const option of snapshot.options) {
        expect(() => parseForce(option.text)).not.toThrow();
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

  it('题干含反弹与正方向约定，解析给出动量变化并以正确选项收尾', () => {
    const original = findQuestionById('T15');
    for (const snapshot of variants) {
      const { dp, F } = params(snapshot);
      expect(snapshot.stem).toContain('反弹');
      expect(snapshot.stem).toContain('规定初速度方向为正方向');
      expect(snapshot.stem).not.toBe(original?.stem);
      const joined = snapshot.solutionSteps.join('\n');
      expect(joined).toContain('所以选 ' + snapshot.correctOptionId);
      expect(joined).toContain(String(Number(dp.toFixed(2))));
      expect(joined).toContain(String(Number(F.toFixed(2))));
    }
  });

  it('100 个 seed 覆盖多种参数与多个正确选项位置', () => {
    expect(new Set(variants.map((snapshot) => snapshot.stem)).size).toBeGreaterThan(10);
    expect(new Set(variants.map((snapshot) => snapshot.correctOptionId)).size).toBeGreaterThan(1);
  });
});