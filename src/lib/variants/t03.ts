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
  metresPerSecondSquared,
  newtons,
  pick,
  toSnapshot,
} from './primitives';

/**
 * T03「斜向拉力」的数值参数化变式。
 * 角度只取勾股角 37°/53°（sin/cos 为 0.6/0.8），质量取 1/2/5/10、拉力取 5 的倍数，
 * 支持力 $N=mg-F\sin\theta$ 必为正，水平净力为正才能向右加速。
 * 正确加速度 $a=(F\cos\theta-\mu N)/m$；典型误选按 $N=mg$ 计算，
 * 干扰项分别对应忘记减摩擦与把支持力错写成 $mg+F\sin\theta$。
 */

const ANGLES = [
  { deg: 37, sin: 0.6, cos: 0.8 },
  { deg: 53, sin: 0.8, cos: 0.6 },
] as const;
const MASSES = [1, 2, 5, 10] as const;
const FORCES = [10, 15, 20, 25, 30, 40, 50] as const;
const FRICTIONS = [0.1, 0.2, 0.25, 0.3, 0.4, 0.5] as const;
const G = 10;

const TEMPLATE_ID = 'T03';

interface Draw {
  readonly m: number;
  readonly F: number;
  readonly deg: number;
  readonly sin: number;
  readonly cos: number;
  readonly mu: number;
  readonly fx: number;
  readonly fy: number;
  readonly N: number;
  readonly f: number;
  readonly a: number;
  readonly aWrong: number;
  readonly noFriction: number;
  readonly wrongN: number;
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
  const { m, F, deg, sin, cos, mu, fx, fy, N, f, a, aWrong } = draw;
  return {
    stem:
      `质量为 ${kilograms(m)} 的物体在水平面上向右滑动，受到大小为 ${newtons(F)}、` +
      `方向斜向右上方且与水平面成 $${String(deg)}^\\circ$ 角的拉力。` +
      `已知动摩擦因数为 $${formatNumber(mu)}$，$\\sin${String(deg)}^\\circ=${formatNumber(sin)}$，$\\cos${String(deg)}^\\circ=${formatNumber(cos)}$。` +
      '物体的加速度大小为：',
    typicalErrorNote:
      `忽略拉力的竖直分力，直接把支持力写成 $N=mg$，会算出偏小的 ${metresPerSecondSquared(aWrong)}。`,
    hints: buildHints(
      '斜向拉力同时具有水平分力和竖直分力，支持力不等于重力。',
      '先在竖直方向求支持力，再求滑动摩擦力，最后在水平方向使用牛顿第二定律。',
      '$N=mg-F\\sin\\theta$，$f=\\mu N$，$F\\cos\\theta-f=ma$。',
    ),
    solutionSteps: [
      `拉力的水平分力 $F_x=F\\cos${String(deg)}^\\circ=${formatNumber(F)}\\times${formatNumber(cos)}=${formatNumber(fx)}\\,\\mathrm{N}$。`,
      `拉力的竖直分力 $F_y=F\\sin${String(deg)}^\\circ=${formatNumber(F)}\\times${formatNumber(sin)}=${formatNumber(fy)}\\,\\mathrm{N}$。`,
      `竖直方向受力平衡 $N=mg-F_y=${formatNumber(m)}\\times${String(G)}-${formatNumber(fy)}=${formatNumber(N)}\\,\\mathrm{N}$，支持力小于重力。`,
      `滑动摩擦力 $f=\\mu N=${formatNumber(mu)}\\times${formatNumber(N)}=${formatNumber(f)}\\,\\mathrm{N}$。`,
      `水平方向由牛顿第二定律 $a=\\frac{F_x-f}{m}=\\frac{${formatNumber(fx)}-${formatNumber(f)}}{${formatNumber(m)}}=${formatNumber(a)}\\,\\mathrm{m/s^2}$。`,
      `所以选 ${correctOptionId}。`,
    ],
  };
}

export function generateT03Variant(seed: number, now: Date = new Date()): VariantSnapshot {
  assertValidSeed(seed);
  const next = createRandomStream(seed);
  const originalStem = findQuestionById(TEMPLATE_ID)?.stem ?? '';

  for (let attempt = 0; attempt < MAX_CANDIDATES; attempt += 1) {
    const angle = pick(next, ANGLES);
    const m = pick(next, MASSES);
    const F = pick(next, FORCES);
    const mu = pick(next, FRICTIONS);
    const fx = F * angle.cos;
    const fy = F * angle.sin;
    const N = m * G - fy;
    const f = mu * N;
    const a = (fx - f) / m;
    const aWrong = (fx - mu * m * G) / m;
    const noFriction = fx / m;
    const wrongN = (fx - mu * (m * G + fy)) / m;
    // wrongN>0 时四个值严格满足 wrongN<aWrong<a<noFriction，天然互不重复。
    if (N <= 0 || wrongN <= 0) {
      continue;
    }
    if (![a, aWrong, noFriction, wrongN].every(isTwoDecimalValue)) {
      continue;
    }
    const draw: Draw = { m, F, deg: angle.deg, sin: angle.sin, cos: angle.cos, mu, fx, fy, N, f, a, aWrong, noFriction, wrongN };
    const options = assignOptions(next, [
      { text: metresPerSecondSquared(a), role: 'correct' },
      { text: metresPerSecondSquared(aWrong), role: 'typical' },
      { text: metresPerSecondSquared(noFriction), role: 'distractor' },
      { text: metresPerSecondSquared(wrongN), role: 'distractor' },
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
      params: { m, F, theta: angle.deg, sin: angle.sin, cos: angle.cos, mu, fx, fy, N, f, a, aWrong, noFriction, wrongN, g: G },
    });
  }

  throw new Error(`T03 变式在 ${MAX_CANDIDATES} 组候选参数内没能同时满足离地、加速与选项唯一性约束。`);
}