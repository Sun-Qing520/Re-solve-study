import { findQuestionById } from '../../data/questions';
import type { EkNuGraphDiagram } from '../../types/diagram';
import type { VariantSnapshot } from '../../types/variant';
import {
  MAX_CANDIDATES,
  assertValidSeed,
  assignOptions,
  buildHints,
  createRandomStream,
  formatNumber,
  pick,
  toSnapshot,
} from './primitives';

const TEMPLATE_ID = 'T30';
const NU0_VALUES = [3, 4, 5, 6] as const; // × 10^14 Hz
const DELTA_NU_VALUES = [2, 3, 4, 5] as const; // × 10^14 Hz
const PLANCK = 6.6; // × 10^-34 J·s

export function generateT30Variant(seed: number, now: Date = new Date()): VariantSnapshot {
  assertValidSeed(seed);
  const next = createRandomStream(seed);
  const originalStem = findQuestionById(TEMPLATE_ID)?.stem ?? '';

  for (let attempt = 0; attempt < MAX_CANDIDATES; attempt += 1) {
    const nu0 = pick(next, NU0_VALUES);
    const deltaNu = pick(next, DELTA_NU_VALUES);
    const nu1 = nu0 + deltaNu;

    // Ek1 (×10^-19 J) = (6.6×10^-34) * (deltaNu×10^14) / 10^-19 = 0.66 * deltaNu
    const ek1 = Number((0.66 * deltaNu).toFixed(2));
    const w0 = Number((0.66 * nu0).toFixed(2));
    const wrongH = Number(((ek1 * 10) / nu1).toFixed(2));
    const wrongW0FromWrongH = Number(((wrongH * nu0) / 10).toFixed(2));
    const wrongW0Total = Number((0.66 * nu1).toFixed(2));

    if (w0 === ek1 || wrongH === PLANCK) {
      continue;
    }

    const stem =
      `某金属发生光电效应时，光电子的最大初动能 $E_{km}$ 与入射光频率 $\\nu$ 的关系图像如图所示。` +
      `已知截止频率 $\\nu_0=${formatNumber(nu0)}\\times10^{14}\\,\\mathrm{Hz}$，当入射光频率为 $\\nu_1=${formatNumber(nu1)}\\times10^{14}\\,\\mathrm{Hz}$ 时，` +
      `最大初动能 $E_{k1}=${formatNumber(ek1)}\\times10^{-19}\\,\\mathrm{J}$。则由图像求得的普朗克常量 $h$ 和该金属的逸出功 $W_0$ 分别为：`;

    if (stem === originalStem && attempt < MAX_CANDIDATES - 1) {
      continue;
    }

    const options = assignOptions(next, [
      {
        role: 'correct',
        text: `$h=${formatNumber(PLANCK)}\\times10^{-34}\\,\\mathrm{J\\cdot s}$，$W_0=${formatNumber(w0)}\\times10^{-19}\\,\\mathrm{J}$`,
      },
      {
        role: 'typical',
        text: `$h=${formatNumber(wrongH)}\\times10^{-34}\\,\\mathrm{J\\cdot s}$，$W_0=${formatNumber(wrongW0FromWrongH)}\\times10^{-19}\\,\\mathrm{J}$`,
      },
      {
        role: 'distractor',
        text: `$h=${formatNumber(PLANCK)}\\times10^{-34}\\,\\mathrm{J\\cdot s}$，$W_0=${formatNumber(wrongW0Total)}\\times10^{-19}\\,\\mathrm{J}$`,
      },
      {
        role: 'distractor',
        text: `$h=${formatNumber(PLANCK)}\\times10^{-34}\\,\\mathrm{J\\cdot s}$，$W_0=${formatNumber(ek1)}\\times10^{-19}\\,\\mathrm{J}$`,
      },
    ]);
    if (!options) {
      continue;
    }

    const diagram: EkNuGraphDiagram = {
      kind: 'ek_nu_graph',
      alt: `光电效应 Ek-ν 图像：截止频率 ${formatNumber(nu0)}×10^14 Hz，过点 (${formatNumber(nu1)}×10^14 Hz, ${formatNumber(ek1)}×10^-19 J)`,
      caption: `图 T30：光电效应 Ek-ν 关系图像（ν₀ = ${formatNumber(nu0)}×10¹⁴ Hz）`,
      nu0,
      nu1,
      ek1,
      nuUnit: '10¹⁴ Hz',
      ekUnit: '10⁻¹⁹ J',
    };

    return toSnapshot(TEMPLATE_ID, 'numeric_parameterized', seed, now, {
      stem,
      diagram,
      options,
      typicalErrorNote:
        `直接用坐标比值 $E_{k1}/\\nu_1$ 当斜率算出了 $h=${formatNumber(wrongH)}\\times10^{-34}\\,\\mathrm{J\\cdot s}$，忽略了直线横截距为截止频率 $\\nu_0$。`,
      hints: buildHints(
        '光电效应图像 $E_{km}=h\\nu-W_0$ 是一条不过原点的直线，斜率为 $h$，横截距为截止频率 $\\nu_0$。',
        '用直线上的两点 $(\\nu_0,0)$ 与 $(\\nu_1,E_{k1})$ 求斜率 $h$，再用 $W_0=h\\nu_0$ 求逸出功。',
        '$h=\\frac{E_{k1}}{\\nu_1-\\nu_0}$，$W_0=h\\nu_0$。',
      ),
      solutionSteps: [
        '由光电效应方程 $E_{km}=h\\nu-W_0=h(\\nu-\\nu_0)$，图线斜率等于普朗克常量 $h$。',
        `$h=\\frac{E_{k1}-0}{\\nu_1-\\nu_0}=\\frac{${formatNumber(ek1)}\\times10^{-19}}{(${formatNumber(nu1)}-${formatNumber(nu0)})\\times10^{14}}=${formatNumber(PLANCK)}\\times10^{-34}\\,\\mathrm{J\\cdot s}$。`,
        `逸出功 $W_0=h\\nu_0=${formatNumber(PLANCK)}\\times10^{-34}\\times${formatNumber(nu0)}\\times10^{14}=${formatNumber(w0)}\\times10^{-19}\\,\\mathrm{J}$。`,
        `所以选 ${options.correctOptionId}。`,
      ],
      params: { nu0, nu1, ek1, w0 },
    });
  }

  throw new Error(`${TEMPLATE_ID} 变式参数在 ${MAX_CANDIDATES} 次尝试内未能满足约束。`);
}
