import { describe, expect, it } from 'vitest';
import { findQuestionById } from '../data/questions';
import { createWrongQuestion, updateDiagnosis } from './reviewFlow';
import type { QuestionTemplate } from '../types/question';
import type { PracticeAttempt, WrongQuestion } from '../types/wrongQuestion';
import { generateVariant } from './variants/index';
import { validateVariant } from './variants/validate';
import {
  activeSnapshot,
  attemptQuestionView,
  displayQuestionView,
  ensureTaskVariant,
  hasTaskVariant,
  isTaskActive,
  taskQuestionView,
  taskSeed,
  variantModeLabel,
} from './variantFlow';

const NOW = new Date('2026-11-26T09:00:00.000Z');
const LATER = new Date('2026-11-26T09:30:00.000Z');

function template(id: string): QuestionTemplate {
  const found = findQuestionById(id);
  if (!found) {
    throw new Error(`种子题 ${id} 不存在`);
  }
  return found;
}

function waitingRecord(templateId: string): WrongQuestion {
  const base = template(templateId);
  const created = createWrongQuestion(
    { templateId, originalWrongOptionId: base.typicalWrongOptionId, note: '阶段 4 验收' },
    base,
    NOW,
  );
  return updateDiagnosis(created, base.errorTypes[0] ?? 'concept_confusion', NOW);
}

describe('taskSeed 确定性', () => {
  it('同样的输入得到同样的种子', () => {
    const input = { recordId: 'wq-1', templateId: 'T01', taskTag: 'practice-0', at: NOW };
    expect(taskSeed(input)).toBe(taskSeed(input));
  });

  it('换一个任务标识就换种子', () => {
    const base = { recordId: 'wq-1', templateId: 'T01', at: NOW };
    expect(taskSeed({ ...base, taskTag: 'practice-0' })).not.toBe(
      taskSeed({ ...base, taskTag: 'review-1' }),
    );
    expect(taskSeed({ ...base, taskTag: 'practice-0' })).not.toBe(
      taskSeed({ ...base, recordId: 'wq-2', taskTag: 'practice-0' }),
    );
  });

  it('种子是非负安全整数', () => {
    expect(taskSeed({ recordId: 'wq-1', templateId: 'T02', taskTag: 'practice-0', at: NOW })).toBeGreaterThanOrEqual(0);
    expect(
      Number.isSafeInteger(
        taskSeed({ recordId: 'wq-很长很长的标识', templateId: 'T08', taskTag: 'review-2', at: NOW }),
      ),
    ).toBe(true);
  });
});

describe('ensureTaskVariant 任务快照', () => {
  it('待复训的变式题生成并带上快照', () => {
    const next = ensureTaskVariant(waitingRecord('T01'), template('T01'), NOW);
    const snapshot = next.activeVariant;
    if (!snapshot) {
      throw new Error('待复训的变式题应当生成快照');
    }
    expect(snapshot.templateId).toBe('T01');
    expect(snapshot.generatedAt).toBe(NOW.toISOString());
    expect(validateVariant(snapshot)).toEqual([]);
  });

  it('回测到期后才生成任务快照，未到期原样返回', () => {
    const record = { ...waitingRecord('T02'), status: 'waiting_review' as const, dueAt: LATER.toISOString() };
    const tooEarly = new Date(LATER.getTime() - 60_000);
    expect(ensureTaskVariant(record, template('T02'), tooEarly)).toBe(record);
    const due = ensureTaskVariant(record, template('T02'), LATER);
    expect(due.activeVariant?.templateId).toBe('T02');
    expect(due.activeVariant?.generatedAt).toBe(LATER.toISOString());
  });

  it('重复调用不会换题（刷新后仍是同一道变式）', () => {
    const first = ensureTaskVariant(waitingRecord('T01'), template('T01'), NOW);
    const second = ensureTaskVariant(first, template('T01'), new Date('2026-12-31T23:00:00.000Z'));
    expect(second).toBe(first);
    expect(second.activeVariant).toEqual(first.activeVariant);
  });

  it('快照经 JSON 往返后仍然保持不变', () => {
    const first = ensureTaskVariant(waitingRecord('T08'), template('T08'), NOW);
    const revived = JSON.parse(JSON.stringify(first)) as WrongQuestion;
    const next = ensureTaskVariant(revived, template('T08'), new Date('2027-01-01T00:00:00.000Z'));
    expect(next.activeVariant).toEqual(first.activeVariant);
  });

  it('未接入变式的题目不生成快照', () => {
    const record = waitingRecord('T03');
    const next = ensureTaskVariant(record, template('T03'), NOW);
    expect(next).toBe(record);
    expect(hasTaskVariant(next)).toBe(false);
    expect('activeVariant' in next).toBe(false);
  });

  it('待定位与已掌握不生成快照', () => {
    const base = template('T01');
    const diagnosed = waitingRecord('T01');
    const pending: WrongQuestion = { ...diagnosed, status: 'needs_diagnosis' };
    expect(ensureTaskVariant(pending, base, NOW)).toBe(pending);
    const mastered: WrongQuestion = { ...diagnosed, status: 'mastered', dueAt: null };
    expect(ensureTaskVariant(mastered, base, NOW)).toBe(mastered);
  });

  it('任务通过后要等下一轮回测到期才换新变式', () => {
    const first = ensureTaskVariant(waitingRecord('T01'), template('T01'), NOW);
    const dueAt = new Date(NOW.getTime() + 86_400_000);
    const cleared: WrongQuestion = {
      ...first,
      activeVariant: undefined,
      status: 'waiting_review',
      dueAt: dueAt.toISOString(),
    };
    expect(ensureTaskVariant(cleared, template('T01'), LATER)).toBe(cleared);
    const second = ensureTaskVariant(cleared, template('T01'), dueAt);
    expect(second.activeVariant).toBeDefined();
    expect(second.activeVariant?.stem).not.toBe(first.activeVariant?.stem);
  });
});

describe('快照读取入口', () => {
  it('activeSnapshot 优先取当前任务，其次取最近一次尝试', () => {
    const withActive = ensureTaskVariant(waitingRecord('T02'), template('T02'), NOW);
    expect(activeSnapshot(withActive)).toEqual(withActive.activeVariant);

    const snapshot = generateVariant('T02', 8, NOW);
    const fromAttempt: WrongQuestion = {
      ...withActive,
      activeVariant: undefined,
      attempts: [
        {
          id: 'attempt-1',
          selectedOptionId: snapshot.correctOptionId,
          isCorrect: true,
          kind: 'practice',
          hintLevelUsed: 0,
          answeredAt: NOW.toISOString(),
          variant: snapshot,
        },
      ],
    };
    expect(activeSnapshot(fromAttempt)).toEqual(snapshot);
  });

  it('taskQuestionView 有快照时返回快照题面，没有时返回原题', () => {
    const base = template('T01');
    const withoutSnapshot: WrongQuestion = { ...waitingRecord('T01'), activeVariant: undefined };
    expect(taskQuestionView(withoutSnapshot, base)).toBe(base);

    const withActive = ensureTaskVariant(waitingRecord('T01'), base, NOW);
    const variantView = taskQuestionView(withActive, base);
    expect(variantView.stem).toBe(withActive.activeVariant?.stem);
    expect(variantView.correctOptionId).toBe(withActive.activeVariant?.correctOptionId);
    expect(variantView.knowledgePoint).toBe(base.knowledgePoint);
  });

  it('模式标注区分变式与原题', () => {
    const parameterized = generateVariant('T01', 2, NOW);
    const combination = generateVariant('T08', 2, NOW);
    expect(variantModeLabel(parameterized, 'practice')).toBe('数值参数化变式');
    expect(variantModeLabel(combination, 'review')).toBe('条件组合变式');
    expect(variantModeLabel(null, 'practice')).toBe('原题校正');
    expect(variantModeLabel(null, 'review')).toBe('原题回测');
  });
});

describe('attemptQuestionView 历史作答的题面', () => {
  const base = template('T01');

  function frozenAttempt(at: Date): { attempt: PracticeAttempt; snapshot: NonNullable<WrongQuestion['activeVariant']> } {
    const task = ensureTaskVariant(waitingRecord('T01'), base, at);
    const snapshot = task.activeVariant;
    if (!snapshot) {
      throw new Error('本轮任务没有生成快照');
    }
    return {
      snapshot,
      attempt: {
        id: 'at-1',
        selectedOptionId: snapshot.correctOptionId,
        isCorrect: true,
        kind: 'practice',
        hintLevelUsed: 0,
        answeredAt: at.toISOString(),
        variant: snapshot,
      },
    };
  }

  it('带快照的作答永远按那次冻结的快照展示答案与解析', () => {
    const { attempt, snapshot } = frozenAttempt(NOW);
    const view = attemptQuestionView(attempt, base);
    expect(view.stem).toBe(snapshot.stem);
    expect(view.correctOptionId).toBe(snapshot.correctOptionId);
    expect(view.solutionSteps).toEqual(snapshot.solutionSteps);
    expect(view.knowledgePoint).toBe(base.knowledgePoint);
  });

  it('下一轮另取的新快照不会改写上一轮作答的题面', () => {
    const { attempt, snapshot } = frozenAttempt(NOW);
    const next = generateVariant('T01', 7, LATER);
    const nextRecord: WrongQuestion = { ...waitingRecord('T01'), status: 'waiting_review', activeVariant: next };

    expect(taskQuestionView(nextRecord, base).stem).toBe(next.stem);
    expect(attemptQuestionView(attempt, base).stem).toBe(snapshot.stem);
  });

  it('没有快照的原题作答仍按题库原题展示', () => {
    const attempt: PracticeAttempt = {
      id: 'at-2',
      selectedOptionId: 'A',
      isCorrect: false,
      kind: 'practice',
      hintLevelUsed: 0,
      answeredAt: NOW.toISOString(),
    };
    expect(attemptQuestionView(attempt, base)).toBe(base);
    expect(attemptQuestionView(attempt, template('T03'))).toBe(template('T03'));
  });
});

describe('isTaskActive 与 displayQuestionView', () => {
  const base = template('T02');

  function attemptWith(
    snapshot: NonNullable<WrongQuestion['activeVariant']>,
    kind: 'practice' | 'review',
    isCorrect: boolean,
  ): PracticeAttempt {
    return {
      id: `at-${kind}`,
      selectedOptionId: snapshot.correctOptionId,
      isCorrect,
      kind,
      hintLevelUsed: 0,
      answeredAt: NOW.toISOString(),
      variant: snapshot,
    };
  }

  it('待复训与到期的回测算进行中，未到期回测与已掌握不算', () => {
    const practice = waitingRecord('T02');
    expect(isTaskActive(practice, NOW)).toBe(true);

    const notDue: WrongQuestion = {
      ...practice,
      status: 'waiting_review',
      dueAt: LATER.toISOString(),
    };
    expect(isTaskActive(notDue, NOW)).toBe(false);
    expect(isTaskActive(notDue, LATER)).toBe(true);

    expect(isTaskActive({ ...practice, status: 'mastered', dueAt: null }, NOW)).toBe(false);
  });

  it('进行中的任务展示当前任务快照', () => {
    const record = ensureTaskVariant(waitingRecord('T02'), base, NOW);
    const view = displayQuestionView(record, base, NOW);
    expect(view.stem).toBe(record.activeVariant?.stem);
    expect(view.correctOptionId).toBe(record.activeVariant?.correctOptionId);
  });

  it('任务通过后展示本次作答的题面，提前生成的下一轮快照不出现', () => {
    const done = generateVariant('T02', 5, NOW);
    const premature = generateVariant('T02', 6, LATER);
    expect(premature.stem).not.toBe(done.stem);
    const record: WrongQuestion = {
      ...waitingRecord('T02'),
      status: 'waiting_review',
      dueAt: new Date(NOW.getTime() + 86_400_000).toISOString(),
      activeVariant: premature,
      attempts: [attemptWith(done, 'practice', true)],
    };
    const view = displayQuestionView(record, base, LATER);
    expect(view.stem).toBe(done.stem);
    expect(view.correctOptionId).toBe(done.correctOptionId);
    expect(view.solutionSteps).toEqual(done.solutionSteps);
    expect(view.typicalErrorNote).toBe(done.typicalErrorNote);
  });

  it('刷新完成页（重新读取记录）仍取本次作答的快照', () => {
    const done = generateVariant('T01', 9, NOW);
    const record: WrongQuestion = {
      ...waitingRecord('T01'),
      status: 'waiting_review',
      dueAt: new Date(NOW.getTime() + 86_400_000).toISOString(),
      attempts: [attemptWith(done, 'practice', true)],
    };
    const revived = JSON.parse(JSON.stringify(record)) as WrongQuestion;
    expect(displayQuestionView(revived, template('T01'), LATER).stem).toBe(done.stem);
  });

  it('已掌握记录展示最后一次回测的题面', () => {
    const finalReview = generateVariant('T08', 12, NOW);
    const record: WrongQuestion = {
      ...waitingRecord('T08'),
      status: 'mastered',
      dueAt: null,
      attempts: [attemptWith(generateVariant('T08', 11, NOW), 'review', true), attemptWith(finalReview, 'review', true)],
    };
    expect(displayQuestionView(record, template('T08'), LATER).stem).toBe(finalReview.stem);
  });

  it('没有快照的记录仍按题库原题展示', () => {
    expect(displayQuestionView(waitingRecord('T03'), template('T03'), NOW)).toBe(template('T03'));
  });
});
