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
  metres,
  pick,
  rangeInt,
  toSnapshot,
} from './primitives';

/**
 * T04「粗糙斜面」的数值参数化变式。
 * 斜面只取勾股三角形 3-4-5 与 5-12-13（含整数倍比），sin/cos 用分数精确给出，
 * 高度 h、斜面长 L、$\cos\theta\cdot L$ 全为整数，能量各项都是精确有限小数。
 * 约束 $\sin\theta-\mu\cos\theta\geq0.1$：保证物体能由静止下滑且末动能留有裕度。
 * 正确末动能 $E_k=mgh-\mu mg\cos\theta\cdot L$；典型误选忽略摩擦直接取 mgh。
 */

const TRIANGLES = [
  { opp: 3, adj: 4, hyp: 5 },
  { opp: 5, adj: 12, hyp: 13 },
] as const;
const MASSES = [1, 2, 4, 5] as const;
const FRICTIONS = [0.1, 0.2, 0.25, 0.3, 0.4, 0.5] as const;
const G = 10;
/** 下滑裕度：sinθ − μcosθ 至少留 0.1，避免贴着临界条件出题。 */
const SLIDE_MARGIN = 0.1;

const TEMPLATE_ID = 'T04';

interface Draw {
  readonly m: number;
  readonly mu: number;
  readonly opp: number;
  readonly adj: number;
  readonly hyp: number;
  readonly scale: number;
  readonly h: number;
  readonly L: number;
  readonly base: number;
  readonly mgh: number;
  readonly wf: number;
  readonly ek: number;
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
  const { m, mu, opp, adj, hyp, h, L, base, mgh, wf, ek } = draw;
  return {
    stem:
      `质量为 ${kilograms(m)} 的物体由静止沿粗糙斜面下滑。斜面长 ${metres(L)}、高度为 ${metres(h)}，` +
      `斜面倾角满足 $\\sin\\theta=\\frac{${String(opp)}}{${String(hyp)}}$、$\\cos\\theta=\\frac{${String(adj)}}{${String(hyp)}}$，` +
      `动摩擦因数为 $${formatNumber(mu)}$。物体到达斜面底端时的动能为：`,
    typicalErrorNote:
      `忽略摩擦力做功，把重力势能减少量 ${joules(mgh)} 全部当成末动能，` +
      `会漏掉克服摩擦消耗的 ${joules(wf)}。`,
    hints: buildHints(
      '斜面粗糙，除重力外还有摩擦力做功，机械能不守恒。',
      '分别计算重力势能减少量和克服摩擦力做功，再使用动能定理。',
      '$E_k=mgh-\\mu mg\\cos\\theta\\cdot L$。',
    ),
    solutionSteps: [
      `斜面高 $h=${formatNumber(h)}\\,\\mathrm{m}$、长 $L=${formatNumber(L)}\\,\\mathrm{m}$，$\\cos\\theta\\cdot L=\\frac{${String(adj)}}{${String(hyp)}}\\times${formatNumber(L)}=${formatNumber(base)}\\,\\mathrm{m}$。`,
      `因为 $\\sin\\theta-\\mu\\cos\\theta=\\frac{${String(opp)}-${formatNumber(mu)}\\times${String(adj)}}{${String(hyp)}}>0$，物体能由静止开始下滑。`,
      `重力势能减少量 $mgh=${formatNumber(m)}\\times${String(G)}\\times${formatNumber(h)}=${formatNumber(mgh)}\\,\\mathrm{J}$。`,
      `克服摩擦力做功 $W_f=\\mu mg\\cos\\theta\\cdot L=${formatNumber(mu)}\\times${formatNumber(m)}\\times${String(G)}\\times${formatNumber(base)}=${formatNumber(wf)}\\,\\mathrm{J}$。`,
      `物体由静止下滑，由动能定理 $E_k=mgh-W_f=${formatNumber(mgh)}-${formatNumber(wf)}=${formatNumber(ek)}\\,\\mathrm{J}$，所以选 ${correctOptionId}。`,
    ],
  };
}

export function generateT04Variant(seed: number, now: Date = new Date()): VariantSnapshot {
  assertValidSeed(seed);
  const next = createRandomStream(seed);
  const originalStem = findQuestionById(TEMPLATE_ID)?.stem ?? '';

  for (let attempt = 0; attempt < MAX_CANDIDATES; attempt += 1) {
    const triangle = pick(next, TRIANGLES);
    const scale = rangeInt(next, 1, 2);
    const m = pick(next, MASSES);
    const mu = pick(next, FRICTIONS);
    const { opp, adj, hyp } = triangle;
    if (opp - mu * adj < SLIDE_MARGIN * hyp) {
      continue;
    }
    const h = opp * scale;
    const L = hyp * scale;
    const base = adj * scale;
    const mgh = m * G * h;
    const wf = mu * m * G * base;
    const ek = mgh - wf;
    // ek===wf 时正确项与干扰项数值重合，换一组参数。
    if (ek <= 0 || ek === wf) {
      continue;
    }
    const draw: Draw = { m, mu, opp, adj, hyp, scale, h, L, base, mgh, wf, ek };
    const options = assignOptions(next, [
      { text: joules(ek), role: 'correct' },
      { text: joules(mgh), role: 'typical' },
      { text: joules(wf), role: 'distractor' },
      { text: joules(mgh + wf), role: 'distractor' },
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
      params: { m, mu, opp, adj, hyp, scale, h, L, base, mgh, wf, ek, g: G },
    });
  }

  throw new Error(`T04 变式在 ${MAX_CANDIDATES} 组候选参数内没能同时满足下滑条件与选项唯一性约束。`);
}