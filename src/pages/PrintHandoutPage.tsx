import { useMemo, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { MathText } from '../components/MathText';
import { QuestionDiagram } from '../components/QuestionDiagram';
import { useNow } from '../hooks/useNow';
import { useWrongQuestions } from '../hooks/useWrongQuestions';
import { buildPrintHandoutItems } from '../lib/printHandout';
import type { PrintHandoutMode } from '../lib/printHandout';
import { filterRecords, WRONG_QUESTION_FILTERS } from '../lib/reviewStats';
import type { WrongQuestionFilter } from '../lib/reviewStats';
import { PHYSICS_MODULES } from '../types/question';
import type { PhysicsModule } from '../types/question';

const FILTER_LABELS: Record<WrongQuestionFilter, string> = {
  all: '全部错题',
  needs_diagnosis: '待定位',
  needs_practice: '待复训',
  waiting_review: '待回测',
  mastered: '阶段掌握',
};

function isFilter(value: string | null): value is WrongQuestionFilter {
  return value !== null && (WRONG_QUESTION_FILTERS as readonly string[]).includes(value);
}

function isModule(value: string | null): value is PhysicsModule {
  return value !== null && (PHYSICS_MODULES as readonly string[]).includes(value);
}

function formatDateStamp(date: Date): string {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, '0');
  const d = String(date.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export function PrintHandoutPage() {
  const [searchParams] = useSearchParams();
  const { records } = useWrongQuestions();
  const now = useNow();

  const paramFilter = searchParams.get('filter');
  const paramModule = searchParams.get('module');
  const filter: WrongQuestionFilter = isFilter(paramFilter) ? paramFilter : 'all';
  const moduleFilter: PhysicsModule | 'all' = isModule(paramModule) ? paramModule : 'all';

  const [mode, setMode] = useState<PrintHandoutMode>('quiz');
  const [includeNotes, setIncludeNotes] = useState(false);

  const visibleRecords = useMemo(
    () => filterRecords(records, filter, moduleFilter),
    [records, filter, moduleFilter],
  );
  const items = useMemo(() => buildPrintHandoutItems(visibleRecords, now), [visibleRecords, now]);

  const backParams = new URLSearchParams();
  if (filter !== 'all') {
    backParams.set('filter', filter);
  }
  if (moduleFilter !== 'all') {
    backParams.set('module', moduleFilter);
  }
  const backTo = backParams.toString() ? `/wrong?${backParams.toString()}` : '/wrong';

  function handleModeChange(next: PrintHandoutMode) {
    setMode(next);
    setIncludeNotes(next === 'review');
  }

  const scopeLabel = [
    FILTER_LABELS[filter],
    moduleFilter === 'all' ? '全部模块' : moduleFilter,
  ].join(' · ');

  return (
    <div className="print-sheet">
      {/* 顶部控制栏：仅屏幕显示，打印时自动隐藏 */}
      <header className="print-hidden mb-8 space-y-4 border-b border-ink/20 pb-5">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <Link
            to={backTo}
            className="inline-flex min-h-[44px] items-center text-[14px] text-ink/60 hover:text-ink"
          >
            <span className="note-underline">← 返回错题本</span>
          </Link>
          <button
            type="button"
            disabled={items.length === 0}
            onClick={() => window.print()}
            className="inline-flex min-h-[44px] items-center justify-center border border-ink bg-ink px-5 text-[15px] font-medium text-paper hover:bg-ink/80 disabled:cursor-not-allowed disabled:border-ink/15 disabled:bg-ink/10 disabled:text-ink/35"
          >
            打印 / 另存为 A4 PDF
          </button>
        </div>

        <div className="flex flex-wrap items-center gap-x-6 gap-y-3 border border-ink/15 bg-mist/40 px-4 py-3 text-[14px]">
          <div role="group" aria-label="讲义模式" className="flex flex-wrap items-center gap-4">
            <span className="font-kai text-ink/60">排版模式：</span>
            <label className="inline-flex cursor-pointer items-center gap-1.5">
              <input
                type="radio"
                name="print-mode"
                value="quiz"
                checked={mode === 'quiz'}
                onChange={() => handleModeChange('quiz')}
              />
              <span>自测版（仅题干与错因自检）</span>
            </label>
            <label className="inline-flex cursor-pointer items-center gap-1.5">
              <input
                type="radio"
                name="print-mode"
                value="review"
                checked={mode === 'review'}
                onChange={() => handleModeChange('review')}
              />
              <span>复盘版（附答案与分步解析）</span>
            </label>
          </div>

          <label className="inline-flex cursor-pointer items-center gap-1.5">
            <input
              type="checkbox"
              checked={includeNotes}
              onChange={(event) => setIncludeNotes(event.target.checked)}
            />
            <span>印出个人复盘笔记</span>
          </label>
        </div>
      </header>

      {/* A4 纸面讲义区 */}
      <div className="border-b-2 border-ink pb-4">
        <div className="flex flex-wrap items-baseline justify-between gap-2">
          <h1 className="font-kai text-[24px] font-normal tracking-wide text-ink">
            再解 · 高考物理错题讲义
          </h1>
          <span className="font-mono text-[12px] text-ink/55">
            {mode === 'quiz' ? '自测卷' : '复盘解析卷'} · {formatDateStamp(now)}
          </span>
        </div>
        <div className="mt-2 flex flex-wrap items-center justify-between gap-2 text-[13px] text-ink/65">
          <span>
            范围：{scopeLabel}（共 {items.length} 题）
          </span>
          <span>姓名：____________　重做日期：____________</span>
        </div>
      </div>

      {items.length === 0 ? (
        <div className="mt-8 border border-ink/15 p-6 text-[15px] text-ink/65">
          当前筛选条件下没有可打印的错题记录。请返回错题本调整筛选条件，或先录入错题。
        </div>
      ) : (
        <ol className="mt-6 space-y-7">
          {items.map((item, index) => (
            <li key={item.recordId} className="print-item border-b border-ink/15 pb-6">
              <div className="flex flex-wrap items-baseline justify-between gap-2 text-[13px] text-ink/60">
                <div className="flex flex-wrap items-baseline gap-2">
                  <span className="font-mono text-[14px] font-semibold text-ink">
                    {index + 1}.
                  </span>
                  <span className="font-mono">{item.templateId}</span>
                  <span>{item.module}</span>
                  <span className="font-medium text-ink">{item.title}</span>
                  {item.customSourceLabel !== undefined ? (
                    <span className="border border-ink/30 px-1 text-[11px]">
                      自有错题{item.customSourceLabel ? ` · ${item.customSourceLabel}` : ''}
                    </span>
                  ) : null}
                  {item.isVariant ? (
                    <span className="border border-ink/25 px-1 text-[11px]">变式</span>
                  ) : null}
                </div>
                <div className="flex flex-wrap items-center gap-2 text-[12px]">
                  <span>错因：{item.errorTypeLabel}</span>
                  <span>·</span>
                  <span>{item.statusLabel}</span>
                  {item.recurrenceCount > 0 ? (
                    <span className="font-semibold text-signal">
                      · 复发 {item.recurrenceCount} 次
                    </span>
                  ) : null}
                </div>
              </div>

              <div className="mt-2.5 text-[15px] leading-7 text-ink">
                <MathText text={item.stem} className="block" />
                {item.diagram ? (
                  <QuestionDiagram
                    diagram={item.diagram}
                    zoomable={false}
                    className="my-3 max-w-[20rem]"
                  />
                ) : null}
              </div>

              <ul className="mt-2.5 grid gap-1.5 sm:grid-cols-2">
                {item.options.map((option) => (
                  <li
                    key={option.id}
                    className="grid grid-cols-[1.5rem_minmax(0,1fr)] gap-1 text-[14px] leading-6 text-ink"
                  >
                    <span className="font-medium text-ink/65">{option.id}.</span>
                    <MathText text={option.text} className="min-w-0" />
                  </li>
                ))}
              </ul>

              {includeNotes && item.note ? (
                <div className="mt-3 border-l-2 border-ink/40 pl-3 text-[13px] leading-6 text-ink/80">
                  <span className="font-kai text-ink/60">我的复盘笔记：</span>
                  <span className="whitespace-pre-wrap">{item.note}</span>
                </div>
              ) : null}

              {mode === 'review' ? (
                <div className="mt-3 border-t border-dashed border-ink/20 pt-2.5 text-[13px] leading-6 text-ink/85">
                  <p>
                    <span className="font-semibold text-ink">正确答案：{item.correctOptionId}</span>
                    {item.originalWrongOptionId ? (
                      <span className="ml-3 text-ink/60">
                        （原题曾错选：{item.originalWrongOptionId}）
                      </span>
                    ) : (
                      <span className="ml-3 text-ink/60">（自有错题归类变式复训）</span>
                    )}
                  </p>
                  <p className="mt-1 text-ink/75">
                    <span className="font-medium text-ink">易错提醒：</span>
                    <MathText text={item.typicalErrorNote} />
                  </p>
                  <ol className="mt-1.5 list-decimal space-y-1 pl-5">
                    {item.solutionSteps.map((step, stepIndex) => (
                      <li key={stepIndex}>
                        <MathText text={step} />
                      </li>
                    ))}
                  </ol>
                </div>
              ) : (
                <p className="mt-3 text-[12px] text-ink/45">
                  重做答案：_____　核对要点：是否避开「{item.errorTypeLabel}」？
                </p>
              )}
            </li>
          ))}
        </ol>
      )}
    </div>
  );
}
