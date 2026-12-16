import { describe, expect, it } from 'vitest';
import type { WrongQuestion } from '../types/wrongQuestion';
import {
  addDays,
  bucketByDue,
  canStartReview,
  isBlindReviewActive,
  isReviewDue,
  REVIEW_INTERVAL_DAYS,
  reviewDueAt,
  reviewFailedMessage,
  reviewPassedMessage,
  reviewStageLabel,
} from './reviewSchedule';

// 用本地时间构造基准时刻：正午离日界最远，bucketByDue 的分组在任何时区都稳定。
const BASE = new Date(2026, 10, 24, 12, 0, 0);

function at(hours: number): Date {
  return new Date(BASE.getTime() + hours * 3_600_000);
}

function record(overrides: Partial<WrongQuestion>): WrongQuestion {
  return {
    id: 'wq-x',
    templateId: 'T02',
    originalWrongOptionId: 'A',
    selfReportedErrorType: 'process_omission',
    note: '',
    status: 'waiting_review',
    reviewStage: 0,
    dueAt: null,
    recurrenceCount: 0,
    attempts: [],
    hintProgress: 0,
    createdAt: at(-30).toISOString(),
    updatedAt: at(-30).toISOString(),
    ...overrides,
  };
}

describe('回测间隔', () => {
  it('相邻回测间隔依次为 1、3、7、14、30 天', () => {
    expect([...REVIEW_INTERVAL_DAYS]).toEqual([1, 3, 7, 14, 30]);
  });

  it('第 0 阶段回测排在通过时间 24 小时后', () => {
    expect(reviewDueAt(0, BASE)).toBe(at(24).toISOString());
  });

  it('第 1 阶段回测排在通过时间 72 小时后', () => {
    expect(reviewDueAt(1, BASE)).toBe(at(72).toISOString());
  });

  it('第 2 阶段回测排在通过时间 168 小时后', () => {
    expect(reviewDueAt(2, BASE)).toBe(at(168).toISOString());
  });

  it('第 3 与第 4 阶段长周期抽查分别排在 14 天和 30 天后', () => {
    expect(reviewDueAt(3, BASE)).toBe(at(14 * 24).toISOString());
    expect(reviewDueAt(4, BASE)).toBe(at(30 * 24).toISOString());
  });

  it('未知阶段不生成回测时间', () => {
    expect(() => reviewDueAt(5, BASE)).toThrow('未知回测阶段');
  });

  it('加天数按整日毫秒推进', () => {
    expect(addDays(BASE, 1)).toEqual(at(24));
    expect(addDays(BASE, 0)).toEqual(BASE);
  });
});

describe('isReviewDue', () => {
  it('回测时间正好等于当前时间时到期', () => {
    expect(isReviewDue(record({ dueAt: BASE.toISOString() }), BASE)).toBe(true);
  });

  it('回测时间在过去时到期', () => {
    expect(isReviewDue(record({ dueAt: at(-2).toISOString() }), BASE)).toBe(true);
  });

  it('回测时间在未来时未到期', () => {
    expect(isReviewDue(record({ dueAt: at(6).toISOString() }), BASE)).toBe(false);
  });

  it('没有回测时间不算到期', () => {
    expect(isReviewDue(record({ dueAt: null }), BASE)).toBe(false);
  });

  it('回测时间为不可解析文本时不算到期', () => {
    expect(isReviewDue(record({ dueAt: 'not-a-date' }), BASE)).toBe(false);
  });
});

describe('canStartReview', () => {
  it('待回测且已到期才允许开始回测', () => {
    expect(canStartReview(record({ dueAt: at(-1).toISOString() }), BASE)).toBe(true);
  });

  it('待回测但未到期不允许提前回测', () => {
    expect(canStartReview(record({ dueAt: at(12).toISOString() }), BASE)).toBe(false);
  });

  it('待复训与阶段掌握记录都不能进入回测，盲测防剧透仅在到期回测进行中生效', () => {
    expect(canStartReview(record({ status: 'needs_practice', dueAt: at(-1).toISOString() }), BASE)).toBe(
      false,
    );
    expect(canStartReview(record({ status: 'mastered', dueAt: null }), BASE)).toBe(false);
    expect(isBlindReviewActive(record({ dueAt: at(-1).toISOString() }), BASE)).toBe(true);
    expect(isBlindReviewActive(record({ dueAt: at(12).toISOString() }), BASE)).toBe(false);
    expect(isBlindReviewActive(record({ status: 'needs_practice', dueAt: null }), BASE)).toBe(false);
  });
});

describe('bucketByDue', () => {
  const OVERDUE = record({ id: 'wq-overdue', dueAt: at(-26).toISOString() });
  const DUE_TODAY = record({ id: 'wq-today', dueAt: at(-2).toISOString() });
  const UPCOMING = record({ id: 'wq-upcoming', dueAt: at(8).toISOString() });
  const DIAGNOSIS = record({ id: 'wq-diagnosis', status: 'needs_diagnosis', dueAt: null });
  const MASTERED = record({ id: 'wq-mastered', status: 'mastered', dueAt: null });

  it('区分逾期未回测、今日到期与未到期', () => {
    const buckets = bucketByDue([UPCOMING, OVERDUE, DUE_TODAY, DIAGNOSIS, MASTERED], BASE);
    expect(buckets.overdue.map((item) => item.id)).toEqual(['wq-overdue']);
    expect(buckets.dueToday.map((item) => item.id)).toEqual(['wq-today']);
    expect(buckets.upcoming.map((item) => item.id)).toEqual(['wq-upcoming']);
    expect(buckets.actionable.map((item) => item.id)).toEqual(['wq-overdue', 'wq-today']);
  });

  it('到期与逾期按回测时间先后排列', () => {
    const buckets = bucketByDue(
      [
        record({ id: 'wq-late', dueAt: at(-1).toISOString() }),
        record({ id: 'wq-early', dueAt: at(-5).toISOString() }),
        record({ id: 'wq-old2', dueAt: at(-50).toISOString() }),
        record({ id: 'wq-old1', dueAt: at(-74).toISOString() }),
      ],
      BASE,
    );
    expect(buckets.dueToday.map((item) => item.id)).toEqual(['wq-early', 'wq-late']);
    expect(buckets.overdue.map((item) => item.id)).toEqual(['wq-old1', 'wq-old2']);
  });

  it('已掌握与未排期记录不进入任何回测分组', () => {
    const buckets = bucketByDue([DIAGNOSIS, MASTERED, record({ id: 'wq-null' }), record({ id: 'wq-done', status: 'needs_practice' })], BASE);
    expect(buckets.dueToday).toEqual([]);
    expect(buckets.overdue).toEqual([]);
    expect(buckets.upcoming).toEqual([]);
    expect(buckets.actionable).toEqual([]);
  });

  it('不修改传入数组', () => {
    const source = [DUE_TODAY, OVERDUE];
    bucketByDue(source, BASE);
    expect(source.map((item) => item.id)).toEqual(['wq-today', 'wq-overdue']);
  });
});

describe('回测文案', () => {
  it('阶段标签说明第几次回测或长周期抽查与间隔', () => {
    expect(reviewStageLabel(0)).toBe('第 1 次回测（复训通过后 1 天）');
    expect(reviewStageLabel(1)).toBe('第 2 次回测（上一次通过后 3 天）');
    expect(reviewStageLabel(2)).toBe('第 3 次回测（上一次通过后 7 天）');
    expect(reviewStageLabel(3)).toBe('第 4 次长周期抽查（上一次通过后 14 天）');
    expect(reviewStageLabel(4)).toBe('第 5 次长周期抽查（上一次通过后 30 天）');
  });

  it('前四次回测通过只说明下一次间隔，不宣称阶段掌握', () => {
    expect(reviewPassedMessage(0)).toBe('第 1 次回测通过，第 2 次回测安排在 3 天后。');
    expect(reviewPassedMessage(1)).toBe('第 2 次回测通过，第 3 次回测安排在 7 天后。');
    expect(reviewPassedMessage(2)).toBe('第 3 次回测通过，第 4 次长周期抽查安排在 14 天后。');
    expect(reviewPassedMessage(3)).toBe('第 4 次回测通过，第 5 次长周期抽查安排在 30 天后。');
    expect(reviewPassedMessage(0)).not.toContain('阶段掌握');
  });

  it('第五次长周期抽查通过才进入阶段掌握', () => {
    expect(reviewPassedMessage(4)).toBe(
      '第 5 次回测通过，这条错题已完成 1、3、7、14、30 天长周期回测，进入「阶段掌握」（考前仍可随时回炉抽查）。',
    );
  });

  it('回测答错说明退回待复训与复发次数', () => {
    expect(reviewFailedMessage(1)).toBe('回测答错，已退回「待复训」，复发次数记为 1 次。');
    expect(reviewFailedMessage(2)).toBe('回测答错，已退回「待复训」，复发次数记为 2 次。');
  });
});
