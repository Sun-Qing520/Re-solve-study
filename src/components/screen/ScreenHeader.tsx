import { Link } from 'react-router-dom';
import { formatClockDuration, formatReadableDuration } from '../../lib/solveTimer';
import {
  DIFFICULTY_LABELS,
  QUESTION_DIFFICULTIES,
  type QuestionDifficulty,
} from '../../types/difficulty';
import type { PhysicsModule, QuestionTemplate } from '../../types/question';

export type ModuleFilter = PhysicsModule | '全部';
export type DifficultyFilter = QuestionDifficulty | '全部';

interface ScreenHeaderProps {
  readonly activeQuestion: QuestionTemplate | null;
  readonly elapsedSec: number;
  readonly passedCount: number;
  readonly total: number;
  readonly difficultyFilter: DifficultyFilter;
  readonly moduleFilter: ModuleFilter;
  readonly moduleOptions: readonly ModuleFilter[];
  readonly onChangeDifficulty: (next: DifficultyFilter) => void;
  readonly onChangeModule: (next: ModuleFilter) => void;
}

/** 摸底做题页顶栏：退出入口、当前题号/模块/难度、用时与筛选下拉框。 */
export function ScreenHeader({
  activeQuestion,
  elapsedSec,
  passedCount,
  total,
  difficultyFilter,
  moduleFilter,
  moduleOptions,
  onChangeDifficulty,
  onChangeModule,
}: ScreenHeaderProps) {
  return (
    <header className="flex flex-wrap items-center justify-between gap-2 border-b border-ink/15 pb-3 text-[13px] text-ink/55">
      <div className="flex items-center gap-3">
        <Link
          to="/"
          className="inline-flex min-h-[44px] items-center text-[14px] text-ink/55 hover:text-ink"
        >
          <span className="note-underline">← 退出</span>
        </Link>
        {activeQuestion ? (
          <>
            <span aria-hidden="true" className="text-ink/20">
              /
            </span>
            <span className="font-mono text-ink">{activeQuestion.id}</span>
            <span>{activeQuestion.module}</span>
            {activeQuestion.difficulty ? (
              <span className="border border-ink/20 px-1.5 py-0.5 text-[11px] text-ink/70">
                {DIFFICULTY_LABELS[activeQuestion.difficulty]}
              </span>
            ) : null}
          </>
        ) : null}
      </div>

      <div className="flex items-center gap-3">
        {activeQuestion ? (
          <span
            aria-label={`本题已用时 ${formatReadableDuration(elapsedSec)}`}
            className="font-mono tabular-nums text-ink/40"
          >
            {formatClockDuration(elapsedSec)}
          </span>
        ) : null}
        <span className="tabular-nums text-ink/45">
          已会 {passedCount}/{total}
        </span>
        <label className="inline-flex items-center">
          <span className="sr-only">按难度筛选</span>
          <select
            value={difficultyFilter}
            onChange={(event) => onChangeDifficulty(event.target.value as DifficultyFilter)}
            aria-label="按难度筛选题目"
            className="min-h-[36px] border border-ink/20 bg-paper px-2 text-[13px] text-ink focus:outline-none"
          >
            <option value="全部">全部难度</option>
            {QUESTION_DIFFICULTIES.map((diff) => (
              <option key={diff} value={diff}>
                {DIFFICULTY_LABELS[diff]}题
              </option>
            ))}
          </select>
        </label>
        <label className="inline-flex items-center">
          <span className="sr-only">按模块筛选</span>
          <select
            value={moduleFilter}
            onChange={(event) => onChangeModule(event.target.value as ModuleFilter)}
            aria-label="按模块筛选题目"
            className="min-h-[36px] border border-ink/20 bg-paper px-2 text-[13px] text-ink focus:outline-none"
          >
            {moduleOptions.map((item) => (
              <option key={item} value={item}>
                {item === '全部' ? '全部模块' : item}
              </option>
            ))}
          </select>
        </label>
      </div>
    </header>
  );
}
