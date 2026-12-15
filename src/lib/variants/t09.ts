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
 * T09「平行板电容器动态分析」的条件组合变式。
 * 组合空间 = 供电状态（连接 U 不变 / 断开 Q 不变）× 五种操作，共 10 种。
 * 每组独立推导 C、U、Q、E 的变化趋势：
 * $C=\varepsilon_r S/(4\pi kd)$；连接时 $U$ 不变、$Q=CU$ 随 C、$E=U/d$ 只随 d 反变；
 * 断开时 $Q$ 不变、$U=Q/C$ 随 C 反变、$E=4\pi kQ/(\varepsilon_r S)$ 改 d 不变、改 S/εr 反变。
 * 典型误选把两种供电条件的结论混用；干扰项分别对应误判场强 E 与误判电容 C 方向。
 */

const TEMPLATE_ID = 'T09';

export type T09Supply = 'connected' | 'disconnected';
export type T09Op = 'd_up' | 'd_down' | 'S_up' | 'S_down' | 'dielectric';
type Trend = '增大' | '减小' | '不变';

export interface T09Combo {
  readonly supply: T09Supply;
  readonly op: T09Op;
}

export const T09_COMBOS: readonly T09Combo[] = [
  { supply: 'connected', op: 'd_up' },
  { supply: 'connected', op: 'd_down' },
  { supply: 'connected', op: 'S_up' },
  { supply: 'connected', op: 'S_down' },
  { supply: 'connected', op: 'dielectric' },
  { supply: 'disconnected', op: 'd_up' },
  { supply: 'disconnected', op: 'd_down' },
  { supply: 'disconnected', op: 'S_up' },
  { supply: 'disconnected', op: 'S_down' },
  { supply: 'disconnected', op: 'dielectric' },
];

interface Trends {
  readonly C: Trend;
  readonly U: Trend;
  readonly Q: Trend;
  readonly E: Trend;
}

function flip(trend: Trend): Trend {
  return trend === '增大' ? '减小' : trend === '减小' ? '增大' : '不变';
}

function capacitanceTrend(op: T09Op): Trend {
  switch (op) {
    case 'd_up':
      return '减小';
    case 'd_down':
    case 'S_up':
    case 'dielectric':
      return '增大';
    case 'S_down':
      return '减小';
  }
}

/** 由供电状态与操作独立推导四个量的变化趋势，是唯一答案的来源。 */
export function judgeT09(supply: T09Supply, op: T09Op): Trends {
  const C = capacitanceTrend(op);
  const changesD = op === 'd_up' || op === 'd_down';
  if (supply === 'connected') {
    const E: Trend = op === 'd_up' ? '减小' : op === 'd_down' ? '增大' : '不变';
    return { C, U: '不变', Q: C, E };
  }
  const E: Trend = changesD ? '不变' : op === 'S_down' ? '增大' : '减小';
  return { C, U: flip(C), Q: '不变', E };
}

const SUPPLY_TEXT: Record<T09Supply, string> = {
  connected: '始终与电源保持连接',
  disconnected: '充电后与电源断开',
};

const OP_TEXT: Record<T09Op, string> = {
  d_up: '增大两极板间距离',
  d_down: '减小两极板间距离',
  S_up: '增大两极板正对面积',
  S_down: '减小两极板正对面积',
  dielectric: '在两极板间插入电介质',
};

function optionText(t: Trends): string {
  return `电容${t.C}，电压${t.U}，电荷量${t.Q}，板间场强${t.E}`;
}

function buildTexts(
  combo: T09Combo,
  correct: Trends,
  correctOptionId: string,
): {
  stem: string;
  typicalErrorNote: string;
  hints: [QuestionHint, QuestionHint, QuestionHint];
  solutionSteps: string[];
} {
  const { supply, op } = combo;
  const invariant = supply === 'connected' ? '电压 $U$ 不变' : '电荷量 $Q$ 不变';
  const eFormula =
    supply === 'connected'
      ? '板间场强 $E=\\frac{U}{d}$，只随板间距离反变，改变正对面积或插入电介质时不变'
      : '板间场强 $E=\\frac{4\\pi kQ}{\\varepsilon_r S}$，改变板间距离时不变，随正对面积或介电常数反变';
  return {
    stem:
      `平行板电容器${SUPPLY_TEXT[supply]}。忽略边缘效应，${OP_TEXT[op]}时，下列判断正确的是：`,
    typicalErrorNote:
      `本题${SUPPLY_TEXT[supply]}，应抓住${invariant}；典型误选把另一种供电条件的结论混用，` +
      '或忽略了场强 E 到底随哪个量变化。',
    hints: buildHints(
      '先判断电容器是与电源保持连接，还是充电后断开电源，确认哪个量不变。',
      `本题${invariant}，依次分析电容 C、另一个量与场强 E 如何变化。`,
      '$C=\\varepsilon_rS/(4\\pi kd)$，$Q=CU$；连接时 $E=U/d$，断开时 $E=4\\pi kQ/(\\varepsilon_r S)$。',
    ),
    solutionSteps: [
      `电容器${SUPPLY_TEXT[supply]}，因此${invariant}。`,
      `由 $C=\\frac{\\varepsilon_rS}{4\\pi kd}$，${OP_TEXT[op]}使电容 $C$ ${correct.C}。`,
      supply === 'connected'
        ? `由 $Q=CU$，$U$ 不变，电荷量 $Q$ 随电容${correct.C}而${correct.Q}。`
        : `由 $U=\\frac{Q}{C}$，$Q$ 不变，电压 $U$ 随电容${correct.C}而${correct.U}。`,
      `${eFormula}，故本题场强 $E$ ${correct.E}。`,
      `所以选 ${correctOptionId}。`,
    ],
  };
}

export function generateT09Variant(seed: number, now: Date = new Date()): VariantSnapshot {
  assertValidSeed(seed);
  const next = createRandomStream(seed);

  for (let attempt = 0; attempt < MAX_CANDIDATES; attempt += 1) {
    const combo = pick(next, T09_COMBOS);
    const correct = judgeT09(combo.supply, combo.op);
    const otherSupply: T09Supply = combo.supply === 'connected' ? 'disconnected' : 'connected';
    const typical = judgeT09(otherSupply, combo.op);
    const wrongE: Trend = correct.E === '不变' ? correct.C : '不变';
    const distractorE: Trends = { ...correct, E: wrongE };
    const flippedC = flip(correct.C);
    const distractorC: Trends =
      combo.supply === 'connected'
        ? { C: flippedC, U: '不变', Q: flippedC, E: correct.E }
        : { C: flippedC, U: flip(flippedC), Q: '不变', E: correct.E };
    const options = assignOptions(next, [
      { text: optionText(correct), role: 'correct' },
      { text: optionText(typical), role: 'typical' },
      { text: optionText(distractorE), role: 'distractor' },
      { text: optionText(distractorC), role: 'distractor' },
    ]);
    if (!options) {
      continue;
    }

    return toSnapshot(TEMPLATE_ID, 'condition_combination', seed, now, {
      ...buildTexts(combo, correct, options.correctOptionId),
      options,
      params: {
        supply: combo.supply,
        op: combo.op,
        C: correct.C,
        U: correct.U,
        Q: correct.Q,
        E: correct.E,
      },
    });
  }

  throw new Error(`T09 变式在 ${MAX_CANDIDATES} 组候选条件内没能得到唯一答案，已放弃该组合。`);
}