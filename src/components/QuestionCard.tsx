import { useId } from 'react';
import { ERROR_TYPE_LABELS, HINT_KIND_LABELS, VARIANT_KIND_LABELS } from '../data/labels';
import { DIFFICULTY_LABELS } from '../types/difficulty';
import type { QuestionTemplate } from '../types/question';
import { MathText } from './MathText';
import { QuestionDiagram } from './QuestionDiagram';

interface QuestionCardProps {
  readonly question: QuestionTemplate;
  readonly isOpen: boolean;
  readonly onToggle: () => void;
  readonly recordedCount: number;
  readonly screenedPassed?: boolean;
  readonly variantSupported: boolean;
  readonly onRecordWrong: (question: QuestionTemplate) => void;
  readonly onTrialVariant?: (question: QuestionTemplate) => void;
}

export function QuestionCard({
  question,
  isOpen,
  onToggle,
  recordedCount,
  screenedPassed = false,
  variantSupported,
  onRecordWrong,
  onTrialVariant,
}: QuestionCardProps) {
  const panelId = useId();
  const correctOptionText =
    question.options.find((option) => option.id === question.correctOptionId)?.text ?? '';

  return (
    <article>
      <h3 className="m-0">
        <button
          type="button"
          aria-expanded={isOpen}
          aria-controls={panelId}
          onClick={onToggle}
          className="grid min-h-[64px] w-full grid-cols-[2.75rem_minmax(0,1fr)_auto] items-center gap-3 py-3 text-left hover:bg-mist/50"
        >
          <span className="self-start pt-1 font-mono text-[13px] leading-6 text-ink/45">
            {question.id}
          </span>
          <span className="min-w-0">
            <span className="block text-base font-medium leading-6 text-ink">{question.title}</span>
            <span className="mt-0.5 block text-[13px] leading-5 text-ink/50">
              {question.module}
              {question.difficulty ? ` · ${DIFFICULTY_LABELS[question.difficulty]}` : ''} ·{' '}
              {question.knowledgePoint}
              {question.diagram ? ' · 含图' : ''}
              {recordedCount > 0 ? ` · 已录 ${recordedCount} 次` : ''}
              {recordedCount === 0 && screenedPassed ? ' · 初筛已会' : ''}
              {variantSupported ? '' : ' · 暂按原题'}
            </span>
          </span>
          <span className="note-underline shrink-0 self-start pt-1 text-[13px] text-ink/55">
            {isOpen ? '收起' : '展开'}
          </span>
        </button>
      </h3>

      {isOpen ? (
        <div id={panelId} className="border-t border-ink/10 bg-mist/60 px-4 py-5 sm:px-5">
          <div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_14rem]">
            <div className="min-w-0">
              <p className="font-kai text-[13px] leading-5 text-ink/50">题干</p>
              <MathText
                text={question.stem}
                className="mt-1.5 block text-[17px] leading-8 text-ink"
              />
              {question.diagram ? <QuestionDiagram diagram={question.diagram} /> : null}

              <ol className="mt-4 space-y-2 border-t border-ink/10 pt-4">
                {question.options.map((option) => (
                  <li
                    key={option.id}
                    className="grid grid-cols-[1.5rem_minmax(0,1fr)] gap-2 text-base leading-7 text-ink"
                  >
                    <span className="font-semibold text-ink/45">{option.id}</span>
                    <MathText text={option.text} className="min-w-0" />
                  </li>
                ))}
              </ol>
            </div>

            <div className="space-y-4 border-t border-ink/10 pt-4 lg:border-l lg:border-t-0 lg:pl-5 lg:pt-0">
              <div>
                <p className="font-kai text-[13px] leading-5 text-ink/50">变式类型</p>
                <p className="mt-1 text-[15px] leading-6 text-ink">
                  {VARIANT_KIND_LABELS[question.variantKind]}
                </p>
                <p className="mt-0.5 text-[13px] leading-5 text-ink/50">
                  {variantSupported ? '已接入变式引擎' : '即将接入，当前按原题作答'}
                </p>
              </div>
              <div>
                <p className="font-kai text-[13px] leading-5 text-ink/50">可能错因</p>
                <ul className="mt-1 space-y-0.5 text-[13px] leading-6 text-ink/60">
                  {question.errorTypes.map((errorType) => (
                    <li key={errorType}>{ERROR_TYPE_LABELS[errorType]}</li>
                  ))}
                </ul>
              </div>
              <div className="border-t border-ink/10 pt-4">
                <div className="flex flex-wrap justify-end gap-2">
                  {variantSupported && onTrialVariant ? (
                    <button
                      type="button"
                      onClick={() => onTrialVariant(question)}
                      className="inline-flex min-h-[44px] items-center justify-center border border-ink/30 bg-paper px-4 text-[15px] font-medium text-ink hover:border-ink hover:bg-mist"
                    >
                      试练一道变式
                    </button>
                  ) : null}
                  <button
                    type="button"
                    onClick={() => onRecordWrong(question)}
                    className="inline-flex min-h-[44px] items-center justify-center border border-ink bg-ink px-4 text-[15px] font-medium text-paper hover:bg-ink/80 active:bg-ink/70"
                  >
                    我曾做错这道题
                  </button>
                </div>
                <p className="mt-2 text-[13px] leading-6 text-ink/50">
                  记录后进入「待定位」，完成错因自评后才能复训；试练不计入错题记录。
                </p>
              </div>
            </div>
          </div>

          <details className="mt-5 border-t border-ink/10">
            <summary className="flex min-h-[44px] cursor-pointer items-center text-[14px] font-medium text-ink">
              <span className="note-underline">查看答案、提示与解析</span>
            </summary>
            <div className="space-y-5 pb-1 pt-3">
              <p className="text-[15px] leading-7 text-ink">
                正确答案：<span className="font-semibold">{question.correctOptionId}</span>（选项{' '}
                <MathText text={correctOptionText} />）；典型误选：{question.typicalWrongOptionId}。
              </p>
              <MathText text={question.typicalErrorNote} className="block text-[15px] text-ink/75" />

              <div>
                <p className="font-kai text-[13px] text-ink/50">
                  三级提示（复训时按级给出，第三级只给公式不报选项）
                </p>
                <ol className="mt-1.5 space-y-1.5">
                  {question.hints.map((hint) => (
                    <li key={hint.level} className="text-[15px] leading-7 text-ink">
                      <span className="text-[13px] text-ink/50">
                        {hint.level}·{HINT_KIND_LABELS[hint.kind]}：
                      </span>
                      <MathText text={hint.text} />
                    </li>
                  ))}
                </ol>
              </div>

              <div>
                <p className="font-kai text-[13px] text-ink/50">分步解析</p>
                <ol className="mt-1.5 space-y-1.5">
                  {question.solutionSteps.map((step, index) => (
                    <li
                      key={`${question.id}-step-${index}`}
                      className="text-[15px] leading-7 text-ink"
                    >
                      <MathText text={step} />
                    </li>
                  ))}
                </ol>
              </div>
            </div>
          </details>
        </div>
      ) : null}
    </article>
  );
}