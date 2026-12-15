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
 * T08「电荷、电势与电势能」的条件组合变式。
 * 两个设问方向，每组组合都独立推导、保证唯一正确答案：
 * - forward：已知电荷正负、移动方向与电场力做功正负，判断电势能增减与 A、B 电势高低；
 * - reverse：已知负电荷、移动方向与 A、B 电势高低，判断电场力做功正负与电势能增减。
 * 做功为零的情形会同时留下两个正确判断，直接排除。
 * 推导依据：$W_{初末}=-\Delta E_p=q(\varphi_{初}-\varphi_{末})$，
 * 电场力做正功则电势能减小、做负功则增大。
 */

const TEMPLATE_ID = 'T08';

type Sign = '正' | '负';
type Energy = '增大' | '减小';
type Potential = '高于' | '低于';
type Point = 'A' | 'B';

export type T08Combo =
  | {
      readonly mode: 'forward';
      readonly charge: Sign;
      readonly from: Point;
      readonly to: Point;
      readonly work: Sign;
    }
  | {
      readonly mode: 'reverse';
      readonly charge: '负';
      readonly from: Point;
      readonly to: Point;
      /** 已知条件：A 点电势相对 B 点的高低。 */
      readonly potentialGiven: Potential;
    };

function oppositePoint(point: Point): Point {
  return point === 'A' ? 'B' : 'A';
}

function buildCombos(): readonly T08Combo[] {
  const combos: T08Combo[] = [];
  const signs: readonly Sign[] = ['正', '负'];
  const points: readonly Point[] = ['A', 'B'];
  for (const charge of signs) {
    for (const work of signs) {
      for (const from of points) {
        // 原题恰是「负电荷从 A 到 B、电场力做正功」，剔除该组合避免撞原题。
        if (charge === '负' && work === '正' && from === 'A') {
          continue;
        }
        combos.push({ mode: 'forward', charge, from, to: oppositePoint(from), work });
      }
    }
  }
  // 逆向设问只取负电荷：典型误选「忽略电荷正负」才有明确的错误结论可对应。
  const potentials: readonly Potential[] = ['高于', '低于'];
  for (const potentialGiven of potentials) {
    for (const from of points) {
      combos.push({ mode: 'reverse', charge: '负', from, to: oppositePoint(from), potentialGiven });
    }
  }
  return combos;
}

/** 候选组合表：7 种正向 + 4 种逆向，刻意不含“电场力做功为零”与原题组合。 */
export const T08_COMBOS: readonly T08Combo[] = buildCombos();

interface Judged {
  readonly combo: T08Combo;
  readonly work: Sign;
  readonly energy: Energy;
  /** A 点电势相对 B 点的高低。 */
  readonly potential: Potential;
}

/** 由条件独立推导做功正负、电势能增减与电势高低，是唯一答案的来源。 */
function judge(combo: T08Combo): Judged {
  const chargeSign = combo.charge === '正' ? 1 : -1;
  if (combo.mode === 'forward') {
    const workSign = combo.work === '正' ? 1 : -1;
    // W_{from→to} = q(φ_from − φ_to)：同号则起点电势高，异号则起点电势低。
    const fromHigher = workSign * chargeSign > 0;
    const startPotential: Potential = fromHigher ? '高于' : '低于';
    const potential: Potential =
      combo.from === 'A' ? startPotential : startPotential === '高于' ? '低于' : '高于';
    return { combo, work: combo.work, energy: workSign > 0 ? '减小' : '增大', potential };
  }
  const aHigher = combo.potentialGiven === '高于' ? 1 : -1;
  const fromDelta = (combo.from === 'A' ? 1 : -1) * aHigher;
  const workSign = chargeSign * fromDelta;
  return {
    combo,
    work: workSign > 0 ? '正' : '负',
    energy: workSign > 0 ? '减小' : '增大',
    potential: combo.potentialGiven,
  };
}

function forwardOptionText(energy: Energy, potential: Potential): string {
  return `电势能${energy}，A 点电势${potential} B 点`;
}

function reverseOptionText(work: Sign, energy: Energy): string {
  return `电场力做${work}功，电势能${energy}`;
}

function flipSign(sign: Sign): Sign {
  return sign === '正' ? '负' : '正';
}

function flipEnergy(energy: Energy): Energy {
  return energy === '增大' ? '减小' : '增大';
}

function flipPotential(potential: Potential): Potential {
  return potential === '高于' ? '低于' : '高于';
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
  const { combo, work, energy, potential } = caseData;
  const workRelation = work === '正' ? '>0' : '<0';
  const chargeRelation = combo.charge === '正' ? '>0' : '<0';
  const moveText = `从 ${combo.from} 点移动到 ${combo.to} 点`;
  const workSymbol = `W_{${combo.from}${combo.to}}`;
  const deltaSymbol = `\\varphi_${combo.from}-\\varphi_${combo.to}`;

  if (combo.mode === 'forward') {
    const potentialRelation = potential === '高于' ? '>0' : '<0';
    const deltaRelation =
      combo.from === 'A' ? potentialRelation : potentialRelation === '>0' ? '<0' : '>0';
    return {
      stem:
        `一个${combo.charge}电荷${moveText}，电场力做${work}功。` +
        '关于该电荷的电势能与 A、B 两点电势，下列判断正确的是：',
      typicalErrorNote:
        `记住电场力做${work}功时电势能${energy}，却忽略了电荷带${combo.charge}电，` +
        `把 A 点电势错判为${flipPotential(potential)} B 点。`,
      hints: buildHints(
        '电场力做功与电势能变化的关系与电荷正负无关，电势高低却必须看电荷符号。',
        `先由做功正负确定电势能增减，再用 $${workSymbol}=q(${deltaSymbol})$ 反推两点电势关系。`,
        `$${workSymbol}=-\\Delta E_p=q(${deltaSymbol})$；本题 $${workSymbol}${workRelation}$ 且 $q${chargeRelation}$。`,
      ),
      solutionSteps: [
        `电场力做${work}功，所以电荷的电势能${energy}。`,
        `电场力做功满足 $${workSymbol}=q(${deltaSymbol})$，本题 $${workSymbol}${workRelation}$、$q${chargeRelation}$。`,
        `两者${workRelation === chargeRelation ? '同号' : '异号'}，因此 $${deltaSymbol}${deltaRelation}$。`,
        `即 A 点电势${potential} B 点，电势能${energy}，所以选 ${correctOptionId}。`,
      ],
    };
  }

  const aRelation = combo.potentialGiven === '高于' ? '>0' : '<0';
  const fromRelation = combo.from === 'A' ? aRelation : aRelation === '>0' ? '<0' : '>0';
  return {
    stem:
      `一个负电荷${moveText}，已知 A 点电势${combo.potentialGiven} B 点。` +
      '关于电场力做功与该电荷电势能的变化，下列判断正确的是：',
    typicalErrorNote:
      '忽略了电荷带负电，把正电荷的做功结论直接套到负电荷上，' +
      `会误判电场力做${flipSign(work)}功、电势能${flipEnergy(energy)}。`,
    hints: buildHints(
      '电势高低与电荷正负共同决定电场力做功的正负；电势能变化只由做功正负决定。',
      '先确定起点与终点电势差的正负，再乘以电荷符号得到做功正负，最后由做功正负判断电势能增减。',
      `$${workSymbol}=q(${deltaSymbol})$；本题 $q<0$，$\\varphi_A-\\varphi_B${aRelation}$。`,
    ),
    solutionSteps: [
      `已知 A 点电势${combo.potentialGiven} B 点，即 $\\varphi_A-\\varphi_B${aRelation}$，因此 $${deltaSymbol}${fromRelation}$。`,
      `电场力做功满足 $${workSymbol}=q(${deltaSymbol})$，本题 $q<0$，两者${chargeRelation === fromRelation ? '同号' : '异号'}，所以 $${workSymbol}${workRelation}$，电场力做${work}功。`,
      `电场力做${work}功，电荷的电势能${energy}。`,
      `电场力做${work}功、电势能${energy}，所以选 ${correctOptionId}。`,
    ],
  };
}

export function generateT08Variant(seed: number, now: Date = new Date()): VariantSnapshot {
  assertValidSeed(seed);
  const next = createRandomStream(seed);
  const originalStem = findQuestionById(TEMPLATE_ID)?.stem ?? '';

  for (let attempt = 0; attempt < MAX_CANDIDATES; attempt += 1) {
    const caseData = judge(pick(next, T08_COMBOS));
    const { combo, work, energy, potential } = caseData;
    const options =
      combo.mode === 'forward'
        ? assignOptions(next, [
            { text: forwardOptionText(energy, potential), role: 'correct' },
            { text: forwardOptionText(energy, flipPotential(potential)), role: 'typical' },
            { text: forwardOptionText(flipEnergy(energy), potential), role: 'distractor' },
            { text: forwardOptionText(flipEnergy(energy), flipPotential(potential)), role: 'distractor' },
          ])
        : assignOptions(next, [
            { text: reverseOptionText(work, energy), role: 'correct' },
            { text: reverseOptionText(flipSign(work), flipEnergy(energy)), role: 'typical' },
            { text: reverseOptionText(work, flipEnergy(energy)), role: 'distractor' },
            { text: reverseOptionText(flipSign(work), energy), role: 'distractor' },
          ]);
    if (!options) {
      continue;
    }
    const texts = buildTexts(caseData, options.correctOptionId);
    if (texts.stem === originalStem) {
      continue;
    }

    const sharedParams = {
      mode: combo.mode,
      charge: combo.charge,
      from: combo.from,
      to: combo.to,
      work,
      energy,
      potential,
    };
    return toSnapshot(TEMPLATE_ID, 'condition_combination', seed, now, {
      ...texts,
      options,
      params:
        combo.mode === 'reverse'
          ? { ...sharedParams, potentialGiven: combo.potentialGiven }
          : sharedParams,
    });
  }

  throw new Error(`T08 变式在 ${MAX_CANDIDATES} 组候选条件内没能得到唯一答案，已放弃该组合。`);
}