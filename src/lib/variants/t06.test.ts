import { describe, expect, it } from 'vitest';
import { findQuestionById } from '../../data/questions';
import { OPTION_IDS } from '../../types/question';
import type { VariantSnapshot } from '../../types/variant';
import { generateT06Variant } from './t06';
import { validateVariant } from './validate';

const AT = new Date('2026-11-26T10:00:00.000Z');
const SEEDS = Array.from({ length: 100 }, (_, index) => index * 37 + 23);

interface T06Params {
  readonly a: number;
  readonly b: number;
  readonly rA: number;
  readonly rB: number;
  readonly vRatio: string;
  readonly tRatio: string;
}

function params(snapshot: VariantSnapshot): T06Params {
  return snapshot.params as unknown as T06Params;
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

describe('T06 卫星比例变式生成', () => {
  const variants = SEEDS.map((seed) => generateT06Variant(seed, AT));

  it('100 个 seed 全部通过变式校验', () => {
    for (const snapshot of variants) {
      expect(validateVariant(snapshot)).toEqual([]);
    }
  });

  it('相同 seed 生成完全相同的内容', () => {
    for (const seed of SEEDS) {
      expect(generateT06Variant(seed, AT)).toEqual(generateT06Variant(seed, AT));
    }
  });

  it('半径比是互质整数的平方比，a≠b', () => {
    for (const snapshot of variants) {
      const { a, b, rA, rB } = params(snapshot);
      expect(a).not.toBe(b);
      expect(gcd(a, b)).toBe(1);
      expect(rA).toBe(a * a);
      expect(rB).toBe(b * b);
      expect([1, 2, 3, 4]).toContain(a);
      expect([1, 2, 3, 4]).toContain(b);
    }
  });

  it('速度比与周期比用 v²r=GM、T²∝r³ 独立复核，且都是既约整数比', () => {
    for (const snapshot of variants) {
      const { rA, rB, vRatio, tRatio } = params(snapshot);
      const [vA, vB] = vRatio.split(':').map(Number);
      const [tA, tB] = tRatio.split(':').map(Number);
      // v²r 为同一常数：vA²·rA === vB²·rB（整数精确相等）。
      expect(vA * vA * rA).toBe(vB * vB * rB);
      // T²/r³ 为同一常数：tA²·rB³ === tB²·rA³。
      expect(tA * tA * rB * rB * rB).toBe(tB * tB * rA * rA * rA);
      expect(gcd(vA, vB)).toBe(1);
      expect(gcd(tA, tB)).toBe(1);
      expect(vRatio).toBe(`${Math.sqrt(rB)}:${Math.sqrt(rA)}`);
    }
  });

  it('正确选项同时给出速度比与周期比，典型误选只把周期比倒置', () => {
    for (const snapshot of variants) {
      const { rA, rB, vRatio, tRatio } = params(snapshot);
      const [vA, vB, tA, tB] = optionPair(snapshot, snapshot.correctOptionId);
      expect(`${vA}:${vB}`).toBe(vRatio);
      expect(`${tA}:${tB}`).toBe(tRatio);
      const [wvA, wvB, wtA, wtB] = optionPair(snapshot, snapshot.typicalWrongOptionId);
      expect(`${wvA}:${wvB}`).toBe(vRatio);
      expect(`${wtA}:${wtB}`).toBe(tRatio.split(':').reverse().join(':'));
      expect(wtA * wtA * rB * rB * rB).not.toBe(wtB * wtB * rA * rA * rA);
    }
  });

  it('干扰项覆盖速度比倒置与忘记开方两种错误', () => {
    for (const snapshot of variants) {
      const { rA, rB, vRatio, tRatio } = params(snapshot);
      const texts = snapshot.options.map((option) => option.text);
      const invertedVelocity = `$${vRatio.split(':').reverse().join(':')}$，$${tRatio}$`;
      const noRoot = `$${rB}:${rA}$，$${tRatio}$`;
      expect(texts).toContain(invertedVelocity);
      expect(texts).toContain(noRoot);
    }
  });

  it('四个选项编号齐全、内容互不重复', () => {
    for (const snapshot of variants) {
      expect(snapshot.options.map((option) => option.id)).toEqual([...OPTION_IDS]);
      const texts = snapshot.options.map((option) => option.text);
      expect(new Set(texts).size).toBe(4);
      for (const text of texts) {
        expect(() => parsePair(text)).not.toThrow();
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

  it('分步解析给出两个比例的推导并以正确选项收尾', () => {
    for (const snapshot of variants) {
      const { rA, rB, vRatio, tRatio } = params(snapshot);
      const joined = snapshot.solutionSteps.join('\n');
      expect(joined).toContain('所以选 ' + snapshot.correctOptionId);
      expect(joined).toContain(`r_A:r_B=${rA}:${rB}`);
      expect(joined).toContain(vRatio);
      expect(joined).toContain(tRatio);
    }
  });

  it('题干保持同一中心天体场景且与原题不同', () => {
    const original = findQuestionById('T06');
    expect(original).toBeDefined();
    for (const snapshot of variants) {
      expect(snapshot.templateId).toBe('T06');
      expect(snapshot.stem).toContain('同一中心天体');
      expect(snapshot.stem).not.toBe(original?.stem);
    }
  });

  it('除原题组合外的 9 种互质半径比都被覆盖，正确选项位置不固定', () => {
    const many = Array.from({ length: 600 }, (_, index) => generateT06Variant(index * 41 + 29, AT));
    const combos = new Set(many.map((snapshot) => {
      const { a, b } = params(snapshot);
      return `${a}-${b}`;
    }));
    // (a,b)=(1,2) 即原题的 R 与 4R，被题干去重剔除，其余 9 种全部可达。
    expect(combos.has('1-2')).toBe(false);
    expect(combos.size).toBe(9);
    expect(new Set(many.map((snapshot) => snapshot.stem)).size).toBe(9);
    expect(new Set(variants.map((snapshot) => snapshot.correctOptionId)).size).toBeGreaterThan(1);
  });
});