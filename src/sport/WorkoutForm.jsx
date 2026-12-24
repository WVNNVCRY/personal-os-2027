import React, { useState } from 'react';
import Input from '../components/Input';
import Select from '../components/Select';
import { draft, runKinds, kinds } from './core.js';
export default function WorkoutForm({
  entry,
  type,
  template,
  busy,
  onSave,
  onCancel,
}) {
  const [f, F] = useState(() => draft(entry, type));
  const update = (key, value) => F((old) => ({ ...old, [key]: value }));
  const field = (key, label, required = false, inputType = 'text') => (
    <label className="field">
      {label}
      <Input
        name={key}
        aria-label={label}
        type={inputType}
        value={f[key]}
        required={required}
        maxLength={key === 'title' ? 300 : undefined}
        onChange={(e) => update(key, e.target.value)}
      />
    </label>
  );
  const exercise = (i, work) =>
    update(
      'exercises',
      f.exercises.map((e, k) => (k === i ? work(e) : e)),
    );
  return (
    <form
      className="sport-form"
      onSubmit={(e) => {
        e.preventDefault();
        onSave(f);
      }}
    >
      <h3>{template ? 'Шаблон тренировки' : kinds[f.type]}</h3>
      {entry?.legacy && (
        <p className="hint-box">
          Старая запись. Исходные данные сохранены. Недостающие дату, время и
          подходы можно уточнить; они не были придуманы при переносе.
        </p>
      )}
      <fieldset disabled={busy} className="sport-fields">
        {entry?.legacy && !template && (
          <label className="field">
            Тип старой записи
            <Select
              aria-label="Тип старой записи"
              value={f.type}
              onChange={(e) =>
                F((old) => ({
                  ...old,
                  type: e.target.value,
                  distance:
                    e.target.value === 'run'
                      ? String(entry.legacy.km || '')
                      : '',
                  exercises: e.target.value === 'strength' ? old.exercises : [],
                }))
              }
            >
              {Object.entries(kinds).map(([v, n]) => (
                <option key={v} value={v}>
                  {n}
                </option>
              ))}
            </Select>
          </label>
        )}
        <div className="finance-fields">
          {field(
            'title',
            template ? 'Название шаблона' : 'Название тренировки',
            true,
          )}
          {!template && field('date', 'Дата тренировки', true, 'date')}
          {f.type === 'run' && (
            <>
              <label className="field">
                Вид бега
                <Select
                  aria-label="Вид бега"
                  value={f.runKind}
                  onChange={(e) => update('runKind', e.target.value)}
                >
                  {Object.entries(runKinds).map(([v, n]) => (
                    <option key={v} value={v}>
                      {n}
                    </option>
                  ))}
                </Select>
              </label>
              {field('distance', 'Дистанция, км', !template && !entry?.legacy)}
            </>
          )}
          {field(
            'duration',
            'Длительность (мм:сс или чч:мм:сс)',
            f.type === 'run' && !template && !entry?.legacy,
          )}
          {f.type === 'run' && (
            <>
              {field('avgHr', 'Средний пульс')}
              {field('elevation', 'Набор высоты, м')}
            </>
          )}
          {!template && (
            <label className="field">
              Самочувствие
              <Select
                aria-label="Самочувствие"
                value={String(f.feeling)}
                onChange={(e) => update('feeling', e.target.value)}
              >
                <option value="">Не указано</option>
                {[1, 2, 3, 4, 5].map((n) => (
                  <option key={n} value={String(n)}>
                    {n} / 5
                  </option>
                ))}
              </Select>
            </label>
          )}
        </div>
        {f.type === 'strength' && (
          <section aria-label="Упражнения" className="sport-exercises">
            <h3>Упражнения и подходы</h3>
            {!f.exercises.length && (
              <p className="small-note">
                Добавьте упражнения. Вес 0 — собственный вес; пустое поле — вес
                не указан. Для удержаний выберите секунды.
              </p>
            )}
            {f.exercises.map((ex, i) => (
              <div className="sport-exercise" key={ex.id}>
                <div className="sport-exercise-head">
                  <label className="field">
                    Упражнение {i + 1}
                    <Input
                      aria-label={`Упражнение ${i + 1}`}
                      value={ex.name}
                      required
                      maxLength={120}
                      onChange={(e) =>
                        exercise(i, (x) => ({ ...x, name: e.target.value }))
                      }
                    />
                  </label>
                  <label className="field">
                    Единица
                    <Select
                      aria-label={`Единица упражнения ${i + 1}`}
                      value={ex.unit}
                      onChange={(e) =>
                        exercise(i, (x) => ({ ...x, unit: e.target.value }))
                      }
                    >
                      <option value="reps">Повторы</option>
                      <option value="seconds">Секунды</option>
                    </Select>
                  </label>
                  <button
                    type="button"
                    className="text-btn"
                    onClick={() =>
                      update(
                        'exercises',
                        f.exercises.filter((_, k) => k !== i),
                      )
                    }
                    aria-label={`Удалить упражнение ${i + 1}`}
                  >
                    Удалить
                  </button>
                </div>
                {ex.sets.map((set, j) => (
                  <div className="sport-set" key={j}>
                    <span>Подход {j + 1}</span>
                    <label className="field">
                      {ex.unit === 'reps' ? 'Повторы' : 'Секунды'}
                      <Input
                        aria-label={`${ex.unit === 'reps' ? 'Повторы' : 'Секунды'} ${i + 1}.${j + 1}`}
                        value={set.value}
                        required
                        inputMode="numeric"
                        onChange={(e) =>
                          exercise(i, (x) => ({
                            ...x,
                            sets: x.sets.map((s, k) =>
                              k === j ? { ...s, value: e.target.value } : s,
                            ),
                          }))
                        }
                      />
                    </label>
                    <label className="field">
                      Вес, кг
                      <Input
                        aria-label={`Вес ${i + 1}.${j + 1}`}
                        value={set.weight}
                        inputMode="decimal"
                        onChange={(e) =>
                          exercise(i, (x) => ({
                            ...x,
                            sets: x.sets.map((s, k) =>
                              k === j ? { ...s, weight: e.target.value } : s,
                            ),
                          }))
                        }
                      />
                    </label>
                    <button
                      type="button"
                      className="text-btn"
                      disabled={ex.sets.length === 1}
                      aria-label={`Удалить подход ${i + 1}.${j + 1}`}
                      onClick={() =>
                        exercise(i, (x) => ({
                          ...x,
                          sets: x.sets.filter((_, k) => k !== j),
                        }))
                      }
                    >
                      ×
                    </button>
                  </div>
                ))}
                <button
                  type="button"
                  className="secondary-btn"
                  disabled={ex.sets.length >= 100}
                  onClick={() =>
                    exercise(i, (x) => ({
                      ...x,
                      sets: [...x.sets, { ...x.sets.at(-1) }],
                    }))
                  }
                >
                  Добавить подход к упражнению {i + 1}
                </button>
              </div>
            ))}
            <button
              type="button"
              className="secondary-btn"
              disabled={f.exercises.length >= 100}
              onClick={() =>
                update('exercises', [
                  ...f.exercises,
                  {
                    id: crypto.randomUUID(),
                    name: '',
                    unit: 'reps',
                    sets: [{ value: '', weight: '' }],
                  },
                ])
              }
            >
              Добавить упражнение
            </button>
          </section>
        )}
        <label className="field">
          Заметки
          <textarea
            aria-label="Заметки тренировки"
            value={f.notes}
            maxLength={4000}
            onChange={(e) => update('notes', e.target.value)}
          />
        </label>
        {template && (
          <p className="small-note">
            Значения — заготовка для следующего занятия. Вес не увеличивается
            автоматически; дата при использовании будет сегодняшней.
          </p>
        )}
        <div className="form-actions sport-actions">
          <button className="primary-btn">
            {busy
              ? 'Сохраняем…'
              : template
                ? 'Сохранить шаблон'
                : 'Сохранить тренировку'}
          </button>
          <button type="button" className="secondary-btn" onClick={onCancel}>
            Отмена
          </button>
        </div>
      </fieldset>
    </form>
  );
}
