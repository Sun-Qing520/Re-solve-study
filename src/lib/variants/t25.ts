import { findQuestionById } from '../../data/questions';
import type { VtGraphDiagram } from '../../types/diagram';
import type { VariantSnapshot } from '../../types/variant';
import {
  MAX_CANDIDATES,
  assertValidSeed,
  assignOptions,
  buildHints,
  createRandomStream,
  formatNumber,
  metres,
  metresPerSecond,
  pairMetres,
  pick,
  toSnapshot,
} from './primitives';

const TEMPLATE_ID = 'T25';
const ACCELS = [2, 2.5, 3, 4] as const;
const T1_OPTIONS = [2, 3, 4, 5] as const;
const T2_OPTIONS = [1, 2, 3] as const;

export function generateT25Variant(seed: number, now: Date = new Date()): VariantSnapshot {
  assertValidSeed(seed);
  const next = createRandomStream(seed);
  const originalStem = findQuestionById(TEMPLATE_ID)?.stem ?? '';

  for (let attempt = 0; attempt < MAX_CANDIDATES; attempt += 1) {
    const a = pick(next, ACCELS);
    const t1 = pick(next, T1_OPTIONS);
    const t2 = pick(next, T2_OPTIONS);
    if (t2 >= t1) {
      continue;
    }
    const v0 = a * t1;
    const v2 = -a * t2;
    const tTotal = t1 + t2;
    const s1 = 0.5 * v0 * t1;
    const s2 = 0.5 * Math.abs(v2) * t2;
    const displacement = s1 - s2;
    const distance = s1 + s2;

    if (displacement <= 0 || displacement === s1 || distance === displacement) {
      continue;
    }

    const stem =
      `某质点沿直线运动的 $v\\text{-}t$ 图像如图所示：$t=0$ 时初速度 $v_0=${formatNumber(v0)}\\,\\mathrm{m/s}$，` +
      `在 $0\\sim${formatNumber(t1)}\\,\\mathrm{s}$ 内匀减速至 $0$，随后在 $${formatNumber(t1)}\\sim${formatNumber(tTotal)}\\,\\mathrm{s}$ 内沿反方向匀加速至 ${metresPerSecond(v2)}。` +
      `则 $0\\sim${formatNumber(tTotal)}\\,\\mathrm{s}$ 内质点的位移大小和路程分别为：`;

    if (stem === originalStem && attempt < MAX_CANDIDATES - 1) {
      continue;
    }

    const options = assignOptions(next, [
      { role: 'correct', text: `位移 ${metres(displacement)}，路程 ${metres(distance)}` },
      { role: 'typical', text: `位移 ${metres(distance)}，路程 ${metres(distance)}` },
      { role: 'distractor', text: `位移 ${metres(displacement)}，路程 ${metres(displacement)}` },
      { role: 'distractor', text: `位移 ${metres(s1)}，路程 ${metres(distance)}` },
    ]);
    if (!options) {
      continue;
    }

    const diagram: VtGraphDiagram = {
      kind: 'vt_graph',
      alt: `质点 0 到 ${formatNumber(tTotal)} 秒的 v-t 图像：从 (0, ${formatNumber(v0)}) 直线下降经 (${formatNumber(t1)}, 0) 到 (${formatNumber(tTotal)}, ${formatNumber(v2)})`,
      caption: `图 T25：质点 0~${formatNumber(tTotal)} s 运动的 v-t 图像`,
      tMax: tTotal + 0.5,
      vMin: v2 - Math.max(1, Math.abs(v2) * 0.25),
      vMax: v0 + Math.max(1.5, v0 * 0.2),
      points: [
        { t: 0, v: v0 },
        { t: t1, v: 0 },
        { t: tTotal, v: v2 },
      ],
      tTicks: [t1, tTotal],
      vTicks: [v0, v2],
    };

    return toSnapshot(TEMPLATE_ID, 'numeric_parameterized', seed, now, {
      stem,
      diagram,
      options,
      typicalErrorNote:
        `把 $t$ 轴上、下两块三角形面积直接相加得到 ${pairMetres(distance, distance)}，` +
        `忽略了 $t$ 轴下方围成的面积 ${metres(s2)} 代表反向位移。`,
      hints: buildHints(
        '$v\\text{-}t$ 图像与时间轴围成的有向面积表示位移，面积绝对值之和表示路程。',
        `以 $t=${formatNumber(t1)}\\,\\mathrm{s}$ 为界分别计算 $t$ 轴上方与下方三角形面积，位移用差、路程用和。`,
        '$S_1=\\frac{1}{2}v_0 t_1$，$S_2=\\frac{1}{2}|v_2|t_2$；$x=S_1-S_2$，$s=S_1+S_2$。',
      ),
      solutionSteps: [
        `$0\\sim${formatNumber(t1)}\\,\\mathrm{s}$ 图线在 $t$ 轴上方，正向位移大小 $S_1=\\frac{1}{2}\\times${formatNumber(v0)}\\times${formatNumber(t1)}=${formatNumber(s1)}\\,\\mathrm{m}$。`,
        `$${formatNumber(t1)}\\sim${formatNumber(tTotal)}\\,\\mathrm{s}$ 图线在 $t$ 轴下方，反向位移大小 $S_2=\\frac{1}{2}\\times${formatNumber(Math.abs(v2))}\\times${formatNumber(t2)}=${formatNumber(s2)}\\,\\mathrm{m}$。`,
        `总位移 $x=S_1-S_2=${formatNumber(s1)}-${formatNumber(s2)}=${formatNumber(displacement)}\\,\\mathrm{m}$，总路程 $s=S_1+S_2=${formatNumber(s1)}+${formatNumber(s2)}=${formatNumber(distance)}\\,\\mathrm{m}$。`,
        `所以选 ${options.correctOptionId}。`,
      ],
      params: { v0, t1, t2, v2, s1, s2, displacement, distance },
    });
  }

  throw new Error(`${TEMPLATE_ID} 变式参数在 ${MAX_CANDIDATES} 次尝试内未能满足约束。`);
}
