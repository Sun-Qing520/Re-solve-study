import { findQuestionById } from '../data/questions';
import { ERROR_TYPES, OPTION_IDS } from '../types/question';
import type { ErrorType, OptionId, QuestionTemplate } from '../types/question';
import { MAX_HINT_LEVEL } from '../types/wrongQuestion';
import type {
  HintProgress,
  NewWrongQuestionInput,
  PracticeAttempt,
  WrongQuestion,
} from '../types/wrongQuestion';

/** 当次复训通过后唯一允许展示的文案：不能宣称已掌握。 */
export const PRACTICE_PASS_NOTICE = '当次复训通过，等待后续回测';

let idCounter = 0;

function defaultIdFactory(): string {
  idCounter += 1;
  return `wq-${Date.now().toString(36)}-${idCounter.toString(36)}`;
}

function isOptionId(value: OptionId): boolean {
  return (OPTION_IDS as readonly string[]).includes(value);
}

function isErrorType(value: ErrorType): boolean {
  return (ERROR_TYPES as readonly string[]).includes(value);
}

/**
 * 录入校验：返回可直接展示给用户的中文反馈，空数组表示通过。
 * 核心规则是不允许把正确选项当成当时的错误选项。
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
  return {
    id: idFactory(),
    templateId: input.templateId,
    originalWrongOptionId: input.originalWrongOptionId,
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

export function recordAttempt(
  record: WrongQuestion,
  selectedOptionId: OptionId,
  now: Date = new Date(),
  idFactory: () => string = defaultIdFactory,
  question?: QuestionTemplate,
): WrongQuestion {
  if (record.status === 'needs_diagnosis') {
    throw new Error('这道错题还需要先完成错因自评。');
  }
  if (record.status !== 'needs_practice') {
    throw new Error('本轮复训已通过，无需重复提交。');
  }
  if (!isOptionId(selectedOptionId)) {
    throw new Error('请先选择一个选项再提交。');
  }
  const template = question ?? findQuestionById(record.templateId);
  if (!template) {
    throw new Error(`题目 ${record.templateId} 已不在题库中，无法判分。`);
  }
  const isCorrect = isOptionCorrect(template, selectedOptionId);
  const attempt: PracticeAttempt = {
    id: idFactory(),
    selectedOptionId,
    isCorrect,
    hintLevelUsed: record.hintProgress,
    answeredAt: now.toISOString(),
  };
  const nextHintProgress: HintProgress = isCorrect
    ? record.hintProgress
    : (Math.min(Math.max(record.hintProgress, 1), MAX_HINT_LEVEL) as HintProgress);
  return {
    ...record,
    status: isCorrect ? 'waiting_review' : 'needs_practice',
    attempts: [...record.attempts, attempt],
    hintProgress: nextHintProgress,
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
