import { findQuestionById } from '../../data/questions';
import type { QuestionHint } from '../../types/question';
import type { VariantSnapshot } from '../../types/variant';
import {
  MAX_CANDIDATES,
  assertValidSeed,
  assignOptions,
  buildHints,
  createRandomStream,
  degrees,
  pick,
  toSnapshot,
} from './primitives';

/**
 * T22「全反射临界角」的数值参数化 + 条件组合变式。
 * 5 组精确折射率→临界角映射：2→30°、√2→45°、2√3/3→60°、5/3→37°、5/4→53°，
 * 搭配玻璃/透明液体/光学水晶/透明树脂四种介质，剔除原题「玻璃 + n=2」。
 * 正确：临界角 C 且只有光从该介质射向空气才可能；典型误选方向写反；
 * 干扰项把临界角错算为 90°−C（C=45° 时与 C 重合，改用 90°）配两种方向表述。
 */

const TEMPLATE_ID = 'T22';

interface RefractiveIndex {
  readonly nText: string;
  readonly sinCText: string;
  readonly C: number;
  readonly sinHint: string;
}

const INDICES: readonly RefractiveIndex[] = [
  { nText: '$2$', sinCText: '\\frac{1}{2}', C: 30, sinHint: '' },
  { nText: '$\\sqrt{2}$', sinCText: '\\frac{\\sqrt{2}}{2}', C: 45, sinHint: '' },
  { nText: '$\\frac{2\\sqrt{3}}{3}$', sinCText: '\\frac{\\sqrt{3}}{2}', C: 60, sinHint: '' },
  { nText: '$\\frac{5}{3}$', sinCText: '0.6', C: 37, sinHint: '已知 $\\sin37^\\circ=0.6$。' },
  { nText: '$\\frac{5}{4}$', sinCText: '0.8', C: 53, sinHint: '已知 $\\sin53^\\circ=0.8$。' },
];

const MEDIA = ['玻璃', '透明液体', '光学水晶', '透明树脂'] as const;

interface Draw {
  readonly media: string;
  readonly nText: string;
  readonly sinCText: string;
  readonly sinHint: string;
  readonly C: number;
  readonly wrongAngle: number;
}

function optionText(angle: number, media: string, direction: 'only' | 'also'): string {
  return direction === 'only'
    ? `${degrees(angle)}，只有光从该${media}射向空气时才可能发生`
    : `${degrees(angle)}，光从空气射向该${media}时也可能发生`;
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
  const { media, nText, sinCText, sinHint, C } = draw;
  return {
    stem:
      `某${media}的折射率为 ${nText}，空气折射率近似为 $1$。${sinHint}` +
      `关于光在该${media}与空气界面发生全反射的临界角及条件，下列判断正确的是：`,
    typicalErrorNote:
      '临界角算对，却忽略全反射必须从光密介质射向光疏介质这一方向条件。',
    hints: buildHints(
      '全反射需要两个条件：从光密介质射向光疏介质，且入射角不小于临界角。',
      '先由折射率求临界角，再核对光的传播方向是否满足条件。',
      '$\\sin C=\\frac{1}{n}$；只有光从光密介质射向光疏介质才可能全反射。',
    ),
    solutionSteps: [
      `光从${media}射向空气，$\\sin C=\\frac{1}{n}=${sinCText}$，临界角 $C=${String(C)}^\\circ$。`,
      `全反射要求光从光密介质（${media}）射向光疏介质（空气），反向传播不可能发生全反射。`,
      `因此临界角为 ${degrees(C)}，且只有光从该${media}射向空气时才可能发生。`,
      `所以选 ${correctOptionId}。`,
    ],
  };
}

export function generateT22Variant(seed: number, now: Date = new Date()): VariantSnapshot {
  assertValidSeed(seed);
  const next = createRandomStream(seed);
  const originalStem = findQuestionById(TEMPLATE_ID)?.stem ?? '';

  for (let attempt = 0; attempt < MAX_CANDIDATES; attempt += 1) {
    const index = pick(next, INDICES);
    const media = pick(next, MEDIA);
    // C=45° 时 90°−C 与 C 重合，无法构成互斥选项，改用 90° 作为错算角。
    const wrongAngle = index.C === 45 ? 90 : 90 - index.C;
    const draw: Draw = {
      media,
      nText: index.nText,
      sinCText: index.sinCText,
      sinHint: index.sinHint,
      C: index.C,
      wrongAngle,
    };
    const options = assignOptions(next, [
      { text: optionText(index.C, media, 'only'), role: 'correct' },
      { text: optionText(index.C, media, 'also'), role: 'typical' },
      { text: optionText(wrongAngle, media, 'only'), role: 'distractor' },
      { text: optionText(wrongAngle, media, 'also'), role: 'distractor' },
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
      params: { media, n: index.nText, sinC: index.sinCText, C: index.C, wrongAngle },
    });
  }

  throw new Error(`T22 变式在 ${MAX_CANDIDATES} 组候选折射率内没能得到互不重复的临界角选项。`);
}