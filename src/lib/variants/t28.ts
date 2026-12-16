import { findQuestionById } from '../../data/questions';
import type { PvDiagram } from '../../types/diagram';
import type { VariantSnapshot } from '../../types/variant';
import {
  MAX_CANDIDATES,
  assertValidSeed,
  assignOptions,
  buildHints,
  createRandomStream,
  formatNumber,
  joules,
  pick,
  toSnapshot,
} from './primitives';

const TEMPLATE_ID = 'T28';
const P0_VALUES = [1, 1.5, 2] as const; // × 10^5 Pa
const V0_VALUES = [1, 2, 3] as const; // × 10^-3 m^3
const MULTIPLIERS = [2, 3, 4] as const;
const DELTA_U_VALUES = [150, 200, 250, 350, 450, 500] as const;

export function generateT28Variant(seed: number, now: Date = new Date()): VariantSnapshot {
  assertValidSeed(seed);
  const next = createRandomStream(seed);
  const originalStem = findQuestionById(TEMPLATE_ID)?.stem ?? '';

  for (let attempt = 0; attempt < MAX_CANDIDATES; attempt += 1) {
    const p0Factor = pick(next, P0_VALUES);
    const v0Factor = pick(next, V0_VALUES);
    const mult = pick(next, MULTIPLIERS);
    const deltaU = pick(next, DELTA_U_VALUES);

    // W_out = (p0Factor * 10^5) * ((mult - 1) * v0Factor * 10^-3) = p0Factor * (mult - 1) * v0Factor * 100 J
    const workOut = Math.round(p0Factor * (mult - 1) * v0Factor * 100);
    const qCorrect = deltaU + workOut;
    const qWrongSign = Math.abs(deltaU - workOut);

    if (qWrongSign === 0 || qWrongSign === deltaU || qWrongSign === workOut || deltaU === workOut) {
      continue;
    }

    const stem =
      `一定质量的理想气体经历如图所示的 $A\\to B\\to C$ 状态变化：其中 $A\\to B$ 为等压膨胀，压强 $p_0=${formatNumber(p0Factor)}\\times10^5\\,\\mathrm{Pa}$，` +
      `体积由 $V_0=${formatNumber(v0Factor)}\\times10^{-3}\\,\\mathrm{m^3}$ 增至 $${mult}V_0$；$B\\to C$ 为等容降压。` +
      `已知 $A\\to B$ 过程中气体内能增加了 ${joules(deltaU)}，则该过程中气体吸收的热量 $Q$ 为：`;

    if (stem === originalStem && attempt < MAX_CANDIDATES - 1) {
      continue;
    }

    const options = assignOptions(next, [
      { role: 'correct', text: joules(qCorrect) },
      { role: 'typical', text: joules(qWrongSign) },
      { role: 'distractor', text: joules(workOut) },
      { role: 'distractor', text: joules(deltaU) },
    ]);
    if (!options) {
      continue;
    }

    const diagram: PvDiagram = {
      kind: 'pv_diagram',
      alt: `理想气体 p-V 图像：A(V0, p0) 水平等压膨胀至 B(${mult}V0, p0)，再竖直等容降压至 C(${mult}V0, 0.5p0)`,
      caption: `图 T28：理想气体状态变化 p-V 图像（V₀ → ${mult}V₀）`,
      pMax: 1.3,
      vMax: mult + 0.6,
      states: [
        { id: 'A', p: 1, v: 1 },
        { id: 'B', p: 1, v: mult },
        { id: 'C', p: 0.5, v: mult },
      ],
      pTicks: [
        { value: 0.5, label: '0.5p₀' },
        { value: 1, label: 'p₀' },
      ],
      vTicks: [
        { value: 1, label: 'V₀' },
        { value: mult, label: `${mult}V₀` },
      ],
    };

    return toSnapshot(TEMPLATE_ID, 'numeric_parameterized', seed, now, {
      stem,
      diagram,
      options,
      typicalErrorNote:
        `把等压膨胀对外做的功 ${joules(workOut)} 误代入为正的 $W$，导致错算出 $|\\Delta U-W_{\\text{外}}|=${formatNumber(qWrongSign)}\\,\\mathrm{J}$。`,
      hints: buildHints(
        '$p\\text{-}V$ 图像中过程线与横轴围成的面积表示做功大小；气体膨胀对外做功时 $W<0$。',
        '先由矩形面积 $p_0\\Delta V$ 求对外做功，再以负值代入热力学第一定律 $\\Delta U=Q+W$。',
        '$W=-p_0(V_B-V_A)$，$Q=\\Delta U-W=\\Delta U+p_0\\Delta V$。',
      ),
      solutionSteps: [
        `$A\\to B$ 为等压膨胀，体积增量 $\\Delta V=${mult}V_0-V_0=${mult - 1}V_0=${formatNumber((mult - 1) * v0Factor)}\\times10^{-3}\\,\\mathrm{m^3}$。`,
        `气体对外做功 $W_{\\text{外}}=p_0\\Delta V=${formatNumber(p0Factor)}\\times10^5\\times${formatNumber((mult - 1) * v0Factor)}\\times10^{-3}=${formatNumber(workOut)}\\,\\mathrm{J}$，故 $W=-${formatNumber(workOut)}\\,\\mathrm{J}$。`,
        `由热力学第一定律 $\\Delta U=Q+W$，得 $Q=\\Delta U-W=${formatNumber(deltaU)}-(-${formatNumber(workOut)})=${formatNumber(qCorrect)}\\,\\mathrm{J}$。`,
        `所以选 ${options.correctOptionId}。`,
      ],
      params: { p0Factor, v0Factor, mult, deltaU, workOut, qCorrect },
    });
  }

  throw new Error(`${TEMPLATE_ID} 变式参数在 ${MAX_CANDIDATES} 次尝试内未能满足约束。`);
}
