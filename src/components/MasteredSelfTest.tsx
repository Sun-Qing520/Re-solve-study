import { useEffect, useState } from 'react';
import { VARIANT_KIND_LABELS } from '../data/labels';
import { trialVariant } from '../lib/variantFlow';
import { variantSignature } from '../lib/variants/primitives';
import type { OptionId, QuestionTemplate } from '../types/question';
import type { VariantSnapshot } from '../types/variant';
import type { WrongQuestion } from '../types/wrongQuestion';
import { ConfirmDialog } from './ConfirmDialog';
import { MathText } from './MathText';
import { QuestionDiagram } from './QuestionDiagram';

interface MasteredSelfTestProps {
  readonly record: WrongQuestion;
  readonly question: QuestionTemplate;
  /** 从「考前回炉」入口跳转时自动抽取一道新变式 */
  readonly autoStart?: boolean;
  /** 当自测正在作答且尚未提交时回调 true，方便外层隐藏历史解析避免剧透 */
  readonly onActiveChange?: (active: boolean) => void;
  readonly onReopen: (variant: VariantSnapshot) => string | null;
}

/**
 * 阶段掌握记录的考前回炉自测区：
 * 仅在当前页临时抽取新变式作答，不破坏阶段掌握状态；
 * 自测答错时提供需二次确认的「重新加入待复训」入口。
 */
export function MasteredSelfTest({
  record,
  question,
  autoStart = false,
  onActiveChange,
  onReopen,
}: MasteredSelfTestProps) {
  const [snapshot, setSnapshot] = useState<VariantSnapshot | null>(null);
  const [seenSignatures, setSeenSignatures] = useState<ReadonlySet<string>>(() => {
    const initial = new Set<string>();
    for (const attempt of record.attempts) {
      if (attempt.variant) {
        initial.add(variantSignature(attempt.variant));
      }
    }
    return initial;
  });
  const [selected, setSelected] = useState<OptionId | ''>('');
  const [submitted, setSubmitted] = useState(false);
  const [feedback, setFeedback] = useState<string | null>(null);
  const [confirmOpen, setConfirmOpen] = useState(false);

  const isTestingActive = snapshot !== null && !submitted;

  useEffect(() => {
    onActiveChange?.(isTestingActive);
  }, [isTestingActive, onActiveChange]);

  useEffect(() => {
    if (autoStart && snapshot === null) {
      drawQuestion();
    }
    // 仅在 autoStart 开启且尚未抽题时自动抽题
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [autoStart]);

  function drawQuestion() {
    const recent = snapshot ? variantSignature(snapshot) : undefined;
    const nextSnapshot = trialVariant(question.id, seenSignatures, new Date(), recent);
    const nextSeen = new Set(seenSignatures);
    nextSeen.add(variantSignature(nextSnapshot));
    setSnapshot(nextSnapshot);
    setSeenSignatures(nextSeen);
    setSelected('');
    setSubmitted(false);
    setFeedback(null);
  }

  function submit() {
    if (!selected) {
      setFeedback('请先选择一个选项再提交自测答案。');
      return;
    }
    setFeedback(null);
    setSubmitted(true);
  }

  const isCorrect = submitted && snapshot !== null && selected === snapshot.correctOptionId;
  const correctText =
    snapshot?.options.find((option) => option.id === snapshot.correctOptionId)?.text ?? '';

  return (
    <section
      className="mt-6 border-2 border-ink bg-paper p-4 sm:p-5"
      aria-labelledby="mastered-self-test"
    >
      <div className="flex flex-wrap items-baseline justify-between gap-2">
        <h3 id="mastered-self-test" className="text-[16px] font-semibold leading-6 text-ink">
          考前防遗忘 · 阶段掌握题回炉抽查
        </h3>
        <p className="text-[13px] leading-5 text-ink/55">
          不影响阶段掌握状态；答错可选择重新加入待复训
        </p>
      </div>

      {!snapshot ? (
        <div className="mt-3 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <p className="text-[15px] leading-7 text-ink/70">
            距离考试还有一段时间，随时抽一道避开历史题面的新变式盲测，检验是否真的稳固（作答期间自动隐藏旧解析）。
          </p>
          <button
            type="button"
            onClick={drawQuestion}
            className="inline-flex min-h-[44px] shrink-0 items-center justify-center border border-ink bg-ink px-5 text-[15px] font-medium text-paper hover:bg-ink/80"
          >
            抽一道新变式回炉 →
          </button>
        </div>
      ) : (
        <div className="mt-4 space-y-4 border-t border-ink/15 pt-4">
          <div className="flex flex-wrap items-baseline justify-between gap-2 text-[13px] text-ink/50">
            <span>{VARIANT_KIND_LABELS[snapshot.kind]} · 临时巩固自测</span>
            <span>种子 {snapshot.seed}</span>
          </div>

          <MathText text={snapshot.stem} className="block text-[16px] leading-8 text-ink" />
          {snapshot.diagram ?? question.diagram ? (
            <QuestionDiagram diagram={(snapshot.diagram ?? question.diagram)!} />
          ) : null}

          <fieldset className="border-0 p-0">
            <legend className="sr-only">选择巩固自测答案</legend>
            <div className="space-y-2">
              {snapshot.options.map((option) => {
                const isSelected = selected === option.id;
                const isRightOption = submitted && option.id === snapshot.correctOptionId;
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
                    className={`grid min-h-[48px] grid-cols-[1.75rem_minmax(0,1fr)_auto] items-start gap-x-2.5 border px-3 py-2.5 ${
                      submitted ? 'cursor-default' : 'cursor-pointer'
                    } ${rowClass}`}
                  >
                    <input
                      type="radio"
                      name={`self-test-${record.id}-${String(snapshot.seed)}`}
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
                    <span className="min-w-0 text-[15px] leading-7 text-ink">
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
              className="border-l-2 border-signal py-2 pl-3 text-[14px] leading-6 text-ink"
            >
              {feedback}
            </p>
          ) : null}

          {!submitted ? (
            <div className="flex flex-wrap items-center justify-end gap-3">
              <button
                type="button"
                onClick={drawQuestion}
                className="inline-flex min-h-[44px] items-center justify-center border border-ink/30 bg-paper px-4 text-[15px] font-medium text-ink hover:border-ink hover:bg-mist"
              >
                换一道
              </button>
              <button
                type="button"
                onClick={submit}
                className="inline-flex min-h-[44px] items-center justify-center border border-ink bg-ink px-5 text-[15px] font-medium text-paper hover:bg-ink/80"
              >
                提交自测答案
              </button>
            </div>
          ) : (
            <div className="space-y-3 border-t-2 border-ink pt-3">
              <p className="text-[15px] font-semibold leading-7">
                <span className={isCorrect ? 'text-ink' : 'text-signal'}>
                  {isCorrect ? '✓ 回炉通过，继续保持「阶段掌握」状态' : '× 本次回炉答错'}
                </span>
                <span className="ml-2 font-normal text-ink/75">
                  正确答案：{snapshot.correctOptionId}（
                  <MathText text={correctText} />）
                </span>
              </p>

              {!isCorrect ? (
                <p className="text-[14px] leading-6 text-ink/80">
                  <MathText text={snapshot.typicalErrorNote} />
                </p>
              ) : null}

              <div>
                <p className="font-kai text-[13px] text-ink/50">分步解析</p>
                <ol className="mt-1.5 space-y-1.5">
                  {snapshot.solutionSteps.map((step, index) => (
                    <li
                      key={`self-test-step-${index}`}
                      className="grid grid-cols-[1.5rem_minmax(0,1fr)] gap-2 text-[14px] leading-7 text-ink/85"
                    >
                      <span className="font-mono text-[12px] leading-6 text-ink/35">
                        {String(index + 1).padStart(2, '0')}
                      </span>
                      <MathText text={step} />
                    </li>
                  ))}
                </ol>
              </div>

              <div className="flex flex-wrap items-center justify-end gap-3 pt-1">
                <button
                  type="button"
                  onClick={drawQuestion}
                  className="inline-flex min-h-[44px] items-center justify-center border border-ink/30 bg-paper px-4 text-[15px] font-medium text-ink hover:border-ink hover:bg-mist"
                >
                  再抽一道回炉
                </button>
                {!isCorrect ? (
                  <button
                    type="button"
                    onClick={() => setConfirmOpen(true)}
                    className="inline-flex min-h-[44px] items-center justify-center border border-ink bg-ink px-4 text-[15px] font-medium text-paper hover:bg-ink/80"
                  >
                    重新加入待复训
                  </button>
                ) : null}
              </div>
            </div>
          )}

          <ConfirmDialog
            open={confirmOpen}
            title="重新加入待复训"
            description={
              <>
                <p>
                  确认将这道「阶段掌握」错题重新加入「待复训」吗？
                </p>
                <p className="mt-2">
                  确认后状态将回到待复训、回测阶段归零，并锁定刚才答错的这道变式作为下一轮复训题面；全部历史尝试记录会完整保留。
                </p>
              </>
            }
            confirmLabel="确认重新复训"
            cancelLabel="保持阶段掌握"
            onConfirm={() => {
              setConfirmOpen(false);
              const error = onReopen(snapshot);
              if (error) {
                setFeedback(error);
              }
            }}
            onCancel={() => setConfirmOpen(false)}
          />
        </div>
      )}
    </section>
  );
}
