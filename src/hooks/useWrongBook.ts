import { useEffect, useState } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { downloadBackupFile } from '../components/BackupDialog';
import type { CustomWrongSavedMeta } from '../components/CustomWrongDialog';
import { createDemoRecords, isDemoRecord } from '../data/demoRecords';
import { ERROR_TYPE_LABELS } from '../data/labels';
import { findQuestionById } from '../data/questions';
import {
  clearAllCustomImages,
  collectReferencedImageIds,
  deleteCustomImage,
  pruneUnusedCustomImages,
} from '../lib/imageStore';
import { countByStatus, filterRecords, WRONG_QUESTION_FILTERS } from '../lib/reviewStats';
import type { WrongQuestionFilter } from '../lib/reviewStats';
import { PHYSICS_MODULES } from '../types/question';
import type { ErrorType, PhysicsModule } from '../types/question';
import type { WrongQuestion } from '../types/wrongQuestion';
import { useNow } from './useNow';
import { useQuestionBank } from './useQuestionBank';
import { useScoreProfile } from './useScoreProfile';
import { useScreening } from './useScreening';
import { useWrongQuestions } from './useWrongQuestions';

/** 演示数据条数由构造器本身给出，避免文案与实现脱节。 */
export const DEMO_RECORD_COUNT = createDemoRecords(new Date()).length;

function isFilter(value: string | null): value is WrongQuestionFilter {
  return value !== null && (WRONG_QUESTION_FILTERS as readonly string[]).includes(value);
}

function isModuleFilter(value: string | null): value is PhysicsModule {
  return value !== null && (PHYSICS_MODULES as readonly string[]).includes(value);
}

/**
 * 错题本页的状态与业务操作 hook：
 * 负责 URL 筛选同步、导入导出、清空/演示数据确认弹窗、定位弹窗与卡片跳转。
 */
export function useWrongBook() {
  const navigate = useNavigate();
  const [searchParams, setSearchParams] = useSearchParams();
  const { total } = useQuestionBank();
  const { records, problem, saveFailed, store } = useWrongQuestions();
  const { passedIds, store: screeningStore } = useScreening();
  const { band: scoreBand } = useScoreProfile();

  const [confirmClear, setConfirmClear] = useState(false);
  const [confirmDemo, setConfirmDemo] = useState(false);
  const [backupOpen, setBackupOpen] = useState(false);
  const [editingRecord, setEditingRecord] = useState<WrongQuestion | null>(null);
  const [deletingRecord, setDeletingRecord] = useState<WrongQuestion | null>(null);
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
    const imageCount = collectReferencedImageIds(records).size;
    setShowTodayJump(false);
    setAnnouncement(
      `已导出本地备份文件 ${filename}（含 ${records.length} 条错题记录与 ${passedIds.length} 道初筛已会${
        imageCount > 0 ? `；其中 ${imageCount} 张原题图片保存在当前浏览器，不含在 JSON 内` : ''
      }）。`,
    );
  }

  function clearAll() {
    const removed = records.length;
    const result = store.clearAll();
    screeningStore.clearAll();
    void clearAllCustomImages();
    setConfirmClear(false);
    setShowTodayJump(false);
    setAnnouncement(
      result.ok
        ? `已删除 ${removed} 条错题记录，数据恢复到空白状态。`
        : `已清空本页 ${removed} 条记录。${result.message ?? ''}`,
    );
  }

  function loadDemo() {
    const replaced = records.length;
    const result = store.loadDemoRecords();
    void pruneUnusedCustomImages(collectReferencedImageIds(store.getSnapshot().records));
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

  function requestLoadDemo() {
    if (records.length === 0) {
      loadDemo();
      return;
    }
    setConfirmDemo(true);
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

  function handleDiagnosisConfirmed(errorType: ErrorType) {
    setAnnouncement(`错因已记录为「${ERROR_TYPE_LABELS[errorType]}」，现在可以开始复训。`);
  }

  function handleBackupImported(message: string) {
    setShowTodayJump(false);
    setAnnouncement(message);
  }

  function openEditCustom(record: WrongQuestion) {
    if (!record.customQuestion) {
      return;
    }
    setEditingRecord(record);
  }

  function closeEditCustom() {
    setEditingRecord(null);
  }

  function handleCustomSaved(_recordId: string, templateId: string, meta: CustomWrongSavedMeta) {
    if (!meta.edited) {
      return;
    }
    setShowTodayJump(false);
    setAnnouncement(
      meta.templateChanged
        ? `已将自有错题改挂至题模型 ${templateId}，请重新完成错因自评后开始变式复训。`
        : '已保存自有错题修改，原有错因定位与复习进度保持不变。',
    );
  }

  function requestDeleteRecord(record: WrongQuestion) {
    setDeletingRecord(record);
  }

  function confirmDeleteRecord() {
    if (!deletingRecord) {
      return;
    }
    const target = deletingRecord;
    const oldImageId = target.customQuestion?.imageId;
    const result = store.deleteRecord(target.id);
    setDeletingRecord(null);
    setShowTodayJump(false);
    if (!result.ok) {
      setAnnouncement(result.message ?? '删除错题失败，请重试。');
      return;
    }
    if (focusId === target.id) {
      closeFocus();
    }
    if (editingRecord?.id === target.id) {
      setEditingRecord(null);
    }
    if (oldImageId) {
      const stillReferenced = collectReferencedImageIds(store.getSnapshot().records);
      if (!stillReferenced.has(oldImageId)) {
        void deleteCustomImage(oldImageId);
      }
    }
    const label = target.customQuestion?.sourceLabel
      ? `${target.templateId}（${target.customQuestion.sourceLabel}）`
      : target.templateId;
    setAnnouncement(`已删除错题记录 ${label}。`);
  }

  return {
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
    updateNote: (recordId: string, note: string) => store.updateNote(recordId, note),
    handleDiagnosisConfirmed,
    handleBackupImported,
  };
}
