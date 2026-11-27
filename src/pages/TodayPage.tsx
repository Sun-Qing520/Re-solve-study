import { Link } from 'react-router-dom';
import { DemoBadge } from '../components/DemoBadge';
import { AsideBlock, Marker, PageHeading, WorkbenchPage } from '../components/Workbench';
import { isDemoRecord } from '../data/demoRecords';
import { WRONG_QUESTION_STATUS_LABELS } from '../data/labels';
import { findQuestionById } from '../data/questions';
import { useQuestionBank } from '../hooks/useQuestionBank';
import { useWrongQuestions } from '../hooks/useWrongQuestions';
import { reviewStageLabel } from '../lib/reviewSchedule';
import { snapshotRecords } from '../lib/reviewStats';
import type { WrongQuestion } from '../types/wrongQuestion';

function formatDueTime(iso: string | null): string {
  if (!iso) {
    return '未排期';
  }
  const date = new Date(iso);
  return Number.isNaN(date.getTime()) ? iso : date.toLocaleString('zh-CN', { hour12: false });
}

interface TaskItem {
  readonly record: WrongQuestion;
  readonly kindLabel: string;
  readonly detail: string;
  readonly actionLabel: string;
  readonly overdue: boolean;
}

export function TodayPage() {
  const { total, moduleCounts } = useQuestionBank();
  const { records } = useWrongQuestions();
  const now = new Date();
  const snapshot = snapshotRecords(records, now);
  const { due, counts } = snapshot;

  const pendingList = records
    .filter((record) => record.status === 'needs_diagnosis' || record.status === 'needs_practice')
    .sort((a, b) => b.updatedAt.localeCompare(a.updatedAt));

  const tasks: TaskItem[] = [];
  for (const record of due.actionable) {
    const question = findQuestionById(record.templateId);
    if (!question) {
      continue;
    }
    tasks.push({
      record,
      kindLabel: `第 ${record.reviewStage + 1} 次回测`,
      detail: `到期时间 ${formatDueTime(record.dueAt)}${due.overdue.some((item) => item.id === record.id) ? '，逾期不会自动跳过' : ''}`,
      actionLabel: '开始回测',
      overdue: due.overdue.some((item) => item.id === record.id),
    });
  }
  for (const record of pendingList) {
    const question = findQuestionById(record.templateId);
    if (!question) {
      continue;
    }
    tasks.push({
      record,
      kindLabel: WRONG_QUESTION_STATUS_LABELS[record.status],
      detail:
        record.status === 'needs_practice'
          ? '错因已定位，完成本轮复训即可安排第一次回测'
          : '先完成错因自评，才能进入复训',
      actionLabel: record.status === 'needs_practice' ? '开始复训' : '定位错因',
      overdue: false,
    });
  }

  const nextUpcoming = due.upcoming[0];
  const nextUpcomingQuestion = nextUpcoming ? findQuestionById(nextUpcoming.templateId) : undefined;
  const dateLabel = now.toLocaleDateString('zh-CN', {
    year: 'numeric',
    month: 'long',
    day: 'numeric',
    weekday: 'long',
  });

  const actionableCount = due.actionable.length;
  const pendingCount = counts.needs_diagnosis + counts.needs_practice;

  const lead =
    actionableCount > 0
      ? `现在先完成 ${actionableCount} 条到期回测。回测答对才进入下一阶段，答错会退回待复训。`
      : pendingCount > 0
        ? `今天没有到期回测。还有 ${pendingCount} 条错题等你定位错因或完成复训。`
        : records.length > 0
          ? nextUpcoming
            ? `今天的任务已经清空。下一次回测在 ${formatDueTime(nextUpcoming.dueAt)}。`
            : '今天的任务已经清空，所有回测都已按 1、3、7 天规则完成。'
          : '还没有错题记录。从一道真实做错的题开始，走完记录、定位、复训、回测的完整流程。';

  return (
    <WorkbenchPage
      aside={
        <>
          <AsideBlock title="今日概览">
            <dl className="space-y-0">
              {[
                { label: '今日到期回测', value: due.dueToday.length, mark: due.dueToday.length > 0 },
                { label: '逾期未回测', value: due.overdue.length, signal: due.overdue.length > 0 },
                { label: WRONG_QUESTION_STATUS_LABELS.needs_diagnosis, value: counts.needs_diagnosis },
                { label: WRONG_QUESTION_STATUS_LABELS.needs_practice, value: counts.needs_practice },
                { label: WRONG_QUESTION_STATUS_LABELS.waiting_review, value: counts.waiting_review },
                { label: WRONG_QUESTION_STATUS_LABELS.mastered, value: counts.mastered },
              ].map((item) => (
                <div
                  key={item.label}
                  className="flex items-baseline justify-between gap-3 border-b border-ink/10 py-1.5 last:border-b-0"
                >
                  <dt className={item.signal ? 'text-signal' : undefined}>{item.label}</dt>
                  <dd className={`text-[17px] font-semibold tabular-nums ${item.signal ? 'text-signal' : 'text-ink'}`}>
                    {item.mark ? <Marker>{item.value}</Marker> : item.value}
                  </dd>
                </div>
              ))}
            </dl>
            <p className="mt-2 text-[12px] leading-5 text-ink/40">
              数量与错题本、学习记录取自同一份本地记录。
            </p>
          </AsideBlock>

          <AsideBlock title="回测规则">
            <p>相邻回测间隔依次为 1、3、7 天，这是当前产品规则。</p>
            <p className="mt-1.5">回测答对进入下一阶段；答错退回「待复训」，阶段重置并累计一次复发。</p>
            <p className="mt-1.5">当天复训通过只算「当次复训通过」，完成第 3 次回测才标记已掌握。</p>
          </AsideBlock>

          <AsideBlock title="题库（演示数据）">
            <div className="mb-2">
              <DemoBadge />
            </div>
            <p>
              已导入 {total} 道种子题：
              {moduleCounts.map((entry) => `${entry.module} ${entry.count} 道`).join('、')}。
            </p>
            <p className="mt-2">
              <Link to="/bank" className="text-ink">
                <span className="note-underline">打开题模型库</span>
              </Link>
            </p>
          </AsideBlock>
        </>
      }
    >
      <PageHeading kicker={dateLabel} title="今日" lead={lead} />

      {records.length === 0 ? (
        <section className="mt-8 border border-ink/15">
          <div className="border-b border-ink/10 bg-mist/60 px-4 py-2.5">
            <h3 className="font-kai text-[15px] leading-6">从一道真实错题开始</h3>
          </div>
          <div className="px-4 py-5">
            <p className="text-base leading-7 text-ink/75">
              选一道真正做错过的题，记录当时的错误选项，比收藏一道「看起来会错」的题更有用。
            </p>
            <ol className="mt-3 space-y-1.5 text-[15px] leading-7 text-ink/65">
              <li>1. 打开题模型库，展开任意一道题；</li>
              <li>2. 点「我曾做错这道题」，选择你当时的错误选项；</li>
              <li>3. 在错题本完成错因自评，然后开始复训。</li>
            </ol>
            <div className="mt-4 flex flex-wrap gap-2">
              <Link
                to="/bank"
                className="inline-flex min-h-[44px] items-center justify-center border border-ink bg-ink px-4 text-[15px] font-medium text-paper hover:bg-ink/80 active:bg-ink/70"
              >
                从题模型库开始
              </Link>
              <Link
                to="/wrong?demo=1"
                className="inline-flex min-h-[44px] items-center justify-center border border-ink/30 px-4 text-[15px] font-medium text-ink hover:border-ink hover:bg-mist"
              >
                载入演示数据
              </Link>
            </div>
          </div>
        </section>
      ) : null}

      <section className="mt-8" aria-labelledby="today-tasks">
        <div className="flex items-baseline justify-between border-b border-ink pb-2">
          <h3 id="today-tasks" className="text-base font-semibold">
            现在要做
          </h3>
          <p className="text-[13px] text-ink/50">{tasks.length > 0 ? `${tasks.length} 项` : '暂无'}</p>
        </div>

        {tasks.length === 0 ? (
          <p className="border-b border-ink/10 py-4 text-[15px] leading-7 text-ink/60">
            {records.length === 0
              ? '录入第一条错题后，这里会按优先级列出今天要处理的任务。'
              : nextUpcoming && nextUpcomingQuestion
                ? `没有需要立即作答的任务。下一次回测：${nextUpcomingQuestion.id} ${nextUpcomingQuestion.title}，${formatDueTime(nextUpcoming.dueAt)}。`
                : '没有需要立即作答的任务，所有回测都已完成。'}
          </p>
        ) : (
          <ul>
            {tasks.map((task) => {
              const question = findQuestionById(task.record.templateId);
              if (!question) {
                return null;
              }
              const to =
                task.actionLabel === '定位错因'
                  ? `/wrong?focus=${encodeURIComponent(task.record.id)}`
                  : `/practice/${task.record.id}`;
              return (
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
                      <span className="font-mono text-ink/40">{question.id}</span>
                      {isDemoRecord(task.record) ? (
                        <span className="text-[12px] text-ink/40">演示记录</span>
                      ) : null}
                    </div>
                    <p className="mt-1.5 text-base font-medium leading-6 text-ink">{question.title}</p>
                    <p className="mt-0.5 text-[13px] leading-5 text-ink/50">{task.detail}</p>
                  </div>
                  <Link
                    to={to}
                    className="inline-flex min-h-[44px] items-center justify-center border border-ink bg-ink px-4 text-[15px] font-medium text-paper hover:bg-ink/80 active:bg-ink/70 sm:justify-self-end"
                  >
                    {task.actionLabel}
                  </Link>
                </li>
              );
            })}
          </ul>
        )}

        {due.overdue.length > 0 ? (
          <p className="mt-2 text-[13px] leading-5 text-ink/45">
            其中 {due.overdue.length} 条已逾期。逾期不会自动跳过，答错仍会退回待复训并累计复发次数。
          </p>
        ) : null}
      </section>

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
    </WorkbenchPage>
  );
}