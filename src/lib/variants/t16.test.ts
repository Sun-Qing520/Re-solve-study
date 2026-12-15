import { describe, expect, it } from 'vitest';
import { findQuestionById } from '../../data/questions';
import { OPTION_IDS } from '../../types/question';
import type { VariantSnapshot } from '../../types/variant';
import { generateT16Variant } from './t16';
import { validateVariant } from './validate';

const AT = new Date('2026-11-26T10:00:00.000Z');
const SEEDS = Array.from({ length: 100 }, (_, index) => index * 83 + 71);

interface T16Params {
  readonly a: number;
  readonly b: number;
  readonly rRatio: string;
  readonly tRatio: string;
}

function params(snapshot: VariantSnapshot): T16Params {
  return snapshot.params as unknown as T16Params;
}

function parsePair(text: string): [number, number, number, number] {
  const matched = text.match(/^\$(\d+):(\d+)\$，\$(\d+):(\d+)\$$/);
  if (!matched) {
    throw new Error(`选项格式不合法：${text}`);
  }
  return [Number(matched[1]), Number(matched[2]), Number(matched[3]), Number(matched[4])];
}

function optionPair(snapshot: VariantSnapshot, id: string): [number, number, number, number] {
  const found = snapshot.options.find((option) => option.id === id);
  if (!found) {
    throw new Error(`快照缺少选项 ${id}`);
  }
  return parsePair(found.text);
}

function gcd(x: number, y: number): number {
  return y === 0 ? x : gcd(y, x % y);
}

describe('T16 磁场圆周运动比例变式生成', () => {
  const variants = SEEDS.map((seed) => generateT16Variant(seed, AT));

  it('100 个 seed 全部通过变式校验', () => {
    for (const snapshot of variants) {
      expect(validateVariant(snapshot)).toEqual([]);
    }
  });

  it('相同 seed 生成完全相同的内容', () => {
    for (const seed of SEEDS) {
      expect(generateT16Variant(seed, AT)).toEqual(generateT16Variant(seed, AT));
    }
  });

  it('速度比互质且 a≠b，剔除原题 1:2', () => {
    for (const snapshot of variants) {
      const { a, b } = params(snapshot);
      expect(a).not.toBe(b);
      expect(gcd(a, b)).toBe(1);
      expect(`${a}:${b}`).not.toBe('1:2');
    }
  });

  it('半径比等于速度比、周期比恒为 1:1（独立物理复核）', () => {
    for (const snapshot of variants) {
      const { a, b, rRatio, tRatio } = params(snapshot);
      // r=mv/(qB)，m、q、B 相同 → r∝v；T=2πm/(qB) 与 v 无关。
      expect(rRatio).toBe(`${a}:${b}`);
      expect(tRatio).toBe('1:1');
      expect(optionPair(snapshot, snapshot.correctOptionId)).toEqual([a, b, 1, 1]);
    }
  });

  it('典型误选把周期比写反，干扰项覆盖全 1:1 与周期比同速度比', () => {
    for (const snapshot of variants) {
      const { a, b } = params(snapshot);
      expect(optionPair(snapshot, snapshot.typicalWrongOptionId)).toEqual([a, b, b, a]);
      const pairs = snapshot.options.map((option) => parsePair(option.text));
      expect(pairs).toContainEqual([1, 1, 1, 1]);
      expect(pairs).toContainEqual([a, b, a, b]);
    }
  });

  it('四个选项编号齐全、内容互不重复', () => {
    for (const snapshot of variants) {
      expect(snapshot.options.map((option) => option.id)).toEqual([...OPTION_IDS]);
      expect(new Set(snapshot.options.map((option) => option.text)).size).toBe(4);
      for (const option of snapshot.options) {
        expect(() => parsePair(option.text)).not.toThrow();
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

  it('题干与原题不同，解析强调周期与速度无关并以正确选项收尾', () => {
    const original = findQuestionById('T16');
    for (const snapshot of variants) {
      expect(snapshot.stem).toContain('垂直射入同一匀强磁场');
      expect(snapshot.stem).not.toBe(original?.stem);
      const joined = snapshot.solutionSteps.join('\n');
      expect(joined).toContain('所以选 ' + snapshot.correctOptionId);
      expect(joined).toContain('与速度无关');
      expect(joined).toContain('T_1:T_2=1:1');
    }
  });

  it('全部 11 种速度比组合都被覆盖，正确选项位置不固定', () => {
    const many = Array.from({ length: 800 }, (_, index) => generateT16Variant(index * 89 + 73, AT));
    const combos = new Set(many.map((snapshot) => {
      const { a, b } = params(snapshot);
      return `${a}:${b}`;
    }));
    expect(combos.size).toBe(11);
    expect(combos.has('1:2')).toBe(false);
    expect(new Set(variants.map((snapshot) => snapshot.correctOptionId)).size).toBeGreaterThan(1);
  });
});