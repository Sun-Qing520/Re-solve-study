import { findQuestionById } from '../../data/questions';
import type { QuestionHint } from '../../types/question';
import type { VariantSnapshot } from '../../types/variant';
import {
  MAX_CANDIDATES,
  assertValidSeed,
  assignOptions,
  buildHints,
  createRandomStream,
  pick,
  toSnapshot,
} from './primitives';

/**
 * T17「理想变压器动态分析」的条件组合变式。
 * 三类物理场景：负载电阻 R 变化（U1 与匝数比不变）、原线圈电压 U1 变化（R 与匝数比不变）、
 * 副线圈匝数 n2 变化（U1 与 R 不变，n1 不变）；每类有增大/减小两个方向。
 * 负载类另提供「问 U2/I1/P2」的问法，扩大组合池、避免频繁重复。
 * 共 8 种组合，剔除与原题完全相同的「负载电阻增大 + 问 U2/I2/P1」后仍有 7 种可达。
 * 每组由 judgeT17 独立推导趋势；典型误选混淆原副线圈的电压/功率决定关系。
 */

const TEMPLATE_ID = 'T17';

export type T17Type = 'load' | 'input' | 'turns';
export type T17Dir = 'up' | 'down';
export type T17Ask = 'secondary' | 'primary';
type Trend = '增大' | '减小' | '不变';

export interface T17Combo {
  readonly type: T17Type;
  readonly dir: T17Dir;
  readonly ask: T17Ask;
}

export const T17_COMBOS: readonly T17Combo[] = [
  { type: 'load', dir: 'up', ask: 'secondary' },
  { type: 'load', dir: 'down', ask: 'secondary' },
  { type: 'load', dir: 'up', ask: 'primary' },
  { type: 'load', dir: 'down', ask: 'primary' },
  { type: 'input', dir: 'up', ask: 'secondary' },
  { type: 'input', dir: 'down', ask: 'secondary' },
  { type: 'turns', dir: 'up', ask: 'secondary' },
  { type: 'turns', dir: 'down', ask: 'secondary' },
];

interface Trends {
  readonly U2: Trend;
  readonly I: Trend;
  readonly P: Trend;
}

function opposite(trend: Trend): Trend {
  return trend === '增大' ? '减小' : trend === '减小' ? '增大' : '不变';
}

/** 由场景与方向独立推导被问三个量的趋势，是唯一答案的来源。 */
export function judgeT17(combo: T17Combo): Trends {
  const rise: Trend = combo.dir === 'up' ? '增大' : '减小';
  if (combo.type === 'load') {
    const fall: Trend = combo.dir === 'up' ? '减小' : '增大';
    return { U2: '不变', I: fall, P: fall };
  }
  return { U2: rise, I: rise, P: rise };
}

function optionText(t: Trends, ask: T17Ask): string {
  const iLabel = ask === 'secondary' ? 'I_2' : 'I_1';
  const pLabel = ask === 'secondary' ? 'P_1' : 'P_2';
  return `$U_2$${t.U2}，$${iLabel}$${t.I}，$${pLabel}$${t.P}`;
}

function askTail(ask: T17Ask): string {
  return ask === 'secondary'
    ? '副线圈电压 $U_2$、副线圈电流 $I_2$ 与原线圈输入功率 $P_1$ 的变化为：'
    : '副线圈电压 $U_2$、原线圈电流 $I_1$ 与副线圈输出功率 $P_2$ 的变化为：';
}

function buildTexts(
  combo: T17Combo,
  correct: Trends,
  correctOptionId: string,
): {
  stem: string;
  typicalErrorNote: string;
  hints: [QuestionHint, QuestionHint, QuestionHint];
  solutionSteps: string[];
} {
  const { type, dir, ask } = combo;
  const dirWord = dir === 'up' ? '增大' : '减小';
  let stem: string;
  let process: string;
  let steps: string[];
  if (type === 'load') {
    stem =
      `理想变压器原线圈接在电压恒定的交流电源上，匝数比保持不变。当副线圈所接负载电阻${dirWord}时，${askTail(ask)}`;
    process = '本题原线圈电压与匝数比不变，副线圈电压不变，再由负载电阻分析电流与功率。';
    steps = [
      '原线圈电压与匝数比不变，副线圈电压 $U_2$ 不变。',
      `负载电阻 $R$ ${dirWord}，由 $I_2=\\frac{U_2}{R}$ 知副线圈电流 $I_2$ ${correct.I}。`,
      `输出功率 $P_2=\\frac{U_2^2}{R}$ ${correct.P}，理想变压器输入功率 $P_1=P_2$ 也${correct.P}，原线圈电流 $I_1=\\frac{P_1}{U_1}$ 随之${correct.I}。`,
      `所以选 ${correctOptionId}。`,
    ];
  } else if (type === 'input') {
    stem =
      `理想变压器副线圈所接负载电阻与匝数比保持不变。当原线圈输入电压${dirWord}时，${askTail('secondary')}`;
    process = '本题匝数比与负载电阻不变，副线圈电压随原线圈电压同向变化，再分析电流与功率。';
    steps = [
      `匝数比不变，原线圈电压 $U_1$ ${dirWord}，由 $U_2=\\frac{n_2}{n_1}U_1$ 知副线圈电压 $U_2$ ${correct.U2}。`,
      `负载电阻 $R$ 不变，$I_2=\\frac{U_2}{R}$ 随 $U_2$ ${correct.I}。`,
      `输出功率 $P_2=\\frac{U_2^2}{R}$ ${correct.P}，输入功率 $P_1=P_2$ 也${correct.P}。`,
      `所以选 ${correctOptionId}。`,
    ];
  } else {
    stem =
      `理想变压器原线圈输入电压与副线圈负载电阻保持不变，原线圈匝数不变。当副线圈匝数${dirWord}时，${askTail('secondary')}`;
    process = '本题原线圈电压与负载电阻不变，副线圈电压随副线圈匝数同向变化，再分析电流与功率。';
    steps = [
      `$U_1$ 与 $n_1$ 不变，副线圈匝数 $n_2$ ${dirWord}，由 $U_2=\\frac{n_2}{n_1}U_1$ 知副线圈电压 $U_2$ ${correct.U2}。`,
      `负载电阻 $R$ 不变，$I_2=\\frac{U_2}{R}$ 随 $U_2$ ${correct.I}。`,
      `输出功率 $P_2=\\frac{U_2^2}{R}$ ${correct.P}，输入功率 $P_1=P_2$ 也${correct.P}。`,
      `所以选 ${correctOptionId}。`,
    ];
  }
  return {
    stem,
    typicalErrorNote:
      '混淆原副线圈的电压与功率决定关系：副线圈电压由原线圈电压和匝数比决定，输入功率由输出功率决定。',
    hints: buildHints(
      '理想变压器原线圈电压决定副线圈电压，副线圈功率决定原线圈功率。',
      process,
      '$U_2=\\frac{n_2}{n_1}U_1$，$I_2=\\frac{U_2}{R}$，$P_1=P_2=\\frac{U_2^2}{R}$。',
    ),
    solutionSteps: steps,
  };
}

export function generateT17Variant(seed: number, now: Date = new Date()): VariantSnapshot {
  assertValidSeed(seed);
  const next = createRandomStream(seed);
  const originalStem = findQuestionById(TEMPLATE_ID)?.stem ?? '';

  for (let attempt = 0; attempt < MAX_CANDIDATES; attempt += 1) {
    const combo = pick(next, T17_COMBOS);
    const correct = judgeT17(combo);
    let typical: Trends;
    let distractorA: Trends;
    let distractorB: Trends;
    if (combo.type === 'load') {
      const x = correct.I;
      typical = { U2: opposite(x), I: x, P: opposite(x) };
      distractorA = { U2: '不变', I: opposite(x), P: opposite(x) };
      distractorB = { U2: opposite(x), I: opposite(x), P: opposite(x) };
    } else {
      const y = correct.U2;
      typical = { U2: y, I: y, P: '不变' };
      distractorA = { U2: '不变', I: y, P: y };
      distractorB = { U2: opposite(y), I: opposite(y), P: opposite(y) };
    }
    const options = assignOptions(next, [
      { text: optionText(correct, combo.ask), role: 'correct' },
      { text: optionText(typical, combo.ask), role: 'typical' },
      { text: optionText(distractorA, combo.ask), role: 'distractor' },
      { text: optionText(distractorB, combo.ask), role: 'distractor' },
    ]);
    if (!options) {
      continue;
    }
    const texts = buildTexts(combo, correct, options.correctOptionId);
    if (texts.stem === originalStem) {
      continue;
    }

    return toSnapshot(TEMPLATE_ID, 'condition_combination', seed, now, {
      ...texts,
      options,
      params: { type: combo.type, dir: combo.dir, ask: combo.ask, U2: correct.U2, I: correct.I, P: correct.P },
    });
  }

  throw new Error(`T17 变式在 ${MAX_CANDIDATES} 组候选条件内没能得到唯一答案，已放弃该组合。`);
}