import { describe, expect, it } from 'vitest';
import { findQuestionById } from '../../data/questions';
import { OPTION_IDS } from '../../types/question';
import type { VariantSnapshot } from '../../types/variant';
import { generateT10Variant } from './t10';
import { validateVariant } from './validate';

const AT = new Date('2026-11-26T10:00:00.000Z');
const SEEDS = Array.from({ length: 100 }, (_, index) => index * 59 + 43);

function params(snapshot: VariantSnapshot): Record<string, number> {
  return snapshot.params as Record<string, number>;
}

function parsePair(text: string): [number, number, number, number] {
  const matched = text.match(
    /^\$I:([\d.]+)\\,\\mathrm\{A\}\\to([\d.]+)\\,\\mathrm\{A\}\$，\$U:([\d.]+)\\,\\mathrm\{V\}\\to([\d.]+)\\,\\mathrm\{V\}\$$/,
  );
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

describe('T10 闭合电路变式生成', () => {
  const variants = SEEDS.map((seed) => generateT10Variant(seed, AT));

  it('100 个 seed 全部通过变式校验', () => {
    for (const snapshot of variants) {
      expect(validateVariant(snapshot)).toEqual([]);
    }
  });

  it('相同 seed 生成完全相同的内容', () => {
    for (const seed of SEEDS) {
      expect(generateT10Variant(seed, AT)).toEqual(generateT10Variant(seed, AT));
    }
  });

  it('电动势、内阻、外电阻均为正，两种外电阻不同', () => {
    for (const snapshot of variants) {
      const { emf, r, R1, R2 } = params(snapshot);
      expect(emf).toBeGreaterThan(0);
      expect(r).toBeGreaterThan(0);
      expect(R1).toBeGreaterThan(0);
      expect(R2).toBeGreaterThan(0);
      expect(R1).not.toBe(R2);
    }
  });

  it('电流与路端电压用闭合电路欧姆定律独立复核，数值都是干净有限小数', () => {
    for (const snapshot of variants) {
      const { emf, r, R1, R2, I1, I2, U1, U2, u2Wrong } = params(snapshot);
      expect(I1).toBeCloseTo(emf / (R1 + r), 6);
      expect(I2).toBeCloseTo(emf / (R2 + r), 6);
      expect(U1).toBeCloseTo(emf - I1 * r, 6);
      expect(U2).toBeCloseTo(emf - I2 * r, 6);
      expect(U1).toBeCloseTo(I1 * R1, 6);
      expect(U2).toBeCloseTo(I2 * R2, 6);
      expect(u2Wrong).toBeCloseTo(2 * U1 - U2, 6);
      expect(u2Wrong).toBeGreaterThan(0);
      expect(u2Wrong).toBeLessThan(emf);
      expect(U1).not.toBe(U2);
      for (const value of [R1, R2, I1, I2, U1, U2, u2Wrong]) {
        expect(Math.abs(value * 100 - Math.round(value * 100))).toBeLessThan(1e-6);
      }
    }
  });

  it('电流与路端电压变化方向始终相反', () => {
    for (const snapshot of variants) {
      const { R1, R2, I1, I2, U1, U2 } = params(snapshot);
      if (R2 > R1) {
        expect(I2).toBeLessThan(I1);
        expect(U2).toBeGreaterThan(U1);
      } else {
        expect(I2).toBeGreaterThan(I1);
        expect(U2).toBeLessThan(U1);
      }
    }
  });

  it('正确选项是真实变化，典型误选把路端电压写成与电流同向', () => {
    for (const snapshot of variants) {
      const { I1, I2, U1, U2, u2Wrong } = params(snapshot);
      expect(optionPair(snapshot, snapshot.correctOptionId)).toEqual([I1, I2, U1, U2]);
      expect(optionPair(snapshot, snapshot.typicalWrongOptionId)).toEqual([I1, I2, U1, u2Wrong]);
      const pairs = snapshot.options.map((option) => parsePair(option.text));
      expect(pairs).toContainEqual([I1, I1, U1, U2]);
      expect(pairs).toContainEqual([I1, I2, U1, U1]);
    }
  });

  it('题干、解析的调大/调小措辞与外电阻实际方向一致', () => {
    for (const snapshot of variants) {
      const { R1, R2 } = params(snapshot);
      const increased = R2 > R1;
      const joined = snapshot.solutionSteps.join('\n');
      expect(joined).toContain(increased ? '外电阻调大' : '外电阻调小');
      expect(joined).toContain(increased ? '总电流减小，路端电压增大' : '总电流增大，路端电压减小');
      expect(snapshot.typicalErrorNote).toContain(increased ? '外电阻增大时总电流减小' : '外电阻减小时总电流增大');
      expect(snapshot.stem).not.toBe(findQuestionById('T10')?.stem);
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

  it('分步解析给出两种状态的电流与电压并以正确选项收尾', () => {
    for (const snapshot of variants) {
      const { I1, I2, U1, U2 } = params(snapshot);
      const joined = snapshot.solutionSteps.join('\n');
      expect(joined).toContain('所以选 ' + snapshot.correctOptionId);
      for (const value of [I1, I2, U1, U2]) {
        expect(joined).toContain(String(Number(value.toFixed(2))));
      }
    }
  });

  it('100 个 seed 覆盖调大与调小两种方向及多个正确选项位置', () => {
    const directions = new Set(variants.map((snapshot) => {
      const { R1, R2 } = params(snapshot);
      return R2 > R1 ? 'up' : 'down';
    }));
    expect(directions.size).toBe(2);
    expect(new Set(variants.map((snapshot) => snapshot.stem)).size).toBeGreaterThan(10);
    expect(new Set(variants.map((snapshot) => snapshot.correctOptionId)).size).toBeGreaterThan(1);
  });
});