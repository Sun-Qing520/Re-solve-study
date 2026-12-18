export const MAX_IMAGE_INPUT_BYTES = 15 * 1024 * 1024;
export const MAX_IMAGE_DIMENSION = 1280;
export const COMPRESSED_IMAGE_QUALITY = 0.78;

export interface CompressedImageResult {
  readonly blob: Blob;
  readonly width: number;
  readonly height: number;
}

/** 校验用户上传的错题图片：仅允许常见图片类型，且原始体积不超过 15 MB。 */
export function validateImageFile(file: File): string | null {
  if (!file.type || !file.type.startsWith('image/')) {
    return '仅支持常见图片格式（JPG、PNG、WebP 等），请重新选择图片。';
  }
  if (file.type === 'image/svg+xml') {
    return '出于安全原因不支持 SVG 图片，请上传照片或截图（JPG / PNG / WebP）。';
  }
  if (file.size <= 0) {
    return '所选图片文件内容为空，请重新选择。';
  }
  if (file.size > MAX_IMAGE_INPUT_BYTES) {
    return '单张图片不能超过 15 MB，请裁剪后再上传。';
  }
  return null;
}

export function computeScaledDimensions(
  width: number,
  height: number,
  maxDimension: number = MAX_IMAGE_DIMENSION,
): { readonly width: number; readonly height: number } {
  if (width <= 0 || height <= 0) {
    return { width: 0, height: 0 };
  }
  const longest = Math.max(width, height);
  if (longest <= maxDimension) {
    return { width: Math.round(width), height: Math.round(height) };
  }
  const ratio = maxDimension / longest;
  return {
    width: Math.max(1, Math.round(width * ratio)),
    height: Math.max(1, Math.round(height * ratio)),
  };
}

function loadHtmlImage(file: File): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const url = URL.createObjectURL(file);
    const img = new Image();
    img.onload = () => {
      URL.revokeObjectURL(url);
      resolve(img);
    };
    img.onerror = () => {
      URL.revokeObjectURL(url);
      reject(new Error('图片解码失败，请确认文件未损坏。'));
    };
    img.src = url;
  });
}

function canvasToBlob(canvas: HTMLCanvasElement, mimeType: string, quality: number): Promise<Blob | null> {
  return new Promise((resolve) => {
    if (typeof canvas.toBlob !== 'function') {
      resolve(null);
      return;
    }
    canvas.toBlob((blob) => resolve(blob), mimeType, quality);
  });
}

/**
 * 客户端压缩错题图片：将长边缩放到 1280px 以内并优先转为 WebP（降级 JPEG）。
 * 若运行环境无 Canvas 2D 支持（如无头测试环境），安全回退原文件而不崩溃。
 */
export async function compressQuestionImage(file: File): Promise<CompressedImageResult> {
  const error = validateImageFile(file);
  if (error) {
    throw new Error(error);
  }
  if (typeof document === 'undefined' || typeof URL.createObjectURL !== 'function') {
    return { blob: file, width: 0, height: 0 };
  }

  let canvas: HTMLCanvasElement;
  let ctx: CanvasRenderingContext2D | null;
  try {
    canvas = document.createElement('canvas');
    ctx = canvas.getContext('2d');
  } catch {
    return { blob: file, width: 0, height: 0 };
  }
  if (!ctx) {
    return { blob: file, width: 0, height: 0 };
  }

  let source: CanvasImageSource;
  let origWidth: number;
  let origHeight: number;
  let cleanupBitmap: (() => void) | null = null;

  if (typeof createImageBitmap === 'function') {
    const bitmap = await createImageBitmap(file);
    source = bitmap;
    origWidth = bitmap.width;
    origHeight = bitmap.height;
    cleanupBitmap = () => bitmap.close();
  } else {
    const img = await loadHtmlImage(file);
    source = img;
    origWidth = img.naturalWidth || img.width;
    origHeight = img.naturalHeight || img.height;
  }

  try {
    const scaled = computeScaledDimensions(origWidth, origHeight);
    canvas.width = scaled.width;
    canvas.height = scaled.height;
    ctx.drawImage(source, 0, 0, scaled.width, scaled.height);

    const webp = await canvasToBlob(canvas, 'image/webp', COMPRESSED_IMAGE_QUALITY);
    if (webp && webp.size > 0 && webp.type === 'image/webp') {
      return { blob: webp, width: scaled.width, height: scaled.height };
    }
    const jpeg = await canvasToBlob(canvas, 'image/jpeg', COMPRESSED_IMAGE_QUALITY);
    if (jpeg && jpeg.size > 0) {
      return { blob: jpeg, width: scaled.width, height: scaled.height };
    }
    return { blob: file, width: scaled.width, height: scaled.height };
  } finally {
    cleanupBitmap?.();
  }
}
