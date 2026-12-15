import React, { useEffect, useRef, useState } from 'react';
import { Trash2 } from 'lucide-react';

export default function ResetDataDialog({ onClose, onConfirm, onExport }) {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const dialog = useRef(null);
  const cancel = useRef(null);
  useEffect(() => {
    const previous = document.activeElement;
    cancel.current?.focus();
    const overflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    return () => {
      document.body.style.overflow = overflow;
      previous?.focus();
    };
  }, []);
  const confirm = async () => {
    if (busy) return;
    setBusy(true);
    setError('');
    try {
      await onConfirm();
      onClose();
    } catch (error) {
      setError('Не удалось очистить данные: ' + error.message);
      setBusy(false);
    }
  };
  const keydown = (event) => {
    if (event.key === 'Escape') {
      event.preventDefault();
      if (!busy) onClose();
    }
    if (event.key === 'Tab') {
      const buttons = [
        ...dialog.current.querySelectorAll('button:not(:disabled)'),
      ];
      const first = buttons[0],
        last = buttons.at(-1);
      if (!first) {
        event.preventDefault();
        return;
      }
      if (event.shiftKey && document.activeElement === first) {
        event.preventDefault();
        last.focus();
      } else if (!event.shiftKey && document.activeElement === last) {
        event.preventDefault();
        first.focus();
      }
    }
  };
  return (
    <div
      className="modal-backdrop"
      onMouseDown={(event) => {
        if (!busy && event.target === event.currentTarget) onClose();
      }}
    >
      <div
        ref={dialog}
        className="modal reset-dialog"
        role="dialog"
        aria-modal="true"
        aria-labelledby="reset-title"
        aria-describedby="reset-description"
        aria-busy={busy}
        onKeyDown={keydown}
      >
        <div className="modal-head">
          <h3 id="reset-title">Очистить все данные?</h3>
        </div>
        <div className="modal-body">
          <p id="reset-description">
            Будут удалены счета, долги, операции, категории, курсы валют, записи
            для сверки, цели, задачи, тренировки, книги, занятия и заметки в
            этом приложении на текущем адресе.
          </p>
          <p>
            Тема оформления сохранится. Отменить очистку нельзя; восстановить
            записи можно из заранее скачанной резервной копии.
          </p>
          {error && (
            <p className="reset-error" role="alert">
              {error}
            </p>
          )}
          <button
            type="button"
            className="secondary-btn reset-export"
            disabled={busy}
            onClick={onExport}
          >
            Скачать резервную копию
          </button>
        </div>
        <div className="modal-foot">
          <button
            type="button"
            ref={cancel}
            className="secondary-btn"
            disabled={busy}
            onClick={onClose}
          >
            Отмена
          </button>
          <button
            type="button"
            className="danger-btn danger-btn--solid"
            disabled={busy}
            onClick={confirm}
          >
            <Trash2 size={16} aria-hidden="true" />
            {busy ? 'Очистка…' : 'Да, очистить данные'}
          </button>
        </div>
      </div>
    </div>
  );
}
