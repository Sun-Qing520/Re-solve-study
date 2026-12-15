import { describe, expect, it } from 'vitest';
import { findQuestionById } from '../../data/questions';
import { OPTION_IDS } from '../../types/question';
import type { VariantSnapshot } from '../../types/variant';
import { generateT19Variant } from './t19';
import { validateVariant } from './validate';

const AT = new Date('2026-11-26T10:00:00.000Z');
const SEEDS = Array.from({ length: 100 }, (_, index) => index * 107 + 97);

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

function celsius(text: string): number {
  const matched = text.match(/^\$(-?[\d.]+)\^\\circ\\mathrm\{C\}\$$/);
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
  return celsius(found.text);
}

describe('T19 气体状态方程变式生成', () => {
  const variants = SEEDS.map((seed) => generateT19Variant(seed, AT));

  it('100 个 seed 全部通过变式校验', () => {
    for (const snapshot of variants) {
      expect(validateVariant(snapshot)).toEqual([]);
    }
  });

  it('相同 seed 生成完全相同的内容', () => {
    for (const seed of SEEDS) {
      expect(generateT19Variant(seed, AT)).toEqual(generateT19Variant(seed, AT));
    }
  });

  it('末温用开尔文换算独立复核，T2>273 保证末温为正', () => {
    for (const snapshot of variants) {
      const t1 = num(snapshot, 't1');
      const T1 = num(snapshot, 'T1');
      const k = num(snapshot, 'k');
      const T2 = num(snapshot, 'T2');
      const t2 = num(snapshot, 't2');
      expect(T1).toBe(t1 + 273);
      expect(T2).toBeCloseTo(k * T1, 6);
      expect(T2).toBeGreaterThan(273);
      expect(t2).toBeCloseTo(T2 - 273, 6);
      expect(t2).toBeGreaterThan(0);
      expect(num(snapshot, 'tWrong')).toBeCloseTo(t1 * k, 6);
      expect(num(snapshot, 'tNoSub')).toBeCloseTo(T2, 6);
      expect(num(snapshot, 'tInvert')).toBeCloseTo(t1 / k, 6);
    }
  });

  it('正确选项是真实末温，典型误选直接拿摄氏度乘倍率', () => {
    for (const snapshot of variants) {
      const t2 = num(snapshot, 't2');
      expect(optionValue(snapshot, snapshot.correctOptionId)).toBeCloseTo(t2, 2);
      expect(optionValue(snapshot, snapshot.typicalWrongOptionId)).toBeCloseTo(num(snapshot, 'tWrong'), 2);
      const values = snapshot.options.map((option) => celsius(option.text));
      expect(values).toContain(num(snapshot, 'tNoSub'));
      expect(values).toContain(num(snapshot, 'tInvert'));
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

  it('题干随等压/等容同步措辞，解析以正确选项收尾且与原题不同', () => {
    const original = findQuestionById('T19');
    for (const snapshot of variants) {
      const process = params(snapshot).process;
      const t2 = num(snapshot, 't2');
      expect(snapshot.stem).toContain(process === 'isobaric' ? '保持压强不变' : '保持体积不变');
      expect(snapshot.stem).not.toBe(original?.stem);
      const joined = snapshot.solutionSteps.join('\n');
      expect(joined).toContain('所以选 ' + snapshot.correctOptionId);
      expect(joined).toContain(String(Number(t2.toFixed(2))));
    }
  });

  it('100 个 seed 覆盖等压与等容两种过程及多个正确选项位置', () => {
    const processes = new Set(variants.map((snapshot) => params(snapshot).process));
    expect(processes.size).toBe(2);
    expect(new Set(variants.map((snapshot) => snapshot.correctOptionId)).size).toBeGreaterThan(1);
  });
});