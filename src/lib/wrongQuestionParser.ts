/**
 * 错题记录的结构校验与解析：只接受与当前类型完全一致的数据，供本地存储与备份恢复共用。
 */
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

export function isPlainObject(value: unknown): value is Record<string, unknown> {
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
