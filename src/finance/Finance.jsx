import Select from '../components/Select';
import Input from '../components/Input';
import React, { useState } from 'react';
import { add, balances, id, minor, minimum, usd } from './core';
import { mutate } from './store';
const labels = {
  opening: 'Начальный остаток',
  income: 'Доход',
  expense: 'Расход',
  refund: 'Возврат на счёт',
  transfer: 'Перевод',
  debtOpening: 'Начальный долг',
  purchase: 'Покупка по кредитке',
  creditRefund: 'Возврат на кредитку',
  interest: 'Фактические проценты',
  fees: 'Фактическая комиссия',
  repayment: 'Погашение',
};
const money = (n) =>
  new Intl.NumberFormat('en-US', { style: 'currency', currency: 'USD' }).format(
    n / 100,
  );
export default function Finance({ state: s, onChange }) {
  const [error, E] = useState(''),
    [edit, Edit] = useState(null),
    [filter, F] = useState('');
  if (!s) return <p>Открытие IndexedDB…</p>;
  const b = balances(s);
  const apply = async (fn) => {
    try {
      const next = await mutate(fn);
      onChange(next);
      E('');
      return true;
    } catch (e) {
      E(e.message);
      return false;
    }
  };
  const submit = (fn) => async (e) => {
    e.preventDefault();
    const f = Object.fromEntries(new FormData(e.target));
    try {
      if (await apply((x) => fn(x, f))) e.target.reset();
    } catch (e) {
      E(e.message);
    }
  };
  const select = (name, items) => (
    <label className="field">
      Долг
      <Select aria-label="Долг" name={name} required>
        <option value="">Выберите</option>
        {items.map((a) => (
          <option key={a.id} value={a.id}>
            {a.name} · {a.currency}
          </option>
        ))}
      </Select>
    </label>
  );
  const field = (name, title, type = 'text', value) => (
    <label className="field" key={name}>
      {title}
      <Input name={name} type={type} defaultValue={value} required />
    </label>
  );
  const assets = Object.entries(b.accounts).reduce(
      (n, [k, v]) => n + usd(v, s.accounts.find((a) => a.id === k).currency, s),
      0,
    ),
    liabilities = Object.entries(b.debts).reduce(
      (n, [k, v]) =>
        n +
        usd(
          v.principal + v.interest + v.fees,
          s.debts.find((a) => a.id === k).currency,
          s,
        ),
      0,
    );
  return (
    <>
      <div className="page-heading">
        <div>
          <h1>Финансы 2.0</h1>
          <p>USD · локальная база · журнал как источник истины</p>
        </div>
      </div>
      {error && (
        <div role="alert" className="hint-box">
          {error}
        </div>
      )}
      <div className="finance-summary">
        {[
          ['Активы', assets],
          ['Долги', liabilities],
          ['Чистый капитал', assets - liabilities],
          ['Доходы за всё время', b.income],
          ['Расходы за всё время', b.expense],
          ['Денежный поток за всё время', b.cashflow],
        ].map(([k, v]) => (
          <div key={k}>
            <small>{k}</small>
            <strong>{money(v)}</strong>
          </div>
        ))}
      </div>
      {s.pending.length > 0 && (
        <div className="panel">
          <h3>Миграция: требуется сверка ({s.pending.length})</h3>
          <p>
            Старые записи сохранены без изменений. В них нет связей со счетами и
            распределения погашений. Они не включены в новые расчёты. Внесите
            подтверждённые операции вручную; исходные записи остаются в
            резервной копии.
          </p>
          <details>
            <summary>Исходные записи</summary>
            <pre>{JSON.stringify(s.pending, null, 2)}</pre>
          </details>
        </div>
      )}
      <div className="two-col">
        <form
          className="panel form-panel"
          onSubmit={submit((x, f) => {
            if (!/^[A-Z]{3}$/.test(f.currency))
              throw Error('Валюта: три заглавные буквы');
            x.rates[f.currency] = f.rate;
            usd(100, f.currency, x);
            return x;
          })}
        >
          <h3>Ручные курсы</h3>
          <p>
            1 единица валюты = USD. Исторический USD операции фиксируется при
            записи.
          </p>
          <div className="finance-fields">
            {field('currency', 'Код валюты', 'text', 'EUR')}
            {field('rate', 'Курс в USD', 'text', '1.1')}
          </div>
          <button className="primary-btn">Сохранить курс</button>
          <p>
            {Object.entries(s.rates)
              .map(([k, v]) => `${k}: ${v}`)
              .join(' · ')}
          </p>
        </form>
        <form
          className="panel form-panel"
          onSubmit={submit((x, f) => {
            const a = {
              id: id(),
              name: f.name,
              currency: f.currency,
              type: f.type,
            };
            x.accounts.push(a);
            return add(x, {
              type: 'opening',
              account: a.id,
              amount: minor(f.balance),
              date: f.date,
            });
          })}
        >
          <h3>Добавить счёт</h3>
          <div className="finance-fields">
            {field('name', 'Название')}
            {field('currency', 'Валюта', 'text', 'USD')}
            <label className="field">
              Тип счёта
              <Select aria-label="Тип" name="type">
                <option>Дебетовая карта</option>
                <option>Наличные</option>
                <option>Банковский счёт</option>
                <option>Накопительный счёт</option>
                <option>Кошелёк</option>
              </Select>
            </label>
            {field('balance', 'Начальный остаток', 'text', '0')}
            {field(
              'date',
              'Дата остатка',
              'date',
              new Date().toLocaleDateString('en-CA'),
            )}
          </div>
          <button className="primary-btn">Создать</button>
        </form>
      </div>
      <div className="panel">
        <h3>Счета</h3>
        {s.accounts.map((a) => (
          <p key={a.id}>
            {a.name} · {a.type} · {(b.accounts[a.id] / 100).toFixed(2)}{' '}
            {a.currency}
          </p>
        ))}
      </div>
      <form
        className="panel form-panel"
        onSubmit={submit((x, f) => {
          if (
            !Number.isFinite(Number(f.rate)) ||
            Number(f.rate) < 0 ||
            Number(f.minimum) < 0 ||
            (Number(f.minimum) > 100 && f.minimumMode === 'percent')
          )
            throw Error('Некорректная ставка или платёж');
          const d = { ...f, id: id(), limit: minor(f.limit) };
          x.debts.push(d);
          return add(x, {
            type: 'debtOpening',
            debt: d.id,
            amount: minor(f.balance),
            date: f.date,
          });
        })}
      >
        <h3>Добавить долг</h3>
        <div className="finance-fields">
          {field('name', 'Название')}
          <label className="field">
            Тип
            <Select aria-label="Тип" name="type">
              <option value="card">Кредитка</option>
              <option value="loan">Кредит</option>
              <option value="personal">Личный долг</option>
            </Select>
          </label>
          {field('currency', 'Валюта', 'text', 'USD')}
          {field('balance', 'Текущий долг', 'text', '0')}
          {field('rate', 'Ставка %', 'number', '0')}
          <label className="field">
            Период ставки
            <Select aria-label="Период ставки" name="ratePeriod">
              <option value="year">Годовая</option>
              <option value="month">Месячная</option>
            </Select>
          </label>
          {field('minimum', 'Обязательный платёж', 'text', '0')}
          <label className="field">
            Режим обязательного платежа
            <Select aria-label="Режим обязательного платежа" name="minimumMode">
              <option value="fixed">Фиксированная сумма в валюте долга</option>
              <option value="percent">% от текущего долга</option>
            </Select>
          </label>
          {field('limit', 'Кредитный лимит (0 — нет)', 'text', '0')}
          {field(
            'date',
            'Дата остатка',
            'date',
            new Date().toLocaleDateString('en-CA'),
          )}
          {field('due', 'Следующий платёж', 'date')}
          {field('paymentDay', 'День платежа', 'number', '1')}
        </div>
        <button className="primary-btn">Создать долг</button>
      </form>
      <div className="panel">
        <h3>Долги и кредитки</h3>
        {s.debts.map((d) => {
          const v = b.debts[d.id],
            total = v.principal + v.interest + v.fees;
          return (
            <div key={d.id} className="hint-box">
              <b>
                {d.name} · {(total / 100).toFixed(2)} {d.currency}
              </b>
              <p>
                Основной долг {(v.principal / 100).toFixed(2)} · проценты{' '}
                {(v.interest / 100).toFixed(2)} · комиссии{' '}
                {(v.fees / 100).toFixed(2)} · выплачено{' '}
                {(v.paid / 100).toFixed(2)}
              </p>
              <p>
                Платёж {(minimum(d, v) / 100).toFixed(2)} · {d.due} · ставка{' '}
                {d.rate}% / {d.ratePeriod === 'year' ? 'год' : 'месяц'} ·
                доступный лимит{' '}
                {d.limit ? ((d.limit - total) / 100).toFixed(2) : '—'}
              </p>
              <p>
                Прогноз процентов за условный месяц:{' '}
                {(
                  (v.principal * Number(d.rate)) /
                  (d.ratePeriod === 'year' ? 1200 : 100) /
                  100
                ).toFixed(2)}{' '}
                {d.currency}. Не начисляется автоматически; льготный период не
                моделируется.
              </p>
            </div>
          );
        })}
      </div>
      <form
        className="panel form-panel"
        onSubmit={submit((x, f) => {
          const d = x.debts.find((d) => d.id === f.debt);
          if (!d) throw Error('Выберите долг');
          if (
            !Number.isFinite(Number(f.rate)) ||
            Number(f.rate) < 0 ||
            Number(f.minimum) < 0 ||
            (f.minimumMode === 'percent' && Number(f.minimum) > 100) ||
            Number(f.paymentDay) < 1 ||
            Number(f.paymentDay) > 31
          )
            throw Error('Проверьте параметры долга');
          Object.assign(d, {
            name: f.name,
            rate: f.rate,
            minimum: f.minimum,
            minimumMode: f.minimumMode,
            ratePeriod: f.ratePeriod,
            due: f.due,
            paymentDay: f.paymentDay,
            limit: minor(f.limit),
          });
          return x;
        })}
      >
        <h3>Изменить параметры долга</h3>
        <div className="finance-fields">
          {select('debt', s.debts)}
          {field('name', 'Новое название')}
          {field('rate', 'Ставка %', 'number', '0')}
          <label className="field">
            Период ставки
            <Select aria-label="Период ставки" name="ratePeriod">
              <option value="year">Годовая</option>
              <option value="month">Месячная</option>
            </Select>
          </label>
          {field('minimum', 'Обязательный платёж', 'text', '0')}
          <label className="field">
            Режим обязательного платежа
            <Select aria-label="Режим обязательного платежа" name="minimumMode">
              <option value="fixed">Фиксированная сумма</option>
              <option value="percent">Процент</option>
            </Select>
          </label>
          {field('limit', 'Лимит', 'text', '0')}
          {field('due', 'Следующий платёж', 'date')}
          {field('paymentDay', 'День платежа', 'number', '1')}
        </div>
        <button className="secondary-btn">Обновить параметры</button>
        <p>Остаток меняется через операции в журнале.</p>
      </form>
      <form
        className="panel form-panel"
        onSubmit={submit((x, f) => {
          x.categories.push({ id: id(), name: f.name });
          return x;
        })}
      >
        <h3>Категории</h3>
        {field('name', 'Название категории')}
        <button className="secondary-btn">Добавить</button>
        <p>{s.categories.map((c) => c.name).join(' · ')}</p>
      </form>
      <form
        key={edit?.id || 'new'}
        className="panel form-panel"
        onSubmit={submit((x, f) => {
          if (edit) x.operations = x.operations.filter((o) => o.id !== edit.id);
          const o = { ...f, amount: minor(f.amount) };
          if (f.type === 'transfer') o.received = minor(f.received);
          if (f.type === 'repayment') {
            for (const k of ['principal', 'interest', 'fees', 'cash'])
              o[k] = minor(f[k]);
            o.cashUsd = usd(
              o.cash,
              x.accounts.find((a) => a.id === o.account).currency,
              x,
            );
          }
          const next = add(x, o);
          Edit(null);
          return next;
        })}
      >
        <h3>{edit ? 'Редактировать операцию' : 'Новая операция'}</h3>
        <p>
          Погашение: сумма в валюте долга, списание в валюте счёта. Компоненты
          должны совпасть с суммой; проценты и комиссии сначала начисляются
          отдельно.
        </p>
        <div className="finance-fields">
          <label className="field">
            Тип
            <Select
              aria-label="Тип"
              name="type"
              defaultValue={edit?.type || 'expense'}
            >
              {Object.entries(labels).map(([k, v]) => (
                <option key={k} value={k}>
                  {v}
                </option>
              ))}
            </Select>
          </label>
          {field(
            'date',
            'Дата',
            'date',
            edit?.date || new Date().toLocaleDateString('en-CA'),
          )}
          {field('title', 'Описание', 'text', edit?.title || 'Операция')}
          {field(
            'amount',
            'Сумма',
            'text',
            edit ? String(edit.amount / 100) : '0',
          )}
          <label className="field">
            Счёт
            <Select
              aria-label="Счёт"
              name="account"
              defaultValue={edit?.account || ''}
            >
              <option value="">Не применяется</option>
              {s.accounts.map((a) => (
                <option value={a.id} key={a.id}>
                  {a.name} · {a.currency}
                </option>
              ))}
            </Select>
          </label>
          <label className="field">
            Долг
            <Select
              aria-label="Долг"
              name="debt"
              defaultValue={edit?.debt || ''}
            >
              <option value="">Не применяется</option>
              {s.debts.map((a) => (
                <option value={a.id} key={a.id}>
                  {a.name} · {a.currency}
                </option>
              ))}
            </Select>
          </label>
          <label className="field">
            Категория
            <Select
              aria-label="Категория"
              name="category"
              defaultValue={edit?.category || ''}
            >
              <option value="">Без категории</option>
              {s.categories.map((a) => (
                <option key={a.id} value={a.id}>
                  {a.name}
                </option>
              ))}
            </Select>
          </label>
          <label className="field">
            Счёт назначения
            <Select
              aria-label="Счёт назначения"
              name="to"
              defaultValue={edit?.to || ''}
            >
              <option value="">Для перевода</option>
              {s.accounts.map((a) => (
                <option key={a.id} value={a.id}>
                  {a.name}
                </option>
              ))}
            </Select>
          </label>
          {['received', 'principal', 'interest', 'fees', 'cash'].map((k, i) =>
            field(
              k,
              [
                'Получено при переводе',
                'Основной долг',
                'Проценты в платеже',
                'Комиссии в платеже',
                'Списано со счёта',
              ][i],
              'text',
              String((edit?.[k] || 0) / 100),
            ),
          )}
        </div>
        <div className="form-actions">
          <button className="primary-btn">Сохранить операцию</button>
          {edit && (
            <button
              type="button"
              className="secondary-btn"
              onClick={() => Edit(null)}
            >
              Отмена
            </button>
          )}{' '}
        </div>
      </form>
      <div className="panel table-panel">
        <h3>Единый журнал</h3>
        <Input
          aria-label="Поиск по журналу"
          placeholder="Поиск по описанию или дате"
          value={filter}
          onChange={(e) => F(e.target.value)}
        />
        <table>
          <thead>
            <tr>
              <th>Дата</th>
              <th>Описание</th>
              <th>Тип</th>
              <th>Сумма</th>
              <th>USD на дату записи</th>
              <th>Действия</th>
            </tr>
          </thead>
          <tbody>
            {[...s.operations]
              .reverse()
              .filter((o) => (o.title + ' ' + o.date).includes(filter))
              .map((o) => (
                <tr key={o.id}>
                  <td>{o.date}</td>
                  <td>{o.title}</td>
                  <td>{labels[o.type]}</td>
                  <td>{(o.amount / 100).toFixed(2)}</td>
                  <td>{money(o.usd)}</td>
                  <td>
                    <button className="text-btn" onClick={() => Edit(o)}>
                      Изменить
                    </button>
                    <button
                      className="text-btn"
                      onClick={() =>
                        apply((x) => ({
                          ...x,
                          operations: x.operations.filter((a) => a.id !== o.id),
                        }))
                      }
                    >
                      Удалить
                    </button>
                  </td>
                </tr>
              ))}
          </tbody>
        </table>
      </div>
    </>
  );
}
