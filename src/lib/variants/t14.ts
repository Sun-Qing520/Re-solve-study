import { findQuestionById } from '../../data/questions';
import type { QuestionHint } from '../../types/question';
import type { VariantSnapshot } from '../../types/variant';
import {
  MAX_CANDIDATES,
  assertValidSeed,
  assignOptions,
  buildHints,
  createRandomStream,
  formatNumber,
  isTwoDecimalValue,
  kilograms,
  kilowatts,
  metresPerSecond,
  metresPerSecondSquared,
  newtons,
  pick,
  toSnapshot,
} from './primitives';

/**
 * T14「恒定功率启动」的数值参数化变式。
 * 牵引力 $F=P/v$（P 以 kW 给出，计算时乘 1000 转 W）只取整数，且 $F>f$（尚未达最大速度）、$F\neq2f$。
 * 正确加速度 $a=(F-f)/m$；典型误选漏减阻力 $F/m$；干扰项为 $(F+f)/m$ 与 $f/m$。
 * $F>f$ 且 $F\neq2f$ 保证四个值互不重复。
 */

const POWERS = [60, 120, 180] as const;
const SPEEDS = [10, 20, 30] as const;
const RESISTANCES = [1000, 2000, 3000, 4000] as const;
const MASSES = [1000, 2000, 4000] as const;

const TEMPLATE_ID = 'T14';

interface Draw {
  readonly m: number;
  readonly P: number;
  readonly pWatts: number;
  readonly f: number;
  readonly v: number;
  readonly F: number;
  readonly a: number;
  readonly aNoResist: number;
  readonly addResist: number;
  readonly onlyResist: number;
}

function buildTexts(
  draw: Draw,
  correctOptionId: string,
): {
  stem: string;
  typicalErrorNote: string;
  hints: [QuestionHint, QuestionHint, QuestionHint];
  solutionSteps: string[];
} {
  const { m, P, pWatts, f, v, F, a } = draw;
  return {
    stem:
      `质量为 ${kilograms(m)} 的机车在平直轨道上以恒定功率 ${kilowatts(P)} 启动，运动中所受阻力恒为 ${newtons(f)}。` +
      `当机车速度为 ${metresPerSecond(v)} 时，其瞬时加速度为：`,
    typicalErrorNote:
      '漏减阻力，直接把牵引功率除以 $mv$ 当成加速度。',
    hints: buildHints(
      '恒定功率下牵引力随速度增大而减小，加速度不是恒定的。',
      '先由 $P=Fv$ 求该瞬时的牵引力，再用牛顿第二定律减去阻力。',
      '$F=\\frac{P}{v}$，$a=\\frac{F-f}{m}$。',
    ),
    solutionSteps: [
      `功率 $P=${formatNumber(P)}\\,\\mathrm{kW}=${formatNumber(pWatts)}\\,\\mathrm{W}$。`,
      `速度 $v=${formatNumber(v)}\\,\\mathrm{m/s}$ 时牵引力 $F=\\frac{P}{v}=\\frac{${formatNumber(pWatts)}}{${formatNumber(v)}}=${formatNumber(F)}\\,\\mathrm{N}$。`,
      `由牛顿第二定律 $a=\\frac{F-f}{m}=\\frac{${formatNumber(F)}-${formatNumber(f)}}{${formatNumber(m)}}=${formatNumber(a)}\\,\\mathrm{m/s^2}$。`,
      `所以选 ${correctOptionId}。`,
    ],
  };
}

export function generateT14Variant(seed: number, now: Date = new Date()): VariantSnapshot {
  assertValidSeed(seed);
  const next = createRandomStream(seed);
  const originalStem = findQuestionById(TEMPLATE_ID)?.stem ?? '';

  for (let attempt = 0; attempt < MAX_CANDIDATES; attempt += 1) {
    const P = pick(next, POWERS);
    const v = pick(next, SPEEDS);
    const f = pick(next, RESISTANCES);
    const m = pick(next, MASSES);
    const pWatts = P * 1000;
    const F = pWatts / v;
    if (!Number.isInteger(F) || F <= f || F === 2 * f) {
      continue;
    }
    const a = (F - f) / m;
    const aNoResist = F / m;
    const addResist = (F + f) / m;
    const onlyResist = f / m;
    if (![a, aNoResist, addResist, onlyResist].every(isTwoDecimalValue)) {
      continue;
    }
    const draw: Draw = { m, P, pWatts, f, v, F, a, aNoResist, addResist, onlyResist };
    const options = assignOptions(next, [
      { text: metresPerSecondSquared(a), role: 'correct' },
      { text: metresPerSecondSquared(aNoResist), role: 'typical' },
      { text: metresPerSecondSquared(addResist), role: 'distractor' },
      { text: metresPerSecondSquared(onlyResist), role: 'distractor' },
    ]);
    if (!options) {
      continue;
    }
    const texts = buildTexts(draw, options.correctOptionId);
    if (texts.stem === originalStem) {
      continue;
    }

    return toSnapshot(TEMPLATE_ID, 'numeric_parameterized', seed, now, {
      ...texts,
      options,
      params: { m, P, pWatts, f, v, F, a, aNoResist, addResist, onlyResist },
    });
  }

  throw new Error(`T14 变式在 ${MAX_CANDIDATES} 组候选参数内没能同时满足牵引力、加速与选项唯一性约束。`);
}