import { describe, expect, it } from 'vitest';
import { findQuestionById } from '../../data/questions';
import { OPTION_IDS } from '../../types/question';
import type { VariantSnapshot } from '../../types/variant';
import { generateT03Variant } from './t03';
import { validateVariant } from './validate';

const AT = new Date('2026-11-26T10:00:00.000Z');
const SEEDS = Array.from({ length: 100 }, (_, index) => index * 19 + 7);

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

describe('T03 斜向拉力变式生成', () => {
  const variants = SEEDS.map((seed) => generateT03Variant(seed, AT));

  it('100 个 seed 全部通过变式校验', () => {
    for (const snapshot of variants) {
      expect(validateVariant(snapshot)).toEqual([]);
    }
  });

  it('相同 seed 生成完全相同的内容', () => {
    for (const seed of SEEDS) {
      expect(generateT03Variant(seed, AT)).toEqual(generateT03Variant(seed, AT));
    }
  });

  it('快照经过 JSON 往返后仍然一致', () => {
    for (const seed of SEEDS.slice(0, 20)) {
      const snapshot = generateT03Variant(seed, AT);
      expect(JSON.parse(JSON.stringify(snapshot))).toEqual(snapshot);
    }
  });

  it('角度只取勾股角 37°/53°，支持力为正且物体向右加速', () => {
    for (const snapshot of variants) {
      const { m, F, theta, sin, cos, mu, N, a, g } = params(snapshot);
      expect([37, 53]).toContain(theta);
      expect(theta === 37 ? sin : cos).toBeCloseTo(0.6, 10);
      expect(theta === 37 ? cos : sin).toBeCloseTo(0.8, 10);
      expect(N).toBeCloseTo(m * g - F * sin, 6);
      expect(N).toBeGreaterThan(0);
      expect(a).toBeGreaterThan(0);
      expect(mu).toBeGreaterThan(0);
    }
  });

  it('加速度用牛顿第二定律独立复核，四个值都是精确两位小数', () => {
    for (const snapshot of variants) {
      const { m, F, sin, cos, mu, g, fx, fy, N, f, a, aWrong, noFriction, wrongN } = params(snapshot);
      expect(fx).toBeCloseTo(F * cos, 6);
      expect(fy).toBeCloseTo(F * sin, 6);
      expect(f).toBeCloseTo(mu * N, 6);
      expect(a).toBeCloseTo((F * cos - mu * (m * g - F * sin)) / m, 6);
      expect(aWrong).toBeCloseTo((F * cos - mu * m * g) / m, 6);
      expect(noFriction).toBeCloseTo((F * cos) / m, 6);
      expect(wrongN).toBeCloseTo((F * cos - mu * (m * g + F * sin)) / m, 6);
      for (const value of [a, aWrong, noFriction, wrongN]) {
        expect(Math.abs(value * 100 - Math.round(value * 100))).toBeLessThan(1e-6);
      }
      // wrongN>0 时四个值严格递增，天然互不重复。
      expect(wrongN).toBeGreaterThan(0);
      expect(wrongN).toBeLessThan(aWrong);
      expect(aWrong).toBeLessThan(a);
      expect(a).toBeLessThan(noFriction);
    }
  });

  it('正确选项是真实加速度，典型误选按 N=mg 计算', () => {
    for (const snapshot of variants) {
      const { a, aWrong } = params(snapshot);
      expect(optionValue(snapshot, snapshot.correctOptionId)).toBeCloseTo(a, 2);
      expect(optionValue(snapshot, snapshot.typicalWrongOptionId)).toBeCloseTo(aWrong, 2);
    }
  });

  it('四个选项编号齐全、数值互不重复且全部为正', () => {
    for (const snapshot of variants) {
      expect(snapshot.options.map((option) => option.id)).toEqual([...OPTION_IDS]);
      const values = snapshot.options.map((option) => acceleration(option.text));
      expect(new Set(values).size).toBe(4);
      for (const value of values) {
        expect(Number.isFinite(value)).toBe(true);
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

  it('分步解析覆盖分力、支持力、摩擦力与加速度，并以正确选项收尾', () => {
    for (const snapshot of variants) {
      const { fx, fy, N, f, a } = params(snapshot);
      const joined = snapshot.solutionSteps.join('\n');
      expect(joined).toContain('所以选 ' + snapshot.correctOptionId);
      for (const value of [fx, fy, N, f, a]) {
        expect(joined).toContain(String(Number(value.toFixed(2))));
      }
      expect(snapshot.solutionSteps.length).toBeGreaterThanOrEqual(5);
    }
  });

  it('题干保持斜向拉力场景、给出勾股角三角函数值且与原题不同', () => {
    const original = findQuestionById('T03');
    expect(original).toBeDefined();
    for (const snapshot of variants) {
      const { theta } = params(snapshot);
      expect(snapshot.templateId).toBe('T03');
      expect(snapshot.stem).toContain('斜向右上方');
      expect(snapshot.stem).toContain(`\\sin${String(theta)}^\\circ`);
      expect(snapshot.stem).toContain(`\\cos${String(theta)}^\\circ`);
      expect(snapshot.stem).not.toBe(original?.stem);
    }
  });

  it('100 个 seed 覆盖两种角度与多个正确选项位置', () => {
    const angles = new Set(variants.map((snapshot) => params(snapshot).theta));
    expect(angles.size).toBe(2);
    expect(new Set(variants.map((snapshot) => snapshot.stem)).size).toBeGreaterThan(10);
    expect(new Set(variants.map((snapshot) => snapshot.correctOptionId)).size).toBeGreaterThan(1);
  });
});