import { describe, expect, it } from 'vitest';
import { findQuestionById } from '../data/questions';
import { createWrongQuestion, recordAttempt, recordReviewAttempt, updateDiagnosis } from './reviewFlow';
import type { OptionId, QuestionTemplate } from '../types/question';
import type { PracticeAttempt, WrongQuestion } from '../types/wrongQuestion';
import { generateVariant } from './variants/index';
import { variantSignature } from './variants/primitives';
import { validateVariant } from './variants/validate';
import {
  activeSnapshot,
  attemptQuestionView,
  canStartNextVariant,
  displayQuestionView,
  ensureTaskVariant,
  hasTaskVariant,
  isTaskActive,
  startNextVariant,
  taskQuestionView,
  taskSeed,
  trialVariant,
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

  it('不在变式清单的题目不生成快照', () => {
    const fake: QuestionTemplate = { ...template('T01'), id: 'T99' };
    const record: WrongQuestion = { ...waitingRecord('T01'), templateId: 'T99' };
    const next = ensureTaskVariant(record, fake, NOW);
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
    const base = template('T01');
    const first = ensureTaskVariant(waitingRecord('T01'), base, NOW);
    const firstVariant = first.activeVariant;
    if (!firstVariant) {
      throw new Error('待复训任务应当已锁定快照');
    }
    const passed = recordAttempt(first, firstVariant.correctOptionId, NOW);
    const dueAt = new Date(passed.dueAt ?? '');
    expect(ensureTaskVariant(passed, base, LATER)).toBe(passed);
    const second = ensureTaskVariant(passed, base, dueAt);
    expect(second.activeVariant).toBeDefined();
    expect(second.activeVariant?.stem).not.toBe(firstVariant.stem);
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
    expect(attemptQuestionView(attempt, template('T09'))).toBe(template('T09'));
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
    expect(displayQuestionView(waitingRecord('T09'), template('T09'), NOW)).toBe(template('T09'));
  });
});

describe('历史变式去重与答错换新变式', () => {
  function correctOf(record: WrongQuestion): OptionId {
    const snapshot = record.activeVariant;
    if (!snapshot) {
      throw new Error('本轮任务应当已锁定快照');
    }
    return snapshot.correctOptionId;
  }

  function wrongOf(record: WrongQuestion): 'A' | 'B' {
    return correctOf(record) === 'A' ? 'B' : 'A';
  }

  function dueDate(record: WrongQuestion): Date {
    if (!record.dueAt) {
      throw new Error('待回测记录应当有排期');
    }
    return new Date(record.dueAt);
  }

  it.each(['T01', 'T02', 'T03', 'T04', 'T05', 'T06', 'T07', 'T08', 'T09', 'T10', 'T11', 'T12', 'T13', 'T14', 'T15', 'T16', 'T17', 'T18', 'T19', 'T20', 'T21', 'T22', 'T23', 'T24'] as const)(
    '%s 连续多轮任务（含答错重做与换新变式）不会重复已做过的变式',
    (templateId) => {
      const base = template(templateId);
      const seen = new Set<string>();
      const lock = (record: WrongQuestion, at: Date): WrongQuestion => {
        const next = ensureTaskVariant(record, base, at);
        const snapshot = next.activeVariant;
        if (!snapshot) {
          throw new Error('进行中的任务应当锁定快照');
        }
        const signature = variantSignature(snapshot);
        expect(seen.has(signature)).toBe(false);
        expect(snapshot.stem).not.toBe(base.stem);
        seen.add(signature);
        return next;
      };

      let record = waitingRecord(templateId);
      record = lock(record, NOW);
      record = recordAttempt(record, correctOf(record), NOW);

      // 第一次回测答错：退回待复训，随后显式换一道新变式。
      const firstDue = dueDate(record);
      record = lock(record, firstDue);
      record = recordReviewAttempt(record, wrongOf(record), firstDue);
      expect(record.status).toBe('needs_practice');

      const rerollAt = new Date(firstDue.getTime() + 60_000);
      const rerolled = startNextVariant(record, base, rerollAt);
      const rerollSignature = variantSignature(rerolled.activeVariant ?? { templateId: '', stem: '' });
      expect(seen.has(rerollSignature)).toBe(false);
      seen.add(rerollSignature);
      record = recordAttempt(rerolled, correctOf(rerolled), rerollAt);

      // 之后前 3 轮回测全部答对（共 6 轮不重复变式），继续完成长周期 2 轮进入阶段掌握。
      for (let stage = 0; stage < 3; stage += 1) {
        const due = dueDate(record);
        expect(due.getTime()).toBeGreaterThan(NOW.getTime());
        record = lock(record, due);
        record = recordReviewAttempt(record, correctOf(record), due);
      }
      expect(seen.size).toBe(6);
      expect(record.attempts).toHaveLength(6);
      for (let stage = 3; stage < 5; stage += 1) {
        const due = dueDate(record);
        record = ensureTaskVariant(record, base, due);
        record = recordReviewAttempt(record, correctOf(record), due);
      }
      expect(record.status).toBe('mastered');
      expect(record.attempts).toHaveLength(8);
    },
  );

  it('ensureTaskVariant 避开历史 attempt 中出现过的变式', () => {
    const base = template('T08');
    const history = Array.from({ length: 6 }, (_, index) => generateVariant('T08', index * 97 + 11, NOW));
    const record: WrongQuestion = {
      ...waitingRecord('T08'),
      activeVariant: undefined,
      attempts: history.map((snapshot, index) => ({
        id: `at-${String(index)}`,
        selectedOptionId: snapshot.correctOptionId,
        isCorrect: true,
        kind: 'practice' as const,
        hintLevelUsed: 0 as const,
        answeredAt: NOW.toISOString(),
        variant: snapshot,
      })),
    };
    const next = ensureTaskVariant(record, base, LATER);
    const signature = variantSignature(next.activeVariant ?? { templateId: '', stem: '' });
    for (const snapshot of history) {
      expect(signature).not.toBe(variantSignature(snapshot));
    }
  });

  it('canStartNextVariant 只在复训答错且上次使用变式时为真', () => {
    const base = template('T01');
    const pending = waitingRecord('T01');
    expect(canStartNextVariant(pending)).toBe(false);

    const tasked = ensureTaskVariant(pending, base, NOW);
    expect(canStartNextVariant(tasked)).toBe(false);

    const wrong = recordAttempt(tasked, wrongOf(tasked), NOW);
    expect(canStartNextVariant(wrong)).toBe(true);

    const passed = recordAttempt(tasked, correctOf(tasked), NOW);
    expect(canStartNextVariant(passed)).toBe(false);

    const legacyWrong: WrongQuestion = {
      ...wrong,
      attempts: wrong.attempts.map((attempt) => ({ ...attempt, variant: undefined })),
    };
    expect(canStartNextVariant(legacyWrong)).toBe(false);

    const withoutActive: WrongQuestion = { ...wrong, activeVariant: undefined };
    expect(canStartNextVariant(withoutActive)).toBe(false);

    const plain = waitingRecord('T09');
    const plainWrong = recordAttempt(plain, plain.originalWrongOptionId!, NOW);
    expect(canStartNextVariant(plainWrong)).toBe(false);
  });

  it('startNextVariant 换新题面、归零提示，历史 attempt 的快照绝不被覆盖', () => {
    const base = template('T02');
    const tasked = ensureTaskVariant(waitingRecord('T02'), base, NOW);
    const firstSnapshot = tasked.activeVariant;
    if (!firstSnapshot) {
      throw new Error('应当已生成快照');
    }
    const wrong = recordAttempt(tasked, wrongOf(tasked), NOW);
    const frozenAttempts = structuredClone(wrong.attempts);
    expect(wrong.hintProgress).toBe(1);

    const rerolled = startNextVariant(wrong, base, LATER);
    expect(rerolled.status).toBe('needs_practice');
    expect(rerolled.hintProgress).toBe(0);
    expect(rerolled.updatedAt).toBe(LATER.toISOString());
    expect(rerolled.activeVariant?.stem).not.toBe(firstSnapshot.stem);
    expect(rerolled.attempts).toEqual(frozenAttempts);
    expect(rerolled.attempts[0]?.variant).toEqual(firstSnapshot);
    expect(validateVariant(rerolled.activeVariant ?? firstSnapshot)).toEqual([]);

    // 在新变式上作答后，旧 attempt 的快照依旧原样。
    const answered = recordAttempt(rerolled, correctOf(rerolled), LATER);
    expect(answered.attempts[0]?.variant).toEqual(firstSnapshot);
    expect(answered.attempts[1]?.variant).toEqual(rerolled.activeVariant);
    expect(attemptQuestionView(answered.attempts[0] ?? frozenAttempts[0], base).stem).toBe(firstSnapshot.stem);
  });

  it('换新变式后未作答前不允许再换，新题再次答错后才重新允许', () => {
    const base = template('T01');
    const tasked = ensureTaskVariant(waitingRecord('T01'), base, NOW);
    const wrong = recordAttempt(tasked, wrongOf(tasked), NOW);
    expect(canStartNextVariant(wrong)).toBe(true);

    const rerolled = startNextVariant(wrong, base, LATER);
    expect(canStartNextVariant(rerolled)).toBe(false);
    expect(() => startNextVariant(rerolled, base, LATER)).toThrow(/复训答错/);

    const wrongAgain = recordAttempt(rerolled, wrongOf(rerolled), LATER);
    expect(canStartNextVariant(wrongAgain)).toBe(true);
    const second = startNextVariant(wrongAgain, base, new Date(LATER.getTime() + 60_000));
    expect(second.activeVariant?.stem).not.toBe(rerolled.activeVariant?.stem);
    expect(second.activeVariant?.stem).not.toBe(wrong.activeVariant?.stem);
    expect(canStartNextVariant(second)).toBe(false);
  });

  it('换新变式后刷新不换题，重复换新确定性可复现且逐次避开历史', () => {
    const base = template('T08');
    let record = ensureTaskVariant(waitingRecord('T08'), base, NOW);
    const seen = new Set<string>([variantSignature(record.activeVariant ?? { templateId: '', stem: '' })]);
    record = recordAttempt(record, wrongOf(record), NOW);

    for (let round = 0; round < 5; round += 1) {
      const at = new Date(NOW.getTime() + (round + 1) * 60_000);
      const rerolled = startNextVariant(record, base, at);
      const signature = variantSignature(rerolled.activeVariant ?? { templateId: '', stem: '' });
      expect(seen.has(signature)).toBe(false);
      seen.add(signature);
      expect(startNextVariant(record, base, at)).toEqual(rerolled);
      expect(ensureTaskVariant(rerolled, base, LATER)).toBe(rerolled);
      record = recordAttempt(rerolled, wrongOf(rerolled), at);
    }
  });

  it('不允许换题的状态调用 startNextVariant 会抛出可读错误', () => {
    const base = template('T01');
    const pending = waitingRecord('T01');
    expect(() => startNextVariant(pending, base, NOW)).toThrow(/复训答错/);
    const tasked = ensureTaskVariant(pending, base, NOW);
    const passed = recordAttempt(tasked, correctOf(tasked), NOW);
    expect(() => startNextVariant(passed, base, NOW)).toThrow(/复训答错/);
    expect(() => startNextVariant(tasked, template('T09'), NOW)).toThrow();
  });

  it('回测答错退回后也能换新变式，且新题面避开刚答错的回测题', () => {
    const base = template('T02');
    let record = ensureTaskVariant(waitingRecord('T02'), base, NOW);
    record = recordAttempt(record, correctOf(record), NOW);
    const due = dueDate(record);
    record = ensureTaskVariant(record, base, due);
    const reviewSnapshot = record.activeVariant;
    if (!reviewSnapshot) {
      throw new Error('到期回测应当已锁定快照');
    }
    record = recordReviewAttempt(record, wrongOf(record), due);
    expect(record.status).toBe('needs_practice');
    expect(record.activeVariant).toEqual(reviewSnapshot);
    expect(canStartNextVariant(record)).toBe(true);

    const rerolled = startNextVariant(record, base, new Date(due.getTime() + 60_000));
    expect(rerolled.activeVariant?.stem).not.toBe(reviewSnapshot.stem);
    expect(rerolled.recurrenceCount).toBe(1);
    expect(rerolled.attempts[1]?.variant).toEqual(reviewSnapshot);
  });
});

describe('题模型库试练与已掌握自测取题（trialVariant）', () => {
  it('避开原题题干与本次会话已练签名，且相同输入完全可复现', () => {
    const base = template('T08');
    const seen = new Set<string>();
    const stems = new Set<string>();
    let recent: string | undefined;

    for (let round = 0; round < 6; round += 1) {
      const at = new Date(NOW.getTime() + round * 1_000);
      const snapshot = trialVariant('T08', seen, at, recent);
      expect(trialVariant('T08', seen, at, recent)).toEqual(snapshot);
      expect(validateVariant(snapshot)).toEqual([]);
      expect(snapshot.stem).not.toBe(base.stem);
      const sig = variantSignature(snapshot);
      expect(seen.has(sig)).toBe(false);
      seen.add(sig);
      stems.add(snapshot.stem);
      recent = sig;
    }
    expect(stems.size).toBe(6);
  });

  it('小组合池全部练完后继续换题不抛错，且优先避开最近一道', () => {
    const seen = new Set<string>();
    let recent: string | undefined;
    for (let round = 0; round < 10; round += 1) {
      const at = new Date(NOW.getTime() + round * 1_000);
      const snapshot = trialVariant('T20', seen, at, recent);
      const sig = variantSignature(snapshot);
      if (recent !== undefined) {
        expect(sig).not.toBe(recent);
      }
      seen.add(sig);
      recent = sig;
    }
    expect(seen.size).toBe(6);
  });
});
