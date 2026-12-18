import { findQuestionById } from '../data/questions';
import { isQuestionDiagram } from '../types/diagram';
import { ERROR_TYPES, HINT_KINDS, OPTION_IDS, VARIANT_KINDS } from '../types/question';
import type {
  ErrorType,
  HintLevel,
  OptionId,
  QuestionHint,
  QuestionOption,
  VariantKind,
} from '../types/question';
import type { VariantSnapshot } from '../types/variant';
import {
  ATTEMPT_KINDS,
  LEGACY_ATTEMPT_KIND,
  MAX_HINT_LEVEL,
  MODEL_MATCH_METHODS,
  WRONG_QUESTION_STATUSES,
} from '../types/wrongQuestion';
import type {
  AttemptKind,
  CustomQuestionMeta,
  HintProgress,
  ModelMatchMethod,
  PracticeAttempt,
  WrongQuestion,
  WrongQuestionStatus,
} from '../types/wrongQuestion';
import {
  MAX_CUSTOM_MATCHED_TERMS,
  MAX_CUSTOM_SOURCE_LENGTH,
  MAX_CUSTOM_STEM_LENGTH,
  MAX_CUSTOM_WRONG_ANSWER_LENGTH,
} from './reviewFlow';
import { addDays } from './reviewSchedule';

/** 带版本号的存储键：第 2 版新增尝试类型与回测时间，第 1 版键只用于迁移读取。 */
export const STORAGE_KEY = 'zai-hui-yi-ti/wrong-questions/v2';
export const LEGACY_STORAGE_KEY = 'zai-hui-yi-ti/wrong-questions/v1';
export const CORRUPT_BACKUP_KEY = `${STORAGE_KEY}.corrupt-backup`;
export const STORAGE_VERSION = 2;
export const LEGACY_STORAGE_VERSION = 1;
function backupKeyFor(key: string): string {
  return `${key}.corrupt-backup`;
}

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

function parseAttemptKind(value: unknown): AttemptKind | null {
  if (value === undefined) {
    return LEGACY_ATTEMPT_KIND;
  }
  return typeof value === 'string' && (ATTEMPT_KINDS as readonly string[]).includes(value)
    ? (value as AttemptKind)
    : null;
}

/**
 * 变式快照的读回校验：结构必须与生成器输出完全一致，且属于同一道题。
 * 任何缺字段、选项被截断、题号对不上的情况都判定为不可识别，
 * 由调用方跳过整条记录，绝不退化成“按原题展示”以免历史解析与答案错位。
 */
function parseVariantSnapshot(value: unknown, templateId: string): VariantSnapshot | null {
  if (!isPlainObject(value)) {
    return null;
  }
  const {
    templateId: sourceId,
    kind,
    seed,
    params,
    stem,
    diagram,
    options,
    correctOptionId,
    typicalWrongOptionId,
    typicalErrorNote,
    hints,
    solutionSteps,
    generatedAt,
  } = value;
  if (sourceId !== templateId) {
    return null;
  }
  if (typeof kind !== 'string' || !(VARIANT_KINDS as readonly string[]).includes(kind)) {
    return null;
  }
  if (!isCount(seed) || !isNonEmptyString(generatedAt) || !isPlainObject(params)) {
    return null;
  }
  if (!isNonEmptyString(stem) || !isNonEmptyString(typicalErrorNote)) {
    return null;
  }
  if (!Array.isArray(options) || options.length !== OPTION_IDS.length) {
    return null;
  }
  const parsedOptions: QuestionOption[] = [];
  for (const [index, option] of options.entries()) {
    const expectedId: OptionId = OPTION_IDS[index] ?? 'A';
    if (!isPlainObject(option) || option.id !== expectedId || !isNonEmptyString(option.text)) {
      return null;
    }
    parsedOptions.push({ id: expectedId, text: option.text });
  }
  if (new Set(parsedOptions.map((option) => option.text)).size !== parsedOptions.length) {
    return null;
  }
  if (
    !isOptionId(correctOptionId) ||
    !isOptionId(typicalWrongOptionId) ||
    correctOptionId === typicalWrongOptionId
  ) {
    return null;
  }
  if (!Array.isArray(hints) || hints.length !== HINT_KINDS.length) {
    return null;
  }
  const parsedHints: QuestionHint[] = [];
  for (const [index, hint] of hints.entries()) {
    if (
      !isPlainObject(hint) ||
      hint.level !== index + 1 ||
      hint.kind !== HINT_KINDS[index] ||
      !isNonEmptyString(hint.text)
    ) {
      return null;
    }
    parsedHints.push({
      level: (index + 1) as HintLevel,
      kind: HINT_KINDS[index] ?? 'concept',
      text: hint.text,
    });
  }
  if (
    !Array.isArray(solutionSteps) ||
    solutionSteps.length < 2 ||
    !solutionSteps.every((step) => isNonEmptyString(step))
  ) {
    return null;
  }
  const paramEntries = Object.entries(params);
  if (
    !paramEntries.every(
      (entry): entry is [string, string | number] =>
        typeof entry[1] === 'string' || typeof entry[1] === 'number',
    )
  ) {
    return null;
  }

  if (diagram !== undefined && !isQuestionDiagram(diagram)) {
    return null;
  }

  return {
    templateId,
    kind: kind as VariantKind,
    seed,
    params: Object.fromEntries(paramEntries),
    stem,
    ...(diagram !== undefined ? { diagram } : {}),
    options: parsedOptions,
    correctOptionId,
    typicalWrongOptionId,
    typicalErrorNote,
    hints: parsedHints as [QuestionHint, QuestionHint, QuestionHint],
    solutionSteps: solutionSteps as string[],
    generatedAt,
  };
}

function parseAttempt(value: unknown, templateId: string): PracticeAttempt | null {
  if (!isPlainObject(value)) {
    return null;
  }
  const { id, selectedOptionId, isCorrect, kind, hintLevelUsed, answeredAt, durationSec, variant } =
    value;
  if (!isNonEmptyString(id) || !isOptionId(selectedOptionId) || typeof isCorrect !== 'boolean') {
    return null;
  }
  const parsedKind = parseAttemptKind(kind);
  if (!parsedKind) {
    return null;
  }
  if (!isHintProgress(hintLevelUsed) || !isNonEmptyString(answeredAt)) {
    return null;
  }
  if (durationSec !== undefined && !isCount(durationSec)) {
    return null;
  }
  const durationField = durationSec !== undefined ? { durationSec } : {};
  if (variant === undefined) {
    return {
      id,
      selectedOptionId,
      isCorrect,
      kind: parsedKind,
      hintLevelUsed,
      answeredAt,
      ...durationField,
    };
  }
  const parsedVariant = parseVariantSnapshot(variant, templateId);
  if (!parsedVariant) {
    return null;
  }
  return {
    id,
    selectedOptionId,
    isCorrect,
    kind: parsedKind,
    hintLevelUsed,
    answeredAt,
    ...durationField,
    variant: parsedVariant,
  };
}

function parseCustomQuestionMeta(value: unknown): CustomQuestionMeta | null {
  if (!isPlainObject(value)) {
    return null;
  }
  const {
    sourceLabel,
    stemText,
    imageId,
    myWrongAnswer,
    matchMethod,
    matchConfidence,
    matchedTerms,
  } = value;
  if (typeof sourceLabel !== 'string' || sourceLabel.length > MAX_CUSTOM_SOURCE_LENGTH) {
    return null;
  }
  if (typeof stemText !== 'string' || stemText.length > MAX_CUSTOM_STEM_LENGTH) {
    return null;
  }
  if (imageId !== undefined && (!isNonEmptyString(imageId) || imageId.length > 120)) {
    return null;
  }
  if (stemText.trim().length === 0 && imageId === undefined) {
    return null;
  }
  if (
    myWrongAnswer !== undefined &&
    (typeof myWrongAnswer !== 'string' || myWrongAnswer.length > MAX_CUSTOM_WRONG_ANSWER_LENGTH)
  ) {
    return null;
  }
  if (
    typeof matchMethod !== 'string' ||
    !(MODEL_MATCH_METHODS as readonly string[]).includes(matchMethod)
  ) {
    return null;
  }
  if (
    matchConfidence !== undefined &&
    (typeof matchConfidence !== 'number' ||
      !Number.isFinite(matchConfidence) ||
      matchConfidence < 0 ||
      matchConfidence > 1)
  ) {
    return null;
  }
  let parsedTerms: string[] | undefined;
  if (matchedTerms !== undefined) {
    if (
      !Array.isArray(matchedTerms) ||
      matchedTerms.length > MAX_CUSTOM_MATCHED_TERMS ||
      !matchedTerms.every((term) => isNonEmptyString(term) && term.length <= 40)
    ) {
      return null;
    }
    parsedTerms = matchedTerms as string[];
  }
  return {
    sourceLabel,
    stemText,
    ...(imageId !== undefined ? { imageId } : {}),
    ...(myWrongAnswer !== undefined && myWrongAnswer.length > 0 ? { myWrongAnswer } : {}),
    matchMethod: matchMethod as ModelMatchMethod,
    ...(matchConfidence !== undefined ? { matchConfidence } : {}),
    ...(parsedTerms && parsedTerms.length > 0 ? { matchedTerms: parsedTerms } : {}),
  };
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
    customQuestion,
    selfReportedErrorType,
    note,
    status,
    reviewStage,
    dueAt,
    recurrenceCount,
    attempts,
    hintProgress,
    activeVariant,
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
  let parsedCustom: CustomQuestionMeta | undefined;
  if (customQuestion !== undefined) {
    parsedCustom = parseCustomQuestionMeta(customQuestion) ?? undefined;
    if (!parsedCustom) {
      return null;
    }
    if (originalWrongOptionId !== null) {
      return null;
    }
  } else if (!isOptionId(originalWrongOptionId) || originalWrongOptionId === template.correctOptionId) {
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
  // 第 2 版之前的记录没有快照字段：缺键就继续缺键，不给历史记录补一个空快照。
  let currentVariant: VariantSnapshot | undefined;
  if (activeVariant !== undefined) {
    currentVariant = parseVariantSnapshot(activeVariant, templateId) ?? undefined;
    if (!currentVariant) {
      return null;
    }
  }
  const parsedAttempts: PracticeAttempt[] = [];
  for (const attempt of attempts) {
    const parsed = parseAttempt(attempt, templateId);
    if (!parsed) {
      return null;
    }
    parsedAttempts.push(parsed);
  }

  return {
    id,
    templateId,
    originalWrongOptionId: parsedCustom ? null : (originalWrongOptionId as OptionId),
    ...(parsedCustom ? { customQuestion: parsedCustom } : {}),
    selfReportedErrorType: (selfReportedErrorType as ErrorType | null) ?? null,
    note,
    status,
    reviewStage,
    dueAt: dueAt as string | null,
    recurrenceCount,
    attempts: parsedAttempts,
    hintProgress,
    ...(currentVariant ? { activeVariant: currentVariant } : {}),
    createdAt,
    updatedAt,
  };
}

/**
 * 第 1 版记录没有回测时间：待回测的记录按其更新时间补排第一次回测（1 天后），
 * 其余状态和已有 dueAt 的记录原样保留，不改动题目与尝试历史。
 */
export function migrateLegacyRecord(record: WrongQuestion): WrongQuestion {
  if (record.status !== 'waiting_review' || record.dueAt !== null) {
    return record;
  }
  const base = validTime(record.updatedAt) ?? validTime(record.createdAt);
  if (base === null) {
    return record;
  }
  return { ...record, dueAt: addDays(new Date(base), 1).toISOString() };
}

function validTime(value: string): number | null {
  const time = new Date(value).getTime();
  return Number.isNaN(time) ? null : time;
}

function preserveCorruptData(storage: WebStorageLike, key: string, raw: string): void {
  try {
    storage.setItem(backupKeyFor(key), raw);
    storage.removeItem(key);
  } catch {
    // 备份失败时仍然按空数据启动，不让损坏内容阻塞使用。
  }
}

interface Envelope {
  readonly records: readonly WrongQuestion[];
  readonly skipped: number;
  readonly migrated: boolean;
}

type ReadOutcome =
  | { readonly kind: 'empty' }
  | { readonly kind: 'unreadable' }
  | { readonly kind: 'corrupt'; readonly raw: string }
  | { readonly kind: 'malformed'; readonly raw: string }
  | { readonly kind: 'unknown-version'; readonly raw: string; readonly version: unknown }
  | { readonly kind: 'parsed'; readonly envelope: Envelope };

function readEnvelope(
  storage: WebStorageLike,
  key: string,
  expectedVersion: number,
  migrate: boolean,
): ReadOutcome {
  let raw: string | null;
  try {
    raw = storage.getItem(key);
  } catch {
    return { kind: 'unreadable' };
  }
  if (raw === null) {
    return { kind: 'empty' };
  }

  let parsed: unknown;
  try {
    parsed = JSON.parse(raw);
  } catch {
    return { kind: 'corrupt', raw };
  }
  if (!isPlainObject(parsed) || !Array.isArray(parsed.records)) {
    return { kind: 'malformed', raw };
  }
  if (parsed.version !== expectedVersion) {
    return { kind: 'unknown-version', raw, version: parsed.version };
  }

  const records: WrongQuestion[] = [];
  let skipped = 0;
  for (const item of parsed.records) {
    const record = parseWrongQuestion(item);
    if (record) {
      records.push(migrate ? migrateLegacyRecord(record) : record);
    } else {
      skipped += 1;
    }
  }
  return { kind: 'parsed', envelope: { records, skipped, migrated: migrate } };
}

function failoverMessage(outcome: Exclude<ReadOutcome, { kind: 'empty' | 'parsed' | 'unreadable' }>): string {
  if (outcome.kind === 'corrupt') {
    return '本地存储的记录无法解析，已重置为空记录开始使用（原始内容已备份）。';
  }
  if (outcome.kind === 'malformed') {
    return '本地数据的格式不符合当前版本要求，已忽略这部分数据（原始内容已备份）。';
  }
  return `本地数据由第 ${String(outcome.version)} 版结构写入，与当前版本不一致，已忽略这部分数据（原始内容已备份）。`;
}

function skipNotice(skipped: number): string | null {
  return skipped > 0
    ? `有 ${skipped} 条本地记录无法识别，已跳过，其余记录正常恢复。`
    : null;
}

export function loadWrongQuestions(storage?: WebStorageLike | null): LoadResult {
  const target = resolveStorage(storage);
  if (!target) {
    return {
      records: [],
      problem: '当前浏览器环境不允许使用本地存储，本次操作不会被保存。',
    };
  }

  const primary = readEnvelope(target, STORAGE_KEY, STORAGE_VERSION, false);
  if (primary.kind === 'unreadable') {
    return { records: [], problem: '读取本地存储失败，已按空记录启动。' };
  }
  if (primary.kind === 'parsed') {
    return { records: primary.envelope.records, problem: skipNotice(primary.envelope.skipped) };
  }
  if (primary.kind !== 'empty') {
    preserveCorruptData(target, STORAGE_KEY, primary.raw);
    return { records: [], problem: failoverMessage(primary) };
  }

  const legacy = readEnvelope(target, LEGACY_STORAGE_KEY, LEGACY_STORAGE_VERSION, true);
  if (legacy.kind === 'empty') {
    return { records: [], problem: null };
  }
  if (legacy.kind === 'unreadable') {
    return { records: [], problem: '读取本地存储失败，已按空记录启动。' };
  }
  if (legacy.kind !== 'parsed') {
    preserveCorruptData(target, LEGACY_STORAGE_KEY, legacy.raw);
    return { records: [], problem: failoverMessage(legacy) };
  }

  const { records, skipped } = legacy.envelope;
  // 迁移结果先落盘，写入成功才删除旧键，失败则保持旧数据可用。
  const saved = saveWrongQuestions(records, target);
  if (saved) {
    try {
      target.removeItem(LEGACY_STORAGE_KEY);
      target.removeItem(backupKeyFor(LEGACY_STORAGE_KEY));
    } catch {
      // 删除失败只会留下旧键，下次读取仍优先使用第 2 版数据。
    }
  }
  const migration = saved
    ? `已把第 ${LEGACY_STORAGE_VERSION} 版本地数据迁移为新结构（${records.length} 条记录，待回测的记录按原时间补排了第一次回测）。`
    : `检测到第 ${LEGACY_STORAGE_VERSION} 版本地数据，但写入新结构失败，本次仍按旧数据展示。`;
  const extra = skipNotice(skipped);

  return { records, problem: extra ? `${migration}${extra}` : migration };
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
    for (const key of [STORAGE_KEY, LEGACY_STORAGE_KEY, CORRUPT_BACKUP_KEY]) {
      target.removeItem(key);
      target.removeItem(backupKeyFor(key));
    }
    return true;
  } catch {
    return false;
  }
}
