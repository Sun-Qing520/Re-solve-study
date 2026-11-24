import { describe, expect, it } from 'vitest';
import type { WrongQuestion } from '../types/wrongQuestion';
import {
  countByStatus,
  emptyStatusCounts,
  filterRecords,
  pendingActionCount,
  sortByUpdatedDesc,
  summarizeAttempts,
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
    { id: 'a1', selectedOptionId: 'A', isCorrect: false, hintLevelUsed: 0, answeredAt: '2026-11-24T09:00:00.000Z' },
    { id: 'a2', selectedOptionId: 'C', isCorrect: false, hintLevelUsed: 1, answeredAt: '2026-11-24T09:01:00.000Z' },
  ],
});
const WAITING = record({
  id: 'wq-3',
  status: 'waiting_review',
  templateId: 'T08',
  updatedAt: '2026-11-24T10:00:00.000Z',
  attempts: [
    { id: 'a3', selectedOptionId: 'B', isCorrect: true, hintLevelUsed: 0, answeredAt: '2026-11-24T10:00:00.000Z' },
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
