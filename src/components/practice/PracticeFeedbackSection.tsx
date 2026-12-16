import { Link } from 'react-router-dom';
import { HINT_KIND_LABELS } from '../../data/labels';
import {
  formatAttemptLabel,
  formatPracticeTime,
  type PracticeSessionReady,
} from '../../hooks/usePracticeSession';
import { PRACTICE_PASS_NOTICE } from '../../lib/reviewFlow';
import { reviewFailedMessage, reviewPassedMessage } from '../../lib/reviewSchedule';
import { durationPaceNote, formatReadableDuration } from '../../lib/solveTimer';
import { MathText } from '../MathText';
import { NoteEditor } from '../NoteEditor';
import { Notice } from '../Workbench';

interface PracticeFeedbackSectionProps {
  readonly session: PracticeSessionReady;
}

/**
 * 练习与回测页的反馈区：包含上次作答结果、三级渐进提示、分步解析与历史尝试记录。
 * 盲测回测或阶段掌握回炉作答期间由 hidePriorReviewInfo 控制自动隐藏。
 */
export function PracticeFeedbackSection({ session }: PracticeFeedbackSectionProps) {
  const {
    record,
    question,
    taskActive,
    hidePriorReviewInfo,
    lastAttempt,
    lastView,
    displayView,
    reviewCount,
    nextReviewTime,
    correctOptionText,
    mastered,
    nextTask,
    nextHint,
    canUnlockHintNow,
    unlockHint,
    updateNote,
  } = session;

  return (
    <>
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
            <div className="mt-5 flex flex-wrap items-center justify-end gap-2 border-t border-ink/15 pt-4">
              <Link
                to="/wrong"
                className="inline-flex min-h-[44px] items-center justify-center border border-ink/20 bg-paper px-4 text-[14px] text-ink/70 hover:border-ink hover:text-ink"
              >
                去错题本
              </Link>
              <Link
                to="/"
                className="inline-flex min-h-[44px] items-center justify-center border border-ink/30 bg-paper px-4 text-[15px] font-medium text-ink hover:border-ink hover:bg-mist"
              >
                返回今日页
              </Link>
              {nextTask ? (
                <Link
                  to={nextTask.to}
                  className="inline-flex min-h-[44px] items-center justify-center border border-ink bg-ink px-5 text-[15px] font-medium text-paper hover:bg-ink/80"
                >
                  下一题：{nextTask.question.id}（{nextTask.kindLabel}）→
                </Link>
              ) : null}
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
              onSave={updateNote}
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
                    <span className={`font-medium ${unlocked ? 'text-ink/75' : 'text-ink/40'}`}>
                      第 {hint.level} 级 · {HINT_KIND_LABELS[hint.kind]}
                    </span>
                  </div>
                  <div className={`text-[15px] leading-7 ${unlocked ? 'text-ink' : 'text-ink/35'}`}>
                    {unlocked ? <MathText text={hint.text} /> : '未解锁'}
                  </div>
                </li>
              );
            })}
          </ol>
          {canUnlockHintNow ? (
            <button
              type="button"
              onClick={unlockHint}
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
                    第 {index + 1} 次 · {formatAttemptLabel(attempt)}
                  </span>
                  <span className={attempt.isCorrect ? 'text-ink/55' : 'text-signal'}>
                    {attempt.isCorrect ? '✓ 答对' : '× 答错'}
                  </span>
                  <span className="text-ink/40">{formatPracticeTime(attempt.answeredAt)}</span>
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
    </>
  );
}
