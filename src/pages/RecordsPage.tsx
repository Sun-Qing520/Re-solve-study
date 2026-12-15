import { Link } from 'react-router-dom';
import { DemoBadge } from '../components/DemoBadge';
import { AsideBlock, Marker, PageHeading, WorkbenchPage } from '../components/Workbench';
import { isDemoRecord } from '../data/demoRecords';
import { WRONG_QUESTION_STATUS_DESCRIPTIONS, WRONG_QUESTION_STATUS_LABELS } from '../data/labels';
import { findQuestionById } from '../data/questions';
import { useNow } from '../hooks/useNow';
import { useQuestionBank } from '../hooks/useQuestionBank';
import { useWrongQuestions } from '../hooks/useWrongQuestions';
import { recentAttemptEntries, reviewPassRate, snapshotRecords } from '../lib/reviewStats';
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
  const now = useNow();
  const snapshot = snapshotRecords(records, now);
  const { counts, attempts } = snapshot;

  const passRate = reviewPassRate(records);
  const demoCount = records.filter(isDemoRecord).length;

  const personalByModule = PHYSICS_MODULES.map((module) => ({
    module,
    count: records.filter((record) => findQuestionById(record.templateId)?.module === module).length,
  })).filter((entry) => entry.count > 0);

  const recentAttempts = recentAttemptEntries(records, 10);

  const metrics = [
    {
      label: '总复训次数',
      value: String(attempts.practiceTotal),
      note: `答对 ${attempts.practiceCorrect} 次`,
      mark: false,
    },
    {
      label: '总回测次数',
      value: String(attempts.reviewTotal),
      note: `答对 ${attempts.reviewCorrect} 次`,
      mark: false,
    },
    {
      label: '回测通过率',
      value: passRate === null ? '暂无回测' : `${Math.round(passRate * 100)}%`,
      note: passRate === null ? '还没有任何延迟回测记录' : '只统计延迟回测，不含复训',
      mark: passRate !== null,
    },
    {
      label: '错误复发次数',
      value: String(snapshot.recurrenceTotal),
      note:
        snapshot.recurrenceTotal > 0 ? '回测答错后退回待复训' : '尚未发生回测答错',
      mark: false,
    },
  ] as const;

  return (
    <WorkbenchPage
      aside={
        <>
          <AsideBlock title="统计口径">
            <p>复训与回测分开计数；回测通过率只统计延迟回测，不被复训次数影响。</p>
            <p className="mt-1.5">没有回测时显示「暂无回测」，而不是误导性的 0%。</p>
            <p className="mt-1.5">
              错误复发 = 回测答错退回「待复训」的次数；已掌握 = 完成 1、3、7 天三次回测且全部答对。
            </p>
          </AsideBlock>

          <AsideBlock title="题库分布（演示数据）">
            <div className="mb-2">
              <DemoBadge />
            </div>
            <p>已导入 {total} 道种子题：</p>
            <ul className="mt-1 space-y-1">
              {moduleCounts.map((entry) => (
                <li key={entry.module} className="flex justify-between gap-3">
                  <span>{entry.module}</span>
                  <span className="tabular-nums text-ink/75">{entry.count} 道</span>
                </li>
              ))}
            </ul>
            <p className="mt-2 text-[12px] leading-5 text-ink/40">
              题库为内置演示内容，与你的个人记录分开统计。
            </p>
          </AsideBlock>

          <AsideBlock title="本地数据">
            <p>
              错题记录、状态与复训/回测尝试只保存在当前浏览器，清理浏览器数据会全部丢失，也不会跨设备同步。
            </p>
            <p className="mt-1.5">
              每道题的每次练习与回测都会锁定一份变式快照，连同答案与解析保存在本地；历史记录不会随后续生成而改变。
            </p>
          </AsideBlock>
        </>
      }
    >
      <PageHeading
        kicker="学习记录 · 只统计当前浏览器"
        title="学习记录"
        lead={`当前浏览器中共有 ${records.length} 条错题记录、复训 ${attempts.practiceTotal} 次、回测 ${attempts.reviewTotal} 次。`}
        meta={
          <>
            {demoCount > 0 ? (
              <>
                <DemoBadge />
                <span>其中 {demoCount} 条为演示记录</span>
              </>
            ) : (
              <span>数据只保存在这台设备的这个浏览器里</span>
            )}
          </>
        }
      />

      {problem ? (
        <p
          role="alert"
          className="mt-5 border-l-2 border-signal py-2 pl-3 text-[14px] leading-6 text-ink"
        >
          {problem}
        </p>
      ) : null}

      <dl className="mt-8 grid grid-cols-2 gap-px border border-ink/15 bg-ink/10 sm:grid-cols-4">
        {metrics.map((metric) => (
          <div key={metric.label} className="bg-paper px-4 py-4">
            <dt className="text-[13px] leading-5 text-ink/50">{metric.label}</dt>
            <dd className="mt-1.5 text-[26px] font-semibold leading-none tabular-nums text-ink">
              {metric.mark ? <Marker>{metric.value}</Marker> : metric.value}
            </dd>
            <p className="mt-2 text-[12px] leading-5 text-ink/45">{metric.note}</p>
          </div>
        ))}
      </dl>

      <section className="mt-8" aria-labelledby="status-distribution">
        <div className="flex items-baseline justify-between border-b border-ink pb-2">
          <h3 id="status-distribution" className="text-base font-semibold">
            状态分布
          </h3>
          <p className="text-[13px] text-ink/45">共 {records.length} 条</p>
        </div>
        <ul>
          {STATUS_ORDER.map((status) => (
            <li
              key={status}
              className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-4 border-b border-ink/10 py-3"
            >
              <div>
                <p className="text-[15px] leading-6 text-ink/80">
                  {WRONG_QUESTION_STATUS_LABELS[status]}
                </p>
                <p className="text-[12px] leading-5 text-ink/45">
                  {WRONG_QUESTION_STATUS_DESCRIPTIONS[status]}
                </p>
              </div>
              <span className="text-[20px] font-semibold leading-none tabular-nums text-ink">
                {counts[status]}
              </span>
            </li>
          ))}
        </ul>
        <p className="mt-2 text-[12px] leading-5 text-ink/45">
          数量与今日页、错题本一致；「已掌握」= 完成 1、3、7 天三次延迟回测且全部答对。
        </p>
        {personalByModule.length > 0 ? (
          <p className="mt-1.5 text-[13px] leading-6 text-ink/50">
            按模块：
            {personalByModule.map((entry) => `${entry.module} ${entry.count} 条`).join('、')}。
          </p>
        ) : null}
      </section>

      <section className="mt-8" aria-labelledby="recent-attempts">
        <div className="flex items-baseline justify-between border-b border-ink pb-2">
          <h3 id="recent-attempts" className="text-base font-semibold">
            每道题最近的尝试记录
          </h3>
          <p className="text-[13px] text-ink/45">最近 {recentAttempts.length} 条</p>
        </div>
        {recentAttempts.length === 0 ? (
          <p className="border-b border-ink/10 py-4 text-[15px] leading-7 text-ink/55">
            还没有作答记录。完成一次复训后，这里会出现每道题最近一次作答。
          </p>
        ) : (
          <ul>
            {recentAttempts.map(({ record, attempt }) => {
              const question = findQuestionById(record.templateId);
              if (!question) {
                return null;
              }
              return (
                <li key={record.id} className="border-b border-ink/10 py-4">
                  <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-[13px] leading-5">
                    <span className="font-medium text-ink/75">
                      {ATTEMPT_KIND_LABELS[attempt.kind]}·{variantModeLabel(attempt.variant, attempt.kind)}
                    </span>
                    <span className={attempt.isCorrect ? 'text-ink/55' : 'text-signal'}>
                      {attempt.isCorrect ? '✓ 答对' : '× 答错'}
                    </span>
                    <span className="text-ink/40">{formatTime(attempt.answeredAt)}</span>
                    {isDemoRecord(record) ? (
                      <span className="text-[12px] text-ink/35">演示记录</span>
                    ) : null}
                  </div>
                  <p className="mt-1 text-[15px] leading-6 text-ink">
                    <span className="mr-2 font-mono text-[13px] text-ink/40">{question.id}</span>
                    {question.title}
                  </p>
                  <div className="mt-1 flex flex-wrap items-center gap-x-3 gap-y-1 text-[13px] leading-6 text-ink/50">
                    <span>选 {attempt.selectedOptionId}</span>
                    <span>当前 {WRONG_QUESTION_STATUS_LABELS[record.status]}</span>
                    <span>累计尝试 {record.attempts.length} 次</span>
                    <Link to={`/practice/${record.id}`} className="text-ink/65 hover:text-ink">
                      <span className="note-underline">查看这道题</span>
                    </Link>
                  </div>
                </li>
              );
            })}
          </ul>
        )}
        <div className="mt-4 flex flex-wrap gap-2">
          {records.length === 0 ? (
            <>
              <Link
                to="/bank"
                className="inline-flex min-h-[44px] items-center justify-center border border-ink bg-ink px-4 text-[15px] font-medium text-paper hover:bg-ink/80"
              >
                去题模型库选第一道题 →
              </Link>
              <Link
                to="/"
                className="inline-flex min-h-[44px] items-center justify-center border border-ink/30 px-4 text-[15px] font-medium text-ink hover:border-ink hover:bg-mist"
              >
                回今日页一键体验
              </Link>
            </>
          ) : (
            <Link
              to="/wrong"
              className="inline-flex min-h-[44px] items-center justify-center border border-ink/30 px-4 text-[15px] font-medium text-ink hover:border-ink hover:bg-mist"
            >
              去错题本处理
            </Link>
          )}
        </div>
      </section>
    </WorkbenchPage>
  );
}