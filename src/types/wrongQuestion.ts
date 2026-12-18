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

/** 自有错题归类到题模型的方式：手动选择 / 关键词推荐采纳 / 下阶段自动识别。 */
export const MODEL_MATCH_METHODS = ['manual', 'keyword_suggested', 'auto_recognized'] as const;

export type ModelMatchMethod = (typeof MODEL_MATCH_METHODS)[number];

/**
 * 用户自有错题（来自个人试卷/练习册）的原始信息：
 * 通过挂靠到内置题模型复用参数化变式与延迟回测，同时预留匹配元数据给下阶段自动识别引擎。
 */
export interface CustomQuestionMeta {
  /** 题目来源（可选），例如「海淀一模 T7」「五三 P42」。 */
  readonly sourceLabel: string;
  /** 用户输入的题干/关键词，或下阶段 OCR 自动提取的文本。 */
  readonly stemText: string;
  /** 客户端压缩后存放在 IndexedDB 的原图引用 ID（禁止将原图 Base64 写入 localStorage）。 */
  readonly imageId?: string;
  /** 用户当时写错的答案或思路片段（可选）。 */
  readonly myWrongAnswer?: string;
  /** 挂靠题模型的方式。 */
  readonly matchMethod: ModelMatchMethod;
  /** 匹配引擎返回的置信度（0—1，可选）。 */
  readonly matchConfidence?: number;
  /** 命中的特征词或识别依据（可选）。 */
  readonly matchedTerms?: readonly string[];
}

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
  /** 关联的种子题模型 id（T01—T30）。 */
  readonly templateId: string;
  /** 学生当时在内置题模型上选错的选项；用户自有错题为 null。 */
  readonly originalWrongOptionId: OptionId | null;
  /** 用户自有错题信息；内置题库录入的记录无此字段。 */
  readonly customQuestion?: CustomQuestionMeta;
  /** 错因自评确认后的错因；未完成自评时为 null。 */
  readonly selfReportedErrorType: ErrorType | null;
  readonly note: string;
  readonly status: WrongQuestionStatus;
  /** 下一次回测的阶段序号：0=1 天回测，1=3 天回测，2=7 天回测，3=14 天，4=30 天。 */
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
  readonly originalWrongOptionId: OptionId | null;
  readonly note?: string;
  readonly customQuestion?: CustomQuestionMeta;
}

export interface UpdateCustomWrongQuestionInput {
  readonly templateId: string;
  readonly customQuestion: CustomQuestionMeta;
  readonly note?: string;
}

export function isCustomWrongQuestion(record: Pick<WrongQuestion, 'customQuestion'>): boolean {
  return record.customQuestion !== undefined;
}
