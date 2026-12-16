import { describe, expect, it } from 'vitest';
import { findQuestionById } from '../../data/questions';
import type { CircuitDiagram } from '../../types/diagram';
import { OPTION_IDS } from '../../types/question';
import type { VariantSnapshot } from '../../types/variant';
import { generateT26Variant } from './t26';
import { validateVariant } from './validate';

const AT = new Date('2026-12-16T08:00:00.000Z');
const SEEDS = Array.from({ length: 100 }, (_, index) => index * 19 + 7);

function optionText(snapshot: VariantSnapshot, id: string): string {
  const found = snapshot.options.find((option) => option.id === id);
  if (!found) {
    throw new Error(`快照缺少选项 ${id}`);
  }
  return found.text;
}

describe('T26 动态电路图变式生成与图数一致性', () => {
  const variants = SEEDS.map((seed) => generateT26Variant(seed, AT));

  it('100 个 seed 全部通过变式校验且确定性可复现', () => {
    for (let i = 0; i < SEEDS.length; i += 1) {
      expect(validateVariant(variants[i])).toEqual([]);
      expect(generateT26Variant(SEEDS[i], AT)).toEqual(variants[i]);
    }
  });

  it('覆盖全部 7 种电路条件组合（含增阻、减阻与具体数值场景）', () => {
    const scenarios = new Set(variants.map((v) => String(v.params.scenario)));
    expect(scenarios.size).toBe(7);
    const changes = new Set(variants.map((v) => String(v.params.r2Change)));
    expect([...changes].sort()).toEqual(['decrease', 'increase']);
  });

  it('独立物理推导：由闭合电路欧姆定律核对 A/V 两表变化方向及典型误选', () => {
    for (const snapshot of variants) {
      expect(snapshot.options.map((o) => o.id)).toEqual([...OPTION_IDS]);
      expect(new Set(snapshot.options.map((o) => o.text)).size).toBe(4);

      const isIncrease = snapshot.params.r2Change === 'increase';
      // R2 增大 -> R总增大 -> I=E/(R1+R2+r) 减小 -> U_V=E-I(R1+r) 增大；反之亦然
      const expectedCorrect = isIncrease
        ? '电流表 A 示数减小，电压表 V 示数增大'
        : '电流表 A 示数增大，电压表 V 示数减小';
      const expectedTypicalWrong = isIncrease
        ? '电流表 A 示数减小，电压表 V 示数减小'
        : '电流表 A 示数增大，电压表 V 示数增大';

      expect(optionText(snapshot, snapshot.correctOptionId)).toBe(expectedCorrect);
      expect(optionText(snapshot, snapshot.typicalWrongOptionId)).toBe(expectedTypicalWrong);
    }
  });

  it('图数一致性：电路图滑片移动箭头、图注方向及元件标注与题干完全一致', () => {
    for (const snapshot of variants) {
      const diagram = snapshot.diagram as CircuitDiagram | undefined;
      expect(diagram?.kind).toBe('circuit_diagram');
      if (!diagram || diagram.kind !== 'circuit_diagram') {
        continue;
      }

      const isIncrease = snapshot.params.r2Change === 'increase';
      if (isIncrease) {
        expect(diagram.sliderDirection).toBe('right');
        expect(diagram.caption).toContain('向下');
        expect(snapshot.stem).toMatch(/增大/);
      } else {
        expect(diagram.sliderDirection).toBe('left');
        expect(diagram.caption).toContain('向上');
        expect(snapshot.stem).toMatch(/减小/);
      }

      // 数值型场景必须在图上给出对应电源与定值电阻数值
      const scenarioId = String(snapshot.params.scenario);
      if (scenarioId.includes('numeric')) {
        expect(diagram.emfLabel).toBe('E=6V');
        expect(diagram.rLabel).toBe('r=1Ω');
        expect(diagram.r1Label).toBe('R₁=2Ω');
      } else if (scenarioId.includes('12v')) {
        expect(diagram.emfLabel).toBe('E=12V');
        expect(diagram.rLabel).toBe('r=2Ω');
        expect(diagram.r1Label).toBe('R₁=4Ω');
      }
    }
  });

  it('快照 JSON 往返一致且原题不受影响', () => {
    const original = findQuestionById('T26');
    expect(original?.diagram?.kind).toBe('circuit_diagram');
    for (const snapshot of variants.slice(0, 20)) {
      expect(JSON.parse(JSON.stringify(snapshot))).toEqual(snapshot);
      expect(snapshot.hints.map((h) => h.kind)).toEqual(['concept', 'process', 'formula']);
      expect(snapshot.solutionSteps.at(-1)).toContain(`所以选 ${snapshot.correctOptionId}`);
    }
  });
});
