import type { PhysicsModule, QuestionTemplate } from '../../types/question';
import { resolveQuestionDifficulty } from '../difficultyMap';
import { electromagneticsQuestions } from './electromagnetics';
import { mechanicsQuestions } from './mechanics';
import { modernPhysicsQuestions } from './modernPhysics';
import { opticsWaveQuestions } from './opticsWave';
import { thermalQuestions } from './thermal';

/** 种子题库：T01—T30，共 30 道单选题（含 6 道常考图片题），每道题附带难度分级。 */
export const questionTemplates: readonly QuestionTemplate[] = [
  ...mechanicsQuestions,
  ...electromagneticsQuestions,
  ...thermalQuestions,
  ...opticsWaveQuestions,
  ...modernPhysicsQuestions,
].map((question) => ({
  ...question,
  difficulty: question.difficulty ?? resolveQuestionDifficulty(question.id),
}));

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
