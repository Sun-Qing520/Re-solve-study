import { useEffect, useRef, useState } from 'react';
import { ERROR_TYPE_LABELS } from '../data/labels';
import { suggestDiagnosis } from '../lib/errorAdvice';
import { wrongQuestionStore } from '../lib/wrongQuestionStore';
import { ERROR_TYPES } from '../types/question';
import type { ErrorType, QuestionTemplate } from '../types/question';
import type { WrongQuestion } from '../types/wrongQuestion';
import { Button } from './Button';
import { MathText } from './MathText';
import { Modal } from './Modal';

interface DiagnosisDialogProps {
  readonly record: WrongQuestion;
  readonly question: QuestionTemplate;
  readonly open: boolean;
  readonly onClose: () => void;
  readonly onConfirmed?: (errorType: ErrorType) => void;
}

/**
 * 错因自评：由学生自己确认错因，系统只给出基于典型误选的规则建议，
 * 不做自动识别，也不宣称 AI 诊断。
 */
export function DiagnosisDialog({
  record,
  question,
  open,
  onClose,
  onConfirmed,
}: DiagnosisDialogProps) {
  const advice = suggestDiagnosis(question, record.originalWrongOptionId);
  const [chosen, setChosen] = useState<ErrorType>(record.selfReportedErrorType ?? advice.errorType);
  const [error, setError] = useState<string | null>(null);
  const firstRadioRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (!open) {
      return;
    }
    setChosen(record.selfReportedErrorType ?? advice.errorType);
    setError(null);
  }, [open, record.id, record.selfReportedErrorType, advice.errorType]);

  function confirm() {
    const result = wrongQuestionStore.confirmDiagnosis(record.id, chosen);
    if (!result.ok) {
      setError(result.message ?? '确认失败，请重试。');
      return;
    }
    setError(null);
    onConfirmed?.(chosen);
    onClose();
  }

  const chosenOptionText =
    question.options.find((option) => option.id === record.originalWrongOptionId)?.text ?? '';

  return (
    <Modal
      open={open}
      title="错因自评"
      subtitle={`题模型 ${question.id}｜${question.title}`}
      onClose={onClose}
      initialFocusRef={firstRadioRef}
      footer={
        <>
          <Button variant="secondary" onClick={onClose}>
            稍后处理
          </Button>
          <Button variant="primary" onClick={confirm}>
            确认错因
          </Button>
        </>
      }
    >
      <div className="rounded-md border border-slate-200 bg-slate-50 px-3 py-2 text-sm text-slate-800">
        <p>
          你当时选错：<span className="font-semibold">{record.originalWrongOptionId}</span>
          （<MathText text={chosenOptionText} />）
        </p>
        {record.note ? <p className="mt-1 text-slate-600">备注：{record.note}</p> : null}
      </div>

      <div>
        <p className="text-sm font-medium text-slate-900">基于典型误选的规则建议</p>
        <p className="mt-1 text-sm leading-6 text-slate-700">{advice.suggestion}</p>
        <p className="mt-1 text-xs text-slate-500">{advice.basis}</p>
      </div>

      <fieldset className="border-0 p-0">
        <legend className="text-sm font-medium text-slate-900">你认为自己属于哪类错因</legend>
        <p className="mt-1 text-xs leading-5 text-slate-500">
          建议仅供参考，可改选更符合你当时思路的一项。
        </p>
        <div className="mt-2 space-y-1">
          {ERROR_TYPES.map((errorType, index) => (
            <label
              key={errorType}
              className="flex min-h-[44px] cursor-pointer items-center gap-2 rounded-md border border-slate-200 px-3 py-2 text-sm text-slate-900 hover:bg-slate-50"
            >
              <input
                ref={index === 0 ? firstRadioRef : undefined}
                type="radio"
                name={`error-type-${record.id}`}
                value={errorType}
                checked={chosen === errorType}
                onChange={() => {
                  setChosen(errorType);
                  setError(null);
                }}
                className="size-4 shrink-0 accent-slate-800"
              />
              {ERROR_TYPE_LABELS[errorType]}
            </label>
          ))}
        </div>
      </fieldset>

      <p className="text-xs leading-5 text-slate-500">
        确认后状态变为「待复训」，即可开始本轮复训练习。
      </p>

      {error ? (
        <p role="alert" className="rounded-md border border-red-200 bg-red-50 px-3 py-2 text-sm text-red-800">
          {error}
        </p>
      ) : null}
    </Modal>
  );
}
