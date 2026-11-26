import { Link } from 'react-router-dom';
import { DemoBadge } from '../components/DemoBadge';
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

function StatCard({ label, value }: { label: string; value: number }) {
  return (
    <div className="rounded-md bg-slate-50 px-2 py-3">
      <dt className="text-xs text-slate-500">{label}</dt>
      <dd className="mt-1 text-lg font-semibold text-slate-900">{value}</dd>
    </div>
  );
}

function ReviewRow({ record, action }: { record: WrongQuestion; action: 'start' | 'time' }) {
  const question = findQuestionById(record.templateId);
  if (!question) {
    return null;
  }
  return (
    <li className="rounded-lg border border-slate-200 bg-white px-3 py-2">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="min-w-0">
          <p className="font-mono text-xs text-slate-500">{question.id}</p>
          <p className="text-sm text-slate-900">{question.title}</p>
          <p className="mt-0.5 text-xs text-slate-500">
            {reviewStageLabel(record.reviewStage)}｜{formatDueTime(record.dueAt)}
          </p>
        </div>
        {action === 'start' ? (
          <Link
            to={`/practice/${record.id}`}
            className="inline-flex min-h-[44px] shrink-0 items-center rounded-md border border-slate-800 bg-slate-800 px-3 text-sm font-medium text-white hover:bg-slate-700"
          >
            开始回测
          </Link>
        ) : (
          <span className="inline-flex min-h-[44px] shrink-0 items-center text-xs text-slate-500">
            未到期
          </span>
        )}
      </div>
    </li>
  );
}

export function TodayPage() {
  const { total, moduleCounts } = useQuestionBank();
  const { records } = useWrongQuestions();
  const moduleSummary = moduleCounts.map((entry) => `${entry.module} ${entry.count} 道`).join('、');
  const now = new Date();
  const snapshot = snapshotRecords(records, now);
  const { due, counts } = snapshot;
  const pendingList = records.filter(
    (record) => record.status === 'needs_diagnosis' || record.status === 'needs_practice',
  );

  return (
    <div className="space-y-4">
      <header>
        <h2 className="text-base font-semibold text-slate-900">今日</h2>
        <p className="mt-1 text-sm text-slate-600">
          {due.actionable.length > 0
            ? `今天有 ${due.actionable.length} 条回测可以开始。`
            : counts.needs_diagnosis + counts.needs_practice > 0
              ? '今天没有到期的回测，但有错题等你处理。'
              : '今天没有需要你处理的回测。'}
        </p>
      </header>

      {records.length === 0 ? (
        <section className="space-y-2 rounded-lg border border-slate-200 bg-white p-3">
          <p className="text-sm leading-6 text-slate-700">
            还没有错题记录。可以先从题模型库录入一条真实错题，或在错题本里载入标注清楚的演示数据试用完整流程。
          </p>
          <div className="flex flex-wrap gap-2">
            <Link
              to="/bank"
              className="inline-flex min-h-[44px] items-center rounded-md bg-slate-800 px-4 text-sm font-medium text-white hover:bg-slate-700"
            >
              浏览题模型库
            </Link>
            <Link
              to="/wrong"
              className="inline-flex min-h-[44px] items-center rounded-md border border-slate-300 bg-white px-4 text-sm font-medium text-slate-700 hover:bg-slate-100"
            >
              去错题本
            </Link>
          </div>
        </section>
      ) : null}

      <section className="rounded-lg border border-slate-200 bg-white p-3">
        <h3 className="text-sm font-medium text-slate-900">我的进度</h3>
        <dl className="mt-2 grid grid-cols-3 gap-2 text-center">
          <StatCard label="今日到期" value={due.dueToday.length} />
          <StatCard label="逾期未回测" value={due.overdue.length} />
          <StatCard label={WRONG_QUESTION_STATUS_LABELS.needs_diagnosis} value={counts.needs_diagnosis} />
          <StatCard label={WRONG_QUESTION_STATUS_LABELS.needs_practice} value={counts.needs_practice} />
          <StatCard label={WRONG_QUESTION_STATUS_LABELS.waiting_review} value={counts.waiting_review} />
          <StatCard label={WRONG_QUESTION_STATUS_LABELS.mastered} value={counts.mastered} />
        </dl>
        <p className="mt-2 text-xs text-slate-500">
          数量与错题本、学习记录取自同一份本地记录；「今日到期」只统计已到点的回测。
        </p>
      </section>

      <section className="space-y-2">
        <h3 className="text-sm font-medium text-slate-900">可开始的回测</h3>
        {due.actionable.length === 0 ? (
          <p className="rounded-md border border-slate-200 bg-white px-3 py-2 text-sm text-slate-700">
            当前没有到期或逾期的回测，到时间后会自动出现在这里。
          </p>
        ) : (
          <ul className="space-y-2">
            {due.actionable.map((record) => (
              <ReviewRow key={record.id} record={record} action="start" />
            ))}
          </ul>
        )}
        {due.overdue.length > 0 ? (
          <p className="text-xs text-slate-500">
            其中 {due.overdue.length} 条已逾期：逾期不会自动跳过，答错仍会退回「待复训」并累计复发次数。
          </p>
        ) : null}
      </section>

      {due.upcoming.length > 0 ? (
        <section className="space-y-2">
          <h3 className="text-sm font-medium text-slate-900">还没到期的回测</h3>
          <ul className="space-y-2">
            {due.upcoming.map((record) => (
              <ReviewRow key={record.id} record={record} action="time" />
            ))}
          </ul>
          <p className="text-xs text-slate-500">未到期只提供回测时间，不提供提前作答的入口。</p>
        </section>
      ) : null}

      {pendingList.length > 0 ? (
        <section className="space-y-2">
          <h3 className="text-sm font-medium text-slate-900">待处理错题</h3>
          <ul className="space-y-2">
            {pendingList.map((record) => {
              const question = findQuestionById(record.templateId);
              if (!question) {
                return null;
              }
              const to =
                record.status === 'needs_practice'
                  ? `/practice/${record.id}`
                  : `/wrong?focus=${encodeURIComponent(record.id)}`;
              return (
                <li key={record.id} className="rounded-lg border border-slate-200 bg-white px-3 py-2">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="min-w-0">
                      <p className="font-mono text-xs text-slate-500">{question.id}</p>
                      <p className="text-sm text-slate-900">{question.title}</p>
                      <p className="mt-0.5 text-xs text-slate-500">
                        {WRONG_QUESTION_STATUS_LABELS[record.status]}
                      </p>
                    </div>
                    <Link
                      to={to}
                      className="inline-flex min-h-[44px] shrink-0 items-center rounded-md border border-slate-800 bg-slate-800 px-3 text-sm font-medium text-white hover:bg-slate-700"
                    >
                      {record.status === 'needs_practice' ? '去复训' : '去定位错因'}
                    </Link>
                  </div>
                </li>
              );
            })}
          </ul>
        </section>
      ) : null}

      <section className="rounded-lg border border-slate-200 bg-white p-3">
        <h3 className="text-sm font-medium text-slate-900">回测规则</h3>
        <p className="mt-1 text-sm leading-6 text-slate-700">
          当前产品规则：同一条错题的相邻回测间隔依次为 1、3、7 天；回测答对进入下一阶段，完成第 3
          次回测后标记为已掌握；任意阶段答错都退回「待复训」，回测阶段重置并从复训通过后的第 1
          天重新开始，同时累计一次复发。
        </p>
        <p className="mt-2 text-xs leading-5 text-slate-500">
          状态流转为 needs_diagnosis → needs_practice → waiting_review → mastered，
          当天复训通过只算「当次复训通过」。
        </p>
      </section>

      <section className="rounded-lg border border-slate-200 bg-white p-3">
        <div className="flex items-center gap-2">
          <h3 className="text-sm font-medium text-slate-900">题库就绪情况</h3>
          <DemoBadge />
        </div>
        <p className="mt-1 text-sm text-slate-700">
          已导入 {total} 道种子题（{moduleSummary}）。
        </p>
        <div className="mt-3 flex flex-wrap gap-2">
          <Link
            to="/bank"
            className="inline-flex min-h-[44px] items-center rounded-md bg-slate-800 px-4 text-sm font-medium text-white hover:bg-slate-700"
          >
            浏览题模型库
          </Link>
          <Link
            to="/wrong"
            className="inline-flex min-h-[44px] items-center rounded-md border border-slate-300 bg-white px-4 text-sm font-medium text-slate-700 hover:bg-slate-100"
          >
            查看错题本
          </Link>
        </div>
      </section>
    </div>
  );
}
