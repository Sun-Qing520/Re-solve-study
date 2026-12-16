import { findQuestionById } from '../data/questions';
import { ERROR_TYPES, PHYSICS_MODULES } from '../types/question';
import type { ErrorType, PhysicsModule, QuestionTemplate } from '../types/question';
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
  moduleFilter: PhysicsModule | 'all' = 'all',
): WrongQuestion[] {
  const byStatus = filter === 'all' ? records : records.filter((record) => record.status === filter);
  const byModule =
    moduleFilter === 'all'
      ? byStatus
      : byStatus.filter((record) => findQuestionById(record.templateId)?.module === moduleFilter);
  return sortByUpdatedDesc(byModule);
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

export interface ErrorTypeSummary {
  readonly errorType: ErrorType;
  readonly count: number;
  /** 占已定位错题数的比例（0..1）；无已定位错题时为 0。 */
  readonly share: number;
  /** 尚未掌握的条数。 */
  readonly activeCount: number;
  /** 归类为该错因的累计复发次数。 */
  readonly recurrenceTotal: number;
}

export interface ErrorTypeProfile {
  readonly items: readonly ErrorTypeSummary[];
  readonly diagnosedCount: number;
  readonly undiagnosedCount: number;
  readonly topErrorType: ErrorType | null;
}

/** 汇总 6 大错因分布与复发情况，按出现次数降序（其次按复发次数降序）。 */
export function summarizeErrorTypes(records: readonly WrongQuestion[]): ErrorTypeProfile {
  const map = new Map<ErrorType, { count: number; activeCount: number; recurrenceTotal: number }>();
  for (const type of ERROR_TYPES) {
    map.set(type, { count: 0, activeCount: 0, recurrenceTotal: 0 });
  }

  let diagnosedCount = 0;
  let undiagnosedCount = 0;
  for (const record of records) {
    if (!record.selfReportedErrorType) {
      undiagnosedCount += 1;
      continue;
    }
    const bucket = map.get(record.selfReportedErrorType);
    if (!bucket) {
      undiagnosedCount += 1;
      continue;
    }
    diagnosedCount += 1;
    bucket.count += 1;
    if (record.status !== 'mastered') {
      bucket.activeCount += 1;
    }
    bucket.recurrenceTotal += record.recurrenceCount;
  }

  const items: ErrorTypeSummary[] = ERROR_TYPES.map((errorType) => {
    const bucket = map.get(errorType)!;
    return {
      errorType,
      count: bucket.count,
      share: diagnosedCount > 0 ? bucket.count / diagnosedCount : 0,
      activeCount: bucket.activeCount,
      recurrenceTotal: bucket.recurrenceTotal,
    };
  }).sort((a, b) => {
    if (b.count !== a.count) {
      return b.count - a.count;
    }
    return b.recurrenceTotal - a.recurrenceTotal;
  });

  const topErrorType = items[0] && items[0].count > 0 ? items[0].errorType : null;
  return { items, diagnosedCount, undiagnosedCount, topErrorType };
}

export interface ModuleMasteryEntry {
  readonly module: PhysicsModule;
  readonly bankTotal: number;
  /** 摸底初筛已会且未录错的题模型数。 */
  readonly screenedPassed: number;
  /** 错题本中已掌握的唯一题模型数。 */
  readonly masteredWrong: number;
  /** 错题本中仍在攻克（待定位/待复训/待回测）的唯一题模型数。 */
  readonly inProgressWrong: number;
  /** 既未摸底初筛已会也未录错的题模型数。 */
  readonly unscreened: number;
  /** 该模块在错题本中的总记录条数（可能含同模型多条记录）。 */
  readonly wrongRecordCount: number;
  /** 该模块累计复发次数。 */
  readonly recurrenceTotal: number;
  /** 已掌握率 = (初筛已会 + 错题已掌握) / 模块总题数。 */
  readonly masteryRate: number;
}

/** 按 5 大物理模块汇总题模型掌握进度与薄弱热点。 */
export function summarizeModuleMastery(
  bank: readonly QuestionTemplate[],
  records: readonly WrongQuestion[],
  passedIds: readonly string[],
): readonly ModuleMasteryEntry[] {
  const passedSet = new Set(passedIds);
  const recordsByTemplate = new Map<string, WrongQuestion[]>();
  for (const record of records) {
    const list = recordsByTemplate.get(record.templateId);
    if (list) {
      list.push(record);
    } else {
      recordsByTemplate.set(record.templateId, [record]);
    }
  }

  return PHYSICS_MODULES.map((module) => {
    const moduleQuestions = bank.filter((q) => q.module === module);
    let screenedPassed = 0;
    let masteredWrong = 0;
    let inProgressWrong = 0;
    let unscreened = 0;
    let wrongRecordCount = 0;
    let recurrenceTotal = 0;

    for (const q of moduleQuestions) {
      const qRecords = recordsByTemplate.get(q.id) ?? [];
      wrongRecordCount += qRecords.length;
      for (const r of qRecords) {
        recurrenceTotal += r.recurrenceCount;
      }

      if (qRecords.length > 0) {
        const hasActive = qRecords.some((r) => r.status !== 'mastered');
        if (hasActive) {
          inProgressWrong += 1;
        } else {
          masteredWrong += 1;
        }
      } else if (passedSet.has(q.id)) {
        screenedPassed += 1;
      } else {
        unscreened += 1;
      }
    }

    const bankTotal = moduleQuestions.length;
    const masteryRate = bankTotal > 0 ? (screenedPassed + masteredWrong) / bankTotal : 0;

    return {
      module,
      bankTotal,
      screenedPassed,
      masteredWrong,
      inProgressWrong,
      unscreened,
      wrongRecordCount,
      recurrenceTotal,
      masteryRate,
    };
  });
}

/** 高频复发错题榜：仅保留 recurrenceCount > 0 的记录，按复发次数降序、更新时间倒序排列。 */
export function topRecurrentRecords(
  records: readonly WrongQuestion[],
  limit = 5,
): readonly WrongQuestion[] {
  return records
    .filter((record) => record.recurrenceCount > 0)
    .sort((a, b) => {
      if (b.recurrenceCount !== a.recurrenceCount) {
        return b.recurrenceCount - a.recurrenceCount;
      }
      return b.updatedAt.localeCompare(a.updatedAt);
    })
    .slice(0, limit);
}
