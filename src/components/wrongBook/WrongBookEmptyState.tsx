import { Link } from 'react-router-dom';
import type { WrongQuestionFilter } from '../../lib/reviewStats';
import { FILTER_LABELS } from './filters';

interface WrongBookEmptyStateProps {
  readonly recordCount: number;
  readonly filter: WrongQuestionFilter;
  readonly requestLoadDemo: () => void;
  readonly applyFilter: (filter: WrongQuestionFilter) => void;
  readonly onOpenCustomEntry: () => void;
}

/** 错题本空状态：无记录或当前筛选为空时给出下一步入口。 */
export function WrongBookEmptyState({
  recordCount,
  filter,
  requestLoadDemo,
  applyFilter,
  onOpenCustomEntry,
}: WrongBookEmptyStateProps) {
  return (
    <div className="mt-6 border border-ink/15">
      <div className="border-b border-ink/10 bg-mist/60 px-4 py-2.5">
        <h3 className="font-kai text-[15px] leading-6">
          {recordCount === 0 ? '还没有录入错题' : `「${FILTER_LABELS[filter]}」下没有记录`}
        </h3>
      </div>
      <div className="px-4 py-4">
        <p className="text-[15px] leading-7 text-ink/70">
          {recordCount === 0
            ? '你可以直接录入自己试卷或练习册上的真实错题并挂靠同型题模型，也可以去题模型库展开题目记录错题。'
            : '可以先查看全部记录，或换一个状态筛选。'}
        </p>
        <div className="mt-3 flex flex-wrap justify-end gap-2">
          <button
            type="button"
            onClick={requestLoadDemo}
            className="inline-flex min-h-[44px] items-center justify-center border border-ink/30 px-4 text-[15px] font-medium text-ink hover:border-ink hover:bg-mist"
          >
            载入演示数据
          </button>
          {recordCount === 0 ? (
            <>
              <Link
                to="/bank"
                className="inline-flex min-h-[44px] items-center justify-center border border-ink/30 px-4 text-[15px] font-medium text-ink hover:border-ink hover:bg-mist"
              >
                去题模型库
              </Link>
              <button
                type="button"
                onClick={onOpenCustomEntry}
                className="inline-flex min-h-[44px] items-center justify-center border border-ink bg-ink px-4 text-[15px] font-medium text-paper hover:bg-ink/80"
              >
                + 录入我的错题
              </button>
            </>
          ) : (
            <button
              type="button"
              onClick={() => applyFilter('all')}
              className="inline-flex min-h-[44px] items-center justify-center border border-ink bg-ink px-4 text-[15px] font-medium text-paper hover:bg-ink/80"
            >
              查看全部记录
            </button>
          )}
        </div>
      </div>
    </div>
  );
}
