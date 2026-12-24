import { MathText } from '../MathText';
import { QuestionDiagram } from '../QuestionDiagram';
import { durationPaceNote, formatReadableDuration } from '../../lib/solveTimer';
import type { OptionId, QuestionTemplate } from '../../types/question';

interface ScreenQuestionViewProps {
  readonly question: QuestionTemplate;
  readonly selected: OptionId | '';
  readonly submitted: boolean;
  readonly isCorrect: boolean;
  readonly feedback: string | null;
  readonly remainingCount: number;
  readonly passedCount: number;
  readonly total: number;
  readonly elapsedSec: number;
  readonly onSelectOption: (optionId: OptionId) => void;
  readonly onNextQuestion: () => void;
  readonly onSubmit: () => void;
  readonly onUndoPassed: () => void;
  readonly onRecordWrongAndDiagnose: () => void;
}

/** 摸底做题核心区：题干与图形、四选一作答、提交后对错反馈与分步解析。 */
export function ScreenQuestionView({
  question,
  selected,
  submitted,
  isCorrect,
  feedback,
  remainingCount,
  passedCount,
  total,
  elapsedSec,
  onSelectOption,
  onNextQuestion,
  onSubmit,
  onUndoPassed,
  onRecordWrongAndDiagnose,
}: ScreenQuestionViewProps) {
  const correctText =
    question.options.find((option) => option.id === question.correctOptionId)?.text ?? '';

  return (
    <div className="mt-8">
      <MathText text={question.stem} className="block text-[18px] leading-9 text-ink" />
      {question.diagram ? <QuestionDiagram diagram={question.diagram} /> : null}

      <fieldset className="mt-7 border-0 p-0">
        <legend className="sr-only">选择答案</legend>
        <div className="space-y-2.5">
          {question.options.map((option) => {
            const isSelected = selected === option.id;
            const isRightOption = submitted && option.id === question.correctOptionId;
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
                  name={`screen-${question.id}`}
                  value={option.id}
                  disabled={submitted}
                  checked={isSelected}
                  onChange={() => onSelectOption(option.id)}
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
              onClick={onNextQuestion}
              disabled={remainingCount <= 1}
              className="inline-flex min-h-[46px] items-center justify-center border border-ink/30 bg-paper px-4 text-[15px] font-medium text-ink hover:border-ink hover:bg-mist disabled:cursor-not-allowed disabled:border-ink/15 disabled:text-ink/35"
            >
              换一题
            </button>
            <button
              type="button"
              onClick={onSubmit}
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
                  onClick={onUndoPassed}
                  className="inline-flex min-h-[44px] items-center justify-center border border-ink/25 bg-paper px-4 text-[14px] text-ink/70 hover:border-ink hover:text-ink"
                >
                  撤销已会
                </button>
                <button
                  type="button"
                  onClick={onNextQuestion}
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
                  {question.solutionSteps.map((step, index) => (
                    <li
                      key={`${question.id}-sc-step-${index}`}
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
                  正确答案：{question.correctOptionId}（
                  <MathText text={correctText} />）
                </span>
              </p>
              <p className="text-[13px] text-ink/50">
                本题用时 {formatReadableDuration(elapsedSec)} · {durationPaceNote(elapsedSec)}
              </p>
              <p className="text-[14px] leading-6 text-ink/80">
                <MathText text={question.typicalErrorNote} />
              </p>
              <div className="flex flex-wrap items-center justify-end gap-2">
                <button
                  type="button"
                  onClick={onNextQuestion}
                  className="inline-flex min-h-[44px] items-center justify-center border border-ink/30 bg-paper px-4 text-[14px] font-medium text-ink hover:border-ink hover:bg-mist"
                >
                  下一题
                </button>
                <button
                  type="button"
                  onClick={onRecordWrongAndDiagnose}
                  className="inline-flex min-h-[44px] items-center justify-center border border-ink bg-ink px-5 text-[15px] font-medium text-paper hover:bg-ink/80"
                >
                  加入错题本并定位错因 →
                </button>
              </div>
              <ol className="space-y-1.5 border-t border-ink/10 pt-3">
                {question.solutionSteps.map((step, index) => (
                  <li
                    key={`${question.id}-sc-wrong-${index}`}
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
  );
}
