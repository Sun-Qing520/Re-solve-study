import { describe, expect, it } from 'vitest';
import { findQuestionById } from '../../data/questions';
import type { VtGraphDiagram } from '../../types/diagram';
import { OPTION_IDS } from '../../types/question';
import type { VariantSnapshot } from '../../types/variant';
import { generateT25Variant } from './t25';
import { validateVariant } from './validate';

const AT = new Date('2026-12-16T08:00:00.000Z');
const SEEDS = Array.from({ length: 100 }, (_, index) => index * 17 + 3);

function optionText(snapshot: VariantSnapshot, id: string): string {
  const found = snapshot.options.find((option) => option.id === id);
  if (!found) {
    throw new Error(`快照缺少选项 ${id}`);
  }
  return found.text;
}

function parseDisplacementAndDistance(text: string): [number, number] {
  const matched = text.match(
    /^位移 \$(-?[\d.]+)\\,\\mathrm\{m\}\$，路程 \$(-?[\d.]+)\\,\\mathrm\{m\}\$$/,
  );
  if (!matched) {
    throw new Error(`选项格式不合法：${text}`);
  }
  return [Number(matched[1]), Number(matched[2])];
}

function numberParams(snapshot: VariantSnapshot): Record<string, number> {
  return snapshot.params as Record<string, number>;
}

describe('T25 v-t 图像负位移变式生成与图数一致性', () => {
  const variants = SEEDS.map((seed) => generateT25Variant(seed, AT));

  it('100 个 seed 全部通过变式校验且确定性可复现', () => {
    for (let i = 0; i < SEEDS.length; i += 1) {
      expect(validateVariant(variants[i])).toEqual([]);
      expect(generateT25Variant(SEEDS[i], AT)).toEqual(variants[i]);
    }
  });

  it('快照经过 JSON 往返后含配图完全一致', () => {
    for (const snapshot of variants.slice(0, 20)) {
      expect(JSON.parse(JSON.stringify(snapshot))).toEqual(snapshot);
    }
  });

  it('独立物理复核：两段三角形面积、位移与路程严格满足运动学规律', () => {
    for (const snapshot of variants) {
      const { v0, t1, t2, v2, s1, s2, displacement, distance } = numberParams(snapshot);
      expect(v0).toBeGreaterThan(0);
      expect(v2).toBeLessThan(0);
      expect(t1).toBeGreaterThan(t2);
      expect(t2).toBeGreaterThan(0);

      // 独立用匀变速加速度公式验证：a1 = (0 - v0)/t1 与 a2 = (v2 - 0)/t2 必须一致
      const a1 = -v0 / t1;
      const a2 = v2 / t2;
      expect(a1).toBeCloseTo(a2, 9);

      // 独立用积分/梯形公式验证位移 x = v0*T + 0.5*a*T^2
      const T = t1 + t2;
      const expectedDisplacement = v0 * T + 0.5 * a1 * T * T;
      expect(s1).toBeCloseTo(0.5 * v0 * t1, 9);
      expect(s2).toBeCloseTo(0.5 * Math.abs(v2) * t2, 9);
      expect(displacement).toBeCloseTo(expectedDisplacement, 9);
      expect(displacement).toBeCloseTo(s1 - s2, 9);
      expect(distance).toBeCloseTo(s1 + s2, 9);
      expect(displacement).toBeGreaterThan(0);
      expect(distance).toBeGreaterThan(displacement);
    }
  });

  it('正确选项与典型误选数值精确匹配物理计算结果', () => {
    for (const snapshot of variants) {
      const { displacement, distance } = numberParams(snapshot);
      expect(snapshot.options.map((o) => o.id)).toEqual([...OPTION_IDS]);
      expect(new Set(snapshot.options.map((o) => o.text)).size).toBe(4);

      const [rightX, rightS] = parseDisplacementAndDistance(
        optionText(snapshot, snapshot.correctOptionId),
      );
      expect(rightX).toBeCloseTo(displacement, 2);
      expect(rightS).toBeCloseTo(distance, 2);

      const [wrongX, wrongS] = parseDisplacementAndDistance(
        optionText(snapshot, snapshot.typicalWrongOptionId),
      );
      // 典型误选把 t 轴下方面积直接相加当成位移
      expect(wrongX).toBeCloseTo(distance, 2);
      expect(wrongS).toBeCloseTo(distance, 2);
    }
  });

  it('图数一致性：v-t 图像顶点、斜率、坐标刻度与题干参数完全吻合', () => {
    for (const snapshot of variants) {
      const { v0, t1, t2, v2 } = numberParams(snapshot);
      const tTotal = t1 + t2;
      const diagram = snapshot.diagram as VtGraphDiagram | undefined;
      expect(diagram?.kind).toBe('vt_graph');
      if (!diagram || diagram.kind !== 'vt_graph') {
        continue;
      }

      // 折线三点精确对应 (0, v0) -> (t1, 0) -> (t1+t2, v2)
      expect(diagram.points).toEqual([
        { t: 0, v: v0 },
        { t: t1, v: 0 },
        { t: tTotal, v: v2 },
      ]);

      // 由图线坐标直接反算两段斜率，确认图上折线为同一直线（加速度一致）
      const [p0, p1, p2] = diagram.points;
      const slope1 = (p1.v - p0.v) / (p1.t - p0.t);
      const slope2 = (p2.v - p1.v) / (p2.t - p1.t);
      expect(slope1).toBeCloseTo(slope2, 9);

      // 坐标轴范围与刻度必须完整包住所有关键点
      expect(diagram.tMax).toBeGreaterThan(tTotal);
      expect(diagram.vMax).toBeGreaterThan(v0);
      expect(diagram.vMin).toBeLessThan(v2);
      expect(diagram.tTicks).toEqual([t1, tTotal]);
      expect(diagram.vTicks).toEqual([v0, v2]);

      // 题干文本中的关键数值必须与图上完全一致
      expect(snapshot.stem).toContain(`v_0=${v0}`);
      expect(snapshot.stem).toContain(`0\\sim${t1}`);
      expect(snapshot.stem).toContain(`0\\sim${tTotal}`);
    }
  });

  it('不改写原题且三级提示按考点/过程/公式顺序排列', () => {
    const original = findQuestionById('T25');
    expect(original?.stem).toContain('0\\sim6');
    for (const snapshot of variants.slice(0, 20)) {
      expect(snapshot.hints.map((h) => h.kind)).toEqual(['concept', 'process', 'formula']);
      expect(snapshot.solutionSteps.at(-1)).toContain(`所以选 ${snapshot.correctOptionId}`);
    }
  });
});
