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
  readonly options: readonly QuestionOption[];
  readonly correctOptionId: OptionId;
  readonly typicalWrongOptionId: OptionId;
  readonly typicalErrorNote: string;
  readonly hints: readonly [QuestionHint, QuestionHint, QuestionHint];
  readonly solutionSteps: readonly string[];
  readonly generatedAt: string;
}

/** 第四阶段接入参数化变式的题目，其余题模型继续使用原题。 */
export const VARIANT_TEMPLATE_IDS = ['T01', 'T02', 'T08'] as const;

export type VariantTemplateId = (typeof VARIANT_TEMPLATE_IDS)[number];
