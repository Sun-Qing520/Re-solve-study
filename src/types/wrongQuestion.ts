import type { ErrorType, OptionId } from './question';

/**
 * 个人错题记录的状态流转（阶段 2 实际使用的部分）：
 * needs_diagnosis → needs_practice → waiting_review → mastered
 * mastered 由第三阶段的延迟回测达成，阶段 2 不会写入该状态。
 */
export const WRONG_QUESTION_STATUSES = [
  'needs_diagnosis',
  'needs_practice',
  'waiting_review',
  'mastered',
] as const;

export type WrongQuestionStatus = (typeof WRONG_QUESTION_STATUSES)[number];

/**
 * 复训过程中的提示解锁进度：
 * 0 表示尚未解锁任何提示（提交答案前必须为 0），1—3 对应题库三级提示。
 */
export type HintProgress = 0 | 1 | 2 | 3;

export const MAX_HINT_LEVEL = 3;

export interface PracticeAttempt {
  readonly id: string;
  /** 本次提交所选的选项。 */
  readonly selectedOptionId: OptionId;
  readonly isCorrect: boolean;
  /** 提交这一刻已解锁的最高提示级别，用于事后判断是否依赖了提示。 */
  readonly hintLevelUsed: HintProgress;
  /** ISO 时间戳。 */
  readonly answeredAt: string;
}

export interface WrongQuestion {
  readonly id: string;
  /** 关联的种子题模型 id（T01—T12）。 */
  readonly templateId: string;
  /** 学生当时选错的选项。 */
  readonly originalWrongOptionId: OptionId;
  /** 错因自评确认后的错因；未完成自评时为 null。 */
  readonly selfReportedErrorType: ErrorType | null;
  readonly note: string;
  readonly status: WrongQuestionStatus;
  /** 回测阶段序号，0 表示尚未进入延迟回测；本阶段不推进。 */
  readonly reviewStage: number;
  /** 下次回测时间；本阶段交由第三阶段调度，保持 null。 */
  readonly dueAt: string | null;
  /** 回测答错后重新进入复训的次数；阶段 2 不累加。 */
  readonly recurrenceCount: number;
  readonly attempts: readonly PracticeAttempt[];
  /** 当前这一轮练习已解锁的提示级别，刷新后需要恢复。 */
  readonly hintProgress: HintProgress;
  readonly createdAt: string;
  readonly updatedAt: string;
}

export interface NewWrongQuestionInput {
  readonly templateId: string;
  readonly originalWrongOptionId: OptionId;
  readonly note?: string;
}
