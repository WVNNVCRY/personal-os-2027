import React, { useEffect, useId, useRef } from 'react';
import { createPortal } from 'react-dom';
import { X, ArrowLeft } from 'lucide-react';

// A portal keeps custom select menus above the dialog, without clipping.
export default function FinanceDialog({
  title,
  onClose,
  returnFocus,
  onBack,
  viewKey,
  busy = false,
  children,
}) {
  const backdrop = useRef(null),
    panel = useRef(null),
    close = useRef(null),
    body = useRef(null),
    titleId = useId(),
    restoreFocus = useRef(returnFocus);
  restoreFocus.current = returnFocus;
  useEffect(() => {
    const previous = document.activeElement,
      overflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    const firstField = panel.current?.querySelector(
      'input[name="amount"],input[name="name"],input[name="balance"],input[inputmode="decimal"]',
    );
    (firstField || close.current)?.focus({ preventScroll: true });
    const background = [
      ...document.getElementById('root').children,
      ...[...document.querySelectorAll('.finance-dialog-backdrop')].filter(
        (el) => el !== backdrop.current && !el.contains(backdrop.current),
      ),
    ];
    const inert = background.map((element) => element.inert);
    background.forEach((element) => {
      element.inert = true;
    });
    return () => {
      document.body.style.overflow = overflow;
      background.forEach((element, i) => {
        element.inert = inert[i];
      });
      const target =
        restoreFocus.current?.() ||
        (previous?.isConnected
          ? previous
          : document.querySelector('.account-row-open') ||
            document.querySelector('.accounts-toolbar input'));
      target?.focus({ preventScroll: true });
    };
  }, []);
  useEffect(() => {
    if (body.current) body.current.scrollTop = 0;
    const firstField = body.current?.querySelector(
      'input[name="amount"],input[name="name"],input[name="balance"],input[inputmode="decimal"]',
    );
    (firstField || close.current)?.focus({ preventScroll: true });
  }, [viewKey]);
  const keydown = (e) => {
    if (e.defaultPrevented) return;
    if (e.key === 'Escape') {
      e.preventDefault();
      e.stopPropagation();
      if (!busy) onClose();
    }
    if (e.key === 'Tab') {
      const focusable = [
        ...panel.current.querySelectorAll(
          'button:not(:disabled),input:not(:disabled):not([type="hidden"]),textarea:not(:disabled),summary,a[href],select:not(:disabled),[tabindex="0"]',
        ),
      ].filter((el) => el.getClientRects().length && el.tabIndex >= 0);
      const first = focusable[0],
        last = focusable.at(-1);
      if (!first) {
        e.preventDefault();
        return;
      }
      if (e.shiftKey && document.activeElement === first) {
        e.preventDefault();
        last.focus();
      } else if (!e.shiftKey && document.activeElement === last) {
        e.preventDefault();
        first.focus();
      }
    }
  };
  return createPortal(
    <div
      ref={backdrop}
      className="modal-backdrop finance-dialog-backdrop"
      onMouseDown={(e) => {
        if (e.target === e.currentTarget && !busy) {
          e.preventDefault();
          onClose();
        }
      }}
    >
      <div
        ref={panel}
        className="modal finance-dialog"
        role="dialog"
        aria-modal="true"
        aria-labelledby={titleId}
        aria-busy={busy}
        onKeyDown={keydown}
      >
        <div className="modal-head">
          <div className="finance-dialog-title">
            {onBack && (
              <button
                type="button"
                className="text-btn account-back"
                disabled={busy}
                onClick={onBack}
              >
                <ArrowLeft size={16} />
                Назад
              </button>
            )}
            <h2 id={titleId}>{title}</h2>
          </div>
          <button
            ref={close}
            type="button"
            className="text-btn"
            aria-label="Закрыть окно"
            disabled={busy}
            onClick={onClose}
          >
            <X size={20} />
          </button>
        </div>
        <div ref={body} className="finance-dialog-body">
          {children}
        </div>
      </div>
    </div>,
    document.body,
  );
}
