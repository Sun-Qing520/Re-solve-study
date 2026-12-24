import { Link } from 'react-router-dom';
import type { summarizeModuleMastery } from '../../lib/reviewStats';

interface ModuleMasteryListProps {
  readonly moduleMastery: ReturnType<typeof summarizeModuleMastery>;
  readonly total: number;
}

/** 薄弱项复盘：5 大物理模块掌握度。 */
export function ModuleMasteryList({ moduleMastery, total }: ModuleMasteryListProps) {
  return (
    <section className="mt-9" aria-labelledby="module-mastery">
      <div className="flex items-baseline justify-between border-b border-ink pb-2">
        <h3 id="module-mastery" className="text-base font-semibold">
          物理模块掌握度
        </h3>
        <p className="text-[13px] text-ink/45">覆盖全库 {total} 道题模型</p>
      </div>
      <ul>
        {moduleMastery.map((entry) => {
          const masteryPct = Math.round(entry.masteryRate * 100);
          const passedTotal = entry.screenedPassed + entry.masteredWrong;
          return (
            <li key={entry.module} className="border-b border-ink/10 py-4">
              <div className="flex flex-wrap items-baseline justify-between gap-2">
                <div className="flex items-baseline gap-2.5">
                  <span className="text-[15px] font-semibold text-ink">{entry.module}</span>
                  <span className="text-[13px] tabular-nums text-ink/55">
                    已会/已掌握 {passedTotal}/{entry.bankTotal}（{masteryPct}%）
                  </span>
                  {entry.recurrenceTotal > 0 ? (
                    <span className="text-[12px] font-medium text-signal">
                      复发 {entry.recurrenceTotal} 次
                    </span>
                  ) : null}
                </div>
                <div className="flex flex-wrap items-center gap-3 text-[13px]">
                  {entry.wrongRecordCount > 0 ? (
                    <Link
                      to={`/wrong?module=${encodeURIComponent(entry.module)}`}
                      className="text-ink/75 hover:text-ink"
                    >
                      <span className="note-underline">看错题（{entry.wrongRecordCount}）</span>
                    </Link>
                  ) : null}
                  {entry.unscreened > 0 ? (
                    <Link
                      to={`/screen?module=${encodeURIComponent(entry.module)}`}
                      className="text-ink/60 hover:text-ink"
                    >
                      <span className="note-underline">去摸底（余 {entry.unscreened}）</span>
                    </Link>
                  ) : null}
                </div>
              </div>
              <div aria-hidden="true" className="mt-2 h-1.5 w-full bg-mist">
                <div className="h-full bg-ink" style={{ width: `${masteryPct}%` }} />
              </div>
              <p className="mt-2 text-[12px] leading-5 text-ink/50">
                初筛已会 {entry.screenedPassed} · 错题已掌握 {entry.masteredWrong} · 攻克中{' '}
                {entry.inProgressWrong} · 未筛查 {entry.unscreened}
              </p>
            </li>
          );
        })}
      </ul>
    </section>
  );
}
