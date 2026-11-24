import type { PhysicsModule, QuestionTemplate } from '../../types/question';
import { electromagneticsQuestions } from './electromagnetics';
import { mechanicsQuestions } from './mechanics';
import { thermalQuestions } from './thermal';

/** 首版种子题库：T01—T12，共 12 道单选题，全部为演示数据。 */
export const questionTemplates: readonly QuestionTemplate[] = [
  ...mechanicsQuestions,
  ...electromagneticsQuestions,
  ...thermalQuestions,
];

export function findQuestionById(id: string): QuestionTemplate | undefined {
  return questionTemplates.find((question) => question.id === id);
}

export function countQuestionsByModule(
  bank: readonly QuestionTemplate[] = questionTemplates,
): ReadonlyMap<PhysicsModule, number> {
  const counts = new Map<PhysicsModule, number>();
  for (const question of bank) {
    counts.set(question.module, (counts.get(question.module) ?? 0) + 1);
  }
  return counts;
}
