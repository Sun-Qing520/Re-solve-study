import { describe, expect, it } from 'vitest';
import { findQuestionById } from '../../data/questions';
import { OPTION_IDS } from '../../types/question';
import type { VariantSnapshot } from '../../types/variant';
import { generateT04Variant } from './t04';
import { validateVariant } from './validate';

const AT = new Date('2026-11-26T10:00:00.000Z');
const SEEDS = Array.from({ length: 100 }, (_, index) => index * 23 + 13);

function params(snapshot: VariantSnapshot): Record<string, number> {
  return snapshot.params as Record<string, number>;
}

function energy(text: string): number {
  const matched = text.match(/^\$(-?[\d.]+)\\,\\mathrm\{J\}\$/);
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
  return energy(found.text);
}

describe('T04 粗糙斜面变式生成', () => {
  const variants = SEEDS.map((seed) => generateT04Variant(seed, AT));

  it('100 个 seed 全部通过变式校验', () => {
    for (const snapshot of variants) {
      expect(validateVariant(snapshot)).toEqual([]);
    }
  });

  it('相同 seed 生成完全相同的内容', () => {
    for (const seed of SEEDS) {
      expect(generateT04Variant(seed, AT)).toEqual(generateT04Variant(seed, AT));
    }
  });

  it('斜面只取勾股三角形及其倍比，sin/cos 以精确分数给出', () => {
    for (const snapshot of variants) {
      const { opp, adj, hyp, scale, h, L, base } = params(snapshot);
      expect(['3-4-5', '5-12-13']).toContain(`${opp}-${adj}-${hyp}`);
      expect(opp * opp + adj * adj).toBe(hyp * hyp);
      expect([1, 2]).toContain(scale);
      expect(h).toBe(opp * scale);
      expect(L).toBe(hyp * scale);
      expect(base).toBe(adj * scale);
      expect(snapshot.stem).toContain(`\\sin\\theta=\\frac{${opp}}{${hyp}}`);
      expect(snapshot.stem).toContain(`\\cos\\theta=\\frac{${adj}}{${hyp}}`);
    }
  });

  it('满足下滑条件 sinθ−μcosθ≥0.1，末动能为正且留有裕度', () => {
    for (const snapshot of variants) {
      const { opp, adj, hyp, mu, m, g, L, ek } = params(snapshot);
      expect(opp - mu * adj).toBeGreaterThanOrEqual(0.1 * hyp);
      expect(ek).toBeGreaterThan(0);
      // 末动能至少是 mgL×0.1，不贴临界。
      expect(ek).toBeGreaterThanOrEqual(m * g * L * 0.1 - 1e-9);
    }
  });

  it('末动能用动能定理独立复核，摩擦功按 cosθ·L 交叉验证', () => {
    for (const snapshot of variants) {
      const { m, mu, g, h, L, adj, hyp, mgh, wf, ek } = params(snapshot);
      expect(mgh).toBeCloseTo(m * g * h, 6);
      expect(wf).toBeCloseTo(mu * m * g * (adj / hyp) * L, 6);
      expect(ek).toBeCloseTo(m * g * h - mu * m * g * (adj / hyp) * L, 6);
      expect(ek).toBeCloseTo(mgh - wf, 6);
      expect(ek).not.toBe(wf);
      for (const value of [mgh, wf, ek]) {
        expect(Math.abs(value * 100 - Math.round(value * 100))).toBeLessThan(1e-6);
      }
    }
  });

  it('正确选项是末动能，典型误选忽略摩擦直接取 mgh', () => {
    for (const snapshot of variants) {
      const { ek, mgh, wf } = params(snapshot);
      expect(optionValue(snapshot, snapshot.correctOptionId)).toBeCloseTo(ek, 2);
      expect(optionValue(snapshot, snapshot.typicalWrongOptionId)).toBeCloseTo(mgh, 2);
      const values = snapshot.options.map((option) => energy(option.text));
      expect(values).toContain(wf);
      expect(values).toContain(mgh + wf);
    }
  });

  it('四个选项编号齐全、数值互不重复且全部为正', () => {
    for (const snapshot of variants) {
      expect(snapshot.options.map((option) => option.id)).toEqual([...OPTION_IDS]);
      const values = snapshot.options.map((option) => energy(option.text));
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

  it('分步解析包含下滑条件、两种能量与结论句', () => {
    for (const snapshot of variants) {
      const { mgh, wf, ek } = params(snapshot);
      const joined = snapshot.solutionSteps.join('\n');
      expect(joined).toContain('所以选 ' + snapshot.correctOptionId);
      expect(joined).toContain('由静止开始下滑');
      for (const value of [mgh, wf, ek]) {
        expect(joined).toContain(String(Number(value.toFixed(2))));
      }
    }
  });

  it('题干保持粗糙斜面场景且与原题不同', () => {
    const original = findQuestionById('T04');
    expect(original).toBeDefined();
    for (const snapshot of variants) {
      expect(snapshot.templateId).toBe('T04');
      expect(snapshot.stem).toContain('由静止沿粗糙斜面下滑');
      expect(snapshot.stem).not.toBe(original?.stem);
    }
  });

  it('100 个 seed 覆盖两种三角形与多个正确选项位置', () => {
    const triangles = new Set(variants.map((snapshot) => {
      const { opp, adj, hyp } = params(snapshot);
      return `${opp}-${adj}-${hyp}`;
    }));
    expect(triangles.size).toBe(2);
    expect(new Set(variants.map((snapshot) => snapshot.stem)).size).toBeGreaterThan(10);
    expect(new Set(variants.map((snapshot) => snapshot.correctOptionId)).size).toBeGreaterThan(1);
  });
});