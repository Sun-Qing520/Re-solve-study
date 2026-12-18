import { createDemoRecords } from '../data/demoRecords';
import { findQuestionById } from '../data/questions';
import type { ErrorType, OptionId } from '../types/question';
import type { VariantSnapshot } from '../types/variant';
import type {
  NewWrongQuestionInput,
  UpdateCustomWrongQuestionInput,
  WrongQuestion,
} from '../types/wrongQuestion';
import {
  canUnlockNextHint,
  createWrongQuestion,
  recordAttempt,
  recordReviewAttempt,
  reopenMasteredRecord,
  unlockNextHintLevel,
  updateCustomWrongQuestion,
  updateDiagnosis,
  updateRecordNote,
  validateNewWrongQuestion,
} from './reviewFlow';
import { clearWrongQuestions, loadWrongQuestions, saveWrongQuestions } from './storage';
import type { WebStorageLike } from './storage';
import { ensureTaskVariant, canStartNextVariant, startNextVariant } from './variantFlow';

export interface StoreState {
  readonly records: readonly WrongQuestion[];
  /** 本地数据自身的问题（损坏、版本不符等）。 */
  readonly problem: string | null;
  /** 最近一次写入本地存储是否失败。 */
  readonly saveFailed: boolean;
}

export interface MutationResult {
  readonly ok: boolean;
  readonly message: string | null;
}

export interface AddRecordResult extends MutationResult {
  readonly record: WrongQuestion | null;
}

export interface WrongQuestionStore {
  subscribe(listener: () => void): () => void;
  getSnapshot(): StoreState;
  findById(id: string): WrongQuestion | undefined;
  findByTemplateId(templateId: string): WrongQuestion | undefined;
  addRecord(input: NewWrongQuestionInput, now?: Date): AddRecordResult;
  /** 修改自有错题内容或重新改挂题模型。 */
  updateCustomRecord(id: string, input: UpdateCustomWrongQuestionInput, now?: Date): MutationResult;
  /** 删除单条错题记录。 */
  deleteRecord(id: string): MutationResult;
  confirmDiagnosis(id: string, errorType: ErrorType, now?: Date): MutationResult;
  updateNote(id: string, note: string, now?: Date): MutationResult;
  submitAttempt(id: string, selectedOptionId: OptionId, now?: Date, durationSec?: number): MutationResult;
  submitReview(id: string, selectedOptionId: OptionId, now?: Date, durationSec?: number): MutationResult;
  /** 为当前练习或回测任务锁定变式快照；已有快照或原题题模型时不会换题。 */
  ensureVariant(id: string, now?: Date): MutationResult;
  /** 复训答错后主动换一道避开历史签名的同型新变式，立即持久化。 */
  nextVariant(id: string, now?: Date): MutationResult;
  /** 已掌握错题自测答错后，经确认重新加入待复训并锁定该变式快照。 */
  reopenMastered(id: string, variant: VariantSnapshot, now?: Date): MutationResult;
  unlockHint(id: string, now?: Date): MutationResult;
  /** 批量替换全部错题记录（用于备份导入恢复）。 */
  replaceAll(records: readonly WrongQuestion[]): MutationResult;
  loadDemoRecords(now?: Date): MutationResult;
  clearAll(): MutationResult;
}

const OK: MutationResult = { ok: true, message: null };
const SAVE_FAILED_MESSAGE =
  '记录已在当前页面生效，但保存到本地存储失败：浏览器可能禁用了本地存储或空间已满。';

function errorMessage(error: unknown): string {
  return error instanceof Error && error.message ? error.message : '操作未完成，请重试。';
}

/**
 * 错题记录的唯一读写入口：组件只通过这里改动状态，持久化在每次变更后立即执行。
 */
export function createWrongQuestionStore(storage?: WebStorageLike | null): WrongQuestionStore {
  const listeners = new Set<() => void>();
  let state: StoreState | null = null;

  function ensureLoaded(): StoreState {
    if (state) {
      return state;
    }
    const loaded = loadWrongQuestions(storage);
    state = { records: loaded.records, problem: loaded.problem, saveFailed: false };
    return state;
  }

  function notify(): void {
    for (const listener of [...listeners]) {
      listener();
    }
  }

  function persist(records: readonly WrongQuestion[], problem: string | null): MutationResult {
    const saved = saveWrongQuestions(records, storage);
    state = { records, problem, saveFailed: !saved };
    notify();
    return { ok: saved, message: saved ? null : SAVE_FAILED_MESSAGE };
  }

  function replaceRecord(
    id: string,
    mutate: (record: WrongQuestion) => WrongQuestion,
  ): MutationResult {
    const current = ensureLoaded();
    if (!current.records.some((record) => record.id === id)) {
      return { ok: false, message: '找不到这条错题记录，请返回错题本刷新。' };
    }
    const next: WrongQuestion[] = [];
    for (const record of current.records) {
      if (record.id !== id) {
        next.push(record);
        continue;
      }
      try {
        next.push(mutate(record));
      } catch (error) {
        return { ok: false, message: errorMessage(error) };
      }
    }
    return persist(next, current.problem);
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

    findById(id) {
      return ensureLoaded().records.find((record) => record.id === id);
    },

    findByTemplateId(templateId) {
      return ensureLoaded().records.find((record) => record.templateId === templateId);
    },

    addRecord(input, now = new Date()) {
      const current = ensureLoaded();
      const template = findQuestionById(input.templateId);
      const problems = validateNewWrongQuestion(input, template);
      if (problems.length > 0) {
        return { ok: false, message: problems.join('；'), record: null };
      }
      const record = createWrongQuestion(input, template, now);
      const outcome = persist([...current.records, record], current.problem);
      return { ...outcome, record };
    },

    updateCustomRecord(id, input, now = new Date()) {
      const template = findQuestionById(input.templateId);
      return replaceRecord(id, (record) =>
        updateCustomWrongQuestion(record, input, template, now),
      );
    },

    deleteRecord(id) {
      const current = ensureLoaded();
      if (!current.records.some((record) => record.id === id)) {
        return { ok: false, message: '找不到这条错题记录，请返回错题本刷新。' };
      }
      const next = current.records.filter((record) => record.id !== id);
      return persist(next, current.problem);
    },

    confirmDiagnosis(id, errorType, now = new Date()) {
      return replaceRecord(id, (record) => updateDiagnosis(record, errorType, now));
    },

    updateNote(id, note, now = new Date()) {
      return replaceRecord(id, (record) => updateRecordNote(record, note, now));
    },

    submitAttempt(id, selectedOptionId, now = new Date(), durationSec) {
      return replaceRecord(id, (record) =>
        recordAttempt(record, selectedOptionId, now, undefined, undefined, durationSec),
      );
    },

    submitReview(id, selectedOptionId, now = new Date(), durationSec) {
      return replaceRecord(id, (record) =>
        recordReviewAttempt(record, selectedOptionId, now, undefined, undefined, durationSec),
      );
    },

    ensureVariant(id, now = new Date()) {
      const record = ensureLoaded().records.find((item) => item.id === id);
      if (!record) {
        return { ok: false, message: '找不到这条错题记录，请返回错题本刷新。' };
      }
      const template = findQuestionById(record.templateId);
      if (!template) {
        return { ok: false, message: `题目 ${record.templateId} 已不在题库中，请重新选择错题。` };
      }
      let next: WrongQuestion;
      try {
        next = ensureTaskVariant(record, template, now);
      } catch (error) {
        return { ok: false, message: errorMessage(error) };
      }
      // 已有快照或按原题作答时不落盘，避免每次进入页面都改写更新时间。
      return next === record ? OK : replaceRecord(id, () => next);
    },

    nextVariant(id, now = new Date()) {
      const record = ensureLoaded().records.find((item) => item.id === id);
      if (!record) {
        return { ok: false, message: '找不到这条错题记录，请返回错题本刷新。' };
      }
      if (!canStartNextVariant(record)) {
        return { ok: false, message: '只有复训答错且本轮使用变式时，才能换一道同型新变式重测。' };
      }
      const template = findQuestionById(record.templateId);
      if (!template) {
        return { ok: false, message: `题目 ${record.templateId} 已不在题库中，请重新选择错题。` };
      }
      return replaceRecord(id, (item) => startNextVariant(item, template, now));
    },

    reopenMastered(id, variant, now = new Date()) {
      return replaceRecord(id, (record) => reopenMasteredRecord(record, variant, now));
    },

    unlockHint(id, now = new Date()) {
      const record = ensureLoaded().records.find((item) => item.id === id);
      if (!record) {
        return { ok: false, message: '找不到这条错题记录，请返回错题本刷新。' };
      }
      if (!canUnlockNextHint(record)) {
        return OK;
      }
      return replaceRecord(id, (item) => unlockNextHintLevel(item, now));
    },

    replaceAll(records) {
      return persist([...records], null);
    },

    loadDemoRecords(now = new Date()) {
      return persist(createDemoRecords(now), null);
    },

    clearAll() {
      const cleared = clearWrongQuestions(storage);
      state = { records: [], problem: null, saveFailed: !cleared };
      notify();
      return {
        ok: cleared,
        message: cleared
          ? null
          : '已清空当前页面的记录，但浏览器本地存储无法访问，可能仍残留旧数据。',
      };
    },
  };
}

/** 应用运行时使用的默认 store，读写浏览器 localStorage。 */
export const wrongQuestionStore = createWrongQuestionStore();
