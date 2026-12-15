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
  metresPerSecond,
  pick,
  seconds,
  toSnapshot,
} from './primitives';

/**
 * T13「平抛偏转角」的数值参数化变式。
 * 速度偏转角正切 $\tan\alpha=gt/v_0$，位移偏转角正切 $\tan\theta=gt/(2v_0)$，恒有 $\tan\alpha=2\tan\theta$。
 * 只保留 $x$、$y$、$v_y$、$\tan\alpha$、$\tan\theta$ 都是干净有限小数的参数组。
 * 典型误选把两个偏转角混为一谈（$\tan\alpha=\tan\theta$）；干扰项为 $(\tan\alpha,\tan\alpha)$ 与 $(\tan\theta,\tan\alpha)$。
 */

const SPEEDS = [5, 10, 20, 25] as const;
const TIMES = [1, 2, 3, 4] as const;
const G = 10;

const TEMPLATE_ID = 'T13';

interface Draw {
  readonly v0: number;
  readonly t: number;
  readonly x: number;
  readonly y: number;
  readonly vy: number;
  readonly tanAlpha: number;
  readonly tanTheta: number;
}

function tanPair(alpha: number, theta: number): string {
  return `$\\tan\\alpha=${formatNumber(alpha)}$，$\\tan\\theta=${formatNumber(theta)}$`;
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
  const { v0, t, x, y, vy, tanAlpha, tanTheta } = draw;
  return {
    stem:
      `物体以 ${metresPerSecond(v0)} 的初速度水平抛出，不计空气阻力，取 $g=${String(G)}\\,\\mathrm{m/s^2}$。` +
      `抛出后 ${seconds(t)} 末，速度方向与水平方向夹角为 $\\alpha$，位移方向与水平方向夹角为 $\\theta$，则：`,
    typicalErrorNote:
      '把速度方向与位移方向混为一谈，认为两个偏转角的正切值相同。',
    hints: buildHints(
      '平抛运动的速度偏转角与位移偏转角是两个不同的角。',
      '分别求水平与竖直分量：位移用 $x=v_0t$、$y=\\frac{1}{2}gt^2$，速度用 $v_x=v_0$、$v_y=gt$。',
      '$\\tan\\theta=\\frac{y}{x}=\\frac{gt}{2v_0}$，$\\tan\\alpha=\\frac{v_y}{v_0}=\\frac{gt}{v_0}$，故 $\\tan\\alpha=2\\tan\\theta$。',
    ),
    solutionSteps: [
      `水平位移 $x=v_0t=${formatNumber(v0)}\\times${formatNumber(t)}=${formatNumber(x)}\\,\\mathrm{m}$，竖直位移 $y=\\frac{1}{2}gt^2=\\frac{1}{2}\\times${String(G)}\\times${formatNumber(t)}^2=${formatNumber(y)}\\,\\mathrm{m}$。`,
      `位移偏转角满足 $\\tan\\theta=\\frac{y}{x}=\\frac{${formatNumber(y)}}{${formatNumber(x)}}=${formatNumber(tanTheta)}$。`,
      `竖直分速度 $v_y=gt=${String(G)}\\times${formatNumber(t)}=${formatNumber(vy)}\\,\\mathrm{m/s}$，水平分速度 $v_x=v_0=${formatNumber(v0)}\\,\\mathrm{m/s}$。`,
      `速度偏转角满足 $\\tan\\alpha=\\frac{v_y}{v_x}=\\frac{${formatNumber(vy)}}{${formatNumber(v0)}}=${formatNumber(tanAlpha)}$，恰为 $\\tan\\theta$ 的两倍。`,
      `所以选 ${correctOptionId}。`,
    ],
  };
}

export function generateT13Variant(seed: number, now: Date = new Date()): VariantSnapshot {
  assertValidSeed(seed);
  const next = createRandomStream(seed);
  const originalStem = findQuestionById(TEMPLATE_ID)?.stem ?? '';

  for (let attempt = 0; attempt < MAX_CANDIDATES; attempt += 1) {
    const v0 = pick(next, SPEEDS);
    const t = pick(next, TIMES);
    const x = v0 * t;
    const y = 0.5 * G * t * t;
    const vy = G * t;
    const tanAlpha = vy / v0;
    const tanTheta = tanAlpha / 2;
    if (![x, y, vy, tanAlpha, tanTheta].every(isTwoDecimalValue)) {
      continue;
    }
    const draw: Draw = { v0, t, x, y, vy, tanAlpha, tanTheta };
    const options = assignOptions(next, [
      { text: tanPair(tanAlpha, tanTheta), role: 'correct' },
      { text: tanPair(tanTheta, tanTheta), role: 'typical' },
      { text: tanPair(tanAlpha, tanAlpha), role: 'distractor' },
      { text: tanPair(tanTheta, tanAlpha), role: 'distractor' },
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
      params: { v0, t, g: G, x, y, vy, tanAlpha, tanTheta },
    });
  }

  throw new Error(`T13 变式在 ${MAX_CANDIDATES} 组候选参数内没能同时满足数值精确与选项唯一性约束。`);
}