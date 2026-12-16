import { describe, expect, it } from 'vitest';
import { findQuestionById } from '../data/questions';
import { OPTION_IDS } from '../types/question';
import type { OptionId, QuestionTemplate } from '../types/question';
import type { VariantSnapshot } from '../types/variant';
import type { WrongQuestion } from '../types/wrongQuestion';
import {
  canEnterPractice,
  canUnlockNextHint,
  createWrongQuestion,
  isOptionCorrect,
  practicePassedNotice,
  recordAttempt,
  recordReviewAttempt,
  reopenMasteredRecord,
  unlockNextHintLevel,
  updateDiagnosis,
  validateNewWrongQuestion,
} from './reviewFlow';
import { reviewDueAt } from './reviewSchedule';
import { ensureTaskVariant } from './variantFlow';
import { generateVariant } from './variants/index';

const NOW = new Date('2026-11-24T09:00:00.000Z');
const LATER = new Date('2026-11-24T09:05:00.000Z');

let idSeed = 0;
function idFactory(): string {
  idSeed += 1;
  return `fake-id-${idSeed}`;
}

/** 取一个与给定选项不同的选项编号。 */
function otherOption(id: OptionId): OptionId {
  return OPTION_IDS.find((optionId) => optionId !== id) ?? 'A';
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

/** 五次回测的到期时刻：复训通过后 1、3、7、14、30 天（累计 1、4、11、25、55 天）。 */
const REVIEW_TIMES = [
  dayAfter(PASS, 1),
  dayAfter(PASS, 4),
  dayAfter(PASS, 11),
  dayAfter(PASS, 25),
  dayAfter(PASS, 55),
];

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

  it('第三次回测答对进入第 4 阶段（14 天后），第五次答对才进入阶段掌握并清空回测时间', () => {
    const third = recordReviewAttempt(dueAtStage(2), 'B', dayAfter(PASS, 11), idFactory);
    expect(third.status).toBe('waiting_review');
    expect(third.reviewStage).toBe(3);
    expect(third.dueAt).toBe(dayAfter(PASS, 25).toISOString());

    const fourth = recordReviewAttempt(third, 'B', dayAfter(PASS, 25), idFactory);
    expect(fourth.status).toBe('waiting_review');
    expect(fourth.reviewStage).toBe(4);
    expect(fourth.dueAt).toBe(dayAfter(PASS, 55).toISOString());

    const fifth = recordReviewAttempt(fourth, 'B', dayAfter(PASS, 55), idFactory);
    expect(fifth.status).toBe('mastered');
    expect(fifth.dueAt).toBeNull();
    expect(fifth.recurrenceCount).toBe(0);
  });

  it('五次回测全部通过后按顺序保留复训与回测尝试', () => {
    const fifth = recordReviewAttempt(dueAtStage(4), 'B', dayAfter(PASS, 55), idFactory);
    expect(fifth.attempts.map((attempt) => attempt.kind)).toEqual([
      'practice',
      'review',
      'review',
      'review',
      'review',
      'review',
    ]);
    expect(fifth.attempts.every((attempt) => attempt.isCorrect)).toBe(true);
  });

  it.each([0, 1, 2, 3, 4])('第 %i 阶段回测答错退回待复训并累计复发', (stage) => {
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

  it('阶段掌握记录不再接受回测', () => {
    const fifth = recordReviewAttempt(dueAtStage(4), 'B', dayAfter(PASS, 55), idFactory);
    expect(() => recordReviewAttempt(fifth, 'B', dayAfter(PASS, 56), idFactory)).toThrow('待回测');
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

describe('变式快照参与判分', () => {
  const T01 = question('T01'); // 原题正确答案 B
  /** 找一个把正确项排到非 B 位置的种子，用来证明判分依据是快照而不是原题。 */
  function snapshotWithShiftedAnswer(): VariantSnapshot {
    for (let seed = 0; seed < 500; seed += 1) {
      const snapshot = generateVariant('T01', seed, NOW);
      if (snapshot.correctOptionId !== T01.correctOptionId) {
        return snapshot;
      }
    }
    throw new Error('未找到选项位置发生变化的种子');
  }

  function variantRecord(snapshot: VariantSnapshot) {
    const created = createWrongQuestion(
      { templateId: 'T01', originalWrongOptionId: T01.typicalWrongOptionId, note: '变式复训' },
      T01,
      NOW,
      idFactory,
    );
    return { ...updateDiagnosis(created, 'process_omission', LATER), activeVariant: snapshot };
  }

  it('练习按快照的正确选项判分，而不是原题', () => {
    const snapshot = snapshotWithShiftedAnswer();
    const record = variantRecord(snapshot);
    const wrong = recordAttempt(record, T01.correctOptionId, PASS, idFactory);
    expect(wrong.attempts[0]?.isCorrect).toBe(false);
    expect(wrong.status).toBe('needs_practice');

    const right = recordAttempt(wrong, snapshot.correctOptionId, LATER, idFactory);
    expect(right.attempts[1]?.isCorrect).toBe(true);
    expect(right.status).toBe('waiting_review');
  });

  it('尝试记录冻结当时使用的快照', () => {
    const snapshot = snapshotWithShiftedAnswer();
    const record = recordAttempt(variantRecord(snapshot), snapshot.correctOptionId, PASS, idFactory);
    expect(record.attempts[0]?.variant).toEqual(snapshot);
  });

  it('答错重试沿用同一份快照，通过后当前快照被清空', () => {
    const snapshot = snapshotWithShiftedAnswer();
    const first = recordAttempt(variantRecord(snapshot), T01.correctOptionId, PASS, idFactory);
    expect(first.activeVariant).toEqual(snapshot);
    expect(first.hintProgress).toBe(1);

    const passed = recordAttempt(first, snapshot.correctOptionId, LATER, idFactory);
    expect(passed.activeVariant).toBeUndefined();
    expect(passed.attempts.map((attempt) => attempt.variant?.seed)).toEqual([
      snapshot.seed,
      snapshot.seed,
    ]);
    expect(passed.dueAt).toBe(reviewDueAt(0, LATER));
  });

  it('回测按快照判分，通过后仍按 1、3、7 天排期', () => {
    const snapshot = snapshotWithShiftedAnswer();
    const practiced = recordAttempt(variantRecord(snapshot), snapshot.correctOptionId, PASS, idFactory);
    expect(practiced.dueAt).toBe(reviewDueAt(0, PASS));
    expect(practiced.activeVariant).toBeUndefined();

    const withReviewVariant = { ...practiced, activeVariant: snapshot };
    const reviewed = recordReviewAttempt(withReviewVariant, snapshot.correctOptionId, dayAfter(PASS, 1), idFactory);
    expect(reviewed.status).toBe('waiting_review');
    expect(reviewed.reviewStage).toBe(1);
    expect(reviewed.dueAt).toBe(reviewDueAt(1, dayAfter(PASS, 1)));
    expect(reviewed.attempts[1]?.kind).toBe('review');
    expect(reviewed.attempts[1]?.hintLevelUsed).toBe(0);
    expect(reviewed.attempts[1]?.variant).toEqual(snapshot);
    expect(reviewed.activeVariant).toBeUndefined();
  });

  it('回测答错保留快照并累计复发，重试仍是同一道题', () => {
    const snapshot = snapshotWithShiftedAnswer();
    const practiced = recordAttempt(variantRecord(snapshot), snapshot.correctOptionId, PASS, idFactory);
    const failed = recordReviewAttempt(
      { ...practiced, activeVariant: snapshot },
      otherOption(snapshot.correctOptionId),
      dayAfter(PASS, 1),
      idFactory,
    );
    expect(failed.status).toBe('needs_practice');
    expect(failed.reviewStage).toBe(0);
    expect(failed.dueAt).toBeNull();
    expect(failed.recurrenceCount).toBe(1);
    expect(failed.activeVariant).toEqual(snapshot);
    expect(failed.attempts).toHaveLength(2);
    expect(failed.attempts.map((attempt) => attempt.variant?.seed)).toEqual([snapshot.seed, snapshot.seed]);

    const again = ensureTaskVariant(failed, T01, dayAfter(PASS, 1));
    expect(again).toBe(failed);
    const repaired = recordAttempt(again, snapshot.correctOptionId, dayAfter(PASS, 2), idFactory);
    expect(repaired.status).toBe('waiting_review');
    expect(repaired.dueAt).toBe(reviewDueAt(0, dayAfter(PASS, 2)));
    expect(repaired.recurrenceCount).toBe(1);
    expect(repaired.attempts.map((attempt) => attempt.variant?.seed)).toEqual([
      snapshot.seed,
      snapshot.seed,
      snapshot.seed,
    ]);
  });

  it('历史尝试的快照不会随后续生成而改变', () => {
    const snapshot = snapshotWithShiftedAnswer();
    const passed = recordAttempt(variantRecord(snapshot), snapshot.correctOptionId, PASS, idFactory);
    const nextTask = ensureTaskVariant(passed, T01, dayAfter(PASS, 1));
    expect(nextTask.attempts[0]?.variant).toEqual(snapshot);
    expect(nextTask.activeVariant?.stem).not.toBe(snapshot.stem);
  });

  it('没有快照的记录仍按原题判分', () => {
    const record = readyForPractice(T01);
    expect(record.activeVariant).toBeUndefined();
    const passed = recordAttempt(record, T01.correctOptionId, PASS, idFactory);
    expect(passed.attempts[0]?.isCorrect).toBe(true);
    expect(passed.attempts[0]?.variant).toBeUndefined();
  });
});

describe('已掌握记录自测答错后重新加入待复训（reopenMasteredRecord）', () => {
  const T01 = question('T01');

  function masteredRecord(): WrongQuestion {
    let record = recordAttempt(readyForPractice(T01), T01.correctOptionId, PASS, idFactory, T01);
    for (const reviewAt of REVIEW_TIMES) {
      record = recordReviewAttempt(record, T01.correctOptionId, reviewAt, idFactory, T01);
    }
    return record;
  }

  it('从已掌握转回待复训，锁定新变式快照并保留全部历史尝试与复发次数', () => {
    const mastered = masteredRecord();
    expect(mastered.status).toBe('mastered');
    const variant = generateVariant('T01', 88, dayAfter(PASS, 15));
    const reopenedAt = dayAfter(PASS, 15);
    const reopened = reopenMasteredRecord(mastered, variant, reopenedAt);

    expect(reopened.status).toBe('needs_practice');
    expect(reopened.reviewStage).toBe(0);
    expect(reopened.dueAt).toBeNull();
    expect(reopened.hintProgress).toBe(0);
    expect(reopened.activeVariant).toEqual(variant);
    expect(reopened.attempts).toEqual(mastered.attempts);
    expect(reopened.recurrenceCount).toBe(mastered.recurrenceCount);
    expect(reopened.updatedAt).toBe(reopenedAt.toISOString());
  });

  it('非已掌握记录不允许调用 reopenMasteredRecord', () => {
    const variant = generateVariant('T01', 88, PASS);
    expect(() => reopenMasteredRecord(readyForPractice(T01), variant, PASS)).toThrow('已掌握');
  });

  it('变式快照题模型不匹配时拒绝重新加入待复训', () => {
    const mastered = masteredRecord();
    const otherVariant = generateVariant('T02', 88, dayAfter(PASS, 15));
    expect(() => reopenMasteredRecord(mastered, otherVariant, dayAfter(PASS, 15))).toThrow('不一致');
  });
});
