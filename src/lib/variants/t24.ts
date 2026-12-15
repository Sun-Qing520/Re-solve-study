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
 * T24「氢原子能级跃迁」的数值参数化 + 设问变体。
 * 模式 a（一群/大量氢原子，n∈{3,5,6,7,8}，剔除原题 n=4）：种数 C(n,2)，最大 n→1、最小 n→(n−1)；
 *   典型误选 n−1 种；干扰项把最大最小写反、以及忘记除以 2 的 n(n−1) 种（n=3 时不与 C(3,2)=3 撞车）。
 * 模式 b（单个氢原子，n∈{3,4,5,6,7,8}）：最多 n−1 种、最少 1 种；
 *   典型误选把一群的 C(n,2) 套到单个原子上。两种模式合计 11 种高价值变式。
 */

const TEMPLATE_ID = 'T24';

const GROUP_LEVELS = [3, 5, 6, 7, 8] as const;
const SINGLE_LEVELS = [3, 4, 5, 6, 7, 8] as const;

function combinations(n: number): number {
  return (n * (n - 1)) / 2;
}

interface GroupDraw {
  readonly mode: 'group';
  readonly n: number;
  readonly count: number;
  readonly typicalCount: number;
  readonly distractorCount: number;
}

interface SingleDraw {
  readonly mode: 'single';
  readonly n: number;
  readonly maxCount: number;
  readonly minCount: number;
  readonly typicalMax: number;
  readonly overcountMax: number;
  readonly distractorMax: number;
}

type Draw = GroupDraw | SingleDraw;

function groupOption(count: number, n: number, reversed: boolean): string {
  const max = reversed ? `${n}\\to${n - 1}` : `${n}\\to1`;
  const min = reversed ? `${n}\\to1` : `${n}\\to${n - 1}`;
  return `$${String(count)}$ 种，最大 $${max}$，最小 $${min}$`;
}

function singleOption(maxCount: number, minCount: number): string {
  return `最多 $${String(maxCount)}$ 种，最少 $${String(minCount)}$ 种`;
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
  const { n } = draw;
  if (draw.mode === 'group') {
    return {
      stem:
        `大量氢原子处于第 $${String(n)}$ 能级，向低能级跃迁时最多辐射的光子频率种数，` +
        '以及能量最大、最小的光子对应的跃迁分别为：',
      typicalErrorNote:
        '把谱线种数算成 $n-1$，忽略任意两个能级之间跃迁都能辐射一种光子。',
      hints: buildHints(
        '一群处于第 $n$ 能级的氢原子，任意两个能级之间跃迁都能辐射光子。',
        '光子能量等于两能级之差，能级差越大频率越高；先数种数再找最大最小。',
        '种数 $C_n^2=\\frac{n(n-1)}{2}$；最大能量对应 $n\\to1$，最小对应 $n\\to(n-1)$。',
      ),
      solutionSteps: [
        `大量氢原子处于 $n=${String(n)}$，任意两能级间跃迁，种数 $C_${String(n)}^2=\\frac{${String(n)}\\times${String(n - 1)}}{2}=${String(draw.count)}$。`,
        `光子能量等于能级差，能级差最大的是 $${String(n)}\\to1$，频率最高、能量最大。`,
        `能级差最小的是相邻高能级 $${String(n)}\\to${String(n - 1)}$，能量最小。`,
        `所以选 ${correctOptionId}。`,
      ],
    };
  }
  return {
    stem:
      `单个氢原子处于第 $${String(n)}$ 能级，向基态跃迁的过程中，最多与最少能辐射的光子频率种数分别为：`,
    typicalErrorNote:
      '把一群氢原子的结论 $C_n^2$ 套用到单个氢原子上，单个原子不能同时走完所有跃迁路径。',
    hints: buildHints(
      '单个氢原子一次只能沿一条路径跃迁，与一群氢原子的统计结论不同。',
      '最多逐级跃迁 $n\\to(n-1)\\to\\cdots\\to1$，最少直接 $n\\to1$。',
      '单个原子最多 $n-1$ 种、最少 $1$ 种；$C_n^2$ 是一群氢原子的种数。',
    ),
    solutionSteps: [
      `单个氢原子从 $n=${String(n)}$ 向基态跃迁，最多逐级跃迁 $${String(n)}\\to${String(n - 1)}\\to\\cdots\\to1$，共 $${String(draw.maxCount)}$ 个光子（$${String(draw.maxCount)}$ 种频率）。`,
      `最少直接 $${String(n)}\\to1$，只辐射 $1$ 个光子（$1$ 种）。`,
      `$C_${String(n)}^2=${String(combinations(n))}$ 是一群氢原子的结论，单个原子不能同时走所有路径。`,
      `所以选 ${correctOptionId}。`,
    ],
  };
}

export function generateT24Variant(seed: number, now: Date = new Date()): VariantSnapshot {
  assertValidSeed(seed);
  const next = createRandomStream(seed);
  const originalStem = findQuestionById(TEMPLATE_ID)?.stem ?? '';

  for (let attempt = 0; attempt < MAX_CANDIDATES; attempt += 1) {
    const mode = pick(next, ['group', 'single'] as const);
    let draw: Draw;
    let candidates;
    if (mode === 'group') {
      const n = pick(next, GROUP_LEVELS);
      const count = combinations(n);
      draw = { mode, n, count, typicalCount: n - 1, distractorCount: n * (n - 1) };
      candidates = [
        { text: groupOption(count, n, false), role: 'correct' as const },
        { text: groupOption(n - 1, n, false), role: 'typical' as const },
        { text: groupOption(count, n, true), role: 'distractor' as const },
        { text: groupOption(n * (n - 1), n, false), role: 'distractor' as const },
      ];
    } else {
      const n = pick(next, SINGLE_LEVELS);
      // 逼真误算：把能级数当成最多频率种数（最多 n 种）；n=3 时 C(3,2)=3=n，改用 n+1 避免撞车。
      const overcount = n === 3 ? n + 1 : n;
      draw = { mode, n, maxCount: n - 1, minCount: 1, typicalMax: combinations(n), overcountMax: overcount, distractorMax: n * (n - 1) };
      candidates = [
        { text: singleOption(n - 1, 1), role: 'correct' as const },
        { text: singleOption(combinations(n), 1), role: 'typical' as const },
        { text: singleOption(overcount, 1), role: 'distractor' as const },
        { text: singleOption(n * (n - 1), 1), role: 'distractor' as const },
      ];
    }
    const options = assignOptions(next, candidates);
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

  throw new Error(`T24 变式在 ${MAX_CANDIDATES} 组候选能级内没能得到互不重复的种数选项。`);
}