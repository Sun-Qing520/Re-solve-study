import { findQuestionById } from '../../data/questions';
import type { CircuitDiagram } from '../../types/diagram';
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

const TEMPLATE_ID = 'T26';

interface CircuitScenario {
  readonly id: string;
  readonly r2Change: 'increase' | 'decrease';
  readonly moveDesc: string;
  readonly sliderDirection: 'left' | 'right';
  readonly emfLabel: string;
  readonly rLabel: string;
  readonly r1Label: string;
  readonly r2Label: string;
}

const SCENARIOS: readonly CircuitScenario[] = [
  {
    id: 'decrease_r2_up',
    r2Change: 'decrease',
    moveDesc: '向上滑动，使滑动变阻器 $R_2$ 接入电路的阻值减小',
    sliderDirection: 'left',
    emfLabel: 'E',
    rLabel: 'r',
    r1Label: 'R₁',
    r2Label: 'R₂',
  },
  {
    id: 'decrease_r2_named',
    r2Change: 'decrease',
    moveDesc: '向上移动，使变阻器 $R$ 接入电路的有效阻值减小',
    sliderDirection: 'left',
    emfLabel: 'E',
    rLabel: 'r',
    r1Label: 'R₀',
    r2Label: 'R',
  },
  {
    id: 'increase_r2_named',
    r2Change: 'increase',
    moveDesc: '向下移动，使变阻器 $R$ 接入电路的有效阻值增大',
    sliderDirection: 'right',
    emfLabel: 'E',
    rLabel: 'r',
    r1Label: 'R₀',
    r2Label: 'R',
  },
  {
    id: 'decrease_r2_numeric',
    r2Change: 'decrease',
    moveDesc: '向上滑动，使 $R_2$ 接入电路的阻值由 $6\\,\\Omega$ 减小至 $3\\,\\Omega$',
    sliderDirection: 'left',
    emfLabel: 'E=6V',
    rLabel: 'r=1Ω',
    r1Label: 'R₁=2Ω',
    r2Label: 'R₂',
  },
  {
    id: 'increase_r2_numeric',
    r2Change: 'increase',
    moveDesc: '向下滑动，使 $R_2$ 接入电路的阻值由 $3\\,\\Omega$ 增大至 $6\\,\\Omega$',
    sliderDirection: 'right',
    emfLabel: 'E=6V',
    rLabel: 'r=1Ω',
    r1Label: 'R₁=2Ω',
    r2Label: 'R₂',
  },
  {
    id: 'decrease_r2_12v',
    r2Change: 'decrease',
    moveDesc: '向上滑动，使 $R_2$ 接入电路的阻值由 $8\\,\\Omega$ 减小至 $4\\,\\Omega$',
    sliderDirection: 'left',
    emfLabel: 'E=12V',
    rLabel: 'r=2Ω',
    r1Label: 'R₁=4Ω',
    r2Label: 'R₂',
  },
  {
    id: 'increase_r2_12v',
    r2Change: 'increase',
    moveDesc: '向下滑动，使 $R_2$ 接入电路的阻值由 $4\\,\\Omega$ 增大至 $8\\,\\Omega$',
    sliderDirection: 'right',
    emfLabel: 'E=12V',
    rLabel: 'r=2Ω',
    r1Label: 'R₁=4Ω',
    r2Label: 'R₂',
  },
];

export function generateT26Variant(seed: number, now: Date = new Date()): VariantSnapshot {
  assertValidSeed(seed);
  const next = createRandomStream(seed);
  const originalStem = findQuestionById(TEMPLATE_ID)?.stem ?? '';

  for (let attempt = 0; attempt < MAX_CANDIDATES; attempt += 1) {
    const scenario = pick(next, SCENARIOS);
    const stem =
      `如图所示电路中，电源电动势为 $E$、内阻为 $r$，定值电阻与滑动变阻器串联，电压表 V 并联在滑动变阻器两端，两电表均为理想电表。` +
      `若将滑片 P ${scenario.moveDesc}，则两电表示数的变化情况为：`;

    if (stem === originalStem && attempt < MAX_CANDIDATES - 1) {
      continue;
    }

    const r2Inc = scenario.r2Change === 'increase';
    const currentTrend = r2Inc ? '减小' : '增大';
    const voltageTrend = r2Inc ? '增大' : '减小';
    const wrongVoltageTrend = r2Inc ? '减小' : '增大';
    const wrongCurrentTrend = r2Inc ? '增大' : '减小';

    const options = assignOptions(next, [
      { role: 'correct', text: `电流表 A 示数${currentTrend}，电压表 V 示数${voltageTrend}` },
      { role: 'typical', text: `电流表 A 示数${currentTrend}，电压表 V 示数${wrongVoltageTrend}` },
      { role: 'distractor', text: `电流表 A 示数${wrongCurrentTrend}，电压表 V 示数${voltageTrend}` },
      { role: 'distractor', text: `电流表 A 示数${wrongCurrentTrend}，电压表 V 示数${wrongVoltageTrend}` },
    ]);
    if (!options) {
      continue;
    }

    const diagram: CircuitDiagram = {
      kind: 'circuit_diagram',
      alt: `闭合电路动态分析图：电源 ${scenario.emfLabel}、内阻 ${scenario.rLabel} 与定值电阻 ${scenario.r1Label}、滑动变阻器 ${scenario.r2Label} 串联，电压表 V 测变阻器两端电压`,
      caption: `图 T26：闭合电路动态分析图（滑片${r2Inc ? '向下' : '向上'}移动）`,
      emfLabel: scenario.emfLabel,
      rLabel: scenario.rLabel,
      r1Label: scenario.r1Label,
      r2Label: scenario.r2Label,
      sliderDirection: scenario.sliderDirection,
    };

    return toSnapshot(TEMPLATE_ID, 'condition_combination', seed, now, {
      stem,
      diagram,
      options,
      typicalErrorNote:
        `误以为干路电流${currentTrend}时滑动变阻器两端电压也跟着${currentTrend}，忽略了 $U_V=E-I(R_{\\text{定}}+r)$ 的反向联动关系。`,
      hints: buildHints(
        '串联动态电路按「局部电阻变化 → 总电阻 → 干路电流 → 目标电压」顺序分析。',
        '将定值电阻与电源内阻合并等效为新的内阻，用路端电压思路判断滑动变阻器两端电压。',
        '$I=\\frac{E}{R_{\\text{定}}+R_{\\text{滑}}+r}$，$U_V=E-I(R_{\\text{定}}+r)$。',
      ),
      solutionSteps: [
        `滑动变阻器接入阻值${r2Inc ? '增大' : '减小'}，闭合电路总电阻随之${r2Inc ? '增大' : '减小'}。`,
        `由闭合电路欧姆定律 $I=\\frac{E}{R_{\\text{总}}}$，干路电流 $I$ ${currentTrend}，因此电流表 A 示数${currentTrend}。`,
        `电压表测滑动变阻器两端电压，$U_V=E-I(R_{\\text{定}}+r)$；因电流 $I$ ${currentTrend}，故 $U_V$ ${voltageTrend}，电压表 V 示数${voltageTrend}。`,
        `所以选 ${options.correctOptionId}。`,
      ],
      params: { scenario: scenario.id, r2Change: scenario.r2Change },
    });
  }

  throw new Error(`${TEMPLATE_ID} 变式参数在 ${MAX_CANDIDATES} 次尝试内未能满足约束。`);
}
