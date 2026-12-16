import { describe, expect, it } from 'vitest';
import type { WrongQuestion } from '../types/wrongQuestion';
import { bucketByDue } from './reviewSchedule';
import { loadWrongQuestions } from './storage';
import { createMemoryStorage } from './storage';
import { generateVariant } from './variants/index';
import { createWrongQuestionStore } from './wrongQuestionStore';

const NOW = new Date('2026-11-24T09:00:00.000Z');
const LATER = new Date('2026-11-24T09:10:00.000Z');

function seeded() {
  const storage = createMemoryStorage();
  const store = createWrongQuestionStore(storage);
  store.addRecord({ templateId: 'T02', originalWrongOptionId: 'A', note: '没算停车时间' }, NOW);
  const record = store.getSnapshot().records[0];
  if (!record) throw new Error('示例记录应已写入');
  return { storage, store, record };
}

describe('wrongQuestionStore 录入', () => {
  it('录入后立即写入本地存储并可重新读出', () => {
    const { storage, record } = seeded();
    expect(record.status).toBe('needs_diagnosis');
    expect(loadWrongQuestions(storage).records).toEqual([record]);
  });

  it('拒绝把正确选项当成当时的错误选项', () => {
    const storage = createMemoryStorage();
    const store = createWrongQuestionStore(storage);
    const result = store.addRecord({ templateId: 'T02', originalWrongOptionId: 'B' }, NOW);
    expect(result.ok).toBe(false);
    expect(result.message).toContain('正确选项 B');
    expect(store.getSnapshot().records).toEqual([]);
  });

  it('按题目查找已有记录，供重复录入确认使用', () => {
    const { store, record } = seeded();
    expect(store.findByTemplateId('T02')?.id).toBe(record.id);
    expect(store.findByTemplateId('T03')).toBeUndefined();
  });
});

describe('wrongQuestionStore 状态流转', () => {
  it('确认自评后进入待复训并持久化', () => {
    const { storage, store, record } = seeded();
    expect(store.confirmDiagnosis(record.id, 'process_omission', LATER).ok).toBe(true);
    const stored = loadWrongQuestions(storage).records[0];
    expect(stored).toMatchObject({ status: 'needs_practice', selfReportedErrorType: 'process_omission' });
  });

  it('未完成自评时提交练习会被拒绝并给出原因', () => {
    const { store, record } = seeded();
    const result = store.submitAttempt(record.id, 'B', LATER);
    expect(result.ok).toBe(false);
    expect(result.message).toContain('错因自评');
  });

  it('答错保留在待复训，答对进入待回测并排上 1 天后的回测', () => {
    const { storage, store, record } = seeded();
    store.confirmDiagnosis(record.id, 'process_omission', LATER);
    store.submitAttempt(record.id, 'A', LATER);
    const afterWrong = store.findById(record.id);
    expect(afterWrong).toMatchObject({ status: 'needs_practice', hintProgress: 1, dueAt: null });
    if (!afterWrong) throw new Error('记录应存在');

    store.unlockHint(record.id, LATER);
    expect(store.findById(record.id)?.hintProgress).toBe(2);
    store.submitAttempt(record.id, 'B', LATER);
    const afterRight = store.findById(record.id);
    expect(afterRight).toMatchObject({
      status: 'waiting_review',
      reviewStage: 0,
      dueAt: new Date(LATER.getTime() + 86_400_000).toISOString(),
      hintProgress: 0,
    });
    expect(afterRight?.attempts.map((attempt) => attempt.isCorrect)).toEqual([false, true]);
    expect(afterRight?.attempts.map((attempt) => attempt.kind)).toEqual(['practice', 'practice']);
    expect(loadWrongQuestions(storage).records[0]?.attempts).toHaveLength(2);
  });

  it('已通过的记录再次提交会被拒绝', () => {
    const { store, record } = seeded();
    store.confirmDiagnosis(record.id, 'process_omission', LATER);
    store.submitAttempt(record.id, 'B', LATER);
    const result = store.submitAttempt(record.id, 'A', LATER);
    expect(result.ok).toBe(false);
    expect(result.message).toContain('无需重复提交');
  });

  it('操作不存在的记录时返回可读提示', () => {
    const { store } = seeded();
    expect(store.confirmDiagnosis('missing', 'calculation', LATER).message).toContain('找不到');
  });
});

describe('wrongQuestionStore 订阅与清空', () => {
  it('状态变化会通知订阅者，取消订阅后停止', () => {
    const { store, record } = seeded();
    let calls = 0;
    const unsubscribe = store.subscribe(() => {
      calls += 1;
    });
    store.confirmDiagnosis(record.id, 'law_condition', LATER);
    expect(calls).toBe(1);
    unsubscribe();
    store.confirmDiagnosis(record.id, 'calculation', LATER);
    expect(calls).toBe(1);
  });

  it('清空后本地存储与内存状态同时为空', () => {
    const { storage, store } = seeded();
    expect(store.clearAll().ok).toBe(true);
    expect(store.getSnapshot().records).toEqual([]);
    expect(loadWrongQuestions(storage)).toEqual({ records: [], problem: null });
  });

  it('本地数据损坏时先提示，再允许继续记录', () => {
    const storage = createMemoryStorage();
    storage.setItem('zai-hui-yi-ti/wrong-questions/v1', 'broken{');
    const store = createWrongQuestionStore(storage);
    expect(store.getSnapshot().problem).toContain('无法解析');
    expect(store.getSnapshot().records).toEqual([]);
    store.addRecord({ templateId: 'T03', originalWrongOptionId: 'A' }, NOW);
    const snapshot = store.getSnapshot();
    expect(snapshot.records).toHaveLength(1);
    expect(snapshot.saveFailed).toBe(false);
  });

  it('本地存储不可用时明确报告保存失败', () => {
    const store = createWrongQuestionStore(null);
    const result = store.addRecord({ templateId: 'T02', originalWrongOptionId: 'A' }, NOW);
    expect(result.ok).toBe(false);
    expect(result.message).toContain('本地存储');
    expect(store.getSnapshot().records).toHaveLength(1);
    expect(store.getSnapshot().saveFailed).toBe(true);
  });
});

describe('wrongQuestionStore 回测提交', () => {
  const DAY_MS = 86_400_000;
  const FIRST_DUE = new Date(LATER.getTime() + DAY_MS);

  function waitingForReview() {
    const storage = createMemoryStorage();
    const store = createWrongQuestionStore(storage);
    store.addRecord({ templateId: 'T02', originalWrongOptionId: 'A' }, NOW);
    const record = store.getSnapshot().records[0];
    if (!record) throw new Error('示例记录应已写入');
    store.confirmDiagnosis(record.id, 'calculation', LATER);
    store.submitAttempt(record.id, 'B', LATER);
    return { storage, store, id: record.id };
  }

  it('到期后回测答对推进阶段并排下一次回测', () => {
    const { storage, store, id } = waitingForReview();
    expect(store.submitReview(id, 'B', FIRST_DUE).ok).toBe(true);
    expect(store.findById(id)).toMatchObject({
      status: 'waiting_review',
      reviewStage: 1,
      dueAt: new Date(FIRST_DUE.getTime() + 3 * DAY_MS).toISOString(),
      recurrenceCount: 0,
    });
    expect(store.findById(id)?.attempts.map((attempt) => attempt.kind)).toEqual([
      'practice',
      'review',
    ]);
    expect(loadWrongQuestions(storage).records[0]?.reviewStage).toBe(1);
  });

  it('未到期时拒绝提前完成回测，并保留原状态', () => {
    const { store, id } = waitingForReview();
    const result = store.submitReview(id, 'B', new Date(FIRST_DUE.getTime() - 60_000));
    expect(result.ok).toBe(false);
    expect(result.message).toContain('尚未到期');
    expect(store.findById(id)).toMatchObject({ status: 'waiting_review', reviewStage: 0 });
    expect(store.findById(id)?.attempts).toHaveLength(1);
  });

  it('回测答错退回待复训并累计复发次数，重新复训从第一次回测重新开始', () => {
    const { store, id } = waitingForReview();
    store.submitReview(id, 'B', FIRST_DUE);
    expect(store.submitReview(id, 'A', new Date(FIRST_DUE.getTime() + 3 * DAY_MS)).ok).toBe(true);
    const dropped = store.findById(id);
    expect(dropped).toMatchObject({
      status: 'needs_practice',
      reviewStage: 0,
      dueAt: null,
      recurrenceCount: 1,
      hintProgress: 0,
    });
    expect(dropped?.attempts.map((attempt) => attempt.kind)).toEqual(['practice', 'review', 'review']);

    const replayed = new Date(FIRST_DUE.getTime() + 4 * DAY_MS);
    expect(store.submitAttempt(id, 'B', replayed).ok).toBe(true);
    expect(store.findById(id)).toMatchObject({
      status: 'waiting_review',
      reviewStage: 0,
      dueAt: new Date(replayed.getTime() + DAY_MS).toISOString(),
      recurrenceCount: 1,
    });
  });

  it('五次回测全部答对后进入阶段掌握并清空回测时间', () => {
    const { store, id } = waitingForReview();
    const secondDue = new Date(FIRST_DUE.getTime() + 3 * DAY_MS);
    const thirdDue = new Date(secondDue.getTime() + 7 * DAY_MS);
    const fourthDue = new Date(thirdDue.getTime() + 14 * DAY_MS);
    const fifthDue = new Date(fourthDue.getTime() + 30 * DAY_MS);
    expect(store.submitReview(id, 'B', FIRST_DUE).ok).toBe(true);
    expect(store.submitReview(id, 'B', secondDue).ok).toBe(true);
    expect(store.submitReview(id, 'B', thirdDue).ok).toBe(true);
    expect(store.submitReview(id, 'B', fourthDue).ok).toBe(true);
    expect(store.submitReview(id, 'B', fifthDue).ok).toBe(true);
    expect(store.findById(id)).toMatchObject({ status: 'mastered', dueAt: null });
    expect(store.submitReview(id, 'B', new Date(fifthDue.getTime() + DAY_MS)).message).toContain(
      '不能提交回测答案',
    );
  });
});

describe('wrongQuestionStore 演示数据', () => {
  it('载入演示数据覆盖当前记录并立即写入本地存储', () => {
    const { storage, store } = seeded();
    expect(store.getSnapshot().records).toHaveLength(1);
    expect(store.loadDemoRecords(NOW).ok).toBe(true);
    const records = store.getSnapshot().records;
    expect(records.length).toBeGreaterThan(1);
    expect(records.every((record) => record.note.startsWith('演示数据'))).toBe(true);
    expect(loadWrongQuestions(storage).records).toEqual(records);
  });

  it('演示数据刷新后由新 store 实例完整恢复，可回测数量一致', () => {
    const { storage, store } = seeded();
    store.loadDemoRecords(NOW);
    const reopened = createWrongQuestionStore(storage).getSnapshot();
    expect(reopened.records).toEqual(store.getSnapshot().records);
    expect(reopened.problem).toBeNull();
    expect(reopened.saveFailed).toBe(false);
    expect(bucketByDue(reopened.records, NOW).actionable).toHaveLength(3);
  });

  it('本地存储不可用时演示数据只在页面生效并报告保存失败', () => {
    const store = createWrongQuestionStore(null);
    const result = store.loadDemoRecords(NOW);
    expect(result.ok).toBe(false);
    expect(result.message).toContain('本地存储');
    expect(store.getSnapshot().records.length).toBeGreaterThan(1);
  });
});

describe('wrongQuestionStore 恢复', () => {
  it('新 store 实例从同一份本地存储恢复完整记录', () => {
    const { storage, record } = seeded();
    const restored = createWrongQuestionStore(storage);
    restored.getSnapshot();
    restored.confirmDiagnosis(record.id, 'process_omission', LATER);
    restored.submitAttempt(record.id, 'B', LATER);

    const reopened = createWrongQuestionStore(storage).getSnapshot();
    const revived: WrongQuestion | undefined = reopened.records[0];
    expect(revived).toMatchObject({
      status: 'waiting_review',
      hintProgress: 0,
      dueAt: new Date(LATER.getTime() + 86_400_000).toISOString(),
      selfReportedErrorType: 'process_omission',
    });
    expect(revived?.attempts).toHaveLength(1);
    expect(reopened.problem).toBeNull();
    expect(reopened.saveFailed).toBe(false);
  });
});

describe('wrongQuestionStore 变式任务快照', () => {
  function diagnosed(templateId: string) {
    const storage = createMemoryStorage();
    const store = createWrongQuestionStore(storage);
    store.addRecord({ templateId, originalWrongOptionId: 'A', note: '阶段 4 验收' }, NOW);
    const added = store.getSnapshot().records[0];
    if (!added) throw new Error('示例记录应已写入');
    store.confirmDiagnosis(added.id, 'process_omission', NOW);
    const record = store.findById(added.id);
    if (!record) throw new Error('自评后记录应仍存在');
    return { storage, store, record };
  }

  it('开始任务时生成快照并立即持久化，刷新后仍是同一道变式', () => {
    const { storage, store, record } = diagnosed('T02');
    expect(store.ensureVariant(record.id, LATER).ok).toBe(true);
    const withVariant = store.findById(record.id);
    const stem = withVariant?.activeVariant?.stem;
    expect(stem).toBeDefined();

    const reopened = createWrongQuestionStore(storage).findById(record.id);
    expect(reopened?.activeVariant?.stem).toBe(stem);
    expect(reopened?.activeVariant?.generatedAt).toBe(LATER.toISOString());
  });

  it('重复调用不换题，也不会重复写盘', () => {
    const { store, record } = diagnosed('T01');
    store.ensureVariant(record.id, LATER);
    const first = store.findById(record.id)?.activeVariant;
    expect(store.ensureVariant(record.id, new Date('2026-12-01T08:00:00.000Z')).ok).toBe(true);
    expect(store.findById(record.id)?.activeVariant).toEqual(first);
  });

  it('待定位记录不提前生成快照，不写入快照字段', () => {
    const storage = createMemoryStorage();
    const store = createWrongQuestionStore(storage);
    store.addRecord({ templateId: 'T09', originalWrongOptionId: 'A', note: '尚未自评' }, NOW);
    const record = store.getSnapshot().records[0];
    if (!record) throw new Error('示例记录应已写入');
    expect(store.ensureVariant(record.id, LATER)).toEqual({ ok: true, message: null });
    const stored = loadWrongQuestions(storage).records[0];
    expect(stored?.id).toBe(record.id);
    expect('activeVariant' in (stored ?? {})).toBe(false);
  });

  it('练习通过后清空当前快照，到期的下一轮回测才另取新变式', () => {
    const { store, record } = diagnosed('T01');
    store.ensureVariant(record.id, LATER);
    const snapshot = store.findById(record.id)?.activeVariant;
    if (!snapshot) throw new Error('应当已生成快照');
    expect(store.submitAttempt(record.id, snapshot.correctOptionId, LATER).ok).toBe(true);

    const afterPass = store.findById(record.id);
    expect(afterPass?.status).toBe('waiting_review');
    expect(afterPass?.activeVariant).toBeUndefined();
    expect(afterPass?.attempts[0]?.variant?.seed).toBe(snapshot.seed);

    const dueAt = new Date(LATER.getTime() + 86_400_000);
    const beforeDue = new Date(dueAt.getTime() - 60_000);
    expect(store.ensureVariant(record.id, beforeDue).ok).toBe(true);
    expect(store.findById(record.id)?.activeVariant).toBeUndefined();

    expect(store.ensureVariant(record.id, dueAt).ok).toBe(true);
    expect(store.findById(record.id)?.activeVariant?.stem).not.toBe(snapshot.stem);
  });

  it('复训通过后刷新不会提前生成回测快照', () => {
    const { storage, store, record } = diagnosed('T02');
    store.ensureVariant(record.id, LATER);
    const snapshot = store.findById(record.id)?.activeVariant;
    if (!snapshot) throw new Error('应当已生成快照');
    expect(store.submitAttempt(record.id, snapshot.correctOptionId, LATER).ok).toBe(true);

    const reopened = createWrongQuestionStore(storage);
    reopened.getSnapshot();
    const dueAt = new Date(LATER.getTime() + 86_400_000);
    expect(reopened.ensureVariant(record.id, new Date(dueAt.getTime() - 3_600_000)).ok).toBe(true);
    expect(reopened.findById(record.id)?.activeVariant).toBeUndefined();
    expect('activeVariant' in (reopened.findById(record.id) ?? {})).toBe(false);
  });

  it('回测通过后到再下一次回测到期前不生成快照', () => {
    const { store, record } = diagnosed('T01');
    store.ensureVariant(record.id, LATER);
    const practice = store.findById(record.id)?.activeVariant;
    if (!practice) throw new Error('应当已生成快照');
    expect(store.submitAttempt(record.id, practice.correctOptionId, LATER).ok).toBe(true);

    const firstDue = new Date(LATER.getTime() + 86_400_000);
    expect(store.ensureVariant(record.id, firstDue).ok).toBe(true);
    const review = store.findById(record.id)?.activeVariant;
    if (!review) throw new Error('到期后应生成回测快照');
    expect(store.submitReview(record.id, review.correctOptionId, firstDue).ok).toBe(true);

    const passed = store.findById(record.id);
    expect(passed?.status).toBe('waiting_review');
    expect(passed?.reviewStage).toBe(1);
    expect(passed?.activeVariant).toBeUndefined();
    const nextDue = new Date(firstDue.getTime() + 3 * 86_400_000);
    expect(passed?.dueAt).toBe(nextDue.toISOString());

    expect(store.ensureVariant(record.id, new Date(nextDue.getTime() - 60_000)).ok).toBe(true);
    expect(store.findById(record.id)?.activeVariant).toBeUndefined();
    expect(store.ensureVariant(record.id, nextDue).ok).toBe(true);
    expect(store.findById(record.id)?.activeVariant?.stem).not.toBe(review.stem);
  });

  it('回测答错后退回待复训，重试与刷新仍是同一道题', () => {
    const { storage, store, record } = diagnosed('T02');
    store.ensureVariant(record.id, LATER);
    const practice = store.findById(record.id)?.activeVariant;
    if (!practice) throw new Error('应当已生成快照');
    expect(store.submitAttempt(record.id, practice.correctOptionId, LATER).ok).toBe(true);

    const dueAt = new Date(LATER.getTime() + 86_400_000);
    expect(store.ensureVariant(record.id, dueAt).ok).toBe(true);
    const review = store.findById(record.id)?.activeVariant;
    if (!review) throw new Error('到期后应生成回测快照');
    const wrongOption = review.correctOptionId === 'A' ? 'B' : 'A';
    expect(store.submitReview(record.id, wrongOption, dueAt).ok).toBe(true);

    const failed = store.findById(record.id);
    expect(failed?.status).toBe('needs_practice');
    expect(failed?.activeVariant).toEqual(review);

    expect(store.ensureVariant(record.id, new Date(dueAt.getTime() + 3_600_000)).ok).toBe(true);
    expect(store.findById(record.id)?.activeVariant).toEqual(review);

    const reopened = createWrongQuestionStore(storage);
    reopened.getSnapshot();
    expect(reopened.ensureVariant(record.id, new Date(dueAt.getTime() + 7_200_000)).ok).toBe(true);
    expect(reopened.findById(record.id)?.activeVariant?.seed).toBe(review.seed);
  });

  it('找不到记录时返回可读提示', () => {
    const { store } = diagnosed('T02');
    expect(store.ensureVariant('missing-id', LATER).ok).toBe(false);
  });
});

describe('wrongQuestionStore 答错换新变式', () => {
  function wrongPractice(templateId: string) {
    const storage = createMemoryStorage();
    const store = createWrongQuestionStore(storage);
    store.addRecord({ templateId, originalWrongOptionId: 'A', note: '换新变式验收' }, NOW);
    const added = store.getSnapshot().records[0];
    if (!added) throw new Error('示例记录应已写入');
    store.confirmDiagnosis(added.id, 'process_omission', NOW);
    store.ensureVariant(added.id, LATER);
    const snapshot = store.findById(added.id)?.activeVariant;
    if (!snapshot) throw new Error('应当已生成快照');
    const wrongOption = snapshot.correctOptionId === 'A' ? 'B' : 'A';
    store.submitAttempt(added.id, wrongOption, LATER);
    return { storage, store, id: added.id, snapshot };
  }

  it('答错后换新变式立即持久化，刷新仍是新题且历史快照不被覆盖', () => {
    const { storage, store, id, snapshot } = wrongPractice('T02');
    const later = new Date(LATER.getTime() + 60_000);
    expect(store.nextVariant(id, later).ok).toBe(true);
    const rerolled = store.findById(id);
    expect(rerolled?.status).toBe('needs_practice');
    expect(rerolled?.hintProgress).toBe(0);
    expect(rerolled?.activeVariant?.stem).not.toBe(snapshot.stem);
    expect(rerolled?.attempts[0]?.variant).toEqual(snapshot);

    const reopened = createWrongQuestionStore(storage);
    expect(reopened.findById(id)?.activeVariant).toEqual(rerolled?.activeVariant);
    expect(reopened.ensureVariant(id, new Date(later.getTime() + 3_600_000)).ok).toBe(true);
    expect(reopened.findById(id)?.activeVariant).toEqual(rerolled?.activeVariant);
    expect(loadWrongQuestions(storage).problem).toBeNull();
  });

  it('连续换新逐次避开历史题面，新变式答对后正常进入待回测', () => {
    const { store, id, snapshot } = wrongPractice('T08');
    const seen = new Set([snapshot.stem]);
    let at = LATER;
    for (let round = 0; round < 4; round += 1) {
      at = new Date(at.getTime() + 60_000);
      expect(store.nextVariant(id, at).ok).toBe(true);
      const current = store.findById(id)?.activeVariant;
      if (!current) throw new Error('换新后应当有快照');
      expect(seen.has(current.stem)).toBe(false);
      seen.add(current.stem);
      const wrongOption = current.correctOptionId === 'A' ? 'B' : 'A';
      expect(store.submitAttempt(id, wrongOption, at).ok).toBe(true);
    }
    const final = store.findById(id)?.activeVariant;
    if (!final) throw new Error('应当有快照');
    expect(store.submitAttempt(id, final.correctOptionId, new Date(at.getTime() + 60_000)).ok).toBe(true);
    expect(store.findById(id)?.status).toBe('waiting_review');
    expect(store.findById(id)?.attempts).toHaveLength(6);
  });

  it('换到新题后未作答前拒绝连点，新题再次答错后才可再换', () => {
    const { store, id } = wrongPractice('T01');
    const at = new Date(LATER.getTime() + 60_000);
    expect(store.nextVariant(id, at).ok).toBe(true);
    const rerolled = store.findById(id)?.activeVariant;
    if (!rerolled) throw new Error('换新后应当有快照');

    const blocked = store.nextVariant(id, new Date(at.getTime() + 60_000));
    expect(blocked.ok).toBe(false);
    expect(blocked.message).toContain('复训答错');
    expect(store.findById(id)?.activeVariant).toEqual(rerolled);

    const wrongOption = rerolled.correctOptionId === 'A' ? 'B' : 'A';
    const wrongAt = new Date(at.getTime() + 120_000);
    expect(store.submitAttempt(id, wrongOption, wrongAt).ok).toBe(true);
    expect(store.nextVariant(id, new Date(wrongAt.getTime() + 60_000)).ok).toBe(true);
    const second = store.findById(id)?.activeVariant;
    expect(second?.stem).not.toBe(rerolled.stem);
  });

  it('未答错、已通过或原题记录拒绝换新变式', () => {
    const storage = createMemoryStorage();
    const store = createWrongQuestionStore(storage);
    store.addRecord({ templateId: 'T01', originalWrongOptionId: 'A' }, NOW);
    const added = store.getSnapshot().records[0];
    if (!added) throw new Error('示例记录应已写入');
    expect(store.nextVariant(added.id, LATER).message).toContain('复训答错');

    store.confirmDiagnosis(added.id, 'process_omission', NOW);
    store.ensureVariant(added.id, LATER);
    expect(store.nextVariant(added.id, LATER).message).toContain('复训答错');

    const snapshot = store.findById(added.id)?.activeVariant;
    if (!snapshot) throw new Error('应当已生成快照');
    store.submitAttempt(added.id, snapshot.correctOptionId, LATER);
    expect(store.nextVariant(added.id, LATER).message).toContain('复训答错');
    expect(store.nextVariant('missing-id', LATER).message).toContain('找不到');
  });

  it('回测答错退回待复训后可换新变式，复发次数与历史保留', () => {
    const { store, id, snapshot } = wrongPractice('T02');
    const current = store.findById(id)?.activeVariant;
    if (!current) throw new Error('应当已生成快照');
    expect(store.submitAttempt(id, current.correctOptionId, LATER).ok).toBe(true);
    const due = new Date(LATER.getTime() + 86_400_000);
    store.ensureVariant(id, due);
    const review = store.findById(id)?.activeVariant;
    if (!review) throw new Error('到期后应生成回测快照');
    const wrongOption = review.correctOptionId === 'A' ? 'B' : 'A';
    expect(store.submitReview(id, wrongOption, due).ok).toBe(true);

    const rerollAt = new Date(due.getTime() + 60_000);
    expect(store.nextVariant(id, rerollAt).ok).toBe(true);
    const rerolled = store.findById(id);
    expect(rerolled?.status).toBe('needs_practice');
    expect(rerolled?.recurrenceCount).toBe(1);
    expect(rerolled?.activeVariant?.stem).not.toBe(review.stem);
    expect(rerolled?.activeVariant?.stem).not.toBe(snapshot.stem);
    expect(rerolled?.attempts.map((attempt) => attempt.variant?.stem)).toEqual([
      snapshot.stem,
      snapshot.stem,
      review.stem,
    ]);
  });
});

describe('wrongQuestionStore 已掌握记录重新加入待复训', () => {
  it('已掌握记录经确认重新加入待复训后持久化锁定新变式，且保留全部历史尝试', () => {
    const storage = createMemoryStorage();
    const store = createWrongQuestionStore(storage);
    store.addRecord({ templateId: 'T01', originalWrongOptionId: 'A', note: '巩固自测' }, NOW);
    const id = store.getSnapshot().records[0]?.id;
    if (!id) throw new Error('示例记录应已写入');

    store.confirmDiagnosis(id, 'process_omission', NOW);
    store.ensureVariant(id, LATER);
    const practiceSnap = store.findById(id)?.activeVariant;
    if (!practiceSnap) throw new Error('应当已生成变式');
    expect(store.submitAttempt(id, practiceSnap.correctOptionId, LATER).ok).toBe(true);

    let cursor = LATER;
    for (const days of [1, 3, 7, 14, 30]) {
      cursor = new Date(cursor.getTime() + days * 86_400_000);
      store.ensureVariant(id, cursor);
      const snap = store.findById(id)?.activeVariant;
      if (!snap) throw new Error('到期后应生成回测快照');
      expect(store.submitReview(id, snap.correctOptionId, cursor).ok).toBe(true);
    }
    expect(store.findById(id)?.status).toBe('mastered');
    const historyLength = store.findById(id)?.attempts.length ?? 0;

    const reopenAt = new Date(cursor.getTime() + 86_400_000);
    const selfTestSnap = generateVariant('T01', 999, reopenAt);
    expect(store.reopenMastered(id, selfTestSnap, reopenAt).ok).toBe(true);

    const reopened = store.findById(id);
    expect(reopened?.status).toBe('needs_practice');
    expect(reopened?.reviewStage).toBe(0);
    expect(reopened?.dueAt).toBeNull();
    expect(reopened?.activeVariant).toEqual(selfTestSnap);
    expect(reopened?.attempts).toHaveLength(historyLength);

    const reloaded = createWrongQuestionStore(storage);
    expect(reloaded.findById(id)?.activeVariant).toEqual(selfTestSnap);
    expect(loadWrongQuestions(storage).problem).toBeNull();
  });

  it('非已掌握记录或不存在的记录调用 reopenMastered 返回错误', () => {
    const { store, record } = seeded();
    const snap = generateVariant('T02', 42, LATER);
    expect(store.reopenMastered(record.id, snap, LATER).ok).toBe(false);
    expect(store.reopenMastered('missing-id', snap, LATER).ok).toBe(false);
  });
});
