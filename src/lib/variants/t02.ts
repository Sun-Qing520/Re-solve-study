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
  metres,
  metresPerSecond,
  metresPerSecondSquared,
  pick,
  rangeInt,
  secondRange,
  seconds,
  toSnapshot,
} from './primitives';

/**
 * T02「汽车刹车」的数值参数化变式。
 * 约束：$v_0$、减速度大小 $a$、询问时间 $T$ 全为正，实际停车时间 $t_0=v_0/a$，
 * 并且 $t_0<T<2t_0$——保证直接代入 $T$ 会得到一个偏小的错误位移（对应停车后不存在的反向运动）。
 * 正确位移 $x=\frac{v_0^2}{2a}$，典型误算 $\text{naive}=v_0T-\frac{1}{2}aT^2$。
 */

/** 减速度取 0.5 的整数倍、停车时间取整数：所有位移与干扰项都是 0.25 的整数倍，精确无浮点误差。 */
const DECELERATIONS = [2, 2.5, 4, 5, 6] as const;
const STOP_TIMES = [3, 4, 5, 6, 7, 8] as const;

const TEMPLATE_ID = 'T02';

interface Case {
  readonly v0: number;
  readonly a: number;
  readonly T: number;
  readonly t0: number;
  readonly x: number;
  readonly naive: number;
}

function buildTexts(
  data: Case,
  correctOptionId: string,
): {
  stem: string;
  typicalErrorNote: string;
  hints: [QuestionHint, QuestionHint, QuestionHint];
  solutionSteps: string[];
} {
  const { v0, a, T, t0, x, naive } = data;
  return {
    stem:
      `一辆汽车以 ${metresPerSecond(v0)} 的速度行驶，刹车后以大小为 ${metresPerSecondSquared(a)} 的加速度做匀减速运动，直至停止。` +
      `刹车后 ${seconds(T)} 内汽车的位移为：`,
    typicalErrorNote:
      `汽车在第 ${seconds(t0)} 末已经停下，直接把 ${seconds(T)} 代入匀变速位移公式，` +
      `会得到偏小的 ${metres(naive)}。`,
    hints: buildHints(
      `刹车问题要先算实际停车时间，不能默认汽车在整个询问时间内一直在运动。`,
      `把题目给出的时间与停车时间比较：汽车停下以后位移不再增加。`,
      `停车时间 $t_0=\\frac{v_0}{a}$，刹车总位移 $x=\\frac{v_0^2}{2a}$。`,
    ),
    solutionSteps: [
      `汽车实际停车时间 $t_0=\\frac{v_0}{a}=\\frac{${formatNumber(v0)}}{${formatNumber(a)}}=${formatNumber(t0)}\\,\\mathrm{s}$。`,
      `因为 $${formatNumber(t0)}\\,\\mathrm{s}<${formatNumber(T)}\\,\\mathrm{s}$，第 ${secondRange(t0, T)} 汽车保持静止。`,
      `刹车位移 $x=\\frac{v_0^2}{2a}=\\frac{${formatNumber(v0)}^2}{2\\times${formatNumber(a)}}=${formatNumber(x)}\\,\\mathrm{m}$。`,
      `若直接把 $t=${formatNumber(T)}\\,\\mathrm{s}$ 代入 $x=v_0t-\\frac{1}{2}at^2$，会得到 ${metres(naive)}，它对应了停车后并不存在的反向运动。`,
      `停车后位移不会减小，正确结果是 ${metres(x)}，所以选 ${correctOptionId}。`,
    ],
  };
}

export function generateT02Variant(seed: number, now: Date = new Date()): VariantSnapshot {
  assertValidSeed(seed);
  const next = createRandomStream(seed);
  const originalStem = findQuestionById(TEMPLATE_ID)?.stem ?? '';

  for (let attempt = 0; attempt < MAX_CANDIDATES; attempt += 1) {
    const a = pick(next, DECELERATIONS);
    const t0 = pick(next, STOP_TIMES);
    const extra = rangeInt(next, 1, t0 - 1);
    const T = t0 + extra;
    const v0 = a * t0;
    const x = 0.5 * a * t0 * t0;
    const naive = v0 * T - 0.5 * a * T * T;
    const options = assignOptions(next, [
      { text: metres(x), role: 'correct' },
      { text: metres(naive), role: 'typical' },
      { text: metres(0.5 * v0 * T), role: 'distractor' },
      { text: metres(0.5 * a * T * T), role: 'distractor' },
    ]);
    if (!options) {
      continue;
    }
    const texts = buildTexts({ v0, a, T, t0, x, naive }, options.correctOptionId);
    if (texts.stem === originalStem) {
      continue;
    }

    return toSnapshot(TEMPLATE_ID, 'numeric_parameterized', seed, now, {
      ...texts,
      options,
      params: { v0, a, T, t0, x, naive },
    });
  }

  throw new Error(`T02 变式在 ${MAX_CANDIDATES} 组候选参数内没能同时满足停车时间与位移约束。`);
}
