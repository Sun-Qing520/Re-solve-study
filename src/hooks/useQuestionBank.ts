import { useMemo } from 'react';
import { PHYSICS_MODULES } from '../types/question';
import type { PhysicsModule, QuestionTemplate } from '../types/question';
import { questionTemplates } from '../data/questions';

export interface ModuleCount {
  readonly module: PhysicsModule;
  readonly count: number;
}

export interface QuestionBankView {
  readonly bank: readonly QuestionTemplate[];
  readonly total: number;
  readonly moduleCounts: readonly ModuleCount[];
}

/** 题库读取入口：题模型库、今日、学习记录都从这里取真实计数。 */
export function useQuestionBank(): QuestionBankView {
  return useMemo(() => {
    const moduleCounts = PHYSICS_MODULES.map((module) => ({
      module,
      count: questionTemplates.filter((question) => question.module === module).length,
    })).filter((entry) => entry.count > 0);

    return {
      bank: questionTemplates,
      total: questionTemplates.length,
      moduleCounts,
    };
  }, []);
}
