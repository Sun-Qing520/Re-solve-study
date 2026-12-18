import { useEffect, useLayoutEffect, useRef } from 'react';
import { resolveSolveShortcut, type SolveShortcutAction } from '../lib/solveShortcuts';

/**
 * 在专注做题页绑定键盘快捷键：
 * 存在打开中的原生模态弹窗（dialog[open]）时自动让出键盘控制权，避免与弹窗交互冲突。
 */
export function useSolveShortcuts(
  onAction: (action: SolveShortcutAction) => void,
  enabled = true,
): void {
  const handlerRef = useRef(onAction);
  useLayoutEffect(() => {
    handlerRef.current = onAction;
  });

  useEffect(() => {
    if (!enabled) {
      return;
    }
    const onKeyDown = (event: KeyboardEvent) => {
      if (document.querySelector('dialog[open]')) {
        return;
      }
      const target = event.target as HTMLElement | null;
      const action = resolveSolveShortcut({
        key: event.key,
        ctrlKey: event.ctrlKey,
        metaKey: event.metaKey,
        altKey: event.altKey,
        repeat: event.repeat,
        targetTagName: target?.tagName,
        targetInputType:
          target instanceof HTMLInputElement ? target.type : undefined,
        targetIsContentEditable: target?.isContentEditable,
      });
      if (!action) {
        return;
      }
      // 避免 Enter 在聚焦按钮上触发二次点击
      if (action.type === 'submit_or_next' && target?.tagName === 'BUTTON') {
        return;
      }
      if (action.type === 'submit_or_next' && target?.tagName === 'A') {
        return;
      }
      event.preventDefault();
      handlerRef.current(action);
    };

    window.addEventListener('keydown', onKeyDown);
    return () => {
      window.removeEventListener('keydown', onKeyDown);
    };
  }, [enabled]);
}
