import { useRef, useState } from 'react';
import { useScoreProfile } from '../hooks/useScoreProfile';
import { useScreening } from '../hooks/useScreening';
import { useWrongQuestions } from '../hooks/useWrongQuestions';
import type { ScoreBand } from '../types/difficulty';
import {
  backupFilename,
  mergeBackupData,
  parseBackupJson,
  serializeBackup,
} from '../lib/backup';
import type { BackupImportMode, BackupParseSummary } from '../lib/backup';
import { collectReferencedImageIds, pruneUnusedCustomImages } from '../lib/imageStore';
import { Button } from './Button';
import { Modal } from './Modal';

interface BackupDialogProps {
  readonly open: boolean;
  readonly onClose: () => void;
  readonly onImported: (message: string) => void;
}

function formatExportTime(iso: string | null): string {
  if (!iso) {
    return '未知时间';
  }
  const date = new Date(iso);
  return Number.isNaN(date.getTime()) ? iso : date.toLocaleString('zh-CN', { hour12: false });
}

/** 触发浏览器下载本地 JSON 备份文件，同时打包错题记录与初筛已会列表。 */
export function downloadBackupFile(
  records: Parameters<typeof serializeBackup>[0],
  passedIds: Parameters<typeof serializeBackup>[1],
  scoreBand?: ScoreBand | null,
  now: Date = new Date(),
): string {
  const filename = backupFilename(now);
  const content = serializeBackup(records, passedIds, now, scoreBand);
  const blob = new Blob([content], { type: 'application/json;charset=utf-8' });
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement('a');
  anchor.href = url;
  anchor.download = filename;
  document.body.appendChild(anchor);
  anchor.click();
  document.body.removeChild(anchor);
  URL.revokeObjectURL(url);
  return filename;
}

export function BackupDialog({ open, onClose, onImported }: BackupDialogProps) {
  const { records, store } = useWrongQuestions();
  const { passedIds, store: screeningStore } = useScreening();
  const { store: scoreStore } = useScoreProfile();
  const fileInputRef = useRef<HTMLInputElement>(null);

  const [fileName, setFileName] = useState<string | null>(null);
  const [parseError, setParseError] = useState<string | null>(null);
  const [preview, setPreview] = useState<BackupParseSummary | null>(null);
  const [mode, setMode] = useState<BackupImportMode>('merge');

  function resetSelection() {
    setFileName(null);
    setParseError(null);
    setPreview(null);
    setMode('merge');
    if (fileInputRef.current) {
      fileInputRef.current.value = '';
    }
  }

  function handleClose() {
    resetSelection();
    onClose();
  }

  async function handleFileChange(event: React.ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0];
    if (!file) {
      return;
    }
    setFileName(file.name);
    setParseError(null);
    setPreview(null);

    try {
      const text = await file.text();
      const result = parseBackupJson(text);
      if (!result.ok) {
        setParseError(result.error);
        return;
      }
      setPreview(result.data);
    } catch {
      setParseError('读取文件失败，请确认文件未被占用或损坏后重试。');
    }
  }

  function handleConfirmImport() {
    if (!preview) {
      return;
    }
    if (mode === 'replace') {
      const outcome = store.replaceAll(preview.wrongQuestions);
      screeningStore.replaceAll(preview.screenedPassedIds);
      void pruneUnusedCustomImages(collectReferencedImageIds(preview.wrongQuestions));
      if (preview.scoreBand !== undefined) {
        if (preview.scoreBand === null) {
          scoreStore.selectAllDifficulties();
        } else {
          scoreStore.selectBand(preview.scoreBand);
        }
      }
      const base = `已覆盖导入 ${preview.wrongQuestions.length} 条错题记录与 ${preview.screenedPassedIds.length} 道初筛已会题型。`;
      resetSelection();
      onClose();
      onImported(outcome.ok ? base : `${base}${outcome.message ?? ''}`);
      return;
    }

    const merged = mergeBackupData(
      records,
      passedIds,
      preview.wrongQuestions,
      preview.screenedPassedIds,
    );
    const outcome = store.replaceAll(merged.wrongQuestions);
    screeningStore.replaceAll(merged.screenedPassedIds);
    const parts: string[] = [];
    if (merged.addedRecords > 0) {
      parts.push(`新增 ${merged.addedRecords} 条错题`);
    }
    if (merged.updatedRecords > 0) {
      parts.push(`更新 ${merged.updatedRecords} 条较新记录`);
    }
    if (merged.addedPassedIds > 0) {
      parts.push(`补充 ${merged.addedPassedIds} 道初筛已会`);
    }
    const detail = parts.length > 0 ? `（${parts.join('、')}）` : '（未发现新增或较新改动）';
    const base = `已完成合并导入${detail}，当前共 ${merged.wrongQuestions.length} 条错题记录。`;
    resetSelection();
    onClose();
    onImported(outcome.ok ? base : `${base}${outcome.message ?? ''}`);
  }

  const isDangerReplace = mode === 'replace' && (records.length > 0 || passedIds.length > 0);
  const previewImageCount = preview
    ? preview.wrongQuestions.filter((item) => Boolean(item.customQuestion?.imageId)).length
    : 0;

  return (
    <Modal
      open={open}
      title="导入本地备份（JSON）"
      subtitle="从此前导出的 .json 备份文件恢复错题记录与初筛已会状态，全部校验均在本地完成。"
      onClose={handleClose}
      footer={
        <>
          <Button variant="secondary" onClick={handleClose}>
            取消
          </Button>
          <Button
            variant={isDangerReplace ? 'danger' : 'primary'}
            disabled={!preview}
            onClick={handleConfirmImport}
          >
            {mode === 'replace' ? '确认覆盖导入' : '确认合并导入'}
          </Button>
        </>
      }
    >
      <div className="space-y-4">
        <div>
          <label
            htmlFor="backup-file-input"
            className="block font-kai text-[14px] text-ink/70"
          >
            选择备份文件
          </label>
          <input
            ref={fileInputRef}
            id="backup-file-input"
            type="file"
            accept=".json,application/json"
            onChange={handleFileChange}
            className="mt-2 block w-full cursor-pointer border border-ink/25 bg-paper px-3 py-2.5 text-[14px] text-ink file:mr-3 file:border-0 file:bg-ink file:px-3 file:py-1.5 file:text-[13px] file:font-medium file:text-paper hover:border-ink"
          />
          {fileName ? (
            <p className="mt-1.5 text-[12px] text-ink/50">已选文件：{fileName}</p>
          ) : null}
        </div>

        {parseError ? (
          <p
            role="alert"
            className="border-l-2 border-signal py-2 pl-3 text-[14px] leading-6 text-ink"
          >
            {parseError}
          </p>
        ) : null}

        {preview ? (
          <div className="space-y-4 border border-ink/20 bg-mist/40 p-4">
            <div>
              <p className="font-kai text-[13px] text-ink/55">校验通过 · 备份内容预览</p>
              <dl className="mt-2 grid grid-cols-2 gap-x-4 gap-y-1.5 text-[14px] leading-6">
                <div>
                  <dt className="inline text-ink/50">有效错题：</dt>
                  <dd className="inline font-semibold tabular-nums text-ink">
                    {preview.wrongQuestions.length} 条
                  </dd>
                </div>
                <div>
                  <dt className="inline text-ink/50">初筛已会：</dt>
                  <dd className="inline font-semibold tabular-nums text-ink">
                    {preview.screenedPassedIds.length} 道
                  </dd>
                </div>
                <div className="col-span-2">
                  <dt className="inline text-ink/50">导出时间：</dt>
                  <dd className="inline text-ink">{formatExportTime(preview.exportedAt)}</dd>
                </div>
              </dl>
              {preview.demoRecordCount > 0 ? (
                <p className="mt-1.5 text-[12px] text-ink/55">
                  其中包含 {preview.demoRecordCount} 条演示数据记录。
                </p>
              ) : null}
              {previewImageCount > 0 ? (
                <p className="mt-1.5 text-[12px] leading-5 text-ink/65">
                  其中包含 {previewImageCount} 条带原图的自有错题：JSON 备份仅保存题干文字与学习进度，原题图片保留在原设备浏览器中，跨设备导入后仍可正常变式复训。
                </p>
              ) : null}
              {preview.skippedWrongQuestions > 0 || preview.skippedPassedIds > 0 ? (
                <p className="mt-1.5 text-[12px] text-signal">
                  已自动忽略不可识别项：
                  {preview.skippedWrongQuestions > 0
                    ? `${preview.skippedWrongQuestions} 条异常错题`
                    : ''}
                  {preview.skippedWrongQuestions > 0 && preview.skippedPassedIds > 0 ? '、' : ''}
                  {preview.skippedPassedIds > 0
                    ? `${preview.skippedPassedIds} 个未知题号`
                    : ''}
                  。
                </p>
              ) : null}
            </div>

            <fieldset className="border-t border-ink/15 pt-3">
              <legend className="font-kai text-[13px] text-ink/60">导入方式</legend>
              <div className="mt-2 space-y-2">
                <label className="option-row flex cursor-pointer items-start gap-2.5 border border-ink/20 bg-paper p-3">
                  <input
                    type="radio"
                    name="backup-import-mode"
                    value="merge"
                    checked={mode === 'merge'}
                    onChange={() => setMode('merge')}
                    className="mt-1"
                  />
                  <span className="text-[14px] leading-6">
                    <span className="font-semibold text-ink">合并导入（推荐）</span>
                    <span className="block text-[12px] leading-5 text-ink/55">
                      保留当前浏览器中的 {records.length} 条记录；同 ID 记录保留更新时间较新的一份，初筛已会取并集。
                    </span>
                  </span>
                </label>

                <label className="option-row flex cursor-pointer items-start gap-2.5 border border-ink/20 bg-paper p-3">
                  <input
                    type="radio"
                    name="backup-import-mode"
                    value="replace"
                    checked={mode === 'replace'}
                    onChange={() => setMode('replace')}
                    className="mt-1"
                  />
                  <span className="text-[14px] leading-6">
                    <span className="font-semibold text-ink">覆盖导入</span>
                    <span className="block text-[12px] leading-5 text-ink/55">
                      清空当前浏览器中的 {records.length} 条错题与 {passedIds.length} 道初筛已会，完全按备份文件恢复。
                    </span>
                  </span>
                </label>
              </div>
            </fieldset>
          </div>
        ) : null}
      </div>
    </Modal>
  );
}
