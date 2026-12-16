import type { WrongQuestion } from '../types/wrongQuestion';

/**
 * 延迟回测调度规则：相邻回测间隔依次为 1、3、7、14、30 天（共 5 轮，约 55 天长周期巩固）。
 * 前 3 轮为短期巩固（1、3、7 天），后 2 轮为长周期抽查（14、30 天），全部通过后进入「阶段掌握」。
 * 所有涉及“现在”的判定都由调用方传入 now，纯函数内部不读取系统时间。
 */
export const REVIEW_INTERVAL_DAYS = [1, 3, 7, 14, 30] as const;

const DAY_MS = 86_400_000;

export function addDays(from: Date, days: number): Date {
  return new Date(from.getTime() + days * DAY_MS);
}

/** 某次回测的到期时间：第 stage 次回测排在通过时间 + 对应间隔天数。 */
export function reviewDueAt(stage: number, passedAt: Date): string {
  const interval: number | undefined = REVIEW_INTERVAL_DAYS[stage];
  if (interval === undefined) {
    throw new Error(`未知回测阶段：${stage}`);
  }
  return addDays(passedAt, interval).toISOString();
}

function dueTime(record: WrongQuestion): number | null {
  if (!record.dueAt) {
    return null;
  }
  const time = new Date(record.dueAt).getTime();
  return Number.isNaN(time) ? null : time;
}

/** dueAt <= now 即为可回测；无回测时间或时间不可解析都视为未到期。 */
export function isReviewDue(record: WrongQuestion, now: Date): boolean {
  const time = dueTime(record);
  return time !== null && time <= now.getTime();
}

export function canStartReview(record: WrongQuestion, now: Date): boolean {
  return record.status === 'waiting_review' && isReviewDue(record, now);
}

/**
 * 延迟回测进行中（到期且尚未提交本轮答案）时必须开启盲测防剧透：
 * 隐藏上一次作答结果与分步解析，避免学生依赖短期记忆直接套用上次解析。
 */
export function isBlindReviewActive(record: WrongQuestion, now: Date): boolean {
  return canStartReview(record, now);
}

function isSameCalendarDay(time: number, now: Date): boolean {
  const due = new Date(time);
  return (
    due.getFullYear() === now.getFullYear() &&
    due.getMonth() === now.getMonth() &&
    due.getDate() === now.getDate()
  );
}

export interface ScheduledReview {
  readonly record: WrongQuestion;
  readonly dueTime: number;
}

export interface DueBuckets {
  /** 更早日期到期但还没回测的记录。 */
  readonly overdue: readonly WrongQuestion[];
  /** 当天到期且已经到点的记录。 */
  readonly dueToday: readonly WrongQuestion[];
  /** 尚未到期的回测，只展示时间不提供入口。 */
  readonly upcoming: readonly WrongQuestion[];
  /** 逾期与今日到期合并按回测时间升序，供「开始回测」列表使用。 */
  readonly actionable: readonly WrongQuestion[];
}

/** 按回测时间把待回测记录分成可执行与仅展示两类，已掌握与未排期记录不参与。 */
export function bucketByDue(records: readonly WrongQuestion[], now: Date): DueBuckets {
  const scheduled: ScheduledReview[] = [];
  for (const record of records) {
    const time = dueTime(record);
    if (record.status === 'waiting_review' && time !== null) {
      scheduled.push({ record, dueTime: time });
    }
  }
  const byDue = (a: ScheduledReview, b: ScheduledReview): number => a.dueTime - b.dueTime;
  const nowTime = now.getTime();
  const due = scheduled.filter((item) => item.dueTime <= nowTime).sort(byDue);
  const overdue = due.filter((item) => !isSameCalendarDay(item.dueTime, now)).map((item) => item.record);
  const dueToday = due.filter((item) => isSameCalendarDay(item.dueTime, now)).map((item) => item.record);
  const upcoming = scheduled
    .filter((item) => item.dueTime > nowTime)
    .sort(byDue)
    .map((item) => item.record);

  return {
    overdue,
    dueToday,
    upcoming,
    actionable: [...overdue, ...dueToday].sort((a, b) => (dueTime(a) ?? 0) - (dueTime(b) ?? 0)),
  };
}

/** 阶段序号从 0 开始，界面上说明这是第几次回测以及间隔来源。 */
export function reviewStageLabel(stage: number): string {
  const interval: number | undefined = REVIEW_INTERVAL_DAYS[stage];
  const days = interval ?? 0;
  const kindLabel = stage >= 3 ? '长周期抽查' : '回测';
  return `第 ${stage + 1} 次${kindLabel}（${stage === 0 ? '复训通过后' : '上一次通过后'} ${days} 天）`;
}

/** 回测通过后的说明：完成全部 5 轮（1、3、7、14、30 天）回测才进入阶段掌握。 */
export function reviewPassedMessage(stage: number): string {
  const nextInterval: number | undefined = REVIEW_INTERVAL_DAYS[stage + 1];
  if (nextInterval === undefined) {
    return `第 ${stage + 1} 次回测通过，这条错题已完成 1、3、7、14、30 天长周期回测，进入「阶段掌握」（考前仍可随时回炉抽查）。`;
  }
  const nextKind = stage + 1 >= 3 ? '长周期抽查' : '回测';
  return `第 ${stage + 1} 次回测通过，第 ${stage + 2} 次${nextKind}安排在 ${nextInterval} 天后。`;
}

export function reviewFailedMessage(recurrenceCount: number): string {
  return `回测答错，已退回「待复训」，复发次数记为 ${recurrenceCount} 次。`;
}
