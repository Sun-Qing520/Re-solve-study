import { describe, expect, it } from 'vitest';
import { createDemoRecords } from '../data/demoRecords';
import { questionTemplates } from '../data/questions';
import type { WrongQuestion } from '../types/wrongQuestion';
import {
  featuredStarterQuestions,
  listActionableTasks,
  navBadgeCounts,
  pickNextActionableTask,
  workflowStages,
} from './onboarding';

const NOW = new Date('2026-04-12T10:00:00.000Z');

function makeRecord(overrides: Partial<WrongQuestion> & Pick<WrongQuestion, 'id' | 'templateId'>): WrongQuestion {
  return {
    originalWrongOptionId: 'A',
    selfReportedErrorType: 'process_omission',
    note: '',
    status: 'needs_practice',
    reviewStage: 0,
    dueAt: null,
    recurrenceCount: 0,
    attempts: [],
    hintProgress: 0,
    createdAt: '2026-04-10T08:00:00.000Z',
    updatedAt: '2026-04-10T08:00:00.000Z',
    ...overrides,
  };
}

describe('featuredStarterQuestions', () => {
  it('返回 3 道高频起手题模型且均来自题库', () => {
    const picks = featuredStarterQuestions(questionTemplates);
    expect(picks).toHaveLength(3);
    expect(picks.map((item) => item.question.id)).toEqual(['T02', 'T03', 'T08']);
    for (const item of picks) {
      expect(item.trapSummary.length).toBeGreaterThan(6);
    }
  });
});

describe('listActionableTasks 与 pickNextActionableTask', () => {
  it('按逾期回测 > 今日到期回测 > 待复训 > 待定位排序', () => {
    const records: WrongQuestion[] = [
      makeRecord({
        id: 'diag-1',
        templateId: 'T01',
        status: 'needs_diagnosis',
        selfReportedErrorType: null,
        updatedAt: '2026-04-12T09:00:00.000Z',
      }),
      makeRecord({
        id: 'prac-1',
        templateId: 'T03',
        status: 'needs_practice',
        updatedAt: '2026-04-12T08:00:00.000Z',
      }),
      makeRecord({
        id: 'due-1',
        templateId: 'T02',
        status: 'waiting_review',
        reviewStage: 1,
        dueAt: '2026-04-12T08:30:00.000Z',
      }),
      makeRecord({
        id: 'overdue-1',
        templateId: 'T08',
        status: 'waiting_review',
        reviewStage: 0,
        dueAt: '2026-04-10T08:00:00.000Z',
      }),
      makeRecord({
        id: 'future-1',
        templateId: 'T04',
        status: 'waiting_review',
        reviewStage: 0,
        dueAt: '2026-04-14T08:00:00.000Z',
      }),
      makeRecord({
        id: 'mastered-1',
        templateId: 'T05',
        status: 'mastered',
      }),
    ];

    const tasks = listActionableTasks(records, NOW);
    expect(tasks.map((task) => task.record.id)).toEqual([
      'overdue-1',
      'due-1',
      'prac-1',
      'diag-1',
    ]);
    expect(tasks[0]?.overdue).toBe(true);
    expect(tasks[0]?.kind).toBe('overdue_review');
    expect(tasks[1]?.kind).toBe('due_review');
    expect(tasks[2]?.to).toBe('/practice/prac-1');
    expect(tasks[3]?.to).toBe('/wrong?focus=diag-1');

    const nextExcludingFirst = pickNextActionableTask(records, NOW, 'overdue-1');
    expect(nextExcludingFirst?.record.id).toBe('due-1');
  });

  it('没有待办时返回 null', () => {
    const records: WrongQuestion[] = [
      makeRecord({
        id: 'future-1',
        templateId: 'T04',
        status: 'waiting_review',
        dueAt: '2026-04-15T08:00:00.000Z',
      }),
    ];
    expect(pickNextActionableTask(records, NOW)).toBeNull();
  });
});

describe('navBadgeCounts 与 workflowStages', () => {
  it('空记录时各项为 0', () => {
    expect(navBadgeCounts([], NOW)).toEqual({
      todayActionable: 0,
      todayDueReviews: 0,
      todayOverdue: 0,
      wrongTotal: 0,
      masteredCount: 0,
    });
    const stages = workflowStages([], NOW);
    expect(stages).toHaveLength(4);
    expect(stages.every((stage) => stage.count === 0 && !stage.urgent)).toBe(true);
  });

  it('演示数据下能正确汇总待处理数与四阶段分布', () => {
    const demo = createDemoRecords(NOW);
    const badges = navBadgeCounts(demo, NOW);
    expect(badges.wrongTotal).toBe(demo.length);
    expect(badges.todayDueReviews).toBeGreaterThan(0);
    expect(badges.todayOverdue).toBeGreaterThan(0);
    expect(badges.todayActionable).toBeGreaterThanOrEqual(badges.todayDueReviews);

    const stages = workflowStages(demo, NOW);
    const sum = stages.reduce((acc, stage) => acc + stage.count, 0);
    expect(sum).toBe(demo.length);
    expect(stages[2]?.urgent).toBe(true);
    expect(stages[2]?.shortHint).toContain('已到期');
  });
});
