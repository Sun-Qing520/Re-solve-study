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
 * T20「理想气体微观解释」的条件组合变式。
 * 分子平均动能只随温度 T 变，分子数密度只随 1/V 变，压强由 pV/T=C 决定。
 * 覆盖等温压缩/膨胀、等压膨胀/压缩、等容升温/降温六种标准过程，另含「等压升温」描述，
 * 共 7 种组合；剔除与原题题干完全相同的「等温压缩」后仍有 6 种可达，满足跨轮去重。
 * 典型误选混淆温度与体积对分子平均动能的影响。
 */

const TEMPLATE_ID = 'T20';

type Trend = '增大' | '减小' | '不变';
export type T20Process =
  | 'isoT_compress'
  | 'isoT_expand'
  | 'isoP_expand'
  | 'isoP_compress'
  | 'isoV_heat'
  | 'isoV_cool'
  | 'isoP_heat';

interface Trends {
  readonly Ek: Trend;
  readonly n: Trend;
  readonly p: Trend;
}

interface ProcessDef {
  readonly name: string;
  readonly phrase: string;
  readonly correct: Trends;
  readonly typical: Trends;
  readonly distractorA: Trends;
  readonly distractorB: Trends;
}

const PROCESS_DEFS: Record<T20Process, ProcessDef> = {
  isoT_compress: {
    name: '等温压缩', phrase: '体积减小',
    correct: { Ek: '不变', n: '增大', p: '增大' },
    typical: { Ek: '增大', n: '增大', p: '增大' },
    distractorA: { Ek: '不变', n: '增大', p: '不变' },
    distractorB: { Ek: '减小', n: '增大', p: '减小' },
  },
  isoT_expand: {
    name: '等温膨胀', phrase: '体积增大',
    correct: { Ek: '不变', n: '减小', p: '减小' },
    typical: { Ek: '减小', n: '减小', p: '减小' },
    distractorA: { Ek: '不变', n: '减小', p: '不变' },
    distractorB: { Ek: '增大', n: '减小', p: '增大' },
  },
  isoP_expand: {
    name: '等压膨胀', phrase: '体积增大',
    correct: { Ek: '增大', n: '减小', p: '不变' },
    typical: { Ek: '不变', n: '减小', p: '不变' },
    distractorA: { Ek: '增大', n: '增大', p: '不变' },
    distractorB: { Ek: '减小', n: '减小', p: '不变' },
  },
  isoP_compress: {
    name: '等压压缩', phrase: '体积减小',
    correct: { Ek: '减小', n: '增大', p: '不变' },
    typical: { Ek: '不变', n: '增大', p: '不变' },
    distractorA: { Ek: '减小', n: '减小', p: '不变' },
    distractorB: { Ek: '增大', n: '增大', p: '不变' },
  },
  isoV_heat: {
    name: '等容升温', phrase: '体积不变',
    correct: { Ek: '增大', n: '不变', p: '增大' },
    typical: { Ek: '不变', n: '不变', p: '增大' },
    distractorA: { Ek: '增大', n: '增大', p: '增大' },
    distractorB: { Ek: '减小', n: '不变', p: '减小' },
  },
  isoV_cool: {
    name: '等容降温', phrase: '体积不变',
    correct: { Ek: '减小', n: '不变', p: '减小' },
    typical: { Ek: '不变', n: '不变', p: '减小' },
    distractorA: { Ek: '减小', n: '减小', p: '减小' },
    distractorB: { Ek: '增大', n: '不变', p: '增大' },
  },
  isoP_heat: {
    name: '等压升温', phrase: '温度升高',
    correct: { Ek: '增大', n: '减小', p: '不变' },
    typical: { Ek: '不变', n: '减小', p: '不变' },
    distractorA: { Ek: '增大', n: '增大', p: '不变' },
    distractorB: { Ek: '减小', n: '减小', p: '不变' },
  },
};

export const T20_PROCESSES = Object.keys(PROCESS_DEFS) as T20Process[];

/** 由过程独立推导三个量的趋势，是唯一答案的来源。 */
export function judgeT20(process: T20Process): Trends {
  return PROCESS_DEFS[process].correct;
}

function optionText(t: Trends): string {
  return `分子平均动能${t.Ek}，分子数密度${t.n}，压强${t.p}`;
}

function solutionSteps(process: T20Process, correct: Trends, correctOptionId: string): string[] {
  const def = PROCESS_DEFS[process];
  if (process === 'isoT_compress' || process === 'isoT_expand') {
    return [
      '等温过程温度不变，分子平均动能不变。',
      `${def.phrase}，分子数密度${correct.n}。`,
      `平均动能不变而分子数密度${correct.n}，单位面积上碰撞的分子数${correct.n === '增大' ? '增多' : '减少'}，压强${correct.p}。`,
      `所以选 ${correctOptionId}。`,
    ];
  }
  if (process === 'isoV_heat' || process === 'isoV_cool') {
    return [
      '等容过程体积不变，分子数密度不变。',
      `温度${process === 'isoV_heat' ? '升高' : '降低'}，分子平均动能${correct.Ek}。`,
      `由 $\\frac{p}{T}=C$，压强${correct.p}。`,
      `所以选 ${correctOptionId}。`,
    ];
  }
  const volumeWord = def.phrase === '温度升高' ? '体积增大' : def.phrase;
  return [
    `等压过程压强不变，${volumeWord}，由 $\\frac{V}{T}=C$ 知温度${correct.Ek === '增大' ? '升高' : '降低'}，分子平均动能${correct.Ek}。`,
    `${volumeWord}，分子数密度${correct.n}。`,
    '压强保持不变。',
    `所以选 ${correctOptionId}。`,
  ];
}

function buildTexts(
  process: T20Process,
  correct: Trends,
  correctOptionId: string,
): {
  stem: string;
  typicalErrorNote: string;
  hints: [QuestionHint, QuestionHint, QuestionHint];
  solutionSteps: string[];
} {
  const def = PROCESS_DEFS[process];
  return {
    stem:
      `一定质量的理想气体经历${def.name}，${def.phrase}。` +
      '关于分子平均动能、分子数密度与压强的变化，下列判断正确的是：',
    typicalErrorNote:
      '混淆温度与体积对分子平均动能的影响：平均动能只由温度决定，与体积（数密度）无关。',
    hints: buildHints(
      '温度是分子平均动能的标志，压强由分子平均动能与分子数密度共同决定。',
      '先由温度判断平均动能，再由体积判断分子数密度，最后综合分析压强。',
      '平均动能只取决于热力学温度；分子数密度正比于 $\\frac{1}{V}$；$\\frac{pV}{T}$ 为常量。',
    ),
    solutionSteps: solutionSteps(process, correct, correctOptionId),
  };
}

export function generateT20Variant(seed: number, now: Date = new Date()): VariantSnapshot {
  assertValidSeed(seed);
  const next = createRandomStream(seed);
  const originalStem = findQuestionById(TEMPLATE_ID)?.stem ?? '';

  for (let attempt = 0; attempt < MAX_CANDIDATES; attempt += 1) {
    const process = pick(next, T20_PROCESSES);
    const def = PROCESS_DEFS[process];
    const correct = def.correct;
    const options = assignOptions(next, [
      { text: optionText(correct), role: 'correct' },
      { text: optionText(def.typical), role: 'typical' },
      { text: optionText(def.distractorA), role: 'distractor' },
      { text: optionText(def.distractorB), role: 'distractor' },
    ]);
    if (!options) {
      continue;
    }
    const texts = buildTexts(process, correct, options.correctOptionId);
    if (texts.stem === originalStem) {
      continue;
    }

    return toSnapshot(TEMPLATE_ID, 'condition_combination', seed, now, {
      ...texts,
      options,
      params: { process, Ek: correct.Ek, n: correct.n, p: correct.p },
    });
  }

  throw new Error(`T20 变式在 ${MAX_CANDIDATES} 组候选过程内没能得到唯一答案，已放弃该组合。`);
}