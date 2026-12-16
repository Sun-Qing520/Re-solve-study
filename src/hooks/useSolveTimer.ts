import { useEffect, useState } from 'react';

/**
 * 轻量单题正向计时器：
 * - resetKey 变化时自动归零（切题、换变式）；
 * - 仅在 active 为 true 且页面可见时递增，切后台或提交后自动暂停。
 */
export function useSolveTimer(resetKey: string, active: boolean): number {
  const [elapsedSec, setElapsedSec] = useState(0);

  useEffect(() => {
    setElapsedSec(0);
  }, [resetKey]);

  useEffect(() => {
    if (!active) {
      return;
    }
    const timer = window.setInterval(() => {
      if (document.visibilityState === 'visible') {
        setElapsedSec((prev) => (prev < 3600 ? prev + 1 : prev));
      }
    }, 1000);
    return () => {
      window.clearInterval(timer);
    };
  }, [active, resetKey]);

  return elapsedSec;
}
