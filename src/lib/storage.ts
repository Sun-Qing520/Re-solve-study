import { findQuestionById } from '../data/questions';
import { ERROR_TYPES, OPTION_IDS } from '../types/question';
import type { ErrorType, OptionId } from '../types/question';
import { MAX_HINT_LEVEL, WRONG_QUESTION_STATUSES } from '../types/wrongQuestion';
import type { HintProgress, PracticeAttempt, WrongQuestion, WrongQuestionStatus } from '../types/wrongQuestion';

/** 带版本号的存储键：结构变更时提升版本号，旧数据按不合法处理。 */
export const STORAGE_KEY = 'zai-hui-yi-ti/wrong-questions/v1';
export const CORRUPT_BACKUP_KEY = `${STORAGE_KEY}.corrupt-backup`;
export const STORAGE_VERSION = 1;

export interface WebStorageLike {
  getItem(key: string): string | null;
  setItem(key: string, value: string): void;
  removeItem(key: string): void;
}

export interface LoadResult {
  readonly records: readonly WrongQuestion[];
  /** 需要向用户解释的本地数据问题，null 表示一切正常。 */
  readonly problem: string | null;
}

/** 供测试与降级场景使用的内存存储。 */
export function createMemoryStorage(): WebStorageLike {
  const entries = new Map<string, string>();
  return {
    getItem: (key) => entries.get(key) ?? null,
    setItem: (key, value) => {
      entries.set(key, value);
    },
    removeItem: (key) => {
      entries.delete(key);
    },
  };
}

function resolveStorage(provided?: WebStorageLike | null): WebStorageLike | null {
  if (provided !== undefined) {
    return provided;
  }
  const candidate = (globalThis as { localStorage?: WebStorageLike }).localStorage;
  return candidate ?? null;
}

function isPlainObject(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function isNonEmptyString(value: unknown): value is string {
  return typeof value === 'string' && value.length > 0;
}

function isCount(value: unknown): value is number {
  return typeof value === 'number' && Number.isInteger(value) && value >= 0;
}

function isStatus(value: unknown): value is WrongQuestionStatus {
  return typeof value === 'string' && (WRONG_QUESTION_STATUSES as readonly string[]).includes(value);
}

function isOptionId(value: unknown): value is OptionId {
  return typeof value === 'string' && (OPTION_IDS as readonly string[]).includes(value);
}

function isHintProgress(value: unknown): value is HintProgress {
  return isCount(value) && value <= MAX_HINT_LEVEL;
}

function parseAttempt(value: unknown): PracticeAttempt | null {
  if (!isPlainObject(value)) {
    return null;
  }
  const { id, selectedOptionId, isCorrect, hintLevelUsed, answeredAt } = value;
  if (!isNonEmptyString(id) || !isOptionId(selectedOptionId) || typeof isCorrect !== 'boolean') {
    return null;
  }
  if (!isHintProgress(hintLevelUsed) || !isNonEmptyString(answeredAt)) {
    return null;
  }
  return { id, selectedOptionId, isCorrect, hintLevelUsed, answeredAt };
}

/** 单条记录的合法性判定；不合法返回 null，由调用方统计并跳过。 */
export function parseWrongQuestion(value: unknown): WrongQuestion | null {
  if (!isPlainObject(value)) {
    return null;
  }
  const {
    id,
    templateId,
    originalWrongOptionId,
    selfReportedErrorType,
    note,
    status,
    reviewStage,
    dueAt,
    recurrenceCount,
    attempts,
    hintProgress,
    createdAt,
    updatedAt,
  } = value;

  if (!isNonEmptyString(id) || !isNonEmptyString(templateId)) {
    return null;
  }
  const template = findQuestionById(templateId);
  if (!template) {
    return null;
  }
  if (!isOptionId(originalWrongOptionId) || originalWrongOptionId === template.correctOptionId) {
    return null;
  }
  if (selfReportedErrorType !== null && !(isNonEmptyString(selfReportedErrorType) && (ERROR_TYPES as readonly string[]).includes(selfReportedErrorType))) {
    return null;
  }
  if (typeof note !== 'string' || !isStatus(status) || !isCount(reviewStage)) {
    return null;
  }
  if (dueAt !== null && !isNonEmptyString(dueAt)) {
    return null;
  }
  if (!isCount(recurrenceCount) || !isHintProgress(hintProgress)) {
    return null;
  }
  if (!Array.isArray(attempts) || !isNonEmptyString(createdAt) || !isNonEmptyString(updatedAt)) {
    return null;
  }
  const parsedAttempts: PracticeAttempt[] = [];
  for (const attempt of attempts) {
    const parsed = parseAttempt(attempt);
    if (!parsed) {
      return null;
    }
    parsedAttempts.push(parsed);
  }

  return {
    id,
    templateId,
    originalWrongOptionId,
    selfReportedErrorType: (selfReportedErrorType as ErrorType | null) ?? null,
    note,
    status,
    reviewStage,
    dueAt: dueAt as string | null,
    recurrenceCount,
    attempts: parsedAttempts,
    hintProgress,
    createdAt,
    updatedAt,
  };
}

function preserveCorruptData(storage: WebStorageLike, raw: string): void {
  try {
    storage.setItem(CORRUPT_BACKUP_KEY, raw);
    storage.removeItem(STORAGE_KEY);
  } catch {
    // 备份失败时仍然按空数据启动，不让损坏内容阻塞使用。
  }
}

export function loadWrongQuestions(storage?: WebStorageLike | null): LoadResult {
  const target = resolveStorage(storage);
  if (!target) {
    return {
      records: [],
      problem: '当前浏览器环境不允许使用本地存储，本次操作不会被保存。',
    };
  }

  let raw: string | null;
  try {
    raw = target.getItem(STORAGE_KEY);
  } catch {
    return { records: [], problem: '读取本地存储失败，已按空记录启动。' };
  }
  if (raw === null) {
    return { records: [], problem: null };
  }

  let parsed: unknown;
  try {
    parsed = JSON.parse(raw);
  } catch {
    preserveCorruptData(target, raw);
    return {
      records: [],
      problem: '本地存储的记录无法解析，已重置为空记录开始使用（原始内容已备份）。',
    };
  }

  if (!isPlainObject(parsed) || !Array.isArray(parsed.records)) {
    preserveCorruptData(target, raw);
    return {
      records: [],
      problem: '本地数据的格式不符合当前版本要求，已忽略这部分数据（原始内容已备份）。',
    };
  }

  if (parsed.version !== STORAGE_VERSION) {
    preserveCorruptData(target, raw);
    return {
      records: [],
      problem: `本地数据由第 ${String(parsed.version)} 版结构写入，与当前版本不一致，已忽略这部分数据（原始内容已备份）。`,
    };
  }

  const records: WrongQuestion[] = [];
  let skipped = 0;
  for (const item of parsed.records) {
    const record = parseWrongQuestion(item);
    if (record) {
      records.push(record);
    } else {
      skipped += 1;
    }
  }

  return {
    records,
    problem: skipped > 0 ? `有 ${skipped} 条本地记录无法识别，已跳过，其余记录正常恢复。` : null,
  };
}

export function saveWrongQuestions(
  records: readonly WrongQuestion[],
  storage?: WebStorageLike | null,
): boolean {
  const target = resolveStorage(storage);
  if (!target) {
    return false;
  }
  try {
    target.setItem(STORAGE_KEY, JSON.stringify({ version: STORAGE_VERSION, records: [...records] }));
    return true;
  } catch {
    return false;
  }
}

export function clearWrongQuestions(storage?: WebStorageLike | null): boolean {
  const target = resolveStorage(storage);
  if (!target) {
    return false;
  }
  try {
    target.removeItem(STORAGE_KEY);
    target.removeItem(CORRUPT_BACKUP_KEY);
    return true;
  } catch {
    return false;
  }
}
