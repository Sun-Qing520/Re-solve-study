import { afterEach, describe, expect, it } from 'vitest';
import { computeScaledDimensions, MAX_IMAGE_INPUT_BYTES, validateImageFile } from './imageCompress';
import {
  clearAllCustomImages,
  collectReferencedImageIds,
  deleteCustomImage,
  loadCustomImageBlob,
  pruneUnusedCustomImages,
  saveCustomImage,
} from './imageStore';

function makeFile(name: string, type: string, size: number): File {
  const blob = new Blob([new Uint8Array(Math.min(size, 16))], { type });
  const file = new File([blob], name, { type });
  if (size > 16) {
    Object.defineProperty(file, 'size', { value: size });
  }
  return file;
}

describe('imageCompress 校验与尺寸计算', () => {
  it('校验合法与非法上传文件，拦截 SVG 与超大图片', () => {
    expect(validateImageFile(makeFile('q.jpg', 'image/jpeg', 1024))).toBeNull();
    expect(validateImageFile(makeFile('q.png', 'image/png', 2048))).toBeNull();
    expect(validateImageFile(makeFile('doc.pdf', 'application/pdf', 1024))).toContain('仅支持');
    expect(validateImageFile(makeFile('xss.svg', 'image/svg+xml', 512))).toContain('SVG');
    expect(validateImageFile(makeFile('empty.png', 'image/png', 0))).toContain('为空');
    expect(
      validateImageFile(makeFile('huge.jpg', 'image/jpeg', MAX_IMAGE_INPUT_BYTES + 1)),
    ).toContain('15 MB');
  });

  it('按最长边 1280px 等比缩放，小图不放大', () => {
    expect(computeScaledDimensions(800, 600)).toEqual({ width: 800, height: 600 });
    expect(computeScaledDimensions(2560, 1280)).toEqual({ width: 1280, height: 640 });
    expect(computeScaledDimensions(1000, 2000)).toEqual({ width: 640, height: 1280 });
  });
});

describe('imageStore 本地图片存储（无 IndexedDB 时自动安全降级）', () => {
  afterEach(async () => {
    await clearAllCustomImages();
  });

  it('支持写入、读取、删除与全部清空', async () => {
    const blob = new Blob(['test-image-bytes'], { type: 'image/webp' });
    const id = await saveCustomImage(blob);
    expect(id).toMatch(/^img-/);

    const loaded = await loadCustomImageBlob(id);
    expect(loaded).not.toBeNull();
    expect(loaded?.size).toBe(blob.size);

    await deleteCustomImage(id);
    expect(await loadCustomImageBlob(id)).toBeNull();
  });

  it('pruneUnusedCustomImages 仅删除未被引用的孤儿图片并保留仍被引用的图片', async () => {
    const keepId = await saveCustomImage(new Blob(['keep'], { type: 'image/webp' }));
    const orphanId = await saveCustomImage(new Blob(['orphan'], { type: 'image/webp' }));

    const referenced = collectReferencedImageIds([
      { customQuestion: { imageId: keepId } },
      { customQuestion: {} },
      {},
    ]);
    expect([...referenced]).toEqual([keepId]);

    await pruneUnusedCustomImages(referenced);
    expect(await loadCustomImageBlob(keepId)).not.toBeNull();
    expect(await loadCustomImageBlob(orphanId)).toBeNull();
  });
});
