import { ERROR_TYPE_LABELS, WRONG_QUESTION_STATUS_LABELS } from '../data/labels';
import { findQuestionById } from '../data/questions';
import type { QuestionDiagram } from '../types/diagram';
import type { OptionId, PhysicsModule, QuestionOption } from '../types/question';
import type { WrongQuestion } from '../types/wrongQuestion';
import { isTaskActive } from './variantFlow';
import { applyVariant } from './variants/apply';

export type PrintHandoutMode = 'quiz' | 'review';

export interface PrintHandoutItem {
  readonly recordId: string;
  readonly templateId: string;
  readonly module: PhysicsModule;
  readonly title: string;
  readonly knowledgePoint: string;
  readonly statusLabel: string;
  readonly errorTypeLabel: string;
  readonly recurrenceCount: number;
  readonly note: string;
  readonly originalWrongOptionId: OptionId | null;
  readonly customSourceLabel?: string;
  readonly customStemText?: string;
  readonly isVariant: boolean;
  readonly variantSeed: number | null;
  readonly stem: string;
  readonly diagram?: QuestionDiagram;
  readonly options: readonly QuestionOption[];
  readonly correctOptionId: OptionId;
  readonly typicalErrorNote: string;
  readonly solutionSteps: readonly string[];
}

/**
 * 组装 A4 考前打印讲义数据：
 * - 若当前任务活跃且有变式快照，使用本轮变式题面；
 * - 否则若最近一次作答使用了变式，使用最近一次作答快照；
 * - 其余情况使用题库原题模型。
 */
export function buildPrintHandoutItems(
  records: readonly WrongQuestion[],
  now: Date = new Date(),
): readonly PrintHandoutItem[] {
  const items: PrintHandoutItem[] = [];

  for (const record of records) {
    const template = findQuestionById(record.templateId);
    if (!template) {
      continue;
    }

    const active = isTaskActive(record, now);
    const lastAttempt = record.attempts[record.attempts.length - 1];
    const snapshot = active ? record.activeVariant : lastAttempt?.variant;
    const view = snapshot ? applyVariant(template, snapshot) : template;

    items.push({
      recordId: record.id,
      templateId: template.id,
      module: template.module,
      title: template.title,
      knowledgePoint: template.knowledgePoint,
      statusLabel: WRONG_QUESTION_STATUS_LABELS[record.status],
      errorTypeLabel: record.selfReportedErrorType
        ? ERROR_TYPE_LABELS[record.selfReportedErrorType]
        : '尚未定位',
      recurrenceCount: record.recurrenceCount,
      note: record.note,
      originalWrongOptionId: record.originalWrongOptionId,
      ...(record.customQuestion
        ? {
            customSourceLabel: record.customQuestion.sourceLabel,
            customStemText: record.customQuestion.stemText,
          }
        : {}),
      isVariant: snapshot !== undefined,
      variantSeed: snapshot?.seed ?? null,
      stem: view.stem,
      ...(view.diagram ? { diagram: view.diagram } : {}),
      options: view.options,
      correctOptionId: view.correctOptionId,
      typicalErrorNote: view.typicalErrorNote,
      solutionSteps: view.solutionSteps,
    });
  }

  return items;
}
