import { describe, expect, it } from 'vitest';
import { findQuestionById } from '../../data/questions';
import { OPTION_IDS } from '../../types/question';
import type { VariantSnapshot } from '../../types/variant';
import { generateT18Variant } from './t18';
import { validateVariant } from './validate';

const AT = new Date('2026-11-26T10:00:00.000Z');
const SEEDS = Array.from({ length: 100 }, (_, index) => index * 103 + 89);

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

function voltage(text: string): number {
  const matched = text.match(/^\$([\d.]+)\\,\\mathrm\{V\}\$/);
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
  return voltage(found.text);
}

describe('T18 法拉第电磁感应定律变式生成', () => {
  const variants = SEEDS.map((seed) => generateT18Variant(seed, AT));

  it('100 个 seed 全部通过变式校验', () => {
    for (const snapshot of variants) {
      expect(validateVariant(snapshot)).toEqual([]);
    }
  });

  it('相同 seed 生成完全相同的内容', () => {
    for (const seed of SEEDS) {
      expect(generateT18Variant(seed, AT)).toEqual(generateT18Variant(seed, AT));
    }
  });

  it('ΔB>0 且 ΔB≠B1、ΔB≠B2，电动势用 E=nSΔB/Δt 独立复核', () => {
    for (const snapshot of variants) {
      const n = num(snapshot, 'n');
      const S = num(snapshot, 'S');
      const dt = num(snapshot, 'dt');
      const B1 = num(snapshot, 'B1');
      const B2 = num(snapshot, 'B2');
      const dB = num(snapshot, 'dB');
      const E = num(snapshot, 'E');
      const eSingle = num(snapshot, 'eSingle');
      const eB2 = num(snapshot, 'eB2');
      const eB1 = num(snapshot, 'eB1');
      expect(dB).toBeGreaterThan(0);
      expect(dB).toBeCloseTo(Math.abs(B2 - B1), 6);
      expect(dB).not.toBe(B1);
      expect(dB).not.toBe(B2);
      expect(B2).toBeGreaterThan(0);
      expect(E).toBeCloseTo((n * S * dB) / dt, 6);
      expect(eSingle).toBeCloseTo((S * dB) / dt, 6);
      expect(eB2).toBeCloseTo((n * S * B2) / dt, 6);
      expect(eB1).toBeCloseTo((n * S * B1) / dt, 6);
      for (const value of [E, eSingle, eB2, eB1]) {
        expect(Math.abs(value * 100 - Math.round(value * 100))).toBeLessThan(1e-6);
      }
    }
  });

  it('正确选项是总电动势，典型误选漏乘匝数', () => {
    for (const snapshot of variants) {
      const E = num(snapshot, 'E');
      const eSingle = num(snapshot, 'eSingle');
      const eB2 = num(snapshot, 'eB2');
      const eB1 = num(snapshot, 'eB1');
      expect(optionValue(snapshot, snapshot.correctOptionId)).toBeCloseTo(E, 2);
      expect(optionValue(snapshot, snapshot.typicalWrongOptionId)).toBeCloseTo(eSingle, 2);
      const values = snapshot.options.map((option) => voltage(option.text));
      expect(values).toContain(eB2);
      expect(values).toContain(eB1);
      expect(new Set(values).size).toBe(4);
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

  it('题干随增大/减小同步措辞，解析给出总电动势并以正确选项收尾', () => {
    const original = findQuestionById('T18');
    for (const snapshot of variants) {
      const dir = params(snapshot).dir;
      const E = num(snapshot, 'E');
      expect(snapshot.stem).toContain(dir === 'up' ? '均匀增大到' : '均匀减小到');
      expect(snapshot.stem).not.toBe(original?.stem);
      const joined = snapshot.solutionSteps.join('\n');
      expect(joined).toContain('所以选 ' + snapshot.correctOptionId);
      expect(joined).toContain(String(Number(E.toFixed(2))));
    }
  });

  it('100 个 seed 覆盖增大与减小两种方向及多个正确选项位置', () => {
    const dirs = new Set(variants.map((snapshot) => params(snapshot).dir));
    expect(dirs.size).toBe(2);
    expect(new Set(variants.map((snapshot) => snapshot.stem)).size).toBeGreaterThan(10);
    expect(new Set(variants.map((snapshot) => snapshot.correctOptionId)).size).toBeGreaterThan(1);
  });
});