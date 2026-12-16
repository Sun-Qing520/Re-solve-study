import { findQuestionById } from '../../data/questions';
import type { WaveGraphDiagram } from '../../types/diagram';
import type { VariantSnapshot } from '../../types/variant';
import {
  MAX_CANDIDATES,
  assertValidSeed,
  assignOptions,
  buildHints,
  createRandomStream,
  formatNumber,
  pick,
  toSnapshot,
} from './primitives';

const TEMPLATE_ID = 'T29';
const AMPLITUDES = [2, 3, 4, 5, 6] as const;
const WAVELENGTHS = [4, 8] as const;
const SPEEDS = [2, 4] as const;
const DIRECTIONS = ['right', 'left'] as const;
/** 质点相对波长的相位分数，落在上坡或下坡中段（绝不落在波峰波谷） */
const PHASE_FRACTIONS = [0.125, 0.375, 0.625, 0.875] as const;

export function generateT29Variant(seed: number, now: Date = new Date()): VariantSnapshot {
  assertValidSeed(seed);
  const next = createRandomStream(seed);
  const originalStem = findQuestionById(TEMPLATE_ID)?.stem ?? '';

  for (let attempt = 0; attempt < MAX_CANDIDATES; attempt += 1) {
    const A = pick(next, AMPLITUDES);
    const lambda = pick(next, WAVELENGTHS);
    const v = pick(next, SPEEDS);
    const direction = pick(next, DIRECTIONS);
    const frac = pick(next, PHASE_FRACTIONS);
    const halfPeriodCount = pick(next, [1, 2] as const); // 1 -> T/2 (2A), 2 -> T (4A)

    const T = lambda / v;
    const dt = (T * halfPeriodCount) / 2;
    const px = lambda * frac;
    const distanceCm = 2 * A * halfPeriodCount;
    const wrongSmallCm = A * halfPeriodCount;
    const waveTravelM = v * dt;

    // y(x, t) = A sin(2π/λ * (x ∓ vt))
    // 沿 +x 传播：∂y/∂t = -A (2πv/λ) cos(2πx/λ) -> cos < 0 时向上
    // 沿 -x 传播：∂y/∂t = +A (2πv/λ) cos(2πx/λ) -> cos > 0 时向上
    const cosVal = Math.cos(2 * Math.PI * frac);
    const isUp = direction === 'right' ? cosVal < 0 : cosVal > 0;
    const dirLabel = direction === 'right' ? '沿 $x$ 轴正方向' : '沿 $x$ 轴负方向';
    const vibRight = isUp ? '沿 $y$ 轴正方向（向上）' : '沿 $y$ 轴负方向（向下）';
    const vibWrong = isUp ? '沿 $y$ 轴负方向（向下）' : '沿 $y$ 轴正方向（向上）';
    const slopeWord = isUp ? '下坡' : '上坡';

    const stem =
      `一列简谐横波${dirLabel}传播，某时刻的波形如图所示，振幅 $A=${formatNumber(A)}\\,\\mathrm{cm}$，波长 $\\lambda=${formatNumber(lambda)}\\,\\mathrm{m}$，波速 $v=${formatNumber(v)}\\,\\mathrm{m/s}$。` +
      `此时刻位于 $x=${formatNumber(px)}\\,\\mathrm{m}$ 处的质点 $P$ 的振动方向，以及经过 $${formatNumber(dt)}\\,\\mathrm{s}$ 后质点 $P$ 通过的路程分别为：`;

    if (stem === originalStem && attempt < MAX_CANDIDATES - 1) {
      continue;
    }

    const options = assignOptions(next, [
      { role: 'correct', text: `${vibRight}，$${formatNumber(distanceCm)}\\,\\mathrm{cm}$` },
      { role: 'typical', text: `${vibWrong}，$${formatNumber(distanceCm)}\\,\\mathrm{cm}$` },
      { role: 'distractor', text: `${vibRight}，$${formatNumber(wrongSmallCm)}\\,\\mathrm{cm}$` },
      { role: 'distractor', text: `${vibRight}，$${formatNumber(waveTravelM)}\\,\\mathrm{m}$` },
    ]);
    if (!options) {
      continue;
    }

    const xMax = lambda * 1.5;
    const tickStep = lambda / 4;
    const xTicks = [1, 2, 3, 4, 5, 6].map((n) => n * tickStep);

    const diagram: WaveGraphDiagram = {
      kind: 'wave_graph',
      alt: `${direction === 'right' ? '沿 x 轴正方向' : '沿 x 轴负方向'}传播的简谐横波波形图，振幅 ${formatNumber(A)} cm，波长 ${formatNumber(lambda)} m，质点 P 在 x=${formatNumber(px)} m`,
      caption: `图 T29：简谐横波波形图（${direction === 'right' ? '向右' : '向左'}传播）`,
      amplitude: A,
      wavelength: lambda,
      xMax,
      direction,
      markedPoints: [{ label: 'P', x: px }],
      xTicks,
    };

    const periodDesc = halfPeriodCount === 1 ? '\\frac{T}{2}' : 'T';
    const pathFormula = halfPeriodCount === 1 ? '2A' : '4A';

    return toSnapshot(TEMPLATE_ID, 'numeric_parameterized', seed, now, {
      stem,
      diagram,
      options,
      typicalErrorNote: `顺着波的传播方向看，质点 $P$ 处在「${slopeWord}」段，把「上坡下、下坡上」记反导致振动方向判错。`,
      hints: buildHints(
        '用「上下坡法」判断波形图上质点振动方向：顺着波传播方向看，上坡向下、下坡向上。',
        '先由 $T=\\lambda/v$ 求周期，再看给定时间是半个周期还是整数个周期，质点不随波迁移。',
        '$T=\\frac{\\lambda}{v}$；经 $\\frac{T}{2}$ 路程恒为 $2A$，经 $T$ 路程恒为 $4A$。',
      ),
      solutionSteps: [
        `顺着波${dirLabel}看，$x=${formatNumber(px)}\\,\\mathrm{m}$ 处的质点 $P$ 处于「${slopeWord}」段，因此此时质点 $P$ ${vibRight}振动。`,
        `波的周期 $T=\\frac{\\lambda}{v}=\\frac{${formatNumber(lambda)}}{${formatNumber(v)}}=${formatNumber(T)}\\,\\mathrm{s}$，所给时间 $\\Delta t=${formatNumber(dt)}\\,\\mathrm{s}=${periodDesc}$。`,
        `任意质点经过 $${periodDesc}$ 通过的路程恒为 $${pathFormula}=${formatNumber(distanceCm)}\\,\\mathrm{cm}$。`,
        `所以选 ${options.correctOptionId}。`,
      ],
      params: { A, lambda, v, direction, px, dt, distanceCm },
    });
  }

  throw new Error(`${TEMPLATE_ID} 变式参数在 ${MAX_CANDIDATES} 次尝试内未能满足约束。`);
}
