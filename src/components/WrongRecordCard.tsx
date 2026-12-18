import { isDemoRecord } from '../data/demoRecords';
import {
  ERROR_TYPE_LABELS,
  WRONG_QUESTION_STATUS_DESCRIPTIONS,
  WRONG_QUESTION_STATUS_LABELS,
} from '../data/labels';
import { canStartReview, reviewStageLabel } from '../lib/reviewSchedule';
import { isTaskActive, variantModeLabel } from '../lib/variantFlow';
import { isVariantTemplateId } from '../lib/variants/index';
import type { MutationResult } from '../lib/wrongQuestionStore';
import type { QuestionTemplate } from '../types/question';
import type { ModelMatchMethod, WrongQuestion } from '../types/wrongQuestion';
import { CustomImagePreview } from './CustomImagePreview';
import { MathText } from './MathText';
import { NoteEditor } from './NoteEditor';
import { QuestionDiagram } from './QuestionDiagram';

const MATCH_METHOD_LABELS: Record<ModelMatchMethod, string> = {
  manual: '手动选择归类',
  keyword_suggested: '特征词推荐匹配',
  auto_recognized: '自动识别匹配',
};

interface WrongRecordCardProps {
  readonly record: WrongQuestion;
  readonly question: QuestionTemplate;
  readonly now: Date;
  readonly onPrimaryAction: (record: WrongQuestion) => void;
  readonly onOpenDiagnosis: (record: WrongQuestion) => void;
  readonly onEditCustom: (record: WrongQuestion) => void;
  readonly onRequestDelete: (record: WrongQuestion) => void;
  readonly onSaveNote: (recordId: string, note: string) => MutationResult;
}

function formatTime(iso: string): string {
  const date = new Date(iso);
  return Number.isNaN(date.getTime()) ? iso : date.toLocaleString('zh-CN', { hour12: false });
}

function reviewPlanLabel(record: WrongQuestion, now: Date): string {
  if (record.status === 'mastered') {
    return '已完成 1、3、7、14、30 天五轮长周期回测';
  }
  if (record.status !== 'waiting_review' || !record.dueAt) {
    return '未排期';
  }
  const stage = reviewStageLabel(record.reviewStage);
  return `${stage}：${formatTime(record.dueAt)}${canStartReview(record, now) ? '（已可开始）' : '（尚未到期）'}`;
}

function actionLabel(record: WrongQuestion, now: Date): string {
  if (record.status === 'needs_diagnosis') {
    return '开始错因自评';
  }
  if (record.status === 'needs_practice') {
    return '开始复训';
  }
  if (record.status === 'waiting_review') {
    return canStartReview(record, now) ? '开始回测' : '查看回测安排';
  }
  return '考前回炉抽查';
}

function taskSurfaceLabel(record: WrongQuestion, now: Date, templateId: string): string {
  const taskActive = isTaskActive(record, now);
  const lastAttempt = record.attempts[record.attempts.length - 1];
  const shownVariant = taskActive ? record.activeVariant : lastAttempt?.variant;
  const shownKind = taskActive
    ? record.status === 'waiting_review'
      ? 'review'
      : 'practice'
    : (lastAttempt?.kind ?? 'practice');

  if (shownVariant) {
    const base = `${variantModeLabel(shownVariant, shownKind)}（种子 ${String(shownVariant.seed)}）`;
    return taskActive ? base : `${base}（最近一次作答）`;
  }
  if (record.status === 'needs_diagnosis') {
    return '完成错因自评后进入复训';
  }
  if (isVariantTemplateId(templateId) && (taskActive || record.status === 'waiting_review')) {
    return '进入本轮任务时生成变式';
  }
  return variantModeLabel(null, shownKind);
}

/** 错题本单条错题卡片：展示状态、错因、排期、个人笔记、变式题面预览与操作按钮。 */
export function WrongRecordCard({
  record,
  question,
  now,
  onPrimaryAction,
  onOpenDiagnosis,
  onEditCustom,
  onRequestDelete,
  onSaveNote,
}: WrongRecordCardProps) {
  const taskActive = isTaskActive(record, now);
  const lastAttempt = record.attempts[record.attempts.length - 1];
  const shownVariant = taskActive ? record.activeVariant : lastAttempt?.variant;
  const reviewDue = record.status === 'waiting_review' && canStartReview(record, now);
  const needsNow =
    record.status === 'needs_diagnosis' || record.status === 'needs_practice' || reviewDue;
  const demo = isDemoRecord(record);
  const custom = record.customQuestion;

  return (
    <li className="border-b border-ink/10 py-6">
      <article>
        <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
          <span
            className={`text-[13px] font-semibold ${needsNow ? 'text-signal' : 'text-ink/55'}`}
          >
            {WRONG_QUESTION_STATUS_LABELS[record.status]}
          </span>
          <span aria-hidden="true" className="text-ink/25">
            /
          </span>
          <span className="font-mono text-[13px] text-ink/45">{question.id}</span>
          <h3 className="min-w-0 text-base font-medium leading-6 text-ink">{question.title}</h3>
          {custom ? (
            <span className="border border-ink/35 bg-mark/60 px-1.5 py-0.5 text-[11px] font-medium leading-4 text-ink">
              自有错题{custom.sourceLabel ? ` · ${custom.sourceLabel}` : ''}
            </span>
          ) : null}
          {demo ? (
            <span className="border border-ink/20 px-1 py-0.5 text-[11px] leading-4 text-ink/45">
              演示
            </span>
          ) : null}
        </div>

        <p className="mt-1 text-[13px] leading-5 text-ink/50">
          {WRONG_QUESTION_STATUS_DESCRIPTIONS[record.status]}
        </p>

        <dl className="mt-3 grid gap-x-4 gap-y-1.5 text-[15px] leading-7 text-ink/80 sm:grid-cols-[7rem_minmax(0,1fr)]">
          {custom ? (
            <>
              <dt className="font-kai text-[13px] leading-6 text-ink/45">原题来源</dt>
              <dd>
                <span>{custom.sourceLabel || '个人试卷 / 练习册'}</span>
                {custom.myWrongAnswer ? (
                  <span className="ml-2 text-[13px] text-ink/60">
                    （曾写：{custom.myWrongAnswer}）
                  </span>
                ) : null}
              </dd>
            </>
          ) : (
            <>
              <dt className="font-kai text-[13px] leading-6 text-ink/45">当时错选</dt>
              <dd>
                {record.originalWrongOptionId}（
                <MathText
                  text={
                    question.options.find((option) => option.id === record.originalWrongOptionId)
                      ?.text ?? ''
                  }
                />
                ）
              </dd>
            </>
          )}
          <dt className="font-kai text-[13px] leading-6 text-ink/45">自评错因</dt>
          <dd>
            {record.selfReportedErrorType
              ? ERROR_TYPE_LABELS[record.selfReportedErrorType]
              : '尚未定位'}
          </dd>
          <dt className="font-kai text-[13px] leading-6 text-ink/45">回测安排</dt>
          <dd>{reviewPlanLabel(record, now)}</dd>
          <dt className="font-kai text-[13px] leading-6 text-ink/45">本轮题面</dt>
          <dd>
            {taskSurfaceLabel(record, now, question.id)}
            {record.recurrenceCount > 0 ? (
              <span className="ml-2 text-[13px] text-signal">复发 {record.recurrenceCount} 次</span>
            ) : null}
          </dd>
        </dl>

        <p className="mt-2 text-[13px] leading-6 text-ink/45">
          复训/回测 {record.attempts.length} 次
          {lastAttempt
            ? `（最近一次${lastAttempt.kind === 'review' ? '回测' : '复训'}${lastAttempt.isCorrect ? '答对' : '答错'}）`
            : ''}
          <span aria-hidden="true"> · </span>
          更新于 {formatTime(record.updatedAt)}
        </p>

        <NoteEditor
          key={`${record.id}-${record.updatedAt}-${record.note}`}
          recordId={record.id}
          note={record.note}
          onSave={(nextNote) => onSaveNote(record.id, nextNote)}
        />

        {custom ? (
          <details className="mt-2 border-t border-ink/10">
            <summary className="flex min-h-[44px] cursor-pointer items-center text-[14px] font-medium text-ink/75">
              <span className="note-underline">
                查看我录入的原题{custom.imageId ? '（含原图）' : ''}
              </span>
            </summary>
            <div className="space-y-2.5 bg-mist/50 px-4 py-3 text-[14px] leading-6 text-ink">
              {custom.stemText ? (
                <p className="whitespace-pre-wrap">{custom.stemText}</p>
              ) : null}
              {custom.imageId ? <CustomImagePreview imageId={custom.imageId} compact /> : null}
              <p className="text-[12px] leading-5 text-ink/50">
                归类方式：{MATCH_METHOD_LABELS[custom.matchMethod]}
                {custom.matchedTerms && custom.matchedTerms.length > 0
                  ? ` · 命中特征：${custom.matchedTerms.join('、')}`
                  : ''}
              </p>
            </div>
          </details>
        ) : null}

        {shownVariant ? (
          <details className="mt-2 border-t border-ink/10">
            <summary className="flex min-h-[44px] cursor-pointer items-center text-[14px] font-medium text-ink/70">
              <span className="note-underline">
                {taskActive ? '查看本轮变式题面（仅题干与选项）' : '查看最近一次作答的变式题面'}
              </span>
            </summary>
            <div className="space-y-2.5 bg-mist/50 px-4 py-3">
              <MathText
                text={shownVariant.stem}
                className="block text-[15px] leading-7 text-ink"
              />
              {shownVariant.diagram ?? question.diagram ? (
                <QuestionDiagram diagram={(shownVariant.diagram ?? question.diagram)!} />
              ) : null}
              <ol className="space-y-1">
                {shownVariant.options.map((option) => (
                  <li
                    key={option.id}
                    className="grid grid-cols-[1.5rem_minmax(0,1fr)] gap-2 text-[15px] leading-7 text-ink"
                  >
                    <span className="font-medium text-ink/45">{option.id}.</span>
                    <MathText text={option.text} className="min-w-0" />
                  </li>
                ))}
              </ol>
              <p className="text-[12px] leading-5 text-ink/45">
                答案与分步解析在练习页提交后显示，提交前不透露。
              </p>
            </div>
          </details>
        ) : null}

        <div className="mt-4 flex flex-wrap items-center justify-between gap-2">
          <div className="flex flex-wrap items-center gap-2">
            {custom ? (
              <button
                type="button"
                onClick={() => onEditCustom(record)}
                className="inline-flex min-h-[44px] items-center justify-center border border-ink/25 px-3 text-[14px] text-ink/75 hover:border-ink hover:bg-mist hover:text-ink"
              >
                编辑 / 改挂
              </button>
            ) : null}
            <button
              type="button"
              onClick={() => onRequestDelete(record)}
              className="inline-flex min-h-[44px] items-center justify-center border border-ink/20 px-3 text-[14px] text-ink/55 hover:border-signal hover:text-signal"
            >
              删除
            </button>
          </div>
          <div className="flex flex-wrap items-center justify-end gap-2">
            {record.status === 'needs_practice' ? (
              <button
                type="button"
                onClick={() => onOpenDiagnosis(record)}
                className="inline-flex min-h-[44px] items-center justify-center border border-ink/30 px-4 text-[15px] font-medium text-ink hover:border-ink hover:bg-mist"
              >
                重新定位错因
              </button>
            ) : null}
            <button
              type="button"
              onClick={() => onPrimaryAction(record)}
              className="inline-flex min-h-[44px] items-center justify-center border border-ink bg-ink px-4 text-[15px] font-medium text-paper hover:bg-ink/80 active:bg-ink/70"
            >
              {actionLabel(record, now)}
            </button>
          </div>
        </div>
      </article>
    </li>
  );
}
