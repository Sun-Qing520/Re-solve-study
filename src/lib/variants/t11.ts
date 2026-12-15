import { findQuestionById } from '../../data/questions';
import type { QuestionHint } from '../../types/question';
import type { VariantSnapshot } from '../../types/variant';
import {
  MAX_CANDIDATES,
  amperes,
  assertValidSeed,
  assignOptions,
  buildHints,
  createRandomStream,
  formatNumber,
  isTwoDecimalValue,
  metres,
  metresPerSecond,
  ohms,
  pick,
  tesla,
  toSnapshot,
  volts,
} from './primitives';

/**
 * T11「导体棒切割磁感线」的数值参数化变式。
 * $\mathcal{E}=BLv$、$I=\mathcal{E}/R$ 只保留精确两位小数的参数组；
 * 运动方向（向左/向右）只改变题干表述，安培力「与运动方向相反」的结论不变。
 * 典型误选：数值正确但把安培力方向写成「与运动方向相同」；
 * 干扰项分别为数量级放大 10 倍与数值减半的计算错位。
 */

const FIELDS = [0.2, 0.5, 0.8, 1, 1.5, 2] as const;
const WIDTHS = [0.2, 0.4, 0.5, 1] as const;
const SPEEDS = [2, 4, 5, 10] as const;
const RESISTANCES = [0.5, 1, 2] as const;
const MOTIONS = ['向右', '向左'] as const;

const TEMPLATE_ID = 'T11';

interface Draw {
  readonly B: number;
  readonly L: number;
  readonly v: number;
  readonly R: number;
  readonly motion: string;
  readonly emf: number;
  readonly current: number;
}

function tripleText(emf: number, current: number, direction: string): string {
  return `${volts(emf)}，${amperes(current)}，${direction}`;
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
  const { B, L, v, R, motion, emf, current } = draw;
  return {
    stem:
      `平行金属导轨间距为 ${metres(L)}，处于磁感应强度为 ${tesla(B)} 的匀强磁场中，磁场方向垂直导轨平面。` +
      `导体棒垂直导轨以 ${metresPerSecond(v)} 的速度${motion}滑动，并与导轨构成闭合回路。` +
      `回路总电阻为 ${ohms(R)}。感应电动势、感应电流大小及导体棒所受安培力方向为：`,
    typicalErrorNote:
      '数值计算正确，但把安培力对相对运动的阻碍作用误认为推动作用。',
    hints: buildHints(
      '先计算动生电动势，再根据闭合回路求电流，最后判断安培力作用。',
      '安培力阻碍导体棒与磁场之间的相对运动，不是帮助导体棒继续运动。',
      '$\\mathcal{E}=BLv$，$I=\\mathcal{E}/R$，安培力大小可用 $F=BIL$。',
    ),
    solutionSteps: [
      `导体棒产生的动生电动势 $\\mathcal{E}=BLv=${formatNumber(B)}\\times${formatNumber(L)}\\times${formatNumber(v)}=${formatNumber(emf)}\\,\\mathrm{V}$。`,
      `感应电流 $I=\\frac{\\mathcal{E}}{R}=\\frac{${formatNumber(emf)}}{${formatNumber(R)}}=${formatNumber(current)}\\,\\mathrm{A}$。`,
      `由楞次定律，安培力阻碍导体棒与磁场之间的相对运动，因此无论导体棒${motion}滑动，安培力都与运动方向相反。`,
      `所以选 ${correctOptionId}。`,
    ],
  };
}

export function generateT11Variant(seed: number, now: Date = new Date()): VariantSnapshot {
  assertValidSeed(seed);
  const next = createRandomStream(seed);
  const originalStem = findQuestionById(TEMPLATE_ID)?.stem ?? '';

  for (let attempt = 0; attempt < MAX_CANDIDATES; attempt += 1) {
    const B = pick(next, FIELDS);
    const L = pick(next, WIDTHS);
    const v = pick(next, SPEEDS);
    const R = pick(next, RESISTANCES);
    const motion = pick(next, MOTIONS);
    const emfRaw = B * L * v;
    const currentRaw = emfRaw / R;
    if (![emfRaw, currentRaw, emfRaw / 2, currentRaw / 2].every(isTwoDecimalValue)) {
      continue;
    }
    // 校验通过后吸附到精确两位小数，消除浮点噪声，参数与选项文本完全一致。
    const emf = Math.round(emfRaw * 100) / 100;
    const current = Math.round(currentRaw * 100) / 100;
    const draw: Draw = { B, L, v, R, motion, emf, current };
    const options = assignOptions(next, [
      { text: tripleText(emf, current, '与运动方向相反'), role: 'correct' },
      { text: tripleText(emf, current, '与运动方向相同'), role: 'typical' },
      { text: tripleText(emf * 10, current * 10, '与运动方向相反'), role: 'distractor' },
      { text: tripleText(emf / 2, current / 2, '与运动方向相同'), role: 'distractor' },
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
      params: { B, L, v, R, motion, emf, current },
    });
  }

  throw new Error(`T11 变式在 ${MAX_CANDIDATES} 组候选参数内没能同时满足数值精确与选项唯一性约束。`);
}