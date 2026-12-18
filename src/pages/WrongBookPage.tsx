import { useState } from 'react';
import { Link } from 'react-router-dom';
import { BackupDialog } from '../components/BackupDialog';
import { ConfirmDialog } from '../components/ConfirmDialog';
import { CustomWrongDialog } from '../components/CustomWrongDialog';
import { DemoBadge } from '../components/DemoBadge';
import { DiagnosisDialog } from '../components/DiagnosisDialog';
import { AsideBlock, PageHeading, WorkbenchPage } from '../components/Workbench';
import { WrongRecordCard } from '../components/WrongRecordCard';
import {
  WRONG_QUESTION_STATUS_DESCRIPTIONS,
  WRONG_QUESTION_STATUS_LABELS,
} from '../data/labels';
import { findQuestionById } from '../data/questions';
import { DEMO_RECORD_COUNT, useWrongBook } from '../hooks/useWrongBook';
import { WRONG_QUESTION_FILTERS } from '../lib/reviewStats';
import type { WrongQuestionFilter } from '../lib/reviewStats';
import { PHYSICS_MODULES } from '../types/question';
import type { WrongQuestionStatus } from '../types/wrongQuestion';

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

export function WrongBookPage() {
  const [customEntryOpen, setCustomEntryOpen] = useState(false);
  const {
    total,
    records,
    passedIds,
    problem,
    saveFailed,
    now,
    counts,
    demoCount,
    filter,
    moduleFilter,
    visible,
    printPath,
    focusRecord,
    focusQuestion,
    confirmClear,
    confirmDemo,
    backupOpen,
    editingRecord,
    deletingRecord,
    announcement,
    showTodayJump,
    setConfirmClear,
    setConfirmDemo,
    setBackupOpen,
    setDeletingRecord,
    closeFocus,
    applyFilter,
    applyModuleFilter,
    handleExportBackup,
    clearAll,
    requestLoadDemo,
    loadDemo,
    openDiagnosis,
    openEditCustom,
    closeEditCustom,
    handleCustomSaved,
    requestDeleteRecord,
    confirmDeleteRecord,
    primaryAction,
    updateNote,
    handleDiagnosisConfirmed,
    handleBackupImported,
  } = useWrongBook();

  const deletingQuestion = deletingRecord ? findQuestionById(deletingRecord.templateId) : undefined;
  const customDialogOpen = customEntryOpen || editingRecord !== null;

  function closeCustomDialog() {
    setCustomEntryOpen(false);
    closeEditCustom();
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
              当天复训通过只算「当次复训通过」，完成 1、3、7、14、30 天五轮回测才进入阶段掌握。
            </p>
          </AsideBlock>

          <AsideBlock title="我的数据与备份">
            <p>
              错题、初筛已会与全部尝试只保存在当前浏览器；可随时导出 JSON 备份或跨设备导入恢复。
            </p>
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
          <div className="flex flex-wrap items-center gap-2">
            {visible.length > 0 ? (
              <Link
                to={printPath}
                className="inline-flex min-h-[40px] items-center border border-ink/30 px-3 text-[13px] font-medium text-ink hover:border-ink hover:bg-mist"
              >
                打印 A4 错题讲义（{visible.length} 题）
              </Link>
            ) : null}
            <button
              type="button"
              onClick={() => setCustomEntryOpen(true)}
              className="inline-flex min-h-[40px] items-center justify-center border border-ink bg-ink px-3.5 text-[13px] font-medium text-paper hover:bg-ink/80"
            >
              + 录入我的错题
            </button>
          </div>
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
                ? '你可以直接录入自己试卷或练习册上的真实错题并挂靠同型题模型，也可以去题模型库展开题目记录错题。'
                : '可以先查看全部记录，或换一个状态筛选。'}
            </p>
            <div className="mt-3 flex flex-wrap justify-end gap-2">
              <button
                type="button"
                onClick={requestLoadDemo}
                className="inline-flex min-h-[44px] items-center justify-center border border-ink/30 px-4 text-[15px] font-medium text-ink hover:border-ink hover:bg-mist"
              >
                载入演示数据
              </button>
              {records.length === 0 ? (
                <>
                  <Link
                    to="/bank"
                    className="inline-flex min-h-[44px] items-center justify-center border border-ink/30 px-4 text-[15px] font-medium text-ink hover:border-ink hover:bg-mist"
                  >
                    去题模型库
                  </Link>
                  <button
                    type="button"
                    onClick={() => setCustomEntryOpen(true)}
                    className="inline-flex min-h-[44px] items-center justify-center border border-ink bg-ink px-4 text-[15px] font-medium text-paper hover:bg-ink/80"
                  >
                    + 录入我的错题
                  </button>
                </>
              ) : (
                <button
                  type="button"
                  onClick={() => applyFilter('all')}
                  className="inline-flex min-h-[44px] items-center justify-center border border-ink bg-ink px-4 text-[15px] font-medium text-paper hover:bg-ink/80"
                >
                  查看全部记录
                </button>
              )}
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
            return (
              <WrongRecordCard
                key={record.id}
                record={record}
                question={question}
                now={now}
                onPrimaryAction={primaryAction}
                onOpenDiagnosis={openDiagnosis}
                onEditCustom={openEditCustom}
                onRequestDelete={requestDeleteRecord}
                onSaveNote={updateNote}
              />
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
          onConfirmed={handleDiagnosisConfirmed}
        />
      ) : null}

      <CustomWrongDialog
        open={customDialogOpen}
        editingRecord={editingRecord}
        onClose={closeCustomDialog}
        onSaved={handleCustomSaved}
      />

      <ConfirmDialog
        open={deletingRecord !== null}
        tone="danger"
        title="确认删除这条错题记录？"
        description={
          deletingRecord ? (
            <>
              <p>
                即将删除{' '}
                <span className="font-mono">{deletingRecord.templateId}</span>
                {deletingQuestion ? ` ${deletingQuestion.title}` : ''}
                {deletingRecord.customQuestion?.sourceLabel
                  ? `（自有错题 · ${deletingRecord.customQuestion.sourceLabel}）`
                  : ''}
                。
              </p>
              <p className="mt-2">
                该记录的错因定位、复训/回测历史、个人笔记
                {deletingRecord.customQuestion?.imageId ? '以及本地原题图片' : ''}
                都会从当前浏览器永久移除，操作无法撤销。
              </p>
            </>
          ) : null
        }
        confirmLabel="确认删除"
        cancelLabel="取消"
        onConfirm={confirmDeleteRecord}
        onCancel={() => setDeletingRecord(null)}
      />

      <BackupDialog
        open={backupOpen}
        onClose={() => setBackupOpen(false)}
        onImported={handleBackupImported}
      />

      <ConfirmDialog
        open={confirmDemo}
        tone="danger"
        title="确认载入演示数据？"
        description={
          <>
            <p>
              演示数据会写入 {DEMO_RECORD_COUNT} 条标注为「演示数据」的错题记录，覆盖当前浏览器里的{' '}
              {records.length} 条记录，用于试用 1、3、7、14、30 天长周期回测流程。
            </p>
            <p className="mt-2">
              回测时间按当前时间动态生成，包含今日到期、逾期未回测、未到期、阶段掌握和复发各若干条；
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
