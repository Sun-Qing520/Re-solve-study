import { useMemo, useState } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import { MathText } from '../components/MathText';
import { QuestionDiagram } from '../components/QuestionDiagram';
import { useQuestionBank } from '../hooks/useQuestionBank';
import { useScoreProfile } from '../hooks/useScoreProfile';
import { useScreening } from '../hooks/useScreening';
import { useSolveShortcuts } from '../hooks/useSolveShortcuts';
import { useSolveTimer } from '../hooks/useSolveTimer';
import { useWrongQuestions } from '../hooks/useWrongQuestions';
import { pickNextScreeningQuestion } from '../lib/screeningStore';
import {
  durationPaceNote,
  formatClockDuration,
  formatReadableDuration,
} from '../lib/solveTimer';
import {
  DIFFICULTY_LABELS,
  QUESTION_DIFFICULTIES,
  type QuestionDifficulty,
} from '../types/difficulty';
import { PHYSICS_MODULES } from '../types/question';
import type { OptionId, PhysicsModule } from '../types/question';

type ModuleFilter = PhysicsModule | '全部';
type DifficultyFilter = QuestionDifficulty | '全部';

/**
 * 纯净全库 24 题摸底做题画面（/screen）：
 * 无侧边栏、无页脚、无多余说明，只保留题目、选项与必要操作。
 */
export function ScreenPage() {
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const { bank, total, moduleCounts } = useQuestionBank();
  const { targetDifficulty } = useScoreProfile();
  const { records, store: wrongStore } = useWrongQuestions();
  const { passedSet, passedCount, store: screeningStore } = useScreening();

  const initialModuleParam = searchParams.get('module');
  const initialModule: ModuleFilter =
    initialModuleParam && (PHYSICS_MODULES as readonly string[]).includes(initialModuleParam)
      ? (initialModuleParam as PhysicsModule)
      : '全部';

  const [moduleFilter, setModuleFilter] = useState<ModuleFilter>(initialModule);
  const [difficultyFilter, setDifficultyFilter] = useState<DifficultyFilter>(
    targetDifficulty ?? '全部',
  );
  const [currentId, setCurrentId] = useState<string | null>(null);
  const [selected, setSelected] = useState<OptionId | ''>('');
  const [submitted, setSubmitted] = useState(false);
  const [feedback, setFeedback] = useState<string | null>(null);

  const recordedSet = useMemo(
    () => new Set(records.map((record) => record.templateId)),
    [records],
  );

  const filters: readonly ModuleFilter[] = ['全部', ...moduleCounts.map((entry) => entry.module)];

  const pick = useMemo(
    () =>
      pickNextScreeningQuestion(bank, passedSet, recordedSet, {
        module: moduleFilter,
        difficulty: difficultyFilter,
      }),
    [bank, passedSet, recordedSet, moduleFilter, difficultyFilter],
  );

  const activeQuestion = useMemo(() => {
    if (submitted && currentId) {
      const locked = bank.find((item) => item.id === currentId);
      if (locked) {
        return locked;
      }
    }
    if (currentId) {
      const existing = bank.find(
        (item) =>
          item.id === currentId &&
          (moduleFilter === '全部' || item.module === moduleFilter) &&
          (difficultyFilter === '全部' || item.difficulty === difficultyFilter) &&
          !passedSet.has(item.id) &&
          !recordedSet.has(item.id),
      );
      if (existing) {
        return existing;
      }
    }
    return pick.question;
  }, [
    submitted,
    currentId,
    bank,
    moduleFilter,
    difficultyFilter,
    passedSet,
    recordedSet,
    pick.question,
  ]);

  function resetRound(nextQuestionId: string | null) {
    setCurrentId(nextQuestionId);
    setSelected('');
    setSubmitted(false);
    setFeedback(null);
  }

  function changeModule(nextModule: ModuleFilter) {
    setModuleFilter(nextModule);
    const nextPick = pickNextScreeningQuestion(bank, passedSet, recordedSet, {
      module: nextModule,
      difficulty: difficultyFilter,
    });
    resetRound(nextPick.question?.id ?? null);
  }

  function changeDifficulty(nextDifficulty: DifficultyFilter) {
    setDifficultyFilter(nextDifficulty);
    const nextPick = pickNextScreeningQuestion(bank, passedSet, recordedSet, {
      module: moduleFilter,
      difficulty: nextDifficulty,
    });
    resetRound(nextPick.question?.id ?? null);
  }

  function nextQuestion() {
    const nextPick = pickNextScreeningQuestion(bank, passedSet, recordedSet, {
      module: moduleFilter,
      difficulty: difficultyFilter,
      currentId: activeQuestion?.id ?? currentId,
    });
    resetRound(nextPick.question?.id ?? null);
  }

  function submit() {
    if (!activeQuestion) {
      return;
    }
    if (!selected) {
      setFeedback('请选择一个选项。');
      return;
    }
    setCurrentId(activeQuestion.id);
    setFeedback(null);
    setSubmitted(true);
    if (selected === activeQuestion.correctOptionId) {
      screeningStore.markPassed(activeQuestion.id);
    } else {
      screeningStore.unmarkPassed(activeQuestion.id);
    }
  }

  function recordWrongAndDiagnose() {
    if (!activeQuestion || !selected || selected === activeQuestion.correctOptionId) {
      return;
    }
    const result = wrongStore.addRecord({
      templateId: activeQuestion.id,
      originalWrongOptionId: selected,
    });
    if (!result.ok || !result.record) {
      setFeedback(result.message ?? '写入错题本失败，请重试。');
      return;
    }
    screeningStore.unmarkPassed(activeQuestion.id);
    navigate(`/wrong?focus=${encodeURIComponent(result.record.id)}`);
  }

  const isCorrect =
    submitted && activeQuestion !== null && selected === activeQuestion.correctOptionId;
  const correctText =
    activeQuestion?.options.find((option) => option.id === activeQuestion.correctOptionId)?.text ??
    '';

  const timerResetKey = activeQuestion ? `${activeQuestion.id}:${moduleFilter}` : 'done';
  const elapsedSec = useSolveTimer(timerResetKey, Boolean(activeQuestion) && !submitted);

  useSolveShortcuts((action) => {
    if (!activeQuestion) {
      return;
    }
    if (action.type === 'select' && !submitted) {
      setSelected(action.optionId);
      setFeedback(null);
      return;
    }
    if (action.type === 'submit_or_next') {
      if (!submitted) {
        submit();
      } else if (isCorrect) {
        nextQuestion();
      }
      return;
    }
    if (action.type === 'next_question') {
      if (submitted || pick.remainingCount > 1) {
        nextQuestion();
      }
    }
  });

  return (
    <div>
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
              onChange={(event) => changeDifficulty(event.target.value as DifficultyFilter)}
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
              onChange={(event) => changeModule(event.target.value as ModuleFilter)}
              aria-label="按模块筛选题目"
              className="min-h-[36px] border border-ink/20 bg-paper px-2 text-[13px] text-ink focus:outline-none"
            >
              {filters.map((item) => (
                <option key={item} value={item}>
                  {item === '全部' ? '全部模块' : item}
                </option>
              ))}
            </select>
          </label>
        </div>
      </header>

      {activeQuestion ? (
        <div className="mt-8">
          <MathText text={activeQuestion.stem} className="block text-[18px] leading-9 text-ink" />
          {activeQuestion.diagram ? <QuestionDiagram diagram={activeQuestion.diagram} /> : null}

          <fieldset className="mt-7 border-0 p-0">
            <legend className="sr-only">选择答案</legend>
            <div className="space-y-2.5">
              {activeQuestion.options.map((option) => {
                const isSelected = selected === option.id;
                const isRightOption = submitted && option.id === activeQuestion.correctOptionId;
                const isWrongChosen = submitted && isSelected && !isCorrect;

                let rowClass = 'border-ink/20 bg-paper';
                if (!submitted) {
                  rowClass += ' hover:border-ink/50 hover:bg-mist/60';
                }
                if (isSelected && !submitted) {
                  rowClass = 'border-ink bg-mark';
                } else if (isWrongChosen) {
                  rowClass = 'border-signal bg-paper';
                } else if (isRightOption) {
                  rowClass = 'border-ink bg-mark/50';
                }

                return (
                  <label
                    key={option.id}
                    className={`option-row grid min-h-[54px] grid-cols-[1.75rem_minmax(0,1fr)_auto] items-start gap-x-3 border px-3.5 py-3 ${
                      submitted ? 'cursor-default' : 'cursor-pointer'
                    } ${rowClass}`}
                  >
                    <input
                      type="radio"
                      name={`screen-${activeQuestion.id}`}
                      value={option.id}
                      disabled={submitted}
                      checked={isSelected}
                      onChange={() => {
                        setSelected(option.id);
                        setFeedback(null);
                      }}
                      className="sr-only"
                    />
                    <span
                      className={`mt-0.5 flex h-6 w-6 items-center justify-center border text-[13px] font-semibold ${
                        isSelected && !submitted
                          ? 'border-ink bg-ink text-paper'
                          : 'border-ink/30 text-ink/60'
                      }`}
                      aria-hidden="true"
                    >
                      {option.id}
                    </span>
                    <span className="min-w-0 text-base leading-7 text-ink">
                      <MathText text={option.text} />
                    </span>
                    <span className="mt-1 shrink-0 text-[12px] font-semibold leading-4">
                      {submitted && isSelected && isCorrect ? (
                        <span className="text-ink">✓ 答对</span>
                      ) : null}
                      {isWrongChosen ? <span className="text-signal">× 你选的</span> : null}
                      {submitted && !isCorrect && isRightOption ? (
                        <span className="text-ink">正确答案</span>
                      ) : null}
                    </span>
                  </label>
                );
              })}
            </div>
          </fieldset>

          {feedback ? (
            <p
              role="alert"
              className="mt-3 border-l-2 border-signal py-2 pl-3 text-[14px] leading-6 text-ink"
            >
              {feedback}
            </p>
          ) : null}

          {!submitted ? (
            <div className="mt-6 space-y-2">
              <div className="flex flex-wrap items-center justify-end gap-3">
                <button
                  type="button"
                  onClick={nextQuestion}
                  disabled={pick.remainingCount <= 1}
                  className="inline-flex min-h-[46px] items-center justify-center border border-ink/30 bg-paper px-4 text-[15px] font-medium text-ink hover:border-ink hover:bg-mist disabled:cursor-not-allowed disabled:border-ink/15 disabled:text-ink/35"
                >
                  换一题
                </button>
                <button
                  type="button"
                  onClick={submit}
                  className="inline-flex min-h-[46px] items-center justify-center border border-ink bg-ink px-6 text-[15px] font-medium text-paper hover:bg-ink/80 active:bg-ink/70"
                >
                  提交答案
                </button>
              </div>
              <p className="hidden text-right text-[12px] text-ink/40 sm:block">
                快捷键：A–D / 1–4 选题 · Enter 提交或下一题 · N 换一题
              </p>
            </div>
          ) : (
            <div className="mt-7 space-y-4 border-t-2 border-ink pt-4">
              {isCorrect ? (
                <>
                  <p className="text-[15px] font-semibold leading-7 text-ink">
                    ✓ 答对了，已记为「已会」（{passedCount}/{total}）
                  </p>
                  <p className="text-[13px] text-ink/50">
                    本题用时 {formatReadableDuration(elapsedSec)} · {durationPaceNote(elapsedSec)}
                  </p>
                  <div className="flex flex-wrap items-center justify-end gap-2">
                    <button
                      type="button"
                      onClick={() => {
                        screeningStore.unmarkPassed(activeQuestion.id);
                        setSubmitted(false);
                        setSelected('');
                      }}
                      className="inline-flex min-h-[44px] items-center justify-center border border-ink/25 bg-paper px-4 text-[14px] text-ink/70 hover:border-ink hover:text-ink"
                    >
                      撤销已会
                    </button>
                    <button
                      type="button"
                      onClick={nextQuestion}
                      className="inline-flex min-h-[44px] items-center justify-center border border-ink bg-ink px-5 text-[15px] font-medium text-paper hover:bg-ink/80"
                    >
                      下一题 →
                    </button>
                  </div>
                  <details>
                    <summary className="flex min-h-[40px] cursor-pointer items-center text-[14px] text-ink/60 hover:text-ink">
                      <span className="note-underline">查看解析</span>
                    </summary>
                    <ol className="mt-2 space-y-1.5">
                      {activeQuestion.solutionSteps.map((step, index) => (
                        <li
                          key={`${activeQuestion.id}-sc-step-${index}`}
                          className="grid grid-cols-[1.5rem_minmax(0,1fr)] gap-2 text-[14px] leading-7 text-ink/85"
                        >
                          <span className="font-mono text-[12px] leading-6 text-ink/35">
                            {String(index + 1).padStart(2, '0')}
                          </span>
                          <MathText text={step} />
                        </li>
                      ))}
                    </ol>
                  </details>
                </>
              ) : (
                <>
                  <p className="text-[15px] font-semibold leading-7">
                    <span className="text-signal">× 答错了</span>
                    <span className="ml-2 font-normal text-ink/80">
                      正确答案：{activeQuestion.correctOptionId}（
                      <MathText text={correctText} />）
                    </span>
                  </p>
                  <p className="text-[13px] text-ink/50">
                    本题用时 {formatReadableDuration(elapsedSec)} · {durationPaceNote(elapsedSec)}
                  </p>
                  <p className="text-[14px] leading-6 text-ink/80">
                    <MathText text={activeQuestion.typicalErrorNote} />
                  </p>
                  <div className="flex flex-wrap items-center justify-end gap-2">
                    <button
                      type="button"
                      onClick={nextQuestion}
                      className="inline-flex min-h-[44px] items-center justify-center border border-ink/30 bg-paper px-4 text-[14px] font-medium text-ink hover:border-ink hover:bg-mist"
                    >
                      下一题
                    </button>
                    <button
                      type="button"
                      onClick={recordWrongAndDiagnose}
                      className="inline-flex min-h-[44px] items-center justify-center border border-ink bg-ink px-5 text-[15px] font-medium text-paper hover:bg-ink/80"
                    >
                      加入错题本并定位错因 →
                    </button>
                  </div>
                  <ol className="space-y-1.5 border-t border-ink/10 pt-3">
                    {activeQuestion.solutionSteps.map((step, index) => (
                      <li
                        key={`${activeQuestion.id}-sc-wrong-${index}`}
                        className="grid grid-cols-[1.5rem_minmax(0,1fr)] gap-2 text-[14px] leading-7 text-ink/85"
                      >
                        <span className="font-mono text-[12px] leading-6 text-ink/35">
                          {String(index + 1).padStart(2, '0')}
                        </span>
                        <MathText text={step} />
                      </li>
                    ))}
                  </ol>
                </>
              )}
            </div>
          )}
        </div>
      ) : (
        <div className="mt-10 space-y-4">
          <p className="text-lg font-semibold text-ink">
            {moduleFilter === '全部' && difficultyFilter === '全部'
              ? `全部 ${total} 道题均已完成摸底`
              : `${[
                  difficultyFilter !== '全部' ? `${DIFFICULTY_LABELS[difficultyFilter]}难度` : null,
                  moduleFilter !== '全部' ? `「${moduleFilter}」模块` : null,
                ]
                  .filter(Boolean)
                  .join(' · ')}的 ${pick.scopeTotal} 道题已全部摸底完毕`}
          </p>
          <p className="text-[15px] text-ink/65">
            全库已会 {passedCount}/{total} 题 · 已录错题 {recordedSet.size} 题
          </p>
          <div className="flex flex-wrap gap-2 pt-1">
            {difficultyFilter !== '全部' ? (
              <button
                type="button"
                onClick={() => changeDifficulty('全部')}
                className="inline-flex min-h-[44px] items-center justify-center border border-ink bg-ink px-4 text-[15px] font-medium text-paper hover:bg-ink/80"
              >
                切换到全部难度
              </button>
            ) : null}
            {moduleFilter !== '全部' ? (
              <button
                type="button"
                onClick={() => changeModule('全部')}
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
                onClick={() => {
                  screeningStore.clearAll();
                  resetRound(null);
                }}
                className="inline-flex min-h-[44px] items-center justify-center border border-ink/25 bg-paper px-4 text-[14px] text-ink/75 hover:border-ink hover:text-ink"
              >
                重置已会记录
              </button>
            ) : null}
          </div>
        </div>
      )}
    </div>
  );
}
