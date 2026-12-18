import { Link } from 'react-router-dom';
import { CustomImagePreview } from '../components/CustomImagePreview';
import { MasteredSelfTest } from '../components/MasteredSelfTest';
import { MathText } from '../components/MathText';
import { PracticeFeedbackSection } from '../components/practice/PracticeFeedbackSection';
import { QuestionDiagram } from '../components/QuestionDiagram';
import { Notice } from '../components/Workbench';
import { WorkflowRibbon } from '../components/WorkflowRibbon';
import { ERROR_TYPE_LABELS, WRONG_QUESTION_STATUS_LABELS } from '../data/labels';
import { usePracticeSession } from '../hooks/usePracticeSession';
import { reviewStageLabel } from '../lib/reviewSchedule';
import { formatClockDuration, formatReadableDuration } from '../lib/solveTimer';

export function PracticePage() {
  const session = usePracticeSession();

  if (session.status === 'missing_record') {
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

  if (session.status === 'missing_question') {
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

  const {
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
    mastered,
    canReroll,
    canUnlockHintNow,
    lastAttempt,
    displayView,
    lastView,
    nextReviewTime,
    taskNote,
    marksVisible,
    modeTitle,
    selectOption,
    toggleMeta,
    setSelfTesting,
    submitAnswer,
    rerollVariant,
    reopenMastered,
    goToDiagnosis,
  } = session;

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
            onClick={toggleMeta}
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
            onClick={goToDiagnosis}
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
          onReopen={reopenMastered}
        />
      ) : null}

      {/* 纯净试卷区：只留题干与 4 个选项（阶段掌握正在回炉盲测时收起旧题面） */}
      {!selfTesting ? (
        <>
          {record.customQuestion ? (
            <details className="mt-6 border border-ink/15 bg-mist/35 px-4 py-1.5">
              <summary className="flex min-h-[40px] cursor-pointer items-center justify-between gap-2 text-[14px] font-medium text-ink/75">
                <span className="note-underline">
                  对照我录入的原题
                  {record.customQuestion.sourceLabel ? `（${record.customQuestion.sourceLabel}）` : ''}
                </span>
                <span className="text-[12px] font-normal text-ink/45">
                  当前按 {question.id} 同型变式复训
                </span>
              </summary>
              <div className="space-y-2.5 border-t border-ink/10 py-3 text-[14px] leading-6 text-ink">
                {record.customQuestion.stemText ? (
                  <p className="whitespace-pre-wrap">{record.customQuestion.stemText}</p>
                ) : null}
                {record.customQuestion.imageId ? (
                  <CustomImagePreview imageId={record.customQuestion.imageId} compact />
                ) : null}
                {record.customQuestion.myWrongAnswer ? (
                  <p className="text-[13px] text-ink/60">
                    当时错解：{record.customQuestion.myWrongAnswer}
                  </p>
                ) : null}
              </div>
            </details>
          ) : null}

          <section className="mt-8" aria-label="题目">
            <MathText text={displayView.stem} className="block text-[18px] leading-9 text-ink" />
            {displayView.diagram ? <QuestionDiagram diagram={displayView.diagram} /> : null}
          </section>

          <fieldset className="mt-7 border-0 p-0">
            <legend className="sr-only">
              {taskActive ? '选择一个选项' : '本题选项（不可作答）'}
            </legend>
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
                      onChange={() => selectOption(option.id)}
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
                        <span className="text-[12px] font-semibold leading-4 text-signal">
                          × 你选的
                        </span>
                      ) : null}
                      {marksVisible && !lastAttempt?.isCorrect && isCorrect ? (
                        <span className="text-[12px] font-semibold leading-4 text-ink">
                          正确答案
                        </span>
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
                      onClick={rerollVariant}
                      className="inline-flex min-h-[46px] items-center justify-center border border-ink/30 px-4 text-[15px] font-medium text-ink hover:border-ink hover:bg-mist"
                    >
                      换一道同型新变式重测
                    </button>
                  ) : null}
                  <button
                    type="button"
                    onClick={submitAnswer}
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

      <PracticeFeedbackSection session={session} />
    </div>
  );
}
