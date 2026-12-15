import type { PhysicsModule, QuestionTemplate } from '../../types/question';
import { electromagneticsQuestions } from './electromagnetics';
import { mechanicsQuestions } from './mechanics';
import { modernPhysicsQuestions } from './modernPhysics';
import { opticsWaveQuestions } from './opticsWave';
import { thermalQuestions } from './thermal';

/** 种子题库：T01—T24，共 24 道单选题，全部为演示数据。 */
export const questionTemplates: readonly QuestionTemplate[] = [
  ...mechanicsQuestions,
  ...electromagneticsQuestions,
  ...thermalQuestions,
  ...opticsWaveQuestions,
  ...modernPhysicsQuestions,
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
