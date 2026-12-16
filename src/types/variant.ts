import type { QuestionDiagram } from './diagram';
import type { OptionId, QuestionHint, QuestionOption, VariantKind } from './question';

/**
 * 变式快照：某一次练习或回测实际使用的题目内容。
 * 快照由 (templateId, seed) 唯一决定，一旦生成就随任务持久化，
 * 后续再生成不会改写已经存档的历史快照。
 */
export interface VariantSnapshot {
  readonly templateId: string;
  readonly kind: VariantKind;
  /** 确定性种子：相同 templateId + seed 必然得到同一份题面。 */
  readonly seed: number;
  /** 参与计算与复核的参数，便于验证题干、选项和解析是否自洽。 */
  readonly params: Readonly<Record<string, string | number>>;
  readonly stem: string;
  /** 变式同步重绘的配图规格（可选）；纯文字题省略。 */
  readonly diagram?: QuestionDiagram;
  readonly options: readonly QuestionOption[];
  readonly correctOptionId: OptionId;
  readonly typicalWrongOptionId: OptionId;
  readonly typicalErrorNote: string;
  readonly hints: readonly [QuestionHint, QuestionHint, QuestionHint];
  readonly solutionSteps: readonly string[];
  readonly generatedAt: string;
}

/** 全部 30 道题模型（T01—T30）均已接入变式引擎。 */
export const VARIANT_TEMPLATE_IDS = [
  'T01', 'T02', 'T03', 'T04', 'T05', 'T06', 'T07', 'T08', 'T09', 'T10',
  'T11', 'T12', 'T13', 'T14', 'T15', 'T16', 'T17', 'T18', 'T19', 'T20',
  'T21', 'T22', 'T23', 'T24', 'T25', 'T26', 'T27', 'T28', 'T29', 'T30',
] as const;

export type VariantTemplateId = (typeof VARIANT_TEMPLATE_IDS)[number];
