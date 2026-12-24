import React, { useEffect, useLayoutEffect, useId, useRef } from 'react';
import { createPortal } from 'react-dom';
import { X, ArrowLeft } from 'lucide-react';

// A shared stack restores the page only after the last dialog closes, even
// when React overlaps cleanup/mount or a guide opens above another form.
const dialogStack = [];
let backgroundState = [],
  bodyOverflow = '';
function registerDialog(element) {
  if (!dialogStack.length) {
    bodyOverflow = document.body.style.overflow;
    backgroundState = [...document.getElementById('root').children].map(
      (el) => [el, el.inert],
    );
  }
  const entry = { element, inert: element.inert };
  dialogStack.push(entry);
  const sync = () => {
    document.body.style.overflow = 'hidden';
    backgroundState.forEach(([el]) => {
      el.inert = true;
    });
    dialogStack.forEach((item, index) => {
      item.element.inert = index !== dialogStack.length - 1;
    });
  };
  sync();
  return () => {
    const wasTop = dialogStack.at(-1) === entry;
    const index = dialogStack.indexOf(entry);
    if (index >= 0) dialogStack.splice(index, 1);
    element.inert = entry.inert;
    if (dialogStack.length) sync();
    else {
      document.body.style.overflow = bodyOverflow;
      backgroundState.forEach(([el, inert]) => {
        el.inert = inert;
      });
      backgroundState = [];
    }
    return wasTop;
  };
}

// A portal keeps custom select menus above the dialog, without clipping.
export default function FinanceDialog({
  title,
  onClose,
  returnFocus,
  onBack,
  viewKey,
  busy = false,
  className = '',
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
    const previous = document.activeElement;
    const release = registerDialog(backdrop.current);
    const firstField = panel.current?.querySelector(
      'input[name="amount"],input[name="name"],input[name="balance"],input[inputmode="decimal"],.sport-form input[name="title"]',
    );
    (firstField || close.current)?.focus({ preventScroll: true });
    return () => {
      if (!release()) return;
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
      'input[name="amount"],input[name="name"],input[name="balance"],input[inputmode="decimal"],.sport-form input[name="title"]',
    );
    (firstField || close.current)?.focus({ preventScroll: true });
  }, [viewKey]);
  useLayoutEffect(() => {
    // Disabling a submit button can move focus to body. Restore it after a
    // failed save so keyboard commands still reach the active modal.
    if (
      !busy &&
      dialogStack.at(-1)?.element === backdrop.current &&
      !panel.current?.contains(document.activeElement)
    ) {
      (
        panel.current?.querySelector(
          'input:not(:disabled):not([type="hidden"])',
        ) || close.current
      )?.focus({ preventScroll: true });
    }
  }, [busy]);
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
        className={`modal finance-dialog ${className}`}
        role="dialog"
        aria-modal="true"
        aria-labelledby={titleId}
        aria-busy={busy}
        onKeyDown={keydown}
        onPointerDownCapture={(e) => {
          // Finish summary clicks before blur feedback can move the disclosure.
          if (e.button === 0 && e.target.closest('summary')) e.preventDefault();
        }}
        onClickCapture={(e) => {
          e.target.closest('summary')?.focus({ preventScroll: true });
        }}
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
