import { HelpLink } from './FinanceHelp.jsx';
import React, { useState, useRef } from 'react';
import { RefreshCw, WifiOff } from 'lucide-react';
import Input from '../components/Input';
import Select from '../components/Select';
import { mutate } from './store';
import {
  activeQuote,
  DAY,
  rateMode,
  setManualQuotes,
  setOtherQuote,
  setRateMode,
  SOURCES,
} from './rates';
const rub = (value) =>
  new Intl.NumberFormat('ru-RU', {
    minimumFractionDigits: 2,
    maximumFractionDigits: 4,
  }).format(Number(value));
const date = (time) =>
  time
    ? new Date(time).toLocaleString('ru-RU', {
        dateStyle: 'short',
        timeStyle: 'short',
      })
    : 'дата не указана';
export default function RatesPanel({ state, onChange, status }) {
  const [error, setError] = useState('');
  const current = activeQuote(state);
  const mode = rateMode(state);
  const stale =
    current &&
    current.source !== 'manual' &&
    (!current.asOf ||
      Date.now() >= (current.nextUpdateAt || current.fetchedAt + DAY));
  const source = SOURCES.find((source) => source.id === current?.source);
  const inputBase = useRef(null);
  const saving = useRef(false);
  const save = async (fn, source = state) => {
    if (saving.current) return;
    saving.current = true;
    try {
      onChange(await mutate(fn, source));
      inputBase.current = null;
      setError('');
    } catch (error) {
      if (error.code === 'stale_base' && error.current) {
        inputBase.current = error.current;
        onChange(error.current);
      }
      setError(error.message);
    } finally {
      saving.current = false;
    }
  };
  return (
    <section className="panel rates-panel" aria-labelledby="rates-title">
      <div className="rates-heading">
        <h3 id="rates-title">Курсы валют</h3>
        <span
          className={`rates-status ${!status.online || stale ? 'rates-status--muted' : ''}`}
        >
          {status.loading
            ? 'Обновление…'
            : !status.online
              ? 'Офлайн'
              : current
                ? mode === 'manual'
                  ? 'Ручной режим'
                  : stale
                    ? 'Сохранённые курсы'
                    : 'Автоматически'
                : 'Нет курсов'}
        </span>
      </div>
      <HelpLink topic="rates">О курсах и пересчёте</HelpLink>
      <p>
        Котировки в рублях за 1 единицу валюты. Базовая валюта аналитики — RUB.
      </p>
      <label className="field">
        Режим курсов
        <Select
          aria-label="Режим курсов"
          value={mode}
          onChange={(event) => {
            const mode = event.target.value;
            save((current) => setRateMode(current, mode));
          }}
        >
          <option value="auto">Автоматически</option>
          <option value="manual">Вручную</option>
        </Select>
      </label>
      <div className="rates-quotes">
        {['USD', 'EUR'].map((code) => (
          <div key={code} className="rate-quote">
            <span>1 {code} =</span>
            <strong aria-label={`Курс ${code} к RUB`}>
              {current ? `${rub(current.quotesRub[code])} RUB` : '—'}
            </strong>
          </div>
        ))}
      </div>
      {current ? (
        <div className="rates-metadata">
          <span>
            {current.source === 'manual'
              ? 'Задано вручную'
              : source?.name || 'Ранее сохранённый ручной курс'}{' '}
            · {date(current.asOf)}
          </span>
          {current.source !== 'manual' && current.fetchedAt && (
            <span>Загружено: {date(current.fetchedAt)}</span>
          )}
        </div>
      ) : (
        <p>Нужна первая загрузка с интернетом или ручной ввод.</p>
      )}
      {!status.online && (
        <p className="rates-notice">
          <WifiOff size={14} aria-hidden="true" />
          {current
            ? 'Используются сохранённые значения.'
            : 'Без сети можно задать курсы вручную.'}
        </p>
      )}
      {stale && status.online && (
        <p className="rates-notice">
          Данные источника устарели. Последние сохранённые значения продолжают
          использоваться.
        </p>
      )}
      {mode === 'auto' && (
        <>
          <button
            type="button"
            className="secondary-btn rates-refresh"
            disabled={status.loading || !status.online}
            onClick={() => status.refresh(true)}
          >
            <RefreshCw
              size={15}
              aria-hidden="true"
              className={status.loading ? 'rates-spinner' : ''}
            />
            Обновить курсы
          </button>
          <p className="rates-footnote">
            Обновление при запуске и после срока следующей публикации. Повторный
            запрос — не чаще раза в минуту.
          </p>
        </>
      )}
      {mode === 'manual' && (
        <form
          onInput={() => {
            inputBase.current ??= state;
          }}
          className="rates-manual"
          onSubmit={(event) => {
            event.preventDefault();
            const values = Object.fromEntries(
              new FormData(event.currentTarget),
            );
            save(
              (current) =>
                setManualQuotes(current, { USD: values.USD, EUR: values.EUR }),
              inputBase.current ?? state,
            );
          }}
        >
          <h3>Ручные курсы к RUB</h3>
          <div className="finance-fields">
            {['USD', 'EUR'].map((code) => (
              <label className="field" key={code}>
                1 {code}, RUB
                <Input
                  name={code}
                  decimal="rate"
                  minValue={0}
                  required
                  defaultValue={
                    (state.fx?.manual || current)?.quotesRub[code] || ''
                  }
                  placeholder={
                    code === 'USD' ? 'Рублей за доллар' : 'Рублей за евро'
                  }
                />
              </label>
            ))}
          </div>
          <button className="primary-btn">Сохранить курсы</button>
        </form>
      )}
      {(error || status.error || (mode === 'auto' && state.fx?.error)) && (
        <p role="status" className="rates-notice">
          {error ||
            status.error ||
            'Источники сейчас недоступны. Сохранённые курсы не изменены; повторная автопопытка через 15 минут.'}
        </p>
      )}
      <details className="rates-other">
        <summary>Другие валюты — ручной ввод</summary>
        <form
          onInput={() => {
            inputBase.current ??= state;
          }}
          onSubmit={(event) => {
            event.preventDefault();
            const values = Object.fromEntries(
              new FormData(event.currentTarget),
            );
            save(
              (current) => setOtherQuote(current, values.currency, values.rub),
              inputBase.current ?? state,
            );
          }}
        >
          <div className="finance-fields">
            <label className="field">
              Код валюты
              <Input name="currency" required placeholder="GBP" maxLength={3} />
            </label>
            <label className="field">
              RUB за 1 единицу
              <Input
                name="rub"
                required
                decimal="rate"
                minValue={0}
                placeholder="Рубли"
              />
            </label>
          </div>
          <button className="secondary-btn">Сохранить другую валюту</button>
          {Object.keys(state.fx?.otherRub || {}).length > 0 && (
            <p>
              {Object.entries(state.fx.otherRub)
                .map(([code, value]) => `1 ${code} = ${rub(value)} RUB`)
                .join(' · ')}
            </p>
          )}
        </form>
      </details>
      <p className="rates-footnote">
        Справочные курсы обновляются ежедневно. Банковский курс обмена может
        отличаться. Исторические операции сохраняют свою оценку.
      </p>
      <div className="rates-sources">
        <a
          href="https://www.exchangerate-api.com"
          target="_blank"
          rel="noreferrer"
        >
          Rates By Exchange Rate API
        </a>
        <a
          href="https://www.cbr-xml-daily.ru/"
          target="_blank"
          rel="noreferrer"
        >
          Курсы валют, API
        </a>
      </div>
    </section>
  );
}
