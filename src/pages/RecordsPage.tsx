import { Link } from 'react-router-dom';
import { DemoBadge } from '../components/DemoBadge';
import { WRONG_QUESTION_STATUS_LABELS } from '../data/labels';
import { findQuestionById } from '../data/questions';
import { useQuestionBank } from '../hooks/useQuestionBank';
import { useWrongQuestions } from '../hooks/useWrongQuestions';
import { formatReviewPassRate, recentAttemptEntries, snapshotRecords } from '../lib/reviewStats';
import { variantModeLabel } from '../lib/variantFlow';
import { PHYSICS_MODULES } from '../types/question';
import type { AttemptKind, WrongQuestionStatus } from '../types/wrongQuestion';

const STATUS_ORDER: readonly WrongQuestionStatus[] = [
  'needs_diagnosis',
  'needs_practice',
  'waiting_review',
  'mastered',
];

const ATTEMPT_KIND_LABELS: Record<AttemptKind, string> = {
  practice: '复训',
  review: '延迟回测',
};

function formatTime(iso: string): string {
  const date = new Date(iso);
  return Number.isNaN(date.getTime()) ? iso : date.toLocaleString('zh-CN', { hour12: false });
}

export function RecordsPage() {
  const { total, moduleCounts } = useQuestionBank();
  const { records, problem } = useWrongQuestions();
  const snapshot = snapshotRecords(records, new Date());
  const { counts, attempts } = snapshot;

  const personalByModule = PHYSICS_MODULES.map((module) => ({
    module,
    count: records.filter((record) => findQuestionById(record.templateId)?.module === module).length,
  })).filter((entry) => entry.count > 0);

  const recentAttempts = recentAttemptEntries(records, 10);

  return (
    <div className="space-y-4">
      <header className="space-y-1">
        <h2 className="text-base font-semibold text-slate-900">学习记录</h2>
        <p className="text-sm text-slate-600">
          当前浏览器中共有 {records.length} 条错题记录、复训 {attempts.practiceTotal} 次、回测{' '}
          {attempts.reviewTotal} 次。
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
            「已掌握」= 完成 1、3、7 天三次延迟回测且全部答对；数量与今日页、错题本一致。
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
        <h3 className="text-sm font-medium text-slate-900">复训与回测</h3>
        <table className="mt-2 w-full border-collapse text-sm">
          <caption className="pb-2 text-left text-xs text-slate-500">
            回测通过率只统计延迟回测，不受复训次数影响。
          </caption>
          <tbody>
            <tr className="border-b border-slate-100">
              <td className="py-1.5 text-slate-800">总复训次数</td>
              <td className="py-1.5 text-slate-800">
                {attempts.practiceTotal} 次（答对 {attempts.practiceCorrect} 次）
              </td>
            </tr>
            <tr className="border-b border-slate-100">
              <td className="py-1.5 text-slate-800">总回测次数</td>
              <td className="py-1.5 text-slate-800">
                {attempts.reviewTotal} 次（答对 {attempts.reviewCorrect} 次）
              </td>
            </tr>
            <tr className="border-b border-slate-100">
              <td className="py-1.5 text-slate-800">回测通过率</td>
              <td className="py-1.5 text-slate-800">{formatReviewPassRate(records)}</td>
            </tr>
            <tr>
              <td className="py-1.5 text-slate-800">错误复发次数</td>
              <td className="py-1.5 text-slate-800">
                {snapshot.recurrenceTotal} 次
                {snapshot.recurrenceTotal > 0 ? '（回测答错后退回待复训）' : ''}
              </td>
            </tr>
          </tbody>
        </table>
        {personalByModule.length > 0 ? (
          <p className="mt-2 text-sm leading-6 text-slate-700">
            按模块：
            {personalByModule.map((entry) => `${entry.module} ${entry.count} 条`).join('、')}。
          </p>
        ) : null}
      </section>

      {recentAttempts.length > 0 ? (
        <section className="rounded-lg border border-slate-200 bg-white p-3">
          <h3 className="text-sm font-medium text-slate-900">每道题最近的尝试记录</h3>
          <p className="mt-1 text-xs text-slate-500">
            每道题只显示最近一次尝试，还没作答的记录不出现在这里；题面标注取自当次作答冻结的变式快照，
            历史记录不会随后续生成而改变。
          </p>
          <ul className="mt-2 space-y-2">
            {recentAttempts.map(({ record, attempt }) => {
              const question = findQuestionById(record.templateId);
              if (!question) {
                return null;
              }
              return (
                <li key={record.id} className="text-sm leading-6 text-slate-800">
                  <span className="font-mono text-xs text-slate-500">{question.id}</span>{' '}
                  {question.title} ｜ {ATTEMPT_KIND_LABELS[attempt.kind]}·
                  {variantModeLabel(attempt.variant, attempt.kind)}
                  {attempt.isCorrect ? '答对' : '答错'} ｜ {formatTime(attempt.answeredAt)} ｜ 当前{' '}
                  {WRONG_QUESTION_STATUS_LABELS[record.status]} ｜ 累计尝试 {record.attempts.length} 次
                  <Link
                    to={`/practice/${record.id}`}
                    className="ml-2 text-xs text-sky-700 underline"
                  >
                    查看
                  </Link>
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
          错题记录、状态与复训/回测尝试只保存在当前浏览器（localStorage），清理浏览器数据会全部丢失，
          也不会跨设备同步；换浏览器或设备后需要从空记录重新开始。
        </p>
        <p className="mt-1 text-sm leading-6 text-slate-700">
          T01、T02、T08 的每次练习与回测会锁定一份变式快照，连同答案与解析一起保存在本地，
          刷新页面或答错重试看到的都是同一道题；其余题模型仍按原题作答。
        </p>
      </section>
    </div>
  );
}
