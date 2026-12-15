import { findQuestionById } from '../../data/questions';
import type { QuestionHint } from '../../types/question';
import type { VariantSnapshot } from '../../types/variant';
import {
  MAX_CANDIDATES,
  assertValidSeed,
  assignOptions,
  buildHints,
  createRandomStream,
  electronVolts,
  formatNumber,
  isTwoDecimalValue,
  pick,
  toSnapshot,
  volts,
} from './primitives';

/**
 * T23「光电效应」的数值参数化变式。
 * $E_k=h\nu-W_0$，$U_c=E_k$（eV 数值相等）；约束 $E_\gamma>W_0>0$ 且 $E_k\neq W_0$。
 * 可附加「频率不变、光强增为 2 倍」情境（答案不变），强化最大初动能与光强无关。
 * 典型误选误用加法 $E_\gamma+W_0$；干扰项为 $W_0$ 与 $E_\gamma$。
 */

const PHOTON_ENERGIES = [3, 4, 5, 6, 7, 8] as const;
const WORK_FUNCTIONS = [1, 1.5, 2, 2.5, 3, 4] as const;

const TEMPLATE_ID = 'T23';

interface Draw {
  readonly eGamma: number;
  readonly W0: number;
  readonly Ek: number;
  readonly Uc: number;
  readonly sum: number;
  readonly intensityVariant: boolean;
}

function pairText(energy: number, voltage: number): string {
  return `${electronVolts(energy)}，${volts(voltage)}`;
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
  const { eGamma, W0, Ek, Uc, intensityVariant } = draw;
  const intensityClause = intensityVariant ? '若保持入射光频率不变而将光强增大为原来的 $2$ 倍，' : '';
  return {
    stem:
      `用光子能量为 ${electronVolts(eGamma)} 的光照射某金属，该金属的逸出功为 ${electronVolts(W0)}。` +
      `${intensityClause}逸出光电子的最大初动能与遏止电压分别为：`,
    typicalErrorNote:
      '把光电效应方程误用成加法，将逸出功与光子能量相加而不是相减。',
    hints: buildHints(
      '最大初动能只取决于入射光子频率与逸出功，与光强无关。',
      '先由光电效应方程求最大初动能，再由动能定理求遏止电压。',
      '$E_k=h\\nu-W_0$，$eU_c=E_k$（$E_k$ 以 $\\mathrm{eV}$ 为单位时 $U_c$ 数值相等）。',
    ),
    solutionSteps: [
      `由光电效应方程 $E_k=h\\nu-W_0=${formatNumber(eGamma)}-${formatNumber(W0)}=${formatNumber(Ek)}\\,\\mathrm{eV}$。`,
      `遏止电压满足 $eU_c=E_k$，所以 $U_c=${formatNumber(Uc)}\\,\\mathrm{V}$。`,
      '增大光强只增加光电子数目，不改变最大初动能。',
      `所以选 ${correctOptionId}。`,
    ],
  };
}

export function generateT23Variant(seed: number, now: Date = new Date()): VariantSnapshot {
  assertValidSeed(seed);
  const next = createRandomStream(seed);
  const originalStem = findQuestionById(TEMPLATE_ID)?.stem ?? '';

  for (let attempt = 0; attempt < MAX_CANDIDATES; attempt += 1) {
    const eGamma = pick(next, PHOTON_ENERGIES);
    const W0 = pick(next, WORK_FUNCTIONS);
    const intensityVariant = pick(next, [false, true] as const);
    if (eGamma <= W0 || W0 <= 0) {
      continue;
    }
    const Ek = eGamma - W0;
    if (Ek === W0) {
      continue;
    }
    const Uc = Ek;
    const sum = eGamma + W0;
    if (![Ek, Uc, sum, eGamma, W0].every(isTwoDecimalValue)) {
      continue;
    }
    const draw: Draw = { eGamma, W0, Ek, Uc, sum, intensityVariant };
    const options = assignOptions(next, [
      { text: pairText(Ek, Uc), role: 'correct' },
      { text: pairText(sum, sum), role: 'typical' },
      { text: pairText(W0, W0), role: 'distractor' },
      { text: pairText(eGamma, eGamma), role: 'distractor' },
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
      params: { ...draw, intensityVariant: intensityVariant ? 1 : 0 },
    });
  }

  throw new Error(`T23 变式在 ${MAX_CANDIDATES} 组候选参数内没能同时满足光电效应约束与选项唯一性。`);
}