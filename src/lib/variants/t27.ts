import { findQuestionById } from '../../data/questions';
import type { MagneticFieldDiagram } from '../../types/diagram';
import type { VariantSnapshot } from '../../types/variant';
import {
  MAX_CANDIDATES,
  assertValidSeed,
  assignOptions,
  buildHints,
  createRandomStream,
  formatNumber,
  metres,
  pick,
  toSnapshot,
} from './primitives';

const TEMPLATE_ID = 'T27';
/** 取偶数百分位宽度，保证 d、2d、0.5d、3d 均在两位小数内精确表示，无四舍五入误差。 */
const WIDTHS = [0.1, 0.12, 0.16, 0.18, 0.24, 0.3, 0.36, 0.4] as const;
const DIRECTIONS = ['in', 'out'] as const;

export function generateT27Variant(seed: number, now: Date = new Date()): VariantSnapshot {
  assertValidSeed(seed);
  const next = createRandomStream(seed);
  const originalStem = findQuestionById(TEMPLATE_ID)?.stem ?? '';

  for (let attempt = 0; attempt < MAX_CANDIDATES; attempt += 1) {
    const d = pick(next, WIDTHS);
    const fieldDirection = pick(next, DIRECTIONS);
    const angleDeg = 30;
    const radius = d * 2; // d / sin(30°) = 2d
    const wrongHalf = d * 0.5;
    const wrongTriple = d * 3;
    const dirText = fieldDirection === 'in' ? '垂直纸面向里' : '垂直纸面向外';

    const stem =
      `如图所示，宽为 $d=${formatNumber(d)}\\,\\mathrm{m}$ 的有界匀强磁场${dirText}。` +
      `一不计重力的带电粒子以速度 $v$ 垂直左边界射入磁场，从右边界射出时速度方向相对入射方向偏转了 $${angleDeg}^\\circ$。` +
      `则该粒子在磁场中做匀速圆周运动的轨道半径 $R$ 为：`;

    if (stem === originalStem && attempt < MAX_CANDIDATES - 1) {
      continue;
    }

    const options = assignOptions(next, [
      { role: 'correct', text: metres(radius) },
      { role: 'typical', text: metres(wrongHalf) },
      { role: 'distractor', text: metres(d) },
      { role: 'distractor', text: metres(wrongTriple) },
    ]);
    if (!options) {
      continue;
    }

    const diagram: MagneticFieldDiagram = {
      kind: 'magnetic_field',
      alt: `宽为 d=${formatNumber(d)}m 的${dirText}匀强磁场区域，粒子垂直左边界射入并偏转 ${angleDeg} 度后射出`,
      caption: `图 T27：有界匀强磁场轨迹图（d = ${formatNumber(d)} m）`,
      fieldDirection,
      widthLabel: `d = ${formatNumber(d)} m`,
      angleDeg,
      entryLabel: 'v',
    };

    return toSnapshot(TEMPLATE_ID, 'numeric_parameterized', seed, now, {
      stem,
      diagram,
      options,
      typicalErrorNote:
        `把几何关系 $\\sin30^\\circ=\\frac{d}{R}$ 写反成 $R=d\\sin30^\\circ=${formatNumber(wrongHalf)}\\,\\mathrm{m}$，算出的半径比磁场宽度还小。`,
      hints: buildHints(
        '带电粒子在匀强磁场中做圆周运动时，速度偏转角等于轨迹所对的圆心角。',
        '过入射点作速度垂线定圆心在左边界上，构造斜边为 $R$、圆心角对边为 $d$ 的直角三角形。',
        '$\\sin\\theta=\\frac{d}{R}\\Rightarrow R=\\frac{d}{\\sin\\theta}$。',
      ),
      solutionSteps: [
        '粒子垂直左边界入射，洛伦兹力沿左边界方向，圆心一定位于左边界直线上。',
        `速度偏转角 $\\theta=${angleDeg}^\\circ$ 等于圆心角，由几何关系得 $\\sin30^\\circ=\\frac{d}{R}$。`,
        `代入 $d=${formatNumber(d)}\\,\\mathrm{m}$，解得 $R=\\frac{${formatNumber(d)}}{0.5}=${formatNumber(radius)}\\,\\mathrm{m}$。`,
        `所以选 ${options.correctOptionId}。`,
      ],
      params: { d, angleDeg, fieldDirection, radius },
    });
  }

  throw new Error(`${TEMPLATE_ID} 变式参数在 ${MAX_CANDIDATES} 次尝试内未能满足约束。`);
}
