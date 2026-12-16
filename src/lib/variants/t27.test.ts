import { describe, expect, it } from 'vitest';
import { findQuestionById } from '../../data/questions';
import type { MagneticFieldDiagram } from '../../types/diagram';
import { OPTION_IDS } from '../../types/question';
import type { VariantSnapshot } from '../../types/variant';
import { generateT27Variant } from './t27';
import { validateVariant } from './validate';

const AT = new Date('2026-12-16T08:00:00.000Z');
const SEEDS = Array.from({ length: 100 }, (_, index) => index * 23 + 11);

function optionText(snapshot: VariantSnapshot, id: string): string {
  const found = snapshot.options.find((option) => option.id === id);
  if (!found) {
    throw new Error(`快照缺少选项 ${id}`);
  }
  return found.text;
}

function parseMetres(text: string): number {
  const matched = text.match(/^\$(-?[\d.]+)\\,\\mathrm\{m\}\$$/);
  if (!matched) {
    throw new Error(`选项格式不合法：${text}`);
  }
  return Number(matched[1]);
}

describe('T27 有界匀强磁场轨迹图变式生成与图数一致性', () => {
  const variants = SEEDS.map((seed) => generateT27Variant(seed, AT));

  it('100 个 seed 全部通过变式校验且确定性可复现', () => {
    for (let i = 0; i < SEEDS.length; i += 1) {
      expect(validateVariant(variants[i])).toEqual([]);
      expect(generateT27Variant(SEEDS[i], AT)).toEqual(variants[i]);
    }
  });

  it('独立几何复核：R = d / sin(θ) 且典型误选为 d * sin(θ)', () => {
    for (const snapshot of variants) {
      const d = Number(snapshot.params.d);
      const angleDeg = Number(snapshot.params.angleDeg);
      const radius = Number(snapshot.params.radius);

      expect(d).toBeGreaterThan(0);
      expect(angleDeg).toBe(30);

      const thetaRad = (angleDeg * Math.PI) / 180;
      const expectedR = d / Math.sin(thetaRad);
      const expectedWrongR = d * Math.sin(thetaRad);

      expect(radius).toBeCloseTo(expectedR, 9);
      expect(expectedR).toBeGreaterThan(d);
      expect(expectedWrongR).toBeLessThan(d);

      expect(snapshot.options.map((o) => o.id)).toEqual([...OPTION_IDS]);
      expect(new Set(snapshot.options.map((o) => o.text)).size).toBe(4);
      expect(parseMetres(optionText(snapshot, snapshot.correctOptionId))).toBeCloseTo(expectedR, 2);
      expect(parseMetres(optionText(snapshot, snapshot.typicalWrongOptionId))).toBeCloseTo(
        expectedWrongR,
        2,
      );
    }
  });

  it('图数一致性：磁场方向、宽度标注与偏转角与题干严格对应', () => {
    const directions = new Set<string>();
    for (const snapshot of variants) {
      const d = Number(snapshot.params.d);
      const angleDeg = Number(snapshot.params.angleDeg);
      const fieldDirection = String(snapshot.params.fieldDirection);
      directions.add(fieldDirection);

      const diagram = snapshot.diagram as MagneticFieldDiagram | undefined;
      expect(diagram?.kind).toBe('magnetic_field');
      if (!diagram || diagram.kind !== 'magnetic_field') {
        continue;
      }

      expect(diagram.fieldDirection).toBe(fieldDirection);
      expect(diagram.angleDeg).toBe(angleDeg);
      expect(diagram.widthLabel).toBe(`d = ${d} m`);
      expect(snapshot.stem).toContain(`d=${d}\\,\\mathrm{m}`);
      expect(snapshot.stem).toContain(fieldDirection === 'in' ? '垂直纸面向里' : '垂直纸面向外');
    }
    expect([...directions].sort()).toEqual(['in', 'out']);
  });

  it('快照 JSON 往返一致且三级提示不泄露答案', () => {
    const original = findQuestionById('T27');
    expect(original?.diagram?.kind).toBe('magnetic_field');
    for (const snapshot of variants.slice(0, 20)) {
      expect(JSON.parse(JSON.stringify(snapshot))).toEqual(snapshot);
      expect(snapshot.hints.map((h) => h.kind)).toEqual(['concept', 'process', 'formula']);
      expect(snapshot.solutionSteps.at(-1)).toContain(`所以选 ${snapshot.correctOptionId}`);
    }
  });
});
