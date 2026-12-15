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
  metresPerSecond,
  newtonSeconds,
  newtons,
  pick,
  seconds,
  toSnapshot,
} from './primitives';

/**
 * T15「反弹冲量」的数值参数化变式。
 * 规定初速度方向为正，$p_1=mv_1$、$p_2=-mv_2$、$\Delta p=-m(v_1+v_2)$，
 * 平均作用力大小 $F=m(v_1+v_2)/\Delta t$，方向与初速度相反；约束 $v_1>v_2>0$ 贴合碰撞能量不增。
 * 典型误选漏掉反弹负号 $F'=m(v_1-v_2)/\Delta t$；干扰项把两个大小配「方向与初速度相同」。
 */

const MASSES = [0.1, 0.2, 0.5, 1] as const;
const INIT_SPEEDS = [6, 8, 10, 12] as const;
const REBOUND_SPEEDS = [2, 4, 6, 8] as const;
const CONTACT_TIMES = [0.1, 0.2, 0.5] as const;

const TEMPLATE_ID = 'T15';

interface Draw {
  readonly m: number;
  readonly v1: number;
  readonly v2: number;
  readonly dt: number;
  readonly p1: number;
  readonly p2: number;
  readonly dp: number;
  readonly F: number;
  readonly fWrong: number;
}

function forceText(magnitude: number, direction: '相反' | '相同'): string {
  return `${newtons(magnitude)}，方向与初速度${direction}`;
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
  const { m, v1, v2, dt, p1, p2, dp, F } = draw;
  return {
    stem:
      `质量为 ${kilograms(m)} 的小球以 ${metresPerSecond(v1)} 的速度水平撞向墙壁，又以 ${metresPerSecond(v2)} 的速度水平反弹，` +
      `与墙壁接触时间为 ${seconds(dt)}。规定初速度方向为正方向，接触过程中墙壁对小球的平均作用力为：`,
    typicalErrorNote:
      '漏掉反弹后速度为负，用 $m(v_1-v_2)$ 代替 $m(v_1+v_2)$ 计算动量变化。',
    hints: buildHints(
      '动量与冲量都是矢量，必须先规定正方向再代入符号。',
      '反弹后速度与正方向相反，末动量应带负号，再求动量变化。',
      '$I=\\Delta p=p_2-p_1$，$\\bar{F}=\\frac{\\Delta p}{\\Delta t}$。',
    ),
    solutionSteps: [
      `规定初速度方向为正，初动量 $p_1=mv_1=${formatNumber(m)}\\times${formatNumber(v1)}=${formatNumber(p1)}\\,\\mathrm{kg\\cdot m/s}$。`,
      `反弹后速度为负，末动量 $p_2=-mv_2=-${formatNumber(m)}\\times${formatNumber(v2)}=${formatNumber(p2)}\\,\\mathrm{kg\\cdot m/s}$。`,
      `由动量定理 $I=p_2-p_1=${formatNumber(p2)}-${formatNumber(p1)}$，即 ${newtonSeconds(dp)}。`,
      `平均作用力 $\\bar{F}=\\frac{I}{\\Delta t}=\\frac{${formatNumber(dp)}}{${formatNumber(dt)}}=${formatNumber(-F)}\\,\\mathrm{N}$，大小为 ${newtons(F)}，方向与初速度相反。`,
      `所以选 ${correctOptionId}。`,
    ],
  };
}

export function generateT15Variant(seed: number, now: Date = new Date()): VariantSnapshot {
  assertValidSeed(seed);
  const next = createRandomStream(seed);
  const originalStem = findQuestionById(TEMPLATE_ID)?.stem ?? '';

  for (let attempt = 0; attempt < MAX_CANDIDATES; attempt += 1) {
    const m = pick(next, MASSES);
    const v1 = pick(next, INIT_SPEEDS);
    const v2 = pick(next, REBOUND_SPEEDS);
    const dt = pick(next, CONTACT_TIMES);
    if (v2 >= v1) {
      continue;
    }
    const p1 = m * v1;
    const p2 = -m * v2;
    const dp = p2 - p1;
    const F = (m * (v1 + v2)) / dt;
    const fWrong = (m * (v1 - v2)) / dt;
    if (![p1, p2, dp, F, fWrong].every(isTwoDecimalValue)) {
      continue;
    }
    // 校验通过后吸附到精确两位小数，消除浮点噪声，参数与选项文本完全一致。
    const snap = (value: number): number => Math.round(value * 100) / 100;
    const draw: Draw = {
      m, v1, v2, dt,
      p1: snap(p1), p2: snap(p2), dp: snap(dp), F: snap(F), fWrong: snap(fWrong),
    };
    const options = assignOptions(next, [
      { text: forceText(F, '相反'), role: 'correct' },
      { text: forceText(fWrong, '相反'), role: 'typical' },
      { text: forceText(F, '相同'), role: 'distractor' },
      { text: forceText(fWrong, '相同'), role: 'distractor' },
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

  throw new Error(`T15 变式在 ${MAX_CANDIDATES} 组候选参数内没能同时满足反弹约束与选项唯一性。`);
}