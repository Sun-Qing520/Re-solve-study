import { useEffect, useRef, useState } from 'react';
import { VARIANT_KIND_LABELS } from '../data/labels';
import { trialVariant } from '../lib/variantFlow';
import { variantSignature } from '../lib/variants/primitives';
import type { OptionId, QuestionTemplate } from '../types/question';
import type { VariantSnapshot } from '../types/variant';
import { Button } from './Button';
import { MathText } from './MathText';
import { Modal } from './Modal';
import { QuestionDiagram } from './QuestionDiagram';

interface TrialVariantDialogProps {
  readonly question: QuestionTemplate;
  readonly open: boolean;
  readonly onClose: () => void;
  readonly onRecordWrong: (question: QuestionTemplate) => void;
}

/**
 * 题模型库「试练一道变式」弹窗：
 * 仅在当前弹窗会话内生成避开原题与已练签名的变式，不写入本地错题记录；
 * 提交前隐藏答案与解析，答错后可直接引导进入错题录入流程。
 */
export function TrialVariantDialog({
  question,
  open,
  onClose,
  onRecordWrong,
}: TrialVariantDialogProps) {
  const firstOptionRef = useRef<HTMLInputElement>(null);
  const [snapshot, setSnapshot] = useState<VariantSnapshot | null>(null);
  const [seenSignatures, setSeenSignatures] = useState<ReadonlySet<string>>(() => new Set());
  const [selected, setSelected] = useState<OptionId | ''>('');
  const [submitted, setSubmitted] = useState(false);
  const [feedback, setFeedback] = useState<string | null>(null);

  useEffect(() => {
    if (!open) {
      return;
    }
    const initial = trialVariant(question.id, new Set());
    setSnapshot(initial);
    setSeenSignatures(new Set([variantSignature(initial)]));
    setSelected('');
    setSubmitted(false);
    setFeedback(null);
  }, [open, question.id]);

  function drawNext() {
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
      setFeedback('请先选择一个选项再提交。');
      return;
    }
    setFeedback(null);
    setSubmitted(true);
  }

  const isCorrect = submitted && snapshot !== null && selected === snapshot.correctOptionId;
  const correctText =
    snapshot?.options.find((option) => option.id === snapshot.correctOptionId)?.text ?? '';

  return (
    <Modal
      open={open}
      wide
      title="试练一道变式"
      subtitle={
        snapshot
          ? `题模型 ${question.id} · ${VARIANT_KIND_LABELS[snapshot.kind]}（本次试练不计入错题记录）`
          : `题模型 ${question.id}｜${question.title}`
      }
      onClose={onClose}
      initialFocusRef={firstOptionRef}
      footer={
        submitted ? (
          <>
            {!isCorrect ? (
              <Button
                variant="primary"
                onClick={() => {
                  onClose();
                  onRecordWrong(question);
                }}
              >
                将本题记为错题
              </Button>
            ) : null}
            <Button variant={isCorrect ? 'primary' : 'secondary'} onClick={drawNext}>
              换一道继续练
            </Button>
            <Button variant="secondary" onClick={onClose}>
              关闭
            </Button>
          </>
        ) : (
          <>
            <Button variant="secondary" onClick={drawNext}>
              换一道
            </Button>
            <Button variant="primary" onClick={submit}>
              提交答案
            </Button>
          </>
        )
      }
    >
      {snapshot ? (
        <>
          <div>
            <p className="font-kai text-[13px] leading-5 text-ink/50">题干</p>
            <MathText text={snapshot.stem} className="mt-1.5 block text-[16px] leading-8 text-ink" />
            {snapshot.diagram ?? question.diagram ? (
              <QuestionDiagram diagram={(snapshot.diagram ?? question.diagram)!} />
            ) : null}
          </div>

          <fieldset className="border-0 p-0">
            <legend className="font-kai text-[13px] leading-5 text-ink/50">
              {submitted ? '本题选项' : '选择一个选项（提交前不显示答案与解析）'}
            </legend>
            <div className="mt-2 space-y-2">
              {snapshot.options.map((option, index) => {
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
                      ref={index === 0 ? firstOptionRef : undefined}
                      type="radio"
                      name={`trial-${question.id}-${String(snapshot.seed)}`}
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

          {submitted ? (
            <div className="space-y-3 border-t-2 border-ink pt-3">
              <p className="text-[15px] font-semibold leading-7">
                <span className={isCorrect ? 'text-ink' : 'text-signal'}>
                  {isCorrect ? '✓ 试练答对' : '× 试练答错'}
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
                      key={`trial-step-${index}`}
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
            </div>
          ) : (
            <p className="text-[13px] leading-5 text-ink/45">
              本弹窗已练 {seenSignatures.size} 道；不写入错题本，答错后可一键记为错题。
            </p>
          )}
        </>
      ) : null}
    </Modal>
  );
}
