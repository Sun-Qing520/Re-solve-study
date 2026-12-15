import { describe, expect, it } from 'vitest';
import { findQuestionById } from '../../data/questions';
import { OPTION_IDS } from '../../types/question';
import type { VariantSnapshot } from '../../types/variant';
import { generateT23Variant } from './t23';
import { validateVariant } from './validate';

const AT = new Date('2026-11-26T10:00:00.000Z');
const SEEDS = Array.from({ length: 100 }, (_, index) => index * 139 + 131);

function params(snapshot: VariantSnapshot): Record<string, number | boolean> {
  return snapshot.params as Record<string, number | boolean>;
}

function num(snapshot: VariantSnapshot, key: string): number {
  const value = params(snapshot)[key];
  if (typeof value !== 'number') {
    throw new Error(`参数 ${key} 应为数值`);
  }
  return value;
}

function parsePair(text: string): [number, number] {
  const matched = text.match(/^\$([\d.]+)\\,\\mathrm\{eV\}\$，\$([\d.]+)\\,\\mathrm\{V\}\$$/);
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

describe('T23 光电效应变式生成', () => {
  const variants = SEEDS.map((seed) => generateT23Variant(seed, AT));

  it('100 个 seed 全部通过变式校验', () => {
    for (const snapshot of variants) {
      expect(validateVariant(snapshot)).toEqual([]);
    }
  });

  it('相同 seed 生成完全相同的内容', () => {
    for (const seed of SEEDS) {
      expect(generateT23Variant(seed, AT)).toEqual(generateT23Variant(seed, AT));
    }
  });

  it('E_gamma>W0>0 且 Ek≠W0，最大初动能与遏止电压用独立公式复核', () => {
    for (const snapshot of variants) {
      const eGamma = num(snapshot, 'eGamma');
      const W0 = num(snapshot, 'W0');
      const Ek = num(snapshot, 'Ek');
      const Uc = num(snapshot, 'Uc');
      expect(eGamma).toBeGreaterThan(W0);
      expect(W0).toBeGreaterThan(0);
      expect(Ek).toBeCloseTo(eGamma - W0, 6);
      expect(Ek).not.toBe(W0);
      expect(Uc).toBeCloseTo(Ek, 6);
      expect(num(snapshot, 'sum')).toBeCloseTo(eGamma + W0, 6);
    }
  });

  it('正确选项是 (Ek, Uc)，典型误选误用加法', () => {
    for (const snapshot of variants) {
      const Ek = num(snapshot, 'Ek');
      const Uc = num(snapshot, 'Uc');
      const sum = num(snapshot, 'sum');
      const W0 = num(snapshot, 'W0');
      const eGamma = num(snapshot, 'eGamma');
      expect(optionPair(snapshot, snapshot.correctOptionId)).toEqual([Ek, Uc]);
      expect(optionPair(snapshot, snapshot.typicalWrongOptionId)).toEqual([sum, sum]);
      const pairs = snapshot.options.map((option) => parsePair(option.text));
      expect(pairs).toContainEqual([W0, W0]);
      expect(pairs).toContainEqual([eGamma, eGamma]);
    }
  });

  it('四个选项编号齐全、内容互不重复', () => {
    for (const snapshot of variants) {
      expect(snapshot.options.map((option) => option.id)).toEqual([...OPTION_IDS]);
      expect(new Set(snapshot.options.map((option) => option.text)).size).toBe(4);
    }
  });

  it('光强情境变体答案不变，三级提示不泄露答案', () => {
    for (const snapshot of variants) {
      const intensityVariant = params(snapshot).intensityVariant;
      if (intensityVariant) {
        expect(snapshot.stem).toContain('光强增大为原来的');
      }
      expect(snapshot.hints.map((hint) => hint.kind)).toEqual(['concept', 'process', 'formula']);
      for (const hint of snapshot.hints) {
        expect(hint.text).not.toMatch(/所以选|正确答案|故选/);
      }
      expect(snapshot.solutionSteps.join('\n')).toContain('增大光强只增加光电子数目');
    }
  });

  it('解析以正确选项收尾，题干与原题不同', () => {
    const original = findQuestionById('T23');
    for (const snapshot of variants) {
      const Ek = num(snapshot, 'Ek');
      const joined = snapshot.solutionSteps.join('\n');
      expect(joined).toContain('所以选 ' + snapshot.correctOptionId);
      expect(joined).toContain(String(Number(Ek.toFixed(2))));
      expect(snapshot.stem).not.toBe(original?.stem);
    }
  });

  it('100 个 seed 覆盖光强变体两种情形与多个正确选项位置', () => {
    const intensity = new Set(variants.map((snapshot) => params(snapshot).intensityVariant));
    expect(intensity.size).toBe(2);
    expect(new Set(variants.map((snapshot) => snapshot.correctOptionId)).size).toBeGreaterThan(1);
  });
});