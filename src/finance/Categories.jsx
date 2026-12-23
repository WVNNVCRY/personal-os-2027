import React, { useState, useRef, useEffect } from 'react';
import Input from '../components/Input';
import Select from '../components/Select';
import FinanceDialog from '../components/FinanceDialog';
import { HelpLink } from './FinanceHelp.jsx';
import {
  saveCategory,
  archiveCategory,
  deleteCategory,
  categoryUsage,
} from './categories';
export function CategorySelect({
  state,
  value,
  onChange,
  defaultValue,
  name = 'category',
}) {
  const selected = value ?? defaultValue ?? '';
  const options = state.categories.filter(
    (c) => !c.archived || c.id === selected,
  );
  return (
    <label className="field">
      Категория
      <Select
        name={name}
        aria-label="Категория"
        value={value}
        defaultValue={defaultValue}
        onChange={onChange}
      >
        <option value="">Без категории</option>
        {options.map((c) => (
          <option key={c.id} value={c.id}>
            {c.name}
            {c.archived ? ' (архив)' : ''}
          </option>
        ))}
        {selected && !state.categories.some((c) => c.id === selected) && (
          <option value={selected}>
            Недоступная категория (старая запись)
          </option>
        )}
      </Select>
    </label>
  );
}
export default function Categories({
  state,
  apply,
  busy,
  error,
  clearError,
  onDialogChange,
}) {
  const [view, V] = useState(null),
    [search, S] = useState(''),
    [status, T] = useState('active');
  const add = useRef(null),
    opener = useRef(null);
  useEffect(() => {
    onDialogChange?.(!!view);
    return () => onDialogChange?.(false);
  }, [!!view, onDialogChange]);
  const open = (screen, category) => {
    clearError?.();
    opener.current = document.activeElement;
    V({ screen, category });
  };
  const current = state.categories.find((c) => c.id === view?.category?.id);
  const items = state.categories.filter(
    (c) =>
      (status === 'all' || (status === 'archive' ? c.archived : !c.archived)) &&
      c.name.toLocaleLowerCase('ru').includes(search.toLocaleLowerCase('ru')),
  );
  return (
    <section className="panel categories-section">
      <div className="panel-head">
        <h3>Категории</h3>
        <button
          ref={add}
          type="button"
          className="secondary-btn"
          onClick={() => open('create')}
        >
          Добавить категорию
        </button>
      </div>
      <HelpLink topic="categories" />
      <div className="journal-filters">
        <Input
          aria-label="Поиск категорий"
          placeholder="Найти категорию"
          value={search}
          onChange={(e) => S(e.target.value)}
        />
        <Select
          aria-label="Статус категорий"
          value={status}
          onChange={(e) => T(e.target.value)}
        >
          <option value="active">Активные</option>
          <option value="archive">Архив</option>
          <option value="all">Все категории</option>
        </Select>
      </div>
      {!items.length && (
        <p className="small-note">Категорий по выбранным условиям нет.</p>
      )}
      <ul className="category-list">
        {items.map((c) => (
          <li key={c.id}>
            <span>
              <strong>{c.name}</strong>
              <small>
                Операций: {categoryUsage(state, c.id)}
                {c.archived ? ' · Архив' : ''}
              </small>
            </span>
            <button className="text-btn" onClick={() => open('edit', c)}>
              Редактировать {c.name}
            </button>
            <button
              className="text-btn"
              disabled={busy}
              onClick={async () => {
                if (await apply((s) => archiveCategory(s, c.id)))
                  add.current?.focus();
              }}
            >
              {c.archived ? 'Восстановить' : 'В архив'}
            </button>
            <button
              className="text-btn"
              disabled={busy || categoryUsage(state, c.id) > 0}
              title={
                categoryUsage(state, c.id) > 0
                  ? 'Есть операции — используйте архив'
                  : ''
              }
              onClick={() => open('delete', c)}
            >
              Удалить {c.name}
            </button>
          </li>
        ))}
      </ul>
      {view && (
        <FinanceDialog
          title={
            view.screen === 'create'
              ? 'Новая категория'
              : view.screen === 'delete'
                ? 'Удалить категорию'
                : 'Редактировать категорию'
          }
          onClose={() => {
            if (!busy) {
              V(null);
              clearError?.();
            }
          }}
          busy={busy}
          returnFocus={() =>
            opener.current?.isConnected ? opener.current : add.current
          }
          viewKey={view.screen + view.category?.id}
        >
          <HelpLink topic="categories" />
          {error && (
            <p role="alert" className="hint-box">
              {error}
            </p>
          )}
          {view.category && !current ? (
            <p>Категория больше не существует.</p>
          ) : view.screen === 'delete' ? (
            <>
              <p>
                Удалить неиспользованную категорию «{current.name}»? Остатки и
                операции не изменятся.
              </p>
              <button
                className="primary-btn"
                disabled={busy}
                onClick={async () => {
                  if (await apply((s) => deleteCategory(s, current.id)))
                    V(null);
                }}
              >
                Подтвердить удаление категории
              </button>
            </>
          ) : (
            <form
              className="habit-form"
              onSubmit={async (e) => {
                e.preventDefault();
                const name = new FormData(e.currentTarget).get('name');
                if (await apply((s) => saveCategory(s, name, current?.id))) {
                  T('all');
                  V(null);
                }
              }}
            >
              <label className="field">
                Название категории
                <Input
                  name="name"
                  required
                  maxLength={80}
                  defaultValue={current?.name || ''}
                />
              </label>
              <p className="small-note">
                Категория — метка для поиска и анализа. Она не меняет тип
                операции, исторический курс и остатки.
              </p>
              <button className="primary-btn" disabled={busy}>
                Сохранить категорию
              </button>
            </form>
          )}
        </FinanceDialog>
      )}
    </section>
  );
}
