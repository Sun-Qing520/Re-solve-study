import { useEffect, useState } from 'react';
import { Link, useNavigate, useParams, useSearchParams } from 'react-router-dom';
import { ERROR_TYPE_LABELS, HINT_KIND_LABELS, WRONG_QUESTION_STATUS_LABELS } from '../data/labels';
import { findQuestionById } from '../data/questions';
import type { AttemptKind, PracticeAttempt } from '../types/wrongQuestion';
import { canUnlockNextHint, PRACTICE_PASS_NOTICE } from '../lib/reviewFlow';
import {
  canStartReview,
  isBlindReviewActive,
  reviewFailedMessage,
  reviewPassedMessage,
  reviewStageLabel,
} from '../lib/reviewSchedule';
import {
  attemptQuestionView,
  canStartNextVariant,
  displayQuestionView,
  isTaskActive,
  variantModeLabel,
} from '../lib/variantFlow';
import { pickNextActionableTask } from '../lib/onboarding';
import {
  durationPaceNote,
  formatClockDuration,
  formatReadableDuration,
} from '../lib/solveTimer';
import { useNow } from '../hooks/useNow';
import { useSolveShortcuts } from '../hooks/useSolveShortcuts';
import { useSolveTimer } from '../hooks/useSolveTimer';
import { useWrongQuestions } from '../hooks/useWrongQuestions';
import type { OptionId } from '../types/question';
import { MathText } from '../components/MathText';
import { MasteredSelfTest } from '../components/MasteredSelfTest';
import { NoteEditor } from '../components/NoteEditor';
import { QuestionDiagram } from '../components/QuestionDiagram';
import { WorkflowRibbon } from '../components/WorkflowRibbon';
import { Notice } from '../components/Workbench';

const ATTEMPT_KIND_LABELS: Record<AttemptKind, string> = {
  practice: '复训',
  review: '延迟回测',
};

function attemptLabel(attempt: PracticeAttempt): string {
  return `${ATTEMPT_KIND_LABELS[attempt.kind]}·${variantModeLabel(attempt.variant, attempt.kind)}`;
}

function formatTime(iso: string): string {
  const date = new Date(iso);
  return Number.isNaN(date.getTime()) ? iso : date.toLocaleString('zh-CN', { hour12: false });
}

export function PracticePage() {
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
  }, [recordId]);

  useEffect(() => {
    if (!recordId || !taskActive) {
      return;
    }
    store.ensureVariant(recordId);
  }, [recordId, taskActive, store]);

  if (!record) {
    return (
      <div>
        <Link
          to="/wrong"
          className="inline-flex min-h-[44px] items-center text-[14px] text-ink/55 hover:text-ink"
        >
          <span className="note-underline">← 返回错题本</span>
        </Link>
        <h2 className="mt-3 text-[24px] font-semibold leading-tight">找不到这条错题记录</h2>
        <div className="mt-4">
          <Notice>这条记录可能已被清空，或在其他浏览器中创建；当前浏览器无法读取它。</Notice>
        </div>
      </div>
    );
  }

  const question = findQuestionById(record.templateId);
  if (!question) {
    return (
      <div>
        <Link
          to="/wrong"
          className="inline-flex min-h-[44px] items-center text-[14px] text-ink/55 hover:text-ink"
        >
          <span className="note-underline">← 返回错题本</span>
        </Link>
        <h2 className="mt-3 text-[24px] font-semibold leading-tight">题目已不在题库中</h2>
        <div className="mt-4">
          <Notice>这道错题对应的题模型已不在当前题库中，无法继续练习。</Notice>
        </div>
      </div>
    );
  }

  const isReview = record.status === 'waiting_review';
  const reviewIsDue = canStartReview(record, now);
  const blindReview = isBlindReviewActive(record, now);
  const hidePriorReviewInfo = blindReview || selfTesting;
  const lastAttempt = record.attempts[record.attempts.length - 1];
  const displayView = displayQuestionView(record, question, now);
  const lastView = lastAttempt ? attemptQuestionView(lastAttempt, question) : displayView;
  const reviewCount = record.attempts.filter((attempt) => attempt.kind === 'review').length;
  const nextReviewTime = record.dueAt ? formatTime(record.dueAt) : '';
  const modeKind: AttemptKind = isReview ? 'review' : 'practice';
  const completedNote = lastAttempt
    ? lastAttempt.variant
      ? `${attemptLabel(lastAttempt)}（种子 ${String(lastAttempt.variant.seed)}）`
      : attemptLabel(lastAttempt)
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
    ? '已掌握'
    : isReview && !completedPractice
      ? `第 ${record.reviewStage + 1} 次回测`
      : '复训练习';

  const submit = submitAnswer;
  const reroll = rerollVariant;

  return (
    <div>
      {/* 极简顶部专注栏：默认隐藏进度条、规则与元数据，避免做题时分心 */}
      <header className="flex items-center justify-between gap-3 border-b border-ink/15 pb-3">
        <div className="flex min-w-0 items-center gap-3">
          <Link
            to="/"
            className="inline-flex min-h-[44px] shrink-0 items-center text-[14px] text-ink/55 hover:text-ink"
          >
            <span className="note-underline">← 返回</span>
          </Link>
          <span aria-hidden="true" className="text-ink/20">
            /
          </span>
          <p className="truncate text-[14px] text-ink/75">
            <span className="font-mono text-ink/50">{question.id}</span>
            <span className="mx-1.5 text-ink/25">·</span>
            <span className="font-medium text-ink">{modeTitle}</span>
            {isReview && taskActive ? (
              <span className="ml-2 text-[12px] text-ink/45">盲测 · 无提示</span>
            ) : null}
          </p>
        </div>
        <div className="flex shrink-0 items-center gap-3">
          {taskActive ? (
            <span
              aria-label={`本题已用时 ${formatReadableDuration(elapsedSec)}`}
              className="font-mono text-[13px] tabular-nums text-ink/40"
            >
              {formatClockDuration(elapsedSec)}
            </span>
          ) : null}
          <button
            type="button"
            aria-expanded={showMeta}
            onClick={() => setShowMeta((prev) => !prev)}
            className="inline-flex min-h-[44px] shrink-0 items-center text-[13px] text-ink/50 hover:text-ink"
          >
            <span className="note-underline">{showMeta ? '收起详情' : '任务详情'}</span>
          </button>
        </div>
      </header>

      {showMeta ? (
        <div className="mt-4 space-y-4 border border-ink/15 bg-mist/40 p-4 text-[13px] leading-6 text-ink/70">
          <WorkflowRibbon
            mode="record"
            currentStatus={record.status}
            reviewStage={record.reviewStage}
          />
          <dl className="grid gap-x-6 gap-y-1.5 sm:grid-cols-2">
            <div>
              <dt className="inline text-ink/45">题型：</dt>
              <dd className="inline text-ink">{question.title}</dd>
            </div>
            <div>
              <dt className="inline text-ink/45">知识点：</dt>
              <dd className="inline text-ink">{question.knowledgePoint}</dd>
            </div>
            <div>
              <dt className="inline text-ink/45">当前状态：</dt>
              <dd className="inline text-ink">{WRONG_QUESTION_STATUS_LABELS[record.status]}</dd>
            </div>
            <div>
              <dt className="inline text-ink/45">题面来源：</dt>
              <dd className="inline text-ink">{taskNote}</dd>
            </div>
            {record.selfReportedErrorType ? (
              <div>
                <dt className="inline text-ink/45">已确认错因：</dt>
                <dd className="inline text-ink">
                  {ERROR_TYPE_LABELS[record.selfReportedErrorType]}
                </dd>
              </div>
            ) : null}
            <div>
              <dt className="inline text-ink/45">回测安排：</dt>
              <dd className="inline text-ink">
                {nextReviewTime
                  ? `${reviewStageLabel(record.reviewStage)}｜${nextReviewTime}`
                  : '未排期'}
              </dd>
            </div>
          </dl>
          <p className="border-t border-ink/10 pt-2 text-[12px] text-ink/50">
            规则：相邻回测间隔 1、3、7、14、30 天（共 5 轮），全部通过进入阶段掌握；回测答错退回待复训并累计复发，回测作答期间不显示上次解析。
          </p>
        </div>
      ) : null}

      {record.status === 'needs_diagnosis' ? (
        <div className="mt-6 space-y-3">
          <Notice>这道错题还处于「待定位」，需要先完成错因自评才能开始复训。</Notice>
          <button
            type="button"
            onClick={() => navigate(`/wrong?focus=${encodeURIComponent(record.id)}`)}
            className="inline-flex min-h-[44px] items-center justify-center border border-ink bg-ink px-4 text-[15px] font-medium text-paper hover:bg-ink/80"
          >
            去完成错因自评
          </button>
        </div>
      ) : null}

      {isReview && !reviewIsDue ? (
        <div className="mt-6">
          <Notice>
            {nextReviewTime
              ? `回测尚未到期，安排时间是 ${nextReviewTime}。到期后再进入作答。`
              : '这条记录还没有排期回测，完成复训后会自动安排。'}
          </Notice>
        </div>
      ) : null}

      {mastered ? (
        <MasteredSelfTest
          key={record.id}
          record={record}
          question={question}
          autoStart={autoRecheck}
          onActiveChange={setSelfTesting}
          onReopen={(variant) => {
            const result = store.reopenMastered(record.id, variant);
            if (!result.ok) {
              return result.message ?? '重新加入待复训失败，请重试。';
            }
            setSelected('');
            setFeedback(null);
            return null;
          }}
        />
      ) : null}

      {/* 纯净试卷区：只留题干与 4 个选项（阶段掌握正在回炉盲测时收起旧题面） */}
      {!selfTesting ? (
        <>
          <section className="mt-8" aria-label="题目">
        <MathText text={displayView.stem} className="block text-[18px] leading-9 text-ink" />
        {displayView.diagram ? <QuestionDiagram diagram={displayView.diagram} /> : null}
      </section>

      <fieldset className="mt-7 border-0 p-0">
        <legend className="sr-only">{taskActive ? '选择一个选项' : '本题选项（不可作答）'}</legend>
        <div className="space-y-2.5">
          {displayView.options.map((option) => {
            const isChosen = marksVisible && lastAttempt?.selectedOptionId === option.id;
            const isCorrect = marksVisible && lastView.correctOptionId === option.id;
            const isSelected = selected === option.id;
            const wrongChosen = isChosen && lastAttempt?.isCorrect === false;

            let rowClass = 'border-ink/20 bg-paper';
            if (taskActive) {
              rowClass += ' hover:border-ink/50 hover:bg-mist/60';
            } else {
              rowClass = 'border-ink/10 bg-paper text-ink/45';
            }
            if (isSelected) {
              rowClass = 'border-ink bg-mark';
            } else if (wrongChosen) {
              rowClass = 'border-signal bg-paper';
            } else if (marksVisible && isCorrect) {
              rowClass = 'border-ink bg-paper';
            }

            return (
              <label
                key={option.id}
                className={`option-row grid min-h-[54px] grid-cols-[1.75rem_minmax(0,1fr)_auto] items-start gap-x-3 border px-3.5 py-3 ${
                  taskActive ? 'cursor-pointer' : 'cursor-not-allowed'
                } ${rowClass}`}
              >
                <input
                  type="radio"
                  name={`practice-${record.id}`}
                  value={option.id}
                  disabled={!taskActive}
                  checked={isSelected}
                  onChange={() => {
                    setSelected(option.id);
                    setFeedback(null);
                  }}
                  className="sr-only"
                />
                <span
                  className={`mt-0.5 flex h-6 w-6 items-center justify-center border text-[13px] font-semibold ${
                    isSelected
                      ? 'border-ink bg-ink text-paper'
                      : !taskActive
                        ? 'border-ink/15 text-ink/35'
                        : 'border-ink/30 text-ink/60'
                  }`}
                  aria-hidden="true"
                >
                  {option.id}
                </span>
                <span className="min-w-0 text-base leading-7">
                  <MathText text={option.text} />
                </span>
                <span className="mt-1 flex shrink-0 flex-col items-end gap-1">
                  {marksVisible && isChosen && lastAttempt?.isCorrect ? (
                    <span className="text-[12px] font-semibold leading-4 text-ink">✓ 答对</span>
                  ) : null}
                  {wrongChosen ? (
                    <span className="text-[12px] font-semibold leading-4 text-signal">× 你选的</span>
                  ) : null}
                  {marksVisible && !lastAttempt?.isCorrect && isCorrect ? (
                    <span className="text-[12px] font-semibold leading-4 text-ink">正确答案</span>
                  ) : null}
                </span>
              </label>
            );
          })}
        </div>

        {feedback ? (
          <p
            role="alert"
            className="mt-3 border-l-2 border-signal py-2 pl-3 text-[14px] leading-6 text-ink"
          >
            {feedback}
          </p>
        ) : null}

        {taskActive ? (
          <div className="mt-5 space-y-2">
            <div className="flex flex-wrap items-center justify-end gap-3">
              {canReroll ? (
                <button
                  type="button"
                  onClick={reroll}
                  className="inline-flex min-h-[46px] items-center justify-center border border-ink/30 px-4 text-[15px] font-medium text-ink hover:border-ink hover:bg-mist"
                >
                  换一道同型新变式重测
                </button>
              ) : null}
              <button
                type="button"
                onClick={submit}
                className="inline-flex min-h-[46px] items-center justify-center border border-ink bg-ink px-6 text-[15px] font-medium text-paper hover:bg-ink/80 active:bg-ink/70"
              >
                {isReview ? '提交回测答案' : '提交答案'}
              </button>
            </div>
            <p className="hidden text-right text-[12px] text-ink/40 sm:block">
              快捷键：A–D / 1–4 选题 · Enter 提交
              {canReroll ? ' · N 换变式' : ''}
              {canUnlockHintNow ? ' · H 解锁提示' : ''}
            </p>
            {blindReview ? (
              <p className="border-l-2 border-ink/30 bg-mist/50 py-2 pl-3 pr-3 text-[13px] leading-6 text-ink/65">
                延迟回测中已自动隐藏上一次作答结果与分步解析，避免依赖短期记忆；提交本轮答案后立即恢复查看。
              </p>
            ) : null}
          </div>
        ) : null}
      </fieldset>
        </>
      ) : null}

      {lastAttempt && !hidePriorReviewInfo ? (
        <section className="mt-8 border-t-2 border-ink pt-4" aria-labelledby="attempt-result">
          <div className="flex flex-wrap items-baseline gap-x-3 gap-y-1">
            <h3 id="attempt-result" className="text-lg font-semibold leading-7 text-ink">
              {taskActive ? '上一次' : ''}
              {lastAttempt.kind === 'review' ? '回测结果' : '复训结果'}
            </h3>
            <span
              className={`text-[14px] font-semibold ${
                lastAttempt.isCorrect ? 'text-ink/65' : 'text-signal'
              }`}
            >
              {lastAttempt.isCorrect ? '✓ 答对' : '× 答错'}
            </span>
            {lastAttempt.durationSec !== undefined ? (
              <span className="text-[13px] text-ink/50">
                用时 {formatReadableDuration(lastAttempt.durationSec)} ·{' '}
                {durationPaceNote(lastAttempt.durationSec)}
              </span>
            ) : null}
          </div>
          <p className="mt-2 text-base leading-7 text-ink/80">
            你选 {lastAttempt.selectedOptionId}；正确答案：{lastView.correctOptionId}（
            <MathText text={correctOptionText} />）
          </p>

          {lastAttempt.kind === 'review' ? (
            <p className="mt-2 text-[15px] leading-7 text-ink/80">
              {lastAttempt.isCorrect
                ? reviewPassedMessage(reviewCount - 1)
                : reviewFailedMessage(record.recurrenceCount)}
            </p>
          ) : lastAttempt.isCorrect ? (
            <p className="mt-2 text-[15px] leading-7 text-ink/80">
              {PRACTICE_PASS_NOTICE}
              {nextReviewTime ? `，第 1 次回测安排在 ${nextReviewTime}。` : ''}
            </p>
          ) : null}

          {!lastAttempt.isCorrect ? (
            <p className="mt-2 text-[15px] leading-7 text-ink/80">
              {lastAttempt.selectedOptionId === lastView.typicalWrongOptionId ? (
                <MathText text={lastView.typicalErrorNote} />
              ) : (
                <>
                  {`选项 ${lastAttempt.selectedOptionId} 不是本题典型误选，请对照下方解析核对思路：`}
                  <MathText text={lastView.typicalErrorNote} />
                </>
              )}
            </p>
          ) : null}

          {!taskActive && lastAttempt.isCorrect ? (
            <div className="mt-5 flex flex-wrap items-center gap-2 border-t border-ink/15 pt-4">
              {nextTask ? (
                <Link
                  to={nextTask.to}
                  className="inline-flex min-h-[44px] items-center justify-center border border-ink bg-ink px-5 text-[15px] font-medium text-paper hover:bg-ink/80"
                >
                  下一题：{nextTask.question.id}（{nextTask.kindLabel}）→
                </Link>
              ) : null}
              <Link
                to="/"
                className="inline-flex min-h-[44px] items-center justify-center border border-ink/30 bg-paper px-4 text-[15px] font-medium text-ink hover:border-ink hover:bg-mist"
              >
                返回今日页
              </Link>
              <Link
                to="/wrong"
                className="inline-flex min-h-[44px] items-center justify-center border border-ink/20 bg-paper px-4 text-[14px] text-ink/70 hover:border-ink hover:text-ink"
              >
                去错题本
              </Link>
            </div>
          ) : null}

          {mastered ? (
            <div className="mt-4">
              <Notice>
                这条错题已完成 1、3、7、14、30 天长周期回测，进入「阶段掌握」。考前可随时在上方「阶段掌握题回炉抽查」中用新变式检验。
              </Notice>
            </div>
          ) : null}

          <div className="mt-4 border-t border-ink/10 pt-2">
            <NoteEditor
              key={`${record.id}-note`}
              recordId={record.id}
              note={record.note}
              compact
              onSave={(nextNote) => store.updateNote(record.id, nextNote)}
            />
          </div>
        </section>
      ) : null}

      {record.status === 'needs_practice' && record.attempts.length > 0 ? (
        <section className="mt-8 border-t border-ink/15 pt-4" aria-labelledby="hint-progress">
          <div className="flex flex-wrap items-baseline justify-between gap-2">
            <h3 id="hint-progress" className="font-kai text-[15px] leading-6 text-ink/70">
              三级提示
            </h3>
            <p className="text-[13px] leading-5 text-ink/45">
              {record.hintProgress} / {displayView.hints.length} 已解锁
            </p>
          </div>
          <ol className="mt-3 space-y-2">
            {displayView.hints.map((hint) => {
              const unlocked = hint.level <= record.hintProgress;
              return (
                <li
                  key={hint.level}
                  className={`grid gap-1 border-l-2 py-2 pl-3 sm:grid-cols-[8.5rem_minmax(0,1fr)] sm:gap-3 ${
                    unlocked ? 'border-ink/40' : 'border-ink/10'
                  }`}
                >
                  <div className="text-[13px] leading-5">
                    <span
                      className={`font-medium ${unlocked ? 'text-ink/75' : 'text-ink/40'}`}
                    >
                      第 {hint.level} 级 · {HINT_KIND_LABELS[hint.kind]}
                    </span>
                  </div>
                  <div
                    className={`text-[15px] leading-7 ${unlocked ? 'text-ink' : 'text-ink/35'}`}
                  >
                    {unlocked ? <MathText text={hint.text} /> : '未解锁'}
                  </div>
                </li>
              );
            })}
          </ol>
          {canUnlockNextHint(record) ? (
            <button
              type="button"
              onClick={() => store.unlockHint(record.id)}
              className="mt-3 inline-flex min-h-[44px] items-center justify-center border border-ink/30 px-4 text-[15px] font-medium text-ink hover:border-ink hover:bg-mist"
            >
              {`解锁第 ${record.hintProgress + 1} 级提示${
                nextHint ? `（${HINT_KIND_LABELS[nextHint.kind]}）` : ''
              }`}
            </button>
          ) : null}
        </section>
      ) : null}

      {record.attempts.length > 0 && !hidePriorReviewInfo ? (
        <section className="mt-8 border-t border-ink/15 pt-4" aria-labelledby="solution-steps">
          <h3 id="solution-steps" className="font-kai text-[15px] leading-6 text-ink/70">
            {taskActive && lastAttempt ? '上一次作答的解析' : '分步解析'}
          </h3>
          <ol className="mt-3 space-y-3">
            {lastView.solutionSteps.map((step, index) => (
              <li
                key={`${question.id}-step-${index}`}
                className="grid grid-cols-[1.75rem_minmax(0,1fr)] gap-2 text-[15px] leading-7 text-ink/85"
              >
                <span className="font-mono text-[12px] leading-6 text-ink/35">
                  {String(index + 1).padStart(2, '0')}
                </span>
                <MathText text={step} />
              </li>
            ))}
          </ol>
        </section>
      ) : null}

      {record.attempts.length > 0 && !hidePriorReviewInfo ? (
        <details className="mt-8 border-t border-ink/15 pt-2">
          <summary className="flex min-h-[44px] cursor-pointer items-center justify-between text-[14px] text-ink/55 hover:text-ink">
            <span className="note-underline">查看历史尝试记录（{record.attempts.length} 次）</span>
          </summary>
          <ol className="mt-2">
            {record.attempts.map((attempt, index) => (
              <li key={attempt.id} className="border-b border-ink/10 py-3 last:border-b-0">
                <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-[13px] leading-5">
                  <span className="font-medium text-ink/75">
                    第 {index + 1} 次 · {attemptLabel(attempt)}
                  </span>
                  <span className={attempt.isCorrect ? 'text-ink/55' : 'text-signal'}>
                    {attempt.isCorrect ? '✓ 答对' : '× 答错'}
                  </span>
                  <span className="text-ink/40">{formatTime(attempt.answeredAt)}</span>
                </div>
                <p className="mt-0.5 text-[13px] leading-6 text-ink/50">
                  选 {attempt.selectedOptionId}；
                  {attempt.kind === 'review'
                    ? '回测未使用提示'
                    : `提交前已解锁 ${attempt.hintLevelUsed} 级提示`}
                  {attempt.durationSec !== undefined
                    ? `；用时 ${formatReadableDuration(attempt.durationSec)}`
                    : ''}
                </p>
              </li>
            ))}
          </ol>
        </details>
      ) : null}
    </div>
  );
}
