import type { QuestionTemplate } from '../../types/question';
import type { VariantSnapshot } from '../../types/variant';

/** 判断未知数据是否具备变式快照的结构特征（不校验内容正确性）。 */
export function isVariantSnapshot(value: unknown): value is VariantSnapshot {
  if (typeof value !== 'object' || value === null || Array.isArray(value)) {
    return false;
  }
  const candidate = value as Partial<VariantSnapshot>;
  return (
    typeof candidate.templateId === 'string' &&
    typeof candidate.seed === 'number' &&
    typeof candidate.stem === 'string' &&
    Array.isArray(candidate.options) &&
    Array.isArray(candidate.hints) &&
    Array.isArray(candidate.solutionSteps)
  );
}

/**
 * 把快照套到题模型上，得到一个“这一道题本次实际长什么样”的视图。
 * 题号、标题、模块、知识点、错因与变式约束始终来自题模型，
 * 题面、选项、答案、提示与解析始终来自快照，原题因此不会被覆盖。
 */
export function applyVariant(
  template: QuestionTemplate,
  snapshot: VariantSnapshot,
): QuestionTemplate {
  return {
    ...template,
    stem: snapshot.stem,
    ...(snapshot.diagram ? { diagram: snapshot.diagram } : {}),
    options: snapshot.options,
    correctOptionId: snapshot.correctOptionId,
    typicalWrongOptionId: snapshot.typicalWrongOptionId,
    typicalErrorNote: snapshot.typicalErrorNote,
    hints: snapshot.hints,
    solutionSteps: snapshot.solutionSteps,
  };
}
