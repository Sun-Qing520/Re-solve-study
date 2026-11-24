import { Link } from 'react-router-dom';
import { DemoBadge } from '../components/DemoBadge';
import { WRONG_QUESTION_STATUS_LABELS } from '../data/labels';
import { findQuestionById } from '../data/questions';
import { useQuestionBank } from '../hooks/useQuestionBank';
import { useWrongQuestions } from '../hooks/useWrongQuestions';
import { countByStatus, sortByUpdatedDesc, summarizeAttempts } from '../lib/reviewStats';
import { PHYSICS_MODULES } from '../types/question';
import type { WrongQuestionStatus } from '../types/wrongQuestion';

const STATUS_ORDER: readonly WrongQuestionStatus[] = [
  'needs_diagnosis',
  'needs_practice',
  'waiting_review',
  'mastered',
];

export function RecordsPage() {
  const { total, moduleCounts } = useQuestionBank();
  const { records, problem } = useWrongQuestions();
  const counts = countByStatus(records);
  const attempts = summarizeAttempts(records);

  const personalByModule = PHYSICS_MODULES.map((module) => ({
    module,
    count: records.filter((record) => findQuestionById(record.templateId)?.module === module).length,
  })).filter((entry) => entry.count > 0);

  const recent = sortByUpdatedDesc(records).slice(0, 10);

  return (
    <div className="space-y-4">
      <header className="space-y-1">
        <h2 className="text-base font-semibold text-slate-900">学习记录</h2>
        <p className="text-sm text-slate-600">
          当前浏览器中共有 {records.length} 条错题记录、{attempts.total} 次练习提交。
        </p>
        {problem ? (
          <p className="rounded-md border border-amber-200 bg-amber-50 px-3 py-2 text-sm text-amber-900">
            {problem}
          </p>
        ) : null}
      </header>

      <section className="rounded-lg border border-slate-200 bg-white p-3">
        <h3 className="text-sm font-medium text-slate-900">状态分布</h3>
        <table className="mt-2 w-full border-collapse text-sm">
          <caption className="pb-2 text-left text-xs text-slate-500">
            掌握确认需要完成 1、3、7 天延迟回测，将在下一阶段接入。
          </caption>
          <thead>
            <tr className="border-b border-slate-200 text-left text-xs text-slate-500">
              <th className="py-1 font-medium">状态</th>
              <th className="py-1 font-medium">条数</th>
            </tr>
          </thead>
          <tbody>
            {STATUS_ORDER.map((status) => (
              <tr key={status} className="border-b border-slate-100 last:border-0">
                <td className="py-1.5 text-slate-800">{WRONG_QUESTION_STATUS_LABELS[status]}</td>
                <td className="py-1.5 text-slate-800">{counts[status]}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </section>

      <section className="rounded-lg border border-slate-200 bg-white p-3">
        <h3 className="text-sm font-medium text-slate-900">练习提交</h3>
        <p className="mt-1 text-sm leading-6 text-slate-700">
          共 {attempts.total} 次提交，其中答对 {attempts.correct} 次、答错 {attempts.wrong} 次。
          每条记录提交前解锁的提示级别都随尝试一起保存。
        </p>
        {personalByModule.length > 0 ? (
          <p className="mt-2 text-sm leading-6 text-slate-700">
            按模块：
            {personalByModule.map((entry) => `${entry.module} ${entry.count} 条`).join('、')}。
          </p>
        ) : null}
      </section>

      {recent.length > 0 ? (
        <section className="rounded-lg border border-slate-200 bg-white p-3">
          <h3 className="text-sm font-medium text-slate-900">最近记录</h3>
          <ul className="mt-2 space-y-2">
            {recent.map((record) => {
              const question = findQuestionById(record.templateId);
              if (!question) {
                return null;
              }
              return (
                <li key={record.id} className="text-sm text-slate-800">
                  <span className="font-mono text-xs text-slate-500">{question.id}</span>{' '}
                  {question.title} ｜ {WRONG_QUESTION_STATUS_LABELS[record.status]} ｜ 尝试{' '}
                  {record.attempts.length} 次
                </li>
              );
            })}
          </ul>
          <Link
            to="/wrong"
            className="mt-3 inline-flex min-h-[44px] items-center rounded-md border border-slate-300 bg-white px-4 text-sm font-medium text-slate-700 hover:bg-slate-100"
          >
            去错题本处理
          </Link>
        </section>
      ) : null}

      <section className="rounded-lg border border-slate-200 bg-white p-3">
        <div className="flex items-center gap-2">
          <h3 className="text-sm font-medium text-slate-900">题库分布（演示数据）</h3>
          <DemoBadge />
        </div>
        <table className="mt-2 w-full border-collapse text-sm">
          <caption className="pb-2 text-left text-xs text-slate-500">
            已导入 {total} 道题，按模块统计。
          </caption>
          <thead>
            <tr className="border-b border-slate-200 text-left text-xs text-slate-500">
              <th className="py-1 font-medium">模块</th>
              <th className="py-1 font-medium">题数</th>
            </tr>
          </thead>
          <tbody>
            {moduleCounts.map((entry) => (
              <tr key={entry.module} className="border-b border-slate-100 last:border-0">
                <td className="py-1.5 text-slate-800">{entry.module}</td>
                <td className="py-1.5 text-slate-800">{entry.count}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </section>

      <section className="rounded-lg border border-slate-200 bg-white p-3">
        <h3 className="text-sm font-medium text-slate-900">数据说明</h3>
        <p className="mt-1 text-sm leading-6 text-slate-700">
          错题记录、状态与练习提交只保存在当前浏览器（localStorage），清理浏览器数据会全部丢失，
          也不会跨设备同步；换浏览器或设备后需要从空记录重新开始。
        </p>
      </section>
    </div>
  );
}
