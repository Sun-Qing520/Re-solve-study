import { describe, expect, it } from 'vitest';
import { findQuestionById } from '../../data/questions';
import { OPTION_IDS } from '../../types/question';
import type { VariantSnapshot } from '../../types/variant';
import { generateT05Variant } from './t05';
import { validateVariant } from './validate';

const AT = new Date('2026-11-26T10:00:00.000Z');
const SEEDS = Array.from({ length: 100 }, (_, index) => index * 31 + 17);

function params(snapshot: VariantSnapshot): Record<string, number> {
  return snapshot.params as Record<string, number>;
}

function force(text: string): number {
  const matched = text.match(/^\$(-?[\d.]+)\\,\\mathrm\{N\}\$/);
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
  return force(found.text);
}

describe('T05 凸桥最高点变式生成', () => {
  const variants = SEEDS.map((seed) => generateT05Variant(seed, AT));

  it('100 个 seed 全部通过变式校验', () => {
    for (const snapshot of variants) {
      expect(validateVariant(snapshot)).toEqual([]);
    }
  });

  it('相同 seed 生成完全相同的内容', () => {
    for (const seed of SEEDS) {
      expect(generateT05Variant(seed, AT)).toEqual(generateT05Variant(seed, AT));
    }
  });

  it('向心力为整数且落在 0.2mg—0.8mg，汽车不飞离桥面', () => {
    for (const snapshot of variants) {
      const { m, v, R, g, mg, fc, n } = params(snapshot);
      expect(mg).toBe(m * g);
      expect(Number.isInteger(fc)).toBe(true);
      expect(fc).toBeCloseTo((m * v * v) / R, 6);
      expect(fc).toBeGreaterThanOrEqual(0.2 * mg);
      expect(fc).toBeLessThanOrEqual(0.8 * mg);
      expect(fc).not.toBe(mg / 2);
      expect(n).toBeGreaterThan(0);
      expect(v).toBeGreaterThan(0);
      expect(R).toBeGreaterThan(0);
    }
  });

  it('支持力用竖直方向牛顿第二定律独立复核', () => {
    for (const snapshot of variants) {
      const { m, v, R, g, n, nWrong } = params(snapshot);
      expect(n).toBeCloseTo(m * g - (m * v * v) / R, 6);
      expect(nWrong).toBeCloseTo(m * g + (m * v * v) / R, 6);
      expect(n).toBeLessThan(m * g);
      expect(nWrong).toBeGreaterThan(m * g);
    }
  });

  it('正确选项是 mg−mv²/R，典型误选是方向写反的 mg+mv²/R', () => {
    for (const snapshot of variants) {
      const { n, nWrong, mg, fc } = params(snapshot);
      expect(optionValue(snapshot, snapshot.correctOptionId)).toBe(n);
      expect(optionValue(snapshot, snapshot.typicalWrongOptionId)).toBe(nWrong);
      const values = snapshot.options.map((option) => force(option.text));
      expect(values).toContain(mg);
      expect(values).toContain(fc);
    }
  });

  it('四个选项编号齐全、数值互不重复且全部为正整数', () => {
    for (const snapshot of variants) {
      expect(snapshot.options.map((option) => option.id)).toEqual([...OPTION_IDS]);
      const values = snapshot.options.map((option) => force(option.text));
      expect(new Set(values).size).toBe(4);
      for (const value of values) {
        expect(Number.isInteger(value)).toBe(true);
        expect(value).toBeGreaterThan(0);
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

  it('分步解析给出向心力与支持力数值，并以正确选项收尾', () => {
    for (const snapshot of variants) {
      const { mg, fc, n } = params(snapshot);
      const joined = snapshot.solutionSteps.join('\n');
      expect(joined).toContain('所以选 ' + snapshot.correctOptionId);
      expect(joined).toContain('竖直向下');
      for (const value of [mg, fc, n]) {
        expect(joined).toContain(String(value));
      }
    }
  });

  it('题干保持凸桥最高点场景且与原题不同', () => {
    const original = findQuestionById('T05');
    expect(original).toBeDefined();
    for (const snapshot of variants) {
      expect(snapshot.templateId).toBe('T05');
      expect(snapshot.stem).toContain('凸桥最高点');
      expect(snapshot.stem).not.toBe(original?.stem);
    }
  });

  it('100 个 seed 覆盖多种参数与多个正确选项位置', () => {
    expect(new Set(variants.map((snapshot) => snapshot.stem)).size).toBeGreaterThan(10);
    expect(new Set(variants.map((snapshot) => snapshot.correctOptionId)).size).toBeGreaterThan(1);
  });
});