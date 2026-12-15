import { describe, expect, it } from 'vitest';
import { findQuestionById } from '../../data/questions';
import { OPTION_IDS } from '../../types/question';
import type { VariantSnapshot } from '../../types/variant';
import { generateT01Variant } from './t01';
import { validateVariant } from './validate';

const AT = new Date('2026-11-26T10:00:00.000Z');
const SEEDS = Array.from({ length: 100 }, (_, index) => index * 13 + 5);

/** 选项文本形如 `$24\,\mathrm{m}$，$26\,\mathrm{m}$`，把数值原样取回来做交叉验证。 */
function pairValues(text: string): [number, number] {
  const matched = text.match(/^\$(-?[\d.]+)\\,\\mathrm\{m\}\$，\$(-?[\d.]+)\\,\\mathrm\{m\}\$/);
  if (!matched) {
    throw new Error(`选项格式不合法：${text}`);
  }
  return [Number(matched[1]), Number(matched[2])];
}

function optionText(snapshot: VariantSnapshot, id: string): string {
  const found = snapshot.options.find((option) => option.id === id);
  if (!found) {
    throw new Error(`快照缺少选项 ${id}`);
  }
  return found.text;
}

function numberParams(snapshot: VariantSnapshot): Record<string, number> {
  return snapshot.params as Record<string, number>;
}

describe('T01 减速后反向变式生成', () => {
  const variants = SEEDS.map((seed) => generateT01Variant(seed, AT));

  it('100 个 seed 全部通过变式校验', () => {
    for (const snapshot of variants) {
      expect(validateVariant(snapshot)).toEqual([]);
    }
  });

  it('相同 seed 生成完全相同的内容', () => {
    for (const seed of SEEDS) {
      expect(generateT01Variant(seed, AT)).toEqual(generateT01Variant(seed, AT));
    }
  });

  it('快照经过 JSON 往返后仍然一致', () => {
    for (const seed of SEEDS.slice(0, 20)) {
      const snapshot = generateT01Variant(seed, AT);
      expect(JSON.parse(JSON.stringify(snapshot))).toEqual(snapshot);
    }
  });

  it('参数满足 v0>0、a<0 且 t0<T<2t0', () => {
    for (const snapshot of variants) {
      const { v0, a, T, t0 } = numberParams(snapshot);
      expect(v0).toBeGreaterThan(0);
      expect(a).toBeLessThan(0);
      expect(t0).toBeCloseTo(v0 / -a, 10);
      expect(T).toBeGreaterThan(t0);
      expect(T).toBeLessThan(2 * t0);
      expect(Number.isInteger(T)).toBe(true);
    }
  });

  it('位移用平均速度公式独立交叉验证', () => {
    for (const snapshot of variants) {
      const { v0, a, T, x } = numberParams(snapshot);
      const endVelocity = v0 + a * T;
      expect(endVelocity).toBeLessThan(0);
      expect(x).toBeCloseTo(((v0 + endVelocity) / 2) * T, 6);
      expect(x).toBeGreaterThan(0);
    }
  });

  it('停车前路程用 v²=2as 独立交叉验证，总路程按分段求和', () => {
    for (const snapshot of variants) {
      const { v0, a, T, t0, s1, s2, s, x } = numberParams(snapshot);
      // 生成器按规格用 v0²/(2|a|)，这里改用速度三角形面积独立复算。
      expect(s1).toBeCloseTo((v0 * t0) / 2, 6);
      expect(s).toBeCloseTo(s1 + s2, 9);
      expect(s2).toBeGreaterThan(0);
      expect(s).toBeGreaterThan(x);
      expect(s2).toBeCloseTo(((-a) * (T - t0) * (T - t0)) / 2, 6);
    }
  });

  it('正确选项给出位移大小与路程', () => {
    for (const snapshot of variants) {
      const { x, s } = numberParams(snapshot);
      const [displacement, distance] = pairValues(optionText(snapshot, snapshot.correctOptionId));
      expect(displacement).toBeCloseTo(x, 2);
      expect(distance).toBeCloseTo(s, 2);
    }
  });

  it('典型误选把位移大小当成路程', () => {
    for (const snapshot of variants) {
      const { x } = numberParams(snapshot);
      const [first, second] = pairValues(optionText(snapshot, snapshot.typicalWrongOptionId));
      expect(first).toBeCloseTo(x, 2);
      expect(second).toBeCloseTo(x, 2);
    }
  });

  it('四个选项编号齐全、文本不重复、数值全部有限', () => {
    for (const snapshot of variants) {
      expect(snapshot.options.map((option) => option.id)).toEqual([...OPTION_IDS]);
      const texts = snapshot.options.map((option) => option.text);
      expect(new Set(texts).size).toBe(4);
      for (const text of texts) {
        const [first, second] = pairValues(text);
        expect(Number.isFinite(first)).toBe(true);
        expect(Number.isFinite(second)).toBe(true);
        expect(text).not.toMatch(/NaN|Infinity|undefined/);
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

  it('分步解析的数值与生成参数一致，并以正确选项收尾', () => {
    for (const snapshot of variants) {
      const { t0, T, x, s, s1, s2 } = numberParams(snapshot);
      const joined = snapshot.solutionSteps.join('\n');
      expect(joined).toContain('所以选 ' + snapshot.correctOptionId);
      expect(joined).toContain(String(Number(t0.toFixed(2))));
      expect(joined).toContain(String(Number(T.toFixed(2))));
      expect(joined).toContain(String(Number(x.toFixed(2))));
      expect(joined).toContain(String(Number(s.toFixed(2))));
      expect(joined).toContain(String(Number(s1.toFixed(2))));
      expect(joined).toContain(String(Number(s2.toFixed(2))));
      expect(snapshot.solutionSteps.length).toBeGreaterThanOrEqual(4);
    }
  });

  it('题干保留减速反向场景且与原题不同', () => {
    const original = findQuestionById('T01');
    expect(original).toBeDefined();
    for (const snapshot of variants) {
      expect(snapshot.templateId).toBe('T01');
      expect(snapshot.stem).toContain('质点沿');
      expect(snapshot.stem).toContain('\\sim');
      expect(snapshot.stem).not.toBe(original?.stem);
    }
  });

  it('100 个 seed 覆盖多种参数与多个正确选项位置', () => {
    expect(new Set(variants.map((snapshot) => snapshot.stem)).size).toBeGreaterThan(10);
    const positions = new Set(variants.map((snapshot) => snapshot.correctOptionId));
    expect(positions.size).toBeGreaterThan(1);
    expect(new Set(variants.map((snapshot) => snapshot.seed)).size).toBe(SEEDS.length);
  });

  it('扩展后的减速度参数池被覆盖，且所有数值都是 0.25 的整数倍（无浮点误差）', () => {
    const decelerations = new Set(variants.map((snapshot) => -numberParams(snapshot).a));
    expect(decelerations.size).toBeGreaterThanOrEqual(5);
    expect(decelerations.has(2.5)).toBe(true);
    expect(decelerations.has(1)).toBe(true);
    for (const snapshot of variants) {
      for (const value of Object.values(numberParams(snapshot))) {
        expect(Number.isInteger(value * 4)).toBe(true);
      }
    }
  });
});
