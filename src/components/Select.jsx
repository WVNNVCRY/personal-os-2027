import React, {
  Children,
  useEffect,
  useId,
  useLayoutEffect,
  useRef,
  useState,
} from 'react';
import { createPortal } from 'react-dom';
import { Check, ChevronDown } from 'lucide-react';

const text = (node) =>
  typeof node === 'string' || typeof node === 'number'
    ? String(node)
    : Children.toArray(node?.props?.children).map(text).join('');

// The native select only participates in FormData, reset and browser validation.
// The visible, keyboard-accessible control and its portal are entirely custom.
export default function Select({
  children,
  value,
  defaultValue,
  onChange,
  name,
  required,
  disabled,
  className = '',
  id,
  ...aria
}) {
  const options = Children.toArray(children)
    .filter(React.isValidElement)
    .map((child) => ({
      value: String(child.props.value ?? text(child)),
      label: text(child),
      disabled: !!child.props.disabled,
    }));
  const initial = String(defaultValue ?? options[0]?.value ?? '');
  const [internal, setInternal] = useState(initial);
  const current = value === undefined ? internal : String(value);
  const selected = options.findIndex((option) => option.value === current);
  const [open, setOpen] = useState(false);
  const [invalid, Invalid] = useState(false);
  const [active, setActive] = useState(0);
  const [position, setPosition] = useState(null);
  const trigger = useRef(null),
    native = useRef(null),
    menu = useRef(null),
    search = useRef({ text: '', time: 0 });
  const uid = useId();
  const listId = `select-${uid}`;
  useEffect(() => {
    const form = native.current?.form;
    const reset = () => {
      setInternal(initial);
      Invalid(false);
      setOpen(false);
    };
    form?.addEventListener('reset', reset);
    return () => form?.removeEventListener('reset', reset);
  }, [initial]);
  useLayoutEffect(() => {
    if (!open) return;
    const locate = () => {
      const rect = trigger.current.getBoundingClientRect();
      const below = window.innerHeight - rect.bottom - 16;
      const above = rect.top - 16;
      const flip = below < 220 && above > below;
      const maxHeight = Math.max(80, Math.min(300, flip ? above : below));
      const width = Math.min(Math.max(rect.width, 260), window.innerWidth - 24);
      setPosition({
        left: Math.max(12, Math.min(rect.left, window.innerWidth - width - 12)),
        width,
        maxHeight,
        ...(flip
          ? { bottom: window.innerHeight - rect.top + 6 }
          : { top: rect.bottom + 6 }),
      });
    };
    locate();
    const outside = (event) => {
      if (
        !trigger.current?.contains(event.target) &&
        !menu.current?.contains(event.target)
      )
        setOpen(false);
    };
    document.addEventListener('pointerdown', outside, true);
    window.addEventListener('resize', locate);
    window.addEventListener('scroll', locate, true);
    return () => {
      document.removeEventListener('pointerdown', outside, true);
      window.removeEventListener('resize', locate);
      window.removeEventListener('scroll', locate, true);
    };
  }, [open]);
  useEffect(() => {
    if (open)
      menu.current
        ?.querySelector(`[data-index="${active}"]`)
        ?.scrollIntoView({ block: 'nearest' });
  }, [active, open]);
  const choose = (index) => {
    Invalid(false);
    const option = options[index];
    if (!option || option.disabled) return;
    if (value === undefined) setInternal(option.value);
    onChange?.({
      target: { name, value: option.value },
      currentTarget: { name, value: option.value },
    });
    setOpen(false);
    trigger.current?.focus({ preventScroll: true });
  };
  const show = () => {
    setActive(Math.max(0, selected));
    setOpen(true);
  };
  const move = (direction) => {
    let next = active;
    for (let i = 0; i < options.length; i++) {
      next = (next + direction + options.length) % options.length;
      if (!options[next].disabled) {
        setActive(next);
        break;
      }
    }
  };
  const keydown = (event) => {
    if (['ArrowDown', 'ArrowUp', 'Enter', ' '].includes(event.key)) {
      event.preventDefault();
      if (!open) show();
      else if (event.key === 'ArrowDown') move(1);
      else if (event.key === 'ArrowUp') move(-1);
      else choose(active);
    } else if (event.key === 'Escape') {
      if (open) {
        event.preventDefault();
        event.stopPropagation();
        setOpen(false);
      }
    } else if (event.key === 'Tab') setOpen(false);
    else if (event.key === 'Home' || event.key === 'End') {
      event.preventDefault();
      if (!open) show();
      const index =
        event.key === 'Home'
          ? options.findIndex((o) => !o.disabled)
          : options.findLastIndex((o) => !o.disabled);
      setActive(Math.max(0, index));
    } else if (
      event.key.length === 1 &&
      !event.ctrlKey &&
      !event.metaKey &&
      !event.altKey
    ) {
      event.preventDefault();
      const now = Date.now();
      search.current = {
        text:
          (now - search.current.time < 700 ? search.current.text : '') +
          event.key.toLocaleLowerCase('ru'),
        time: now,
      };
      const next = options.findIndex(
        (o) =>
          !o.disabled &&
          o.label.toLocaleLowerCase('ru').startsWith(search.current.text),
      );
      if (next >= 0) {
        if (!open) show();
        setActive(next);
      }
    }
  };
  return (
    <span className={`ui-select ${className}`}>
      <select
        ref={native}
        className="ui-select-native"
        aria-hidden="true"
        tabIndex={-1}
        name={name}
        value={current}
        required={required}
        disabled={disabled}
        onChange={(event) => {
          if (value === undefined) setInternal(event.target.value);
          onChange?.(event);
        }}
        onInvalid={(event) => {
          event.preventDefault();
          for (
            let parent = trigger.current?.parentElement;
            parent;
            parent = parent.parentElement
          )
            if (parent.tagName === 'DETAILS') parent.open = true;
          if (
            native.current?.form?.querySelector(':invalid') === native.current
          ) {
            Invalid(true);
            trigger.current?.focus();
            show();
          }
        }}
      >
        {children}
      </select>
      <button
        {...aria}
        id={id}
        ref={trigger}
        type="button"
        className="ui-select-trigger"
        title={options[selected]?.label}
        role="combobox"
        aria-haspopup="listbox"
        aria-expanded={open}
        aria-controls={open ? listId : undefined}
        aria-activedescendant={open ? `${listId}-${active}` : undefined}
        aria-required={required || undefined}
        aria-invalid={invalid || undefined}
        aria-describedby={
          invalid ? `${listId}-error` : aria['aria-describedby']
        }
        disabled={disabled}
        onKeyDown={keydown}
        onPointerDown={(event) => {
          // Focus after click: blur validation may otherwise move this button
          // between pointer-down and pointer-up and swallow the first click.
          if (event.button === 0) event.preventDefault();
        }}
        onClick={() => {
          trigger.current?.focus({ preventScroll: true });
          if (open) setOpen(false);
          else show();
        }}
      >
        <span
          className={`ui-select-value ${current === '' ? 'is-placeholder' : ''}`}
        >
          {options[selected]?.label || 'Выберите'}
        </span>
        <ChevronDown
          size={16}
          aria-hidden="true"
          className="ui-select-chevron"
        />
      </button>
      {invalid && (
        <small id={`${listId}-error`} className="field-error" role="alert">
          Выберите значение из списка.
        </small>
      )}
      {open &&
        position &&
        createPortal(
          <div
            ref={menu}
            className="ui-select-menu"
            id={listId}
            role="listbox"
            aria-label={aria['aria-label'] || 'Варианты'}
            style={position}
          >
            {options.map((option, index) => (
              <div
                key={`${option.value}-${index}`}
                id={`${listId}-${index}`}
                data-index={index}
                role="option"
                aria-selected={current === option.value}
                aria-disabled={option.disabled || undefined}
                className={`ui-select-option ${active === index ? 'is-active' : ''}`}
                onPointerMove={() => !option.disabled && setActive(index)}
                onPointerDown={(event) => event.preventDefault()}
                onClick={() => choose(index)}
              >
                <span>{option.label}</span>
                {current === option.value && (
                  <Check size={15} aria-hidden="true" />
                )}
              </div>
            ))}
          </div>,
          document.body,
        )}
    </span>
  );
}
