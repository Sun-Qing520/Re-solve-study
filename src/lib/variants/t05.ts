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
  kilograms,
  metres,
  metresPerSecond,
  newtons,
  pick,
  toSnapshot,
} from './primitives';

/**
 * T05「凸桥最高点」的数值参数化变式。
 * 向心力 $F_c=mv^2/R$ 只取整数值，且限制在 $0.2mg\leq F_c\leq0.8mg$：
 * 汽车不飞离桥面（$N=mg-F_c>0$），数值也不贴边。
 * 正确支持力 $N=mg-F_c$；典型误选把向心力方向写反得 $mg+F_c$，
 * 干扰项为 mg 与 $F_c$ 本身；$F_c=mg/2$ 时干扰项与正确项重合，直接排除。
 */

const MASSES = [500, 800, 1000, 1200, 1500, 2000] as const;
const SPEEDS = [4, 5, 6, 8, 10, 12, 15, 20] as const;
const RADII = [10, 20, 25, 40, 50, 80, 100, 125, 200] as const;
const G = 10;

const TEMPLATE_ID = 'T05';

interface Draw {
  readonly m: number;
  readonly v: number;
  readonly R: number;
  readonly mg: number;
  readonly fc: number;
  readonly n: number;
  readonly nWrong: number;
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
  const { m, v, R, mg, fc, n, nWrong } = draw;
  return {
    stem:
      `质量为 ${kilograms(m)} 的汽车以 ${metresPerSecond(v)} 的速度通过半径为 ${metres(R)} 的圆弧形凸桥最高点。` +
      '桥面对汽车的支持力为：',
    typicalErrorNote:
      `把最高点向心力方向写反，误用 $N-mg=mv^2/R$，会得到偏大的 ${newtons(nWrong)}。`,
    hints: buildHints(
      '凸桥最高点的圆心在汽车下方。',
      '向心加速度在最高点竖直向下，因此重力与支持力的合力方向向下。',
      '$mg-N=mv^2/R$，所以 $N=mg-mv^2/R$。',
    ),
    solutionSteps: [
      '汽车在最高点时，向心加速度指向圆心，即竖直向下。',
      '取竖直向下为正方向 $mg-N=\\frac{mv^2}{R}$。',
      `向心力大小 $\\frac{mv^2}{R}=\\frac{${formatNumber(m)}\\times${formatNumber(v)}^2}{${formatNumber(R)}}=${formatNumber(fc)}\\,\\mathrm{N}$。`,
      `支持力 $N=mg-\\frac{mv^2}{R}=${formatNumber(mg)}-${formatNumber(fc)}=${formatNumber(n)}\\,\\mathrm{N}$，汽车仍与桥面接触。`,
      `所以选 ${correctOptionId}。`,
    ],
  };
}

export function generateT05Variant(seed: number, now: Date = new Date()): VariantSnapshot {
  assertValidSeed(seed);
  const next = createRandomStream(seed);
  const originalStem = findQuestionById(TEMPLATE_ID)?.stem ?? '';

  for (let attempt = 0; attempt < MAX_CANDIDATES; attempt += 1) {
    const m = pick(next, MASSES);
    const v = pick(next, SPEEDS);
    const R = pick(next, RADII);
    const mg = m * G;
    const fc = (m * v * v) / R;
    if (!Number.isInteger(fc) || fc < 0.2 * mg || fc > 0.8 * mg || fc === mg / 2) {
      continue;
    }
    const n = mg - fc;
    const nWrong = mg + fc;
    const draw: Draw = { m, v, R, mg, fc, n, nWrong };
    const options = assignOptions(next, [
      { text: newtons(n), role: 'correct' },
      { text: newtons(nWrong), role: 'typical' },
      { text: newtons(mg), role: 'distractor' },
      { text: newtons(fc), role: 'distractor' },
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
      params: { m, v, R, g: G, mg, fc, n, nWrong },
    });
  }

  throw new Error(`T05 变式在 ${MAX_CANDIDATES} 组候选参数内没能同时满足接触条件与选项唯一性约束。`);
}