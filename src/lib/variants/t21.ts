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
  metres,
  metresPerSecond,
  pick,
  seconds,
  toSnapshot,
} from './primitives';

/**
 * T21「简谐横波」的数值参数化变式。
 * 时间严格取半周期的整数倍 $t=\text{halfCycles}\cdot T/2$，任意初相质点路程都等于 $2\cdot\text{halfCycles}\cdot A$。
 * 波速 $v=\lambda/T$，波传播距离 $d=vt$；约束 $s\neq d$ 且 $s/2\neq d$，避免选项数值重合。
 * 典型误选 $(v,d)$ 把波传播距离当质点路程；干扰项 $(\lambda T,s)$ 与 $(v,s/2)$。
 */

const WAVELENGTHS = [2, 4, 6, 8] as const;
const PERIODS = [2, 4, 5] as const;
const AMPLITUDES = [0.05, 0.1, 0.2] as const;
const HALF_CYCLES = [2, 3, 4, 5, 6, 7, 8] as const;

const TEMPLATE_ID = 'T21';

interface Draw {
  readonly lambda: number;
  readonly T: number;
  readonly A: number;
  readonly halfCycles: number;
  readonly t: number;
  readonly v: number;
  readonly s: number;
  readonly d: number;
  readonly vWrong: number;
  readonly sHalf: number;
}

function pairText(speed: number, path: number): string {
  return `${metresPerSecond(speed)}，${metres(path)}`;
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
  const { lambda, T, A, halfCycles, t, v, s, d } = draw;
  const periods = halfCycles / 2;
  return {
    stem:
      `一列简谐横波的波长为 ${metres(lambda)}，周期为 ${seconds(T)}，振幅为 ${metres(A)}。` +
      `波速与某质点在 ${seconds(t)} 内通过的路程分别为：`,
    typicalErrorNote:
      '把波传播的距离当成质点振动的路程，误以为质点随波一起迁移。',
    hints: buildHints(
      '波速由波长与周期决定；质点只在平衡位置附近振动，不随波迁移。',
      '质点路程按周期累加：一个周期通过 $4$ 倍振幅，半个周期通过 $2$ 倍振幅。',
      '$v=\\frac{\\lambda}{T}$；时间为半周期整数倍时，质点路程 $s=2A\\cdot\\frac{2t}{T}$。',
    ),
    solutionSteps: [
      `波速 $v=\\frac{\\lambda}{T}=\\frac{${formatNumber(lambda)}}{${formatNumber(T)}}=${formatNumber(v)}\\,\\mathrm{m/s}$。`,
      `$t=${formatNumber(t)}\\,\\mathrm{s}=${formatNumber(periods)}T$。`,
      `质点一个周期通过的路程为 $4A=4\\times${formatNumber(A)}=${formatNumber(4 * A)}\\,\\mathrm{m}$，${formatNumber(periods)} 个周期共 $s=${formatNumber(periods)}\\times${formatNumber(4 * A)}=${formatNumber(s)}\\,\\mathrm{m}$。`,
      `波传播的距离 $vt=${formatNumber(d)}\\,\\mathrm{m}$ 不是质点路程，质点并不随波迁移。`,
      `所以选 ${correctOptionId}。`,
    ],
  };
}

export function generateT21Variant(seed: number, now: Date = new Date()): VariantSnapshot {
  assertValidSeed(seed);
  const next = createRandomStream(seed);
  const originalStem = findQuestionById(TEMPLATE_ID)?.stem ?? '';

  for (let attempt = 0; attempt < MAX_CANDIDATES; attempt += 1) {
    const lambda = pick(next, WAVELENGTHS);
    const T = pick(next, PERIODS);
    const A = pick(next, AMPLITUDES);
    const halfCycles = pick(next, HALF_CYCLES);
    const t = (halfCycles * T) / 2;
    const v = lambda / T;
    const s = 2 * halfCycles * A;
    const d = v * t;
    const vWrong = lambda * T;
    const sHalf = s / 2;
    if (s === d || sHalf === d || vWrong === v) {
      continue;
    }
    if (![v, s, d, vWrong, sHalf, t].every(isTwoDecimalValue)) {
      continue;
    }
    // 校验通过后吸附到精确两位小数，消除浮点噪声，参数与选项文本完全一致。
    const snap = (value: number): number => Math.round(value * 100) / 100;
    const draw: Draw = {
      lambda, T, A, halfCycles,
      t: snap(t), v: snap(v), s: snap(s), d: snap(d), vWrong: snap(vWrong), sHalf: snap(sHalf),
    };
    const options = assignOptions(next, [
      { text: pairText(v, s), role: 'correct' },
      { text: pairText(v, d), role: 'typical' },
      { text: pairText(vWrong, s), role: 'distractor' },
      { text: pairText(v, sHalf), role: 'distractor' },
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
      params: { ...draw },
    });
  }

  throw new Error(`T21 变式在 ${MAX_CANDIDATES} 组候选参数内没能同时满足路程约束与选项唯一性。`);
}