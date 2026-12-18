/**
 * 本地错题图片存储（IndexedDB 优先，不可用时安全降级为内存存储）：
 * 与 localStorage 严格隔离，避免高分辨率照片突破 5 MB 存储上限导致错题本无法保存。
 */
const DB_NAME = 're-solve-study-media';
const DB_VERSION = 1;
const STORE_NAME = 'images';

const memoryImages = new Map<string, Blob>();
let imageCounter = 0;

function generateImageId(): string {
  imageCounter += 1;
  return `img-${Date.now().toString(36)}-${imageCounter.toString(36)}`;
}

export function isIndexedDbAvailable(): boolean {
  return typeof indexedDB !== 'undefined' && indexedDB !== null;
}

function openMediaDb(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    const request = indexedDB.open(DB_NAME, DB_VERSION);
    request.onupgradeneeded = () => {
      const db = request.result;
      if (!db.objectStoreNames.contains(STORE_NAME)) {
        db.createObjectStore(STORE_NAME);
      }
    };
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error ?? new Error('无法打开本地图片数据库。'));
  });
}

export async function saveCustomImage(blob: Blob, forcedId?: string): Promise<string> {
  const id = forcedId ?? generateImageId();
  if (!isIndexedDbAvailable()) {
    memoryImages.set(id, blob);
    return id;
  }
  try {
    const db = await openMediaDb();
    await new Promise<void>((resolve, reject) => {
      const tx = db.transaction(STORE_NAME, 'readwrite');
      tx.objectStore(STORE_NAME).put(blob, id);
      tx.oncomplete = () => resolve();
      tx.onerror = () => reject(tx.error ?? new Error('保存错题图片失败。'));
    });
    db.close();
    return id;
  } catch {
    memoryImages.set(id, blob);
    return id;
  }
}

export async function loadCustomImageBlob(id: string): Promise<Blob | null> {
  if (!id) {
    return null;
  }
  const cached = memoryImages.get(id);
  if (cached) {
    return cached;
  }
  if (!isIndexedDbAvailable()) {
    return null;
  }
  try {
    const db = await openMediaDb();
    const blob = await new Promise<Blob | null>((resolve, reject) => {
      const tx = db.transaction(STORE_NAME, 'readonly');
      const req = tx.objectStore(STORE_NAME).get(id);
      req.onsuccess = () => {
        const result = req.result;
        resolve(result instanceof Blob ? result : null);
      };
      req.onerror = () => reject(req.error ?? new Error('读取错题图片失败。'));
    });
    db.close();
    return blob;
  } catch {
    return null;
  }
}

export async function deleteCustomImage(id: string): Promise<void> {
  memoryImages.delete(id);
  if (!isIndexedDbAvailable()) {
    return;
  }
  try {
    const db = await openMediaDb();
    await new Promise<void>((resolve, reject) => {
      const tx = db.transaction(STORE_NAME, 'readwrite');
      tx.objectStore(STORE_NAME).delete(id);
      tx.oncomplete = () => resolve();
      tx.onerror = () => reject(tx.error ?? new Error('删除错题图片失败。'));
    });
    db.close();
  } catch {
    // 忽略清理异常，不影响主流程
  }
}

export async function clearAllCustomImages(): Promise<void> {
  memoryImages.clear();
  if (!isIndexedDbAvailable()) {
    return;
  }
  try {
    const db = await openMediaDb();
    await new Promise<void>((resolve, reject) => {
      const tx = db.transaction(STORE_NAME, 'readwrite');
      tx.objectStore(STORE_NAME).clear();
      tx.oncomplete = () => resolve();
      tx.onerror = () => reject(tx.error ?? new Error('清空错题图片失败。'));
    });
    db.close();
  } catch {
    // 忽略清理异常，不影响主流程
  }
}

/** 收集错题记录中仍在引用的自定义图片 ID 集合。 */
export function collectReferencedImageIds(
  records: readonly { readonly customQuestion?: { readonly imageId?: string } }[],
): Set<string> {
  const ids = new Set<string>();
  for (const record of records) {
    const imageId = record.customQuestion?.imageId;
    if (imageId) {
      ids.add(imageId);
    }
  }
  return ids;
}

/**
 * 清理不再被任何错题引用的孤儿图片（用于覆盖导入备份或载入演示数据）：
 * 保留仍在 keepIds 中的图片，避免同设备覆盖恢复时误删有效原图。
 */
export async function pruneUnusedCustomImages(keepIds: ReadonlySet<string>): Promise<void> {
  for (const key of [...memoryImages.keys()]) {
    if (!keepIds.has(key)) {
      memoryImages.delete(key);
    }
  }
  if (!isIndexedDbAvailable()) {
    return;
  }
  try {
    const db = await openMediaDb();
    await new Promise<void>((resolve, reject) => {
      const tx = db.transaction(STORE_NAME, 'readwrite');
      const store = tx.objectStore(STORE_NAME);
      const keysReq = store.getAllKeys();
      keysReq.onsuccess = () => {
        for (const rawKey of keysReq.result) {
          const key = String(rawKey);
          if (!keepIds.has(key)) {
            store.delete(rawKey);
          }
        }
      };
      tx.oncomplete = () => resolve();
      tx.onerror = () => reject(tx.error ?? new Error('清理冗余错题图片失败。'));
    });
    db.close();
  } catch {
    // 忽略清理异常，不影响主流程
  }
}
