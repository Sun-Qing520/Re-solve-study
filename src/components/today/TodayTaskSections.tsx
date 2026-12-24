import { Link } from 'react-router-dom';
import { isDemoRecord } from '../../data/demoRecords';
import { findQuestionById } from '../../data/questions';
import type { ActionableTask } from '../../lib/onboarding';
import { reviewStageLabel, type DueBuckets } from '../../lib/reviewSchedule';
import type { QuestionTemplate } from '../../types/question';
import type { WrongQuestion } from '../../types/wrongQuestion';

export function formatDueTime(iso: string | null): string {
  if (!iso) {
    return '未排期';
  }
  const date = new Date(iso);
  return Number.isNaN(date.getTime()) ? iso : date.toLocaleString('zh-CN', { hour12: false });
}

interface TodayTaskSectionsProps {
  readonly demoCount: number;
  readonly tasks: readonly ActionableTask[];
  readonly primaryTask: ActionableTask | null;
  readonly remainingTasks: readonly ActionableTask[];
  readonly masteredCount: number;
  readonly due: DueBuckets;
  readonly nextUpcoming: WrongQuestion | undefined;
  readonly nextUpcomingQuestion: QuestionTemplate | undefined;
  readonly onOpenIntro: () => void;
  readonly onOpenCustomEntry: () => void;
  readonly onStartMasteredRecheck: () => void;
}

/** 今日页有记录时的主行动卡、阶段掌握回炉、其余待办与未到期清单。 */
export function TodayTaskSections({
  demoCount,
  tasks,
  primaryTask,
  remainingTasks,
  masteredCount,
  due,
  nextUpcoming,
  nextUpcomingQuestion,
  onOpenIntro,
  onOpenCustomEntry,
  onStartMasteredRecheck,
}: TodayTaskSectionsProps) {
  return (
    <>
      {demoCount > 0 ? (
        <div className="mt-5 flex flex-wrap items-center justify-between gap-2 border-l-2 border-ink/30 bg-mist/50 py-2 pl-3 pr-3 text-[13px] leading-5 text-ink/65">
          <span>
            当前包含 {demoCount} 条演示记录，用于熟悉流程；要切换为自己的真实错题可随时清空。
          </span>
          <span className="flex flex-wrap items-center gap-x-4 gap-y-1">
            <Link to="/bank" className="text-ink">
              <span className="note-underline">去录真实错题</span>
            </Link>
            <Link to="/wrong" className="text-ink">
              <span className="note-underline">去错题本管理数据</span>
            </Link>
          </span>
        </div>
      ) : null}

      <section className="mt-7" aria-labelledby="primary-action-heading">
        {primaryTask ? (
          <div className="border-2 border-ink bg-paper p-5">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex flex-wrap items-center gap-x-2.5 gap-y-1 text-[13px] leading-5">
                <span className="bg-mark px-1.5 py-0.5 font-semibold text-ink">现在先做这一题</span>
                <span className="border border-ink/25 px-1.5 py-0.5 font-medium text-ink/75">
                  {primaryTask.kindLabel}
                </span>
                {primaryTask.overdue ? (
                  <span className="font-semibold text-signal">已逾期</span>
                ) : null}
                <span className="font-mono text-ink/45">{primaryTask.question.id}</span>
                {primaryTask.record.customQuestion ? (
                  <span className="border border-ink/35 bg-mark/60 px-1.5 py-0.5 text-[11px] font-medium leading-4 text-ink">
                    自有错题
                    {primaryTask.record.customQuestion.sourceLabel
                      ? ` · ${primaryTask.record.customQuestion.sourceLabel}`
                      : ''}
                  </span>
                ) : null}
                {isDemoRecord(primaryTask.record) ? (
                  <span className="text-[12px] text-ink/40">演示记录</span>
                ) : null}
              </div>
              <p className="text-[12px] text-ink/45">共 {tasks.length} 项待处理</p>
            </div>

            <div className="mt-3 grid gap-4 sm:grid-cols-[minmax(0,1fr)_auto] sm:items-end">
              <div className="min-w-0">
                <h3
                  id="primary-action-heading"
                  className="text-[20px] font-semibold leading-snug text-ink"
                >
                  {primaryTask.question.title}
                </h3>
                <p className="mt-1 text-[14px] leading-6 text-ink/65">
                  {primaryTask.question.module} · {primaryTask.question.knowledgePoint}
                </p>
                <p className="mt-1 text-[13px] leading-5 text-ink/55">{primaryTask.detail}</p>
              </div>
              <Link
                to={primaryTask.to}
                className="inline-flex min-h-[48px] items-center justify-center border border-ink bg-ink px-5 text-[15px] font-medium text-paper hover:bg-ink/80 active:bg-ink/70"
              >
                {primaryTask.ctaLabel} →
              </Link>
            </div>
          </div>
        ) : (
          <div className="border border-ink/20 bg-mist/40 p-5">
            <h3 id="primary-action-heading" className="text-base font-semibold text-ink">
              今天需要立即作答的任务已清空
            </h3>
            <p className="mt-1.5 text-[15px] leading-7 text-ink/70">
              {nextUpcoming && nextUpcomingQuestion
                ? `下一次回测：${nextUpcomingQuestion.id} ${nextUpcomingQuestion.title}，安排在 ${formatDueTime(nextUpcoming.dueAt)}。`
                : '所有错题都已完成 1、3、7、14、30 天长周期回测。你可以继续做新题摸底或抽取阶段掌握题回炉。'}
            </p>
            <div className="mt-4 flex flex-wrap items-center justify-end gap-2">
              <Link
                to="/bank"
                className="inline-flex min-h-[44px] items-center justify-center border border-ink/30 bg-paper px-4 text-[15px] font-medium text-ink hover:border-ink hover:bg-mist"
              >
                浏览题模型库
              </Link>
              <button
                type="button"
                onClick={onOpenIntro}
                className="inline-flex min-h-[44px] items-center justify-center border border-ink bg-ink px-5 text-[15px] font-medium text-paper hover:bg-ink/80"
              >
                开始做题 →
              </button>
            </div>
          </div>
        )}
      </section>

      {masteredCount > 0 ? (
        <section
          className="mt-6 border border-ink/30 bg-mist/40 p-5"
          aria-labelledby="recheck-mastered-heading"
        >
          <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
            <div className="min-w-0">
              <p className="font-kai text-[13px] text-ink/55">考前防遗忘 · 长期留存抽查</p>
              <h3
                id="recheck-mastered-heading"
                className="mt-0.5 text-[17px] font-semibold text-ink"
              >
                阶段掌握题回炉（共 {masteredCount} 题）
              </h3>
              <p className="mt-1 text-[14px] leading-6 text-ink/65">
                优先抽取最久未复习的一道阶段掌握题生成新变式盲测；若答错可一键重新加入待复训。
              </p>
            </div>
            <div className="flex shrink-0 flex-wrap items-center justify-end gap-2">
              <Link
                to="/wrong?filter=mastered"
                className="inline-flex min-h-[44px] items-center justify-center border border-ink/25 bg-paper px-3.5 text-[14px] text-ink/75 hover:border-ink hover:text-ink"
              >
                查看全部
              </Link>
              <button
                type="button"
                onClick={onStartMasteredRecheck}
                className="inline-flex min-h-[44px] items-center justify-center border border-ink bg-ink px-4 text-[14px] font-medium text-paper hover:bg-ink/80"
              >
                抽一题回炉 →
              </button>
            </div>
          </div>
        </section>
      ) : null}

      {remainingTasks.length > 0 ? (
        <section className="mt-8" aria-labelledby="today-tasks">
          <div className="flex items-baseline justify-between border-b border-ink pb-2">
            <h3 id="today-tasks" className="text-base font-semibold">
              其余待办
            </h3>
            <p className="text-[13px] text-ink/50">{remainingTasks.length} 项</p>
          </div>

          <ul>
            {remainingTasks.map((task) => (
              <li
                key={task.record.id}
                className="grid gap-3 border-b border-ink/10 py-4 sm:grid-cols-[minmax(0,1fr)_auto] sm:items-center"
              >
                <div className="min-w-0">
                  <div className="flex flex-wrap items-center gap-x-2.5 gap-y-1 text-[13px] leading-5">
                    <span className="border border-ink/25 px-1.5 py-0.5 font-medium text-ink/70">
                      {task.kindLabel}
                    </span>
                    {task.overdue ? (
                      <span className="font-semibold text-signal">已逾期</span>
                    ) : null}
                    <span className="font-mono text-ink/40">{task.question.id}</span>
                    {task.record.customQuestion ? (
                      <span className="border border-ink/35 bg-mark/60 px-1.5 py-0.5 text-[11px] font-medium leading-4 text-ink">
                        自有错题
                        {task.record.customQuestion.sourceLabel
                          ? ` · ${task.record.customQuestion.sourceLabel}`
                          : ''}
                      </span>
                    ) : null}
                    {isDemoRecord(task.record) ? (
                      <span className="text-[12px] text-ink/40">演示记录</span>
                    ) : null}
                  </div>
                  <p className="mt-1.5 text-base font-medium leading-6 text-ink">
                    {task.question.title}
                  </p>
                  <p className="mt-0.5 text-[13px] leading-5 text-ink/50">{task.detail}</p>
                </div>
                <Link
                  to={task.to}
                  className="inline-flex min-h-[44px] items-center justify-center border border-ink/35 bg-paper px-4 text-[15px] font-medium text-ink hover:border-ink hover:bg-mist sm:justify-self-end"
                >
                  {task.actionLabel}
                </Link>
              </li>
            ))}
          </ul>

          {due.overdue.length > 0 ? (
            <p className="mt-2 text-[13px] leading-5 text-ink/45">
              其中 {due.overdue.length} 条已逾期。逾期不会自动跳过，答错仍会退回待复训并累计复发次数。
            </p>
          ) : null}
        </section>
      ) : null}

      {due.upcoming.length > 0 ? (
        <section className="mt-8" aria-labelledby="today-upcoming">
          <div className="flex items-baseline justify-between border-b border-ink/15 pb-2">
            <h3 id="today-upcoming" className="font-kai text-[15px] leading-6 text-ink/70">
              还没到期
            </h3>
            <p className="text-[13px] text-ink/50">{due.upcoming.length} 条</p>
          </div>
          <ul>
            {due.upcoming.map((record) => {
              const question = findQuestionById(record.templateId);
              if (!question) {
                return null;
              }
              return (
                <li
                  key={record.id}
                  className="flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1 border-b border-ink/10 py-3"
                >
                  <p className="min-w-0 text-[15px] leading-6 text-ink/75">
                    <span className="font-mono text-[13px] text-ink/40">{question.id}</span>{' '}
                    {question.title}
                    {record.customQuestion ? (
                      <span className="ml-2 border border-ink/30 bg-mark/50 px-1.5 py-0.5 text-[11px] font-medium text-ink">
                        自有错题
                        {record.customQuestion.sourceLabel
                          ? ` · ${record.customQuestion.sourceLabel}`
                          : ''}
                      </span>
                    ) : null}
                    {isDemoRecord(record) ? (
                      <span className="ml-2 text-[12px] text-ink/35">演示记录</span>
                    ) : null}
                  </p>
                  <p className="text-[13px] leading-5 text-ink/50">
                    {reviewStageLabel(record.reviewStage).split('（')[0]}｜{formatDueTime(record.dueAt)}
                  </p>
                </li>
              );
            })}
          </ul>
          <p className="mt-2 text-[13px] leading-5 text-ink/45">
            未到期只显示时间，不提供提前作答入口，也不会提前展示下一轮题面。
          </p>
        </section>
      ) : null}

      {primaryTask ? (
        <div className="mt-8 flex flex-wrap items-center justify-between gap-3 border-t border-ink/15 pt-4">
          <button
            type="button"
            onClick={onOpenIntro}
            className="inline-flex min-h-[44px] items-center text-[14px] text-ink/65 hover:text-ink"
          >
            <span className="note-underline">想继续排查新题？开始做题 →</span>
          </button>
          <button
            type="button"
            onClick={onOpenCustomEntry}
            className="inline-flex min-h-[44px] items-center justify-center border border-ink/35 bg-paper px-4 text-[14px] font-medium text-ink hover:border-ink hover:bg-mark/50"
          >
            + 录入我的试卷错题
          </button>
        </div>
      ) : null}
    </>
  );
}
