import { createWrongQuestion, recordAttempt, recordReviewAttempt, updateDiagnosis } from '../lib/reviewFlow';
import { addDays } from '../lib/reviewSchedule';
import type { ErrorType } from '../types/question';
import type { WrongQuestion } from '../types/wrongQuestion';
import { findQuestionById } from './questions';

/**
 * 演示数据构造器：为没有真实错题记录的学生准备一套可直接走完回测流程的样例。
 * 所有记录都由 reviewFlow 的纯函数按 1、3、7 天规则推演得到，不手写状态字段，
 * 因此演示数据与真实操作产生的数据在结构和调度规则上完全一致。
 */

/** 演示记录统一前缀，避免被误读为真实学习成果。 */
export const DEMO_NOTE_PREFIX = '演示数据：';

/** 备注以演示前缀开头的记录，界面据此做轻量标注。 */
export function isDemoRecord(record: { readonly note: string }): boolean {
  return record.note.startsWith(DEMO_NOTE_PREFIX);
}

const HOUR_MS = 3_600_000;

/** 以当前时间为锚点前后推移，保证演示日期始终贴合真实日历。 */
function offset(from: Date, days: number, hours = 0): Date {
  return new Date(addDays(from, days).getTime() + hours * HOUR_MS);
}

interface DemoStep {
  /** practice 为原题校正练习，review 为延迟回测。 */
  readonly kind: 'practice' | 'review';
  readonly correct: boolean;
  readonly at: Date;
}

interface DemoScript {
  readonly templateId: string;
  /** 场景说明，写入备注，与 DEMO_NOTE_PREFIX 组合。 */
  readonly note: string;
  readonly createdAt: Date;
  /** null 表示还没完成错因自评，记录停在待定位。 */
  readonly errorType: ErrorType | null;
  readonly steps: readonly DemoStep[];
}

function buildDemoRecord(script: DemoScript): WrongQuestion {
  const question = findQuestionById(script.templateId);
  if (!question) {
    throw new Error(`演示数据引用的题目 ${script.templateId} 已不在题库中。`);
  }
  let record = createWrongQuestion(
    {
      templateId: script.templateId,
      originalWrongOptionId: question.typicalWrongOptionId,
      note: `${DEMO_NOTE_PREFIX}${script.note}`,
    },
    question,
    script.createdAt,
  );
  if (script.errorType) {
    record = updateDiagnosis(record, script.errorType, script.createdAt);
  }
  for (const step of script.steps) {
    const optionId = step.correct ? question.correctOptionId : question.typicalWrongOptionId;
    record =
      step.kind === 'review'
        ? recordReviewAttempt(record, optionId, step.at)
        : recordAttempt(record, optionId, step.at);
  }
  return record;
}

function demoScripts(now: Date): readonly DemoScript[] {
  return [
    {
      templateId: 'T01',
      note: '刚录入的错题，还没完成错因自评。',
      createdAt: offset(now, 0, -2),
      errorType: null,
      steps: [],
    },
    {
      templateId: 'T03',
      note: '错因已定位，原题复训第一次答错，需要重新作答。',
      createdAt: offset(now, -2),
      errorType: 'force_analysis',
      steps: [{ kind: 'practice', correct: false, at: offset(now, -1) }],
    },
    {
      templateId: 'T04',
      note: '复训通过后排在今天的第一次回测。',
      createdAt: offset(now, -3),
      errorType: 'law_condition',
      steps: [{ kind: 'practice', correct: true, at: offset(now, -1, -3) }],
    },
    {
      templateId: 'T06',
      note: '逾期两天的第二次回测，完成后进入第三次回测。',
      createdAt: offset(now, -8),
      errorType: 'concept_confusion',
      steps: [
        { kind: 'practice', correct: true, at: offset(now, -6) },
        { kind: 'review', correct: true, at: offset(now, -5) },
      ],
    },
    {
      templateId: 'T08',
      note: '第五次长周期抽查排在今天，通过后即进入阶段掌握。',
      createdAt: offset(now, -56),
      errorType: 'direction_sign',
      steps: [
        { kind: 'practice', correct: true, at: offset(now, -55, -1) },
        { kind: 'review', correct: true, at: offset(now, -54, -1) },
        { kind: 'review', correct: true, at: offset(now, -51, -1) },
        { kind: 'review', correct: true, at: offset(now, -44, -1) },
        { kind: 'review', correct: true, at: offset(now, -30, -1) },
      ],
    },
    {
      templateId: 'T10',
      note: '第二次回测答错，退回待复训并记为复发一次，历史尝试全部保留。',
      createdAt: offset(now, -9),
      errorType: 'calculation',
      steps: [
        { kind: 'practice', correct: true, at: offset(now, -8) },
        { kind: 'review', correct: true, at: offset(now, -7) },
        { kind: 'review', correct: false, at: offset(now, -4) },
      ],
    },
    {
      templateId: 'T12',
      note: '完成 1、3、7、14、30 天五轮长周期回测后进入阶段掌握。',
      createdAt: offset(now, -65),
      errorType: 'concept_confusion',
      steps: [
        { kind: 'practice', correct: true, at: offset(now, -62) },
        { kind: 'review', correct: true, at: offset(now, -61) },
        { kind: 'review', correct: true, at: offset(now, -58) },
        { kind: 'review', correct: true, at: offset(now, -51) },
        { kind: 'review', correct: true, at: offset(now, -37) },
        { kind: 'review', correct: true, at: offset(now, -7) },
      ],
    },
    {
      templateId: 'T09',
      note: '第一次回测排在明天，未到期只提供时间不提前作答。',
      createdAt: offset(now, -2),
      errorType: 'process_omission',
      steps: [{ kind: 'practice', correct: true, at: offset(now, 0, -6) }],
    },
  ];
}

/** 生成一套覆盖待定位、待复训、今日到期、逾期、已掌握、错误复发和未到期回测的演示记录。 */
export function createDemoRecords(now: Date): WrongQuestion[] {
  return demoScripts(now).map(buildDemoRecord);
}
