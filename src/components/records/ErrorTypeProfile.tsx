import { Link } from 'react-router-dom';
import { ERROR_TYPE_LABELS } from '../../data/labels';
import type { summarizeErrorTypes } from '../../lib/reviewStats';
import { Marker } from '../Workbench';

interface ErrorTypeProfileProps {
  readonly errorProfile: ReturnType<typeof summarizeErrorTypes>;
}

/** 薄弱项复盘：6 大错因画像。 */
export function ErrorTypeProfile({ errorProfile }: ErrorTypeProfileProps) {
  return (
    <section className="mt-9" aria-labelledby="error-type-profile">
      <div className="flex items-baseline justify-between border-b border-ink pb-2">
        <h3 id="error-type-profile" className="text-base font-semibold">
          错因画像
        </h3>
        <p className="text-[13px] text-ink/45">
          已定位 {errorProfile.diagnosedCount} 条
          {errorProfile.undiagnosedCount > 0 ? ` · 待定位 ${errorProfile.undiagnosedCount} 条` : ''}
        </p>
      </div>

      {errorProfile.diagnosedCount === 0 ? (
        <div className="border-b border-ink/10 py-4 text-[14px] leading-6 text-ink/55">
          <p>还没有完成错因定位的记录。定位错因后，这里会自动统计你最常踩的物理坑点。</p>
          {errorProfile.undiagnosedCount > 0 ? (
            <Link
              to="/wrong?filter=needs_diagnosis"
              className="mt-2 inline-flex min-h-[44px] items-center text-[14px] font-medium text-ink"
            >
              <span className="note-underline">
                去定位 {errorProfile.undiagnosedCount} 条待定位错题 →
              </span>
            </Link>
          ) : null}
        </div>
      ) : (
        <>
          {errorProfile.topErrorType ? (
            <p className="mt-3 text-[14px] leading-6 text-ink/75">
              当前最高频错因：
              <Marker>{ERROR_TYPE_LABELS[errorProfile.topErrorType]}</Marker>
              ，建议复训与考前审题时优先核对这一项。
            </p>
          ) : null}
          <ul className="mt-2">
            {errorProfile.items.map((item) => {
              const percent = Math.round(item.share * 100);
              const isTop = item.errorType === errorProfile.topErrorType && item.count > 0;
              return (
                <li key={item.errorType} className="border-b border-ink/10 py-3">
                  <div className="flex flex-wrap items-baseline justify-between gap-2">
                    <span
                      className={`text-[15px] ${
                        item.count > 0 ? 'font-medium text-ink' : 'text-ink/40'
                      }`}
                    >
                      {ERROR_TYPE_LABELS[item.errorType]}
                      {isTop ? (
                        <span className="ml-2 bg-mark px-1.5 py-0.5 text-[11px] font-normal text-ink">
                          高频
                        </span>
                      ) : null}
                    </span>
                    <span className="text-[13px] tabular-nums text-ink/65">
                      {item.count} 条（{percent}%）
                      {item.activeCount > 0 ? ` · 未掌握 ${item.activeCount}` : ''}
                      {item.recurrenceTotal > 0 ? (
                        <span className="ml-1.5 text-signal">复发 {item.recurrenceTotal} 次</span>
                      ) : null}
                    </span>
                  </div>
                  <div
                    aria-hidden="true"
                    className="mt-2 h-1.5 w-full bg-mist"
                  >
                    <div
                      className={`h-full ${isTop ? 'bg-ink' : 'bg-ink/45'}`}
                      style={{ width: `${percent}%` }}
                    />
                  </div>
                </li>
              );
            })}
          </ul>
        </>
      )}
    </section>
  );
}
