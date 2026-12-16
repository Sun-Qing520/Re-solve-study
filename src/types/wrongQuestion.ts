import type { ErrorType, OptionId } from './question';
import type { VariantSnapshot } from './variant';

/**
 * 个人错题记录的状态流转：
 * needs_diagnosis → needs_practice → waiting_review → mastered
 * waiting_review 内部按 reviewStage 0/1/2 依次进行 1、3、7 天回测，第三次通过后才进入 mastered。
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

/** 答题类型：原题校正练习与延迟回测共用同一套题面，但调度规则不同。 */
export const ATTEMPT_KINDS = ['practice', 'review'] as const;

export type AttemptKind = (typeof ATTEMPT_KINDS)[number];

/** 阶段 2 的本地数据没有 kind 字段，迁移时按复训处理。 */
export const LEGACY_ATTEMPT_KIND: AttemptKind = 'practice';

export interface PracticeAttempt {
  readonly id: string;
  /** 本次提交所选的选项。 */
  readonly selectedOptionId: OptionId;
  readonly isCorrect: boolean;
  /** practice 为原题校正练习，review 为延迟回测。 */
  readonly kind: AttemptKind;
  /** 提交这一刻已解锁的最高提示级别；回测不提供提示，恒为 0。 */
  readonly hintLevelUsed: HintProgress;
  /** ISO 时间戳。 */
  readonly answeredAt: string;
  /** 本次作答耗时（秒），旧记录或未计时提交时没有该字段。 */
  readonly durationSec?: number;
  /** 本次作答实际使用的变式快照；按原题作答时没有该字段。 */
  readonly variant?: VariantSnapshot;
}

export interface WrongQuestion {
  readonly id: string;
  /** 关联的种子题模型 id（T01—T24）。 */
  readonly templateId: string;
  /** 学生当时选错的选项。 */
  readonly originalWrongOptionId: OptionId;
  /** 错因自评确认后的错因；未完成自评时为 null。 */
  readonly selfReportedErrorType: ErrorType | null;
  readonly note: string;
  readonly status: WrongQuestionStatus;
  /** 下一次回测的阶段序号：0=1 天回测，1=3 天回测，2=7 天回测。 */
  readonly reviewStage: number;
  /** 下次回测时间（ISO）；待定位、待复训和已掌握时为 null。 */
  readonly dueAt: string | null;
  /** 回测答错后重新进入复训的次数。 */
  readonly recurrenceCount: number;
  readonly attempts: readonly PracticeAttempt[];
  /** 当前这一轮练习已解锁的提示级别，复训通过或回测结束后归零。 */
  readonly hintProgress: HintProgress;
  /** 当前任务使用的变式快照；未接入变式的题、还没开始任务和已完成任务的记录都没有该字段。 */
  readonly activeVariant?: VariantSnapshot;
  readonly createdAt: string;
  readonly updatedAt: string;
}

export interface NewWrongQuestionInput {
  readonly templateId: string;
  readonly originalWrongOptionId: OptionId;
  readonly note?: string;
}
