import { useCallback, useEffect, useRef, useState } from 'react';

interface BeforeInstallPromptEvent extends Event {
  readonly platforms: readonly string[];
  prompt(): Promise<void>;
  readonly userChoice: Promise<{ readonly outcome: 'accepted' | 'dismissed' }>;
}

export interface PwaState {
  readonly isOffline: boolean;
  readonly canInstall: boolean;
  readonly needRefresh: boolean;
  readonly promptInstall: () => Promise<void>;
  readonly applyUpdate: () => void;
}

function isStandaloneMode(): boolean {
  if (typeof window === 'undefined') {
    return false;
  }
  const mq = window.matchMedia?.('(display-mode: standalone)');
  const iosStandalone = (window.navigator as { standalone?: boolean }).standalone === true;
  return Boolean(mq?.matches || iosStandalone);
}

/**
 * PWA 客户端生命周期管理：
 * - 生产环境自动注册相对路径 ./sw.js，兼容根路径与 GitHub Pages 子路径；
 * - 捕获 beforeinstallprompt，提供一键「安装到桌面/主屏幕」；
 * - 监听新版本 waiting worker，支持一键平滑刷新生效；
 * - 监听网络通断，离线时展示温和提示。
 */
export function usePwa(): PwaState {
  const [isOffline, setIsOffline] = useState<boolean>(() =>
    typeof navigator !== 'undefined' ? !navigator.onLine : false,
  );
  const [canInstall, setCanInstall] = useState(false);
  const [needRefresh, setNeedRefresh] = useState(false);
  const installEventRef = useRef<BeforeInstallPromptEvent | null>(null);
  const waitingWorkerRef = useRef<ServiceWorker | null>(null);
  const refreshingRef = useRef(false);

  useEffect(() => {
    const onOnline = () => setIsOffline(false);
    const onOffline = () => setIsOffline(true);
    window.addEventListener('online', onOnline);
    window.addEventListener('offline', onOffline);

    const onBeforeInstallPrompt = (event: Event) => {
      if (isStandaloneMode()) {
        return;
      }
      event.preventDefault();
      installEventRef.current = event as BeforeInstallPromptEvent;
      setCanInstall(true);
    };

    const onAppInstalled = () => {
      installEventRef.current = null;
      setCanInstall(false);
    };

    window.addEventListener('beforeinstallprompt', onBeforeInstallPrompt);
    window.addEventListener('appinstalled', onAppInstalled);

    let cleanupController: (() => void) | undefined;

    if (import.meta.env.PROD && 'serviceWorker' in navigator) {
      const onControllerChange = () => {
        if (refreshingRef.current) {
          return;
        }
        refreshingRef.current = true;
        window.location.reload();
      };
      navigator.serviceWorker.addEventListener('controllerchange', onControllerChange);
      cleanupController = () =>
        navigator.serviceWorker.removeEventListener('controllerchange', onControllerChange);

      navigator.serviceWorker
        .register('./sw.js', { scope: './' })
        .then((registration) => {
          if (registration.waiting) {
            waitingWorkerRef.current = registration.waiting;
            setNeedRefresh(true);
          }
          registration.addEventListener('updatefound', () => {
            const installing = registration.installing;
            if (!installing) {
              return;
            }
            installing.addEventListener('statechange', () => {
              if (
                installing.state === 'installed' &&
                navigator.serviceWorker.controller
              ) {
                waitingWorkerRef.current = installing;
                setNeedRefresh(true);
              }
            });
          });
        })
        .catch(() => {
          // 某些受限隐私窗口禁用 SW 时静默降级，不影响核心做题功能。
        });
    }

    return () => {
      window.removeEventListener('online', onOnline);
      window.removeEventListener('offline', onOffline);
      window.removeEventListener('beforeinstallprompt', onBeforeInstallPrompt);
      window.removeEventListener('appinstalled', onAppInstalled);
      cleanupController?.();
    };
  }, []);

  const promptInstall = useCallback(async () => {
    const promptEvent = installEventRef.current;
    if (!promptEvent) {
      return;
    }
    await promptEvent.prompt();
    const choice = await promptEvent.userChoice;
    if (choice.outcome === 'accepted') {
      installEventRef.current = null;
      setCanInstall(false);
    }
  }, []);

  const applyUpdate = useCallback(() => {
    const worker = waitingWorkerRef.current;
    if (!worker) {
      window.location.reload();
      return;
    }
    worker.postMessage({ type: 'SKIP_WAITING' });
  }, []);

  return {
    isOffline,
    canInstall,
    needRefresh,
    promptInstall,
    applyUpdate,
  };
}
