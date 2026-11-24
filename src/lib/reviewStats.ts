import { WRONG_QUESTION_STATUSES } from '../types/wrongQuestion';
import type { WrongQuestion, WrongQuestionStatus } from '../types/wrongQuestion';

/** 错题本筛选项：mastered 在阶段 2 不会出现，仍保留统计口径。 */
export const WRONG_QUESTION_FILTERS = [
  'all',
  'needs_diagnosis',
  'needs_practice',
  'waiting_review',
] as const;

export type WrongQuestionFilter = (typeof WRONG_QUESTION_FILTERS)[number];

export function emptyStatusCounts(): Record<WrongQuestionStatus, number> {
  const counts = {} as Record<WrongQuestionStatus, number>;
  for (const status of WRONG_QUESTION_STATUSES) {
    counts[status] = 0;
  }
  return counts;
}

export function countByStatus(records: readonly WrongQuestion[]): Record<WrongQuestionStatus, number> {
  const counts = emptyStatusCounts();
  for (const record of records) {
    counts[record.status] += 1;
  }
  return counts;
}

export function sortByUpdatedDesc(records: readonly WrongQuestion[]): WrongQuestion[] {
  return [...records].sort((a, b) => b.updatedAt.localeCompare(a.updatedAt));
}

export function filterRecords(
  records: readonly WrongQuestion[],
  filter: WrongQuestionFilter,
): WrongQuestion[] {
  const visible = filter === 'all' ? records : records.filter((record) => record.status === filter);
  return sortByUpdatedDesc(visible);
}

export interface AttemptSummary {
  readonly total: number;
  readonly correct: number;
  readonly wrong: number;
}

export function summarizeAttempts(records: readonly WrongQuestion[]): AttemptSummary {
  let correct = 0;
  let total = 0;
  for (const record of records) {
    for (const attempt of record.attempts) {
      total += 1;
      if (attempt.isCorrect) {
        correct += 1;
      }
    }
  }
  return { total, correct, wrong: total - correct };
}

/** 还需要学生动手处理的条数（定位错因或完成复训）。 */
export function pendingActionCount(records: readonly WrongQuestion[]): number {
  return records.filter(
    (record) => record.status === 'needs_diagnosis' || record.status === 'needs_practice',
  ).length;
}
