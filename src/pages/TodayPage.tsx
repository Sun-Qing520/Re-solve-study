import { Link } from 'react-router-dom';
import { DemoBadge } from '../components/DemoBadge';
import { WRONG_QUESTION_STATUS_LABELS } from '../data/labels';
import { findQuestionById } from '../data/questions';
import { useQuestionBank } from '../hooks/useQuestionBank';
import { useWrongQuestions } from '../hooks/useWrongQuestions';
import { countByStatus, sortByUpdatedDesc } from '../lib/reviewStats';

export function TodayPage() {
  const { total, moduleCounts } = useQuestionBank();
  const { records } = useWrongQuestions();
  const moduleSummary = moduleCounts.map((entry) => `${entry.module} ${entry.count} 道`).join('、');
  const counts = countByStatus(records);
  const pending = sortByUpdatedDesc(
    records.filter((record) => record.status === 'needs_diagnosis' || record.status === 'needs_practice'),
  );

  return (
    <div className="space-y-4">
      <header>
        <h2 className="text-base font-semibold text-slate-900">今日</h2>
        <p className="mt-1 text-sm text-slate-600">
          {pending.length === 0
            ? '今天没有需要你处理的错题。'
            : `今天有 ${pending.length} 条错题等你处理。`}
        </p>
      </header>

      <section className="rounded-lg border border-slate-200 bg-white p-3">
        <h3 className="text-sm font-medium text-slate-900">我的进度</h3>
        <dl className="mt-2 grid grid-cols-3 gap-2 text-center">
          <div className="rounded-md bg-slate-50 px-2 py-3">
            <dt className="text-xs text-slate-500">{WRONG_QUESTION_STATUS_LABELS.needs_diagnosis}</dt>
            <dd className="mt-1 text-lg font-semibold text-slate-900">{counts.needs_diagnosis}</dd>
          </div>
          <div className="rounded-md bg-slate-50 px-2 py-3">
            <dt className="text-xs text-slate-500">{WRONG_QUESTION_STATUS_LABELS.needs_practice}</dt>
            <dd className="mt-1 text-lg font-semibold text-slate-900">{counts.needs_practice}</dd>
          </div>
          <div className="rounded-md bg-slate-50 px-2 py-3">
            <dt className="text-xs text-slate-500">{WRONG_QUESTION_STATUS_LABELS.waiting_review}</dt>
            <dd className="mt-1 text-lg font-semibold text-slate-900">{counts.waiting_review}</dd>
          </div>
        </dl>
      </section>

      {pending.length > 0 ? (
        <section className="space-y-2">
          <h3 className="text-sm font-medium text-slate-900">待处理错题</h3>
          <ul className="space-y-2">
            {pending.map((record) => {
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
        <h3 className="text-sm font-medium text-slate-900">今日回测</h3>
        <p className="mt-1 text-sm leading-6 text-slate-700">
          当前到期回测：0 道。本阶段只完成「记录错题 → 错因自评 → 原题校正练习 → 当次复训通过」，
          已通过复训的记录其回测时间仍为空（dueAt = null）。
        </p>
        <p className="mt-2 text-sm leading-6 text-slate-700">
          当前产品规则：同一条错题的相邻回测间隔依次为 1、3、7 天；回测答对进入下一阶段，答错返回
          needs_practice 并重置回测阶段。错题状态流转为 needs_diagnosis → needs_practice →
          waiting_review → mastered。延迟回测调度在下一阶段接入。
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
