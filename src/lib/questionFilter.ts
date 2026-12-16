import type { QuestionDifficulty } from '../types/difficulty';
import type { ErrorType, PhysicsModule, QuestionTemplate } from '../types/question';

/** 题模型库的检索条件：模块、关键词（题号/标题/知识点）、错因、难度与是否仅含图取交集。 */
export interface BankFilter {
  readonly module: PhysicsModule | '全部';
  readonly keyword: string;
  readonly errorType: ErrorType | '全部';
  readonly difficulty?: QuestionDifficulty | '全部';
  readonly diagramOnly?: boolean;
}

export const DEFAULT_BANK_FILTER: BankFilter = {
  module: '全部',
  keyword: '',
  errorType: '全部',
  difficulty: '全部',
  diagramOnly: false,
};

/**
 * 纯函数筛选：模块精确匹配、错因包含匹配、关键词对题号/标题/知识点做大小写不敏感的子串匹配。
 * 关键词两端空白会被忽略；空关键词不过滤。
 */
export function filterQuestionBank(
  bank: readonly QuestionTemplate[],
  filter: BankFilter,
): readonly QuestionTemplate[] {
  const keyword = filter.keyword.trim().toLowerCase();
  return bank.filter((question) => {
    if (filter.module !== '全部' && question.module !== filter.module) {
      return false;
    }
    if (filter.errorType !== '全部' && !question.errorTypes.includes(filter.errorType)) {
      return false;
    }
    if (filter.difficulty && filter.difficulty !== '全部' && question.difficulty !== filter.difficulty) {
      return false;
    }
    if (filter.diagramOnly && !question.diagram) {
      return false;
    }
    if (keyword !== '') {
      const haystack = `${question.id} ${question.title} ${question.knowledgePoint}`.toLowerCase();
      if (!haystack.includes(keyword)) {
        return false;
      }
    }
    return true;
  });
}

/** 统计已接入变式引擎的题目与尚未接入的题号，供界面动态文案使用。 */
export function variantCoverage(
  bank: readonly QuestionTemplate[],
  isSupported: (templateId: string) => boolean,
): { readonly supportedCount: number; readonly unsupportedIds: readonly string[] } {
  const unsupportedIds: string[] = [];
  let supportedCount = 0;
  for (const question of bank) {
    if (isSupported(question.id)) {
      supportedCount += 1;
    } else {
      unsupportedIds.push(question.id);
    }
  }
  return { supportedCount, unsupportedIds };
}