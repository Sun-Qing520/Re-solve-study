import { useEffect, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { ERROR_TYPE_LABELS, HINT_KIND_LABELS } from '../data/labels';
import { findQuestionById } from '../data/questions';
import type { AttemptKind, PracticeAttempt } from '../types/wrongQuestion';
import { canUnlockNextHint, PRACTICE_PASS_NOTICE } from '../lib/reviewFlow';
import {
  canStartReview,
  reviewFailedMessage,
  reviewPassedMessage,
  reviewStageLabel,
} from '../lib/reviewSchedule';
import { attemptQuestionView, displayQuestionView, isTaskActive, variantModeLabel } from '../lib/variantFlow';
import { useWrongQuestions } from '../hooks/useWrongQuestions';
import type { OptionId } from '../types/question';
import { MathText } from '../components/MathText';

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

function Notice({ children }: { children: string }) {
  return (
    <p className="rounded-md border border-slate-200 bg-slate-50 px-3 py-2 text-sm text-slate-700">
      {children}
    </p>
  );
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
      <div className="space-y-4">
        <h2 className="text-base font-semibold text-slate-900">练习与回测</h2>
        <Notice>找不到这条错题记录，可能已被清空或在其他浏览器中创建。</Notice>
        <Link to="/wrong" className="text-sm text-sky-700 underline">
          返回错题本
        </Link>
      </div>
    );
  }

  const question = findQuestionById(record.templateId);
  if (!question) {
    return (
      <div className="space-y-4">
        <h2 className="text-base font-semibold text-slate-900">练习与回测</h2>
        <Notice>这道错题对应的题模型已不在当前题库中，无法继续练习。</Notice>
        <Link to="/wrong" className="text-sm text-sky-700 underline">
          返回错题本
        </Link>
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
  const unlockedHints = displayView.hints.filter((hint) => hint.level <= record.hintProgress);
  const nextReviewTime = record.dueAt ? formatTime(record.dueAt) : '';
  const modeKind: AttemptKind = isReview ? 'review' : 'practice';
  const completedNote = lastAttempt
    ? lastAttempt.variant
      ? `已完成：${attemptLabel(lastAttempt)}（种子 ${String(lastAttempt.variant.seed)}，生成于 ${formatTime(lastAttempt.variant.generatedAt)}）`
      : `已完成：${attemptLabel(lastAttempt)}`
    : null;
  const taskNote =
    record.activeVariant && taskActive
      ? `${variantModeLabel(record.activeVariant, modeKind)}（种子 ${String(record.activeVariant.seed)}，生成于 ${formatTime(record.activeVariant.generatedAt)}）`
      : (completedNote ?? variantModeLabel(null, modeKind));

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

  return (
    <div className="space-y-4">
      <header className="space-y-1">
        <Link to="/wrong" className="text-xs text-sky-700 underline">
          返回错题本
        </Link>
        <h2 className="text-base font-semibold text-slate-900">
          {record.status === 'mastered'
            ? '错题详情（已掌握）'
            : isReview
              ? '延迟回测'
              : '复训练习'}
        </h2>
        <p className="text-xs text-slate-500">
          题模型 {question.id}｜{question.knowledgePoint}｜
          {isReview
            ? `本次为${reviewStageLabel(record.reviewStage)}，回测过程中不提供提示。`
            : record.status === 'needs_practice'
              ? '答对本轮题目后才会安排第一次延迟回测。'
              : record.status === 'mastered'
                ? '已完成 1、3、7 天三次回测，以下为最近一次作答记录。'
                : '这道错题还需要先完成错因自评。'}
        </p>
        <p className="text-xs text-slate-500">本轮题面：{taskNote}</p>
      </header>

      {record.status === 'needs_diagnosis' ? (
        <div className="space-y-2">
          <Notice>这道错题还处于「待定位」，需要先完成错因自评才能练习。</Notice>
          <button
            type="button"
            onClick={() => navigate(`/wrong?focus=${encodeURIComponent(record.id)}`)}
            className="min-h-[44px] rounded-md border border-slate-800 bg-slate-800 px-4 text-sm font-medium text-white hover:bg-slate-700"
          >
            去完成错因自评
          </button>
        </div>
      ) : null}

      {isReview && !reviewIsDue ? (
        <Notice>
          {nextReviewTime
            ? `回测尚未到期，安排时间是 ${nextReviewTime}。到期后从今日页进入作答；在此之前不会生成或展示下一轮回测题面。`
            : '这条记录还没有排期回测，完成原题复训后会自动安排。'}
        </Notice>
      ) : null}

      {record.status === 'mastered' ? (
        <Notice>这道错题已完成 1、3、7 天三次回测，状态为「已掌握」，无需再次作答。</Notice>
      ) : null}

      <section className="rounded-lg border border-slate-200 bg-white px-3 py-3">
        <p className="text-xs text-slate-500">
          {taskActive || !lastAttempt ? '题干' : '题干（本次已完成的题目）'}
        </p>
        <MathText text={displayView.stem} className="mt-1 block text-sm leading-6 text-slate-900" />
      </section>

      <fieldset className="rounded-lg border border-slate-200 bg-white px-3 py-3">
        <legend className="px-1 text-sm font-medium text-slate-900">
          {taskActive ? (isReview ? '选择一个选项（回测）' : '选择一个选项') : '本题选项（不可作答）'}
        </legend>
        <div className="space-y-1">
          {displayView.options.map((option) => (
            <label
              key={option.id}
              className={`flex min-h-[44px] items-start gap-2 rounded-md border px-3 py-2 text-sm ${
                taskActive
                  ? 'cursor-pointer border-slate-200 text-slate-900 hover:bg-slate-50'
                  : 'cursor-not-allowed border-slate-100 bg-slate-50 text-slate-500'
              }`}
            >
              <input
                type="radio"
                name={`practice-${record.id}`}
                value={option.id}
                disabled={!taskActive}
                checked={selected === option.id}
                onChange={() => {
                  setSelected(option.id);
                  setFeedback(null);
                }}
                className="mt-1 size-4 shrink-0 accent-slate-800"
              />
              <span className="min-w-0 flex-1">
                <span className="font-medium text-slate-500">{option.id}.</span>{' '}
                <MathText text={option.text} />
              </span>
            </label>
          ))}
        </div>

        {feedback ? (
          <p role="alert" className="mt-2 rounded-md border border-red-200 bg-red-50 px-3 py-2 text-sm text-red-800">
            {feedback}
          </p>
        ) : null}

        {taskActive ? (
          <button
            type="button"
            onClick={submit}
            className="mt-3 min-h-[44px] rounded-md border border-slate-800 bg-slate-800 px-4 text-sm font-medium text-white hover:bg-slate-700"
          >
            {isReview ? '提交回测答案' : '提交答案'}
          </button>
        ) : null}
        {taskActive && !lastAttempt ? (
          <p className="mt-2 text-xs text-slate-500">提交前不显示答案与解析。</p>
        ) : null}
      </fieldset>

      {lastAttempt ? (
        <section
          className={`rounded-lg border px-3 py-3 ${
            lastAttempt.isCorrect
              ? 'border-emerald-200 bg-emerald-50'
              : 'border-red-200 bg-red-50'
          }`}
        >
          <p className="text-sm font-semibold text-slate-900">
            {`${attemptLabel(lastAttempt)}${lastAttempt.isCorrect ? '答对' : '答错'}`}
          </p>
          <p className="mt-1 text-sm text-slate-800">
            你选择 {lastAttempt.selectedOptionId}；正确答案：{lastView.correctOptionId}（
            <MathText
              text={
                lastView.options.find((option) => option.id === lastView.correctOptionId)?.text ??
                ''
              }
            />
            ）
          </p>

          {lastAttempt.kind === 'review' ? (
            <p className="mt-2 text-sm text-slate-800">
              {lastAttempt.isCorrect
                ? reviewPassedMessage(reviewCount - 1)
                : reviewFailedMessage(record.recurrenceCount)}
            </p>
          ) : lastAttempt.isCorrect ? (
            <p className="mt-2 text-sm text-slate-800">
              {PRACTICE_PASS_NOTICE}
              {nextReviewTime ? `，第 1 次回测安排在 ${nextReviewTime}。` : ''}
            </p>
          ) : null}

          {!lastAttempt.isCorrect ? (
            <p className="mt-2 text-sm leading-6 text-slate-800">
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
        </section>
      ) : null}

      {record.status === 'mastered' ? (
        <section className="space-y-2">
          <p className="rounded-md border border-slate-200 bg-white px-3 py-2 text-sm text-slate-700">
            这条错题已完成规定的 1、3、7 天回测，标记为已掌握。
          </p>
          <Link
            to="/records"
            className="inline-flex min-h-[44px] items-center rounded-md border border-slate-300 bg-white px-4 text-sm font-medium text-slate-700 hover:bg-slate-100"
          >
            查看学习记录
          </Link>
        </section>
      ) : null}

      {isReview ? (
        <section className="space-y-2">
          <p className="rounded-md border border-slate-200 bg-white px-3 py-2 text-sm text-slate-700">
            {nextReviewTime
              ? `${reviewStageLabel(record.reviewStage)}，安排时间 ${nextReviewTime}。`
              : '当前没有待完成的回测。'}
          </p>
          <p className="text-xs leading-5 text-slate-500">
            相邻回测间隔依次为 1、3、7 天，这是当前产品的调度规则；当天复训通过只算「当次复训通过」，
            完成最后一次回测才标记为已掌握。
          </p>
          <Link
            to="/"
            className="inline-flex min-h-[44px] items-center rounded-md border border-slate-300 bg-white px-4 text-sm font-medium text-slate-700 hover:bg-slate-100"
          >
            返回今日页
          </Link>
        </section>
      ) : null}

      {record.status === 'needs_practice' && record.attempts.length > 0 ? (
        <section className="space-y-2 rounded-lg border border-slate-200 bg-white px-3 py-3">
          <p className="text-sm font-medium text-slate-900">提示（按级解锁，第三级只给公式）</p>
          {unlockedHints.length === 0 ? (
            <p className="text-xs text-slate-500">当前还没有解锁任何提示。</p>
          ) : (
            <ol className="space-y-1">
              {unlockedHints.map((hint) => (
                <li key={hint.level} className="text-sm leading-6 text-slate-800">
                  <span className="text-slate-500">
                    {hint.level}·{HINT_KIND_LABELS[hint.kind]}：
                  </span>
                  <MathText text={hint.text} />
                </li>
              ))}
            </ol>
          )}
          {canUnlockNextHint(record) ? (
            <button
              type="button"
              onClick={() => store.unlockHint(record.id)}
              className="min-h-[44px] rounded-md border border-slate-300 bg-white px-4 text-sm font-medium text-slate-700 hover:bg-slate-100"
            >
              {`解锁第 ${record.hintProgress + 1} 级提示`}
            </button>
          ) : null}
          <p className="text-xs text-slate-500">
            提示不会自动全部展开；重新选择答案并提交即可开始下一轮作答。
          </p>
        </section>
      ) : null}

      {record.attempts.length > 0 ? (
        <section className="rounded-lg border border-slate-200 bg-white px-3 py-3">
          <p className="text-sm font-medium text-slate-900">
            {`分步解析｜${lastAttempt ? attemptLabel(lastAttempt) : '题库原题'}`}
          </p>
          <ol className="mt-1 space-y-1">
            {lastView.solutionSteps.map((step, index) => (
              <li key={`${question.id}-step-${index}`} className="text-sm leading-6 text-slate-800">
                <MathText text={step} />
              </li>
            ))}
          </ol>
        </section>
      ) : null}

      {record.attempts.length > 0 ? (
        <section className="rounded-lg border border-slate-200 bg-white px-3 py-3">
          <p className="text-sm font-medium text-slate-900">尝试记录</p>
          <ul className="mt-2 space-y-1">
            {record.attempts.map((attempt, index) => (
              <li key={attempt.id} className="text-sm text-slate-800">
                第 {index + 1} 次 {attemptLabel(attempt)}：选{' '}
                {attempt.selectedOptionId}，{attempt.isCorrect ? '正确' : '错误'}；
                {attempt.kind === 'review'
                  ? '回测未使用提示'
                  : `提交前已解锁 ${attempt.hintLevelUsed} 级提示`}
                ；{formatTime(attempt.answeredAt)}
              </li>
            ))}
          </ul>
          {record.recurrenceCount > 0 ? (
            <p className="mt-2 text-xs text-slate-500">
              这条错题已复发 {record.recurrenceCount} 次。
            </p>
          ) : null}
          {record.selfReportedErrorType ? (
            <p className="mt-1 text-xs text-slate-500">
              已确认错因：{ERROR_TYPE_LABELS[record.selfReportedErrorType]}
            </p>
          ) : null}
        </section>
      ) : null}
    </div>
  );
}
