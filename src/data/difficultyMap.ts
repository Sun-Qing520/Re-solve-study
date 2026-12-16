import type { QuestionDifficulty } from '../types/difficulty';
import type { VariantTemplateId } from '../types/variant';

/**
 * 全库 30 道题（T01—T30）的难度分级映射：
 * - basic（基础，10 题）：60 分以下区间主推，覆盖 5 大物理模块，含基础图像题 T25
 * - medium（中档，10 题）：60–80 分区间主推，覆盖 5 大物理模块，含动态电路图 T26
 * - hard（拔高，10 题）：80 分以上区间主推，覆盖 5 大物理模块，含压轴图像/轨迹题 T27—T30
 */
export const QUESTION_DIFFICULTY_MAP: Readonly<Record<VariantTemplateId, QuestionDifficulty>> = {
  T01: 'medium',
  T02: 'basic',
  T03: 'medium',
  T04: 'medium',
  T05: 'medium',
  T06: 'hard',
  T07: 'hard',
  T08: 'basic',
  T09: 'medium',
  T10: 'basic',
  T11: 'hard',
  T12: 'basic',
  T13: 'hard',
  T14: 'hard',
  T15: 'basic',
  T16: 'hard',
  T17: 'medium',
  T18: 'basic',
  T19: 'basic',
  T20: 'medium',
  T21: 'basic',
  T22: 'medium',
  T23: 'basic',
  T24: 'medium',
  T25: 'basic',
  T26: 'medium',
  T27: 'hard',
  T28: 'hard',
  T29: 'hard',
  T30: 'hard',
};

export function resolveQuestionDifficulty(id: string): QuestionDifficulty {
  return (QUESTION_DIFFICULTY_MAP as Record<string, QuestionDifficulty | undefined>)[id] ?? 'medium';
}
