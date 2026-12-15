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
 * T06「卫星比例」的数值参数化变式。
 * 半径比取互质整数的平方 $r_A:r_B=a^2:b^2$（a、b ∈ 1—4 且互质），
 * 线速度比 $v_A:v_B=b:a$、周期比 $T_A:T_B=a^3:b^3$ 都已是既约整数比。
 * 典型误选：速度比正确但周期比倒置；干扰项分别为速度比倒置、
 * 以及忘记开方直接把半径比当速度比。a≠b 保证四个选项互不重复。
 */

const ROOT_PAIRS: readonly (readonly [number, number])[] = [
  [1, 2], [2, 1],
  [1, 3], [3, 1],
  [1, 4], [4, 1],
  [2, 3], [3, 2],
  [3, 4], [4, 3],
];

const TEMPLATE_ID = 'T06';

interface Draw {
  readonly a: number;
  readonly b: number;
  readonly rA: number;
  readonly rB: number;
  readonly vA: number;
  readonly vB: number;
  readonly tA: number;
  readonly tB: number;
}

function ratioText(first: number, second: number): string {
  return `$${String(first)}:${String(second)}$`;
}

function pairText(vFirst: number, vSecond: number, tFirst: number, tSecond: number): string {
  return `${ratioText(vFirst, vSecond)}，${ratioText(tFirst, tSecond)}`;
}

function radiusTerm(coefficient: number): string {
  return coefficient === 1 ? '$R$' : `$${String(coefficient)}R$`;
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
  const { rA, rB, vA, vB, tA, tB } = draw;
  return {
    stem:
      `卫星 A、B 绕同一中心天体做匀速圆周运动，轨道半径分别为 ${radiusTerm(rA)} 和 ${radiusTerm(rB)}。` +
      '则它们的线速度之比 $v_A:v_B$ 与周期之比 $T_A:T_B$ 分别为：',
    typicalErrorNote:
      `能正确判断线速度比例 ${ratioText(vA, vB)}，但把两颗卫星的周期比例写反成 ${ratioText(tB, tA)}。`,
    hints: buildHints(
      '卫星的万有引力提供向心力。',
      '分别写出线速度、周期与轨道半径的比例关系，再代入半径比。',
      '$v=\\sqrt{GM/r}\\propto r^{-1/2}$，$T=2\\pi\\sqrt{r^3/(GM)}\\propto r^{3/2}$。',
    ),
    solutionSteps: [
      '由万有引力提供向心力 $\\frac{GMm}{r^2}=\\frac{mv^2}{r}=m\\frac{4\\pi^2r}{T^2}$。',
      '得到 $v=\\sqrt{\\frac{GM}{r}}$，$T=2\\pi\\sqrt{\\frac{r^3}{GM}}$，即 $v\\propto r^{-1/2}$、$T\\propto r^{3/2}$。',
      `因为 $r_A:r_B=${String(rA)}:${String(rB)}$，所以 $v_A:v_B=\\sqrt{${String(rB)}}:\\sqrt{${String(rA)}}=${String(vA)}:${String(vB)}$。`,
      `周期之比 $T_A:T_B=${String(rA)}^{3/2}:${String(rB)}^{3/2}=${String(tA)}:${String(tB)}$。`,
      `所以选 ${correctOptionId}。`,
    ],
  };
}

export function generateT06Variant(seed: number, now: Date = new Date()): VariantSnapshot {
  assertValidSeed(seed);
  const next = createRandomStream(seed);
  const originalStem = findQuestionById(TEMPLATE_ID)?.stem ?? '';

  for (let attempt = 0; attempt < MAX_CANDIDATES; attempt += 1) {
    const [a, b] = pick(next, ROOT_PAIRS);
    const draw: Draw = {
      a,
      b,
      rA: a * a,
      rB: b * b,
      vA: b,
      vB: a,
      tA: a * a * a,
      tB: b * b * b,
    };
    const { vA, vB, tA, tB } = draw;
    const options = assignOptions(next, [
      { text: pairText(vA, vB, tA, tB), role: 'correct' },
      { text: pairText(vA, vB, tB, tA), role: 'typical' },
      { text: pairText(vB, vA, tA, tB), role: 'distractor' },
      { text: pairText(draw.rB, draw.rA, tA, tB), role: 'distractor' },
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
        a,
        b,
        rA: draw.rA,
        rB: draw.rB,
        vRatio: `${String(vA)}:${String(vB)}`,
        tRatio: `${String(tA)}:${String(tB)}`,
      },
    });
  }

  throw new Error(`T06 变式在 ${MAX_CANDIDATES} 组候选半径比内没能得到互不重复的比例选项。`);
}