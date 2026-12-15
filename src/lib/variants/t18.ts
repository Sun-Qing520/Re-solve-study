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
  pick,
  seconds,
  squareMetres,
  tesla,
  toSnapshot,
  volts,
} from './primitives';

/**
 * T18「法拉第电磁感应定律」的数值参数化变式。
 * $E=nS\Delta B/\Delta t$，支持磁感应强度均匀增大与均匀减小两种方向。
 * 约束 $\Delta B=|B_2-B_1|>0$ 且 $\Delta B\neq B_1$、$\Delta B\neq B_2$，
 * 保证误用 $B_1$ 或 $B_2$ 代替 $\Delta B$ 的干扰项不与正确答案重合。
 * 典型误选漏乘匝数 $E_{单}=S\Delta B/\Delta t$；干扰项为 $nSB_2/\Delta t$ 与 $nSB_1/\Delta t$。
 */

const TURNS = [20, 50, 100, 200, 250] as const;
const AREAS = [0.01, 0.02, 0.05, 0.1] as const;
const TIMES = [0.1, 0.2, 0.5] as const;
const INIT_FIELDS = [0.2, 0.4, 0.5, 0.8] as const;
const FIELD_CHANGES = [0.2, 0.4, 0.6] as const;

const TEMPLATE_ID = 'T18';

interface Draw {
  readonly n: number;
  readonly S: number;
  readonly dt: number;
  readonly B1: number;
  readonly B2: number;
  readonly dB: number;
  readonly dir: 'up' | 'down';
  readonly E: number;
  readonly eSingle: number;
  readonly eB2: number;
  readonly eB1: number;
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
  const { n, S, dt, B1, B2, dB, dir, E, eSingle } = draw;
  const dirWord = dir === 'up' ? '增大' : '减小';
  const rate = dB / dt;
  return {
    stem:
      `匝数为 $${String(n)}$、面积为 ${squareMetres(S)} 的线圈垂直置于匀强磁场中。在 ${seconds(dt)} 内，` +
      `磁感应强度由 ${tesla(B1)} 均匀${dirWord}到 ${tesla(B2)}。线圈中感应电动势的大小为：`,
    typicalErrorNote:
      '漏乘线圈匝数，把单匝电动势当成总电动势。',
    hints: buildHints(
      '感应电动势取决于磁通量的变化率，而不是磁通量本身的大小。',
      '先求磁感应强度的变化量与变化率，再乘以面积和匝数。',
      '$E=n\\frac{\\Delta\\Phi}{\\Delta t}=nS\\frac{\\Delta B}{\\Delta t}$。',
    ),
    solutionSteps: [
      `磁感应强度变化量 $\\Delta B=|${formatNumber(B2)}-${formatNumber(B1)}|$，即 ${tesla(dB)}，变化率 $\\frac{\\Delta B}{\\Delta t}=\\frac{${formatNumber(dB)}}{${formatNumber(dt)}}=${formatNumber(rate)}\\,\\mathrm{T/s}$。`,
      `单匝磁通量变化率 $\\frac{\\Delta\\Phi}{\\Delta t}=S\\frac{\\Delta B}{\\Delta t}=${formatNumber(S)}\\times${formatNumber(rate)}=${formatNumber(eSingle)}\\,\\mathrm{Wb/s}$。`,
      `$n=${String(n)}$ 匝的总电动势 $E=n\\frac{\\Delta\\Phi}{\\Delta t}=${String(n)}\\times${formatNumber(eSingle)}=${formatNumber(E)}\\,\\mathrm{V}$。`,
      `所以选 ${correctOptionId}。`,
    ],
  };
}

export function generateT18Variant(seed: number, now: Date = new Date()): VariantSnapshot {
  assertValidSeed(seed);
  const next = createRandomStream(seed);
  const originalStem = findQuestionById(TEMPLATE_ID)?.stem ?? '';

  for (let attempt = 0; attempt < MAX_CANDIDATES; attempt += 1) {
    const n = pick(next, TURNS);
    const S = pick(next, AREAS);
    const dt = pick(next, TIMES);
    const B1 = pick(next, INIT_FIELDS);
    const dB = pick(next, FIELD_CHANGES);
    const dir = pick(next, ['up', 'down'] as const);
    const B2 = dir === 'up' ? B1 + dB : B1 - dB;
    if (B2 <= 0 || dB === B1 || dB === B2) {
      continue;
    }
    const E = (n * S * dB) / dt;
    const eSingle = (S * dB) / dt;
    const eB2 = (n * S * B2) / dt;
    const eB1 = (n * S * B1) / dt;
    if (![E, eSingle, eB2, eB1].every(isTwoDecimalValue)) {
      continue;
    }
    // 校验通过后吸附到精确两位小数，消除浮点噪声，参数与选项文本完全一致。
    const snap = (value: number): number => Math.round(value * 100) / 100;
    const draw: Draw = {
      n, S, dt, B1, B2, dB, dir,
      E: snap(E), eSingle: snap(eSingle), eB2: snap(eB2), eB1: snap(eB1),
    };
    const options = assignOptions(next, [
      { text: volts(E), role: 'correct' },
      { text: volts(eSingle), role: 'typical' },
      { text: volts(eB2), role: 'distractor' },
      { text: volts(eB1), role: 'distractor' },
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

  throw new Error(`T18 变式在 ${MAX_CANDIDATES} 组候选参数内没能同时满足磁通变化与选项唯一性约束。`);
}