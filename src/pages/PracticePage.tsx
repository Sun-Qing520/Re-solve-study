import { useEffect, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { ERROR_TYPE_LABELS, HINT_KIND_LABELS, WRONG_QUESTION_STATUS_LABELS } from '../data/labels';
import { findQuestionById } from '../data/questions';
import type { AttemptKind, PracticeAttempt } from '../types/wrongQuestion';
import { canUnlockNextHint, PRACTICE_PASS_NOTICE } from '../lib/reviewFlow';
import {
  canStartReview,
  reviewFailedMessage,
  reviewPassedMessage,
  reviewStageLabel,
} from '../lib/reviewSchedule';
import { attemptQuestionView, canStartNextVariant, displayQuestionView, isTaskActive, variantModeLabel } from '../lib/variantFlow';
import { useWrongQuestions } from '../hooks/useWrongQuestions';
import type { OptionId } from '../types/question';
import { MathText } from '../components/MathText';
import { MasteredSelfTest } from '../components/MasteredSelfTest';
import { AsideBlock, Notice, WorkbenchPage } from '../components/Workbench';

const ATTEMPT_KIND_LABELS: Record<AttemptKind, string> = {
  practice: '复训',
  review: '延迟回测',
};

/** 一次作答到底是变式还是原题，以冻结在尝试记录里的快照为准。 */
function attemptLabel(attempt: PracticeAttempt): string {
  return `${ATTEMPT_KIND_LABELS[attempt.kind]}·${variantModeLabel(attempt.variant, attempt.kind)}`;
}

function formatTime(iso: string): string {
  const date = new Date(iso);
  return Number.isNaN(date.getTime()) ? iso : date.toLocaleString('zh-CN', { hour12: false });
}

export function PracticePage() {
  const { recordId } = useParams<{ recordId: string }>();
  const navigate = useNavigate();
  const { records, store } = useWrongQuestions();
  const [selected, setSelected] = useState<OptionId | ''>('');
  const [feedback, setFeedback] = useState<string | null>(null);

  const record = records.find((item) => item.id === recordId);
  const now = new Date();
  // 任务真正开始（待复训，或回测已到期）才锁定本轮快照；通过后不会提前生成下一轮题面。
  const taskActive = record ? isTaskActive(record, now) : false;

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
        <h2 className="mt-3 text-[26px] font-semibold leading-tight">找不到这条错题记录</h2>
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
        <h2 className="mt-3 text-[26px] font-semibold leading-tight">题目已不在题库中</h2>
        <div className="mt-4">
          <Notice>这道错题对应的题模型已不在当前题库中，无法继续练习。</Notice>
        </div>
      </div>
    );
  }

  const isReview = record.status === 'waiting_review';
  const reviewIsDue = canStartReview(record, now);
  const lastAttempt = record.attempts[record.attempts.length - 1];
  // 页面题面：进行中的任务用当前快照，否则用本次已完成作答的冻结快照。
  const displayView = displayQuestionView(record, question, now);
  // 上一次作答的答案与解析按那次冻结的快照展示，不受下一轮新快照影响。
  const lastView = lastAttempt ? attemptQuestionView(lastAttempt, question) : displayView;
  const reviewCount = record.attempts.filter((attempt) => attempt.kind === 'review').length;
  const nextReviewTime = record.dueAt ? formatTime(record.dueAt) : '';
  const modeKind: AttemptKind = isReview ? 'review' : 'practice';
  const completedNote = lastAttempt
    ? lastAttempt.variant
      ? `${attemptLabel(lastAttempt)}（种子 ${String(lastAttempt.variant.seed)}，生成于 ${formatTime(lastAttempt.variant.generatedAt)}）`
      : attemptLabel(lastAttempt)
    : null;
  const taskNote = taskActive
    ? record.activeVariant
      ? `${variantModeLabel(record.activeVariant, modeKind)}（种子 ${String(record.activeVariant.seed)}，生成于 ${formatTime(record.activeVariant.generatedAt)}）`
      : variantModeLabel(null, modeKind)
    : (completedNote ?? variantModeLabel(null, modeKind));
  // 只有选项列表与上次作答是同一份题面时，才在上方标注「你选的 / 正确答案」。
  const marksVisible = lastAttempt !== undefined && displayView.stem === lastView.stem;
  const correctOptionText =
    lastView.options.find((option) => option.id === lastView.correctOptionId)?.text ?? '';
  const nextHint =
    record.status === 'needs_practice'
      ? displayView.hints.find((hint) => hint.level === record.hintProgress + 1)
      : undefined;
  const mastered = record.status === 'mastered';
  // 答错且答案已揭晓时，允许主动换一道避开历史的新变式，不必对着已亮答案的题重选。
  const canReroll = canStartNextVariant(record);

  const completedPractice =
    lastAttempt !== undefined && lastAttempt.kind === 'practice' && !taskActive;
  const title = mastered ? '错题详情' : isReview && !completedPractice ? '延迟回测' : '复训练习';
  const subtitle = mastered
    ? '已完成 1、3、7 天三次回测，以下为最近一次作答记录，无需再次作答。'
    : record.status === 'needs_diagnosis'
      ? '这道错题还处于「待定位」，需要先完成错因自评才能练习。'
      : record.status === 'needs_practice'
        ? lastAttempt
          ? canReroll
            ? '本轮复训已提交。答错可重新作答、按级解锁提示，或换一道同型新变式重测。'
            : '本轮复训已提交。答错可重新作答，并按级解锁提示。'
          : '答对本轮题目后才会安排第一次延迟回测；提交前不显示答案与解析。'
        : taskActive
          ? `本次为${reviewStageLabel(record.reviewStage)}，回测过程中不提供提示。`
          : lastAttempt?.kind === 'practice'
            ? `当次复训已通过${nextReviewTime ? `，第 1 次回测安排在 ${nextReviewTime}` : ''}；未到期不会展示下一轮回测题面。`
            : lastAttempt
              ? '本次回测已提交，下面是当次作答与下一次安排；未到期不会展示下一轮新题。'
              : `下一次是${reviewStageLabel(record.reviewStage)}，未到期只回看安排。`;

  const submit = () => {
    if (!selected) {
      setFeedback('请先选择一个选项再提交。');
      return;
    }
    const result = isReview
      ? store.submitReview(record.id, selected)
      : store.submitAttempt(record.id, selected);
    if (!result.ok) {
      setFeedback(result.message ?? '提交失败，请重试。');
      return;
    }
    setFeedback(null);
    setSelected('');
  };

  const reroll = () => {
    const result = store.nextVariant(record.id);
    if (!result.ok) {
      setFeedback(result.message ?? '换新变式失败，请重试。');
      return;
    }
    setFeedback(null);
    setSelected('');
  };

  return (
    <WorkbenchPage
      aside={
        <>
          <AsideBlock title="本次任务">
            <dl className="space-y-1.5">
              <div>
                <dt>题模型</dt>
                <dd className="font-mono text-ink/70">{question.id}</dd>
              </div>
              <div>
                <dt>知识点</dt>
                <dd className="text-ink/75">{question.knowledgePoint}</dd>
              </div>
              <div>
                <dt>当前状态</dt>
                <dd className="text-ink/75">{WRONG_QUESTION_STATUS_LABELS[record.status]}</dd>
              </div>
              <div>
                <dt>{taskActive ? '本轮题面' : '本题题面'}</dt>
                <dd className="text-ink/75">{taskNote}</dd>
              </div>
              <div>
                <dt>回测安排</dt>
                <dd className="text-ink/75">
                  {nextReviewTime
                    ? `${reviewStageLabel(record.reviewStage)}｜${nextReviewTime}`
                    : '未排期'}
                </dd>
              </div>
              {record.selfReportedErrorType ? (
                <div>
                  <dt>已确认错因</dt>
                  <dd className="text-ink/75">{ERROR_TYPE_LABELS[record.selfReportedErrorType]}</dd>
                </div>
              ) : null}
              {record.recurrenceCount > 0 ? (
                <div>
                  <dt>复发次数</dt>
                  <dd className="text-signal">{record.recurrenceCount} 次</dd>
                </div>
              ) : null}
            </dl>
          </AsideBlock>

          <AsideBlock title="作答规则">
            <p>复训答对只算「当次复训通过」，答错可重做、按级解锁提示，或换一道同型新变式重测。</p>
            <p className="mt-1.5">回测不提供提示；答错退回待复训，阶段重置并累计一次复发。</p>
            <p className="mt-1.5">相邻回测间隔依次为 1、3、7 天，完成三次回测才标记已掌握。</p>
          </AsideBlock>
        </>
      }
    >
      <header>
        <Link
          to="/wrong"
          className="inline-flex min-h-[44px] items-center text-[14px] text-ink/55 hover:text-ink"
        >
          <span className="note-underline">← 返回错题本</span>
        </Link>
        <div className="mt-2 flex flex-wrap items-center gap-x-2.5 gap-y-1 text-[13px] leading-5 text-ink/45">
          <span className="font-mono">{question.id}</span>
          <span aria-hidden="true">/</span>
          <span>{question.knowledgePoint}</span>
          <span aria-hidden="true">/</span>
          <span>{WRONG_QUESTION_STATUS_LABELS[record.status]}</span>
        </div>
        <h2 className="mt-2 text-[28px] font-semibold leading-tight tracking-tight sm:text-[32px]">
          {title}
        </h2>
        <p className="mt-2 max-w-[44rem] text-base leading-7 text-ink/65">{subtitle}</p>
        <p className="mt-1.5 text-[13px] leading-5 text-ink/45">
          {taskActive ? '本轮题面' : '本次题面'}：{taskNote}
        </p>
      </header>

      {record.status === 'needs_diagnosis' ? (
        <div className="mt-6 space-y-3">
          <Notice>这道错题还处于「待定位」，需要先完成错因自评才能练习。</Notice>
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
              ? `回测尚未到期，安排时间是 ${nextReviewTime}。到期后从今日页进入作答；在此之前不会生成或展示下一轮回测题面。`
              : '这条记录还没有排期回测，完成原题复训后会自动安排。'}
          </Notice>
        </div>
      ) : null}

      <section className="mt-8" aria-labelledby="practice-stem">
        <div className="flex items-baseline justify-between gap-3 border-b border-ink pb-2">
          <h3 id="practice-stem" className="font-kai text-[15px] leading-6 text-ink/70">
            题干
          </h3>
          <p className="text-[12px] leading-5 text-ink/40">
            {taskActive ? '本轮作答' : lastAttempt ? '本次已完成的题目' : '题库原题'}
          </p>
        </div>
        <MathText text={displayView.stem} className="mt-4 block text-[17px] leading-8 text-ink" />
      </section>

      <fieldset className="mt-8 border-0 p-0">
        <legend className="w-full border-b border-ink pb-2 font-kai text-[15px] leading-6 text-ink/70">
          {taskActive ? '选择一个选项' : '本题选项（不可作答）'}
        </legend>
        <div className="mt-3 space-y-2">
          {displayView.options.map((option) => {
            const isChosen = marksVisible && lastAttempt?.selectedOptionId === option.id;
            const isCorrect = marksVisible && lastView.correctOptionId === option.id;
            const isSelected = selected === option.id;
            const wrongChosen = isChosen && lastAttempt?.isCorrect === false;

            let rowClass = 'border-ink/20 bg-paper';
            if (taskActive) {
              rowClass += ' hover:border-ink/50 hover:bg-mist/60';
            } else {
              rowClass = 'border-ink/10 bg-paper text-ink/40';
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
                className={`option-row grid min-h-[52px] grid-cols-[1.75rem_minmax(0,1fr)_auto] items-start gap-x-3 border px-3 py-3 ${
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
                    <span className="text-[12px] font-semibold leading-4 text-ink">✓ 你答对了</span>
                  ) : null}
                  {wrongChosen ? (
                    <span className="text-[12px] font-semibold leading-4 text-signal">× 你选的</span>
                  ) : null}
                  {marksVisible && !lastAttempt?.isCorrect && isCorrect ? (
                    <span className="text-[12px] font-semibold leading-4 text-ink">正确答案</span>
                  ) : null}
                  {isSelected ? (
                    <span className="text-[12px] font-semibold leading-4 text-ink/60">当前选择</span>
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

        <div className="mt-4 flex flex-wrap items-center gap-3">
          {taskActive ? (
            <button
              type="button"
              onClick={submit}
              className="inline-flex min-h-[44px] items-center justify-center border border-ink bg-ink px-5 text-[15px] font-medium text-paper hover:bg-ink/80 active:bg-ink/70"
            >
              {isReview ? '提交回测答案' : '提交答案'}
            </button>
          ) : null}
          {taskActive && canReroll ? (
            <button
              type="button"
              onClick={reroll}
              className="inline-flex min-h-[44px] items-center justify-center border border-ink/30 px-4 text-[15px] font-medium text-ink hover:border-ink hover:bg-mist"
            >
              换一道同型新变式重测
            </button>
          ) : null}
          <p className="text-[13px] leading-5 text-ink/45">
            {taskActive
              ? marksVisible
                ? canReroll
                  ? '上次所选与正确答案已标注；可重选提交，或换一道新变式隐藏答案重新作答。'
                  : '上次所选与正确答案已标注；重新选择并提交即可开始下一轮。'
                : '提交前不显示答案与解析。'
              : '本轮已结束，选项不可作答。'}
          </p>
        </div>
      </fieldset>

      {lastAttempt ? (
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
            <span className="text-[13px] leading-5 text-ink/45">{attemptLabel(lastAttempt)}</span>
          </div>
          <p className="mt-2 text-base leading-7 text-ink/80">
            你选择 {lastAttempt.selectedOptionId}；正确答案：{lastView.correctOptionId}（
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
                  {`选项 ${lastAttempt.selectedOptionId} 不是本题记录的典型误选，请对照下方分步解析检查你的思路：`}
                  <MathText text={lastView.typicalErrorNote} />
                </>
              )}
            </p>
          ) : null}

          {mastered ? (
            <div className="mt-4 space-y-3">
              <Notice>这条错题已完成规定的 1、3、7 天回测，标记为已掌握。</Notice>
              <Link
                to="/records"
                className="inline-flex min-h-[44px] items-center justify-center border border-ink/30 px-4 text-[15px] font-medium text-ink hover:border-ink hover:bg-mist"
              >
                查看学习记录
              </Link>
            </div>
          ) : null}
        </section>
      ) : null}

      {mastered ? (
        <MasteredSelfTest
          record={record}
          question={question}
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

      {record.status === 'needs_practice' && record.attempts.length > 0 ? (
        <section className="mt-8 border-t border-ink/15 pt-4" aria-labelledby="hint-progress">
          <div className="flex flex-wrap items-baseline justify-between gap-2">
            <h3 id="hint-progress" className="font-kai text-[15px] leading-6 text-ink/70">
              提示进度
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
                  className={`grid gap-1 border-l-2 py-2 pl-3 sm:grid-cols-[9rem_minmax(0,1fr)] sm:gap-3 ${
                    unlocked ? 'border-ink/40' : 'border-ink/10'
                  }`}
                >
                  <div className="text-[13px] leading-5">
                    <span
                      className={`font-medium ${unlocked ? 'text-ink/75' : 'text-ink/40'}`}
                    >
                      第 {hint.level} 级 · {HINT_KIND_LABELS[hint.kind]}
                    </span>
                    <span
                      className={`mt-0.5 block text-[12px] ${
                        unlocked ? 'text-ink/45' : 'text-ink/35'
                      }`}
                    >
                      {unlocked ? '已解锁' : '未解锁'}
                    </span>
                  </div>
                  <div
                    className={`text-[15px] leading-7 ${unlocked ? 'text-ink' : 'text-ink/35'}`}
                  >
                    {unlocked ? (
                      <MathText text={hint.text} />
                    ) : (
                      '解锁后显示本层内容；第三级只给公式，不直接给出选项。'
                    )}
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
          ) : (
            <p className="mt-2 text-[13px] leading-5 text-ink/45">三级提示已全部解锁。</p>
          )}
          <p className="mt-2 text-[13px] leading-5 text-ink/45">
            提示不会自动全部展开；重新选择答案并提交即可开始下一轮作答。
          </p>
        </section>
      ) : null}

      {record.attempts.length > 0 ? (
        <section className="mt-8 border-t border-ink/15 pt-4" aria-labelledby="solution-steps">
          <div className="flex flex-wrap items-baseline justify-between gap-2">
            <h3 id="solution-steps" className="font-kai text-[15px] leading-6 text-ink/70">
              {taskActive && lastAttempt ? '上一次作答的解析' : '分步解析'}
            </h3>
            <p className="text-[13px] leading-5 text-ink/45">
              {lastAttempt ? attemptLabel(lastAttempt) : '题库原题'}
            </p>
          </div>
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

      {record.attempts.length > 0 ? (
        <section className="mt-8 border-t border-ink/15 pt-4" aria-labelledby="attempt-history">
          <div className="flex items-baseline justify-between border-b border-ink/10 pb-2">
            <h3 id="attempt-history" className="font-kai text-[15px] leading-6 text-ink/70">
              尝试记录
            </h3>
            <p className="text-[13px] leading-5 text-ink/45">{record.attempts.length} 次</p>
          </div>
          <ol>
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
                </p>
              </li>
            ))}
          </ol>
          {record.recurrenceCount > 0 ? (
            <p className="mt-2 text-[13px] leading-5 text-signal">
              这条错题已复发 {record.recurrenceCount} 次。
            </p>
          ) : null}
          {record.selfReportedErrorType ? (
            <p className="mt-1 text-[13px] leading-5 text-ink/45">
              已确认错因：{ERROR_TYPE_LABELS[record.selfReportedErrorType]}
            </p>
          ) : null}
        </section>
      ) : null}

      {isReview ? (
        <section className="mt-8 border-t border-ink/15 pt-4">
          <h3 className="font-kai text-[15px] leading-6 text-ink/70">回测安排</h3>
          <p className="mt-2 text-[15px] leading-7 text-ink/75">
            {nextReviewTime
              ? `${reviewStageLabel(record.reviewStage)}，安排时间 ${nextReviewTime}。`
              : '当前没有待完成的回测。'}
          </p>
          <p className="mt-1.5 text-[13px] leading-5 text-ink/45">
            相邻回测间隔依次为 1、3、7 天，这是当前产品的调度规则；当天复训通过只算「当次复训通过」，
            完成最后一次回测才标记为已掌握。
          </p>
          <Link
            to="/"
            className="mt-3 inline-flex min-h-[44px] items-center justify-center border border-ink/30 px-4 text-[15px] font-medium text-ink hover:border-ink hover:bg-mist"
          >
            返回今日页
          </Link>
        </section>
      ) : null}
    </WorkbenchPage>
  );
}