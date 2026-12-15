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
  joules,
  kilograms,
  metresPerSecond,
  pick,
  toSnapshot,
} from './primitives';

/**
 * T07「完全非弹性碰撞」的数值参数化变式。
 * 只保留 $(m_A v_0)$ 能被 $(m_A+m_B)$ 整除的参数组：共同速度为整数，
 * 碰撞前后动能与损失都是 0.5 的整数倍，精确无浮点误差。
 * 动量守恒 $m_Av_0=(m_A+m_B)v$；动能损失 $\Delta E_k=\frac{1}{2}m_Av_0^2-\frac{1}{2}(m_A+m_B)v^2>0$。
 * 典型误选：共同速度正确但认为动能也守恒（损失写 0）；
 * 干扰项为「速度不变且动能守恒」与「把全部初动能当成损失」。
 */

const MASSES = [1, 2, 3, 4, 5, 6] as const;
const SPEEDS = [2, 4, 6, 8, 10, 12] as const;

const TEMPLATE_ID = 'T07';

interface Draw {
  readonly mA: number;
  readonly mB: number;
  readonly v0: number;
  readonly v: number;
  readonly ek0: number;
  readonly ek1: number;
  readonly dEk: number;
}

function pairText(velocity: number, loss: number): string {
  return `${metresPerSecond(velocity)}，${joules(loss)}`;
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
  const { mA, mB, v0, v, ek0, ek1, dEk } = draw;
  return {
    stem:
      `质量为 ${kilograms(mA)} 的物体 A 以 ${metresPerSecond(v0)} 的速度，` +
      `与静止的、质量为 ${kilograms(mB)} 的物体 B 发生正碰，碰后两物体粘在一起运动。` +
      '碰后的共同速度和碰撞损失的动能分别为：',
    typicalErrorNote:
      '知道动量守恒，但误以为碰撞前后动能也一定守恒，' +
      `把动能损失写成 ${joules(0)}，漏掉了实际损失的 ${joules(dEk)}。`,
    hints: buildHints(
      '碰后粘在一起属于完全非弹性碰撞。',
      '先用动量守恒求共同速度，再分别计算碰撞前后的总动能。',
      '$m_Av_0=(m_A+m_B)v$，动能损失 $\\Delta E_k=\\frac{1}{2}m_Av_0^2-\\frac{1}{2}(m_A+m_B)v^2$。',
    ),
    solutionSteps: [
      `碰撞过程动量守恒 $${formatNumber(mA)}\\times${formatNumber(v0)}=(${formatNumber(mA)}+${formatNumber(mB)})v$，解得共同速度 $v=${formatNumber(v)}\\,\\mathrm{m/s}$。`,
      `碰撞前总动能 $E_{k0}=\\frac{1}{2}\\times${formatNumber(mA)}\\times${formatNumber(v0)}^2=${formatNumber(ek0)}\\,\\mathrm{J}$。`,
      `碰撞后总动能 $E_{k1}=\\frac{1}{2}\\times(${formatNumber(mA)}+${formatNumber(mB)})\\times${formatNumber(v)}^2=${formatNumber(ek1)}\\,\\mathrm{J}$。`,
      `动能损失 $\\Delta E_k=${formatNumber(ek0)}-${formatNumber(ek1)}=${formatNumber(dEk)}\\,\\mathrm{J}$，动量守恒但动能不守恒。`,
      `所以选 ${correctOptionId}。`,
    ],
  };
}

export function generateT07Variant(seed: number, now: Date = new Date()): VariantSnapshot {
  assertValidSeed(seed);
  const next = createRandomStream(seed);
  const originalStem = findQuestionById(TEMPLATE_ID)?.stem ?? '';

  for (let attempt = 0; attempt < MAX_CANDIDATES; attempt += 1) {
    const mA = pick(next, MASSES);
    const mB = pick(next, MASSES);
    const v0 = pick(next, SPEEDS);
    if ((mA * v0) % (mA + mB) !== 0) {
      continue;
    }
    const v = (mA * v0) / (mA + mB);
    const ek0 = 0.5 * mA * v0 * v0;
    const ek1 = 0.5 * (mA + mB) * v * v;
    const dEk = ek0 - ek1;
    if (dEk <= 0) {
      continue;
    }
    const draw: Draw = { mA, mB, v0, v, ek0, ek1, dEk };
    const options = assignOptions(next, [
      { text: pairText(v, dEk), role: 'correct' },
      { text: pairText(v, 0), role: 'typical' },
      { text: pairText(v0, 0), role: 'distractor' },
      { text: pairText(v, ek0), role: 'distractor' },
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
      params: { mA, mB, v0, v, ek0, ek1, dEk },
    });
  }

  throw new Error(`T07 变式在 ${MAX_CANDIDATES} 组候选参数内没能同时满足整除与动能损失约束。`);
}