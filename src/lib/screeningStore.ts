import { findQuestionById } from '../data/questions';
import type { QuestionDifficulty } from '../types/difficulty';
import type { PhysicsModule, QuestionTemplate } from '../types/question';
import type { WebStorageLike } from './storage';

export const SCREENING_STORAGE_KEY = 'zai-hui-yi-ti/screened-passed/v1';
export const SCREENING_STORAGE_VERSION = 1;

export interface ScreeningState {
  /** 用户在摸底自测中答对、已确认会做的题模型 ID 列表（去重且保序）。 */
  readonly passedIds: readonly string[];
}

export interface ScreeningStore {
  subscribe(listener: () => void): () => void;
  getSnapshot(): ScreeningState;
  markPassed(templateId: string): void;
  unmarkPassed(templateId: string): void;
  replaceAll(passedIds: readonly string[]): void;
  clearAll(): void;
}

function resolveStorage(provided?: WebStorageLike | null): WebStorageLike | null {
  if (provided !== undefined) {
    return provided;
  }
  const candidate = (globalThis as { localStorage?: WebStorageLike }).localStorage;
  return candidate ?? null;
}

export function loadScreenedPassedIds(storage?: WebStorageLike | null): readonly string[] {
  const target = resolveStorage(storage);
  if (!target) {
    return [];
  }
  try {
    const raw = target.getItem(SCREENING_STORAGE_KEY);
    if (!raw) {
      return [];
    }
    const parsed: unknown = JSON.parse(raw);
    if (
      typeof parsed !== 'object' ||
      parsed === null ||
      (parsed as { version?: unknown }).version !== SCREENING_STORAGE_VERSION ||
      !Array.isArray((parsed as { passedIds?: unknown }).passedIds)
    ) {
      return [];
    }
    const valid = new Set<string>();
    for (const item of (parsed as { passedIds: unknown[] }).passedIds) {
      if (typeof item === 'string' && findQuestionById(item)) {
        valid.add(item);
      }
    }
    return [...valid];
  } catch {
    return [];
  }
}

export function saveScreenedPassedIds(
  passedIds: readonly string[],
  storage?: WebStorageLike | null,
): boolean {
  const target = resolveStorage(storage);
  if (!target) {
    return false;
  }
  try {
    target.setItem(
      SCREENING_STORAGE_KEY,
      JSON.stringify({ version: SCREENING_STORAGE_VERSION, passedIds: [...passedIds] }),
    );
    return true;
  } catch {
    return false;
  }
}

export function clearScreenedPassedIds(storage?: WebStorageLike | null): boolean {
  const target = resolveStorage(storage);
  if (!target) {
    return false;
  }
  try {
    target.removeItem(SCREENING_STORAGE_KEY);
    return true;
  } catch {
    return false;
  }
}

export function createScreeningStore(storage?: WebStorageLike | null): ScreeningStore {
  const listeners = new Set<() => void>();
  let state: ScreeningState | null = null;

  function ensureLoaded(): ScreeningState {
    if (state) {
      return state;
    }
    state = { passedIds: loadScreenedPassedIds(storage) };
    return state;
  }

  function notify(): void {
    for (const listener of [...listeners]) {
      listener();
    }
  }

  function commit(nextIds: readonly string[]): void {
    saveScreenedPassedIds(nextIds, storage);
    state = { passedIds: nextIds };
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

    markPassed(templateId) {
      if (!findQuestionById(templateId)) {
        return;
      }
      const current = ensureLoaded();
      if (current.passedIds.includes(templateId)) {
        return;
      }
      commit([...current.passedIds, templateId]);
    },

    unmarkPassed(templateId) {
      const current = ensureLoaded();
      if (!current.passedIds.includes(templateId)) {
        return;
      }
      commit(current.passedIds.filter((id) => id !== templateId));
    },

    replaceAll(passedIds) {
      const valid = new Set<string>();
      for (const id of passedIds) {
        if (findQuestionById(id)) {
          valid.add(id);
        }
      }
      commit([...valid]);
    },

    clearAll() {
      clearScreenedPassedIds(storage);
      state = { passedIds: [] };
      notify();
    },
  };
}

export const screeningStore = createScreeningStore();

export interface ScreeningPickOptions {
  readonly module?: PhysicsModule | '全部';
  readonly difficulty?: QuestionDifficulty | '全部';
  /** 当前正在看的题号；换题时会优先切到下一道不同的题。 */
  readonly currentId?: string | null;
}

export interface ScreeningPickResult {
  readonly question: QuestionTemplate | null;
  /** 当前筛选范围内的总题数。 */
  readonly scopeTotal: number;
  /** 当前筛选范围内尚未筛查（既未标记已会也未录错）的题数。 */
  readonly remainingCount: number;
  /** 当前筛选范围内所有题是否都已筛查完毕。 */
  readonly allScreened: boolean;
}

/**
 * 从题库中挑选下一道摸底题：
 * 1. 按模块过滤范围；
 * 2. 优先从「既未标记已会、也未录进错题本」的题里按顺位挑下一道（换题时避开 currentId）；
 * 3. 若当前范围全部筛查完，返回 question: null 与 allScreened: true，由界面清晰告知并允许切换模块或复测。
 */
export function pickNextScreeningQuestion(
  bank: readonly QuestionTemplate[],
  passedIds: ReadonlySet<string>,
  recordedIds: ReadonlySet<string>,
  options: ScreeningPickOptions = {},
): ScreeningPickResult {
  const scope = bank.filter((question) => {
    if (options.module && options.module !== '全部' && question.module !== options.module) {
      return false;
    }
    if (
      options.difficulty &&
      options.difficulty !== '全部' &&
      question.difficulty !== options.difficulty
    ) {
      return false;
    }
    return true;
  });

  const remaining = scope.filter(
    (question) => !passedIds.has(question.id) && !recordedIds.has(question.id),
  );

  if (remaining.length === 0) {
    return {
      question: null,
      scopeTotal: scope.length,
      remainingCount: 0,
      allScreened: scope.length > 0,
    };
  }

  if (!options.currentId) {
    return {
      question: remaining[0] ?? null,
      scopeTotal: scope.length,
      remainingCount: remaining.length,
      allScreened: false,
    };
  }

  const currentIdx = remaining.findIndex((question) => question.id === options.currentId);
  if (currentIdx === -1) {
    return {
      question: remaining[0] ?? null,
      scopeTotal: scope.length,
      remainingCount: remaining.length,
      allScreened: false,
    };
  }

  const nextIdx = (currentIdx + 1) % remaining.length;
  return {
    question: remaining[nextIdx] ?? null,
    scopeTotal: scope.length,
    remainingCount: remaining.length,
    allScreened: false,
  };
}
