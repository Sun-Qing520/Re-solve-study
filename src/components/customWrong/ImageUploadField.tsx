import type { ChangeEvent, DragEvent, RefObject } from 'react';
import { CustomImagePreview } from '../CustomImagePreview';

export interface PendingImage {
  readonly blob: Blob;
  readonly previewUrl: string;
  readonly fileName: string;
  readonly sizeKb: number;
}

interface ImageUploadFieldProps {
  readonly pendingImage: PendingImage | null;
  readonly retainedImageId: string | null;
  readonly isDragActive: boolean;
  readonly imageProcessing: boolean;
  readonly fileInputRef: RefObject<HTMLInputElement | null>;
  readonly handleFileChange: (event: ChangeEvent<HTMLInputElement>) => void;
  readonly handleDragOver: (event: DragEvent<HTMLElement>) => void;
  readonly handleDragLeave: (event: DragEvent<HTMLElement>) => void;
  readonly handleDrop: (event: DragEvent<HTMLElement>) => void;
  readonly removeImage: () => void;
}

/** 原题图片上传区：支持选图、拖拽替换，以及待保存 / 已保存两种预览状态。 */
export function ImageUploadField({
  pendingImage,
  retainedImageId,
  isDragActive,
  imageProcessing,
  fileInputRef,
  handleFileChange,
  handleDragOver,
  handleDragLeave,
  handleDrop,
  removeImage,
}: ImageUploadFieldProps) {
  return (
    <div
      onDragOver={handleDragOver}
      onDragLeave={handleDragLeave}
      onDrop={handleDrop}
    >
      <div className="flex flex-wrap items-center justify-between gap-2">
        <span className="text-[14px] font-medium text-ink">原题照片 / 截图（可选）</span>
        <span className="text-[12px] text-ink/45">
          支持选图、拖拽或 Ctrl+V 粘贴截图 · 本地压缩存 IndexedDB
        </span>
      </div>
      <input
        ref={fileInputRef}
        type="file"
        accept="image/jpeg,image/png,image/webp,image/gif"
        onChange={handleFileChange}
        className="sr-only"
        aria-label="上传原题图片"
      />
      {pendingImage ? (
        <div
          className={`mt-1.5 space-y-2 border p-3 transition-colors ${
            isDragActive ? 'border-ink bg-mark/40' : 'border-ink/20 bg-mist/40'
          }`}
        >
          {pendingImage.previewUrl ? (
            <img
              src={pendingImage.previewUrl}
              alt="待保存的原题图片预览"
              className="block max-h-44 w-full border border-ink/15 bg-paper object-contain"
            />
          ) : null}
          <div className="flex flex-wrap items-center justify-between gap-2 text-[12px] text-ink/60">
            <span>
              {isDragActive
                ? '松开鼠标即可替换为新图片'
                : `${pendingImage.fileName}（已压缩至约 ${pendingImage.sizeKb} KB）`}
            </span>
            <div className="flex items-center gap-3">
              <button
                type="button"
                onClick={() => fileInputRef.current?.click()}
                className="text-ink hover:underline"
              >
                更换图片
              </button>
              <button
                type="button"
                onClick={removeImage}
                className="text-signal hover:underline"
              >
                移除图片
              </button>
            </div>
          </div>
        </div>
      ) : retainedImageId ? (
        <div
          className={`mt-1.5 space-y-2 border p-3 transition-colors ${
            isDragActive ? 'border-ink bg-mark/40' : 'border-ink/20 bg-mist/40'
          }`}
        >
          <CustomImagePreview imageId={retainedImageId} compact zoomable={false} />
          <div className="flex flex-wrap items-center justify-between gap-2 text-[12px] text-ink/60">
            <span>
              {isDragActive ? '松开鼠标即可替换为新图片' : '当前已保存的原题图片'}
            </span>
            <div className="flex items-center gap-3">
              <button
                type="button"
                onClick={() => fileInputRef.current?.click()}
                className="text-ink hover:underline"
              >
                更换图片
              </button>
              <button
                type="button"
                onClick={removeImage}
                className="text-signal hover:underline"
              >
                移除图片
              </button>
            </div>
          </div>
        </div>
      ) : (
        <button
          type="button"
          disabled={imageProcessing}
          onClick={() => fileInputRef.current?.click()}
          className={`mt-1.5 flex min-h-[48px] w-full items-center justify-center border border-dashed px-4 py-2.5 text-[14px] transition-colors disabled:cursor-wait ${
            isDragActive
              ? 'border-ink bg-mark/50 font-medium text-ink'
              : 'border-ink/35 bg-mist/30 text-ink/75 hover:border-ink hover:bg-mist/60 hover:text-ink'
          }`}
        >
          {imageProcessing
            ? '正在压缩图片…'
            : isDragActive
              ? '松开鼠标即可上传原题图片'
              : '选择、拖拽或拍摄原题图片（也可直接 Ctrl+V 粘贴截图）'}
        </button>
      )}
    </div>
  );
}
