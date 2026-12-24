import { Link } from 'react-router-dom';
import { isDemoRecord } from '../../data/demoRecords';
import { WRONG_QUESTION_STATUS_LABELS } from '../../data/labels';
import { findQuestionById } from '../../data/questions';
import type { recentAttemptEntries } from '../../lib/reviewStats';
import { variantModeLabel } from '../../lib/variantFlow';
import type { AttemptKind } from '../../types/wrongQuestion';

const ATTEMPT_KIND_LABELS: Record<AttemptKind, string> = {
  practice: '复训',
  review: '延迟回测',
};

function formatTime(iso: string): string {
  const date = new Date(iso);
  return Number.isNaN(date.getTime()) ? iso : date.toLocaleString('zh-CN', { hour12: false });
}

interface RecentAttemptsProps {
  readonly recentAttempts: ReturnType<typeof recentAttemptEntries>;
  readonly recordCount: number;
}

/** 每道题最近一次尝试记录，以及无记录时的下一步入口。 */
export function RecentAttempts({ recentAttempts, recordCount }: RecentAttemptsProps) {
  return (
    <section className="mt-9" aria-labelledby="recent-attempts">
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
                    {ATTEMPT_KIND_LABELS[attempt.kind]}·
                    {variantModeLabel(attempt.variant, attempt.kind)}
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
                  {record.customQuestion ? (
                    <span className="ml-2 border border-ink/35 bg-mark/60 px-1.5 py-0.5 text-[11px] font-medium text-ink">
                      自有错题
                      {record.customQuestion.sourceLabel
                        ? ` · ${record.customQuestion.sourceLabel}`
                        : ''}
                    </span>
                  ) : null}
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
        {recordCount === 0 ? (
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
  );
}
