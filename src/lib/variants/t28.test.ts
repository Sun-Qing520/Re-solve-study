import { describe, expect, it } from 'vitest';
import { findQuestionById } from '../../data/questions';
import type { PvDiagram } from '../../types/diagram';
import { OPTION_IDS } from '../../types/question';
import type { VariantSnapshot } from '../../types/variant';
import { generateT28Variant } from './t28';
import { validateVariant } from './validate';

const AT = new Date('2026-12-16T08:00:00.000Z');
const SEEDS = Array.from({ length: 100 }, (_, index) => index * 29 + 5);

function optionText(snapshot: VariantSnapshot, id: string): string {
  const found = snapshot.options.find((option) => option.id === id);
  if (!found) {
    throw new Error(`快照缺少选项 ${id}`);
  }
  return found.text;
}

function parseJoules(text: string): number {
  const matched = text.match(/^\$(-?[\d.]+)\\,\\mathrm\{J\}\$$/);
  if (!matched) {
    throw new Error(`选项格式不合法：${text}`);
  }
  return Number(matched[1]);
}

function numberParams(snapshot: VariantSnapshot): Record<string, number> {
  return snapshot.params as Record<string, number>;
}

describe('T28 理想气体 p-V 图像变式生成与图数一致性', () => {
  const variants = SEEDS.map((seed) => generateT28Variant(seed, AT));

  it('100 个 seed 全部通过变式校验且确定性可复现', () => {
    for (let i = 0; i < SEEDS.length; i += 1) {
      expect(validateVariant(variants[i])).toEqual([]);
      expect(generateT28Variant(SEEDS[i], AT)).toEqual(variants[i]);
    }
  });

  it('独立热力学复核：等压膨胀矩形面积做功与热力学第一定律正负号', () => {
    for (const snapshot of variants) {
      const { p0Factor, v0Factor, mult, deltaU, workOut, qCorrect } = numberParams(snapshot);
      const p0Pa = p0Factor * 1e5;
      const deltaVm3 = (mult - 1) * v0Factor * 1e-3;
      const expectedWorkOut = p0Pa * deltaVm3;
      const wOnGas = -expectedWorkOut;
      const expectedQ = deltaU - wOnGas;
      const expectedWrongSignQ = Math.abs(deltaU - expectedWorkOut);

      expect(workOut).toBeCloseTo(expectedWorkOut, 6);
      expect(qCorrect).toBeCloseTo(expectedQ, 6);
      expect(expectedQ).toBeGreaterThan(deltaU);
      expect(expectedQ).toBeGreaterThan(workOut);
      expect(expectedWrongSignQ).toBeGreaterThan(0);

      expect(snapshot.options.map((o) => o.id)).toEqual([...OPTION_IDS]);
      expect(new Set(snapshot.options.map((o) => o.text)).size).toBe(4);
      expect(parseJoules(optionText(snapshot, snapshot.correctOptionId))).toBeCloseTo(expectedQ, 2);
      expect(parseJoules(optionText(snapshot, snapshot.typicalWrongOptionId))).toBeCloseTo(
        expectedWrongSignQ,
        2,
      );
    }
  });

  it('图数一致性：p-V 图像 A→B 等压膨胀倍数、B→C 等容降压与刻度完全吻合', () => {
    for (const snapshot of variants) {
      const { mult } = numberParams(snapshot);
      const diagram = snapshot.diagram as PvDiagram | undefined;
      expect(diagram?.kind).toBe('pv_diagram');
      if (!diagram || diagram.kind !== 'pv_diagram') {
        continue;
      }

      expect(diagram.states).toHaveLength(3);
      const [A, B, C] = diagram.states;
      // A -> B 等压膨胀：压强相等，体积由 1 倍增至 mult 倍
      expect(A.id).toBe('A');
      expect(B.id).toBe('B');
      expect(B.p).toBe(A.p);
      expect(A.v).toBe(1);
      expect(B.v).toBe(mult);
      expect(B.v).toBeGreaterThan(A.v);

      // B -> C 等容降压：体积相等，压强下降
      expect(C.id).toBe('C');
      expect(C.v).toBe(B.v);
      expect(C.p).toBeLessThan(B.p);

      // 坐标范围与刻度必须完整包住并匹配题干倍数
      expect(diagram.vMax).toBeGreaterThan(mult);
      expect(diagram.pMax).toBeGreaterThan(A.p);
      expect(diagram.vTicks).toContainEqual({ value: 1, label: 'V₀' });
      expect(diagram.vTicks).toContainEqual({ value: mult, label: `${mult}V₀` });
      expect(snapshot.stem).toContain(`$${mult}V_0$`);
    }
  });

  it('快照 JSON 往返一致且原题不受影响', () => {
    const original = findQuestionById('T28');
    expect(original?.diagram?.kind).toBe('pv_diagram');
    for (const snapshot of variants.slice(0, 20)) {
      expect(JSON.parse(JSON.stringify(snapshot))).toEqual(snapshot);
      expect(snapshot.hints.map((h) => h.kind)).toEqual(['concept', 'process', 'formula']);
      expect(snapshot.solutionSteps.at(-1)).toContain(`所以选 ${snapshot.correctOptionId}`);
    }
  });
});
