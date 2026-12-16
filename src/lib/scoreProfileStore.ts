import { isScoreBand } from '../types/difficulty';
import type { ScoreBand } from '../types/difficulty';
import type { WebStorageLike } from './storage';

export const SCORE_PROFILE_STORAGE_KEY = 'zai-hui-yi-ti/score-profile/v1';
export const SCORE_PROFILE_STORAGE_VERSION = 1;

export interface ScoreProfileState {
  /** 用户选择的当前物理分数区间；null 表示暂不按分数段限定（查看全部难度）。 */
  readonly band: ScoreBand | null;
  /** 是否已完成进入程序前的分数段选择步骤。 */
  readonly decided: boolean;
}

export interface ScoreProfileStore {
  subscribe(listener: () => void): () => void;
  getSnapshot(): ScoreProfileState;
  selectBand(band: ScoreBand): void;
  selectAllDifficulties(): void;
  resetDecision(): void;
}

const DEFAULT_STATE: ScoreProfileState = {
  band: null,
  decided: false,
};

function resolveStorage(provided?: WebStorageLike | null): WebStorageLike | null {
  if (provided !== undefined) {
    return provided;
  }
  const candidate = (globalThis as { localStorage?: WebStorageLike }).localStorage;
  return candidate ?? null;
}

export function loadScoreProfile(storage?: WebStorageLike | null): ScoreProfileState {
  const target = resolveStorage(storage);
  if (!target) {
    return DEFAULT_STATE;
  }
  try {
    const raw = target.getItem(SCORE_PROFILE_STORAGE_KEY);
    if (!raw) {
      return DEFAULT_STATE;
    }
    const parsed: unknown = JSON.parse(raw);
    if (
      typeof parsed !== 'object' ||
      parsed === null ||
      (parsed as { version?: unknown }).version !== SCORE_PROFILE_STORAGE_VERSION
    ) {
      return DEFAULT_STATE;
    }
    const rawBand = (parsed as { band?: unknown }).band;
    const rawDecided = (parsed as { decided?: unknown }).decided;
    if (typeof rawDecided !== 'boolean') {
      return DEFAULT_STATE;
    }
    if (rawBand !== null && !isScoreBand(rawBand)) {
      return DEFAULT_STATE;
    }
    return {
      band: rawBand,
      decided: rawDecided,
    };
  } catch {
    return DEFAULT_STATE;
  }
}

export function saveScoreProfile(
  state: ScoreProfileState,
  storage?: WebStorageLike | null,
): boolean {
  const target = resolveStorage(storage);
  if (!target) {
    return false;
  }
  try {
    target.setItem(
      SCORE_PROFILE_STORAGE_KEY,
      JSON.stringify({
        version: SCORE_PROFILE_STORAGE_VERSION,
        band: state.band,
        decided: state.decided,
      }),
    );
    return true;
  } catch {
    return false;
  }
}

export function createScoreProfileStore(storage?: WebStorageLike | null): ScoreProfileStore {
  const listeners = new Set<() => void>();
  let state: ScoreProfileState | null = null;

  function ensureLoaded(): ScoreProfileState {
    if (state) {
      return state;
    }
    state = loadScoreProfile(storage);
    return state;
  }

  function notify(): void {
    for (const listener of [...listeners]) {
      listener();
    }
  }

  function commit(nextState: ScoreProfileState): void {
    saveScoreProfile(nextState, storage);
    state = nextState;
    notify();
  }

  return {
    subscribe(listener) {
      listeners.add(listener);
      return () => {
        listeners.delete(listener);
      };
    },

    getSnapshot() {
      return ensureLoaded();
    },

    selectBand(band) {
      commit({ band, decided: true });
    },

    selectAllDifficulties() {
      commit({ band: null, decided: true });
    },

    resetDecision() {
      commit({ band: ensureLoaded().band, decided: false });
    },
  };
}

let sharedStore: ScoreProfileStore | null = null;

export function getScoreProfileStore(): ScoreProfileStore {
  if (!sharedStore) {
    sharedStore = createScoreProfileStore();
  }
  return sharedStore;
}
