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
  pick,
  toSnapshot,
} from './primitives';

/**
 * T12「热力学第一定律」的数值参数化 + 符号组合变式。
 * 组合空间 = 吸/放热 × 气体对外做功/外界对气体做功 × 热量与功的数值，
 * 严格采用原题符号约定 $\Delta U=Q-W$（吸热 Q 为正、气体对外做功 W 为正）。
 * 约束 $|Q|\neq|W|$ 保证 $\Delta U\neq0$；结果正写「增加」、负写「减少」。
 * 典型误选：做功符号用反，误用 $\Delta U=Q+W$，按其真实方向与绝对值生成；
 * 干扰项为正确值与误选值各自的方向反转。
 */

const HEATS = [100, 200, 300, 400, 500, 600, 800] as const;

const TEMPLATE_ID = 'T12';

interface Draw {
  readonly qAbs: number;
  readonly wAbs: number;
  readonly absorb: boolean;
  readonly gasDoesWork: boolean;
  readonly qIn: number;
  readonly wOut: number;
  readonly dU: number;
  readonly trend: '增加' | '减少';
  readonly mag: number;
  readonly dUWrong: number;
  readonly trendW: '增加' | '减少';
  readonly magW: number;
}

function changeText(trend: string, energy: number): string {
  return `${trend} ${joules(energy)}`;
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
  const { qAbs, wAbs, absorb, gasDoesWork, qIn, wOut, dU, trend, mag } = draw;
  const heatText = absorb ? '从外界吸收' : '向外界放出';
  const workText = gasDoesWork ? '气体对外界做功' : '外界对气体做功';
  const heatEffect = absorb ? '气体吸热使内能倾向于增加' : '气体放热使内能倾向于减少';
  const workEffect = gasDoesWork ? '气体对外做功使内能倾向于减少' : '外界对气体做功使内能倾向于增加';
  return {
    stem:
      `一定质量的理想气体${heatText} ${joules(qAbs)} 的热量，同时${workText} ${joules(wAbs)}。` +
      '该过程中气体内能的变化量为：',
    typicalErrorNote:
      '做功的符号用反，误用 $\\Delta U=Q+W$：' +
      (gasDoesWork
        ? '气体对外界做功本应使内能减少，却被当成增加。'
        : '外界对气体做功本应使内能增加，却被当成减少。'),
    hints: buildHints(
      '先统一“吸热、放热、气体对外做功、外界对气体做功”的符号约定。',
      `${heatEffect}，${workEffect}。`,
      '按气体吸热为正、气体对外做功为正的约定，$\\Delta U=Q-W$。',
    ),
    solutionSteps: [
      '采用符号约定：气体吸热 $Q>0$，气体对外做功 $W>0$。',
      `本题${absorb ? '吸热' : '放热'}，$Q=${formatNumber(qIn)}\\,\\mathrm{J}$；${workText}，$W=${formatNumber(wOut)}\\,\\mathrm{J}$。`,
      `热力学第一定律 $\\Delta U=Q-W=${formatNumber(qIn)}-(${formatNumber(wOut)})=${formatNumber(dU)}\\,\\mathrm{J}$。`,
      `因此气体内能${trend} ${joules(mag)}，所以选 ${correctOptionId}。`,
    ],
  };
}

export function generateT12Variant(seed: number, now: Date = new Date()): VariantSnapshot {
  assertValidSeed(seed);
  const next = createRandomStream(seed);
  const originalStem = findQuestionById(TEMPLATE_ID)?.stem ?? '';

  for (let attempt = 0; attempt < MAX_CANDIDATES; attempt += 1) {
    const qAbs = pick(next, HEATS);
    const wAbs = pick(next, HEATS);
    if (qAbs === wAbs) {
      continue;
    }
    const absorb = pick(next, [true, false] as const);
    const gasDoesWork = pick(next, [true, false] as const);
    const qIn = absorb ? qAbs : -qAbs;
    const wOut = gasDoesWork ? wAbs : -wAbs;
    const dU = qIn - wOut;
    const trend = dU > 0 ? '增加' : '减少';
    const mag = Math.abs(dU);
    // 典型误选：做功符号用反，误用 ΔU=Q+W。|Q|≠|W| 保证 dUWrong≠0 且与 dU 的绝对值不同。
    const dUWrong = qIn + wOut;
    const trendW = dUWrong > 0 ? '增加' : '减少';
    const magW = Math.abs(dUWrong);
    const draw: Draw = { qAbs, wAbs, absorb, gasDoesWork, qIn, wOut, dU, trend, mag, dUWrong, trendW, magW };
    const flipped = trend === '增加' ? '减少' : '增加';
    const flippedW = trendW === '增加' ? '减少' : '增加';
    const options = assignOptions(next, [
      { text: changeText(trend, mag), role: 'correct' },
      { text: changeText(trendW, magW), role: 'typical' },
      { text: changeText(flipped, mag), role: 'distractor' },
      { text: changeText(flippedW, magW), role: 'distractor' },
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
      params: {
        qAbs,
        wAbs,
        heat: absorb ? '吸热' : '放热',
        work: gasDoesWork ? '气体对外界做功' : '外界对气体做功',
        qIn,
        wOut,
        dU,
        trend,
        mag,
        dUWrong,
        trendW,
        magW,
      },
    });
  }

  throw new Error(`T12 变式在 ${MAX_CANDIDATES} 组候选参数内没能同时满足符号约定与选项唯一性约束。`);
}