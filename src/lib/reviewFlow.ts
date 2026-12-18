import { findQuestionById } from '../data/questions';
import { ERROR_TYPES, OPTION_IDS } from '../types/question';
import type { ErrorType, OptionId, QuestionTemplate } from '../types/question';
import { MAX_HINT_LEVEL, MODEL_MATCH_METHODS } from '../types/wrongQuestion';
import type {
  AttemptKind,
  CustomQuestionMeta,
  HintProgress,
  NewWrongQuestionInput,
  PracticeAttempt,
  UpdateCustomWrongQuestionInput,
  WrongQuestion,
} from '../types/wrongQuestion';
import { isReviewDue, reviewDueAt, REVIEW_INTERVAL_DAYS } from './reviewSchedule';
import { normalizeDurationSec } from './solveTimer';
import { applyVariant } from './variants/apply';
import type { VariantSnapshot } from '../types/variant';

/** 本轮实际使用的题面：有变式快照就按快照，没有就按题库原题。 */
function taskView(record: WrongQuestion, template: QuestionTemplate): QuestionTemplate {
  return record.activeVariant ? applyVariant(template, record.activeVariant) : template;
}

/** 当次复训通过后唯一允许展示的文案：不能宣称已掌握。 */
export const PRACTICE_PASS_NOTICE = '当次复训通过，等待后续回测';

let idCounter = 0;

function defaultIdFactory(): string {
  idCounter += 1;
  return `wq-${Date.now().toString(36)}-${idCounter.toString(36)}`;
}

export const MAX_CUSTOM_SOURCE_LENGTH = 80;
export const MAX_CUSTOM_STEM_LENGTH = 2000;
export const MAX_CUSTOM_WRONG_ANSWER_LENGTH = 200;
export const MAX_CUSTOM_MATCHED_TERMS = 12;

function isOptionId(value: OptionId | null): value is OptionId {
  return value !== null && (OPTION_IDS as readonly string[]).includes(value);
}

function isErrorType(value: ErrorType): boolean {
  return (ERROR_TYPES as readonly string[]).includes(value);
}

function normalizeCustomQuestion(custom: CustomQuestionMeta): CustomQuestionMeta {
  const sourceLabel = custom.sourceLabel.trim();
  const stemText = custom.stemText.trim();
  const imageId = custom.imageId?.trim() || undefined;
  const myWrongAnswer = custom.myWrongAnswer?.trim() || undefined;
  const matchedTerms = custom.matchedTerms
    ?.map((term) => term.trim())
    .filter((term) => term.length > 0)
    .slice(0, MAX_CUSTOM_MATCHED_TERMS);
  return {
    sourceLabel,
    stemText,
    ...(imageId ? { imageId } : {}),
    ...(myWrongAnswer ? { myWrongAnswer } : {}),
    matchMethod: custom.matchMethod,
    ...(custom.matchConfidence !== undefined
      ? { matchConfidence: Math.round(custom.matchConfidence * 1000) / 1000 }
      : {}),
    ...(matchedTerms && matchedTerms.length > 0 ? { matchedTerms } : {}),
  };
}

/**
 * 录入校验：返回可直接展示给用户的中文反馈，空数组表示通过。
 * - 内置题库录入：不允许把正确选项当成当时的错误选项；
 * - 用户自有错题录入：至少填写题干/关键词或上传一张原图，且 originalWrongOptionId 置为 null。
 */
export function validateNewWrongQuestion(
  input: NewWrongQuestionInput,
  question: QuestionTemplate | undefined,
): string[] {
  if (!question) {
    return [`题目 ${input.templateId} 不在当前题库中，请从题模型库重新选择。`];
  }
  if (question.id !== input.templateId) {
    return ['题目信息已失效，请重新选择题型。'];
  }
  if (input.customQuestion) {
    const custom = input.customQuestion;
    const problems: string[] = [];
    if (input.originalWrongOptionId !== null) {
      problems.push('自有错题不需要绑定内置题目的错误选项。');
    }
    const source = custom.sourceLabel.trim();
    const stem = custom.stemText.trim();
    const imageId = custom.imageId?.trim() ?? '';
    const wrongAns = custom.myWrongAnswer?.trim() ?? '';
    if (!stem && !imageId) {
      problems.push('请至少填写原题题干/关键词，或上传一张错题图片。');
    }
    if (source.length > MAX_CUSTOM_SOURCE_LENGTH) {
      problems.push(`题目来源不能超过 ${MAX_CUSTOM_SOURCE_LENGTH} 字。`);
    }
    if (stem.length > MAX_CUSTOM_STEM_LENGTH) {
      problems.push(`原题内容不能超过 ${MAX_CUSTOM_STEM_LENGTH} 字。`);
    }
    if (wrongAns.length > MAX_CUSTOM_WRONG_ANSWER_LENGTH) {
      problems.push(`当时错解记录不能超过 ${MAX_CUSTOM_WRONG_ANSWER_LENGTH} 字。`);
    }
    if (!(MODEL_MATCH_METHODS as readonly string[]).includes(custom.matchMethod)) {
      problems.push('题型匹配方式无效，请重新选择归类模型。');
    }
    if (
      custom.matchConfidence !== undefined &&
      (!Number.isFinite(custom.matchConfidence) ||
        custom.matchConfidence < 0 ||
        custom.matchConfidence > 1)
    ) {
      problems.push('题型匹配置信度超出有效范围。');
    }
    const trimmedNote = input.note?.trim() ?? '';
    if (trimmedNote.length > MAX_NOTE_LENGTH) {
      problems.push(`复盘笔记不能超过 ${MAX_NOTE_LENGTH} 字（当前 ${trimmedNote.length} 字）。`);
    }
    return problems;
  }
  if (!isOptionId(input.originalWrongOptionId)) {
    return ['请选择一个选项。'];
  }
  if (input.originalWrongOptionId === question.correctOptionId) {
    return [
      `正确选项 ${question.correctOptionId} 不能作为“当时的错误选项”，请选择你真正选错的选项。`,
    ];
  }
  return [];
}

export function createWrongQuestion(
  input: NewWrongQuestionInput,
  question: QuestionTemplate | undefined,
  now: Date = new Date(),
  idFactory: () => string = defaultIdFactory,
): WrongQuestion {
  const problems = validateNewWrongQuestion(input, question);
  if (problems.length > 0) {
    throw new Error(problems.join('；'));
  }
  const stamp = now.toISOString();
  const normalizedCustom = input.customQuestion
    ? normalizeCustomQuestion(input.customQuestion)
    : undefined;
  return {
    id: idFactory(),
    templateId: input.templateId,
    originalWrongOptionId: normalizedCustom ? null : input.originalWrongOptionId,
    ...(normalizedCustom ? { customQuestion: normalizedCustom } : {}),
    selfReportedErrorType: null,
    note: input.note?.trim() ?? '',
    status: 'needs_diagnosis',
    reviewStage: 0,
    dueAt: null,
    recurrenceCount: 0,
    attempts: [],
    hintProgress: 0,
    createdAt: stamp,
    updatedAt: stamp,
  };
}

export function updateDiagnosis(
  record: WrongQuestion,
  errorType: ErrorType,
  now: Date = new Date(),
): WrongQuestion {
  if (!isErrorType(errorType)) {
    throw new Error(`未知的错因类型：${errorType}`);
  }
  if (record.status !== 'needs_diagnosis' && record.status !== 'needs_practice') {
    throw new Error(`当前状态（${record.status}）不允许修改错因自评结果。`);
  }
  return {
    ...record,
    selfReportedErrorType: errorType,
    status: 'needs_practice',
    updatedAt: now.toISOString(),
  };
}

export function isOptionCorrect(question: QuestionTemplate, optionId: OptionId): boolean {
  return optionId === question.correctOptionId;
}

export function canEnterPractice(record: WrongQuestion): boolean {
  return record.status === 'needs_practice';
}

interface JudgedAttempt {
  readonly attempt: PracticeAttempt;
  readonly isCorrect: boolean;
}

/** 判分并生成一条尝试记录：回测不提供提示，因此 hintLevelUsed 恒为 0。 */
function judgeAttempt(
  record: WrongQuestion,
  selectedOptionId: OptionId,
  now: Date,
  idFactory: () => string,
  question: QuestionTemplate | undefined,
  kind: AttemptKind,
  durationSec?: number,
): JudgedAttempt {
  if (!isOptionId(selectedOptionId)) {
    throw new Error('请先选择一个选项再提交。');
  }
  const template = question ?? findQuestionById(record.templateId);
  if (!template) {
    throw new Error(`题目 ${record.templateId} 已不在题库中，无法判分。`);
  }
  const isCorrect = isOptionCorrect(taskView(record, template), selectedOptionId);
  return {
    isCorrect,
    attempt: {
      id: idFactory(),
      selectedOptionId,
      isCorrect,
      kind,
      hintLevelUsed: kind === 'review' ? 0 : record.hintProgress,
      answeredAt: now.toISOString(),
      ...(durationSec !== undefined ? { durationSec: normalizeDurationSec(durationSec) } : {}),
      ...(record.activeVariant ? { variant: record.activeVariant } : {}),
    },
  };
}

/**
 * 原题校正练习：答对转入待回测并安排 1 天后的第一次回测，答错留在待复训并解锁一级提示。
 * 提示进度在答对后归零，回测与下一轮复训都需要重新解锁。
 * 变式快照在答错后保留（默认重试仍是同一道题，显式换新变式走 variantFlow.startNextVariant），
 * 答对后清空，下一轮任务另取新变式。
 */
export function recordAttempt(
  record: WrongQuestion,
  selectedOptionId: OptionId,
  now: Date = new Date(),
  idFactory: () => string = defaultIdFactory,
  question?: QuestionTemplate,
  durationSec?: number,
): WrongQuestion {
  if (record.status === 'needs_diagnosis') {
    throw new Error('这道错题还需要先完成错因自评。');
  }
  if (record.status !== 'needs_practice') {
    throw new Error('本轮复训已通过，无需重复提交。');
  }
  const { attempt, isCorrect } = judgeAttempt(
    record,
    selectedOptionId,
    now,
    idFactory,
    question,
    'practice',
    durationSec,
  );
  const nextHintProgress: HintProgress = isCorrect
    ? 0
    : (Math.min(Math.max(record.hintProgress, 1), MAX_HINT_LEVEL) as HintProgress);
  return {
    ...record,
    status: isCorrect ? 'waiting_review' : 'needs_practice',
    reviewStage: isCorrect ? 0 : record.reviewStage,
    dueAt: isCorrect ? reviewDueAt(0, now) : null,
    attempts: [...record.attempts, attempt],
    hintProgress: nextHintProgress,
    activeVariant: isCorrect ? undefined : record.activeVariant,
    updatedAt: now.toISOString(),
  };
}

/**
 * 延迟回测：按 1、3、7 天推进 reviewStage，第三次通过进入已掌握；
 * 任意阶段答错都退回待复训、重置阶段并累计复发次数，历史尝试全部保留。
 * 答错时保留当前快照，默认重新复训仍是同一道题（可显式换新变式）；通过后清空，下一轮任务到期另取变式。
 */
export function recordReviewAttempt(
  record: WrongQuestion,
  selectedOptionId: OptionId,
  now: Date = new Date(),
  idFactory: () => string = defaultIdFactory,
  question?: QuestionTemplate,
  durationSec?: number,
): WrongQuestion {
  if (record.status !== 'waiting_review') {
    throw new Error('这条记录当前不在「待回测」状态，不能提交回测答案。');
  }
  if (!isReviewDue(record, now)) {
    throw new Error('回测尚未到期，请等到安排的回测时间再来。');
  }
  const { attempt, isCorrect } = judgeAttempt(
    record,
    selectedOptionId,
    now,
    idFactory,
    question,
    'review',
    durationSec,
  );
  const attempts = [...record.attempts, attempt];
  if (!isCorrect) {
    return {
      ...record,
      status: 'needs_practice',
      reviewStage: 0,
      dueAt: null,
      recurrenceCount: record.recurrenceCount + 1,
      attempts,
      hintProgress: 0,
      updatedAt: now.toISOString(),
    };
  }
  const nextStage = record.reviewStage + 1;
  const isFinalReview: boolean = REVIEW_INTERVAL_DAYS[nextStage] === undefined;
  if (isFinalReview) {
    return {
      ...record,
      status: 'mastered',
      dueAt: null,
      attempts,
      hintProgress: 0,
      activeVariant: undefined,
      updatedAt: now.toISOString(),
    };
  }
  return {
    ...record,
    status: 'waiting_review',
    reviewStage: nextStage,
    dueAt: reviewDueAt(nextStage, now),
    attempts,
    hintProgress: 0,
    activeVariant: undefined,
    updatedAt: now.toISOString(),
  };
}

export function canUnlockNextHint(record: WrongQuestion): boolean {
  return (
    record.status === 'needs_practice' &&
    record.attempts.length > 0 &&
    record.hintProgress < MAX_HINT_LEVEL
  );
}

export function unlockNextHintLevel(record: WrongQuestion, now: Date = new Date()): WrongQuestion {
  if (!canUnlockNextHint(record)) {
    return record;
  }
  return {
    ...record,
    hintProgress: (record.hintProgress + 1) as HintProgress,
    updatedAt: now.toISOString(),
  };
}

export function practicePassedNotice(record: WrongQuestion): string | null {
  return record.status === 'waiting_review' ? PRACTICE_PASS_NOTICE : null;
}

/** 复盘笔记最大长度限制（字符数）。 */
export const MAX_NOTE_LENGTH = 500;

/**
 * 更新错题复盘笔记/防坑口诀：
 * 允许在任意状态下补充、修改或清空个人笔记，不影响错题状态与回测排期。
 */
export function updateRecordNote(
  record: WrongQuestion,
  note: string,
  now: Date = new Date(),
): WrongQuestion {
  const normalized = note.trim();
  if (normalized.length > MAX_NOTE_LENGTH) {
    throw new Error(`复盘笔记不能超过 ${MAX_NOTE_LENGTH} 字（当前 ${normalized.length} 字）。`);
  }
  if (normalized === record.note) {
    return record;
  }
  return {
    ...record,
    note: normalized,
    updatedAt: now.toISOString(),
  };
}

/**
 * 更新自有错题的原题内容、图片、备注或重新改挂到另一题模型：
 * - 若仍挂靠同一题模型：完整保留错因定位、复训/回测进度、变式快照与尝试历史；
 * - 若改挂到新题模型：清空旧模型的变式快照与作答记录并重置回 needs_diagnosis，
 *   确保本地存储校验（快照 templateId 必须与记录一致）与物理复训闭环始终自洽。
 */
export function updateCustomWrongQuestion(
  record: WrongQuestion,
  input: UpdateCustomWrongQuestionInput,
  nextQuestion: QuestionTemplate | undefined,
  now: Date = new Date(),
): WrongQuestion {
  if (!record.customQuestion) {
    throw new Error('仅用户自有错题支持修改原题内容或重新改挂题模型。');
  }
  const normalizedNote = input.note !== undefined ? input.note.trim() : record.note;
  const problems = validateNewWrongQuestion(
    {
      templateId: input.templateId,
      originalWrongOptionId: null,
      note: normalizedNote,
      customQuestion: input.customQuestion,
    },
    nextQuestion,
  );
  if (problems.length > 0) {
    throw new Error(problems.join('；'));
  }

  const normalizedCustom = normalizeCustomQuestion(input.customQuestion);
  const stamp = now.toISOString();
  const templateChanged = input.templateId !== record.templateId;

  if (!templateChanged) {
    return {
      ...record,
      customQuestion: normalizedCustom,
      note: normalizedNote,
      updatedAt: stamp,
    };
  }

  return {
    ...record,
    templateId: input.templateId,
    originalWrongOptionId: null,
    customQuestion: normalizedCustom,
    selfReportedErrorType: null,
    note: normalizedNote,
    status: 'needs_diagnosis',
    reviewStage: 0,
    dueAt: null,
    recurrenceCount: 0,
    attempts: [],
    hintProgress: 0,
    activeVariant: undefined,
    updatedAt: stamp,
  };
}

/**
 * 已掌握错题的自测答错后，经用户明确确认重新加入待复训：
 * 状态转回 needs_practice、reviewStage 归零、dueAt 清空、提示进度归零，
 * 锁定这道答错的变式快照作为下一轮复训题面，历史尝试完整保留、复发次数不变。
 * 仅允许从 mastered 状态调用，且快照必须属于同一题模型。
 */
export function reopenMasteredRecord(
  record: WrongQuestion,
  variant: VariantSnapshot,
  now: Date = new Date(),
): WrongQuestion {
  if (record.status !== 'mastered') {
    throw new Error('只有「已掌握」的错题才能重新加入待复训。');
  }
  if (variant.templateId !== record.templateId) {
    throw new Error('变式快照与错题题模型不一致，无法重新加入待复训。');
  }
  return {
    ...record,
    status: 'needs_practice',
    reviewStage: 0,
    dueAt: null,
    hintProgress: 0,
    activeVariant: variant,
    updatedAt: now.toISOString(),
  };
}
