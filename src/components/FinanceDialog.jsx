import React, { useEffect, useId, useRef } from 'react';
import { createPortal } from 'react-dom';
import { X } from 'lucide-react';

// A portal keeps custom select menus above the dialog, without clipping.
export default function FinanceDialog({
  title,
  onClose,
  busy = false,
  children,
}) {
  const panel = useRef(null),
    close = useRef(null),
    titleId = useId();
  useEffect(() => {
    const previous = document.activeElement,
      overflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    const firstField = panel.current?.querySelector(
      'input[name="amount"],input[name="name"],input[name="balance"],input[inputmode="decimal"]',
    );
    (firstField || close.current)?.focus({ preventScroll: true });
    const background = [...document.getElementById('root').children];
    const inert = background.map((element) => element.inert);
    background.forEach((element) => {
      element.inert = true;
    });
    return () => {
      document.body.style.overflow = overflow;
      background.forEach((element, i) => {
        element.inert = inert[i];
      });
      if (previous?.isConnected) previous.focus({ preventScroll: true });
    };
  }, []);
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
          'button:not(:disabled),input:not(:disabled):not([type="hidden"]),textarea:not(:disabled),[tabindex="0"]',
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
      className="modal-backdrop finance-dialog-backdrop"
      onMouseDown={(e) => {
        if (e.target === e.currentTarget && !busy) onClose();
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
          <h2 id={titleId}>{title}</h2>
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
        <div className="finance-dialog-body">{children}</div>
      </div>
    </div>,
    document.body,
  );
}
