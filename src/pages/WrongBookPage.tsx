import { useState } from 'react';
import { Link } from 'react-router-dom';
import { BackupDialog } from '../components/BackupDialog';
import { ConfirmDialog } from '../components/ConfirmDialog';
import { CustomWrongDialog } from '../components/CustomWrongDialog';
import { DemoBadge } from '../components/DemoBadge';
import { DiagnosisDialog } from '../components/DiagnosisDialog';
import { PageHeading, WorkbenchPage } from '../components/Workbench';
import { WrongRecordCard } from '../components/WrongRecordCard';
import { findQuestionById } from '../data/questions';
import { DEMO_RECORD_COUNT, useWrongBook } from '../hooks/useWrongBook';

import { WrongBookAside } from '../components/wrongBook/WrongBookAside';
import { WrongBookEmptyState } from '../components/wrongBook/WrongBookEmptyState';
import { WrongBookFilterBar } from '../components/wrongBook/WrongBookFilterBar';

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
        <WrongBookAside
          recordCount={records.length}
          passedCount={passedIds.length}
          handleExportBackup={handleExportBackup}
          onOpenBackup={() => setBackupOpen(true)}
          requestLoadDemo={requestLoadDemo}
          onRequestClear={() => setConfirmClear(true)}
        />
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

      <WrongBookFilterBar
        recordCount={records.length}
        counts={counts}
        filter={filter}
        moduleFilter={moduleFilter}
        visibleCount={visible.length}
        printPath={printPath}
        applyFilter={applyFilter}
        applyModuleFilter={applyModuleFilter}
        onOpenCustomEntry={() => setCustomEntryOpen(true)}
      />

      {visible.length === 0 ? (
        <WrongBookEmptyState
          recordCount={records.length}
          filter={filter}
          requestLoadDemo={requestLoadDemo}
          applyFilter={applyFilter}
          onOpenCustomEntry={() => setCustomEntryOpen(true)}
        />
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
