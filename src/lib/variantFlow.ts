import { VARIANT_KIND_LABELS } from '../data/labels';
import { findQuestionById } from '../data/questions';
import type { QuestionTemplate } from '../types/question';
import type { AttemptKind, PracticeAttempt, WrongQuestion } from '../types/wrongQuestion';
import type { VariantSnapshot } from '../types/variant';
import { canStartReview } from './reviewSchedule';
import { applyVariant, isVariantSnapshot } from './variants/apply';
import { generateVariant, isVariantTemplateId } from './variants/index';
import { hashSeed, stemSignature, variantSignature } from './variants/primitives';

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

/** 历史已出现过的题面签名：原题题干 + 每次作答冻结的变式，供生成新变式时去重。 */
function historySignatures(record: WrongQuestion, template: QuestionTemplate): Set<string> {
  const signatures = new Set<string>([stemSignature(template.id, template.stem)]);
  for (const attempt of record.attempts) {
    if (attempt.variant) {
      signatures.add(variantSignature(attempt.variant));
    }
  }
  return signatures;
}

/**
 * 开始本轮练习或回测前调用：已有快照就原样返回，保证刷新、重试不换题。
 * 回测只有在到期后才生成快照，未到期时不会提前拿到下一轮题面。
 * 新快照会避开这条记录历史做过的变式与原题题干；组合池做完时优先避开最近一次作答。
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
  const lastVariant = record.attempts[record.attempts.length - 1]?.variant;
  const snapshot = generateVariant(template.id, seed, now, {
    excludeSignatures: historySignatures(record, template),
    recentSignature: lastVariant ? variantSignature(lastVariant) : undefined,
  });
  return { ...record, activeVariant: snapshot };
}

/**
 * 是否允许显式换一道同型新变式：复训答错（含回测答错退回）、上次作答用的是变式，
 * 且当前快照就是上次答错的那道题。换到新题后未作答前按钮隐藏，防止无限连点刷题；
 * 新题再次答错后按钮才重新出现。换题必须由用户主动点击触发。
 */
export function canStartNextVariant(record: WrongQuestion): boolean {
  const lastAttempt = record.attempts[record.attempts.length - 1];
  return (
    record.status === 'needs_practice' &&
    lastAttempt !== undefined &&
    !lastAttempt.isCorrect &&
    lastAttempt.variant !== undefined &&
    record.activeVariant !== undefined &&
    variantSignature(record.activeVariant) === variantSignature(lastAttempt.variant) &&
    isVariantTemplateId(record.templateId)
  );
}

/**
 * 答错后主动换一道避开历史签名的新变式：历史 attempt 的快照原样保留，
 * 提示进度归零（新题面需要重新按级解锁），状态保持待复训。
 * 新快照立即持久化，刷新页面仍是这道新题，不破坏「刷新不换题」原则。
 */
export function startNextVariant(
  record: WrongQuestion,
  template: QuestionTemplate,
  now: Date = new Date(),
): WrongQuestion {
  if (!canStartNextVariant(record)) {
    throw new Error('只有复训答错且本轮使用变式时，才能换一道同型新变式重测。');
  }
  if (template.id !== record.templateId || !isVariantTemplateId(template.id)) {
    throw new Error(`题目 ${record.templateId} 尚未接入变式引擎，无法换新变式。`);
  }
  const lastVariant = record.activeVariant;
  const seed = taskSeed({
    recordId: record.id,
    templateId: template.id,
    taskTag: `reroll-${String(record.attempts.length)}-${String(lastVariant?.seed ?? 0)}`,
    at: now,
  });
  const excludeSignatures = historySignatures(record, template);
  if (record.activeVariant) {
    excludeSignatures.add(variantSignature(record.activeVariant));
  }
  const snapshot = generateVariant(template.id, seed, now, {
    excludeSignatures,
    recentSignature: lastVariant ? variantSignature(lastVariant) : undefined,
  });
  return {
    ...record,
    activeVariant: snapshot,
    hintProgress: 0,
    updatedAt: now.toISOString(),
  };
}

/**
 * 「试练一道变式」弹窗的取题纯函数：避开原题题干与本次弹窗已练过的签名。
 * 不读写任何错题记录，种子由题号、已练数量与时间派生，相同输入必然相同输出。
 * 已练签名集合由调用方在弹窗会话内累积，「换一道」时把当前签名加入后再调用。
 */
export function trialVariant(
  templateId: string,
  practicedSignatures: ReadonlySet<string>,
  now: Date = new Date(),
  recentSignature?: string,
): VariantSnapshot {
  const excludeSignatures = new Set<string>(practicedSignatures);
  const template = findQuestionById(templateId);
  if (template) {
    excludeSignatures.add(stemSignature(templateId, template.stem));
  }
  const seed = hashSeed(`${templateId}|trial|${String(practicedSignatures.size)}|${String(now.getTime())}`);
  return generateVariant(templateId, seed, now, { excludeSignatures, recentSignature });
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
