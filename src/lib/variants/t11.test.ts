import { describe, expect, it } from 'vitest';
import { findQuestionById } from '../../data/questions';
import { OPTION_IDS } from '../../types/question';
import type { VariantSnapshot } from '../../types/variant';
import { generateT11Variant } from './t11';
import { validateVariant } from './validate';

const AT = new Date('2026-11-26T10:00:00.000Z');
const SEEDS = Array.from({ length: 100 }, (_, index) => index * 61 + 47);

function params(snapshot: VariantSnapshot): Record<string, number | string> {
  return snapshot.params as Record<string, number | string>;
}

function num(snapshot: VariantSnapshot, key: string): number {
  const value = params(snapshot)[key];
  if (typeof value !== 'number') {
    throw new Error(`参数 ${key} 应为数值`);
  }
  return value;
}

function parseTriple(text: string): [number, number, string] {
  const matched = text.match(/^\$([\d.]+)\\,\\mathrm\{V\}\$，\$([\d.]+)\\,\\mathrm\{A\}\$，与运动方向(相反|相同)$/);
  if (!matched) {
    throw new Error(`选项格式不合法：${text}`);
  }
  return [Number(matched[1]), Number(matched[2]), matched[3] ?? ''];
}

function optionTriple(snapshot: VariantSnapshot, id: string): [number, number, string] {
  const found = snapshot.options.find((option) => option.id === id);
  if (!found) {
    throw new Error(`快照缺少选项 ${id}`);
  }
  return parseTriple(found.text);
}

describe('T11 导体棒切割磁感线变式生成', () => {
  const variants = SEEDS.map((seed) => generateT11Variant(seed, AT));

  it('100 个 seed 全部通过变式校验', () => {
    for (const snapshot of variants) {
      expect(validateVariant(snapshot)).toEqual([]);
    }
  });

  it('相同 seed 生成完全相同的内容', () => {
    for (const seed of SEEDS) {
      expect(generateT11Variant(seed, AT)).toEqual(generateT11Variant(seed, AT));
    }
  });

  it('B、L、v、R 均为正，电动势与电流用独立公式精确复核', () => {
    for (const snapshot of variants) {
      const B = num(snapshot, 'B');
      const L = num(snapshot, 'L');
      const v = num(snapshot, 'v');
      const R = num(snapshot, 'R');
      const emf = num(snapshot, 'emf');
      const current = num(snapshot, 'current');
      expect(B).toBeGreaterThan(0);
      expect(L).toBeGreaterThan(0);
      expect(v).toBeGreaterThan(0);
      expect(R).toBeGreaterThan(0);
      expect(emf).toBeCloseTo(B * L * v, 6);
      expect(current).toBeCloseTo(emf / R, 6);
      for (const value of [emf, current, emf / 2, current / 2, emf * 10, current * 10]) {
        expect(Math.abs(value * 100 - Math.round(value * 100))).toBeLessThan(1e-6);
      }
    }
  });

  it('正确选项数值正确且安培力与运动方向相反，典型误选方向写反', () => {
    for (const snapshot of variants) {
      const emf = num(snapshot, 'emf');
      const current = num(snapshot, 'current');
      expect(optionTriple(snapshot, snapshot.correctOptionId)).toEqual([emf, current, '相反']);
      expect(optionTriple(snapshot, snapshot.typicalWrongOptionId)).toEqual([emf, current, '相同']);
      const triples = snapshot.options.map((option) => parseTriple(option.text));
      expect(triples).toContainEqual([emf * 10, current * 10, '相反']);
      expect(triples).toContainEqual([emf / 2, current / 2, '相同']);
    }
  });

  it('四个选项编号齐全、内容互不重复', () => {
    for (const snapshot of variants) {
      expect(snapshot.options.map((option) => option.id)).toEqual([...OPTION_IDS]);
      const texts = snapshot.options.map((option) => option.text);
      expect(new Set(texts).size).toBe(4);
      for (const text of texts) {
        expect(() => parseTriple(text)).not.toThrow();
      }
    }
  });

  it('运动方向只改题干表述，安培力结论保持与运动方向相反', () => {
    for (const snapshot of variants) {
      const motion = params(snapshot).motion;
      expect(['向右', '向左']).toContain(motion);
      expect(snapshot.stem).toContain(`的速度${String(motion)}滑动`);
      const joined = snapshot.solutionSteps.join('\n');
      expect(joined).toContain('与运动方向相反');
      expect(joined).toContain('楞次定律');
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

  it('分步解析给出电动势与电流数值并以正确选项收尾', () => {
    for (const snapshot of variants) {
      const emf = num(snapshot, 'emf');
      const current = num(snapshot, 'current');
      const joined = snapshot.solutionSteps.join('\n');
      expect(joined).toContain('所以选 ' + snapshot.correctOptionId);
      expect(joined).toContain(String(Number(emf.toFixed(2))));
      expect(joined).toContain(String(Number(current.toFixed(2))));
      expect(snapshot.stem).not.toBe(findQuestionById('T11')?.stem);
    }
  });

  it('100 个 seed 覆盖两种运动方向与多个正确选项位置', () => {
    const motions = new Set(variants.map((snapshot) => params(snapshot).motion));
    expect(motions.size).toBe(2);
    expect(new Set(variants.map((snapshot) => snapshot.stem)).size).toBeGreaterThan(10);
    expect(new Set(variants.map((snapshot) => snapshot.correctOptionId)).size).toBeGreaterThan(1);
  });
});