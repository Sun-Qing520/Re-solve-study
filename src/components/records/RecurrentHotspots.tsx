import { Link } from 'react-router-dom';
import { ERROR_TYPE_LABELS, WRONG_QUESTION_STATUS_LABELS } from '../../data/labels';
import { findQuestionById } from '../../data/questions';
import type { topRecurrentRecords } from '../../lib/reviewStats';

interface RecurrentHotspotsProps {
  readonly recurrentList: ReturnType<typeof topRecurrentRecords>;
}

/** 薄弱项复盘：高频复发清单（有复发才显示，考前最优先盯防）。 */
export function RecurrentHotspots({ recurrentList }: RecurrentHotspotsProps) {
  if (recurrentList.length === 0) {
    return null;
  }
  return (
    <section className="mt-9" aria-labelledby="recurrent-hotspots">
      <div className="flex items-baseline justify-between border-b border-ink pb-2">
        <h3 id="recurrent-hotspots" className="text-base font-semibold">
          高频复发 · 考前重点盯防
        </h3>
        <p className="text-[13px] text-signal">共 {recurrentList.length} 道曾回测答错</p>
      </div>
      <ul>
        {recurrentList.map((record) => {
          const question = findQuestionById(record.templateId);
          if (!question) {
            return null;
          }
          return (
            <li
              key={record.id}
              className="flex flex-wrap items-center justify-between gap-3 border-b border-ink/10 py-3.5"
            >
              <div className="min-w-0">
                <p className="text-[15px] leading-6 text-ink">
                  <span className="mr-2 font-mono text-[13px] text-ink/45">{question.id}</span>
                  <span className="font-medium">{question.title}</span>
                  {record.customQuestion ? (
                    <span className="ml-2 border border-ink/35 bg-mark/60 px-1.5 py-0.5 text-[11px] font-medium text-ink">
                      自有错题
                      {record.customQuestion.sourceLabel
                        ? ` · ${record.customQuestion.sourceLabel}`
                        : ''}
                    </span>
                  ) : null}
                  <span className="ml-2 text-[13px] font-semibold text-signal">
                    复发 {record.recurrenceCount} 次
                  </span>
                </p>
                <p className="mt-0.5 text-[13px] leading-5 text-ink/50">
                  {question.module}
                  {record.selfReportedErrorType
                    ? ` · 错因：${ERROR_TYPE_LABELS[record.selfReportedErrorType]}`
                    : ' · 尚未定位错因'}
                  {` · 当前 ${WRONG_QUESTION_STATUS_LABELS[record.status]}`}
                </p>
              </div>
              <Link
                to={`/practice/${record.id}`}
                className="inline-flex min-h-[44px] shrink-0 items-center text-[14px] font-medium text-ink"
              >
                <span className="note-underline">立即复盘 →</span>
              </Link>
            </li>
          );
        })}
      </ul>
    </section>
  );
}
