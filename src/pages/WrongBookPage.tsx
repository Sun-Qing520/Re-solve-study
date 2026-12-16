import { useEffect, useState } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import { BackupDialog, downloadBackupFile } from '../components/BackupDialog';
import { ConfirmDialog } from '../components/ConfirmDialog';
import { DiagnosisDialog } from '../components/DiagnosisDialog';
import { DemoBadge } from '../components/DemoBadge';
import { MathText } from '../components/MathText';
import { NoteEditor } from '../components/NoteEditor';
import { QuestionDiagram } from '../components/QuestionDiagram';
import {
  AsideBlock,
  PageHeading,
  WorkbenchPage,
} from '../components/Workbench';
import {
  ERROR_TYPE_LABELS,
  WRONG_QUESTION_STATUS_DESCRIPTIONS,
  WRONG_QUESTION_STATUS_LABELS,
} from '../data/labels';
import { createDemoRecords, isDemoRecord } from '../data/demoRecords';
import { findQuestionById } from '../data/questions';
import { useNow } from '../hooks/useNow';
import { useQuestionBank } from '../hooks/useQuestionBank';
import { useScoreProfile } from '../hooks/useScoreProfile';
import { useScreening } from '../hooks/useScreening';
import { useWrongQuestions } from '../hooks/useWrongQuestions';
import { canStartReview, reviewStageLabel } from '../lib/reviewSchedule';
import { countByStatus, filterRecords, WRONG_QUESTION_FILTERS } from '../lib/reviewStats';
import type { WrongQuestionFilter } from '../lib/reviewStats';
import { isTaskActive, variantModeLabel } from '../lib/variantFlow';
import { isVariantTemplateId } from '../lib/variants/index';
import { PHYSICS_MODULES } from '../types/question';
import type { PhysicsModule } from '../types/question';
import type { WrongQuestion, WrongQuestionStatus } from '../types/wrongQuestion';

/** 演示数据条数由构造器本身给出，避免文案与实现脱节。 */
const DEMO_RECORD_COUNT = createDemoRecords(new Date()).length;

const FILTER_LABELS: Record<WrongQuestionFilter, string> = {
  all: '全部',
  needs_diagnosis: '待定位',
  needs_practice: '待复训',
  waiting_review: '待回测',
  mastered: '阶段掌握',
};

const STATUS_ORDER: readonly WrongQuestionStatus[] = [
  'needs_diagnosis',
  'needs_practice',
  'waiting_review',
  'mastered',
];

function formatTime(iso: string): string {
  const date = new Date(iso);
  return Number.isNaN(date.getTime()) ? iso : date.toLocaleString('zh-CN', { hour12: false });
}

function isFilter(value: string | null): value is WrongQuestionFilter {
  return value !== null && (WRONG_QUESTION_FILTERS as readonly string[]).includes(value);
}

function isModuleFilter(value: string | null): value is PhysicsModule {
  return value !== null && (PHYSICS_MODULES as readonly string[]).includes(value);
}

/** 回测安排文案：只有到期与逾期才提供「开始回测」。 */
function reviewPlanLabel(record: WrongQuestion, now: Date): string {
  if (record.status === 'mastered') {
    return '已完成 1、3、7、14、30 天五轮长周期回测';
  }
  if (record.status !== 'waiting_review' || !record.dueAt) {
    return '未排期';
  }
  const stage = reviewStageLabel(record.reviewStage);
  return `${stage}：${formatTime(record.dueAt)}${canStartReview(record, now) ? '（已可开始）' : '（尚未到期）'}`;
}

function actionLabel(record: WrongQuestion, now: Date): string {
  if (record.status === 'needs_diagnosis') {
    return '开始错因自评';
  }
  if (record.status === 'needs_practice') {
    return '开始复训';
  }
  if (record.status === 'waiting_review') {
    return canStartReview(record, now) ? '开始回测' : '查看回测安排';
  }
  return '考前回炉抽查';
}

/** 本轮题面的说明：没有快照时不要用「原题」掩盖即将生成的变式。 */
function taskSurfaceLabel(record: WrongQuestion, now: Date, templateId: string): string {
  const taskActive = isTaskActive(record, now);
  const lastAttempt = record.attempts[record.attempts.length - 1];
  const shownVariant = taskActive ? record.activeVariant : lastAttempt?.variant;
  const shownKind = taskActive
    ? record.status === 'waiting_review'
      ? 'review'
      : 'practice'
    : (lastAttempt?.kind ?? 'practice');

  if (shownVariant) {
    const base = `${variantModeLabel(shownVariant, shownKind)}（种子 ${String(shownVariant.seed)}）`;
    return taskActive ? base : `${base}（最近一次作答）`;
  }
  if (record.status === 'needs_diagnosis') {
    return '完成错因自评后进入复训';
  }
  if (isVariantTemplateId(templateId) && (taskActive || record.status === 'waiting_review')) {
    return '进入本轮任务时生成变式';
  }
  return variantModeLabel(null, shownKind);
}

export function WrongBookPage() {
  const navigate = useNavigate();
  const [searchParams, setSearchParams] = useSearchParams();
  const { total } = useQuestionBank();
  const { records, problem, saveFailed, store } = useWrongQuestions();
  const { passedIds, store: screeningStore } = useScreening();
  const { band: scoreBand } = useScoreProfile();
  const [confirmClear, setConfirmClear] = useState(false);
  const [confirmDemo, setConfirmDemo] = useState(false);
  const [backupOpen, setBackupOpen] = useState(false);
  const [announcement, setAnnouncement] = useState<string | null>(null);
  const [showTodayJump, setShowTodayJump] = useState(false);

  const wantsDemo = searchParams.get('demo') === '1';
  useEffect(() => {
    if (!wantsDemo) {
      return;
    }
    const next = new URLSearchParams(searchParams);
    next.delete('demo');
    setSearchParams(next, { replace: true });
    if (records.length === 0) {
      const result = store.loadDemoRecords();
      if (result.ok) {
        setAnnouncement(
          `已载入 ${DEMO_RECORD_COUNT} 条演示记录，可去今日页直接体验到期与逾期回测。`,
        );
        setShowTodayJump(true);
      } else {
        setAnnouncement(`演示数据已在当前页面生效，但没有写入本地存储。${result.message ?? ''}`);
      }
    }
  }, [wantsDemo, searchParams, setSearchParams, records.length, store]);

  const now = useNow();
  const counts = countByStatus(records);
  const demoCount = records.filter(isDemoRecord).length;
  const paramFilter = searchParams.get('filter');
  const paramModule = searchParams.get('module');
  const filter: WrongQuestionFilter = isFilter(paramFilter) ? paramFilter : 'all';
  const moduleFilter: PhysicsModule | 'all' = isModuleFilter(paramModule) ? paramModule : 'all';
  const focusId = searchParams.get('focus');
  const focusRecord = records.find((record) => record.id === focusId);
  const focusQuestion = focusRecord ? findQuestionById(focusRecord.templateId) : undefined;
  const visible = filterRecords(records, filter, moduleFilter);

  const printParams = new URLSearchParams();
  if (filter !== 'all') {
    printParams.set('filter', filter);
  }
  if (moduleFilter !== 'all') {
    printParams.set('module', moduleFilter);
  }
  const printPath = printParams.toString() ? `/print?${printParams.toString()}` : '/print';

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

  function applyModuleFilter(next: PhysicsModule | 'all') {
    const params = new URLSearchParams(searchParams);
    if (next === 'all') {
      params.delete('module');
    } else {
      params.set('module', next);
    }
    setSearchParams(params, { replace: true });
  }

  function handleExportBackup() {
    const filename = downloadBackupFile(records, passedIds, scoreBand);
    setShowTodayJump(false);
    setAnnouncement(
      `已导出本地备份文件 ${filename}（含 ${records.length} 条错题记录与 ${passedIds.length} 道初筛已会）。`,
    );
  }

  function clearAll() {
    const removed = records.length;
    const result = store.clearAll();
    screeningStore.clearAll();
    setConfirmClear(false);
    setShowTodayJump(false);
    setAnnouncement(
      result.ok
        ? `已删除 ${removed} 条错题记录，数据恢复到空白状态。`
        : `已清空本页 ${removed} 条记录。${result.message ?? ''}`,
    );
  }

  function requestLoadDemo() {
    if (records.length === 0) {
      loadDemo();
      return;
    }
    setConfirmDemo(true);
  }

  function loadDemo() {
    const replaced = records.length;
    const result = store.loadDemoRecords();
    setConfirmDemo(false);
    if (result.ok) {
      setShowTodayJump(true);
      setAnnouncement(
        `已载入演示数据，当前共 ${store.getSnapshot().records.length} 条记录` +
          `${replaced > 0 ? `（覆盖原有 ${replaced} 条）` : ''}，可在今日页查看到期与逾期回测。`,
      );
      return;
    }
    setShowTodayJump(false);
    setAnnouncement(`演示数据已在当前页面生效，但没有写入本地存储。${result.message ?? ''}`);
  }

  function openDiagnosis(record: WrongQuestion) {
    const params = new URLSearchParams(searchParams);
    params.set('focus', record.id);
    setSearchParams(params);
  }

  function primaryAction(record: WrongQuestion) {
    if (record.status === 'needs_diagnosis') {
      openDiagnosis(record);
      return;
    }
    if (record.status === 'mastered') {
      navigate(`/practice/${record.id}?recheck=1`);
      return;
    }
    navigate(`/practice/${record.id}`);
  }

  return (
    <WorkbenchPage
      aside={
        <>
          <AsideBlock title="状态说明">
            <ul className="space-y-1.5">
              {STATUS_ORDER.map((status) => (
                <li key={status}>
                  <span className="font-medium text-ink/75">
                    {WRONG_QUESTION_STATUS_LABELS[status]}
                  </span>
                  <span className="block text-[12px] leading-5 text-ink/45">
                    {WRONG_QUESTION_STATUS_DESCRIPTIONS[status]}
                  </span>
                </li>
              ))}
            </ul>
            <p className="mt-2 text-[12px] leading-5 text-ink/40">
              当天复训通过只算「当次复训通过」，完成 1、3、7 天三次回测才称已掌握。
            </p>
          </AsideBlock>

          <AsideBlock title="我的数据与备份">
            <p>错题、初筛已会与全部尝试只保存在当前浏览器；可随时导出 JSON 备份或跨设备导入恢复。</p>
            <div className="mt-3 flex flex-col items-stretch gap-2">
              <button
                type="button"
                onClick={handleExportBackup}
                disabled={records.length === 0 && passedIds.length === 0}
                className="inline-flex min-h-[44px] items-center justify-center border border-ink bg-ink px-4 text-[14px] font-medium text-paper hover:bg-ink/80 disabled:cursor-not-allowed disabled:border-ink/15 disabled:bg-ink/5 disabled:text-ink/35"
              >
                导出 JSON 备份
              </button>
              <button
                type="button"
                onClick={() => setBackupOpen(true)}
                className="inline-flex min-h-[44px] items-center justify-center border border-ink/30 px-4 text-[14px] font-medium text-ink hover:border-ink hover:bg-mist"
              >
                导入 JSON 备份
              </button>
              <button
                type="button"
                onClick={requestLoadDemo}
                className="inline-flex min-h-[44px] items-center justify-center border border-ink/20 px-4 text-[14px] text-ink/75 hover:border-ink hover:bg-mist hover:text-ink"
              >
                载入演示数据
              </button>
              <button
                type="button"
                onClick={() => setConfirmClear(true)}
                disabled={records.length === 0}
                className="inline-flex min-h-[44px] items-center justify-center border border-signal bg-signal px-4 text-[14px] font-medium text-ink hover:bg-signal/85 disabled:cursor-not-allowed disabled:border-ink/15 disabled:bg-ink/5 disabled:text-ink/35"
              >
                恢复空白数据
              </button>
            </div>
            {records.length === 0 ? (
              <p className="mt-2 text-[12px] leading-5 text-ink/40">
                当前没有错题记录，「恢复空白数据」暂时不可用。
              </p>
            ) : null}
          </AsideBlock>
        </>
      }
    >
      <PageHeading
        kicker="错题本 · 本地记录"
        title="错题本"
        lead={`当前浏览器中共有 ${records.length} 条错题记录。每条记录都对应一个明确状态与下一步行动。`}
        meta={
          <>
            {demoCount > 0 ? (
              <>
                <DemoBadge />
                <span>其中 {demoCount} 条为演示记录</span>
              </>
            ) : (
              <span>数据只保存在这台设备的这个浏览器里</span>
            )}
          </>
        }
      />

      {problem ? (
        <p
          role="alert"
          className="mt-5 border-l-2 border-signal py-2 pl-3 text-[14px] leading-6 text-ink"
        >
          {problem}
        </p>
      ) : null}
      {saveFailed ? (
        <p
          role="alert"
          className="mt-3 border-l-2 border-signal py-2 pl-3 text-[14px] leading-6 text-ink"
        >
          本地存储写入失败，刷新页面后这些改动可能不会保留。
        </p>
      ) : null}
      {announcement ? (
        <div
          role="status"
          className="mt-3 flex flex-wrap items-center justify-between gap-2 border-l-2 border-ink bg-mark/40 py-2.5 pl-3 pr-3 text-[14px] leading-6 text-ink"
        >
          <span>{announcement}</span>
          {showTodayJump ? (
            <Link to="/" className="shrink-0 font-medium text-ink">
              <span className="note-underline">去今日页开始回测 →</span>
            </Link>
          ) : null}
        </div>
      ) : null}

      <div className="mt-7 space-y-2 border-y border-ink/15 py-2">
        <div
          role="group"
          aria-label="按状态筛选"
          className="flex flex-wrap items-center justify-between gap-x-6 gap-y-1"
        >
          <div className="flex flex-wrap items-center gap-x-6">
            {WRONG_QUESTION_FILTERS.map((item) => {
              const count = item === 'all' ? records.length : counts[item];
              const isActive = item === filter;
              return (
                <button
                  key={item}
                  type="button"
                  aria-pressed={isActive}
                  onClick={() => applyFilter(item)}
                  className={`min-h-[44px] text-[15px] hover:text-ink ${
                    isActive ? 'text-ink' : 'text-ink/55'
                  }`}
                >
                  <span className={`note-underline ${isActive ? 'is-current font-semibold' : ''}`}>
                    {FILTER_LABELS[item]}
                    <span className="ml-1 align-super text-[11px] text-ink/40">{count}</span>
                  </span>
                </button>
              );
            })}
          </div>
          {visible.length > 0 ? (
            <Link
              to={printPath}
              className="inline-flex min-h-[40px] items-center border border-ink/30 px-3 text-[13px] font-medium text-ink hover:border-ink hover:bg-mist"
            >
              打印 A4 错题讲义（{visible.length} 题）
            </Link>
          ) : null}
        </div>

        {records.length > 0 ? (
          <div
            role="group"
            aria-label="按物理模块筛选"
            className="flex flex-wrap items-center gap-x-4 gap-y-1 border-t border-ink/10 pt-1.5 text-[13px]"
          >
            <span className="font-kai text-ink/45">模块：</span>
            {(['all', ...PHYSICS_MODULES] as const).map((mod) => {
              const isActive = mod === moduleFilter;
              return (
                <button
                  key={mod}
                  type="button"
                  aria-pressed={isActive}
                  onClick={() => applyModuleFilter(mod)}
                  className={`min-h-[36px] hover:text-ink ${
                    isActive ? 'font-semibold text-ink' : 'text-ink/50'
                  }`}
                >
                  <span className={`note-underline ${isActive ? 'is-current' : ''}`}>
                    {mod === 'all' ? '全部模块' : mod}
                  </span>
                </button>
              );
            })}
          </div>
        ) : null}
      </div>

      {visible.length === 0 ? (
        <div className="mt-6 border border-ink/15">
          <div className="border-b border-ink/10 bg-mist/60 px-4 py-2.5">
            <h3 className="font-kai text-[15px] leading-6">
              {records.length === 0 ? '还没有录入错题' : `「${FILTER_LABELS[filter]}」下没有记录`}
            </h3>
          </div>
          <div className="px-4 py-4">
            <p className="text-[15px] leading-7 text-ink/70">
              {records.length === 0
                ? '打开题模型库，展开题目后点「我曾做错这道题」，录入一条真实错题。'
                : '可以先查看全部记录，或换一个状态筛选。'}
            </p>
            <div className="mt-3 flex flex-wrap gap-2">
              {records.length === 0 ? (
                <Link
                  to="/bank"
                  className="inline-flex min-h-[44px] items-center justify-center border border-ink bg-ink px-4 text-[15px] font-medium text-paper hover:bg-ink/80"
                >
                  去题模型库
                </Link>
              ) : (
                <button
                  type="button"
                  onClick={() => applyFilter('all')}
                  className="inline-flex min-h-[44px] items-center justify-center border border-ink bg-ink px-4 text-[15px] font-medium text-paper hover:bg-ink/80"
                >
                  查看全部记录
                </button>
              )}
              <button
                type="button"
                onClick={requestLoadDemo}
                className="inline-flex min-h-[44px] items-center justify-center border border-ink/30 px-4 text-[15px] font-medium text-ink hover:border-ink hover:bg-mist"
              >
                载入演示数据
              </button>
            </div>
          </div>
        </div>
      ) : (
        <ul className="mt-2">
          {visible.map((record) => {
            const question = findQuestionById(record.templateId);
            if (!question) {
              return null;
            }
            const taskActive = isTaskActive(record, now);
            const lastAttempt = record.attempts[record.attempts.length - 1];
            const shownVariant = taskActive ? record.activeVariant : lastAttempt?.variant;
            const reviewDue =
              record.status === 'waiting_review' && canStartReview(record, now);
            const needsNow =
              record.status === 'needs_diagnosis' ||
              record.status === 'needs_practice' ||
              reviewDue;
            const demo = isDemoRecord(record);
            return (
              <li key={record.id} className="border-b border-ink/10 py-6">
                <article>
                  <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
                    <span
                      className={`text-[13px] font-semibold ${
                        needsNow ? 'text-signal' : 'text-ink/55'
                      }`}
                    >
                      {WRONG_QUESTION_STATUS_LABELS[record.status]}
                    </span>
                    <span aria-hidden="true" className="text-ink/25">
                      /
                    </span>
                    <span className="font-mono text-[13px] text-ink/45">{question.id}</span>
                    <h3 className="min-w-0 text-base font-medium leading-6 text-ink">
                      {question.title}
                    </h3>
                    {demo ? (
                      <span className="border border-ink/20 px-1 py-0.5 text-[11px] leading-4 text-ink/45">
                        演示
                      </span>
                    ) : null}
                  </div>
                  <p className="mt-1 text-[13px] leading-5 text-ink/50">
                    {WRONG_QUESTION_STATUS_DESCRIPTIONS[record.status]}
                  </p>

                  <dl className="mt-3 grid gap-x-4 gap-y-1.5 text-[15px] leading-7 text-ink/80 sm:grid-cols-[7rem_minmax(0,1fr)]">
                    <dt className="font-kai text-[13px] leading-6 text-ink/45">当时错选</dt>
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
                    <dt className="font-kai text-[13px] leading-6 text-ink/45">自评错因</dt>
                    <dd>
                      {record.selfReportedErrorType
                        ? ERROR_TYPE_LABELS[record.selfReportedErrorType]
                        : '尚未定位'}
                    </dd>
                    <dt className="font-kai text-[13px] leading-6 text-ink/45">回测安排</dt>
                    <dd>{reviewPlanLabel(record, now)}</dd>
                    <dt className="font-kai text-[13px] leading-6 text-ink/45">本轮题面</dt>
                    <dd>
                      {taskSurfaceLabel(record, now, question.id)}
                      {record.recurrenceCount > 0 ? (
                        <span className="ml-2 text-[13px] text-signal">
                          复发 {record.recurrenceCount} 次
                        </span>
                      ) : null}
                    </dd>
                  </dl>

                  <p className="mt-2 text-[13px] leading-6 text-ink/45">
                    复训/回测 {record.attempts.length} 次
                    {lastAttempt
                      ? `（最近一次${lastAttempt.kind === 'review' ? '回测' : '复训'}${lastAttempt.isCorrect ? '答对' : '答错'}）`
                      : ''}
                    <span aria-hidden="true"> · </span>
                    更新于 {formatTime(record.updatedAt)}
                  </p>

                  <NoteEditor
                    key={`${record.id}-${record.updatedAt}`}
                    recordId={record.id}
                    note={record.note}
                    onSave={(nextNote) => store.updateNote(record.id, nextNote)}
                  />

                  {shownVariant ? (
                    <details className="mt-2 border-t border-ink/10">
                      <summary className="flex min-h-[44px] cursor-pointer items-center text-[14px] font-medium text-ink/70">
                        <span className="note-underline">
                          {taskActive ? '查看本轮变式题面（仅题干与选项）' : '查看最近一次作答的变式题面'}
                        </span>
                      </summary>
                      <div className="space-y-2.5 bg-mist/50 px-4 py-3">
                        <MathText
                          text={shownVariant.stem}
                          className="block text-[15px] leading-7 text-ink"
                        />
                        {shownVariant.diagram ?? question.diagram ? (
                          <QuestionDiagram diagram={(shownVariant.diagram ?? question.diagram)!} />
                        ) : null}
                        <ol className="space-y-1">
                          {shownVariant.options.map((option) => (
                            <li
                              key={option.id}
                              className="grid grid-cols-[1.5rem_minmax(0,1fr)] gap-2 text-[15px] leading-7 text-ink"
                            >
                              <span className="font-medium text-ink/45">{option.id}.</span>
                              <MathText text={option.text} className="min-w-0" />
                            </li>
                          ))}
                        </ol>
                        <p className="text-[12px] leading-5 text-ink/45">
                          答案与分步解析在练习页提交后显示，提交前不透露。
                        </p>
                      </div>
                    </details>
                  ) : null}

                  <div className="mt-4 flex flex-wrap items-center gap-2">
                    <button
                      type="button"
                      onClick={() => primaryAction(record)}
                      className="inline-flex min-h-[44px] items-center justify-center border border-ink bg-ink px-4 text-[15px] font-medium text-paper hover:bg-ink/80 active:bg-ink/70"
                    >
                      {actionLabel(record, now)}
                    </button>
                    {record.status === 'needs_practice' ? (
                      <button
                        type="button"
                        onClick={() => openDiagnosis(record)}
                        className="inline-flex min-h-[44px] items-center justify-center border border-ink/30 px-4 text-[15px] font-medium text-ink hover:border-ink hover:bg-mist"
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

      <BackupDialog
        open={backupOpen}
        onClose={() => setBackupOpen(false)}
        onImported={(message) => {
          setShowTodayJump(false);
          setAnnouncement(message);
        }}
      />

      <ConfirmDialog
        open={confirmDemo}
        tone="danger"
        title="确认载入演示数据？"
        description={
          <>
            <p>
              演示数据会写入 {DEMO_RECORD_COUNT} 条标注为「演示数据」的错题记录，覆盖当前浏览器里的{' '}
              {records.length} 条记录，用于试用 1、3、7 天回测流程。
            </p>
            <p className="mt-2">
              回测时间按当前时间动态生成，包含今日到期、逾期未回测、未到期、已掌握和复发各若干条；
              这些记录不是真实学习成果，随时可以用「恢复空白数据」清除。
            </p>
          </>
        }
        confirmLabel="确认载入"
        cancelLabel="取消"
        onConfirm={loadDemo}
        onCancel={() => setConfirmDemo(false)}
      />

      <ConfirmDialog
        open={confirmClear}
        tone="danger"
        title="确认恢复空白数据？"
        description={
          <>
            <p>
              这将删除当前浏览器中的 {records.length} 条错题记录（含状态与全部复训、回测尝试），
              回到没有任何记录的空白状态，操作无法撤销。
            </p>
            <p className="mt-2">题模型库的 {total} 道演示题不受影响。</p>
          </>
        }
        confirmLabel="确认恢复空白"
        cancelLabel="取消"
        onConfirm={clearAll}
        onCancel={() => setConfirmClear(false)}
      />
    </WorkbenchPage>
  );
}