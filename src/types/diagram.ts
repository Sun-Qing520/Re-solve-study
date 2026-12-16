/**
 * 高考物理配图与图像题数据结构。
 * 采用可序列化的声明式规格描述矢量图（v-t 图、电路图、磁场轨迹、p-V 图、波形图、光电效应图），
 * 同时保留通用静态图片（image）回退，确保：
 * 1. 变式引擎生成新参数时可同步重绘配图数值与刻度；
 * 2. 完整支持 localStorage、JSON 备份与 A4 考前讲义矢量打印；
 * 3. 纯前端离线可用，无外部图床依赖。
 */

export const DIAGRAM_KINDS = [
  'vt_graph',
  'circuit_diagram',
  'magnetic_field',
  'pv_diagram',
  'wave_graph',
  'ek_nu_graph',
  'image',
] as const;

export type DiagramKind = (typeof DIAGRAM_KINDS)[number];

export interface VtGraphPoint {
  readonly t: number;
  readonly v: number;
  readonly label?: string;
}

export interface VtGraphDiagram {
  readonly kind: 'vt_graph';
  readonly alt: string;
  readonly caption?: string;
  readonly tMax: number;
  readonly vMin: number;
  readonly vMax: number;
  readonly points: readonly VtGraphPoint[];
  readonly tTicks: readonly number[];
  readonly vTicks: readonly number[];
}

export interface CircuitDiagram {
  readonly kind: 'circuit_diagram';
  readonly alt: string;
  readonly caption?: string;
  readonly emfLabel: string;
  readonly rLabel: string;
  readonly r1Label: string;
  readonly r2Label: string;
  readonly sliderDirection?: 'left' | 'right';
}

export interface MagneticFieldDiagram {
  readonly kind: 'magnetic_field';
  readonly alt: string;
  readonly caption?: string;
  /** in 表示垂直纸面向里（×），out 表示垂直纸面向外（·）。 */
  readonly fieldDirection: 'in' | 'out';
  readonly widthLabel: string;
  /** 粒子出射速度与水平方向夹角（度），30–60 之间视觉最佳。 */
  readonly angleDeg: number;
  readonly entryLabel?: string;
  readonly exitLabel?: string;
}

export interface PvStatePoint {
  readonly id: string;
  readonly p: number;
  readonly v: number;
}

export interface PvAxisTick {
  readonly value: number;
  readonly label: string;
}

export interface PvDiagram {
  readonly kind: 'pv_diagram';
  readonly alt: string;
  readonly caption?: string;
  readonly pMax: number;
  readonly vMax: number;
  readonly states: readonly PvStatePoint[];
  readonly pTicks: readonly PvAxisTick[];
  readonly vTicks: readonly PvAxisTick[];
}

export interface WaveMarkedPoint {
  readonly label: string;
  readonly x: number;
}

export interface WaveGraphDiagram {
  readonly kind: 'wave_graph';
  readonly alt: string;
  readonly caption?: string;
  /** 振幅 A（单位 cm） */
  readonly amplitude: number;
  /** 波长 λ（单位 m） */
  readonly wavelength: number;
  /** 横轴最大刻度（单位 m） */
  readonly xMax: number;
  /** 波的传播方向 */
  readonly direction: 'right' | 'left';
  readonly markedPoints: readonly WaveMarkedPoint[];
  readonly xTicks: readonly number[];
}

export interface EkNuGraphDiagram {
  readonly kind: 'ek_nu_graph';
  readonly alt: string;
  readonly caption?: string;
  /** 截止频率 ν0 数值 */
  readonly nu0: number;
  /** 图线上已知点的频率 ν1 */
  readonly nu1: number;
  /** 图线上已知点的最大初动能 Ek1 */
  readonly ek1: number;
  readonly nuUnit: string;
  readonly ekUnit: string;
}

export interface ImageDiagram {
  readonly kind: 'image';
  readonly src: string;
  readonly alt: string;
  readonly caption?: string;
}

export type QuestionDiagram =
  | VtGraphDiagram
  | CircuitDiagram
  | MagneticFieldDiagram
  | PvDiagram
  | WaveGraphDiagram
  | EkNuGraphDiagram
  | ImageDiagram;

function isPlainObject(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function isFiniteNum(value: unknown): value is number {
  return typeof value === 'number' && Number.isFinite(value);
}

function isNonEmptyStr(value: unknown): value is string {
  return typeof value === 'string' && value.trim().length > 0;
}

function isSafeImageSrc(src: unknown): src is string {
  if (!isNonEmptyStr(src)) {
    return false;
  }
  const trimmed = src.trim();
  // 仅允许本地相对/根路径（拒绝 // 协议相对外链）或安全位图 base64，防止备份导入注入外链跟踪或 SVG/JS 脚本
  if (/^\.\//.test(trimmed) || /^\/(?!\/)/.test(trimmed)) {
    return !/[<>"'\s]/.test(trimmed);
  }
  return /^data:image\/(png|jpeg|webp);base64,[A-Za-z0-9+/=]+$/.test(trimmed);
}

/** 运行时校验未知数据是否为合法的配图对象，供本地存储与备份导入复用。 */
export function isQuestionDiagram(value: unknown): value is QuestionDiagram {
  if (!isPlainObject(value)) {
    return false;
  }
  if (!isNonEmptyStr(value.alt)) {
    return false;
  }
  if (value.caption !== undefined && typeof value.caption !== 'string') {
    return false;
  }

  switch (value.kind) {
    case 'vt_graph':
      return (
        isFiniteNum(value.tMax) &&
        value.tMax > 0 &&
        isFiniteNum(value.vMin) &&
        isFiniteNum(value.vMax) &&
        value.vMax > value.vMin &&
        Array.isArray(value.points) &&
        value.points.length >= 2 &&
        value.points.every(
          (p) => isPlainObject(p) && isFiniteNum(p.t) && isFiniteNum(p.v),
        ) &&
        Array.isArray(value.tTicks) &&
        value.tTicks.every(isFiniteNum) &&
        Array.isArray(value.vTicks) &&
        value.vTicks.every(isFiniteNum)
      );

    case 'circuit_diagram':
      return (
        isNonEmptyStr(value.emfLabel) &&
        isNonEmptyStr(value.rLabel) &&
        isNonEmptyStr(value.r1Label) &&
        isNonEmptyStr(value.r2Label) &&
        (value.sliderDirection === undefined ||
          value.sliderDirection === 'left' ||
          value.sliderDirection === 'right')
      );

    case 'magnetic_field':
      return (
        (value.fieldDirection === 'in' || value.fieldDirection === 'out') &&
        isNonEmptyStr(value.widthLabel) &&
        isFiniteNum(value.angleDeg) &&
        value.angleDeg > 0 &&
        value.angleDeg < 90
      );

    case 'pv_diagram':
      return (
        isFiniteNum(value.pMax) &&
        value.pMax > 0 &&
        isFiniteNum(value.vMax) &&
        value.vMax > 0 &&
        Array.isArray(value.states) &&
        value.states.length >= 2 &&
        value.states.every(
          (s) => isPlainObject(s) && isNonEmptyStr(s.id) && isFiniteNum(s.p) && isFiniteNum(s.v),
        ) &&
        Array.isArray(value.pTicks) &&
        value.pTicks.every(
          (t) => isPlainObject(t) && isFiniteNum(t.value) && isNonEmptyStr(t.label),
        ) &&
        Array.isArray(value.vTicks) &&
        value.vTicks.every(
          (t) => isPlainObject(t) && isFiniteNum(t.value) && isNonEmptyStr(t.label),
        )
      );

    case 'wave_graph':
      return (
        isFiniteNum(value.amplitude) &&
        value.amplitude > 0 &&
        isFiniteNum(value.wavelength) &&
        value.wavelength > 0 &&
        isFiniteNum(value.xMax) &&
        value.xMax > 0 &&
        (value.direction === 'right' || value.direction === 'left') &&
        Array.isArray(value.markedPoints) &&
        value.markedPoints.every(
          (p) => isPlainObject(p) && isNonEmptyStr(p.label) && isFiniteNum(p.x),
        ) &&
        Array.isArray(value.xTicks) &&
        value.xTicks.every(isFiniteNum)
      );

    case 'ek_nu_graph':
      return (
        isFiniteNum(value.nu0) &&
        value.nu0 > 0 &&
        isFiniteNum(value.nu1) &&
        value.nu1 > value.nu0 &&
        isFiniteNum(value.ek1) &&
        value.ek1 > 0 &&
        isNonEmptyStr(value.nuUnit) &&
        isNonEmptyStr(value.ekUnit)
      );

    case 'image':
      return isSafeImageSrc(value.src);

    default:
      return false;
  }
}
