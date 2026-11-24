import { describe, expect, it } from 'vitest';
import type { WrongQuestion } from '../types/wrongQuestion';
import {
  STORAGE_KEY,
  clearWrongQuestions,
  createMemoryStorage,
  loadWrongQuestions,
  saveWrongQuestions,
} from './storage';

const VALID: WrongQuestion = {
  id: 'wq-1',
  templateId: 'T02',
  originalWrongOptionId: 'A',
  selfReportedErrorType: 'process_omission',
  note: '把 5 s 直接代进公式',
  status: 'needs_practice',
  reviewStage: 0,
  dueAt: null,
  recurrenceCount: 0,
  attempts: [
    { id: 'at-1', selectedOptionId: 'A', isCorrect: false, hintLevelUsed: 0, answeredAt: '2026-11-24T09:00:00.000Z' },
  ],
  hintProgress: 1,
  createdAt: '2026-11-24T08:50:00.000Z',
  updatedAt: '2026-11-24T09:00:00.000Z',
};

describe('storage key', () => {
  it('使用带版本号的 key', () => {
    expect(STORAGE_KEY).toMatch(/v1/);
    expect(STORAGE_KEY).toContain('wrong-questions');
  });
});

describe('loadWrongQuestions', () => {
  it('没有数据时返回空列表且不报错', () => {
    expect(loadWrongQuestions(createMemoryStorage())).toEqual({ records: [], problem: null });
  });

  it('写入后能原样读回', () => {
    const storage = createMemoryStorage();
    expect(saveWrongQuestions([VALID], storage)).toBe(true);
    expect(loadWrongQuestions(storage)).toEqual({ records: [VALID], problem: null });
  });

  it('保存的是带版本号的信封结构', () => {
    const storage = createMemoryStorage();
    saveWrongQuestions([VALID], storage);
    const raw = storage.getItem(STORAGE_KEY);
    expect(raw).toBeTruthy();
    expect(JSON.parse(String(raw))).toEqual({ version: 1, records: [VALID] });
  });

  it('JSON 损坏时安全回退并提示，同时保留原始内容备份', () => {
    const storage = createMemoryStorage();
    storage.setItem(STORAGE_KEY, '{不是合法 JSON');
    const result = loadWrongQuestions(storage);
    expect(result.records).toEqual([]);
    expect(result.problem).toContain('无法解析');
    expect(storage.getItem(`${STORAGE_KEY}.corrupt-backup`)).toBe('{不是合法 JSON');
  });

  it('顶层结构不合法时安全回退并提示', () => {
    const storage = createMemoryStorage();
    storage.setItem(STORAGE_KEY, JSON.stringify([VALID]));
    const result = loadWrongQuestions(storage);
    expect(result.records).toEqual([]);
    expect(result.problem).toContain('格式不符合');
  });

  it('版本号不是当前版本时安全回退并提示', () => {
    const storage = createMemoryStorage();
    storage.setItem(STORAGE_KEY, JSON.stringify({ version: 99, records: [VALID] }));
    const result = loadWrongQuestions(storage);
    expect(result.records).toEqual([]);
    expect(result.problem).toContain('版本');
  });

  it('丢弃不合法记录并说明数量，保留合法记录', () => {
    const storage = createMemoryStorage();
    saveWrongQuestions(
      [
        VALID,
        { ...VALID, id: 'wq-bad-status', status: 'done' as WrongQuestion['status'] },
        { ...VALID, id: 'wq-bank-miss', templateId: 'T99' },
        { ...VALID, id: 'wq-self-correct', originalWrongOptionId: 'B' },
        { ...VALID, id: 'wq-bad-attempt', attempts: [{ selectedOptionId: 'A' } as never] },
      ],
      storage,
    );
    const result = loadWrongQuestions(storage);
    expect(result.records).toEqual([VALID]);
    expect(result.problem).toContain('4');
  });

  it('忽略记录上的未知字段', () => {
    const storage = createMemoryStorage();
    storage.setItem(
      STORAGE_KEY,
      JSON.stringify({ version: 1, records: [{ ...VALID, someFutureField: true }] }),
    );
    expect(loadWrongQuestions(storage).records).toEqual([VALID]);
  });

  it('缺少本地存储环境时给出可理解的提示', () => {
    const result = loadWrongQuestions(null);
    expect(result.records).toEqual([]);
    expect(result.problem).toContain('本地存储');
  });
});

describe('saveWrongQuestions / clearWrongQuestions', () => {
  it('写入失败时返回 false 而不是抛异常', () => {
    const storage = createMemoryStorage();
    storage.setItem = () => {
      throw new Error('QuotaExceededError');
    };
    expect(saveWrongQuestions([VALID], storage)).toBe(false);
  });

  it('清空后没有数据也没有残留提示', () => {
    const storage = createMemoryStorage();
    saveWrongQuestions([VALID], storage);
    storage.setItem(`${STORAGE_KEY}.corrupt-backup`, '备份');
    clearWrongQuestions(storage);
    expect(storage.getItem(STORAGE_KEY)).toBeNull();
    expect(storage.getItem(`${STORAGE_KEY}.corrupt-backup`)).toBeNull();
    expect(loadWrongQuestions(storage)).toEqual({ records: [], problem: null });
  });
});
