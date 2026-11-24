import { useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { ERROR_TYPE_LABELS, HINT_KIND_LABELS } from '../data/labels';
import { findQuestionById } from '../data/questions';
import { canUnlockNextHint, PRACTICE_PASS_NOTICE } from '../lib/reviewFlow';
import { useWrongQuestions } from '../hooks/useWrongQuestions';
import type { OptionId } from '../types/question';
import { MathText } from '../components/MathText';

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
  if (!record) {
    return (
      <div className="space-y-4">
        <h2 className="text-base font-semibold text-slate-900">原题校正练习</h2>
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
        <h2 className="text-base font-semibold text-slate-900">原题校正练习</h2>
        <Notice>这道错题对应的题模型已不在当前题库中，无法继续练习。</Notice>
        <Link to="/wrong" className="text-sm text-sky-700 underline">
          返回错题本
        </Link>
      </div>
    );
  }

  const lastAttempt = record.attempts[record.attempts.length - 1];
  const passed = record.status === 'waiting_review';
  const unlockedHints = question.hints.filter((hint) => hint.level <= record.hintProgress);

  const submit = () => {
    if (!selected) {
      setFeedback('请先选择一个选项再提交。');
      return;
    }
    const result = store.submitAttempt(record.id, selected);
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
        <h2 className="text-base font-semibold text-slate-900">原题校正练习</h2>
        <p className="text-xs text-slate-500">
          题模型 {question.id}｜{question.knowledgePoint}｜练习内容为原题本身，本阶段不生成参数化变式。
        </p>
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

      <section className="rounded-lg border border-slate-200 bg-white px-3 py-3">
        <p className="text-xs text-slate-500">题干</p>
        <MathText text={question.stem} className="mt-1 block text-sm leading-6 text-slate-900" />
      </section>

      <fieldset className="rounded-lg border border-slate-200 bg-white px-3 py-3">
        <legend className="px-1 text-sm font-medium text-slate-900">选择一个选项</legend>
        <div className="space-y-1">
          {question.options.map((option) => (
            <label
              key={option.id}
              className={`flex min-h-[44px] items-start gap-2 rounded-md border px-3 py-2 text-sm ${
                passed
                  ? 'cursor-not-allowed border-slate-100 bg-slate-50 text-slate-500'
                  : 'cursor-pointer border-slate-200 text-slate-900 hover:bg-slate-50'
              }`}
            >
              <input
                type="radio"
                name={`practice-${record.id}`}
                value={option.id}
                disabled={passed}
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

        {!passed ? (
          <button
            type="button"
            onClick={submit}
            className="mt-3 min-h-[44px] rounded-md border border-slate-800 bg-slate-800 px-4 text-sm font-medium text-white hover:bg-slate-700"
          >
            提交答案
          </button>
        ) : null}
        {!passed && !lastAttempt ? (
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
            {lastAttempt.isCorrect ? '本次作答正确' : '本次作答错误'}
          </p>
          <p className="mt-1 text-sm text-slate-800">
            你选择 {lastAttempt.selectedOptionId}；正确答案：{question.correctOptionId}（
            <MathText
              text={
                question.options.find((option) => option.id === question.correctOptionId)?.text ?? ''
              }
            />
            ）
          </p>

          {lastAttempt.isCorrect ? (
            <p className="mt-2 text-sm text-slate-800">{PRACTICE_PASS_NOTICE}</p>
          ) : (
            <p className="mt-2 text-sm leading-6 text-slate-800">
              {lastAttempt.selectedOptionId === question.typicalWrongOptionId ? (
                <MathText text={question.typicalErrorNote} />
              ) : (
                <>
                  {`选项 ${lastAttempt.selectedOptionId} 不是本题记录的典型误选，请对照下方分步解析检查你的思路：`}
                  <MathText text={question.typicalErrorNote} />
                </>
              )}
            </p>
          )}
        </section>
      ) : null}

      {passed ? (
        <section className="space-y-2">
          <p className="rounded-md border border-slate-200 bg-white px-3 py-2 text-sm text-slate-700">
            {PRACTICE_PASS_NOTICE}
          </p>
          <p className="text-xs leading-5 text-slate-500">
            本阶段只记录当次复训结果，回测时间留空（dueAt 为 null），1、3、7
            天延迟回测在下一阶段接入调度。
          </p>
          <Link
            to="/wrong"
            className="inline-flex min-h-[44px] items-center rounded-md border border-slate-300 bg-white px-4 text-sm font-medium text-slate-700 hover:bg-slate-100"
          >
            返回错题本
          </Link>
        </section>
      ) : null}

      {!passed && record.attempts.length > 0 ? (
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
          <p className="text-sm font-medium text-slate-900">分步解析</p>
          <ol className="mt-1 space-y-1">
            {question.solutionSteps.map((step, index) => (
              <li key={`${question.id}-step-${index}`} className="text-sm leading-6 text-slate-800">
                <MathText text={step} />
              </li>
            ))}
          </ol>
        </section>
      ) : null}

      {record.attempts.length > 0 ? (
        <section className="rounded-lg border border-slate-200 bg-white px-3 py-3">
          <p className="text-sm font-medium text-slate-900">本轮尝试记录</p>
          <ul className="mt-2 space-y-1">
            {record.attempts.map((attempt, index) => (
              <li key={attempt.id} className="text-sm text-slate-800">
                第 {index + 1} 次：选 {attempt.selectedOptionId}，
                {attempt.isCorrect ? '正确' : '错误'}；提交前已解锁 {attempt.hintLevelUsed} 级提示；
                {formatTime(attempt.answeredAt)}
              </li>
            ))}
          </ul>
          {record.selfReportedErrorType ? (
            <p className="mt-2 text-xs text-slate-500">
              已确认错因：{ERROR_TYPE_LABELS[record.selfReportedErrorType]}
            </p>
          ) : null}
        </section>
      ) : null}
    </div>
  );
}
