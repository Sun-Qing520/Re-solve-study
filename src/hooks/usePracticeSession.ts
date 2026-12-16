import { useEffect, useState } from 'react';
import { useNavigate, useParams, useSearchParams } from 'react-router-dom';
import { findQuestionById } from '../data/questions';
import { pickNextActionableTask } from '../lib/onboarding';
import { canUnlockNextHint } from '../lib/reviewFlow';
import { canStartReview, isBlindReviewActive } from '../lib/reviewSchedule';
import {
  attemptQuestionView,
  canStartNextVariant,
  displayQuestionView,
  isTaskActive,
  variantModeLabel,
} from '../lib/variantFlow';
import type { MutationResult } from '../lib/wrongQuestionStore';
import type { OptionId, QuestionHint, QuestionTemplate } from '../types/question';
import type { VariantSnapshot } from '../types/variant';
import type { AttemptKind, PracticeAttempt, WrongQuestion } from '../types/wrongQuestion';
import { useNow } from './useNow';
import { useSolveShortcuts } from './useSolveShortcuts';
import { useSolveTimer } from './useSolveTimer';
import { useWrongQuestions } from './useWrongQuestions';

const ATTEMPT_KIND_LABELS: Record<AttemptKind, string> = {
  practice: '复训',
  review: '延迟回测',
};

export function formatPracticeTime(iso: string): string {
  const date = new Date(iso);
  return Number.isNaN(date.getTime()) ? iso : date.toLocaleString('zh-CN', { hour12: false });
}

export function formatAttemptLabel(attempt: PracticeAttempt): string {
  return `${ATTEMPT_KIND_LABELS[attempt.kind]}·${variantModeLabel(attempt.variant, attempt.kind)}`;
}

export interface PracticeSessionReady {
  readonly status: 'ready';
  readonly record: WrongQuestion;
  readonly question: QuestionTemplate;
  readonly selected: OptionId | '';
  readonly feedback: string | null;
  readonly showMeta: boolean;
  readonly selfTesting: boolean;
  readonly autoRecheck: boolean;
  readonly elapsedSec: number;
  readonly taskActive: boolean;
  readonly isReview: boolean;
  readonly reviewIsDue: boolean;
  readonly blindReview: boolean;
  readonly hidePriorReviewInfo: boolean;
  readonly mastered: boolean;
  readonly canReroll: boolean;
  readonly canUnlockHintNow: boolean;
  readonly lastAttempt: PracticeAttempt | undefined;
  readonly displayView: QuestionTemplate;
  readonly lastView: QuestionTemplate;
  readonly reviewCount: number;
  readonly nextReviewTime: string;
  readonly taskNote: string;
  readonly marksVisible: boolean;
  readonly correctOptionText: string;
  readonly nextHint: QuestionHint | undefined;
  readonly nextTask: ReturnType<typeof pickNextActionableTask>;
  readonly modeTitle: string;
  readonly selectOption: (optionId: OptionId) => void;
  readonly toggleMeta: () => void;
  readonly setSelfTesting: (active: boolean) => void;
  readonly submitAnswer: () => void;
  readonly rerollVariant: () => void;
  readonly unlockHint: () => void;
  readonly updateNote: (note: string) => MutationResult;
  readonly reopenMastered: (variant: VariantSnapshot) => string | null;
  readonly goToDiagnosis: () => void;
}

export type PracticeSession =
  | { readonly status: 'missing_record' }
  | { readonly status: 'missing_question' }
  | PracticeSessionReady;

/**
 * 练习与延迟回测页的状态与交互逻辑：
 * 集中管理变式快照锁定、计时器、盲测防剧透、快捷键与提交动作，让页面组件保持纯粹展示。
 */
export function usePracticeSession(): PracticeSession {
  const { recordId } = useParams<{ recordId: string }>();
  const [searchParams] = useSearchParams();
  const navigate = useNavigate();
  const { records, store } = useWrongQuestions();

  const [selected, setSelected] = useState<OptionId | ''>('');
  const [feedback, setFeedback] = useState<string | null>(null);
  const [showMeta, setShowMeta] = useState(false);
  const [selfTesting, setSelfTesting] = useState(false);

  const autoRecheck = searchParams.get('recheck') === '1';
  const record = records.find((item) => item.id === recordId);
  const now = useNow();
  const taskActive = record ? isTaskActive(record, now) : false;
  const timerResetKey = record
    ? `${record.id}:${record.attempts.length}:${record.activeVariant?.seed ?? 'orig'}`
    : 'none';
  const elapsedSec = useSolveTimer(timerResetKey, taskActive);

  const isReviewMode = record?.status === 'waiting_review';
  const canRerollNow = record ? canStartNextVariant(record) : false;
  const canUnlockHintNow = record ? canUnlockNextHint(record) : false;
  const nextTaskNow =
    record && !taskActive ? pickNextActionableTask(records, now, record.id) : null;
  const lastAttemptNow = record ? record.attempts[record.attempts.length - 1] : undefined;

  const submitAnswer = () => {
    if (!record) {
      return;
    }
    if (!selected) {
      setFeedback('请先选择一个选项再提交。');
      return;
    }
    const result = isReviewMode
      ? store.submitReview(record.id, selected, undefined, elapsedSec)
      : store.submitAttempt(record.id, selected, undefined, elapsedSec);
    if (!result.ok) {
      setFeedback(result.message ?? '提交失败，请重试。');
      return;
    }
    setFeedback(null);
    setSelected('');
  };

  const rerollVariant = () => {
    if (!record) {
      return;
    }
    const result = store.nextVariant(record.id);
    if (!result.ok) {
      setFeedback(result.message ?? '换新变式失败，请重试。');
      return;
    }
    setFeedback(null);
    setSelected('');
  };

  useSolveShortcuts((action) => {
    if (!record) {
      return;
    }
    if (action.type === 'select' && taskActive) {
      setSelected(action.optionId);
      setFeedback(null);
      return;
    }
    if (action.type === 'submit_or_next') {
      if (taskActive) {
        submitAnswer();
      } else if (lastAttemptNow?.isCorrect && nextTaskNow) {
        navigate(nextTaskNow.to);
      }
      return;
    }
    if (action.type === 'next_question' && taskActive && canRerollNow) {
      rerollVariant();
      return;
    }
    if (action.type === 'unlock_hint' && canUnlockHintNow) {
      store.unlockHint(record.id);
    }
  }, Boolean(record));

  useEffect(() => {
    setSelected('');
    setFeedback(null);
    setShowMeta(false);
    setSelfTesting(false);
  }, [recordId]);

  useEffect(() => {
    if (!recordId || !taskActive) {
      return;
    }
    store.ensureVariant(recordId);
  }, [recordId, taskActive, store]);

  if (!record) {
    return { status: 'missing_record' };
  }

  const question = findQuestionById(record.templateId);
  if (!question) {
    return { status: 'missing_question' };
  }

  const isReview = record.status === 'waiting_review';
  const reviewIsDue = canStartReview(record, now);
  const blindReview = isBlindReviewActive(record, now);
  const hidePriorReviewInfo = blindReview || selfTesting;
  const lastAttempt = record.attempts[record.attempts.length - 1];
  const displayView = displayQuestionView(record, question, now);
  const lastView = lastAttempt ? attemptQuestionView(lastAttempt, question) : displayView;
  const reviewCount = record.attempts.filter((attempt) => attempt.kind === 'review').length;
  const nextReviewTime = record.dueAt ? formatPracticeTime(record.dueAt) : '';
  const modeKind: AttemptKind = isReview ? 'review' : 'practice';
  const completedNote = lastAttempt
    ? lastAttempt.variant
      ? `${formatAttemptLabel(lastAttempt)}（种子 ${String(lastAttempt.variant.seed)}）`
      : formatAttemptLabel(lastAttempt)
    : null;
  const taskNote = taskActive
    ? record.activeVariant
      ? `${variantModeLabel(record.activeVariant, modeKind)}（种子 ${String(record.activeVariant.seed)}）`
      : variantModeLabel(null, modeKind)
    : (completedNote ?? variantModeLabel(null, modeKind));

  const marksVisible = lastAttempt !== undefined && displayView.stem === lastView.stem;
  const correctOptionText =
    lastView.options.find((option) => option.id === lastView.correctOptionId)?.text ?? '';
  const nextHint =
    record.status === 'needs_practice'
      ? displayView.hints.find((hint) => hint.level === record.hintProgress + 1)
      : undefined;
  const mastered = record.status === 'mastered';
  const canReroll = canStartNextVariant(record);
  const nextTask = !taskActive ? pickNextActionableTask(records, now, record.id) : null;

  const completedPractice =
    lastAttempt !== undefined && lastAttempt.kind === 'practice' && !taskActive;
  const modeTitle = mastered
    ? '阶段掌握'
    : isReview && !completedPractice
      ? `第 ${record.reviewStage + 1} 次回测`
      : '复训练习';

  return {
    status: 'ready',
    record,
    question,
    selected,
    feedback,
    showMeta,
    selfTesting,
    autoRecheck,
    elapsedSec,
    taskActive,
    isReview,
    reviewIsDue,
    blindReview,
    hidePriorReviewInfo,
    mastered,
    canReroll,
    canUnlockHintNow,
    lastAttempt,
    displayView,
    lastView,
    reviewCount,
    nextReviewTime,
    taskNote,
    marksVisible,
    correctOptionText,
    nextHint,
    nextTask,
    modeTitle,
    selectOption: (optionId) => {
      setSelected(optionId);
      setFeedback(null);
    },
    toggleMeta: () => setShowMeta((prev) => !prev),
    setSelfTesting,
    submitAnswer,
    rerollVariant,
    unlockHint: () => store.unlockHint(record.id),
    updateNote: (note) => store.updateNote(record.id, note),
    reopenMastered: (variant) => {
      const result = store.reopenMastered(record.id, variant);
      if (!result.ok) {
        return result.message ?? '重新加入待复训失败，请重试。';
      }
      setSelected('');
      setFeedback(null);
      return null;
    },
    goToDiagnosis: () => navigate(`/wrong?focus=${encodeURIComponent(record.id)}`),
  };
}
