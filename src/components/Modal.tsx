import { useEffect, useId, useRef } from 'react';
import type { ReactNode, RefObject } from 'react';

interface ModalProps {
  readonly open: boolean;
  readonly title: string;
  readonly subtitle?: string;
  readonly onClose: () => void;
  readonly children: ReactNode;
  readonly footer?: ReactNode;
  readonly initialFocusRef?: RefObject<HTMLElement | null>;
  readonly wide?: boolean;
}

/**
 * 基于原生 dialog：自带 Esc 关闭、焦点回收与模态语义，
 * 这里额外保证关闭按钮可用、点击遮罩可关闭，并支持键盘导航。
 */
export function Modal({
  open,
  title,
  subtitle,
  onClose,
  children,
  footer,
  initialFocusRef,
  wide = false,
}: ModalProps) {
  const dialogRef = useRef<HTMLDialogElement>(null);
  const titleId = useId();

  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) {
      return;
    }
    if (open && !dialog.open) {
      dialog.showModal();
      if (initialFocusRef?.current) {
        initialFocusRef.current.focus();
      }
    }
    if (!open && dialog.open) {
      dialog.close();
    }
  }, [open, initialFocusRef]);

  return (
    <dialog
      ref={dialogRef}
      aria-labelledby={titleId}
      onCancel={(event) => {
        event.preventDefault();
        onClose();
      }}
      onClick={(event) => {
        if (event.target === dialogRef.current) {
          onClose();
        }
      }}
      className={`m-auto max-h-[85vh] ${
        wide ? 'w-[min(92vw,40rem)]' : 'w-[min(92vw,32rem)]'
      } overflow-y-auto border border-ink/20 bg-paper p-0 text-ink shadow-[0_24px_60px_rgb(0_0_0_/_0.18)]`}
    >
      <div className="flex items-start justify-between gap-3 border-b border-ink/15 px-5 py-4">
        <div className="min-w-0">
          <h3 id={titleId} className="text-lg font-semibold leading-7 text-ink">
            {title}
          </h3>
          {subtitle ? (
            <p className="mt-1 text-[13px] leading-5 text-ink/50">{subtitle}</p>
          ) : null}
        </div>
        <button
          type="button"
          onClick={onClose}
          className="-mr-2 min-h-[44px] shrink-0 px-2 text-[14px] text-ink/55 hover:text-ink"
        >
          <span className="note-underline">关闭</span>
        </button>
      </div>

      <div className="space-y-4 px-5 py-4">{children}</div>

      {footer ? (
        <div className="flex flex-wrap items-center justify-end gap-2 border-t border-ink/15 px-5 py-4">
          {footer}
        </div>
      ) : null}
    </dialog>
  );
}