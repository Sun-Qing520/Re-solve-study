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
  ohms,
  pick,
  toSnapshot,
  volts,
} from './primitives';

/**
 * T10「闭合电路」的数值参数化变式。
 * 先取简洁的电流值再反推外电阻 $R=E/I-r$，保证 $I_1$、$I_2$、$U_1$、$U_2$ 都是干净有限小数；
 * 支持外电阻「调大」与「调小」两种方向，题干与解析措辞随方向同步。
 * 正确结果 $(I_1\to I_2,\ U_1\to U_2)$，$U=E-Ir$ 与电流反向变化；
 * 典型误选电流正确但把路端电压写成与电流同向（$U_2'=2U_1-U_2$）。
 */

const EMFS = [6, 12, 24] as const;
const INTERNAL_RESISTANCES = [0.5, 1, 2] as const;
const CURRENTS = [0.5, 1, 1.5, 2, 3, 4, 6] as const;

const TEMPLATE_ID = 'T10';

interface Draw {
  readonly emf: number;
  readonly r: number;
  readonly R1: number;
  readonly R2: number;
  readonly I1: number;
  readonly I2: number;
  readonly U1: number;
  readonly U2: number;
  readonly u2Wrong: number;
  readonly increased: boolean;
}

function pairText(iFrom: number, iTo: number, uFrom: number, uTo: number): string {
  return (
    `$I:${formatNumber(iFrom)}\\,\\mathrm{A}\\to${formatNumber(iTo)}\\,\\mathrm{A}$，` +
    `$U:${formatNumber(uFrom)}\\,\\mathrm{V}\\to${formatNumber(uTo)}\\,\\mathrm{V}$`
  );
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
  const { emf, r, R1, R2, I1, I2, U1, U2, increased } = draw;
  const currentTrend = increased ? '减小' : '增大';
  const voltageTrend = increased ? '增大' : '减小';
  return {
    stem:
      `电源电动势为 ${volts(emf)}，内阻为 ${ohms(r)}，外电路只有定值电阻 $R$。` +
      `当 $R$ 从 ${ohms(R1)} 调为 ${ohms(R2)} 时，总电流 $I$ 与路端电压 $U$ 的变化为：`,
    typicalErrorNote:
      `知道外电阻${increased ? '增大' : '减小'}时总电流${currentTrend}，` +
      `却误认为路端电压也一定${currentTrend}。`,
    hints: buildHints(
      '总电流和路端电压要分别分析，不能认为二者始终同步变化。',
      '分别计算外电阻调整前后的总电流，再用 $U=E-Ir$ 求路端电压。',
      '$I=E/(R+r)$，$U=E-Ir=IR$。',
    ),
    solutionSteps: [
      '闭合电路欧姆定律 $I=\\frac{E}{R+r}$，路端电压 $U=E-Ir$。',
      `当 $R=${formatNumber(R1)}\\,\\Omega$ 时，$I_1=\\frac{${formatNumber(emf)}}{${formatNumber(R1)}+${formatNumber(r)}}=${formatNumber(I1)}\\,\\mathrm{A}$，$U_1=E-I_1r=${formatNumber(emf)}-${formatNumber(I1)}\\times${formatNumber(r)}=${formatNumber(U1)}\\,\\mathrm{V}$。`,
      `当 $R=${formatNumber(R2)}\\,\\Omega$ 时，$I_2=\\frac{${formatNumber(emf)}}{${formatNumber(R2)}+${formatNumber(r)}}=${formatNumber(I2)}\\,\\mathrm{A}$，$U_2=E-I_2r=${formatNumber(emf)}-${formatNumber(I2)}\\times${formatNumber(r)}=${formatNumber(U2)}\\,\\mathrm{V}$。`,
      `外电阻${increased ? '调大' : '调小'}，总电流${currentTrend}，路端电压${voltageTrend}，二者变化方向相反，所以选 ${correctOptionId}。`,
    ],
  };
}

export function generateT10Variant(seed: number, now: Date = new Date()): VariantSnapshot {
  assertValidSeed(seed);
  const next = createRandomStream(seed);
  const originalStem = findQuestionById(TEMPLATE_ID)?.stem ?? '';

  for (let attempt = 0; attempt < MAX_CANDIDATES; attempt += 1) {
    const emf = pick(next, EMFS);
    const r = pick(next, INTERNAL_RESISTANCES);
    const I1 = pick(next, CURRENTS);
    const I2 = pick(next, CURRENTS);
    if (I1 === I2) {
      continue;
    }
    const R1 = emf / I1 - r;
    const R2 = emf / I2 - r;
    if (R1 <= 0 || R2 <= 0) {
      continue;
    }
    const U1 = emf - I1 * r;
    const U2 = emf - I2 * r;
    const u2Wrong = 2 * U1 - U2;
    // 典型误选的路端电压必须为正且不超过电动势，避免违背物理常识的干扰项。
    if (u2Wrong <= 0 || u2Wrong >= emf || ![U1, U2, u2Wrong, R1, R2].every(isTwoDecimalValue)) {
      continue;
    }
    const draw: Draw = { emf, r, R1, R2, I1, I2, U1, U2, u2Wrong, increased: R2 > R1 };
    const options = assignOptions(next, [
      { text: pairText(I1, I2, U1, U2), role: 'correct' },
      { text: pairText(I1, I2, U1, u2Wrong), role: 'typical' },
      { text: pairText(I1, I1, U1, U2), role: 'distractor' },
      { text: pairText(I1, I2, U1, U1), role: 'distractor' },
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
      params: { emf, r, R1, R2, I1, I2, U1, U2, u2Wrong },
    });
  }

  throw new Error(`T10 变式在 ${MAX_CANDIDATES} 组候选参数内没能同时满足正阻值与选项唯一性约束。`);
}