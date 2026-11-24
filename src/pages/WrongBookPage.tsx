import { useState } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import { ConfirmDialog } from '../components/ConfirmDialog';
import { DiagnosisDialog } from '../components/DiagnosisDialog';
import { DemoBadge } from '../components/DemoBadge';
import { MathText } from '../components/MathText';
import { ERROR_TYPE_LABELS, WRONG_QUESTION_STATUS_DESCRIPTIONS, WRONG_QUESTION_STATUS_LABELS } from '../data/labels';
import { findQuestionById } from '../data/questions';
import { useWrongQuestions } from '../hooks/useWrongQuestions';
import { countByStatus, filterRecords, WRONG_QUESTION_FILTERS } from '../lib/reviewStats';
import type { WrongQuestionFilter } from '../lib/reviewStats';
import type { WrongQuestion } from '../types/wrongQuestion';

const FILTER_LABELS: Record<WrongQuestionFilter, string> = {
  all: '全部',
  needs_diagnosis: '待定位',
  needs_practice: '待复训',
  waiting_review: '待回测',
};

function formatTime(iso: string): string {
  const date = new Date(iso);
  return Number.isNaN(date.getTime()) ? iso : date.toLocaleString('zh-CN', { hour12: false });
}

function isFilter(value: string | null): value is WrongQuestionFilter {
  return value !== null && (WRONG_QUESTION_FILTERS as readonly string[]).includes(value);
}

export function WrongBookPage() {
  const navigate = useNavigate();
  const [searchParams, setSearchParams] = useSearchParams();
  const { records, problem, saveFailed, store } = useWrongQuestions();
  const [confirmClear, setConfirmClear] = useState(false);
  const [announcement, setAnnouncement] = useState<string | null>(null);

  const counts = countByStatus(records);
  const paramFilter = searchParams.get('filter');
  const filter: WrongQuestionFilter = isFilter(paramFilter) ? paramFilter : 'all';
  const focusId = searchParams.get('focus');
  const focusRecord = records.find((record) => record.id === focusId);
  const focusQuestion = focusRecord ? findQuestionById(focusRecord.templateId) : undefined;
  const visible = filterRecords(records, filter);

  function closeFocus() {
    const next = new URLSearchParams(searchParams);
    next.delete('focus');
    setSearchParams(next, { replace: true });
  }

  function applyFilter(next: WrongQuestionFilter) {
    const params = new URLSearchParams(searchParams);
    if (next === 'all') {
      params.delete('filter');
    } else {
      params.set('filter', next);
    }
    setSearchParams(params, { replace: true });
  }

  function clearAll() {
    const removed = records.length;
    const result = store.clearAll();
    setConfirmClear(false);
    setAnnouncement(
      result.ok
        ? `已清空 ${removed} 条错题记录，本地存储同步删除。`
        : `已清空本页 ${removed} 条记录。${result.message ?? ''}`,
    );
  }

  function primaryAction(record: WrongQuestion) {
    if (record.status === 'needs_practice') {
      navigate(`/practice/${record.id}`);
      return;
    }
    const params = new URLSearchParams(searchParams);
    params.set('focus', record.id);
    setSearchParams(params);
  }

  return (
    <div className="space-y-4">
      <header className="space-y-1">
        <div className="flex items-center gap-2">
          <h2 className="text-base font-semibold text-slate-900">错题本</h2>
          <DemoBadge />
        </div>
        <p className="text-sm text-slate-600">
          当前浏览器中共有 {records.length} 条错题记录，数据只保存在这台设备的这个浏览器里。
        </p>
      </header>

      {problem ? (
        <p className="rounded-md border border-amber-200 bg-amber-50 px-3 py-2 text-sm text-amber-900">
          {problem}
        </p>
      ) : null}
      {saveFailed ? (
        <p className="rounded-md border border-red-200 bg-red-50 px-3 py-2 text-sm text-red-800">
          本地存储写入失败，刷新页面后这些改动可能不会保留。
        </p>
      ) : null}
      {announcement ? (
        <p role="status" className="rounded-md border border-slate-200 bg-white px-3 py-2 text-sm text-slate-700">
          {announcement}
        </p>
      ) : null}

      <div role="group" aria-label="按状态筛选" className="flex flex-wrap gap-1">
        {WRONG_QUESTION_FILTERS.map((item) => {
          const count = item === 'all' ? records.length : counts[item];
          return (
            <button
              key={item}
              type="button"
              aria-pressed={item === filter}
              onClick={() => applyFilter(item)}
              className={`min-h-[44px] rounded-md border px-3 text-sm font-medium ${
                item === filter
                  ? 'border-slate-800 bg-slate-800 text-white'
                  : 'border-slate-300 bg-white text-slate-700 hover:bg-slate-100'
              }`}
            >
              {FILTER_LABELS[item]}（{count}）
            </button>
          );
        })}
      </div>

      {visible.length === 0 ? (
        <div className="space-y-2 rounded-lg border border-slate-200 bg-white px-3 py-4">
          <p className="text-sm text-slate-700">
            {records.length === 0
              ? '还没有录入错题。打开题模型库，展开题目后点「我曾做错这道题」。'
              : `当前筛选「${FILTER_LABELS[filter]}」下没有记录。`}
          </p>
          <Link
            to="/bank"
            className="inline-flex min-h-[44px] items-center rounded-md border border-slate-300 bg-white px-4 text-sm font-medium text-slate-700 hover:bg-slate-100"
          >
            去题模型库
          </Link>
        </div>
      ) : (
        <ul className="space-y-2">
          {visible.map((record) => {
            const question = findQuestionById(record.templateId);
            if (!question) {
              return null;
            }
            return (
              <li key={record.id}>
                <article className="space-y-2 rounded-lg border border-slate-200 bg-white px-3 py-3">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="rounded bg-slate-100 px-2 py-0.5 text-xs text-slate-700">
                      {WRONG_QUESTION_STATUS_LABELS[record.status]}
                    </span>
                    <span className="font-mono text-xs text-slate-500">{question.id}</span>
                    <span className="text-sm font-medium text-slate-900">{question.title}</span>
                  </div>

                  <p className="text-xs text-slate-500">
                    {WRONG_QUESTION_STATUS_DESCRIPTIONS[record.status]}
                  </p>

                  <dl className="grid gap-1 text-sm text-slate-800 sm:grid-cols-[7rem_1fr]">
                    <dt className="text-xs text-slate-500">当时错选</dt>
                    <dd>
                      {record.originalWrongOptionId}（
                      <MathText
                        text={
                          question.options.find(
                            (option) => option.id === record.originalWrongOptionId,
                          )?.text ?? ''
                        }
                      />
                      ）
                    </dd>
                    <dt className="text-xs text-slate-500">自评错因</dt>
                    <dd>
                      {record.selfReportedErrorType
                        ? ERROR_TYPE_LABELS[record.selfReportedErrorType]
                        : '尚未定位'}
                    </dd>
                    <dt className="text-xs text-slate-500">练习尝试</dt>
                    <dd>
                      {record.attempts.length} 次
                      {record.attempts.length > 0
                        ? `（最近一次${record.attempts[record.attempts.length - 1]?.isCorrect ? '答对' : '答错'}）`
                        : ''}
                    </dd>
                    <dt className="text-xs text-slate-500">备注</dt>
                    <dd>{record.note || '（无）'}</dd>
                    <dt className="text-xs text-slate-500">更新时间</dt>
                    <dd>{formatTime(record.updatedAt)}</dd>
                  </dl>

                  <div className="flex flex-wrap gap-2">
                    <button
                      type="button"
                      onClick={() => primaryAction(record)}
                      className="min-h-[44px] rounded-md border border-slate-800 bg-slate-800 px-3 text-sm font-medium text-white hover:bg-slate-700"
                    >
                      {record.status === 'needs_diagnosis'
                        ? '开始错因自评'
                        : record.status === 'needs_practice'
                          ? '开始复训'
                          : '查看复训结果'}
                    </button>
                    {record.status !== 'needs_diagnosis' && record.status !== 'waiting_review' ? (
                      <button
                        type="button"
                        onClick={() => primaryAction(record)}
                        className="min-h-[44px] rounded-md border border-slate-300 bg-white px-3 text-sm font-medium text-slate-700 hover:bg-slate-100"
                      >
                        重新定位错因
                      </button>
                    ) : null}
                  </div>
                </article>
              </li>
            );
          })}
        </ul>
      )}

      {focusRecord && focusQuestion ? (
        <DiagnosisDialog
          record={focusRecord}
          question={focusQuestion}
          open
          onClose={closeFocus}
          onConfirmed={(errorType) =>
            setAnnouncement(`错因已记录为「${ERROR_TYPE_LABELS[errorType]}」，现在可以开始复训。`)
          }
        />
      ) : null}

      <section className="space-y-2 rounded-lg border border-slate-200 bg-white px-3 py-3">
        <p className="text-sm font-medium text-slate-900">我的数据</p>
        <p className="text-xs leading-5 text-slate-500">
          错题记录、状态与练习尝试都保存在当前浏览器；清理浏览器数据会全部丢失，且不会跨设备同步。
        </p>
        <button
          type="button"
          onClick={() => setConfirmClear(true)}
          disabled={records.length === 0}
          className="min-h-[44px] rounded-md border border-red-700 bg-red-700 px-4 text-sm font-medium text-white hover:bg-red-600 disabled:cursor-not-allowed disabled:opacity-50"
        >
          清空我的数据
        </button>
      </section>

      <ConfirmDialog
        open={confirmClear}
        tone="danger"
        title="确认清空我的数据？"
        description={
          <>
            <p>
              这将删除当前浏览器中的 {records.length} 条错题记录（含状态与全部练习尝试），操作无法撤销。
            </p>
            <p className="mt-2">题模型库的 12 道演示题不受影响。</p>
          </>
        }
        confirmLabel="确认清空"
        cancelLabel="取消"
        onConfirm={clearAll}
        onCancel={() => setConfirmClear(false)}
      />
    </div>
  );
}
