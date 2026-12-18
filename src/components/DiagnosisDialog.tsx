import { useEffect, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { ERROR_TYPE_LABELS } from '../data/labels';
import { suggestDiagnosis } from '../lib/errorAdvice';
import { wrongQuestionStore } from '../lib/wrongQuestionStore';
import { ERROR_TYPES } from '../types/question';
import type { ErrorType, QuestionTemplate } from '../types/question';
import type { WrongQuestion } from '../types/wrongQuestion';
import { Button } from './Button';
import { CustomImagePreview } from './CustomImagePreview';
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
  const navigate = useNavigate();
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

  function confirm(startPracticeNow: boolean) {
    const result = wrongQuestionStore.confirmDiagnosis(record.id, chosen);
    if (!result.ok) {
      setError(result.message ?? '确认失败，请重试。');
      return;
    }
    setError(null);
    onConfirmed?.(chosen);
    onClose();
    if (startPracticeNow) {
      navigate(`/practice/${record.id}`);
    }
  }

  const chosenOptionText = record.originalWrongOptionId
    ? (question.options.find((option) => option.id === record.originalWrongOptionId)?.text ?? '')
    : '';
  const custom = record.customQuestion;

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
          <Button variant="secondary" onClick={() => confirm(false)}>
            仅保存错因
          </Button>
          <Button variant="primary" onClick={() => confirm(true)}>
            确认并立即复训 →
          </Button>
        </>
      }
    >
      <div className="space-y-2 border border-ink/15 bg-mist/70 px-3 py-2.5 text-[15px] leading-7 text-ink">
        {custom ? (
          <>
            <p className="text-[13px] font-medium text-ink/70">
              自有错题{custom.sourceLabel ? ` · ${custom.sourceLabel}` : ''}
            </p>
            {custom.stemText ? (
              <p className="whitespace-pre-wrap text-[14px] leading-6 text-ink">{custom.stemText}</p>
            ) : null}
            {custom.imageId ? (
              <CustomImagePreview imageId={custom.imageId} compact />
            ) : null}
            {custom.myWrongAnswer ? (
              <p className="text-[13px] text-ink/65">当时错解：{custom.myWrongAnswer}</p>
            ) : null}
          </>
        ) : (
          <p>
            你当时选错：<span className="font-semibold">{record.originalWrongOptionId}</span>（
            <MathText text={chosenOptionText} />）
          </p>
        )}
        {record.note ? <p className="text-[13px] text-ink/60">备注：{record.note}</p> : null}
      </div>

      <div>
        <p className="font-kai text-[15px] text-ink/70">
          {custom ? '基于所挂题模型的易错参考' : '基于典型误选的规则建议'}
        </p>
        <MathText
          text={advice.suggestion}
          className="mt-1.5 block text-[15px] leading-7 text-ink/75"
        />
        <p className="mt-1 text-[13px] leading-5 text-ink/50">{advice.basis}</p>
      </div>

      <fieldset className="border-0 p-0">
        <legend className="text-[15px] font-medium text-ink">你认为自己属于哪类错因</legend>
        <p className="mt-1 text-[13px] leading-5 text-ink/50">
          建议仅供参考，可改选更符合你当时思路的一项。
        </p>
        <div className="mt-2 space-y-1">
          {ERROR_TYPES.map((errorType, index) => (
            <label
              key={errorType}
              className="flex min-h-[44px] cursor-pointer items-center gap-2.5 border border-ink/15 px-3 py-2 text-[15px] text-ink hover:border-ink/40 hover:bg-mist/60"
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
                className="size-4 shrink-0 accent-ink"
              />
              {ERROR_TYPE_LABELS[errorType]}
            </label>
          ))}
        </div>
      </fieldset>

      <p className="text-[13px] leading-5 text-ink/50">
        确认后状态变为「待复训」，即可开始本轮复训练习。
      </p>

      {error ? (
        <p role="alert" className="border-l-2 border-signal py-2 pl-3 text-[14px] leading-6 text-ink">
          {error}
        </p>
      ) : null}
    </Modal>
  );
}