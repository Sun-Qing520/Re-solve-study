import { describe, expect, it } from 'vitest';
import { recordReviewAttempt } from '../lib/reviewFlow';
import { bucketByDue, canStartReview } from '../lib/reviewSchedule';
import { countByStatus, summarizeAttemptKinds } from '../lib/reviewStats';
import { parseWrongQuestion } from '../lib/storage';
import { findQuestionById } from './questions';
import { createDemoRecords } from './demoRecords';

const NOW = new Date(2026, 10, 24, 12, 0, 0);
const DAY_MS = 86_400_000;

const records = createDemoRecords(NOW);

function statusOf(templateId: string) {
  const record = records.find((item) => item.templateId === templateId);
  if (!record) {
    throw new Error(`演示数据缺少题目 ${templateId}`);
  }
  return record;
}

describe('演示数据：结构与真实性', () => {
  it('每条记录都能被本地存储解析器原样接收', () => {
    for (const record of records) {
      expect(parseWrongQuestion(JSON.parse(JSON.stringify(record)))).toEqual(record);
    }
  });

  it('题目都在题库中，且当时的错误选项不是正确选项', () => {
    expect(records.length).toBeGreaterThan(0);
    for (const record of records) {
      const question = findQuestionById(record.templateId);
      expect(question, `${record.templateId} 不在题库中`).toBeDefined();
      expect(record.originalWrongOptionId).not.toBe(question?.correctOptionId);
    }
  });

  it('记录 id 与尝试 id 全局唯一', () => {
    const ids = records.map((record) => record.id);
    expect(new Set(ids).size).toBe(records.length);
    const attemptIds = records.flatMap((record) => record.attempts.map((attempt) => attempt.id));
    expect(new Set(attemptIds).size).toBe(attemptIds.length);
  });

  it('备注全部标注为演示数据，不伪装真实学习成果', () => {
    for (const record of records) {
      expect(record.note.startsWith('演示数据')).toBe(true);
    }
  });

  it('状态与回测时间符合调度规则：未到期与已掌握都没有回测时间', () => {
    for (const record of records) {
      if (record.status === 'needs_diagnosis' || record.status === 'mastered') {
        expect(record.dueAt).toBeNull();
      }
      if (record.status === 'waiting_review') {
        expect(record.dueAt).not.toBeNull();
      }
      if (record.status !== 'needs_practice') {
        expect(record.hintProgress).toBe(0);
      }
    }
  });
});

describe('演示数据：覆盖的场景', () => {
  it('四种状态各有记录：待定位 1 条、待复训 2 条、待回测 4 条、已掌握 1 条', () => {
    expect(countByStatus(records)).toEqual({
      needs_diagnosis: 1,
      needs_practice: 2,
      waiting_review: 4,
      mastered: 1,
    });
  });

  it('今日到期 2 条、逾期未回测 1 条、未到期 1 条', () => {
    const due = bucketByDue(records, NOW);
    expect(due.dueToday.map((record) => record.templateId)).toEqual(['T04', 'T08']);
    expect(due.overdue.map((record) => record.templateId)).toEqual(['T06']);
    expect(due.upcoming.map((record) => record.templateId)).toEqual(['T09']);
    expect(due.actionable.map((record) => record.templateId)).toEqual(['T06', 'T04', 'T08']);
  });

  it('逾期与今日到期记录都能直接进入回测', () => {
    for (const record of bucketByDue(records, NOW).actionable) {
      expect(canStartReview(record, NOW)).toBe(true);
    }
    expect(canStartReview(statusOf('T09'), NOW)).toBe(false);
  });

  it('包含一条回测答错的复发记录：退回待复训并保留完整尝试历史', () => {
    const recurrence = statusOf('T10');
    expect(recurrence.status).toBe('needs_practice');
    expect(recurrence.reviewStage).toBe(0);
    expect(recurrence.dueAt).toBeNull();
    expect(recurrence.recurrenceCount).toBe(1);
    expect(recurrence.attempts.map((attempt) => attempt.kind)).toEqual([
      'practice',
      'review',
      'review',
    ]);
    expect(recurrence.attempts.map((attempt) => attempt.isCorrect)).toEqual([true, true, false]);
  });

  it('包含一条 reviewStage 4 且已到期的记录，答对即进入阶段掌握', () => {
    const finalStage = statusOf('T08');
    expect(finalStage.status).toBe('waiting_review');
    expect(finalStage.reviewStage).toBe(4);
    expect(canStartReview(finalStage, NOW)).toBe(true);
    const question = findQuestionById(finalStage.templateId);
    const afterPass = recordReviewAttempt(finalStage, question?.correctOptionId ?? 'A', NOW);
    expect(afterPass.status).toBe('mastered');
    expect(afterPass.dueAt).toBeNull();
    expect(afterPass.attempts.length).toBe(finalStage.attempts.length + 1);
  });

  it('阶段掌握记录走完了原题复训与五次长周期回测', () => {
    const mastered = statusOf('T12');
    expect(mastered.status).toBe('mastered');
    expect(mastered.attempts.map((attempt) => attempt.kind)).toEqual([
      'practice',
      'review',
      'review',
      'review',
      'review',
      'review',
    ]);
    expect(mastered.attempts.every((attempt) => attempt.isCorrect)).toBe(true);
  });

  it('复训与回测分开计数：回测通过率按 review 统计', () => {
    expect(summarizeAttemptKinds(records)).toEqual({
      practiceTotal: 7,
      practiceCorrect: 6,
      reviewTotal: 12,
      reviewCorrect: 11,
      recurrenceTotal: 1,
    });
  });
});

describe('演示数据：时间跟随当前时间生成', () => {
  it('换一批当前时间后，回测时间整体平移且分桶结果一致', () => {
    const shiftedNow = new Date(NOW.getTime() + 30 * DAY_MS);
    const shifted = createDemoRecords(shiftedNow);
    expect(countByStatus(shifted)).toEqual(countByStatus(records));
    const baseDue = bucketByDue(records, NOW);
    const movedDue = bucketByDue(shifted, shiftedNow);
    expect(movedDue.dueToday.map((record) => record.templateId)).toEqual(
      baseDue.dueToday.map((record) => record.templateId),
    );
    expect(movedDue.overdue.map((record) => record.templateId)).toEqual(
      baseDue.overdue.map((record) => record.templateId),
    );
    expect(movedDue.upcoming.map((record) => record.templateId)).toEqual(
      baseDue.upcoming.map((record) => record.templateId),
    );
    for (let index = 0; index < records.length; index += 1) {
      const before = records[index];
      const after = shifted[index];
      expect(after.attempts.length).toBe(before.attempts.length);
      expect(after.dueAt).toBe(
        before.dueAt === null ? null : new Date(new Date(before.dueAt).getTime() + 30 * DAY_MS).toISOString(),
      );
      for (let i = 0; i < before.attempts.length; i += 1) {
        const beforeTime = new Date(before.attempts[i].answeredAt).getTime();
        const afterTime = new Date(after.attempts[i].answeredAt).getTime();
        expect(afterTime - beforeTime).toBe(30 * DAY_MS);
      }
    }
  });

  it('尝试时间不晚于记录创建后的当前时间', () => {
    for (const record of records) {
      expect(new Date(record.createdAt).getTime()).toBeLessThanOrEqual(NOW.getTime());
      expect(new Date(record.updatedAt).getTime()).toBeLessThanOrEqual(NOW.getTime());
      for (const attempt of record.attempts) {
        expect(new Date(attempt.answeredAt).getTime()).toBeLessThanOrEqual(NOW.getTime());
      }
    }
  });

  it('回测提示进度归零，演示数据不会自带已解锁提示', () => {
    for (const record of records.filter((item) => item.status !== 'needs_practice')) {
      expect(record.hintProgress).toBe(0);
    }
    expect(statusOf('T03').hintProgress).toBe(1);
  });
});
