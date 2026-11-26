import { describe, expect, it } from 'vitest';
import { findQuestionById } from '../data/questions';
import type { OptionId, QuestionTemplate } from '../types/question';
import type { WrongQuestion } from '../types/wrongQuestion';
import {
  canEnterPractice,
  canUnlockNextHint,
  createWrongQuestion,
  isOptionCorrect,
  practicePassedNotice,
  recordAttempt,
  recordReviewAttempt,
  unlockNextHintLevel,
  updateDiagnosis,
  validateNewWrongQuestion,
} from './reviewFlow';

const NOW = new Date('2026-11-24T09:00:00.000Z');
const LATER = new Date('2026-11-24T09:05:00.000Z');

let idSeed = 0;
function idFactory(): string {
  idSeed += 1;
  return `fake-id-${idSeed}`;
}

function question(id: string): QuestionTemplate {
  const found = findQuestionById(id);
  if (!found) throw new Error(`种子题 ${id} 不存在`);
  return found;
}

const T02 = question('T02'); // 正确答案 B，典型误选 A
const T03 = question('T03'); // 正确答案 B，典型误选 A
const T08 = question('T08'); // 正确答案 B，典型误选 C

function newRecord(template: QuestionTemplate = T02, wrongOptionId: OptionId = 'A') {
  return createWrongQuestion(
    { templateId: template.id, originalWrongOptionId: wrongOptionId, note: '刹车时间没算' },
    template,
    NOW,
    idFactory,
  );
}

function readyForPractice(template: QuestionTemplate = T02) {
  return updateDiagnosis(newRecord(template), 'process_omission', LATER);
}

describe('validateNewWrongQuestion', () => {
  it('接受学生真实选错的选项', () => {
    expect(validateNewWrongQuestion({ templateId: 'T02', originalWrongOptionId: 'A' }, T02)).toEqual(
      [],
    );
  });

  it('拒绝把正确选项当成当时的错误选项', () => {
    expect(validateNewWrongQuestion({ templateId: 'T02', originalWrongOptionId: 'B' }, T02)).toEqual([
      '正确选项 B 不能作为“当时的错误选项”，请选择你真正选错的选项。',
    ]);
  });

  it('拒绝题库之外的选项', () => {
    expect(
      validateNewWrongQuestion({ templateId: 'T02', originalWrongOptionId: 'E' as OptionId }, T02),
    ).toEqual(['请选择一个选项。']);
  });

  it('题目 id 与所选模板不一致时报错', () => {
    expect(
      validateNewWrongQuestion({ templateId: 'T03', originalWrongOptionId: 'A' }, T02),
    ).toEqual(['题目信息已失效，请重新选择题型。']);
  });
});

describe('createWrongQuestion', () => {
  it('新录入的错题停在待定位状态', () => {
    const record = newRecord();
    expect(record).toMatchObject({
      templateId: 'T02',
      originalWrongOptionId: 'A',
      note: '刹车时间没算',
      status: 'needs_diagnosis',
      selfReportedErrorType: null,
      reviewStage: 0,
      dueAt: null,
      recurrenceCount: 0,
      hintProgress: 0,
    });
    expect(record.id).toMatch(/^fake-id-\d+$/);
    expect(record.attempts).toEqual([]);
  });

  it('记录创建与更新时间，备注可为空', () => {
    const record = createWrongQuestion(
      { templateId: 'T03', originalWrongOptionId: 'A' },
      T03,
      NOW,
      idFactory,
    );
    expect(record.note).toBe('');
    expect(record.createdAt).toBe(NOW.toISOString());
    expect(record.updatedAt).toBe(NOW.toISOString());
  });

  it('题库之外的题目不能录入', () => {
    expect(() =>
      createWrongQuestion({ templateId: 'T99', originalWrongOptionId: 'A' }, undefined, NOW, idFactory),
    ).toThrow('T99');
  });

  it('把正确选项当成错误选项时直接抛错', () => {
    expect(() =>
      createWrongQuestion({ templateId: 'T02', originalWrongOptionId: 'B' }, T02, NOW, idFactory),
    ).toThrow('正确选项 B');
  });
});

describe('updateDiagnosis', () => {
  it('确认自评错因后进入待复训', () => {
    const record = updateDiagnosis(newRecord(), 'process_omission', LATER);
    expect(record.selfReportedErrorType).toBe('process_omission');
    expect(record.status).toBe('needs_practice');
    expect(record.reviewStage).toBe(0);
    expect(record.dueAt).toBeNull();
    expect(record.updatedAt).toBe(LATER.toISOString());
  });

  it('允许学生修改建议错因后再生效', () => {
    expect(updateDiagnosis(newRecord(), 'law_condition', LATER).selfReportedErrorType).toBe(
      'law_condition',
    );
  });

  it('拒绝非法错因编码', () => {
    expect(() => updateDiagnosis(newRecord(), 'not_an_error' as never, LATER)).toThrow(
      '未知的错因类型',
    );
  });

  it('待回测状态的记录不再回到待复训', () => {
    const passed = recordAttempt(readyForPractice(), 'B', LATER, idFactory);
    expect(passed.status).toBe('waiting_review');
    expect(() => updateDiagnosis(passed, 'calculation', LATER)).toThrow('当前状态');
  });
});

describe('recordAttempt', () => {
  it('答错时保持待复训，并解锁一级提示', () => {
    const record = recordAttempt(readyForPractice(), 'A', LATER, idFactory);
    expect(record.status).toBe('needs_practice');
    expect(record.hintProgress).toBe(1);
    expect(record.attempts).toHaveLength(1);
    expect(record.attempts[0]).toMatchObject({
      selectedOptionId: 'A',
      isCorrect: false,
      hintLevelUsed: 0,
    });
    expect(record.attempts[0]?.answeredAt).toBe(LATER.toISOString());
  });

  it('答对后进入待回测并安排 1 天后的第一次回测，且不得标记为已掌握', () => {
    const record = recordAttempt(readyForPractice(), 'B', LATER, idFactory);
    expect(record.status).toBe('waiting_review');
    expect(record.reviewStage).toBe(0);
    expect(record.dueAt).toBe(new Date(LATER.getTime() + 86_400_000).toISOString());
    expect(record.recurrenceCount).toBe(0);
    expect(record.attempts[0]).toMatchObject({ selectedOptionId: 'B', isCorrect: true, kind: 'practice' });
    expect(practicePassedNotice(record)).toBe('当次复训通过，等待后续回测');
    expect(practicePassedNotice(record)).not.toContain('已掌握');
  });

  it('复训通过后提示进度归零，下一轮提示需要重新解锁', () => {
    const wrong = recordAttempt(readyForPractice(), 'A', LATER, idFactory);
    const unlocked = unlockNextHintLevel(wrong, LATER);
    expect(unlocked.hintProgress).toBe(2);
    const passed = recordAttempt(unlocked, 'B', LATER, idFactory);
    expect(passed.hintProgress).toBe(0);
    expect(canUnlockNextHint(passed)).toBe(false);
  });

  it('答错后可以重做，第二次答对同样进入待回测', () => {
    const wrong = recordAttempt(readyForPractice(), 'C', LATER, idFactory);
    const right = recordAttempt(wrong, 'B', LATER, idFactory);
    expect(right.attempts.map((attempt) => attempt.isCorrect)).toEqual([false, true]);
    expect(right.status).toBe('waiting_review');
    expect(right.attempts[0]?.id).not.toBe(right.attempts[1]?.id);
  });

  it('重做时保留已解锁的提示进度并写进新的尝试记录', () => {
    const wrong = recordAttempt(readyForPractice(), 'A', LATER, idFactory);
    const unlocked = unlockNextHintLevel(unlockNextHintLevel(wrong, LATER), LATER);
    expect(unlocked.hintProgress).toBe(3);
    const retried = recordAttempt(unlocked, 'D', LATER, idFactory);
    expect(retried.hintProgress).toBe(3);
    expect(retried.attempts[1]).toMatchObject({ hintLevelUsed: 3, isCorrect: false });
  });

  it('尚未完成自评的错题不能练习', () => {
    expect(() => recordAttempt(newRecord(), 'B', LATER, idFactory)).toThrow('先完成错因自评');
  });

  it('已通过当次复训的错题不能重复刷同一轮', () => {
    const passed = recordAttempt(readyForPractice(), 'B', LATER, idFactory);
    expect(() => recordAttempt(passed, 'A', LATER, idFactory)).toThrow('无需重复提交');
  });
});

describe('unlockNextHintLevel', () => {
  it('还没有答错记录时不能解锁提示', () => {
    expect(canUnlockNextHint(readyForPractice())).toBe(false);
  });

  it('答错后只能逐级解锁到第三级', () => {
    const first = recordAttempt(readyForPractice(), 'A', LATER, idFactory);
    expect(first.hintProgress).toBe(1);
    expect(canUnlockNextHint(first)).toBe(true);
    const second = unlockNextHintLevel(first, LATER);
    expect(second.hintProgress).toBe(2);
    const third = unlockNextHintLevel(second, LATER);
    expect(third.hintProgress).toBe(3);
    expect(canUnlockNextHint(third)).toBe(false);
    expect(unlockNextHintLevel(third, LATER).hintProgress).toBe(3);
  });

  it('已通过当次复训后不再解锁新提示', () => {
    const passed = recordAttempt(readyForPractice(), 'B', LATER, idFactory);
    expect(canUnlockNextHint(passed)).toBe(false);
  });
});

describe('辅助判定', () => {
  it('按题库正确答案判定选项对错', () => {
    expect(isOptionCorrect(T02, 'B')).toBe(true);
    expect(isOptionCorrect(T02, 'A')).toBe(false);
    expect(isOptionCorrect(T08, 'B')).toBe(true);
    expect(isOptionCorrect(T08, 'C')).toBe(false);
  });

  it('只有待复训状态允许进入练习', () => {
    expect(canEnterPractice(newRecord())).toBe(false);
    expect(canEnterPractice(readyForPractice())).toBe(true);
    expect(canEnterPractice(recordAttempt(readyForPractice(), 'B', LATER, idFactory))).toBe(false);
  });
});

const DAY_MS = 86_400_000;
const PASS = new Date('2026-11-24T10:00:00.000Z');

function dayAfter(base: Date, days: number): Date {
  return new Date(base.getTime() + days * DAY_MS);
}

/** 复训通过后的记录：waiting_review、reviewStage 0、dueAt = PASS + 1 天。 */
function waitingRecord(): WrongQuestion {
  return recordAttempt(readyForPractice(), 'B', PASS, idFactory);
}

/** 三次回测的到期时刻：复训通过后 1、3、7 天。 */
const REVIEW_TIMES = [dayAfter(PASS, 1), dayAfter(PASS, 4), dayAfter(PASS, 11)];

/** 造出一条正处在第 stage 次回测当口的记录，REVIEW_TIMES[stage] 恰好是它的到期时刻。 */
function dueAtStage(stage: number): WrongQuestion {
  let record = waitingRecord();
  for (let index = 0; index < stage; index += 1) {
    record = recordReviewAttempt(record, 'B', REVIEW_TIMES[index], idFactory);
  }
  return record;
}

describe('recordAttempt 记录答题类型', () => {
  it('复训提交标记为 practice', () => {
    const record = recordAttempt(readyForPractice(), 'A', LATER, idFactory);
    expect(record.attempts[0]?.kind).toBe('practice');
  });

  it('回测提交标记为 review，且不使用提示', () => {
    const record = recordReviewAttempt(dueAtStage(0), 'B', dayAfter(PASS, 1), idFactory);
    expect(record.attempts[record.attempts.length - 1]).toMatchObject({
      kind: 'review',
      isCorrect: true,
      hintLevelUsed: 0,
    });
  });
});

describe('回测调度', () => {
  it('复训通过时第一次回测排在 1 天后', () => {
    const record = waitingRecord();
    expect(record).toMatchObject({ status: 'waiting_review', reviewStage: 0 });
    expect(record.dueAt).toBe(dayAfter(PASS, 1).toISOString());
  });

  it('第一次回测答对排到第 2 阶段，回测时间为 3 天后', () => {
    const record = recordReviewAttempt(dueAtStage(0), 'B', dayAfter(PASS, 1), idFactory);
    expect(record.status).toBe('waiting_review');
    expect(record.reviewStage).toBe(1);
    expect(record.dueAt).toBe(dayAfter(PASS, 4).toISOString());
    expect(record.recurrenceCount).toBe(0);
  });

  it('第二次回测答对排到第 3 阶段，回测时间为 7 天后', () => {
    const record = recordReviewAttempt(dueAtStage(1), 'B', dayAfter(PASS, 4), idFactory);
    expect(record.status).toBe('waiting_review');
    expect(record.reviewStage).toBe(2);
    expect(record.dueAt).toBe(dayAfter(PASS, 11).toISOString());
  });

  it('第三次回测答对进入已掌握并清空回测时间', () => {
    const record = recordReviewAttempt(dueAtStage(2), 'B', dayAfter(PASS, 11), idFactory);
    expect(record.status).toBe('mastered');
    expect(record.dueAt).toBeNull();
    expect(record.recurrenceCount).toBe(0);
  });

  it('三次回测全部通过后按顺序保留复训与回测尝试', () => {
    const first = recordReviewAttempt(dueAtStage(0), 'B', dayAfter(PASS, 1), idFactory);
    const second = recordReviewAttempt(first, 'B', dayAfter(PASS, 4), idFactory);
    const third = recordReviewAttempt(second, 'B', dayAfter(PASS, 11), idFactory);
    expect(third.attempts.map((attempt) => attempt.kind)).toEqual([
      'practice',
      'review',
      'review',
      'review',
    ]);
    expect(third.attempts.every((attempt) => attempt.isCorrect)).toBe(true);
  });

  it.each([0, 1, 2])('第 %i 阶段回测答错退回待复训并累计复发', (stage) => {
    const before = dueAtStage(stage);
    const record = recordReviewAttempt(before, 'A', REVIEW_TIMES[stage], idFactory);
    expect(record.status).toBe('needs_practice');
    expect(record.reviewStage).toBe(0);
    expect(record.dueAt).toBeNull();
    expect(record.recurrenceCount).toBe(before.recurrenceCount + 1);
    expect(record.attempts).toHaveLength(before.attempts.length + 1);
    expect(record.attempts.map((attempt) => attempt.isCorrect)).toContain(false);
  });

  it('回测答错后重新复训通过，从 1 天后的第一次回测重新开始', () => {
    const failed = recordReviewAttempt(dueAtStage(1), 'A', dayAfter(PASS, 4), idFactory);
    const retried = recordAttempt(failed, 'B', dayAfter(PASS, 5), idFactory);
    expect(retried.status).toBe('waiting_review');
    expect(retried.reviewStage).toBe(0);
    expect(retried.dueAt).toBe(dayAfter(PASS, 6).toISOString());
    expect(retried.recurrenceCount).toBe(1);
  });

  it('尚未到期时不能提交回测', () => {
    const record = waitingRecord();
    expect(() => recordReviewAttempt(record, 'B', PASS, idFactory)).toThrow('尚未到期');
  });

  it('到期时间等于提交时刻即允许回测', () => {
    const record = waitingRecord();
    const due = record.dueAt;
    if (!due) throw new Error('复训通过后应有回测时间');
    expect(recordReviewAttempt(record, 'B', new Date(due), idFactory).reviewStage).toBe(1);
  });

  it('待复训记录不能直接提交回测', () => {
    expect(() => recordReviewAttempt(readyForPractice(), 'B', PASS, idFactory)).toThrow('待回测');
  });

  it('待定位记录既不能练习也不能回测', () => {
    expect(() => recordReviewAttempt(newRecord(), 'B', PASS, idFactory)).toThrow('待回测');
  });

  it('已掌握记录不再接受回测', () => {
    const first = recordReviewAttempt(dueAtStage(0), 'B', dayAfter(PASS, 1), idFactory);
    const second = recordReviewAttempt(first, 'B', dayAfter(PASS, 4), idFactory);
    const third = recordReviewAttempt(second, 'B', dayAfter(PASS, 11), idFactory);
    expect(() => recordReviewAttempt(third, 'B', dayAfter(PASS, 12), idFactory)).toThrow('待回测');
  });

  it('待回测期间不能解锁提示', () => {
    const unlockedBefore = recordAttempt(unlockNextHintLevel(recordAttempt(readyForPractice(), 'A', LATER, idFactory), LATER), 'B', PASS, idFactory);
    expect(unlockedBefore.status).toBe('waiting_review');
    expect(unlockedBefore.hintProgress).toBe(0);
    expect(canUnlockNextHint(unlockedBefore)).toBe(false);
  });

  it('回测答错退回待复训后提示重新逐级解锁', () => {
    const record = recordReviewAttempt(dueAtStage(0), 'A', dayAfter(PASS, 1), idFactory);
    expect(record.hintProgress).toBe(0);
    expect(canUnlockNextHint(record)).toBe(true);
    const reentered = recordAttempt(record, 'A', dayAfter(PASS, 2), idFactory);
    expect(reentered.hintProgress).toBe(1);
    expect(reentered.attempts[reentered.attempts.length - 1]?.hintLevelUsed).toBe(0);
    expect(canUnlockNextHint(reentered)).toBe(true);
  });
});
