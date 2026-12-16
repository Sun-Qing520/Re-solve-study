import { describe, expect, it } from 'vitest';
import { findQuestionById } from '../../data/questions';
import type { WaveGraphDiagram } from '../../types/diagram';
import { OPTION_IDS } from '../../types/question';
import type { VariantSnapshot } from '../../types/variant';
import { generateT29Variant } from './t29';
import { validateVariant } from './validate';

const AT = new Date('2026-12-16T08:00:00.000Z');
const SEEDS = Array.from({ length: 100 }, (_, index) => index * 31 + 13);

function optionText(snapshot: VariantSnapshot, id: string): string {
  const found = snapshot.options.find((option) => option.id === id);
  if (!found) {
    throw new Error(`快照缺少选项 ${id}`);
  }
  return found.text;
}

describe('T29 简谐横波波形图变式生成与图数一致性', () => {
  const variants = SEEDS.map((seed) => generateT29Variant(seed, AT));

  it('100 个 seed 全部通过变式校验且确定性可复现', () => {
    for (let i = 0; i < SEEDS.length; i += 1) {
      expect(validateVariant(variants[i])).toEqual([]);
      expect(generateT29Variant(SEEDS[i], AT)).toEqual(variants[i]);
    }
  });

  it('独立波动方程复核：由 ∂y/∂t 符号判振动方向，由 T=λ/v 核对半周期/整周期路程', () => {
    const directions = new Set<string>();
    const vibDirections = new Set<string>();

    for (const snapshot of variants) {
      const A = Number(snapshot.params.A);
      const lambda = Number(snapshot.params.lambda);
      const v = Number(snapshot.params.v);
      const px = Number(snapshot.params.px);
      const dt = Number(snapshot.params.dt);
      const distanceCm = Number(snapshot.params.distanceCm);
      const direction = String(snapshot.params.direction);
      directions.add(direction);

      // 独立波动方程 y(x, t) = A sin(2π/λ * (x ∓ v t))
      // 用有限差分 Δt=1e-6 数值求偏导 ∂y/∂t，避免与生成器共享任何解析推导
      const eps = 1e-6;
      const sign = direction === 'right' ? -1 : 1;
      const y0 = A * Math.sin((2 * Math.PI * px) / lambda);
      const yNext = A * Math.sin((2 * Math.PI * (px + sign * v * eps)) / lambda);
      const vy = (yNext - y0) / eps;
      expect(Math.abs(vy)).toBeGreaterThan(1e-3);

      const expectedUp = vy > 0;
      vibDirections.add(expectedUp ? 'up' : 'down');

      const T = lambda / v;
      const halfPeriods = dt / (T / 2);
      expect([1, 2]).toContain(Math.round(halfPeriods));
      expect(halfPeriods).toBeCloseTo(Math.round(halfPeriods), 9);

      const expectedDistCm = Math.round(halfPeriods) * 2 * A;
      expect(distanceCm).toBeCloseTo(expectedDistCm, 9);

      const rightDirText = expectedUp ? '沿 $y$ 轴正方向（向上）' : '沿 $y$ 轴负方向（向下）';
      const wrongDirText = expectedUp ? '沿 $y$ 轴负方向（向下）' : '沿 $y$ 轴正方向（向上）';

      expect(snapshot.options.map((o) => o.id)).toEqual([...OPTION_IDS]);
      expect(new Set(snapshot.options.map((o) => o.text)).size).toBe(4);
      expect(optionText(snapshot, snapshot.correctOptionId)).toBe(
        `${rightDirText}，$${expectedDistCm}\\,\\mathrm{cm}$`,
      );
      expect(optionText(snapshot, snapshot.typicalWrongOptionId)).toBe(
        `${wrongDirText}，$${expectedDistCm}\\,\\mathrm{cm}$`,
      );
    }

    expect([...directions].sort()).toEqual(['left', 'right']);
    expect([...vibDirections].sort()).toEqual(['down', 'up']);
  });

  it('图数一致性：波形图振幅、波长、传播方向、质点 P 坐标与题干完全吻合', () => {
    for (const snapshot of variants) {
      const A = Number(snapshot.params.A);
      const lambda = Number(snapshot.params.lambda);
      const px = Number(snapshot.params.px);
      const direction = String(snapshot.params.direction);

      const diagram = snapshot.diagram as WaveGraphDiagram | undefined;
      expect(diagram?.kind).toBe('wave_graph');
      if (!diagram || diagram.kind !== 'wave_graph') {
        continue;
      }

      expect(diagram.amplitude).toBe(A);
      expect(diagram.wavelength).toBe(lambda);
      expect(diagram.direction).toBe(direction);
      expect(diagram.xMax).toBeCloseTo(lambda * 1.5, 9);
      expect(diagram.markedPoints).toEqual([{ label: 'P', x: px }]);

      // 质点 P 必须位于可视波形范围内，且不在波峰波谷（斜率非零，上下坡法有唯一答案）
      expect(px).toBeGreaterThan(0);
      expect(px).toBeLessThan(diagram.xMax);
      expect(Math.abs(Math.cos((2 * Math.PI * px) / lambda))).toBeGreaterThan(0.1);

      // x 刻度必须按 λ/4 均匀排布，且与题干文字完全一致
      const step = lambda / 4;
      expect(diagram.xTicks).toEqual([1, 2, 3, 4, 5, 6].map((n) => n * step));
      expect(snapshot.stem).toContain(direction === 'right' ? '沿 $x$ 轴正方向' : '沿 $x$ 轴负方向');
      expect(snapshot.stem).toContain(`A=${A}\\,\\mathrm{cm}`);
      expect(snapshot.stem).toContain(`\\lambda=${lambda}\\,\\mathrm{m}`);
      expect(snapshot.stem).toContain(`x=${px}\\,\\mathrm{m}`);
    }
  });

  it('快照 JSON 往返一致且原题不受影响', () => {
    const original = findQuestionById('T29');
    expect(original?.diagram?.kind).toBe('wave_graph');
    for (const snapshot of variants.slice(0, 20)) {
      expect(JSON.parse(JSON.stringify(snapshot))).toEqual(snapshot);
      expect(snapshot.hints.map((h) => h.kind)).toEqual(['concept', 'process', 'formula']);
      expect(snapshot.solutionSteps.at(-1)).toContain(`所以选 ${snapshot.correctOptionId}`);
    }
  });
});
