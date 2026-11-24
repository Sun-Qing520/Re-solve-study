import { useId } from 'react';
import { ERROR_TYPE_LABELS, HINT_KIND_LABELS, VARIANT_KIND_LABELS } from '../data/labels';
import type { QuestionTemplate } from '../types/question';
import { MathText } from './MathText';

interface QuestionCardProps {
  readonly question: QuestionTemplate;
  readonly isOpen: boolean;
  readonly onToggle: () => void;
  readonly recordedCount: number;
  readonly onRecordWrong: (question: QuestionTemplate) => void;
}

export function QuestionCard({
  question,
  isOpen,
  onToggle,
  recordedCount,
  onRecordWrong,
}: QuestionCardProps) {
  const panelId = useId();
  const correctOptionText =
    question.options.find((option) => option.id === question.correctOptionId)?.text ?? '';

  return (
    <article className="overflow-hidden rounded-lg border border-slate-200 bg-white">
      <h3 className="m-0">
        <button
          type="button"
          aria-expanded={isOpen}
          aria-controls={panelId}
          onClick={onToggle}
          className="flex min-h-[44px] w-full items-center gap-2 px-3 py-2 text-left hover:bg-slate-50"
        >
          <span className="shrink-0 font-mono text-xs text-slate-500">{question.id}</span>
          <span className="flex-1 text-sm font-medium text-slate-900">{question.title}</span>
          <span className="shrink-0 text-xs text-slate-500">{question.module}</span>
          {recordedCount > 0 ? (
            <span className="shrink-0 rounded bg-emerald-50 px-1.5 py-0.5 text-xs text-emerald-800">
              已录 {recordedCount}
            </span>
          ) : null}
          <span className="shrink-0 text-xs text-slate-500">{isOpen ? '收起' : '展开'}</span>
        </button>
      </h3>

      {isOpen && (
        <div id={panelId} className="space-y-4 border-t border-slate-200 px-3 py-3">
          <div>
            <p className="text-xs text-slate-500">知识点</p>
            <p className="mt-1 text-sm text-slate-800">{question.knowledgePoint}</p>
          </div>

          <div>
            <p className="text-xs text-slate-500">题干</p>
            <MathText
              text={question.stem}
              className="mt-1 block text-sm leading-6 text-slate-900"
            />
          </div>

          <ol className="space-y-1">
            {question.options.map((option) => (
              <li key={option.id} className="flex gap-2 text-sm text-slate-900">
                <span className="shrink-0 font-medium text-slate-500">{option.id}.</span>
                <MathText text={option.text} className="min-w-0 flex-1" />
              </li>
            ))}
          </ol>

          <div className="flex flex-wrap items-center gap-3">
            <button
              type="button"
              onClick={() => onRecordWrong(question)}
              className="min-h-[44px] rounded-md border border-slate-800 bg-slate-800 px-3 text-sm font-medium text-white hover:bg-slate-700"
            >
              我曾做错这道题
            </button>
            <p className="text-xs text-slate-500">记录后进入「待定位」，再完成错因自评与复训。</p>
          </div>

          <dl className="grid gap-2 text-sm sm:grid-cols-[6rem_1fr]">
            <dt className="text-xs text-slate-500">错因类型</dt>
            <dd className="flex flex-wrap gap-1">
              {question.errorTypes.map((errorType) => (
                <span
                  key={errorType}
                  className="rounded bg-slate-100 px-2 py-0.5 text-xs text-slate-700"
                >
                  {ERROR_TYPE_LABELS[errorType]}
                </span>
              ))}
            </dd>
            <dt className="text-xs text-slate-500">变式类型</dt>
            <dd className="text-slate-700">{VARIANT_KIND_LABELS[question.variantKind]}</dd>
          </dl>

          <details className="rounded-md border border-slate-200 bg-slate-50">
            <summary className="min-h-[44px] cursor-pointer px-3 py-2 text-sm font-medium text-slate-800">
              查看答案、提示与解析
            </summary>
            <div className="space-y-4 border-t border-slate-200 px-3 py-3">
              <p className="text-sm text-slate-900">
                正确答案：
                <span className="font-semibold">{question.correctOptionId}</span>
                （选项 <MathText text={correctOptionText} />
                ）；典型误选：{question.typicalWrongOptionId}。
              </p>
              <MathText text={question.typicalErrorNote} className="block text-sm text-slate-700" />

              <div>
                <p className="text-xs text-slate-500">
                  三级提示（复训时按级给出，第三级只给公式不报选项）
                </p>
                <ol className="mt-1 space-y-1">
                  {question.hints.map((hint) => (
                    <li key={hint.level} className="text-sm text-slate-800">
                      <span className="text-slate-500">
                        {hint.level}·{HINT_KIND_LABELS[hint.kind]}：
                      </span>
                      <MathText text={hint.text} />
                    </li>
                  ))}
                </ol>
              </div>

              <div>
                <p className="text-xs text-slate-500">分步解析</p>
                <ol className="mt-1 space-y-1">
                  {question.solutionSteps.map((step, index) => (
                    <li key={`${question.id}-step-${index}`} className="text-sm text-slate-800">
                      <MathText text={step} />
                    </li>
                  ))}
                </ol>
              </div>
            </div>
          </details>
        </div>
      )}
    </article>
  );
}
