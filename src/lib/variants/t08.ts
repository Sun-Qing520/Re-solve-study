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
 * T08「电荷、电势与电势能」的条件组合变式。
 * 组合空间是电荷正负 × 电场力做功正负，做功为零的情形会同时留下两个正确判断，直接排除。
 * 每组组合独立推导：$W_{AB}=-\Delta E_p=q(\varphi_A-\varphi_B)$，
 * 电场力做正功则电势能减小、做负功则增大；$W_{AB}$ 与 $q$ 同号时 $\varphi_A>\varphi_B$，异号时相反。
 */

const TEMPLATE_ID = 'T08';

type Sign = '正' | '负';
type Energy = '增大' | '减小';
type Potential = '高于' | '低于';

export interface T08Combo {
  readonly charge: Sign;
  readonly work: Sign;
}

/** 候选组合表：刻意不含“电场力做功为零”，该情形无法给出唯一的电势关系。 */
export const T08_COMBOS: readonly T08Combo[] = [
  { charge: '正', work: '正' },
  { charge: '正', work: '负' },
  { charge: '负', work: '正' },
  { charge: '负', work: '负' },
];

interface Judged extends T08Combo {
  readonly energy: Energy;
  readonly potential: Potential;
}

/** 由条件独立推导电势能增减与电势高低，是唯一答案的来源。 */
function judge(combo: T08Combo): Judged {
  const workSign = combo.work === '正' ? 1 : -1;
  const chargeSign = combo.charge === '正' ? 1 : -1;
  return {
    ...combo,
    energy: workSign > 0 ? '减小' : '增大',
    potential: workSign * chargeSign > 0 ? '高于' : '低于',
  };
}

function optionText(energy: Energy, potential: Potential): string {
  return `电势能${energy}，A 点电势${potential} B 点`;
}

function buildTexts(
  caseData: Judged,
  correctOptionId: string,
): {
  stem: string;
  typicalErrorNote: string;
  hints: [QuestionHint, QuestionHint, QuestionHint];
  solutionSteps: string[];
} {
  const oppositePotential: Potential = caseData.potential === '高于' ? '低于' : '高于';
  const workRelation = caseData.work === '正' ? '>0' : '<0';
  const chargeRelation = caseData.charge === '正' ? '>0' : '<0';
  const potentialRelation = caseData.potential === '高于' ? '>0' : '<0';
  return {
    stem:
      `一个${caseData.charge}电荷从 A 点移动到 B 点，电场力做${caseData.work}功。` +
      '关于该电荷的电势能与 A、B 两点电势，下列判断正确的是：',
    typicalErrorNote:
      `记住电场力做${caseData.work}功时电势能${caseData.energy}，却忽略了电荷带${caseData.charge}电，` +
      `把 A 点电势错判为${oppositePotential} B 点。`,
    hints: buildHints(
      '电场力做功与电势能变化的关系与电荷正负无关，电势高低却必须看电荷符号。',
      '先由做功正负确定电势能增减，再用 $W_{AB}=q(\\varphi_A-\\varphi_B)$ 反推两点电势关系。',
      `$W_{AB}=-\\Delta E_p=q(\\varphi_A-\\varphi_B)$；本题 $W_{AB}${workRelation}$ 且 $q${chargeRelation}$。`,
    ),
    solutionSteps: [
      `电场力做${caseData.work}功，所以电荷的电势能${caseData.energy}。`,
      `电场力做功满足 $W_{AB}=q(\\varphi_A-\\varphi_B)$，本题 $W_{AB}${workRelation}$、$q${chargeRelation}$。`,
      `两者${workRelation === chargeRelation ? '同号' : '异号'}，因此 $\\varphi_A-\\varphi_B${potentialRelation}$。`,
      `即 A 点电势${caseData.potential} B 点，电势能${caseData.energy}，所以选 ${correctOptionId}。`,
    ],
  };
}

export function generateT08Variant(seed: number, now: Date = new Date()): VariantSnapshot {
  assertValidSeed(seed);
  const next = createRandomStream(seed);

  for (let attempt = 0; attempt < MAX_CANDIDATES; attempt += 1) {
    const caseData = judge(pick(next, T08_COMBOS));
    const oppositeEnergy: Energy = caseData.energy === '减小' ? '增大' : '减小';
    const oppositePotential: Potential = caseData.potential === '高于' ? '低于' : '高于';
    const options = assignOptions(next, [
      { text: optionText(caseData.energy, caseData.potential), role: 'correct' },
      { text: optionText(caseData.energy, oppositePotential), role: 'typical' },
      { text: optionText(oppositeEnergy, caseData.potential), role: 'distractor' },
      { text: optionText(oppositeEnergy, oppositePotential), role: 'distractor' },
    ]);
    if (!options) {
      continue;
    }

    return toSnapshot(TEMPLATE_ID, 'condition_combination', seed, now, {
      ...buildTexts(caseData, options.correctOptionId),
      options,
      params: {
        charge: caseData.charge,
        work: caseData.work,
        energy: caseData.energy,
        potential: caseData.potential,
      },
    });
  }

  throw new Error(`T08 变式在 ${MAX_CANDIDATES} 组候选条件内没能得到唯一答案，已放弃该组合。`);
}
