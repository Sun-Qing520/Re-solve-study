import { findQuestionById } from '../../data/questions';
import type { QuestionHint } from '../../types/question';
import type { VariantSnapshot } from '../../types/variant';
import {
  MAX_CANDIDATES,
  assertValidSeed,
  assignOptions,
  buildHints,
  celsius,
  createRandomStream,
  formatNumber,
  isTwoDecimalValue,
  pick,
  toSnapshot,
} from './primitives';

/**
 * T19「理想气体状态方程」的数值参数化变式。
 * 支持等压（V→kV）与等容（p→kp）两种过程，初温取使 $T_1=t_1+273$ 为整十/整百的摄氏度。
 * 正确末温 $t_2=kT_1-273$；典型误选直接拿摄氏度乘倍率 $t_1k$；
 * 干扰项为忘记减 273 的 $T_2$ 与比例算反的 $t_1/k$。约束 $T_2>273$ 保证末温为正、无负温歧义。
 */

const INIT_CELSIUS = [27, 77, 127, 177, 227] as const;
const RATIOS = [1.5, 2, 2.5, 3] as const;
const PROCESSES = ['isobaric', 'isochoric'] as const;
type Process = (typeof PROCESSES)[number];

const TEMPLATE_ID = 'T19';

interface Draw {
  readonly t1: number;
  readonly T1: number;
  readonly k: number;
  readonly T2: number;
  readonly t2: number;
  readonly tWrong: number;
  readonly tNoSub: number;
  readonly tInvert: number;
  readonly process: Process;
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
  const { t1, T1, k, T2, t2, process } = draw;
  const isobaric = process === 'isobaric';
  const quantity = isobaric ? '体积' : '压强';
  const symbol = isobaric ? 'V' : 'p';
  const law = isobaric ? '\\frac{V_1}{T_1}=\\frac{V_2}{T_2}' : '\\frac{p_1}{T_1}=\\frac{p_2}{T_2}';
  const processName = isobaric ? '等压过程' : '等容过程';
  return {
    stem:
      `一定质量的理想气体在 ${celsius(t1)} 时${quantity}为 $${symbol}$。保持${isobaric ? '压强' : '体积'}不变，` +
      `当${quantity}变为 $${formatNumber(k)}${symbol}$ 时，气体的温度为：`,
    typicalErrorNote:
      '直接拿摄氏温度乘倍率计算，忘记气体状态方程必须使用热力学温度。',
    hints: buildHints(
      '气体状态方程中的温度必须用热力学温度，而不是摄氏温度。',
      '先把摄氏温度换算成开尔文，计算后再换算回摄氏温度。',
      `$T=t+273\\,\\mathrm{K}$；${processName} $${law}$。`,
    ),
    solutionSteps: [
      `初态热力学温度 $T_1=${formatNumber(t1)}+273=${formatNumber(T1)}\\,\\mathrm{K}$。`,
      `${processName} $${law}$，${quantity}变为 ${formatNumber(k)} 倍则 $T_2=${formatNumber(k)}T_1=${formatNumber(T2)}\\,\\mathrm{K}$。`,
      `换算回摄氏温度 $t_2=${formatNumber(T2)}-273=${formatNumber(t2)}^\\circ\\mathrm{C}$。`,
      `所以选 ${correctOptionId}。`,
    ],
  };
}

export function generateT19Variant(seed: number, now: Date = new Date()): VariantSnapshot {
  assertValidSeed(seed);
  const next = createRandomStream(seed);
  const originalStem = findQuestionById(TEMPLATE_ID)?.stem ?? '';

  for (let attempt = 0; attempt < MAX_CANDIDATES; attempt += 1) {
    const t1 = pick(next, INIT_CELSIUS);
    const k = pick(next, RATIOS);
    const process = pick(next, PROCESSES);
    const T1 = t1 + 273;
    const T2 = k * T1;
    if (T2 <= 273) {
      continue;
    }
    const t2 = T2 - 273;
    const tWrong = t1 * k;
    const tNoSub = T2;
    const tInvert = t1 / k;
    if (![t2, tWrong, tNoSub, tInvert].every(isTwoDecimalValue)) {
      continue;
    }
    const draw: Draw = { t1, T1, k, T2, t2, tWrong, tNoSub, tInvert, process };
    const options = assignOptions(next, [
      { text: celsius(t2), role: 'correct' },
      { text: celsius(tWrong), role: 'typical' },
      { text: celsius(tNoSub), role: 'distractor' },
      { text: celsius(tInvert), role: 'distractor' },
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

  throw new Error(`T19 变式在 ${MAX_CANDIDATES} 组候选参数内没能同时满足正末温与选项唯一性约束。`);
}