import { describe, expect, it } from 'vitest';
import { OPTION_IDS } from '../../types/question';
import type { VariantSnapshot } from '../../types/variant';
import { T08_COMBOS, generateT08Variant } from './t08';
import { validateVariant } from './validate';

const AT = new Date('2026-11-26T10:00:00.000Z');
const SEEDS = Array.from({ length: 100 }, (_, index) => index * 17 + 3);

interface T08Params {
  readonly charge: '正' | '负';
  readonly work: '正' | '负';
  readonly energy: '增大' | '减小';
  readonly potential: '高于' | '低于';
}

function params(snapshot: VariantSnapshot): T08Params {
  return snapshot.params as unknown as T08Params;
}

function textOf(snapshot: VariantSnapshot, id: string): string {
  const found = snapshot.options.find((option) => option.id === id);
  if (!found) {
    throw new Error(`快照缺少选项 ${id}`);
  }
  return found.text;
}

/** 由条件独立推导：W_AB = -ΔE_p = q(φA - φB)。 */
function expected(charge: '正' | '负', work: '正' | '负'): T08Params {
  const workSign = work === '正' ? 1 : -1;
  const chargeSign = charge === '正' ? 1 : -1;
  return {
    charge,
    work,
    energy: workSign > 0 ? '减小' : '增大',
    potential: workSign * chargeSign > 0 ? '高于' : '低于',
  };
}

describe('T08 电荷与电势条件组合变式', () => {
  const variants = SEEDS.map((seed) => generateT08Variant(seed, AT));

  it('候选组合恰好是电荷正负 × 做功正负，不含做功为零', () => {
    expect(T08_COMBOS).toHaveLength(4);
    expect(T08_COMBOS.map((combo) => `${combo.charge}电荷做${combo.work}功`).sort()).toEqual([
      '正电荷做正功',
      '正电荷做负功',
      '负电荷做正功',
      '负电荷做负功',
    ]);
  });

  it('100 个 seed 全部通过变式校验', () => {
    for (const snapshot of variants) {
      expect(validateVariant(snapshot)).toEqual([]);
    }
  });

  it('相同 seed 生成完全相同的内容', () => {
    for (const seed of SEEDS) {
      expect(generateT08Variant(seed, AT)).toEqual(generateT08Variant(seed, AT));
    }
  });

  it('四种组合都被覆盖到', () => {
    const seen = new Set(variants.map((snapshot) => {
      const { charge, work } = params(snapshot);
      return `${charge}-${work}`;
    }));
    expect([...seen].sort()).toEqual(['正-正', '正-负', '负-正', '负-负']);
  });

  it('电势能增减只由做功正负决定，与电荷正负无关', () => {
    for (const snapshot of variants) {
      const actual = params(snapshot);
      const want = expected(actual.charge, actual.work);
      expect(actual.energy).toBe(want.energy);
      expect(snapshot.stem).toContain(`一个${want.charge}电荷`);
      expect(snapshot.stem).toContain(`电场力做${want.work}功`);
    }
  });

  it('电势高低由 W 与 q 的同号异号决定', () => {
    for (const snapshot of variants) {
      const actual = params(snapshot);
      const want = expected(actual.charge, actual.work);
      expect(actual.potential).toBe(want.potential);
      expect(textOf(snapshot, snapshot.correctOptionId)).toBe(
        `电势能${want.energy}，A 点电势${want.potential} B 点`,
      );
    }
  });

  it('典型误选是电势能判断正确但忽略电荷符号', () => {
    for (const snapshot of variants) {
      const want = expected(params(snapshot).charge, params(snapshot).work);
      const opposite = want.potential === '高于' ? '低于' : '高于';
      expect(textOf(snapshot, snapshot.typicalWrongOptionId)).toBe(
        `电势能${want.energy}，A 点电势${opposite} B 点`,
      );
    }
  });

  it('四个选项恰好是电势能与电势的全组合且唯一正确', () => {
    for (const snapshot of variants) {
      expect(snapshot.options.map((option) => option.id)).toEqual([...OPTION_IDS]);
      const texts = snapshot.options.map((option) => option.text);
      expect(new Set(texts).size).toBe(4);
      expect(texts).toHaveLength(4);
      expect(texts.filter((text) => text.startsWith('电势能不变'))).toEqual([]);
      expect(texts.filter((text) => text.includes('做功为零'))).toEqual([]);
      for (const text of texts) {
        expect(text).toMatch(/^电势能(增大|减小)，A 点电势(高于|低于) B 点$/);
      }
    }
  });

  it('提示与解析随组合变化，第三级给出实际符号', () => {
    for (const snapshot of variants) {
      const want = expected(params(snapshot).charge, params(snapshot).work);
      expect(snapshot.hints.map((hint) => hint.kind)).toEqual(['concept', 'process', 'formula']);
      const formulaHint = snapshot.hints[2]?.text ?? '';
      expect(formulaHint).toContain('W_{AB}');
      expect(formulaHint).toContain(`q${want.charge === '正' ? '>0' : '<0'}`);
      const joined = snapshot.solutionSteps.join('\n');
      expect(joined).toContain('所以选 ' + snapshot.correctOptionId);
      expect(joined).toContain(`电势能${want.energy}`);
      expect(joined).toContain(
        want.potential === '高于' ? '\\varphi_A-\\varphi_B>0' : '\\varphi_A-\\varphi_B<0',
      );
    }
  });

  it('不同 seed 会切换组合与选项位置', () => {
    expect(new Set(variants.map((snapshot) => snapshot.stem)).size).toBe(4);
    expect(new Set(variants.map((snapshot) => snapshot.correctOptionId)).size).toBeGreaterThan(1);
  });
});
