import { describe, expect, it } from 'vitest';
import type { WrongQuestion } from '../types/wrongQuestion';
import { loadWrongQuestions } from './storage';
import { createMemoryStorage } from './storage';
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

  it('答错保留在待复训，答对进入待回测且 dueAt 仍为 null', () => {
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
    expect(afterRight).toMatchObject({ status: 'waiting_review', dueAt: null });
    expect(afterRight?.attempts.map((attempt) => attempt.isCorrect)).toEqual([false, true]);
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
      dueAt: null,
      selfReportedErrorType: 'process_omission',
    });
    expect(revived?.attempts).toHaveLength(1);
    expect(reopened.problem).toBeNull();
    expect(reopened.saveFailed).toBe(false);
  });
});
