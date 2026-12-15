import { describe, expect, it } from 'vitest';
import { findQuestionById } from '../../data/questions';
import { OPTION_IDS } from '../../types/question';
import type { VariantSnapshot } from '../../types/variant';
import { variantSignature } from './primitives';
import { T08_COMBOS, generateT08Variant } from './t08';
import { validateVariant } from './validate';

const AT = new Date('2026-11-26T10:00:00.000Z');
const SEEDS = Array.from({ length: 100 }, (_, index) => index * 17 + 3);

type Sign = '正' | '负';
type Energy = '增大' | '减小';
type Potential = '高于' | '低于';

interface T08Params {
  readonly mode: 'forward' | 'reverse';
  readonly charge: Sign;
  readonly from: 'A' | 'B';
  readonly to: 'A' | 'B';
  readonly work: Sign;
  readonly energy: Energy;
  readonly potential: Potential;
  readonly potentialGiven?: Potential;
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

/**
 * 独立物理复核：W_{初末} = -ΔE_p = q(φ_初 − φ_末)。
 * forward 由做功正负反推电势关系；reverse 由电势关系与电荷符号推出做功正负。
 */
function expected(actual: T08Params): { work: Sign; energy: Energy; potential: Potential } {
  const chargeSign = actual.charge === '正' ? 1 : -1;
  if (actual.mode === 'forward') {
    const workSign = actual.work === '正' ? 1 : -1;
    const fromHigher = workSign * chargeSign > 0;
    const startPotential: Potential = fromHigher ? '高于' : '低于';
    const potential: Potential =
      actual.from === 'A' ? startPotential : startPotential === '高于' ? '低于' : '高于';
    return { work: actual.work, energy: workSign > 0 ? '减小' : '增大', potential };
  }
  const given = actual.potentialGiven;
  if (given === undefined) {
    throw new Error('逆向组合缺少已知电势关系');
  }
  const aHigher = given === '高于' ? 1 : -1;
  const fromDelta = (actual.from === 'A' ? 1 : -1) * aHigher;
  const workSign = chargeSign * fromDelta;
  return {
    work: workSign > 0 ? '正' : '负',
    energy: workSign > 0 ? '减小' : '增大',
    potential: given,
  };
}

describe('T08 电荷与电势条件组合变式', () => {
  const variants = SEEDS.map((seed) => generateT08Variant(seed, AT));

  it('候选组合为 7 种正向 + 4 种逆向，不含做功为零与原题组合', () => {
    expect(T08_COMBOS).toHaveLength(11);
    const forward = T08_COMBOS.filter((combo) => combo.mode === 'forward');
    const reverse = T08_COMBOS.filter((combo) => combo.mode === 'reverse');
    expect(forward).toHaveLength(7);
    expect(reverse).toHaveLength(4);
    // 原题是「负电荷从 A 到 B、电场力做正功」，必须被剔除。
    expect(
      T08_COMBOS.some(
        (combo) => combo.mode === 'forward' && combo.charge === '负' && combo.work === '正' && combo.from === 'A',
      ),
    ).toBe(false);
    expect(reverse.every((combo) => combo.charge === '负')).toBe(true);
    const keys = T08_COMBOS.map((combo) =>
      combo.mode === 'forward'
        ? `f-${combo.charge}-${combo.work}-${combo.from}`
        : `r-${combo.potentialGiven}-${combo.from}`,
    );
    expect(new Set(keys).size).toBe(11);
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

  it('全部 11 种组合都被覆盖到', () => {
    const many = Array.from({ length: 600 }, (_, index) => generateT08Variant(index * 31 + 7, AT));
    const seen = new Set(many.map((snapshot) => variantSignature(snapshot)));
    expect(seen.size).toBe(11);
  });

  it('每组组合的答案由独立物理推导复核（两种设问方向）', () => {
    for (const snapshot of variants) {
      const actual = params(snapshot);
      const want = expected(actual);
      expect(actual.work).toBe(want.work);
      expect(actual.energy).toBe(want.energy);
      expect(actual.potential).toBe(want.potential);
      expect(snapshot.stem).toContain(`一个${actual.charge}电荷`);
      expect(snapshot.stem).toContain(`从 ${actual.from} 点移动到 ${actual.to} 点`);
      if (actual.mode === 'forward') {
        expect(snapshot.stem).toContain(`电场力做${want.work}功`);
        expect(textOf(snapshot, snapshot.correctOptionId)).toBe(
          `电势能${want.energy}，A 点电势${want.potential} B 点`,
        );
      } else {
        expect(snapshot.stem).toContain(`A 点电势${actual.potentialGiven} B 点`);
        expect(textOf(snapshot, snapshot.correctOptionId)).toBe(
          `电场力做${want.work}功，电势能${want.energy}`,
        );
      }
    }
  });

  it('电势能增减只由做功正负决定，与电荷正负无关', () => {
    for (const snapshot of variants) {
      const actual = params(snapshot);
      expect(actual.energy).toBe(actual.work === '正' ? '减小' : '增大');
    }
  });

  it('典型误选对应「忽略电荷正负」', () => {
    for (const snapshot of variants) {
      const actual = params(snapshot);
      const want = expected(actual);
      if (actual.mode === 'forward') {
        const opposite = want.potential === '高于' ? '低于' : '高于';
        expect(textOf(snapshot, snapshot.typicalWrongOptionId)).toBe(
          `电势能${want.energy}，A 点电势${opposite} B 点`,
        );
      } else {
        const oppositeWork = want.work === '正' ? '负' : '正';
        const oppositeEnergy = want.energy === '增大' ? '减小' : '增大';
        expect(textOf(snapshot, snapshot.typicalWrongOptionId)).toBe(
          `电场力做${oppositeWork}功，电势能${oppositeEnergy}`,
        );
      }
    }
  });

  it('四个选项恰好是全组合且唯一正确', () => {
    for (const snapshot of variants) {
      expect(snapshot.options.map((option) => option.id)).toEqual([...OPTION_IDS]);
      const texts = snapshot.options.map((option) => option.text);
      expect(new Set(texts).size).toBe(4);
      const pattern =
        params(snapshot).mode === 'forward'
          ? /^电势能(增大|减小)，A 点电势(高于|低于) B 点$/
          : /^电场力做(正|负)功，电势能(增大|减小)$/;
      for (const text of texts) {
        expect(text).toMatch(pattern);
      }
    }
  });

  it('不会生成与原题相同的题面或条件组合', () => {
    const original = findQuestionById('T08');
    expect(original).toBeDefined();
    const many = Array.from({ length: 300 }, (_, index) => generateT08Variant(index * 13 + 1, AT));
    for (const snapshot of many) {
      expect(snapshot.stem).not.toBe(original?.stem);
      const actual = params(snapshot);
      expect(
        actual.mode === 'forward' && actual.charge === '负' && actual.work === '正' && actual.from === 'A',
      ).toBe(false);
    }
  });

  it('提示与解析随组合变化，第三级给出实际符号', () => {
    for (const snapshot of variants) {
      const actual = params(snapshot);
      const want = expected(actual);
      expect(snapshot.hints.map((hint) => hint.kind)).toEqual(['concept', 'process', 'formula']);
      const formulaHint = snapshot.hints[2]?.text ?? '';
      expect(formulaHint).toContain(`W_{${actual.from}${actual.to}}`);
      expect(formulaHint).toContain(`q${actual.charge === '正' ? '>0' : '<0'}`);
      const joined = snapshot.solutionSteps.join('\n');
      expect(joined).toContain('所以选 ' + snapshot.correctOptionId);
      expect(joined).toContain(`电势能${want.energy}`);
      if (actual.mode === 'forward') {
        expect(joined).toContain(
          want.potential === '高于' ? 'A 点电势高于 B 点' : 'A 点电势低于 B 点',
        );
      } else {
        expect(joined).toContain(`电场力做${want.work}功`);
      }
    }
  });

  it('签名只随组合变化：同组合不同 seed 签名相同，不同组合签名不同', () => {
    const bySignature = new Map<string, string>();
    for (const snapshot of variants) {
      const actual = params(snapshot);
      const key =
        actual.mode === 'forward'
          ? `f-${actual.charge}-${actual.work}-${actual.from}`
          : `r-${actual.potentialGiven}-${actual.from}`;
      const signature = variantSignature(snapshot);
      const known = bySignature.get(signature);
      if (known !== undefined) {
        expect(known).toBe(key);
      }
      bySignature.set(signature, key);
    }
    expect(new Set(bySignature.values()).size).toBe(bySignature.size);
  });

  it('不同 seed 会切换组合与选项位置', () => {
    expect(new Set(variants.map((snapshot) => snapshot.stem)).size).toBeGreaterThan(4);
    expect(new Set(variants.map((snapshot) => snapshot.correctOptionId)).size).toBeGreaterThan(1);
  });
});