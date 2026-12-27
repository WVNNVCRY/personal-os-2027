import React, { useEffect, useRef, useState } from 'react';
import {
  Plus,
  Repeat2,
  Timer,
  Check,
  Minus,
  Pencil,
  History,
  RotateCcw,
  Trash2,
} from 'lucide-react';
import FinanceDialog from '../components/FinanceDialog';
import Input from '../components/Input';
import Select from '../components/Select';
import {
  dateKey,
  dayNumber,
  dayKey,
  localInput,
  repeatStats,
  quitStats,
  elapsed,
} from './core';
import { intent } from './api';
import './habits.css';
const dateLabel = (value) => new Date(value).toLocaleString('ru-RU');
function HabitForm({ habit, onSubmit }) {
  const [type, setType] = useState(habit?.type || 'repeat');
  const [initialStart] = useState(() =>
    localInput(habit?.startedAt || Date.now()),
  );
  return (
    <form
      className="habit-form"
      onSubmit={(e) => {
        e.preventDefault();
        const fields = Object.fromEntries(new FormData(e.currentTarget));
        if (habit && fields.start === initialStart) delete fields.start;
        onSubmit(fields);
      }}
    >
      <label className="field">
        Название
        <Input
          name="name"
          required
          maxLength={80}
          defaultValue={habit?.name || ''}
          placeholder={type === 'quit' ? 'Без курения' : 'Читать каждый день'}
        />
      </label>
      <label className="field">
        Как отслеживать
        <Select
          name="type"
          aria-label="Как отслеживать"
          value={type}
          onChange={(e) => setType(e.target.value)}
          disabled={!!habit}
        >
          <option value="repeat">Повторять действие</option>
          <option value="quit">Отказаться от привычки</option>
        </Select>
        {habit && <input type="hidden" name="type" value={type} />}
      </label>
      {type === 'repeat' ? (
        <>
          <label className="field">
            Повторений для дневной цели
            <Input
              name="target"
              type="number"
              min="1"
              max="1000000"
              step="1"
              required
              defaultValue={habit?.target || 1}
            />
          </label>
          <p className="small-note">
            Одна отметка — одно выполнение. Серия растёт за дни, когда
            достигнута дневная цель. При изменении цели серии пересчитываются по
            всей истории.
          </p>
        </>
      ) : (
        <>
          <label className="field">
            Дата и время начала
            <Input
              name="start"
              type="datetime-local"
              step="1"
              required
              defaultValue={initialStart}
              max={localInput()}
            />
          </label>
          <p className="small-note">
            Можно начать сейчас или указать прошлую дату. Таймер продолжает
            считать после закрытия приложения. Время вводится в часовом поясе
            устройства.
          </p>
        </>
      )}
      <label className="field">
        Примечание
        <Input
          name="note"
          maxLength={2000}
          defaultValue={habit?.note || ''}
          placeholder="Зачем это для меня важно"
        />
      </label>
      <button className="primary-btn">
        {habit ? 'Сохранить привычку' : 'Создать привычку'}
      </button>
    </form>
  );
}
function Clock({ value }) {
  return (
    <div
      className="habit-clock"
      role="timer"
      aria-label="Время с начала отказа"
      aria-live="off"
    >
      {[
        [value.days, 'дней'],
        [value.hours, 'часов'],
        [value.minutes, 'минут'],
        [value.seconds, 'секунд'],
      ].map(([n, label]) => (
        <div key={label}>
          <strong>{String(n).padStart(2, '0')}</strong>
          <span>{label}</span>
        </div>
      ))}
    </div>
  );
}
export default function Habits({ items, onChange, source }) {
  const [now, setNow] = useState(Date.now),
    [view, setView] = useState(null),
    [error, setError] = useState(''),
    [notice, setNotice] = useState(''),
    [filter, setFilter] = useState('all');
  const root = useRef(null),
    opener = useRef(null),
    addButton = useRef(null);
  useEffect(() => {
    const tick = () => setNow(Date.now()),
      interval = setInterval(tick, 1000);
    document.addEventListener('visibilitychange', tick);
    return () => {
      clearInterval(interval);
      document.removeEventListener('visibilitychange', tick);
    };
  }, []);
  const today = dateKey(now),
    habit = items.find((h) => h.id === view?.id),
    shown = items.filter((h) => filter === 'all' || h.type === filter);
  const open = (screen, id, date) => {
    if (!view) opener.current = document.activeElement;
    setError('');
    setNotice('');
    setView({ screen, id, date, source });
  };
  const close = () => {
    setView(null);
    setError('');
  };
  const submitting = useRef(false);
  const run = async (fn, message, dismiss = false) => {
    if (submitting.current) return false;
    submitting.current = true;
    try {
      const saved = await onChange(fn, view?.source ?? source);
      if (view) setView((v) => v && { ...v, source: saved });
      setError('');
      setNotice(message);
      if (dismiss) setView(null);
      return true;
    } catch (e) {
      if (
        e.code === 'stale_base' &&
        e.current &&
        e.current.resetId === view?.source?.resetId
      )
        setView((v) => v && { ...v, source: e.current });
      setNotice('');
      setError(e.message);
      return false;
    } finally {
      submitting.current = false;
    }
  };
  const restoreFocus = () =>
    opener.current?.isConnected ? opener.current : addButton.current;
  let content;
  if (view?.screen === 'create' || (habit && view?.screen === 'edit'))
    content = (
      <HabitForm
        key={habit?.id || 'new'}
        habit={habit}
        onSubmit={async (fields) => {
          if (
            (await run(
              intent('save', { fields, id: habit?.id }),
              habit ? 'Привычка обновлена' : 'Привычка создана',
              true,
            )) &&
            !habit
          )
            setFilter('all');
        }}
      />
    );
  else if (habit && view?.screen === 'restart')
    content = (
      <div className="habit-form">
        <p>
          Начать новый период для «{habit.name}» сейчас? Текущий результат
          сохранится в истории, новый таймер начнётся с нуля.
        </p>
        <button
          className="primary-btn"
          onClick={() =>
            run(intent('restart', { id: habit.id }), 'Начат новый период', true)
          }
        >
          Подтвердить новый старт
        </button>
        <button className="secondary-btn" onClick={close}>
          Отмена
        </button>
      </div>
    );
  else if (habit && view?.screen === 'delete')
    content = (
      <div className="habit-form">
        <p>
          Удалить «{habit.name}» вместе со всеми отметками и историей? Это
          действие нельзя отменить.
        </p>
        <button
          className="primary-btn"
          onClick={() =>
            run(intent('remove', { id: habit.id }), 'Привычка удалена', true)
          }
        >
          Удалить привычку
        </button>
        <button className="secondary-btn" onClick={close}>
          Отмена
        </button>
      </div>
    );
  else if (habit && view?.screen === 'history') {
    if (habit.type === 'repeat') {
      const date = view.date || today;
      content = (
        <div className="habit-form">
          <p>
            Исправьте число выполнений за выбранный день. Ноль удаляет отметку.
            Будущие дни недоступны.
          </p>
          <form
            className="habit-form"
            key={date}
            onSubmit={(e) => {
              e.preventDefault();
              const f = new FormData(e.currentTarget);
              run(
                intent('correct', {
                  id: habit.id,
                  date: f.get('date'),
                  count: f.get('count'),
                }),
                'Отметка сохранена',
              );
            }}
          >
            <div className="finance-fields">
              <label className="field">
                День
                <Input
                  type="date"
                  name="date"
                  min="1900-01-01"
                  max={today}
                  defaultValue={date}
                  required
                  onChange={(e) => {
                    if (e.target.value)
                      setView((v) => ({ ...v, date: e.target.value }));
                  }}
                />
              </label>
              <label className="field">
                Выполнений
                <Input
                  type="number"
                  name="count"
                  min="0"
                  max="1000000"
                  step="1"
                  defaultValue={habit.logs[date] || 0}
                  required
                />
              </label>
            </div>
            <button className="primary-btn">Сохранить отметку</button>
          </form>
          <ul className="habit-history">
            {Object.entries(habit.logs)
              .sort(([a], [b]) => b.localeCompare(a))
              .map(([day, count]) => (
                <li key={day}>
                  <span>
                    {day} · {count} выполнений
                  </span>
                  <button
                    className="text-btn"
                    onClick={() => setView((v) => ({ ...v, date: day }))}
                  >
                    Изменить {day}
                  </button>
                </li>
              ))}
          </ul>
          {!Object.keys(habit.logs).length && (
            <p className="small-note">Отметок пока нет.</p>
          )}
        </div>
      );
    } else
      content = (
        <div className="habit-form">
          <h3>Текущий период</h3>
          <p>С {dateLabel(habit.startedAt)}</p>
          {now < Date.parse(habit.startedAt) ? (
            <p>Проверьте системное время</p>
          ) : (
            <Clock value={quitStats(habit, now)} />
          )}
          <h3>Предыдущие периоды</h3>
          {!habit.attempts.length && (
            <p className="small-note">
              Новых стартов ещё не было. Первый период продолжается.
            </p>
          )}
          <ul className="habit-history">
            {[...habit.attempts].reverse().map((a, i) => {
              const t = elapsed(a.start, Date.parse(a.end));
              return (
                <li key={i}>
                  <span>
                    {dateLabel(a.start)} — {dateLabel(a.end)}
                    <small>
                      {t.days} дн. {t.hours} ч. {t.minutes} мин. {t.seconds}{' '}
                      сек.
                    </small>
                  </span>
                </li>
              );
            })}
          </ul>
        </div>
      );
  }
  return (
    <section ref={root} className="habits-section">
      <div className="page-heading">
        <div>
          <div className="eyebrow">МАЛЕНЬКИЕ ШАГИ КАЖДЫЙ ДЕНЬ</div>
          <h1>
            Привычки<span>.</span>
          </h1>
          <p>
            Повторяй то, что помогает. Отслеживай время без того, от чего решил
            отказаться.
          </p>
        </div>
        <button
          ref={addButton}
          className="primary-btn"
          onClick={() => open('create')}
        >
          <Plus size={16} />
          Добавить привычку
        </button>
      </div>
      <div className="habits-toolbar">
        <span>Всего: {items.length} · локальное хранение</span>
        <label className="field">
          Показать
          <Select
            aria-label="Режим привычек"
            value={filter}
            onChange={(e) => setFilter(e.target.value)}
          >
            <option value="all">Все привычки</option>
            <option value="repeat">Повторения</option>
            <option value="quit">Таймеры отказа</option>
          </Select>
        </label>
      </div>
      {!view && error && (
        <p className="hint-box" role="alert">
          {error}
        </p>
      )}
      {!view && notice && (
        <p className="hint-box" role="status">
          {notice}
        </p>
      )}
      {!items.length && (
        <div className="habits-empty">
          <div className="panel">
            <Repeat2 size={26} />
            <h3>Повторять действие</h3>
            <p>
              Чтение, прогулки, зарядка — отмечай выполнение, следи за дневной
              целью и серией дней.
            </p>
          </div>
          <div className="panel">
            <Timer size={26} />
            <h3>Отказаться от привычки</h3>
            <p>
              Например, от курения. Укажи начало и наблюдай, сколько времени уже
              прошло.
            </p>
          </div>
        </div>
      )}
      {items.length > 0 && !shown.length && (
        <div className="panel">
          <p>В этом режиме привычек пока нет.</p>
        </div>
      )}
      <div className="habits-grid">
        {shown.map((h) => {
          const stats =
            h.type === 'repeat' ? repeatStats(h, now) : quitStats(h, now);
          return (
            <article
              className="panel habit-card"
              key={h.id}
              aria-label={`Привычка ${h.name}`}
            >
              <div className="habit-card-head">
                <span className="habit-mode-icon">
                  {h.type === 'repeat' ? (
                    <Repeat2 size={20} />
                  ) : (
                    <Timer size={20} />
                  )}
                </span>
                <div>
                  <h3>{h.name}</h3>
                  <span className="small-note">
                    {h.type === 'repeat'
                      ? 'Повторять действие'
                      : 'Таймер отказа'}
                  </span>
                </div>
                <button
                  className="text-btn"
                  aria-label={`Редактировать ${h.name}`}
                  onClick={() => open('edit', h.id)}
                >
                  <Pencil size={16} />
                </button>
              </div>
              {h.note && <p className="habit-note">{h.note}</p>}
              {h.type === 'repeat' ? (
                <>
                  <div className="habit-today">
                    <span>Сегодня</span>
                    <strong aria-label="Выполнений сегодня">
                      {stats.today} <small>/ {h.target}</small>
                    </strong>
                    <span
                      className={
                        stats.today >= h.target
                          ? 'habit-complete'
                          : 'small-note'
                      }
                    >
                      {stats.today >= h.target
                        ? 'Дневная цель выполнена'
                        : 'До цели: ' + (h.target - stats.today)}
                    </span>
                  </div>
                  <div className="habit-repeat-actions">
                    <button
                      className="primary-btn"
                      onClick={() =>
                        run(
                          intent('mark', { id: h.id, delta: 1 }),
                          `Отмечено: ${h.name}`,
                        )
                      }
                    >
                      <Check size={16} />
                      +1 сегодня
                    </button>
                    <button
                      className="secondary-btn"
                      aria-label={`Убрать одно выполнение ${h.name}`}
                      disabled={!stats.today}
                      onClick={() =>
                        run(
                          intent('mark', { id: h.id, delta: -1 }),
                          'Последняя отметка за сегодня убрана',
                        )
                      }
                    >
                      <Minus size={16} />
                    </button>
                  </div>
                  <div className="habit-week" aria-label="Последние 14 дней">
                    {Array.from({ length: 14 }, (_, i) => {
                      const day = dayKey(dayNumber(today) - 13 + i),
                        count = h.logs[day] || 0;
                      return (
                        <button
                          className={
                            'habit-day ' +
                            (count >= h.target
                              ? 'done'
                              : count
                                ? 'partial'
                                : '')
                          }
                          key={day}
                          aria-label={`${day}: ${count} выполнений`}
                          title={`${day}: ${count} выполнений`}
                          aria-current={day === today ? 'date' : undefined}
                          onClick={() => open('history', h.id, day)}
                        >
                          <small>{day.slice(8)}</small>
                          <span>{count || '·'}</span>
                        </button>
                      );
                    })}
                  </div>
                  <dl className="habit-stats">
                    <div>
                      <dt>Всего повторений</dt>
                      <dd>{stats.total}</dd>
                    </div>
                    <div>
                      <dt>Дней с целью</dt>
                      <dd>{stats.completed}</dd>
                    </div>
                    <div>
                      <dt>Текущая серия, дней</dt>
                      <dd>{stats.current}</dd>
                    </div>
                    <div>
                      <dt>Лучшая серия, дней</dt>
                      <dd>{stats.best}</dd>
                    </div>
                  </dl>
                </>
              ) : (
                <>
                  <p className="small-note">
                    Без привычки с {dateLabel(h.startedAt)}
                  </p>
                  {stats.clockError ? (
                    <p role="alert">
                      Проверьте системное время. Начало периода в будущем.
                    </p>
                  ) : (
                    <Clock value={stats} />
                  )}
                  <dl className="habit-stats">
                    <div>
                      <dt>Лучший период, полных дней</dt>
                      <dd>{stats.bestDays}</dd>
                    </div>
                    <div>
                      <dt>Предыдущих периодов</dt>
                      <dd>{h.attempts.length}</dd>
                    </div>
                  </dl>
                  <button
                    className="secondary-btn"
                    disabled={stats.clockError}
                    onClick={() => open('restart', h.id)}
                  >
                    <RotateCcw size={15} />
                    Новый старт
                  </button>
                </>
              )}
              <div className="habit-card-footer">
                <button
                  className="text-btn"
                  onClick={() => open('history', h.id)}
                >
                  <History size={15} />
                  История
                </button>
                <button
                  className="text-btn"
                  aria-label={`Удалить ${h.name}`}
                  onClick={() => open('delete', h.id)}
                >
                  <Trash2 size={15} />
                </button>
              </div>
            </article>
          );
        })}
      </div>
      {view && (
        <FinanceDialog
          title={
            view.screen === 'create'
              ? 'Новая привычка'
              : `${habit?.name || 'Привычка'} · ${{ edit: 'Редактирование', history: 'История', restart: 'Новый старт', delete: 'Удаление' }[view.screen]}`
          }
          onClose={close}
          returnFocus={restoreFocus}
          viewKey={`${view.screen}:${view.id}`}
        >
          {error && (
            <p className="hint-box" role="alert">
              {error}
            </p>
          )}
          {notice && (
            <p className="hint-box" role="status">
              {notice}
            </p>
          )}
          {content || <p>Привычка больше не существует.</p>}
        </FinanceDialog>
      )}
    </section>
  );
}
