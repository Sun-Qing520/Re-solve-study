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
  pairMetres,
  pick,
  rangeInt,
  secondRange,
  seconds,
  toSnapshot,
} from './primitives';

/**
 * T01「减速后反向」的数值参数化变式。
 * 约束：$v_0>0$、$a<0$；停车时刻 $t_0=v_0/|a|$ 必须落在询问区间内，即 $t_0<T<2t_0$，
 * 这样质点确实已经反向，但总位移仍沿初始正方向。
 * 位移取 $x=v_0T+\frac{1}{2}aT^2$，路程分段累加：停车前 $\frac{v_0^2}{2|a|}$、反向阶段 $\frac{1}{2}|a|(T-t_0)^2$。
 */

/**
 * 减速度取 0.5 的整数倍、停车时间取整数：v0、位移与路程都是 0.25 的整数倍，
 * 二进制下精确表示，两位小数格式天然统一，无浮点误差。
 */
const DECELERATIONS = [1, 2, 2.5, 3, 4, 5] as const;
const STOP_TIMES = [3, 4, 5, 6, 7, 8] as const;

const TEMPLATE_ID = 'T01';

interface Draw {
  readonly v0: number;
  readonly deceleration: number;
  readonly T: number;
  readonly t0: number;
  readonly back: number;
  readonly x: number;
  readonly s1: number;
  readonly s2: number;
  readonly s: number;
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
  const { v0, deceleration, T, t0, back, x, s1, s2, s } = draw;
  const endVelocity = v0 - deceleration * T;
  return {
    stem:
      `质点沿 $x$ 轴正方向以 ${metresPerSecond(v0)} 的初速度出发，加速度恒为 ${metresPerSecondSquared(-deceleration)}。` +
      `则 $0\\sim${String(T)}\\,\\mathrm{s}$ 内，质点的位移大小与路程分别为：`,
    typicalErrorNote:
      `质点在第 ${seconds(t0)} 末已经反向，把位移大小 ${metres(x)} 直接当成路程，` +
      `会漏掉反向阶段多走的 ${metres(s2)}。`,
    hints: buildHints(
      `先判断 $0\\sim${String(T)}\\,\\mathrm{s}$ 内速度有没有减为零：位移只看初末位置，路程要按运动方向分段累加。`,
      `先求出速度减为零的时刻，再把整段时间拆成反向运动前后两段分别处理。`,
      `减速段路程 $s_1=\\frac{v_0^2}{2|a|}$，反向段路程 $s_2=\\frac{1}{2}|a|(T-t_0)^2$，位移用 $x=v_0T+\\frac{1}{2}aT^2$。`,
    ),
    solutionSteps: [
      `速度减为零的时刻 $t_0=\\frac{v_0}{|a|}=\\frac{${formatNumber(v0)}}{${formatNumber(deceleration)}}=${formatNumber(t0)}\\,\\mathrm{s}$，小于 $T=${formatNumber(T)}\\,\\mathrm{s}$。`,
      `因此第 ${secondRange(t0, T)} 质点反向运动，末速度 $v=v_0+aT=${formatNumber(v0)}-${formatNumber(deceleration)}\\times${formatNumber(T)}=${formatNumber(endVelocity)}\\,\\mathrm{m/s}$。`,
      `位移 $x=v_0T+\\frac{1}{2}aT^2=${formatNumber(v0)}\\times${formatNumber(T)}-\\frac{1}{2}\\times${formatNumber(deceleration)}\\times${formatNumber(T)}^2=${formatNumber(x)}\\,\\mathrm{m}$，仍沿 $x$ 轴正方向。`,
      `停车前路程 $s_1=\\frac{v_0^2}{2|a|}=\\frac{${formatNumber(v0)}^2}{2\\times${formatNumber(deceleration)}}=${formatNumber(s1)}\\,\\mathrm{m}$，反向阶段（$${formatNumber(back)}\\,\\mathrm{s}$）路程 $s_2=\\frac{1}{2}|a|(T-t_0)^2=\\frac{1}{2}\\times${formatNumber(deceleration)}\\times${formatNumber(back)}^2=${formatNumber(s2)}\\,\\mathrm{m}$。`,
      `总路程 $s=s_1+s_2=${formatNumber(s1)}+${formatNumber(s2)}=${formatNumber(s)}\\,\\mathrm{m}$，位移大小为 $${formatNumber(x)}\\,\\mathrm{m}$，所以选 ${correctOptionId}。`,
    ],
  };
}

export function generateT01Variant(seed: number, now: Date = new Date()): VariantSnapshot {
  assertValidSeed(seed);
  const next = createRandomStream(seed);
  const originalStem = findQuestionById(TEMPLATE_ID)?.stem ?? '';

  for (let attempt = 0; attempt < MAX_CANDIDATES; attempt += 1) {
    const deceleration = pick(next, DECELERATIONS);
    const t0 = pick(next, STOP_TIMES);
    const back = rangeInt(next, 1, t0 - 1);
    const T = t0 + back;
    const v0 = deceleration * t0;
    const draw: Draw = {
      v0,
      deceleration,
      T,
      t0,
      back,
      x: v0 * T - 0.5 * deceleration * T * T,
      s1: (v0 * v0) / (2 * deceleration),
      s2: 0.5 * deceleration * back * back,
      s: 0,
    };
    const s = draw.s1 + draw.s2;
    const options = assignOptions(next, [
      { text: pairMetres(draw.x, s), role: 'correct' },
      { text: pairMetres(draw.x, draw.x), role: 'typical' },
      { text: pairMetres(s, draw.x), role: 'distractor' },
      { text: pairMetres(draw.x, draw.s1), role: 'distractor' },
    ]);
    if (!options) {
      continue;
    }
    const texts = buildTexts({ ...draw, s }, options.correctOptionId);
    if (texts.stem === originalStem) {
      continue;
    }

    return toSnapshot(TEMPLATE_ID, 'numeric_parameterized', seed, now, {
      ...texts,
      options,
      params: {
        v0,
        a: -deceleration,
        T,
        t0,
        x: draw.x,
        s,
        s1: draw.s1,
        s2: draw.s2,
      },
    });
  }

  throw new Error(`T01 变式在 ${MAX_CANDIDATES} 组候选参数内没能同时满足位移、路程与选项唯一性要求。`);
}
