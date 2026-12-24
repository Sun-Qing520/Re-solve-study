import { Link } from 'react-router-dom';
import { WRONG_QUESTION_FILTERS } from '../../lib/reviewStats';
import type { WrongQuestionFilter } from '../../lib/reviewStats';
import { PHYSICS_MODULES } from '../../types/question';
import type { PhysicsModule } from '../../types/question';
import type { WrongQuestionStatus } from '../../types/wrongQuestion';
import { FILTER_LABELS } from './filters';

interface WrongBookFilterBarProps {
  readonly recordCount: number;
  readonly counts: Readonly<Record<WrongQuestionStatus, number>>;
  readonly filter: WrongQuestionFilter;
  readonly moduleFilter: PhysicsModule | 'all';
  readonly visibleCount: number;
  readonly printPath: string;
  readonly applyFilter: (filter: WrongQuestionFilter) => void;
  readonly applyModuleFilter: (module: PhysicsModule | 'all') => void;
  readonly onOpenCustomEntry: () => void;
}

/** 错题本筛选栏：按状态 / 物理模块筛选，并提供打印讲义与录入入口。 */
export function WrongBookFilterBar({
  recordCount,
  counts,
  filter,
  moduleFilter,
  visibleCount,
  printPath,
  applyFilter,
  applyModuleFilter,
  onOpenCustomEntry,
}: WrongBookFilterBarProps) {
  return (
    <div className="mt-7 space-y-2 border-y border-ink/15 py-2">
      <div
        role="group"
        aria-label="按状态筛选"
        className="flex flex-wrap items-center justify-between gap-x-6 gap-y-1"
      >
        <div className="flex flex-wrap items-center gap-x-6">
          {WRONG_QUESTION_FILTERS.map((item) => {
            const count = item === 'all' ? recordCount : counts[item];
            const isActive = item === filter;
            return (
              <button
                key={item}
                type="button"
                aria-pressed={isActive}
                onClick={() => applyFilter(item)}
                className={`min-h-[44px] text-[15px] hover:text-ink ${
                  isActive ? 'text-ink' : 'text-ink/55'
                }`}
              >
                <span className={`note-underline ${isActive ? 'is-current font-semibold' : ''}`}>
                  {FILTER_LABELS[item]}
                  <span className="ml-1 align-super text-[11px] text-ink/40">{count}</span>
                </span>
              </button>
            );
          })}
        </div>
        <div className="flex flex-wrap items-center gap-2">
          {visibleCount > 0 ? (
            <Link
              to={printPath}
              className="inline-flex min-h-[40px] items-center border border-ink/30 px-3 text-[13px] font-medium text-ink hover:border-ink hover:bg-mist"
            >
              打印 A4 错题讲义（{visibleCount} 题）
            </Link>
          ) : null}
          <button
            type="button"
            onClick={onOpenCustomEntry}
            className="inline-flex min-h-[40px] items-center justify-center border border-ink bg-ink px-3.5 text-[13px] font-medium text-paper hover:bg-ink/80"
          >
            + 录入我的错题
          </button>
        </div>
      </div>

      {recordCount > 0 ? (
        <div
          role="group"
          aria-label="按物理模块筛选"
          className="flex flex-wrap items-center gap-x-4 gap-y-1 border-t border-ink/10 pt-1.5 text-[13px]"
        >
          <span className="font-kai text-ink/45">模块：</span>
          {(['all', ...PHYSICS_MODULES] as const).map((mod) => {
            const isActive = mod === moduleFilter;
            return (
              <button
                key={mod}
                type="button"
                aria-pressed={isActive}
                onClick={() => applyModuleFilter(mod)}
                className={`min-h-[36px] hover:text-ink ${
                  isActive ? 'font-semibold text-ink' : 'text-ink/50'
                }`}
              >
                <span className={`note-underline ${isActive ? 'is-current' : ''}`}>
                  {mod === 'all' ? '全部模块' : mod}
                </span>
              </button>
            );
          })}
        </div>
      ) : null}
    </div>
  );
}
