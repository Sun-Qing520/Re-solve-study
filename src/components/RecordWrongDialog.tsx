import { useEffect, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { WRONG_QUESTION_STATUS_LABELS } from '../data/labels';
import { validateNewWrongQuestion } from '../lib/reviewFlow';
import { screeningStore } from '../lib/screeningStore';
import { wrongQuestionStore } from '../lib/wrongQuestionStore';
import type { OptionId, QuestionTemplate } from '../types/question';
import type { WrongQuestionStatus } from '../types/wrongQuestion';
import { Button } from './Button';
import { ConfirmDialog } from './ConfirmDialog';
import { MathText } from './MathText';
import { Modal } from './Modal';

interface RecordWrongDialogProps {
  readonly question: QuestionTemplate;
  readonly open: boolean;
  readonly onClose: () => void;
}

const NOTE_MAX_LENGTH = 200;

export function RecordWrongDialog({ question, open, onClose }: RecordWrongDialogProps) {
  const navigate = useNavigate();
  const firstOptionRef = useRef<HTMLInputElement>(null);
  const [wrongOptionId, setWrongOptionId] = useState<OptionId | ''>('');
  const [note, setNote] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [duplicateAcknowledged, setDuplicateAcknowledged] = useState(false);
  const [duplicateOf, setDuplicateOf] = useState<WrongQuestionStatus | null>(null);
  const [savedId, setSavedId] = useState<string | null>(null);

  useEffect(() => {
    if (!open) {
      return;
    }
    setWrongOptionId('');
    setNote('');
    setError(null);
    setDuplicateAcknowledged(false);
    setDuplicateOf(null);
    setSavedId(null);
  }, [open]);

  function save(acknowledgeDuplicate = false) {
    if (!wrongOptionId) {
      setError('请选择你当时选错的选项。');
      return;
    }
    const input = { templateId: question.id, originalWrongOptionId: wrongOptionId, note };
    const problems = validateNewWrongQuestion(input, question);
    if (problems.length > 0) {
      setError(problems[0]);
      return;
    }
    const existing = wrongQuestionStore.findByTemplateId(question.id);
    if (existing && !acknowledgeDuplicate && !duplicateAcknowledged) {
      setDuplicateOf(existing.status);
      setError(null);
      return;
    }
    const result = wrongQuestionStore.addRecord(input);
    if (!result.ok || !result.record) {
      setError(result.message ?? '保存失败，请重试。');
      return;
    }
    screeningStore.unmarkPassed(question.id);
    setDuplicateOf(null);
    setSavedId(result.record.id);
    setError(null);
  }

  function goToDiagnosis(recordId: string) {
    onClose();
    navigate(`/wrong?focus=${encodeURIComponent(recordId)}`);
  }

  return (
    <>
      <Modal
        open={open && savedId === null}
        title="记录这道错题"
        subtitle={`题模型 ${question.id}｜${question.title}`}
        onClose={onClose}
        initialFocusRef={firstOptionRef}
        footer={
          <>
            <Button variant="secondary" onClick={onClose}>
              取消
            </Button>
            <Button variant="primary" onClick={() => save()}>
              存入错题本
            </Button>
          </>
        }
      >
        <fieldset className="border-0 p-0">
          <legend className="text-[15px] font-medium text-ink">你当时选错的选项</legend>
          <p className="mt-1 text-[13px] leading-5 text-ink/50">
            选择你真实选错的那一项；正确选项不能作为错误选项。
          </p>
          <div className="mt-2 space-y-1">
            {question.options.map((option, index) => (
              <label
                key={option.id}
                className="flex min-h-[44px] cursor-pointer items-start gap-2.5 border border-ink/15 px-3 py-2 hover:border-ink/40 hover:bg-mist/60"
              >
                <input
                  ref={index === 0 ? firstOptionRef : undefined}
                  type="radio"
                  name={`wrong-option-${question.id}`}
                  value={option.id}
                  checked={wrongOptionId === option.id}
                  onChange={() => {
                    setWrongOptionId(option.id);
                    setError(null);
                    setDuplicateAcknowledged(false);
                  }}
                  className="mt-1.5 size-4 shrink-0 accent-ink"
                />
                <span className="min-w-0 flex-1 text-[15px] leading-7 text-ink">
                  <span className="font-medium text-ink/50">{option.id}.</span>{' '}
                  <MathText text={option.text} />
                </span>
              </label>
            ))}
          </div>
        </fieldset>

        <div>
          <label htmlFor={`note-${question.id}`} className="text-[15px] font-medium text-ink">
            备注（可选）
          </label>
          <textarea
            id={`note-${question.id}`}
            value={note}
            maxLength={NOTE_MAX_LENGTH}
            rows={3}
            onChange={(event) => setNote(event.target.value)}
            placeholder="例如：把 5 s 直接代进了位移公式"
            className="mt-1 w-full border border-ink/25 bg-paper px-3 py-2 text-[15px] leading-6 text-ink placeholder:text-ink/35"
          />
          <p className="mt-1 text-[12px] text-ink/45">{`${note.length}/${NOTE_MAX_LENGTH} 字`}</p>
        </div>

        <p className="text-[13px] leading-5 text-ink/50">
          保存后初始状态为「待定位」，需要你再完成错因自评。
        </p>

        {error ? (
          <p role="alert" className="border-l-2 border-signal py-2 pl-3 text-[14px] leading-6 text-ink">
            {error}
          </p>
        ) : null}
      </Modal>

      <ConfirmDialog
        open={open && duplicateOf !== null && savedId === null}
        title="这道题模型已经录入过错题"
        description={
          <>
            <p>
              题模型 {question.id} 已有一条错题记录，当前状态为「
              {duplicateOf ? WRONG_QUESTION_STATUS_LABELS[duplicateOf] : ''}」。
            </p>
            <p className="mt-2">
              再记录一条会生成独立的错题，需要分别完成复训与后续回测。是否继续？
            </p>
          </>
        }
        confirmLabel="仍然再记一条"
        cancelLabel="返回修改"
        onConfirm={() => {
          setDuplicateAcknowledged(true);
          setDuplicateOf(null);
          save(true);
        }}
        onCancel={() => setDuplicateOf(null)}
      />

      <Modal
        open={open && savedId !== null}
        title="已加入错题本"
        subtitle={`题模型 ${question.id}，状态：待定位`}
        onClose={onClose}
        footer={
          <>
            <Button variant="secondary" onClick={onClose}>
              稍后处理
            </Button>
            <Button
              variant="primary"
              onClick={() => {
                if (savedId) {
                  goToDiagnosis(savedId);
                }
              }}
            >
              开始错因自评
            </Button>
          </>
        }
      >
        <p className="text-[15px] leading-7 text-ink/75">
          记录已保存在当前浏览器。下一步请完成错因自评，之后才能进入复训练习。
        </p>
      </Modal>
    </>
  );
}