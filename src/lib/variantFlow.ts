import { VARIANT_KIND_LABELS } from '../data/labels';
import type { QuestionTemplate } from '../types/question';
import type { AttemptKind, PracticeAttempt, WrongQuestion } from '../types/wrongQuestion';
import type { VariantSnapshot } from '../types/variant';
import { canStartReview } from './reviewSchedule';
import { applyVariant, isVariantSnapshot } from './variants/apply';
import { generateVariant, isVariantTemplateId } from './variants/index';
import { hashSeed } from './variants/primitives';

/**
 * 变式与答题流程的衔接层：决定什么时候生成快照、题目该按哪份题面判分。
 * 状态流转与 1、3、7 天调度仍由 reviewFlow 负责，这一层不碰排期规则。
 */

export interface TaskSeedInput {
  readonly recordId: string;
  readonly templateId: string;
  /** 同一条记录内区分不同任务的标识，如「状态-已作答次数」。 */
  readonly taskTag: string;
  readonly at: Date;
}

/** 由任务标识派生种子，使同一任务的快照可复现，不同任务的快照互不相同。 */
export function taskSeed(input: TaskSeedInput): number {
  return hashSeed(
    `${input.recordId}|${input.templateId}|${input.taskTag}|${String(input.at.getTime())}`,
  );
}

/** 当前任务是否已经锁定一份变式快照。 */
export function hasTaskVariant(record: WrongQuestion): boolean {
  return isVariantSnapshot(record.activeVariant);
}

/** 当前任务是否已经开始：待复训立即可做；待回测必须到期才算开始。 */
export function isTaskActive(record: WrongQuestion, now: Date = new Date()): boolean {
  return record.status === 'needs_practice' || canStartReview(record, now);
}

/**
 * 开始本轮练习或回测前调用：已有快照就原样返回，保证刷新、重试不换题。
 * 回测只有在到期后才生成快照，未到期时不会提前拿到下一轮题面。
 * 未接入变式的题、待定位与已掌握的记录同样原样返回，因此不会干扰原题流程。
 */
export function ensureTaskVariant(
  record: WrongQuestion,
  template: QuestionTemplate,
  now: Date = new Date(),
): WrongQuestion {
  if (record.activeVariant) {
    return record;
  }
  if (!isTaskActive(record, now)) {
    return record;
  }
  if (template.id !== record.templateId || !isVariantTemplateId(template.id)) {
    return record;
  }
  const seed = taskSeed({
    recordId: record.id,
    templateId: template.id,
    taskTag: `${record.status}-${String(record.attempts.length)}`,
    at: now,
  });
  return { ...record, activeVariant: generateVariant(template.id, seed, now) };
}

/** 题目当前该用的快照：优先本轮任务，其次退回最近一次作答记录里冻结的快照。 */
export function activeSnapshot(record: WrongQuestion): VariantSnapshot | undefined {
  if (record.activeVariant) {
    return record.activeVariant;
  }
  for (let index = record.attempts.length - 1; index >= 0; index -= 1) {
    const variant = record.attempts[index]?.variant;
    if (variant) {
      return variant;
    }
  }
  return undefined;
}

/** 练习、回测、详情与学习记录统一的取题入口：有快照按快照，没快照按原题。 */
export function taskQuestionView(
  record: WrongQuestion,
  template: QuestionTemplate,
): QuestionTemplate {
  return record.activeVariant ? applyVariant(template, record.activeVariant) : template;
}

/**
 * 展示某一次作答的答案与解析时，一律用那次作答冻结的快照；
 * 没有快照的作答就是题库原题，不会因后续新生成的快照而改写。
 */
export function attemptQuestionView(
  attempt: PracticeAttempt,
  template: QuestionTemplate,
): QuestionTemplate {
  return attempt.variant ? applyVariant(template, attempt.variant) : template;
}

/**
 * 练习页展示的题面：进行中的任务按当前快照，否则按最近一次作答冻结的题面，
 * 两者都没有时按题库原题。未开始的回测即使残留旧版提前生成的快照也不展示。
 */
export function displayQuestionView(
  record: WrongQuestion,
  template: QuestionTemplate,
  now: Date = new Date(),
): QuestionTemplate {
  if (record.activeVariant && isTaskActive(record, now)) {
    return applyVariant(template, record.activeVariant);
  }
  const lastAttempt = record.attempts[record.attempts.length - 1];
  if (lastAttempt?.variant) {
    return applyVariant(template, lastAttempt.variant);
  }
  return template;
}

/** 界面标注：区分参数化变式、条件组合变式与尚未接入变式的原题。 */
export function variantModeLabel(
  snapshot: VariantSnapshot | null | undefined,
  kind: AttemptKind,
): string {
  if (snapshot) {
    return VARIANT_KIND_LABELS[snapshot.kind];
  }
  return kind === 'practice' ? '原题校正' : '原题回测';
}
