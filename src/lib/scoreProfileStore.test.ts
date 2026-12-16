import { describe, expect, it } from 'vitest';
import { questionTemplates } from '../data/questions';
import { difficultyForScoreBand, SCORE_BAND_CONFIGS } from '../types/difficulty';
import {
  createScoreProfileStore,
  loadScoreProfile,
  SCORE_PROFILE_STORAGE_KEY,
} from './scoreProfileStore';
import { createMemoryStorage } from './storage';

describe('scoreProfileStore 分数区间持久化与定制', () => {
  it('首次打开默认未选择（decided=false，band=null）', () => {
    const storage = createMemoryStorage();
    const store = createScoreProfileStore(storage);
    expect(store.getSnapshot()).toEqual({ band: null, decided: false });
  });

  it('选择三个分数区间后正确持久化并映射到对应目标难度', () => {
    const storage = createMemoryStorage();
    const store = createScoreProfileStore(storage);

    store.selectBand('below_60');
    expect(store.getSnapshot()).toEqual({ band: 'below_60', decided: true });
    expect(difficultyForScoreBand('below_60')).toBe('basic');
    expect(loadScoreProfile(storage)).toEqual({ band: 'below_60', decided: true });

    store.selectBand('from_60_to_80');
    expect(difficultyForScoreBand('from_60_to_80')).toBe('medium');

    store.selectBand('above_80');
    expect(difficultyForScoreBand('above_80')).toBe('hard');
  });

  it('支持跳过限定查看全部难度，损坏存储自动安全回退', () => {
    const storage = createMemoryStorage();
    const store = createScoreProfileStore(storage);
    store.selectAllDifficulties();
    expect(store.getSnapshot()).toEqual({ band: null, decided: true });
    expect(difficultyForScoreBand(null)).toBeNull();

    storage.setItem(SCORE_PROFILE_STORAGE_KEY, '{bad json');
    expect(loadScoreProfile(storage)).toEqual({ band: null, decided: false });

    storage.setItem(
      SCORE_PROFILE_STORAGE_KEY,
      JSON.stringify({ version: 1, band: 'invalid_band', decided: true }),
    );
    expect(loadScoreProfile(storage)).toEqual({ band: null, decided: false });
  });

  it('全库 30 题在三个难度区间均衡分布（基础 10 / 中档 10 / 拔高 10）', () => {
    const counts = { basic: 0, medium: 0, hard: 0 };
    for (const q of questionTemplates) {
      if (q.difficulty) {
        counts[q.difficulty] += 1;
      }
    }
    expect(counts).toEqual({ basic: 10, medium: 10, hard: 10 });
    expect(SCORE_BAND_CONFIGS).toHaveLength(3);
  });
});
