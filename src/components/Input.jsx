import React, {
  forwardRef,
  useId,
  useState,
  useRef,
  useLayoutEffect,
  useEffect,
} from 'react';
import { decimalError } from './decimal.js';

// Native input semantics with one decimal contract and field-local feedback.
const Input = forwardRef(function Input(
  {
    className = '',
    type = 'text',
    decimal,
    minValue,
    maxValue,
    onChange,
    onBlur,
    onInvalid,
    ...props
  },
  ref,
) {
  const uid = useId();
  const [error, E] = useState('');
  const node = useRef(null);
  useLayoutEffect(() => {
    if (!node.current || !decimal) return;
    const message = node.current.value
      ? decimalError(node.current.value, decimal, {
          min: minValue,
          max: maxValue,
        })
      : '';
    node.current.setCustomValidity(message);
    E((old) => (old ? message : ''));
  }, [props.value, decimal, minValue, maxValue]);
  useEffect(() => {
    const form = node.current?.form;
    const reset = () => {
      node.current?.setCustomValidity('');
      E('');
    };
    form?.addEventListener('reset', reset);
    return () => form?.removeEventListener('reset', reset);
  }, []);
  const check = (node) => {
    const message =
      decimal && node.value
        ? decimalError(node.value, decimal, { min: minValue, max: maxValue })
        : node.validity.valueMissing
          ? 'Заполните это поле.'
          : node.validity.rangeUnderflow || node.validity.rangeOverflow
            ? `Допустимое значение: от ${node.min || '−∞'} до ${node.max || '∞'}.`
            : node.validity.stepMismatch
              ? 'Введите целое число.'
              : node.validity.badInput ||
                  node.validity.typeMismatch ||
                  node.validity.patternMismatch
                ? 'Проверьте формат значения.'
                : '';
    node.setCustomValidity(message);
    E(message);
    return message;
  };
  return (
    <>
      <input
        {...props}
        ref={(el) => {
          node.current = el;
          if (typeof ref === 'function') ref(el);
          else if (ref) ref.current = el;
        }}
        type={type}
        className={`ui-input ${className}`}
        inputMode={decimal ? 'decimal' : props.inputMode}
        aria-invalid={error ? true : undefined}
        aria-describedby={
          [props['aria-describedby'], error ? uid : '']
            .filter(Boolean)
            .join(' ') || undefined
        }
        onChange={(e) => {
          e.target.setCustomValidity(
            decimal && e.target.value
              ? decimalError(e.target.value, decimal, {
                  min: minValue,
                  max: maxValue,
                })
              : '',
          );
          E('');
          onChange?.(e);
        }}
        onBlur={(e) => {
          if (decimal && e.target.value) check(e.target);
          onBlur?.(e);
        }}
        onInvalid={(e) => {
          {
            for (
              let parent = e.target.parentElement;
              parent;
              parent = parent.parentElement
            )
              if (parent.tagName === 'DETAILS') parent.open = true;
            check(e.target);
            e.preventDefault();
            if (e.target.form?.querySelector(':invalid') === e.target)
              e.target.focus();
          }
          onInvalid?.(e);
        }}
      />
      {error && (
        <small id={uid} className="field-error" role="alert">
          {error}
        </small>
      )}
    </>
  );
});
// Keep validation feedback in the description, outside the label's name.
export function InputField({ label, id, ...props }) {
  const generatedId = useId();
  const fieldId = id ?? generatedId;
  return (
    <div className="field">
      <label htmlFor={fieldId}>{label}</label>
      <Input id={fieldId} {...props} />
    </div>
  );
}

export default Input;
