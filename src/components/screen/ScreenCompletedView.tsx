import { Link } from 'react-router-dom';
import { DIFFICULTY_LABELS } from '../../types/difficulty';
import type { DifficultyFilter, ModuleFilter } from './ScreenHeader';

interface ScreenCompletedViewProps {
  readonly moduleFilter: ModuleFilter;
  readonly difficultyFilter: DifficultyFilter;
  readonly scopeTotal: number;
  readonly passedCount: number;
  readonly recordedCount: number;
  readonly total: number;
  readonly onResetDifficulty: () => void;
  readonly onResetModule: () => void;
  readonly onClearPassed: () => void;
}

/** 摸底做题完成态：当前范围或全库已全部筛查完毕时的引导与重置入口。 */
export function ScreenCompletedView({
  moduleFilter,
  difficultyFilter,
  scopeTotal,
  passedCount,
  recordedCount,
  total,
  onResetDifficulty,
  onResetModule,
  onClearPassed,
}: ScreenCompletedViewProps) {
  return (
    <div className="mt-10 space-y-4">
      <p className="text-lg font-semibold text-ink">
        {moduleFilter === '全部' && difficultyFilter === '全部'
          ? `全部 ${total} 道题均已完成摸底`
          : `${[
              difficultyFilter !== '全部' ? `${DIFFICULTY_LABELS[difficultyFilter]}难度` : null,
              moduleFilter !== '全部' ? `「${moduleFilter}」模块` : null,
            ]
              .filter(Boolean)
              .join(' · ')}的 ${scopeTotal} 道题已全部摸底完毕`}
      </p>
      <p className="text-[15px] text-ink/65">
        全库已会 {passedCount}/{total} 题 · 已录错题 {recordedCount} 题
      </p>
      <div className="flex flex-wrap gap-2 pt-1">
        {difficultyFilter !== '全部' ? (
          <button
            type="button"
            onClick={onResetDifficulty}
            className="inline-flex min-h-[44px] items-center justify-center border border-ink bg-ink px-4 text-[15px] font-medium text-paper hover:bg-ink/80"
          >
            切换到全部难度
          </button>
        ) : null}
        {moduleFilter !== '全部' ? (
          <button
            type="button"
            onClick={onResetModule}
            className={`inline-flex min-h-[44px] items-center justify-center border px-4 text-[15px] font-medium ${
              difficultyFilter === '全部'
                ? 'border-ink bg-ink text-paper hover:bg-ink/80'
                : 'border-ink/30 bg-paper text-ink hover:border-ink hover:bg-mist'
            }`}
          >
            切换到全部模块
          </button>
        ) : null}
        <Link
          to="/"
          className="inline-flex min-h-[44px] items-center justify-center border border-ink/30 bg-paper px-4 text-[15px] font-medium text-ink hover:border-ink hover:bg-mist"
        >
          返回今日页
        </Link>
        {passedCount > 0 ? (
          <button
            type="button"
            onClick={onClearPassed}
            className="inline-flex min-h-[44px] items-center justify-center border border-ink/25 bg-paper px-4 text-[14px] text-ink/75 hover:border-ink hover:text-ink"
          >
            重置已会记录
          </button>
        ) : null}
      </div>
    </div>
  );
}
