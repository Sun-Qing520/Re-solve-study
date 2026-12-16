import { describe, expect, it } from 'vitest';
import { questionTemplates } from '../data/questions';
import { createMemoryStorage } from './storage';
import {
  createScreeningStore,
  loadScreenedPassedIds,
  pickNextScreeningQuestion,
  SCREENING_STORAGE_KEY,
} from './screeningStore';

describe('screeningStore 持久化与变更', () => {
  it('记录、去重、取消与清空初筛已会题号', () => {
    const storage = createMemoryStorage();
    const store = createScreeningStore(storage);

    expect(store.getSnapshot().passedIds).toEqual([]);
    store.markPassed('T01');
    store.markPassed('T02');
    store.markPassed('T01'); // 去重
    store.markPassed('T999'); // 非法题号忽略

    expect(store.getSnapshot().passedIds).toEqual(['T01', 'T02']);
    expect(loadScreenedPassedIds(storage)).toEqual(['T01', 'T02']);

    store.unmarkPassed('T01');
    expect(store.getSnapshot().passedIds).toEqual(['T02']);

    store.clearAll();
    expect(store.getSnapshot().passedIds).toEqual([]);
    expect(storage.getItem(SCREENING_STORAGE_KEY)).toBeNull();
  });

  it('损坏数据或非法版本时安全回退为空数组', () => {
    const storage = createMemoryStorage();
    storage.setItem(SCREENING_STORAGE_KEY, '{broken json');
    expect(loadScreenedPassedIds(storage)).toEqual([]);

    storage.setItem(SCREENING_STORAGE_KEY, JSON.stringify({ version: 99, passedIds: ['T01'] }));
    expect(loadScreenedPassedIds(storage)).toEqual([]);
  });
});

describe('pickNextScreeningQuestion 全库摸底抽题', () => {
  it('默认从全部 24 题中按顺位挑题，换题时循环切换到下一道未筛查题', () => {
    const first = pickNextScreeningQuestion(questionTemplates, new Set(), new Set());
    expect(first.question?.id).toBe('T01');
    expect(first.scopeTotal).toBe(questionTemplates.length);
    expect(first.remainingCount).toBe(questionTemplates.length);
    expect(first.allScreened).toBe(false);

    const second = pickNextScreeningQuestion(questionTemplates, new Set(), new Set(), {
      currentId: 'T01',
    });
    expect(second.question?.id).toBe('T02');
  });

  it('自动跳过已标记已会和已录错的题', () => {
    const passed = new Set(['T01', 'T03']);
    const recorded = new Set(['T02']);
    const picked = pickNextScreeningQuestion(questionTemplates, passed, recorded);
    expect(picked.question?.id).toBe('T04');
    expect(picked.remainingCount).toBe(questionTemplates.length - 3);
  });

  it('支持按物理模块筛选，全部筛查完毕时返回 allScreened: true', () => {
    const thermalIds = questionTemplates
      .filter((question) => question.module === '热学')
      .map((question) => question.id);
    expect(thermalIds.length).toBeGreaterThan(0);

    const done = pickNextScreeningQuestion(
      questionTemplates,
      new Set(thermalIds),
      new Set(),
      { module: '热学' },
    );
    expect(done.question).toBeNull();
    expect(done.remainingCount).toBe(0);
    expect(done.allScreened).toBe(true);
  });

  it('支持按难度精准筛选摸底范围', () => {
    const basicPick = pickNextScreeningQuestion(questionTemplates, new Set(), new Set(), {
      difficulty: 'basic',
    });
    expect(basicPick.scopeTotal).toBe(10);
    expect(basicPick.question?.difficulty).toBe('basic');

    const hardPick = pickNextScreeningQuestion(questionTemplates, new Set(), new Set(), {
      difficulty: 'hard',
    });
    expect(hardPick.scopeTotal).toBe(10);
    expect(hardPick.question?.difficulty).toBe('hard');
  });
});
