import { describe, expect, it } from 'vitest';
import { isQuestionDiagram } from './diagram';

describe('isQuestionDiagram 配图结构校验', () => {
  it('校验合法的各类物理矢量配图与通用图片', () => {
    expect(
      isQuestionDiagram({
        kind: 'vt_graph',
        alt: 'v-t 图像',
        tMax: 6,
        vMin: -4,
        vMax: 8,
        points: [
          { t: 0, v: 8 },
          { t: 4, v: 0 },
        ],
        tTicks: [4],
        vTicks: [8],
      }),
    ).toBe(true);

    expect(
      isQuestionDiagram({
        kind: 'circuit_diagram',
        alt: '闭合电路图',
        emfLabel: 'E',
        rLabel: 'r',
        r1Label: 'R₁',
        r2Label: 'R₂',
        sliderDirection: 'right',
      }),
    ).toBe(true);

    expect(
      isQuestionDiagram({
        kind: 'magnetic_field',
        alt: '有界磁场轨迹图',
        fieldDirection: 'in',
        widthLabel: 'd = 0.2 m',
        angleDeg: 30,
      }),
    ).toBe(true);

    expect(
      isQuestionDiagram({
        kind: 'pv_diagram',
        alt: 'p-V 图像',
        pMax: 2,
        vMax: 4,
        states: [
          { id: 'A', p: 1, v: 1 },
          { id: 'B', p: 1, v: 3 },
        ],
        pTicks: [{ value: 1, label: 'p₀' }],
        vTicks: [{ value: 1, label: 'V₀' }],
      }),
    ).toBe(true);

    expect(
      isQuestionDiagram({
        kind: 'wave_graph',
        alt: '波形图',
        amplitude: 4,
        wavelength: 4,
        xMax: 6,
        direction: 'right',
        markedPoints: [{ label: 'P', x: 1.5 }],
        xTicks: [1, 2, 3, 4],
      }),
    ).toBe(true);

    expect(
      isQuestionDiagram({
        kind: 'ek_nu_graph',
        alt: '光电效应图像',
        nu0: 5,
        nu1: 8,
        ek1: 1.98,
        nuUnit: '10¹⁴ Hz',
        ekUnit: '10⁻¹⁹ J',
      }),
    ).toBe(true);

    expect(
      isQuestionDiagram({
        kind: 'image',
        src: './diagram.png',
        alt: '示意图',
      }),
    ).toBe(true);
  });

  it('拒绝非法或残缺配图对象', () => {
    expect(isQuestionDiagram(null)).toBe(false);
    expect(isQuestionDiagram({ kind: 'unknown', alt: 'x' })).toBe(false);
    expect(isQuestionDiagram({ kind: 'image', src: '', alt: '空路径' })).toBe(false);
    // 安全校验：拒绝外链、协议相对地址、javascript: 与 SVG data URI
    expect(isQuestionDiagram({ kind: 'image', src: 'https://evil.example/x.png', alt: '外链' })).toBe(false);
    expect(isQuestionDiagram({ kind: 'image', src: '//evil.example/x.png', alt: '协议相对' })).toBe(false);
    expect(isQuestionDiagram({ kind: 'image', src: 'javascript:alert(1)', alt: '脚本' })).toBe(false);
    expect(
      isQuestionDiagram({
        kind: 'image',
        src: 'data:image/svg+xml;base64,PHN2Zz48L3N2Zz4=',
        alt: 'SVG 脚本风险',
      }),
    ).toBe(false);
    expect(
      isQuestionDiagram({
        kind: 'image',
        src: 'data:image/png;base64,iVBORw0KGgo=',
        alt: '安全 PNG',
      }),
    ).toBe(true);
    expect(
      isQuestionDiagram({
        kind: 'magnetic_field',
        alt: '角度越界',
        fieldDirection: 'in',
        widthLabel: 'd',
        angleDeg: 120,
      }),
    ).toBe(false);
    expect(
      isQuestionDiagram({
        kind: 'ek_nu_graph',
        alt: 'nu1 小于 nu0',
        nu0: 8,
        nu1: 5,
        ek1: 1.5,
        nuUnit: 'Hz',
        ekUnit: 'J',
      }),
    ).toBe(false);
  });
});
