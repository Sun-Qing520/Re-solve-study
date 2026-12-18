import { useEffect, useState } from 'react';
import { loadCustomImageBlob } from '../lib/imageStore';
import { Modal } from './Modal';

interface CustomImagePreviewProps {
  readonly imageId: string;
  readonly alt?: string;
  readonly compact?: boolean;
  readonly zoomable?: boolean;
}

/**
 * 展示存放在 IndexedDB 中的自有错题原图：
 * 自动管理 ObjectURL 生命周期，支持点击放大看图；跨设备恢复缺图时给出清晰降级提示。
 */
export function CustomImagePreview({
  imageId,
  alt = '我录入的原题图片',
  compact = false,
  zoomable = true,
}: CustomImagePreviewProps) {
  const [url, setUrl] = useState<string | null>(null);
  const [status, setStatus] = useState<'loading' | 'ready' | 'missing'>('loading');
  const [zoomOpen, setZoomOpen] = useState(false);

  useEffect(() => {
    let active = true;
    let objectUrl: string | null = null;
    setStatus('loading');
    setUrl(null);

    loadCustomImageBlob(imageId)
      .then((blob) => {
        if (!active) {
          return;
        }
        if (!blob || typeof URL.createObjectURL !== 'function') {
          setStatus('missing');
          return;
        }
        objectUrl = URL.createObjectURL(blob);
        setUrl(objectUrl);
        setStatus('ready');
      })
      .catch(() => {
        if (active) {
          setStatus('missing');
        }
      });

    return () => {
      active = false;
      if (objectUrl && typeof URL.revokeObjectURL === 'function') {
        URL.revokeObjectURL(objectUrl);
      }
    };
  }, [imageId]);

  if (status === 'loading') {
    return (
      <p className="border border-ink/15 bg-mist/40 px-3 py-2 text-[12px] text-ink/50">
        正在加载原题图片…
      </p>
    );
  }

  if (status === 'missing' || !url) {
    return (
      <p className="border border-ink/15 bg-mist/40 px-3 py-2 text-[12px] leading-5 text-ink/55">
        原题图片仅保存在录入时的设备浏览器中，当前设备暂未找到该图（不影响变式复训与回测）。
      </p>
    );
  }

  return (
    <>
      <div className="space-y-1.5">
        <div
          className={`overflow-hidden border border-ink/20 bg-paper ${
            compact ? 'max-w-[18rem]' : 'max-w-full'
          }`}
        >
          <img
            src={url}
            alt={alt}
            className={`block w-full object-contain ${compact ? 'max-h-48' : 'max-h-80'}`}
          />
        </div>
        {zoomable ? (
          <button
            type="button"
            onClick={() => setZoomOpen(true)}
            className="inline-flex min-h-[36px] items-center text-[12px] text-ink/60 hover:text-ink"
          >
            <span className="note-underline">放大查看原图</span>
          </button>
        ) : null}
      </div>

      {zoomable ? (
        <Modal open={zoomOpen} title="原题图片" onClose={() => setZoomOpen(false)}>
          <img src={url} alt={alt} className="block max-h-[75vh] w-full object-contain" />
        </Modal>
      ) : null}
    </>
  );
}
