import { describe, expect, it } from 'vitest';
import type { AttemptKind, WrongQuestion } from '../types/wrongQuestion';
import { questionTemplates } from '../data/questions';
import {
  countByStatus,
  emptyStatusCounts,
  filterRecords,
  formatReviewPassRate,
  pendingActionCount,
  recentAttemptEntries,
  reviewPassRate,
  snapshotRecords,
  sortByUpdatedDesc,
  summarizeAttemptKinds,
  summarizeAttempts,
  summarizeErrorTypes,
  summarizeModuleMastery,
  topRecurrentRecords,
} from './reviewStats';

function record(overrides: Partial<WrongQuestion>): WrongQuestion {
  return {
    id: 'wq-x',
    templateId: 'T02',
    originalWrongOptionId: 'A',
    selfReportedErrorType: null,
    note: '',
    status: 'needs_diagnosis',
    reviewStage: 0,
    dueAt: null,
    recurrenceCount: 0,
    attempts: [],
    hintProgress: 0,
    createdAt: '2026-11-24T08:00:00.000Z',
    updatedAt: '2026-11-24T08:00:00.000Z',
    ...overrides,
  };
}

const DIAGNOSIS = record({ id: 'wq-1', status: 'needs_diagnosis', updatedAt: '2026-11-24T08:00:00.000Z' });
const PRACTICE = record({
  id: 'wq-2',
  status: 'needs_practice',
  templateId: 'T03',
  updatedAt: '2026-11-24T09:00:00.000Z',
  attempts: [
    { id: 'a1', selectedOptionId: 'A', isCorrect: false, kind: 'practice', hintLevelUsed: 0, answeredAt: '2026-11-24T09:00:00.000Z' },
    { id: 'a2', selectedOptionId: 'C', isCorrect: false, kind: 'practice', hintLevelUsed: 1, answeredAt: '2026-11-24T09:01:00.000Z' },
  ],
});
const WAITING = record({
  id: 'wq-3',
  status: 'waiting_review',
  templateId: 'T08',
  updatedAt: '2026-11-24T10:00:00.000Z',
  attempts: [
    { id: 'a3', selectedOptionId: 'B', isCorrect: true, kind: 'practice', hintLevelUsed: 0, answeredAt: '2026-11-24T10:00:00.000Z' },
  ],
});

const ALL = [DIAGNOSIS, PRACTICE, WAITING];

describe('reviewStats', () => {
  it('空列表给出全零状态计数', () => {
    expect(countByStatus([])).toEqual(emptyStatusCounts());
  });

  it('按状态累计数量', () => {
    expect(countByStatus(ALL)).toEqual({
      needs_diagnosis: 1,
      needs_practice: 1,
      waiting_review: 1,
      mastered: 0,
    });
  });

  it('筛选后按更新时间倒序，最新在前', () => {
    expect(filterRecords(ALL, 'all').map((item) => item.id)).toEqual(['wq-3', 'wq-2', 'wq-1']);
    expect(filterRecords(ALL, 'needs_practice').map((item) => item.id)).toEqual(['wq-2']);
  });

  it('汇总尝试次数与对错', () => {
    expect(summarizeAttempts(ALL)).toEqual({ total: 3, correct: 1, wrong: 2 });
    expect(summarizeAttempts([])).toEqual({ total: 0, correct: 0, wrong: 0 });
  });

  it('待处理条数只统计待定位与待复训', () => {
    expect(pendingActionCount(ALL)).toBe(2);
    expect(pendingActionCount([WAITING])).toBe(0);
  });

  it('排序不修改传入数组', () => {
    const source = [DIAGNOSIS, PRACTICE];
    sortByUpdatedDesc(source);
    expect(source.map((item) => item.id)).toEqual(['wq-1', 'wq-2']);
  });
});

const NOW = new Date(2026, 10, 24, 12, 0, 0);

function hoursFromBase(hours: number): string {
  return new Date(NOW.getTime() + hours * 3_600_000).toISOString();
}

function attempt(
  id: string,
  kind: AttemptKind,
  isCorrect: boolean,
  answeredAt: string,
): WrongQuestion['attempts'][number] {
  return {
    id,
    selectedOptionId: isCorrect ? 'B' : 'A',
    isCorrect,
    kind,
    hintLevelUsed: 0,
    answeredAt,
  };
}

const MIXED = record({
  id: 'wq-mixed',
  status: 'waiting_review',
  dueAt: hoursFromBase(6),
  recurrenceCount: 1,
  attempts: [
    attempt('m1', 'practice', false, hoursFromBase(-30)),
    attempt('m2', 'practice', true, hoursFromBase(-29)),
    attempt('m3', 'review', true, hoursFromBase(-5)),
    attempt('m4', 'review', false, hoursFromBase(-4)),
  ],
});
const MASTERED = record({
  id: 'wq-mastered',
  status: 'mastered',
  templateId: 'T11',
  dueAt: null,
  recurrenceCount: 2,
  attempts: [
    attempt('s1', 'practice', true, hoursFromBase(-60)),
    attempt('s2', 'review', true, hoursFromBase(-50)),
    attempt('s3', 'review', true, hoursFromBase(-40)),
  ],
});
const OVERDUE = record({
  id: 'wq-overdue',
  status: 'waiting_review',
  templateId: 'T05',
  dueAt: hoursFromBase(-26),
  attempts: [attempt('o1', 'practice', true, hoursFromBase(-50))],
});
const DUE_TODAY = record({
  id: 'wq-due-today',
  status: 'waiting_review',
  templateId: 'T03',
  dueAt: hoursFromBase(-2),
  attempts: [attempt('d1', 'practice', true, hoursFromBase(-30))],
});
const POOL = [MIXED, MASTERED, OVERDUE, DUE_TODAY, DIAGNOSIS, PRACTICE];

describe('阶段 3 统计口径', () => {
  it('按类型汇总复训与回测次数', () => {
    expect(summarizeAttemptKinds([MIXED, MASTERED])).toEqual({
      practiceTotal: 3,
      practiceCorrect: 2,
      reviewTotal: 4,
      reviewCorrect: 3,
      recurrenceTotal: 3,
    });
  });

  it('空数据的全零汇总不会误报为有回测', () => {
    expect(summarizeAttemptKinds([])).toEqual({
      practiceTotal: 0,
      practiceCorrect: 0,
      reviewTotal: 0,
      reviewCorrect: 0,
      recurrenceTotal: 0,
    });
    expect(reviewPassRate([])).toBeNull();
  });

  it('回测通过率只统计 review 类型尝试', () => {
    expect(reviewPassRate([MIXED])).toBe(0.5);
    expect(reviewPassRate([MIXED, MASTERED])).toBeCloseTo(3 / 4);
  });

  it('没有回测记录时通过率文案为「暂无回测」而不是 0%', () => {
    expect(reviewPassRate([DIAGNOSIS, PRACTICE, WAITING])).toBeNull();
    expect(formatReviewPassRate([DIAGNOSIS, PRACTICE, WAITING])).toBe('暂无回测');
  });

  it('有回测记录时文案带上答对与总次数', () => {
    expect(formatReviewPassRate([MIXED])).toBe('50%（1 次对 / 共 2 次）');
    expect(formatReviewPassRate([MASTERED])).toBe('100%（2 次对 / 共 2 次）');
  });

  it('已掌握可作为筛选项', () => {
    expect(filterRecords(POOL, 'mastered').map((item) => item.id)).toEqual(['wq-mastered']);
    expect(filterRecords(POOL, 'all')).toHaveLength(POOL.length);
  });

  it('快照的状态计数与 countByStatus 完全一致', () => {
    const snapshot = snapshotRecords(POOL, NOW);
    expect(snapshot.counts).toEqual(countByStatus(POOL));
    expect(snapshot.counts).toMatchObject({ mastered: 1, waiting_review: 3 });
  });

  it('快照区分今日到期、逾期与未到期', () => {
    const snapshot = snapshotRecords(POOL, NOW);
    expect(snapshot.due.overdue.map((item) => item.id)).toEqual(['wq-overdue']);
    expect(snapshot.due.dueToday.map((item) => item.id)).toEqual(['wq-due-today']);
    expect(snapshot.due.upcoming.map((item) => item.id)).toEqual(['wq-mixed']);
    expect(snapshot.due.actionable.map((item) => item.id)).toEqual(['wq-overdue', 'wq-due-today']);
  });

  it('快照汇总复训与回测次数及通过率', () => {
    const snapshot = snapshotRecords([DIAGNOSIS, PRACTICE], NOW);
    expect(snapshot.attempts.practiceTotal).toBe(2);
    expect(snapshot.attempts.reviewTotal).toBe(0);
    expect(snapshot.passRate).toBeNull();
    expect(snapshot.recurrenceTotal).toBe(0);
  });

  it('每道题取最近一次尝试并按时间倒序', () => {
    const entries = recentAttemptEntries([MIXED, MASTERED, OVERDUE, DIAGNOSIS]);
    expect(entries.map((entry) => [entry.record.id, entry.attempt.id])).toEqual([
      ['wq-mixed', 'm4'],
      ['wq-mastered', 's3'],
      ['wq-overdue', 'o1'],
    ]);
    expect(entries[0]?.attempt.kind).toBe('review');
  });

  it('最近尝试列表可以限制条数', () => {
    const pool = [MIXED, DUE_TODAY, OVERDUE];
    expect(recentAttemptEntries(pool, 2).map((entry) => entry.record.id)).toEqual([
      'wq-mixed',
      'wq-due-today',
    ]);
    expect(recentAttemptEntries(pool)).toHaveLength(3);
  });

  it('尝试时间不可解析时按记录更新时间兜底', () => {
    const broken = record({
      id: 'wq-broken-time',
      attempts: [attempt('b1', 'practice', true, 'not-a-date')],
      updatedAt: hoursFromBase(-1),
    });
    const entries = recentAttemptEntries([broken, OVERDUE]);
    expect(entries.map((entry) => entry.record.id)).toEqual(['wq-broken-time', 'wq-overdue']);
  });
});

describe('薄弱项复盘统计（v0.4.0）', () => {
  it('按状态与物理模块联合筛选错题', () => {
    const elec = record({ id: 'wq-elec', templateId: 'T08', status: 'needs_practice' });
    const mech = record({ id: 'wq-mech', templateId: 'T01', status: 'needs_practice' });
    const mechMastered = record({ id: 'wq-mech-m', templateId: 'T02', status: 'mastered' });

    expect(filterRecords([elec, mech, mechMastered], 'all', '力学').map((r) => r.id)).toEqual([
      'wq-mech',
      'wq-mech-m',
    ]);
    expect(
      filterRecords([elec, mech, mechMastered], 'needs_practice', '电磁学').map((r) => r.id),
    ).toEqual(['wq-elec']);
  });

  it('统计 6 大错因分布、未定位数量与最高频错因', () => {
    const r1 = record({
      id: 'e1',
      selfReportedErrorType: 'process_omission',
      status: 'needs_practice',
      recurrenceCount: 2,
    });
    const r2 = record({
      id: 'e2',
      selfReportedErrorType: 'process_omission',
      status: 'mastered',
      recurrenceCount: 0,
    });
    const r3 = record({
      id: 'e3',
      selfReportedErrorType: 'law_condition',
      status: 'waiting_review',
      recurrenceCount: 1,
    });
    const r4 = record({
      id: 'e4',
      selfReportedErrorType: null,
      status: 'needs_diagnosis',
    });

    const profile = summarizeErrorTypes([r1, r2, r3, r4]);
    expect(profile.diagnosedCount).toBe(3);
    expect(profile.undiagnosedCount).toBe(1);
    expect(profile.topErrorType).toBe('process_omission');
    expect(profile.items[0]).toMatchObject({
      errorType: 'process_omission',
      count: 2,
      activeCount: 1,
      recurrenceTotal: 2,
    });
    expect(profile.items[0]?.share).toBeCloseTo(2 / 3);
  });

  it('按 5 大物理模块汇总初筛已会、错题已掌握、攻克中与未筛查数', () => {
    const mechActive = record({
      id: 'm1',
      templateId: 'T01',
      status: 'needs_practice',
      recurrenceCount: 2,
    });
    const mechMastered = record({
      id: 'm2',
      templateId: 'T02',
      status: 'mastered',
      recurrenceCount: 1,
    });
    const summary = summarizeModuleMastery(
      questionTemplates,
      [mechActive, mechMastered],
      ['T03', 'T01'],
    );

    const mechanics = summary.find((item) => item.module === '力学');
    expect(mechanics).toBeDefined();
    expect(mechanics?.inProgressWrong).toBe(1);
    expect(mechanics?.masteredWrong).toBe(1);
    expect(mechanics?.screenedPassed).toBe(1);
    expect(mechanics?.recurrenceTotal).toBe(3);
    expect(
      (mechanics?.screenedPassed ?? 0) +
        (mechanics?.masteredWrong ?? 0) +
        (mechanics?.inProgressWrong ?? 0) +
        (mechanics?.unscreened ?? 0),
    ).toBe(mechanics?.bankTotal);
  });

  it('高频复发清单按复发次数降序排列并忽略 0 次复发', () => {
    const a = record({ id: 'a', recurrenceCount: 1, updatedAt: hoursFromBase(-1) });
    const b = record({ id: 'b', recurrenceCount: 3, updatedAt: hoursFromBase(-5) });
    const c = record({ id: 'c', recurrenceCount: 0, updatedAt: hoursFromBase(0) });
    const d = record({ id: 'd', recurrenceCount: 3, updatedAt: hoursFromBase(-2) });

    expect(topRecurrentRecords([a, b, c, d], 2).map((r) => r.id)).toEqual(['d', 'b']);
  });
});
