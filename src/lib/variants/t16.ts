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
 * T16「磁场中圆周运动」的数值参数化变式。
 * 速度比 $v_1:v_2=a:b$ 取互质正整数对（$a\neq b$，剔除原题 $1:2$）。
 * 半径比 $r_1:r_2=a:b$，周期比 $T_1:T_2=1:1$（周期与速度无关）。
 * 典型误选把周期比写成 $b:a$；干扰项为 $(1:1,1:1)$ 与 $(a:b,a:b)$，$a\neq b$ 保证四选项互异。
 */

const SPEED_PAIRS: readonly (readonly [number, number])[] = [
  [2, 1],
  [1, 3], [3, 1],
  [2, 3], [3, 2],
  [1, 4], [4, 1],
  [3, 4], [4, 3],
  [2, 5], [5, 2],
];

const TEMPLATE_ID = 'T16';

interface Draw {
  readonly a: number;
  readonly b: number;
}

function ratioText(first: number, second: number): string {
  return `$${String(first)}:${String(second)}$`;
}

function pairText(rFirst: number, rSecond: number, tFirst: number, tSecond: number): string {
  return `${ratioText(rFirst, rSecond)}，${ratioText(tFirst, tSecond)}`;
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
  const { a, b } = draw;
  return {
    stem:
      `两个质量与电荷量均相同的带电粒子，垂直射入同一匀强磁场，速度之比为 ${ratioText(a, b)}，不计重力。` +
      '它们的轨道半径之比 $r_1:r_2$ 与周期之比 $T_1:T_2$ 分别为：',
    typicalErrorNote:
      `知道半径与速度成正比，却误以为周期也随速度变化，把周期比写反成 ${ratioText(b, a)}。`,
    hints: buildHints(
      '洛伦兹力提供向心力，半径与周期由质量、电荷量、磁场和速度决定。',
      '分别写出半径与周期的表达式，观察周期到底与哪些量有关。',
      '$r=\\frac{mv}{qB}$，$T=\\frac{2\\pi m}{qB}$，周期与速度无关。',
    ),
    solutionSteps: [
      '洛伦兹力提供向心力 $qvB=\\frac{mv^2}{r}$。',
      `半径 $r=\\frac{mv}{qB}$，$m$、$q$、$B$ 相同，$r\\propto v$，所以 $r_1:r_2=${String(a)}:${String(b)}$。`,
      '周期 $T=\\frac{2\\pi r}{v}=\\frac{2\\pi m}{qB}$，与速度无关，所以 $T_1:T_2=1:1$。',
      `所以选 ${correctOptionId}。`,
    ],
  };
}

export function generateT16Variant(seed: number, now: Date = new Date()): VariantSnapshot {
  assertValidSeed(seed);
  const next = createRandomStream(seed);
  const originalStem = findQuestionById(TEMPLATE_ID)?.stem ?? '';

  for (let attempt = 0; attempt < MAX_CANDIDATES; attempt += 1) {
    const [a, b] = pick(next, SPEED_PAIRS);
    const draw: Draw = { a, b };
    const options = assignOptions(next, [
      { text: pairText(a, b, 1, 1), role: 'correct' },
      { text: pairText(a, b, b, a), role: 'typical' },
      { text: pairText(1, 1, 1, 1), role: 'distractor' },
      { text: pairText(a, b, a, b), role: 'distractor' },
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
      params: { a, b, rRatio: `${String(a)}:${String(b)}`, tRatio: '1:1' },
    });
  }

  throw new Error(`T16 变式在 ${MAX_CANDIDATES} 组候选速度比内没能得到互不重复的比例选项。`);
}