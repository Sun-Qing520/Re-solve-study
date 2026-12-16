import { describe, expect, it } from 'vitest';
import { findQuestionById } from '../../data/questions';
import type { EkNuGraphDiagram } from '../../types/diagram';
import { OPTION_IDS } from '../../types/question';
import type { VariantSnapshot } from '../../types/variant';
import { generateT30Variant } from './t30';
import { validateVariant } from './validate';

const AT = new Date('2026-12-16T08:00:00.000Z');
const SEEDS = Array.from({ length: 100 }, (_, index) => index * 37 + 19);

function optionText(snapshot: VariantSnapshot, id: string): string {
  const found = snapshot.options.find((option) => option.id === id);
  if (!found) {
    throw new Error(`快照缺少选项 ${id}`);
  }
  return found.text;
}

function parsePlanckAndWork(text: string): [number, number] {
  const matched = text.match(
    /^\$h=([\d.]+)\\times10\^\{-34\}\\,\\mathrm\{J\\cdot s\}\$，\$W_0=([\d.]+)\\times10\^\{-19\}\\,\\mathrm\{J\}\$$/,
  );
  if (!matched) {
    throw new Error(`选项格式不合法：${text}`);
  }
  return [Number(matched[1]), Number(matched[2])];
}

function numberParams(snapshot: VariantSnapshot): Record<string, number> {
  return snapshot.params as Record<string, number>;
}

describe('T30 光电效应 Ek-ν 图像变式生成与图数一致性', () => {
  const variants = SEEDS.map((seed) => generateT30Variant(seed, AT));

  it('100 个 seed 全部通过变式校验且确定性可复现', () => {
    for (let i = 0; i < SEEDS.length; i += 1) {
      expect(validateVariant(variants[i])).toEqual([]);
      expect(generateT30Variant(SEEDS[i], AT)).toEqual(variants[i]);
    }
  });

  it('独立光电效应方程复核：斜率 h=Ek1/(ν1-ν0) 与逸出功 W0=hν0', () => {
    for (const snapshot of variants) {
      const { nu0, nu1, ek1, w0 } = numberParams(snapshot);
      expect(nu0).toBeGreaterThan(0);
      expect(nu1).toBeGreaterThan(nu0);
      expect(ek1).toBeGreaterThan(0);

      // 独立用 SI 单位反算普朗克常量与逸出功
      const hSI = (ek1 * 1e-19) / ((nu1 - nu0) * 1e14);
      const w0SI = hSI * (nu0 * 1e14);
      const wrongHSI = (ek1 * 1e-19) / (nu1 * 1e14);
      const wrongW0SI = wrongHSI * (nu0 * 1e14);

      expect(hSI / 1e-34).toBeCloseTo(6.6, 6);
      expect(w0SI / 1e-19).toBeCloseTo(w0, 6);

      expect(snapshot.options.map((o) => o.id)).toEqual([...OPTION_IDS]);
      expect(new Set(snapshot.options.map((o) => o.text)).size).toBe(4);

      const [rightH, rightW0] = parsePlanckAndWork(optionText(snapshot, snapshot.correctOptionId));
      expect(rightH).toBeCloseTo(hSI / 1e-34, 2);
      expect(rightW0).toBeCloseTo(w0SI / 1e-19, 2);

      const [wrongH, wrongW0] = parsePlanckAndWork(
        optionText(snapshot, snapshot.typicalWrongOptionId),
      );
      expect(wrongH).toBeCloseTo(wrongHSI / 1e-34, 2);
      expect(wrongW0).toBeCloseTo(wrongW0SI / 1e-19, 2);
    }
  });

  it('图数一致性：图像坐标直接反算的斜率与截距精确匹配正确选项', () => {
    for (const snapshot of variants) {
      const { nu0, nu1, ek1, w0 } = numberParams(snapshot);
      const diagram = snapshot.diagram as EkNuGraphDiagram | undefined;
      expect(diagram?.kind).toBe('ek_nu_graph');
      if (!diagram || diagram.kind !== 'ek_nu_graph') {
        continue;
      }

      // 图中刻度必须与题干参数完全一致
      expect(diagram.nu0).toBe(nu0);
      expect(diagram.nu1).toBe(nu1);
      expect(diagram.ek1).toBe(ek1);
      expect(diagram.nuUnit).toBe('10¹⁴ Hz');
      expect(diagram.ekUnit).toBe('10⁻¹⁹ J');

      // 直接从图上读取两点 (diagram.nu0, 0) 与 (diagram.nu1, diagram.ek1) 反算直线斜率与截距
      const slopeFromDiagram = (diagram.ek1 * 1e-19) / ((diagram.nu1 - diagram.nu0) * 1e14);
      const interceptFromDiagram = slopeFromDiagram * (diagram.nu0 * 1e14);
      expect(slopeFromDiagram / 1e-34).toBeCloseTo(6.6, 6);
      expect(interceptFromDiagram / 1e-19).toBeCloseTo(w0, 6);

      expect(snapshot.stem).toContain(`\\nu_0=${nu0}\\times10^{14}`);
      expect(snapshot.stem).toContain(`\\nu_1=${nu1}\\times10^{14}`);
      expect(snapshot.stem).toContain(`E_{k1}=${ek1}\\times10^{-19}`);
    }
  });

  it('快照 JSON 往返一致且原题不受影响', () => {
    const original = findQuestionById('T30');
    expect(original?.diagram?.kind).toBe('ek_nu_graph');
    for (const snapshot of variants.slice(0, 20)) {
      expect(JSON.parse(JSON.stringify(snapshot))).toEqual(snapshot);
      expect(snapshot.hints.map((h) => h.kind)).toEqual(['concept', 'process', 'formula']);
      expect(snapshot.solutionSteps.at(-1)).toContain(`所以选 ${snapshot.correctOptionId}`);
    }
  });
});
