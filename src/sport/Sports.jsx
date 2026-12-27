import React, { useRef, useState } from 'react';
import FinanceDialog from '../components/FinanceDialog.jsx';
import Input from '../components/Input';
import Select from '../components/Select';
import WorkoutForm from './WorkoutForm.jsx';
import {
  kinds,
  runKinds,
  saveEntry,
  deleteEntry,
  queryWorkouts,
  summary,
  fmtDuration,
  pace,
} from './core.js';
import { mutateSport, sportSnapshot } from './store.js';
import { dateKey } from '../calendar.js';
import './sport.css';
const decimal = (n, digits = 2) =>
  new Intl.NumberFormat('ru-RU', { maximumFractionDigits: digits }).format(n);
export default function Sports({ state, onChange, error: loadError, onRetry }) {
  const [tab, T] = useState('journal'),
    [filters, F] = useState({ type: '', from: '', to: '', search: '' }),
    [page, P] = useState(1),
    [modal, M] = useState(null),
    [error, E] = useState(''),
    [notice, N] = useState(''),
    [busy, B] = useState(false);
  const saving = useRef(false),
    opener = useRef(null);
  const open = (mode, entry, type) => {
    if (saving.current) return;
    if (!modal) opener.current = document.activeElement;
    E('');
    M({
      mode,
      entry,
      type,
      source: modal?.source ?? state,
      token: crypto.randomUUID(),
    });
  };
  const close = () => {
    if (!saving.current) {
      M(null);
      E('');
    }
  };
  const apply = async (fn) => {
    if (saving.current) return null;
    saving.current = true;
    B(true);
    E('');
    try {
      const next = await mutateSport(fn, modal?.source ?? state);
      onChange(next);
      return next;
    } catch (e) {
      if (e.code === 'stale_base' && e.current)
        M((m) => m && { ...m, source: e.current });
      try {
        const latest = await sportSnapshot();
        if (latest) onChange(latest);
      } catch {}
      E(e.message);
      return null;
    } finally {
      saving.current = false;
      B(false);
    }
  };
  if (!state)
    return (
      <section className="panel">
        <h1>Спорт</h1>
        {loadError ? (
          <>
            <p role="alert">{loadError}</p>
            <button className="secondary-btn" onClick={onRetry}>
              Повторить открытие спорта
            </button>
          </>
        ) : (
          <p>Открытие журнала тренировок…</p>
        )}
      </section>
    );
  const template = modal?.mode.startsWith('template'),
    collection = template ? 'templates' : 'workouts',
    current =
      modal?.entry && state[collection].find((w) => w.id === modal.entry.id);
  let rows = [],
    filterError = '';
  try {
    rows = queryWorkouts(state, filters);
  } catch (e) {
    filterError = e.message;
  }
  const stats = summary(rows),
    pages = Math.max(1, Math.ceil(rows.length / 50)),
    activePage = Math.min(page, pages);
  const filter = (key, value) => {
    P(1);
    F((x) => ({ ...x, [key]: value }));
  };
  const back = () => {
    E('');
    if (current)
      M((m) => ({
        ...m,
        mode: template ? 'templateDetails' : 'details',
        entry: current,
      }));
    else close();
  };
  const details = (entry, isTemplate) =>
    entry && (
      <div className="sport-detail">
        <div className="sport-context">
          <strong>{entry.title}</strong>
          <span>
            {kinds[entry.type]}
            {!isTemplate ? ` · ${entry.date || 'Дата не указана'}` : ''}
          </span>
        </div>
        {entry.type === 'run' && (
          <dl className="sport-facts">
            <div>
              <dt>Дистанция</dt>
              <dd>
                {entry.distanceM
                  ? `${decimal(entry.distanceM / 1000, 3)} км`
                  : 'Не указана'}
              </dd>
            </div>
            <div>
              <dt>Длительность</dt>
              <dd>{fmtDuration(entry.durationSec)}</dd>
            </div>
            <div>
              <dt>Темп</dt>
              <dd>{pace(entry.distanceM, entry.durationSec)}</dd>
            </div>
            <div>
              <dt>Вид бега</dt>
              <dd>{runKinds[entry.runKind]}</dd>
            </div>
            <div>
              <dt>Средний пульс</dt>
              <dd>{entry.avgHr ?? 'Не указан'}</dd>
            </div>
            <div>
              <dt>Набор высоты</dt>
              <dd>
                {entry.elevationM === null
                  ? 'Не указан'
                  : `${entry.elevationM} м`}
              </dd>
            </div>
          </dl>
        )}
        {entry.type !== 'run' && (
          <p>Длительность: {fmtDuration(entry.durationSec)}</p>
        )}
        {entry.type === 'strength' && (
          <>
            <h3>Упражнения и подходы</h3>
            {!entry.exercises.length && (
              <p className="hint-box">
                Детали упражнений отсутствуют в старой записи. Они не
                добавлялись автоматически.
              </p>
            )}
            {entry.exercises.map((ex) => (
              <section className="sport-exercise" key={ex.id}>
                <h4>{ex.name}</h4>
                <ol>
                  {ex.sets.map((set, i) => (
                    <li key={i}>
                      {set.value} {ex.unit === 'reps' ? 'повт.' : 'сек.'} ·{' '}
                      {set.weightG === null
                        ? 'Вес не указан'
                        : set.weightG === 0
                          ? 'Собственный вес'
                          : `${decimal(set.weightG / 1000, 3)} кг`}
                    </li>
                  ))}
                </ol>
              </section>
            ))}
            <p className="small-note">
              Учтённый тоннаж: {decimal(summary([entry]).tonnageG / 1000, 3)}{' '}
              кг. Только повторения с указанным внешним весом; удержания и
              собственный вес не включены.
            </p>
          </>
        )}
        {!isTemplate && (
          <p>
            Самочувствие:{' '}
            {entry.feeling ? `${entry.feeling} / 5` : 'Не указано'}
          </p>
        )}
        {entry.notes && <p className="sport-notes">{entry.notes}</p>}
        {entry.legacy && (
          <details>
            <summary>Исходная старая запись</summary>
            <pre>{JSON.stringify(entry.legacy, null, 2)}</pre>
          </details>
        )}
        <div className="form-actions">
          <button
            className="primary-btn"
            onClick={() => open(isTemplate ? 'templateEdit' : 'edit', entry)}
          >
            Редактировать
          </button>
          <button
            className="secondary-btn"
            onClick={() =>
              open(
                'create',
                { ...entry, date: dateKey(), legacy: undefined },
                entry.type,
              )
            }
          >
            {isTemplate ? 'Использовать шаблон' : 'Повторить тренировку'}
          </button>
          {!isTemplate && ['run', 'strength'].includes(entry.type) && (
            <button
              className="secondary-btn"
              onClick={() =>
                open(
                  'templateCreate',
                  { ...entry, legacy: undefined },
                  entry.type,
                )
              }
            >
              Сохранить как шаблон
            </button>
          )}
          <button
            className="danger-btn"
            onClick={() =>
              open(isTemplate ? 'templateDelete' : 'delete', entry)
            }
          >
            Удалить
          </button>
        </div>
      </div>
    );
  return (
    <>
      <div className="page-heading">
        <div>
          <h1>Спорт</h1>
          <p>Бег и силовые · локальный журнал · выполненные тренировки</p>
        </div>
        <div className="form-actions">
          <button
            className="primary-btn"
            onClick={() => open('create', null, 'run')}
          >
            Добавить пробежку
          </button>
          <button
            className="secondary-btn"
            onClick={() => open('create', null, 'strength')}
          >
            Добавить силовую
          </button>
        </div>
      </div>
      <div className="sport-tabs" role="group" aria-label="Разделы спорта">
        <button
          className="secondary-btn"
          aria-pressed={tab === 'journal'}
          onClick={() => T('journal')}
        >
          Журнал тренировок
        </button>
        <button
          className="secondary-btn"
          aria-pressed={tab === 'templates'}
          onClick={() => T('templates')}
        >
          Шаблоны тренировок
        </button>
        <button className="text-btn" onClick={() => open('help')}>
          Как пользоваться спортом
        </button>
      </div>
      {notice && (
        <p role="status" className="hint-box">
          {notice}
        </p>
      )}
      {error && !modal && <p role="alert">{error}</p>}
      {tab === 'journal' ? (
        <>
          {!!state.migration.count && (
            <p className="small-note">
              Перенесено старых записей: {state.migration.count}. Сохранён
              исходный текст; детали, которых не было, не восстановлены.
            </p>
          )}
          <section
            className="panel sport-filter-panel"
            aria-label="Фильтры тренировок"
          >
            <Input
              aria-label="Поиск тренировок"
              placeholder="Название, заметка или упражнение"
              value={filters.search}
              onChange={(e) => filter('search', e.target.value)}
            />
            <label className="field">
              Вид тренировки
              <Select
                aria-label="Вид тренировки в журнале"
                value={filters.type}
                onChange={(e) => filter('type', e.target.value)}
              >
                <option value="">Все</option>
                {Object.entries(kinds).map(([v, n]) => (
                  <option key={v} value={v}>
                    {n}
                  </option>
                ))}
              </Select>
            </label>
            <label className="field">
              С даты
              <Input
                aria-label="Тренировки с даты"
                type="date"
                value={filters.from}
                onChange={(e) => filter('from', e.target.value)}
              />
            </label>
            <label className="field">
              По дату
              <Input
                aria-label="Тренировки по дату"
                type="date"
                value={filters.to}
                onChange={(e) => filter('to', e.target.value)}
              />
            </label>
            <button
              className="secondary-btn"
              onClick={() => {
                F({ type: '', from: '', to: '', search: '' });
                P(1);
              }}
            >
              Сбросить фильтры
            </button>
          </section>
          {filterError && (
            <p role="alert" className="hint-box">
              {filterError}
            </p>
          )}
          <div className="sport-metrics">
            <div>
              <small>Бег, км</small>
              <strong>{decimal(stats.distanceM / 1000, 3)}</strong>
            </div>
            <div>
              <small>Бег, время</small>
              <strong>{fmtDuration(stats.runSec)}</strong>
            </div>
            <div>
              <small>Темп бега</small>
              <strong>{stats.pace}</strong>
            </div>
            <div>
              <small>Силовых</small>
              <strong>{stats.strengthCount}</strong>
            </div>
          </div>
          <p className="small-note">
            Итоги по фильтрам. Темп учитывает только пробежки с дистанцией и
            временем; минуты силовых в него не входят.
          </p>
          <section
            className="panel sport-journal"
            aria-label="Журнал тренировок"
          >
            <h3>Журнал тренировок</h3>
            <p aria-live="polite">
              Найдено: {rows.length} · всего: {state.workouts.length}
            </p>
            {!rows.length && <p>Тренировок по выбранным условиям нет.</p>}
            {rows.slice((activePage - 1) * 50, activePage * 50).map((w) => (
              <button
                className="sport-row"
                key={w.id}
                aria-label={`Открыть тренировку ${w.title}`}
                onClick={() => open('details', w)}
              >
                <span>
                  <b>{w.title}</b>
                  <small>
                    {w.date || 'Дата не указана'} · {kinds[w.type]}
                    {w.legacy ? ' · Старая запись' : ''}
                  </small>
                </span>
                <span>
                  {w.type === 'run'
                    ? `${w.distanceM ? decimal(w.distanceM / 1000, 3) : '—'} км`
                    : w.type === 'strength'
                      ? `${w.exercises.length} упр.`
                      : '—'}
                </span>
                <span>{fmtDuration(w.durationSec)}</span>
                <span>
                  {w.type === 'run'
                    ? pace(w.distanceM, w.durationSec)
                    : `${w.exercises.reduce((a, e) => a + e.sets.length, 0)} подходов`}
                </span>
                <span aria-hidden="true">›</span>
              </button>
            ))}
          </section>
          {pages > 1 && (
            <div className="journal-pagination">
              <button
                className="secondary-btn"
                disabled={activePage === 1}
                onClick={() => P(activePage - 1)}
              >
                Предыдущие тренировки
              </button>
              <span>
                {activePage} / {pages}
              </span>
              <button
                className="secondary-btn"
                disabled={activePage === pages}
                onClick={() => P(activePage + 1)}
              >
                Следующие тренировки
              </button>
            </div>
          )}
        </>
      ) : (
        <section className="panel sport-templates">
          <div className="panel-head">
            <h3>Личные шаблоны</h3>
            <div className="form-actions">
              <button
                className="secondary-btn"
                onClick={() => open('templateCreate', null, 'run')}
              >
                Создать шаблон бега
              </button>
              <button
                className="secondary-btn"
                onClick={() => open('templateCreate', null, 'strength')}
              >
                Создать шаблон силовой
              </button>
            </div>
          </div>
          {!state.templates.length && (
            <p>
              Создайте заготовку или сохраните выполненную тренировку как
              шаблон.
            </p>
          )}
          {state.templates.map((t) => (
            <button
              key={t.id}
              className="sport-row"
              aria-label={`Открыть шаблон ${t.title}`}
              onClick={() => open('templateDetails', t)}
            >
              <span>
                <b>{t.title}</b>
                <small>
                  {kinds[t.type]} ·{' '}
                  {t.type === 'strength'
                    ? `${t.exercises.length} упражнений`
                    : t.distanceM
                      ? `${decimal(t.distanceM / 1000, 3)} км · ${fmtDuration(t.durationSec)}`
                      : 'Дистанция и время — при заполнении'}
                </small>
              </span>
              <span>Открыть ›</span>
            </button>
          ))}
        </section>
      )}
      {modal && (
        <FinanceDialog
          title={
            modal.mode === 'help'
              ? 'Как пользоваться спортом'
              : modal.mode.includes('Delete') || modal.mode === 'delete'
                ? 'Удалить запись'
                : modal.mode === 'details' || modal.mode === 'templateDetails'
                  ? modal.entry.title
                  : template
                    ? 'Шаблон тренировки'
                    : 'Тренировка'
          }
          className="entity-dialog"
          busy={busy}
          onClose={close}
          onBack={
            ['edit', 'templateEdit', 'delete', 'templateDelete'].includes(
              modal.mode,
            )
              ? back
              : undefined
          }
          returnFocus={() =>
            opener.current?.isConnected
              ? opener.current
              : document.querySelector('.sport-tabs button')
          }
          viewKey={modal.token}
        >
          {error && (
            <p role="alert" className="hint-box">
              {error}
            </p>
          )}
          {modal.mode === 'help' ? (
            <div className="sport-detail">
              <p>
                Журнал содержит выполненные тренировки. Планирование, цели и
                графики появятся на следующих этапах. Будущую дату сохранить
                нельзя.
              </p>
              <p>
                Для бега укажите дистанцию и время в мм:сс или чч:мм:сс. Средний
                темп — общее время полных беговых записей / их дистанция.
              </p>
              <p>
                В силовой добавьте упражнения и подходы. Повторы и секунды
                учитываются отдельно. Вес 0 — собственный; пустой вес не
                означает нулевой. Тоннаж — сумма повторов × внешний вес, только
                для повторных упражнений.
              </p>
              <p>
                Шаблон — редактируемая заготовка. Использование создаёт новую
                форму с сегодняшней датой; запись появляется только после
                сохранения. Повтор тренировки работает так же, без
                автоматической прибавки веса.
              </p>
              <p>
                Старый журнал перенесён один раз. Неизвестные значения отмечены,
                исходные данные доступны в подробностях. Экспорт и
                восстановление — в общих настройках. Все записи хранятся
                локально и доступны офлайн после первого открытия.
              </p>
            </div>
          ) : modal.mode === 'details' || modal.mode === 'templateDetails' ? (
            current ? (
              details(current, template)
            ) : (
              <p>Запись больше не существует.</p>
            )
          ) : modal.mode === 'delete' || modal.mode === 'templateDelete' ? (
            <div className="sport-detail">
              <p>
                Удалить «{modal.entry.title}»?{' '}
                {template
                  ? 'Ранее созданные тренировки останутся.'
                  : 'Итоги будут пересчитаны; шаблоны останутся.'}
              </p>
              <div className="form-actions">
                <button
                  className="danger-btn"
                  disabled={busy}
                  onClick={async () => {
                    if (
                      await apply((s) =>
                        deleteEntry(s, modal.entry.id, modal.entry, template),
                      )
                    ) {
                      N(
                        template
                          ? 'Шаблон удалён'
                          : 'Тренировка удалена. Итоги пересчитаны.',
                      );
                      M(null);
                    }
                  }}
                >
                  Подтвердить удаление
                </button>
                <button
                  className="secondary-btn"
                  disabled={busy}
                  onClick={back}
                >
                  Отмена
                </button>
              </div>
            </div>
          ) : (
            <WorkoutForm
              key={modal.token}
              type={modal.type || modal.entry?.type}
              entry={modal.entry}
              template={template}
              busy={busy}
              onCancel={close}
              onSave={async (fields) => {
                const editing = ['edit', 'templateEdit'].includes(modal.mode);
                const result = await apply((s) =>
                  saveEntry(
                    s,
                    fields,
                    editing ? modal.entry.id : undefined,
                    editing ? modal.entry : undefined,
                    template,
                  ),
                );
                if (result) {
                  N(
                    template
                      ? 'Шаблон сохранён'
                      : 'Тренировка сохранена. Итоги пересчитаны.',
                  );
                  M(null);
                }
              }}
            />
          )}
        </FinanceDialog>
      )}
    </>
  );
}
