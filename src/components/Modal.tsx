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
      className="m-auto max-h-[85vh] w-[min(92vw,30rem)] overflow-y-auto rounded-lg border border-slate-200 bg-white p-0 text-slate-900 shadow-xl"
    >
      <div className="px-4 py-3">
        <div className="flex items-start justify-between gap-3">
          <div className="min-w-0">
            <h3 id={titleId} className="text-sm font-semibold text-slate-900">
              {title}
            </h3>
            {subtitle ? (
              <p className="mt-1 text-xs leading-5 text-slate-500">{subtitle}</p>
            ) : null}
          </div>
          <button
            type="button"
            onClick={onClose}
            className="-mr-2 min-h-[44px] shrink-0 rounded-md px-3 text-sm text-slate-500 hover:bg-slate-100 hover:text-slate-900"
          >
            关闭
          </button>
        </div>

        <div className="mt-3 space-y-3">{children}</div>

        {footer ? (
          <div className="mt-4 flex flex-wrap items-center justify-end gap-2">{footer}</div>
        ) : null}
      </div>
    </dialog>
  );
}
