import { describe, expect, it } from 'vitest';
import type { WrongQuestion } from '../types/wrongQuestion';
import {
  LEGACY_STORAGE_KEY,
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
    { id: 'at-1', selectedOptionId: 'A', isCorrect: false, kind: 'practice', hintLevelUsed: 0, answeredAt: '2026-11-24T09:00:00.000Z' },
  ],
  hintProgress: 1,
  createdAt: '2026-11-24T08:50:00.000Z',
  updatedAt: '2026-11-24T09:00:00.000Z',
};

describe('storage key', () => {
  it('使用带版本号的 key', () => {
    expect(STORAGE_KEY).toMatch(/v2/);
    expect(STORAGE_KEY).toContain('wrong-questions');
    expect(LEGACY_STORAGE_KEY).toMatch(/v1/);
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
    expect(JSON.parse(String(raw))).toEqual({ version: 2, records: [VALID] });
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
      JSON.stringify({ version: 2, records: [{ ...VALID, someFutureField: true }] }),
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

  it('清空时连同旧版键与旧版备份一起删除', () => {
    const storage = createMemoryStorage();
    storage.setItem(LEGACY_STORAGE_KEY, JSON.stringify({ version: 1, records: [VALID] }));
    storage.setItem(`${LEGACY_STORAGE_KEY}.corrupt-backup`, '旧备份');
    clearWrongQuestions(storage);
    expect(storage.getItem(LEGACY_STORAGE_KEY)).toBeNull();
    expect(storage.getItem(`${LEGACY_STORAGE_KEY}.corrupt-backup`)).toBeNull();
  });
});

const UPDATED_AT = '2026-11-24T09:00:00.000Z';

/** 阶段 2 写入的记录形状：尝试没有 kind，待回测没有 dueAt。 */
function legacyRecord(overrides: Record<string, unknown> = {}): Record<string, unknown> {
  return {
    id: 'wq-legacy-1',
    templateId: 'T02',
    originalWrongOptionId: 'A',
    selfReportedErrorType: 'process_omission',
    note: '',
    status: 'waiting_review',
    reviewStage: 0,
    dueAt: null,
    recurrenceCount: 0,
    attempts: [
      { id: 'at-1', selectedOptionId: 'A', isCorrect: false, hintLevelUsed: 2, answeredAt: UPDATED_AT },
      { id: 'at-2', selectedOptionId: 'B', isCorrect: true, hintLevelUsed: 2, answeredAt: UPDATED_AT },
    ],
    hintProgress: 2,
    createdAt: '2026-11-23T09:00:00.000Z',
    updatedAt: UPDATED_AT,
    ...overrides,
  };
}

function writeLegacy(storage: ReturnType<typeof createMemoryStorage>, records: unknown[]): void {
  storage.setItem(LEGACY_STORAGE_KEY, JSON.stringify({ version: 1, records }));
}

describe('阶段 2 数据迁移', () => {
  it('旧版待回测记录按更新时间补上第一次回测时间', () => {
    const storage = createMemoryStorage();
    writeLegacy(storage, [legacyRecord()]);
    const result = loadWrongQuestions(storage);
    expect(result.records).toHaveLength(1);
    expect(result.records[0]).toMatchObject({
      status: 'waiting_review',
      reviewStage: 0,
      dueAt: '2026-11-25T09:00:00.000Z',
    });
    expect(result.problem).toContain('迁移');
  });

  it('旧版已有回测时间时保持原值不重排', () => {
    const storage = createMemoryStorage();
    writeLegacy(storage, [legacyRecord({ dueAt: '2026-12-30T00:00:00.000Z' })]);
    expect(loadWrongQuestions(storage).records[0]?.dueAt).toBe('2026-12-30T00:00:00.000Z');
  });

  it('旧版非待回测记录不会被安排回测时间', () => {
    const storage = createMemoryStorage();
    writeLegacy(storage, [
      legacyRecord({ id: 'wq-legacy-2', status: 'needs_practice', dueAt: null }),
      legacyRecord({ id: 'wq-legacy-3', status: 'needs_diagnosis', dueAt: null }),
    ]);
    const result = loadWrongQuestions(storage);
    expect(result.records.map((record) => record.dueAt)).toEqual([null, null]);
  });

  it('旧版尝试记录缺少类型时默认按复训处理', () => {
    const storage = createMemoryStorage();
    writeLegacy(storage, [legacyRecord()]);
    const record = loadWrongQuestions(storage).records[0];
    expect(record?.attempts.map((attempt) => attempt.kind)).toEqual(['practice', 'practice']);
  });

  it('已有类型的尝试记录保持原类型', () => {
    const storage = createMemoryStorage();
    saveWrongQuestions(
      [
        {
          ...VALID,
          id: 'wq-v2',
          attempts: [
            { id: 'at-1', selectedOptionId: 'A', isCorrect: false, kind: 'review', hintLevelUsed: 0, answeredAt: UPDATED_AT },
          ],
        },
      ],
      storage,
    );
    expect(loadWrongQuestions(storage).records[0]?.attempts[0]?.kind).toBe('review');
  });

  it('迁移后的记录写回第 2 版键并删除旧键', () => {
    const storage = createMemoryStorage();
    writeLegacy(storage, [legacyRecord(), legacyRecord({ id: 'wq-legacy-2', status: 'needs_practice' })]);
    const migrated = loadWrongQuestions(storage);
    expect(migrated.records).toHaveLength(2);
    const raw = storage.getItem(STORAGE_KEY);
    expect(raw).toBeTruthy();
    const envelope = JSON.parse(String(raw)) as { version: number; records: unknown[] };
    expect(envelope.version).toBe(2);
    expect(envelope.records).toHaveLength(2);
    expect(storage.getItem(LEGACY_STORAGE_KEY)).toBeNull();
    expect(loadWrongQuestions(storage).records).toEqual(migrated.records);
  });

  it('旧键数据损坏时安全回退并备份原始内容', () => {
    const storage = createMemoryStorage();
    storage.setItem(LEGACY_STORAGE_KEY, 'broken{');
    const result = loadWrongQuestions(storage);
    expect(result.records).toEqual([]);
    expect(result.problem).toContain('无法解析');
    expect(storage.getItem(`${LEGACY_STORAGE_KEY}.corrupt-backup`)).toBe('broken{');
  });

  it('旧键里无法识别的单条记录被跳过但不影响其余记录', () => {
    const storage = createMemoryStorage();
    writeLegacy(storage, [
      legacyRecord(),
      legacyRecord({ id: 'wq-legacy-bad', templateId: 'T99' }),
    ]);
    const result = loadWrongQuestions(storage);
    expect(result.records.map((record) => record.id)).toEqual(['wq-legacy-1']);
    expect(result.problem).toContain('1');
  });

  it('新版键存在时不再读取旧键', () => {
    const storage = createMemoryStorage();
    saveWrongQuestions([VALID], storage);
    writeLegacy(storage, [legacyRecord({ id: 'wq-legacy-should-be-ignored' })]);
    const result = loadWrongQuestions(storage);
    expect(result.records.map((record) => record.id)).toEqual(['wq-1']);
    expect(result.problem).toBeNull();
  });
});
