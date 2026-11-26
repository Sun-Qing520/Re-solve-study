import { WRONG_QUESTION_STATUSES } from '../types/wrongQuestion';
import type { PracticeAttempt, WrongQuestion, WrongQuestionStatus } from '../types/wrongQuestion';
import { bucketByDue } from './reviewSchedule';
import type { DueBuckets } from './reviewSchedule';

/** 错题本筛选项：五个状态都可筛，mastered 由延迟回测达成。 */
export const WRONG_QUESTION_FILTERS = [
  'all',
  'needs_diagnosis',
  'needs_practice',
  'waiting_review',
  'mastered',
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

export interface AttemptKindStats {
  readonly practiceTotal: number;
  readonly practiceCorrect: number;
  readonly reviewTotal: number;
  readonly reviewCorrect: number;
  readonly recurrenceTotal: number;
}

/** 复训与回测分开计数，回测指标不被练习次数污染。 */
export function summarizeAttemptKinds(records: readonly WrongQuestion[]): AttemptKindStats {
  let practiceTotal = 0;
  let practiceCorrect = 0;
  let reviewTotal = 0;
  let reviewCorrect = 0;
  let recurrenceTotal = 0;
  for (const record of records) {
    recurrenceTotal += record.recurrenceCount;
    for (const attempt of record.attempts) {
      if (attempt.kind === 'review') {
        reviewTotal += 1;
        if (attempt.isCorrect) {
          reviewCorrect += 1;
        }
      } else {
        practiceTotal += 1;
        if (attempt.isCorrect) {
          practiceCorrect += 1;
        }
      }
    }
  }
  return { practiceTotal, practiceCorrect, reviewTotal, reviewCorrect, recurrenceTotal };
}

/** 没有回测记录时返回 null，界面上显示「暂无回测」而不是误导性的 0%。 */
export function reviewPassRate(records: readonly WrongQuestion[]): number | null {
  const { reviewTotal, reviewCorrect } = summarizeAttemptKinds(records);
  return reviewTotal === 0 ? null : reviewCorrect / reviewTotal;
}

export function formatReviewPassRate(records: readonly WrongQuestion[]): string {
  const { reviewTotal, reviewCorrect } = summarizeAttemptKinds(records);
  if (reviewTotal === 0) {
    return '暂无回测';
  }
  return `${Math.round((reviewCorrect / reviewTotal) * 100)}%（${reviewCorrect} 次对 / 共 ${reviewTotal} 次）`;
}

export interface RecordSnapshot {
  readonly total: number;
  readonly counts: Record<WrongQuestionStatus, number>;
  readonly due: DueBuckets;
  readonly attempts: AttemptKindStats;
  readonly passRate: number | null;
  readonly recurrenceTotal: number;
}

/**
 * 今日页、错题本、学习记录共用的同一份统计入口：
 * 状态计数、回测分组与尝试汇总都来自同一个 records 数组。
 */
export function snapshotRecords(
  records: readonly WrongQuestion[],
  now: Date,
): RecordSnapshot {
  const attempts = summarizeAttemptKinds(records);
  return {
    total: records.length,
    counts: countByStatus(records),
    due: bucketByDue(records, now),
    attempts,
    passRate: reviewPassRate(records),
    recurrenceTotal: attempts.recurrenceTotal,
  };
}

export interface RecentAttemptEntry {
  readonly record: WrongQuestion;
  readonly attempt: PracticeAttempt;
}

function attemptTime(record: WrongQuestion, attempt: PracticeAttempt): number {
  const time = new Date(attempt.answeredAt).getTime();
  if (!Number.isNaN(time)) {
    return time;
  }
  const fallback = new Date(record.updatedAt).getTime();
  return Number.isNaN(fallback) ? 0 : fallback;
}

/** 每道题只取最近一次尝试，按时间倒序，用于「最近尝试记录」列表。 */
export function recentAttemptEntries(
  records: readonly WrongQuestion[],
  limit = 10,
): RecentAttemptEntry[] {
  const entries: { record: WrongQuestion; attempt: PracticeAttempt; time: number }[] = [];
  for (const record of records) {
    const attempt = record.attempts[record.attempts.length - 1];
    if (attempt) {
      entries.push({ record, attempt, time: attemptTime(record, attempt) });
    }
  }
  return entries
    .sort((a, b) => b.time - a.time)
    .slice(0, limit)
    .map(({ record, attempt }) => ({ record, attempt }));
}
