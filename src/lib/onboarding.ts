import { findQuestionById } from '../data/questions';
import type { QuestionTemplate } from '../types/question';
import type { WrongQuestion, WrongQuestionStatus } from '../types/wrongQuestion';
import { bucketByDue } from './reviewSchedule';
import { countByStatus } from './reviewStats';

export type ActionableKind =
  | 'overdue_review'
  | 'due_review'
  | 'needs_practice'
  | 'needs_diagnosis';

export interface ActionableTask {
  readonly record: WrongQuestion;
  readonly question: QuestionTemplate;
  readonly kind: ActionableKind;
  readonly kindLabel: string;
  readonly actionLabel: string;
  readonly ctaLabel: string;
  readonly detail: string;
  readonly to: string;
  readonly overdue: boolean;
}

export interface StarterQuestionItem {
  readonly question: QuestionTemplate;
  readonly trapSummary: string;
}

export interface NavBadgeCounts {
  readonly todayActionable: number;
  readonly todayDueReviews: number;
  readonly todayOverdue: number;
  readonly wrongTotal: number;
  readonly masteredCount: number;
}

export interface WorkflowStageItem {
  readonly step: 1 | 2 | 3 | 4;
  readonly status: WrongQuestionStatus;
  readonly label: string;
  readonly shortHint: string;
  readonly count: number;
  readonly to: string;
  readonly urgent: boolean;
}

const STARTER_SPECS: readonly { readonly id: string; readonly trapSummary: string }[] = [
  { id: 'T02', trapSummary: '易忘先算停车时间，直接把总时间代进位移公式' },
  { id: 'T03', trapSummary: '易漏算斜向拉力的竖直分力，误把支持力写成 mg' },
  { id: 'T08', trapSummary: '易把正电荷结论套到负电荷上，判断反电势高低' },
];

/**
 * 为首次访问者挑选 3 道代表性高频错题（均含专门的典型误选诊断规则），
 * 方便在首页直接试练或录入第一条错题，不必先在题库里盲找。
 */
export function featuredStarterQuestions(
  bank: readonly QuestionTemplate[],
): readonly StarterQuestionItem[] {
  const byId = new Map(bank.map((question) => [question.id, question]));
  const picked: StarterQuestionItem[] = [];
  for (const spec of STARTER_SPECS) {
    const question = byId.get(spec.id);
    if (question) {
      picked.push({ question, trapSummary: spec.trapSummary });
    }
  }
  return picked;
}

function formatDueCompact(iso: string | null): string {
  if (!iso) {
    return '未排期';
  }
  const date = new Date(iso);
  return Number.isNaN(date.getTime()) ? iso : date.toLocaleString('zh-CN', { hour12: false });
}

/**
 * 按处理优先级排列当前所有可执行任务：
 * 逾期回测 > 今日到期回测 > 待复训 > 待定位。
 */
export function listActionableTasks(
  records: readonly WrongQuestion[],
  now: Date,
): readonly ActionableTask[] {
  const due = bucketByDue(records, now);
  const overdueIds = new Set(due.overdue.map((item) => item.id));
  const tasks: ActionableTask[] = [];

  for (const record of due.actionable) {
    const question = findQuestionById(record.templateId);
    if (!question) {
      continue;
    }
    const overdue = overdueIds.has(record.id);
    const stageNo = record.reviewStage + 1;
    tasks.push({
      record,
      question,
      kind: overdue ? 'overdue_review' : 'due_review',
      kindLabel: `第 ${stageNo} 次回测`,
      actionLabel: '开始回测',
      ctaLabel: `开始第 ${stageNo} 次回测`,
      detail: `到期时间 ${formatDueCompact(record.dueAt)}${overdue ? '，逾期不会自动跳过' : ''}`,
      to: `/practice/${record.id}`,
      overdue,
    });
  }

  const practiceList = records
    .filter((record) => record.status === 'needs_practice')
    .sort((a, b) => b.updatedAt.localeCompare(a.updatedAt));
  for (const record of practiceList) {
    const question = findQuestionById(record.templateId);
    if (!question) {
      continue;
    }
    tasks.push({
      record,
      question,
      kind: 'needs_practice',
      kindLabel: '待复训',
      actionLabel: '开始复训',
      ctaLabel: '立即开始变式复训',
      detail:
        record.recurrenceCount > 0
          ? `回测曾复发 ${record.recurrenceCount} 次，重新复训通过后再排 1 天回测`
          : '错因已定位，完成本轮变式复训即可安排第 1 次回测',
      to: `/practice/${record.id}`,
      overdue: false,
    });
  }

  const diagnosisList = records
    .filter((record) => record.status === 'needs_diagnosis')
    .sort((a, b) => b.updatedAt.localeCompare(a.updatedAt));
  for (const record of diagnosisList) {
    const question = findQuestionById(record.templateId);
    if (!question) {
      continue;
    }
    tasks.push({
      record,
      question,
      kind: 'needs_diagnosis',
      kindLabel: '待定位',
      actionLabel: '定位错因',
      ctaLabel: '先完成错因自评',
      detail: '记录错因只需一步，确认后即可马上开始变式复训',
      to: `/wrong?focus=${encodeURIComponent(record.id)}`,
      overdue: false,
    });
  }

  return tasks;
}

/**
 * 挑出最优先处理的一条任务，用于首页焦点行动区与练习通过后的「下一条」衔接。
 */
export function pickNextActionableTask(
  records: readonly WrongQuestion[],
  now: Date,
  excludeRecordId?: string,
): ActionableTask | null {
  const tasks = listActionableTasks(records, now);
  return tasks.find((task) => task.record.id !== excludeRecordId) ?? null;
}

/** 供侧边/顶部主导航显示实时角标。 */
export function navBadgeCounts(records: readonly WrongQuestion[], now: Date): NavBadgeCounts {
  const due = bucketByDue(records, now);
  const counts = countByStatus(records);
  return {
    todayActionable: due.actionable.length + counts.needs_diagnosis + counts.needs_practice,
    todayDueReviews: due.actionable.length,
    todayOverdue: due.overdue.length,
    wrongTotal: records.length,
    masteredCount: counts.mastered,
  };
}

/** 四步闭环总览，用于首页与练习页让用户一眼看清流程与当前分布。 */
export function workflowStages(
  records: readonly WrongQuestion[],
  now: Date,
): readonly WorkflowStageItem[] {
  const due = bucketByDue(records, now);
  const counts = countByStatus(records);
  return [
    {
      step: 1,
      status: 'needs_diagnosis',
      label: '录错定位',
      shortHint: '自评错因',
      count: counts.needs_diagnosis,
      to: '/wrong?filter=needs_diagnosis',
      urgent: counts.needs_diagnosis > 0,
    },
    {
      step: 2,
      status: 'needs_practice',
      label: '变式复训',
      shortHint: '当次做对',
      count: counts.needs_practice,
      to: '/wrong?filter=needs_practice',
      urgent: counts.needs_practice > 0,
    },
    {
      step: 3,
      status: 'waiting_review',
      label: '长周期回测',
      shortHint: due.actionable.length > 0 ? `${due.actionable.length} 条已到期` : '1·3·7·14·30 天',
      count: counts.waiting_review,
      to: '/wrong?filter=waiting_review',
      urgent: due.actionable.length > 0,
    },
    {
      step: 4,
      status: 'mastered',
      label: '阶段掌握',
      shortHint: '考前可回炉',
      count: counts.mastered,
      to: '/wrong?filter=mastered',
      urgent: false,
    },
  ];
}
