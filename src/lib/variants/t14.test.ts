import { describe, expect, it } from 'vitest';
import { findQuestionById } from '../../data/questions';
import { OPTION_IDS } from '../../types/question';
import type { VariantSnapshot } from '../../types/variant';
import { generateT14Variant } from './t14';
import { validateVariant } from './validate';

const AT = new Date('2026-11-26T10:00:00.000Z');
const SEEDS = Array.from({ length: 100 }, (_, index) => index * 73 + 61);

function params(snapshot: VariantSnapshot): Record<string, number> {
  return snapshot.params as Record<string, number>;
}

function acceleration(text: string): number {
  const matched = text.match(/^\$(-?[\d.]+)\\,\\mathrm\{m\/s\^2\}\$/);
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
  return acceleration(found.text);
}

describe('T14 恒定功率启动变式生成', () => {
  const variants = SEEDS.map((seed) => generateT14Variant(seed, AT));

  it('100 个 seed 全部通过变式校验', () => {
    for (const snapshot of variants) {
      expect(validateVariant(snapshot)).toEqual([]);
    }
  });

  it('相同 seed 生成完全相同的内容', () => {
    for (const seed of SEEDS) {
      expect(generateT14Variant(seed, AT)).toEqual(generateT14Variant(seed, AT));
    }
  });

  it('牵引力为整数且 F>f、F≠2f，加速度用牛顿第二定律独立复核', () => {
    for (const snapshot of variants) {
      const { m, P, pWatts, f, v, F, a, aNoResist, addResist, onlyResist } = params(snapshot);
      expect(pWatts).toBe(P * 1000);
      expect(Number.isInteger(F)).toBe(true);
      expect(F).toBeCloseTo(pWatts / v, 6);
      expect(F).toBeGreaterThan(f);
      expect(F).not.toBe(2 * f);
      expect(a).toBeCloseTo((F - f) / m, 6);
      expect(a).toBeGreaterThan(0);
      expect(aNoResist).toBeCloseTo(F / m, 6);
      expect(addResist).toBeCloseTo((F + f) / m, 6);
      expect(onlyResist).toBeCloseTo(f / m, 6);
      for (const value of [a, aNoResist, addResist, onlyResist]) {
        expect(Math.abs(value * 100 - Math.round(value * 100))).toBeLessThan(1e-6);
      }
    }
  });

  it('正确选项是 (F−f)/m，典型误选漏减阻力 F/m', () => {
    for (const snapshot of variants) {
      const { a, aNoResist, addResist, onlyResist } = params(snapshot);
      expect(optionValue(snapshot, snapshot.correctOptionId)).toBeCloseTo(a, 2);
      expect(optionValue(snapshot, snapshot.typicalWrongOptionId)).toBeCloseTo(aNoResist, 2);
      const values = snapshot.options.map((option) => acceleration(option.text));
      expect(values).toContain(addResist);
      expect(values).toContain(onlyResist);
      expect(new Set(values).size).toBe(4);
      for (const value of values) {
        expect(value).toBeGreaterThan(0);
      }
    }
  });

  it('四个选项编号齐全、内容互不重复', () => {
    for (const snapshot of variants) {
      expect(snapshot.options.map((option) => option.id)).toEqual([...OPTION_IDS]);
      expect(new Set(snapshot.options.map((option) => option.text)).size).toBe(4);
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

  it('题干含恒定功率与 kW，解析给出牵引力与加速度并以正确选项收尾', () => {
    const original = findQuestionById('T14');
    for (const snapshot of variants) {
      const { F, a } = params(snapshot);
      expect(snapshot.stem).toContain('恒定功率');
      expect(snapshot.stem).toContain('\\mathrm{kW}');
      expect(snapshot.stem).not.toBe(original?.stem);
      const joined = snapshot.solutionSteps.join('\n');
      expect(joined).toContain('所以选 ' + snapshot.correctOptionId);
      expect(joined).toContain(String(Number(F.toFixed(2))));
      expect(joined).toContain(String(Number(a.toFixed(2))));
    }
  });

  it('100 个 seed 覆盖多种参数与多个正确选项位置', () => {
    expect(new Set(variants.map((snapshot) => snapshot.stem)).size).toBeGreaterThan(10);
    expect(new Set(variants.map((snapshot) => snapshot.correctOptionId)).size).toBeGreaterThan(1);
  });
});