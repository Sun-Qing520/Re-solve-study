/**
 * 题库数据结构。
 * 首版只服务高考物理，题目来源为 docs/physics-seed-questions.md。
 */

export const OPTION_IDS = ['A', 'B', 'C', 'D'] as const;

export type OptionId = (typeof OPTION_IDS)[number];

/** 错因编码，与题库文档的错因编码表一一对应。 */
export const ERROR_TYPES = [
  'concept_confusion',
  'process_omission',
  'force_analysis',
  'law_condition',
  'direction_sign',
  'calculation',
] as const;

export type ErrorType = (typeof ERROR_TYPES)[number];

export const PHYSICS_MODULES = ['力学', '电磁学', '热学', '光学与波', '近代物理'] as const;

export type PhysicsModule = (typeof PHYSICS_MODULES)[number];

export const VARIANT_KINDS = ['numeric_parameterized', 'condition_combination'] as const;

/** 变式类型：数值参数化重算 / 条件组合改写。 */
export type VariantKind = (typeof VARIANT_KINDS)[number];

/** 三级提示的层级与用途：只提示考点、只提示过程、只提示公式。 */
export const HINT_KINDS = ['concept', 'process', 'formula'] as const;

export type HintKind = (typeof HINT_KINDS)[number];

export type HintLevel = 1 | 2 | 3;

import type { QuestionDiagram } from './diagram';
import type { QuestionDifficulty } from './difficulty';

export interface QuestionOption {
  readonly id: OptionId;
  readonly text: string;
}

export interface QuestionHint {
  readonly level: HintLevel;
  readonly kind: HintKind;
  readonly text: string;
}

export interface QuestionTemplate {
  readonly id: string;
  readonly module: PhysicsModule;
  /** 题目难度分级（基础 / 中档 / 拔高），用于按分数段精准定制题库。 */
  readonly difficulty?: QuestionDifficulty;
  readonly knowledgePoint: string;
  readonly title: string;
  readonly stem: string;
  /** 题目配图规格（可选）；图片题用于矢量图像/电路/轨迹渲染。 */
  readonly diagram?: QuestionDiagram;
  readonly options: readonly QuestionOption[];
  readonly correctOptionId: OptionId;
  readonly typicalWrongOptionId: OptionId;
  /** 典型误选背后的错误机制，用于错因定位。 */
  readonly typicalErrorNote: string;
  readonly errorTypes: readonly ErrorType[];
  readonly hints: readonly [QuestionHint, QuestionHint, QuestionHint];
  readonly solutionSteps: readonly string[];
  readonly variantKind: VariantKind;
  readonly variantConstraints: readonly string[];
}

export const QUESTION_BANK_NOTICE =
  '除题目另有说明外，取重力加速度 $g=10\\,\\mathrm{m/s^2}$；所有题均为单选题。';
