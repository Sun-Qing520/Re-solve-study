import { usePwa } from '../hooks/usePwa';

/**
 * 轻量 PWA 状态条与桌面安装入口：
 * 仅在工作台外壳中显示，不打扰专注做题页（/screen 与 /practice）。
 */
export function PwaControls() {
  const { isOffline, canInstall, needRefresh, promptInstall, applyUpdate } = usePwa();

  if (!isOffline && !canInstall && !needRefresh) {
    return null;
  }

  return (
    <div className="space-y-2 border-t border-ink/10 px-4 py-3 text-[12px] leading-5 sm:px-6 lg:px-6">
      {needRefresh ? (
        <div
          role="status"
          className="flex flex-wrap items-center justify-between gap-2 border-l-2 border-ink bg-mark/50 py-1.5 pl-2.5 pr-2 text-ink"
        >
          <span>发现新版本</span>
          <button
            type="button"
            onClick={applyUpdate}
            className="min-h-[32px] font-medium text-ink"
          >
            <span className="note-underline">立即更新</span>
          </button>
        </div>
      ) : null}

      {isOffline ? (
        <p role="status" className="text-ink/65">
          当前离线：已缓存内容与本地错题均可正常使用。
        </p>
      ) : null}

      {canInstall ? (
        <button
          type="button"
          onClick={() => {
            void promptInstall();
          }}
          className="inline-flex min-h-[40px] w-full items-center justify-center border border-ink/30 bg-paper px-3 text-[13px] font-medium text-ink hover:border-ink hover:bg-mist"
        >
          安装到桌面（离线可用）
        </button>
      ) : null}
    </div>
  );
}
