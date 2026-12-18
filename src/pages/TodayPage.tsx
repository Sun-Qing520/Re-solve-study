import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { Button } from '../components/Button';
import { CustomWrongDialog } from '../components/CustomWrongDialog';
import { DemoBadge } from '../components/DemoBadge';
import { Modal } from '../components/Modal';
import { WorkflowRibbon } from '../components/WorkflowRibbon';
import { AsideBlock, Marker, PageHeading, WorkbenchPage } from '../components/Workbench';
import { createDemoRecords, isDemoRecord } from '../data/demoRecords';
import { WRONG_QUESTION_STATUS_LABELS } from '../data/labels';
import { findQuestionById } from '../data/questions';
import { useNow } from '../hooks/useNow';
import { useQuestionBank } from '../hooks/useQuestionBank';
import { useScoreProfile } from '../hooks/useScoreProfile';
import { useScreening } from '../hooks/useScreening';
import { DIFFICULTY_LABELS } from '../types/difficulty';
import { useWrongQuestions } from '../hooks/useWrongQuestions';
import { collectReferencedImageIds, pruneUnusedCustomImages } from '../lib/imageStore';
import { listActionableTasks, workflowStages } from '../lib/onboarding';
import { reviewStageLabel } from '../lib/reviewSchedule';
import { snapshotRecords } from '../lib/reviewStats';

const DEMO_RECORD_COUNT = createDemoRecords(new Date()).length;

function formatDueTime(iso: string | null): string {
  if (!iso) {
    return '未排期';
  }
  const date = new Date(iso);
  return Number.isNaN(date.getTime()) ? iso : date.toLocaleString('zh-CN', { hour12: false });
}

export function TodayPage() {
  const navigate = useNavigate();
  const { bank, total, moduleCounts } = useQuestionBank();
  const { bandConfig, targetDifficulty, store: scoreStore } = useScoreProfile();
  const { records, store } = useWrongQuestions();
  const matchedTotal = targetDifficulty
    ? bank.filter((q) => q.difficulty === targetDifficulty).length
    : total;
  const { passedCount } = useScreening();
  const now = useNow();
  const [announcement, setAnnouncement] = useState<string | null>(null);
  const [introOpen, setIntroOpen] = useState(false);
  const [customEntryOpen, setCustomEntryOpen] = useState(false);

  const snapshot = snapshotRecords(records, now);
  const { due, counts } = snapshot;
  const tasks = listActionableTasks(records, now);
  const primaryTask = tasks[0] ?? null;
  const remainingTasks = tasks.slice(1);
  const stages = workflowStages(records, now);
  const demoCount = records.filter(isDemoRecord).length;
  const masteredRecords = records.filter((record) => record.status === 'mastered');

  function startMasteredRecheck() {
    if (masteredRecords.length === 0) {
      return;
    }
    // 优先挑选最早更新的阶段掌握题回炉（最久没碰的题最容易遗忘）
    const oldest = [...masteredRecords].sort(
      (a, b) => new Date(a.updatedAt).getTime() - new Date(b.updatedAt).getTime(),
    )[0];
    if (oldest) {
      navigate(`/practice/${oldest.id}?recheck=1`);
    }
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
  const isEmpty = records.length === 0;

  const lead = isEmpty
    ? '点击「开始做题」进入纯净做题画面：答对自动记为已会并换下一题，答错一键记入错题本并开始 1·3·7·14·30 天长周期变式回测。'
    : actionableCount > 0
      ? `现在先完成 ${actionableCount} 条到期回测。点下方主按钮直接开始，回测期间自动隐藏上次解析，答对进入下一阶段，答错退回待复训。`
      : pendingCount > 0
        ? `今天没有到期回测，还有 ${pendingCount} 条错题待定位或待复训。点下方主按钮即可继续。`
        : nextUpcoming
          ? `今天的任务已经清空。下一次回测在 ${formatDueTime(nextUpcoming.dueAt)}。`
          : '今天的任务已经清空，所有回测都已按 1、3、7、14、30 天长周期完成。';

  function loadDemoDirectly() {
    const result = store.loadDemoRecords();
    void pruneUnusedCustomImages(collectReferencedImageIds(store.getSnapshot().records));
    if (result.ok) {
      setAnnouncement(
        `已载入 ${DEMO_RECORD_COUNT} 条演示记录，现在可以直接点下方「现在先做这一题」体验回测；熟悉后随时可在错题本一键清空。`,
      );
      return;
    }
    setAnnouncement(`演示数据已在当前页面生效，但未写入本地存储。${result.message ?? ''}`);
  }

  function enterScreenMode() {
    setIntroOpen(false);
    navigate('/screen');
  }

  return (
    <WorkbenchPage
      aside={
        <>
          {isEmpty ? (
            <AsideBlock title="3 步上手">
              <ol className="space-y-2">
                <li>
                  <span className="font-medium text-ink">1. 点击「开始做题」</span>
                  <span className="block text-[12px] leading-5 text-ink/50">
                    进入无干扰做题画面，全库 {total} 道题可按模块切换或换题。
                  </span>
                </li>
                <li>
                  <span className="font-medium text-ink">2. 答对记已会，答错一键录错</span>
                  <span className="block text-[12px] leading-5 text-ink/50">
                    答错自动带入错选项，一步定位错因后立即变式复训。
                  </span>
                </li>
                <li>
                  <span className="font-medium text-ink">3. 按 1·3·7·14·30 天回测巩固</span>
                  <span className="block text-[12px] leading-5 text-ink/50">
                    长周期五轮抽查通过进入「阶段掌握」，考前仍可随时回炉自测。
                  </span>
                </li>
              </ol>
              {passedCount > 0 ? (
                <p className="mt-3 border-t border-ink/10 pt-2 text-[13px] text-ink/75">
                  当前已会：<Marker>{passedCount}</Marker> / {total} 题
                </p>
              ) : null}
            </AsideBlock>
          ) : (
            <AsideBlock title="今日概览">
              <dl className="space-y-0">
                {[
                  { label: '今日到期回测', value: due.dueToday.length, mark: due.dueToday.length > 0 },
                  { label: '逾期未回测', value: due.overdue.length, signal: due.overdue.length > 0 },
                  { label: WRONG_QUESTION_STATUS_LABELS.needs_diagnosis, value: counts.needs_diagnosis },
                  { label: WRONG_QUESTION_STATUS_LABELS.needs_practice, value: counts.needs_practice },
                  { label: WRONG_QUESTION_STATUS_LABELS.waiting_review, value: counts.waiting_review },
                  { label: WRONG_QUESTION_STATUS_LABELS.mastered, value: counts.mastered },
                  ...(passedCount > 0 ? [{ label: '初筛已会', value: passedCount }] : []),
                ].map((item) => (
                  <div
                    key={item.label}
                    className="flex items-baseline justify-between gap-3 border-b border-ink/10 py-1.5 last:border-b-0"
                  >
                    <dt className={item.signal ? 'text-signal' : undefined}>{item.label}</dt>
                    <dd
                      className={`text-[17px] font-semibold tabular-nums ${
                        item.signal ? 'text-signal' : 'text-ink'
                      }`}
                    >
                      {item.mark ? <Marker>{item.value}</Marker> : item.value}
                    </dd>
                  </div>
                ))}
              </dl>
              <p className="mt-2 text-[12px] leading-5 text-ink/40">
                数量与错题本、学习记录取自同一份本地记录。
              </p>
            </AsideBlock>
          )}

          <AsideBlock title="回测规则">
            <p>相邻回测间隔依次为 1、3、7、14、30 天（前 3 轮短期巩固，后 2 轮长周期抽查）。</p>
            <p className="mt-1.5">回测期间自动隐藏上一次解析；答对进入下一阶段，答错退回「待复训」并累计复发。</p>
            <p className="mt-1.5">全部 5 轮通过后进入「阶段掌握」，考前可随时抽新变式回炉检验。</p>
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
      <PageHeading
        kicker={isEmpty ? `今日 · ${dateLabel}` : dateLabel}
        title={isEmpty ? '开始第一道错题复训' : '今日'}
        lead={lead}
      />

      <WorkflowRibbon mode="overview" stages={stages} empty={isEmpty} />

      {announcement ? (
        <p
          role="status"
          className="mt-5 border-l-2 border-ink bg-mark/40 py-2.5 pl-3 pr-3 text-[14px] leading-6 text-ink"
        >
          {announcement}
        </p>
      ) : null}

      {isEmpty ? (
        <div className="mt-7 space-y-5">
          <section className="border-2 border-ink bg-paper p-6" aria-labelledby="start-screen-heading">
            <div className="flex flex-wrap items-baseline justify-between gap-2">
              <h3 id="start-screen-heading" className="text-[20px] font-semibold text-ink">
                进入纯净做题，找出真正会错的题
              </h3>
              {passedCount > 0 ? (
                <span className="text-[13px] tabular-nums text-ink/55">
                  已会 {passedCount}/{total} 题
                </span>
              ) : null}
            </div>
            <p className="mt-2 text-[15px] leading-7 text-ink/65">
              {bandConfig
                ? `已按你的「${bandConfig.rangeLabel} · ${bandConfig.title}」区间精准定制 ${matchedTotal} 道${DIFFICULTY_LABELS[bandConfig.targetDifficulty]}题（全库共 ${total} 题，做题时可随时切换难度）。`
                : `系统从全部 ${total} 道高考物理高频题中出题，做题时界面无多余干扰；答对自动记住已会，答错一键加入错题本。`}
            </p>
            <div className="mt-5 flex flex-wrap items-center justify-between gap-3">
              <button
                type="button"
                onClick={() => scoreStore.resetDecision()}
                className="inline-flex min-h-[44px] items-center text-[13px] text-ink/55 hover:text-ink"
              >
                <span className="note-underline">重新选择分数段</span>
              </button>
              <div className="flex flex-wrap items-center justify-end gap-3">
                <Link
                  to="/bank"
                  className="inline-flex min-h-[48px] items-center justify-center border border-ink/30 bg-paper px-4 text-[15px] font-medium text-ink hover:border-ink hover:bg-mist"
                >
                  先浏览全部 {total} 题
                </Link>
                <button
                  type="button"
                  onClick={() => setCustomEntryOpen(true)}
                  className="inline-flex min-h-[48px] items-center justify-center border border-ink/50 bg-paper px-4 text-[15px] font-medium text-ink hover:border-ink hover:bg-mark/50"
                >
                  录入我的错题
                </button>
                <button
                  type="button"
                  onClick={() => setIntroOpen(true)}
                  className="inline-flex min-h-[48px] items-center justify-center border border-ink bg-ink px-6 text-[15px] font-medium text-paper hover:bg-ink/80 active:bg-ink/70"
                >
                  开始做题 →
                </button>
              </div>
            </div>
          </section>

          <div className="flex flex-col gap-3 border border-ink/20 bg-mist/40 px-4 py-4 sm:flex-row sm:items-center sm:justify-between sm:px-5">
            <div className="min-w-0">
              <p className="text-[15px] font-medium leading-6 text-ink">
                想先看完整 1·3·7·14·30 天回测效果？一键载入 {DEMO_RECORD_COUNT} 条演示记录
              </p>
              <p className="mt-0.5 text-[13px] leading-5 text-ink/55">
                包含今日到期、逾期回测、待复训和阶段掌握示例，随时可在「错题本」一键清空恢复空白。
              </p>
            </div>
            <button
              type="button"
              onClick={loadDemoDirectly}
              className="inline-flex min-h-[44px] shrink-0 items-center justify-center border border-ink/40 bg-paper px-4 text-[14px] font-medium text-ink hover:border-ink hover:bg-mark/50"
            >
              一键体验演示数据
            </button>
          </div>
        </div>
      ) : (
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
                    <span className="bg-mark px-1.5 py-0.5 font-semibold text-ink">
                      现在先做这一题
                    </span>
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
                    onClick={() => setIntroOpen(true)}
                    className="inline-flex min-h-[44px] items-center justify-center border border-ink bg-ink px-5 text-[15px] font-medium text-paper hover:bg-ink/80"
                  >
                    开始做题 →
                  </button>
                </div>
              </div>
            )}
          </section>

          {masteredRecords.length > 0 ? (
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
                    阶段掌握题回炉（共 {masteredRecords.length} 题）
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
                    onClick={startMasteredRecheck}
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
                onClick={() => setIntroOpen(true)}
                className="inline-flex min-h-[44px] items-center text-[14px] text-ink/65 hover:text-ink"
              >
                <span className="note-underline">想继续排查新题？开始做题 →</span>
              </button>
              <button
                type="button"
                onClick={() => setCustomEntryOpen(true)}
                className="inline-flex min-h-[44px] items-center justify-center border border-ink/35 bg-paper px-4 text-[14px] font-medium text-ink hover:border-ink hover:bg-mark/50"
              >
                + 录入我的试卷错题
              </button>
            </div>
          ) : null}
        </>
      )}

      <CustomWrongDialog
        open={customEntryOpen}
        onClose={() => setCustomEntryOpen(false)}
      />

      <Modal
        open={introOpen}
        title="做题说明"
        subtitle={`共 ${total} 道高考物理高频题，进入后为无干扰做题画面`}
        onClose={() => setIntroOpen(false)}
        footer={
          <>
            <Button variant="secondary" onClick={() => setIntroOpen(false)}>
              取消
            </Button>
            <Button variant="primary" onClick={enterScreenMode}>
              我知道了
            </Button>
          </>
        }
      >
        <ol className="space-y-2.5 text-[15px] leading-7 text-ink/85">
          <li>1. 每次呈现一道完整单选题，可随时按模块筛选或点「换一题」。</li>
          <li>2. 答对后系统自动记为「已会」并跳过，后续不再重复出现。</li>
          <li>3. 答错后可一键加入错题本并定位错因，进入 1·3·7·14·30 天变式回测。</li>
        </ol>
      </Modal>
    </WorkbenchPage>
  );
}
