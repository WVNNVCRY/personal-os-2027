import React, { useState, useRef, useEffect } from 'react';

import { Eye, EyeOff } from 'lucide-react';
import FinanceHelp, { HelpButton, HelpLink } from './FinanceHelp.jsx';
import FinanceDialog from '../components/FinanceDialog';
import Accounts, {
  AccountForm,
  AccountDetails,
  AccountMaintenance,
} from './Accounts.jsx';
import Debts from './Debts.jsx';
import RatesPanel from './RatesPanel.jsx';
import HistoricalValuation from './HistoricalValuation.jsx';
import Categories from './Categories.jsx';
import Journal from './Journal.jsx';
import EntityContext from './EntityContext.jsx';
import OperationEditor from './OperationEditor.jsx';
import { emptyFilters, monthFilters } from './journal';
import { saveOperation, deleteOperation, operationPreview } from './operations';
import { archiveAccount, deleteAccount, accountActionReason } from './accounts';
import { balances, currentTotals, safeDifference } from './core';
import { plannedPayments } from './debts';
import { mutate, snapshot } from './store';
import './journal.css';
const money = (n) =>
  new Intl.NumberFormat('ru-RU', { style: 'currency', currency: 'RUB' }).format(
    n / 100,
  );
export default function Finance(props) {
  return (
    <FinanceHelp>
      <FinanceContent {...props} />
    </FinanceHelp>
  );
}
function FinanceContent({ state: s, onChange, rateStatus }) {
  const [error, E] = useState(''),
    [busy, Busy] = useState(false),
    [accountWindow, SetAccountWindow] = useState(null),
    [editWindow, EditWindow] = useState(null),
    [deleteWindow, DeleteWindow] = useState(null),
    [rootFilters, RootFilters] = useState(monthFilters),
    [tab, Tab] = useState(() => {
      try {
        const saved = sessionStorage.getItem('finance-tab');
        return [
          'journal',
          'accounts',
          'debts',
          'overview',
          'settings',
        ].includes(saved)
          ? saved
          : 'journal';
      } catch {
        return 'journal';
      }
    }),
    [createAccount, CreateAccount] = useState(false),
    [createOperation, CreateOperation] = useState(false),
    [accountFilters, AccountFilters] = useState(emptyFilters),
    [rootNotice, RN] = useState(''),
    [accountNotice, AN] = useState(''),
    [debtModalOpen, DebtModalOpen] = useState(false),
    [categoryModalOpen, CategoryModalOpen] = useState(false),
    [newType, NewType] = useState('expense');
  useEffect(() => {
    try {
      sessionStorage.setItem('finance-tab', tab);
    } catch {}
  }, [tab]);
  const saving = useRef(false),
    editOpener = useRef(null),
    deleteOpener = useRef(null);
  const formOpen = !!(
    accountWindow ||
    editWindow ||
    deleteWindow ||
    createAccount ||
    createOperation ||
    categoryModalOpen
  );
  const baseline = useRef(null);
  useEffect(() => {
    if (!formOpen) baseline.current = null;
    else baseline.current ??= s;
  }, [formOpen, s]);
  if (!s) return <p>Открытие IndexedDB…</p>;
  const b = balances(s),
    hidden = !!s.preferences?.hideAmounts;
  const display = (n) =>
    hidden ? '••••••' : n === null ? 'Нужен курс' : money(n);
  const { assets, liabilities, net } = currentTotals(s);
  const cutoff = new Date();
  cutoff.setDate(cutoff.getDate() + 30);
  const planned = plannedPayments(s, cutoff.toLocaleDateString('en-CA'));
  const apply = async (fn, source = baseline.current ?? s, onConflict) => {
    if (saving.current) return false;
    saving.current = true;
    Busy(true);
    try {
      const next = await mutate(fn, source);
      baseline.current = next;
      onChange(next);
      E('');
      return true;
    } catch (error) {
      if (
        error.status === 'conflict' &&
        error.current &&
        error.code === 'stale_base'
      ) {
        if (formOpen) baseline.current = error.current;
        onConflict?.(error.current);
      }
      try {
        const current = await snapshot();
        if (current) onChange(current);
      } catch {}
      E(error.message);
      return false;
    } finally {
      saving.current = false;
      Busy(false);
    }
  };
  const closeAccount = () => {
    if (!saving.current) {
      SetAccountWindow(null);
      E('');
    }
  };
  const backToDetails = (notice = '') => {
    E('');
    SetAccountWindow((w) =>
      w ? { id: w.id, screen: 'details', notice } : null,
    );
  };
  const openAccount = async (id, action = 'details', options = {}) => {
    if (saving.current) return;
    E('');
    const account = s.accounts.find((a) => a.id === id);
    if (!account) {
      E('Счёт больше не существует');
      return;
    }
    const reason = accountActionReason(s, account, action);
    if (reason) {
      E(reason);
      return;
    }
    if (
      ['income', 'expense', 'refund', 'transfer', 'repayment'].includes(action)
    ) {
      SetAccountWindow({
        id,
        screen: 'operation',
        type: action,
        key: Date.now(),
      });
      return;
    }
    if (action === 'history') {
      AccountFilters({ ...emptyFilters(), to: options.date || '' });
      AN('');
      SetAccountWindow({ id, screen: 'history' });
      return;
    }
    if (action === 'archive') {
      if (!account.archived && b.accounts[id] !== 0) {
        SetAccountWindow({ id, screen: 'archive' });
        return;
      }
      if (await apply((x) => archiveAccount(x, id)))
        SetAccountWindow((w) =>
          w ? { id, screen: 'details', notice: 'Статус счёта обновлён' } : null,
        );
      return;
    }
    if (action === 'delete') {
      if (
        window.confirm('Удалить неиспользованный счёт?') &&
        (await apply((x) => deleteAccount(x, id)))
      )
        closeAccount();
      return;
    }
    SetAccountWindow({ id, screen: action });
  };
  const editOperation = (operation, opener, context) => {
    E('');
    editOpener.current = opener;
    EditWindow({ operation, context });
  };
  const removeOperation = (operation, opener, context) => {
    E('');
    deleteOpener.current = opener;
    DeleteWindow({ operation, context });
  };
  const journal = (context) => (
    <Journal
      state={s}
      accountId={context === 'account' ? accountWindow.id : undefined}
      filters={context === 'account' ? accountFilters : rootFilters}
      setFilters={context === 'account' ? AccountFilters : RootFilters}
      notice={context === 'account' ? accountNotice : rootNotice}
      hidden={hidden}
      busy={busy}
      onEdit={(o, opener) => editOperation(o, opener, context)}
      onDelete={(o, opener) => removeOperation(o, opener, context)}
    />
  );
  return (
    <>
      <div className="page-heading">
        <div>
          <h1>Финансы 2.0</h1>
          <p>Записывайте покупки, следите за счетами и платежами</p>
        </div>
        <HelpButton />
      </div>
      <button
        className="secondary-btn privacy-toggle"
        aria-pressed={hidden}
        onClick={() =>
          apply((x) => ({
            ...x,
            preferences: { ...x.preferences, hideAmounts: !hidden },
          }))
        }
      >
        {hidden ? <Eye size={16} /> : <EyeOff size={16} />}{' '}
        {hidden ? 'Показать суммы' : 'Скрыть суммы'}
      </button>
      {error &&
        !accountWindow &&
        !debtModalOpen &&
        !categoryModalOpen &&
        !editWindow &&
        !deleteWindow &&
        !createAccount &&
        !createOperation && (
          <div role="alert" className="hint-box">
            {error}
          </div>
        )}
      <nav className="finance-tabs" aria-label="Разделы финансов">
        {[
          ['journal', 'Журнал'],
          ['accounts', 'Счета'],
          ['debts', 'Долги и кредитки'],
          ['overview', 'Обзор'],
          ['settings', 'Настройки финансов'],
        ].map(([key, label]) => (
          <button
            key={key}
            type="button"
            className={tab === key ? 'primary-btn' : 'secondary-btn'}
            aria-current={tab === key ? 'page' : undefined}
            onClick={() => {
              Tab(key);
              E('');
            }}
          >
            {label}
          </button>
        ))}
      </nav>
      {(b.unvalued > 0 || s.pending.length > 0) && tab !== 'settings' && (
        <p className="hint-box">
          Итоги могут быть неполными: есть старые записи для сверки.{' '}
          <button className="text-btn" onClick={() => Tab('settings')}>
            Открыть сверку
          </button>
        </p>
      )}
      <section hidden={tab !== 'overview'} aria-label="Обзор финансов">
        <div className="finance-summary">
          {[
            ['Активы', assets],
            ['Долги', liabilities],
            ['Чистый капитал', net],
            ['Доходы за всё время', b.income],
            ['Расходы за всё время', b.expense],
            ['Денежный поток за всё время', b.cashflow],
            ['Корректировки остатков', b.adjustments],
            [
              'Обязательства до 30 дней',
              planned.unvalued ? null : planned.total,
            ],
            [
              'После этих обязательств',
              planned.unvalued ? null : safeDifference(assets, planned.total),
            ],
          ].map(([k, v]) => (
            <div key={k}>
              <small>{k}</small>
              <strong>{display(v)}</strong>
            </div>
          ))}
        </div>
      </section>
      <section hidden={tab !== 'settings'} aria-label="Настройки финансов">
        <RatesPanel state={s} onChange={onChange} status={rateStatus} />
        <HistoricalValuation state={s} apply={apply} />
        {b.unvalued > 0 && (
          <p className="hint-box">
            Исторические итоги частичные: {b.unvalued} записей без оценки в RUB.
          </p>
        )}
        {s.pending.length > 0 && (
          <div className="panel">
            <h3>Миграция: требуется сверка ({s.pending.length})</h3>
            <p>
              Старые записи сохранены без изменений. В них нет связей со счетами
              и распределения погашений. Они не включены в новые расчёты.
              Внесите подтверждённые операции вручную; исходные записи остаются
              в резервной копии.
            </p>
            <details>
              <summary>Исходные записи</summary>
              <pre>{JSON.stringify(s.pending, null, 2)}</pre>
            </details>
          </div>
        )}
        <Categories
          state={s}
          apply={apply}
          busy={busy}
          error={error}
          clearError={() => E('')}
          onDialogChange={CategoryModalOpen}
        />
      </section>
      <section hidden={tab !== 'accounts'} aria-label="Счета">
        <button
          className="primary-btn finance-add"
          onClick={() => {
            E('');
            CreateAccount(true);
          }}
        >
          Добавить счёт
        </button>
        <Accounts
          state={s}
          apply={apply}
          hidden={hidden}
          busy={busy}
          onOpen={openAccount}
        />
      </section>
      <section hidden={tab !== 'debts'} aria-label="Долги и кредитки">
        <Debts state={s} onChange={onChange} onDialogChange={DebtModalOpen} />
      </section>
      <section hidden={tab !== 'journal'} aria-label="Журнал финансов">
        <div className="finance-daily-heading">
          <div>
            <h2>Журнал</h2>
            <p className="small-note">
              Расходы, поступления и переводы — в одном месте.
            </p>
          </div>
          <button
            className="primary-btn"
            onClick={() => {
              E('');
              NewType('expense');
              CreateOperation(true);
            }}
          >
            Добавить операцию
          </button>
        </div>
        {!s.accounts.some((a) => !a.archived) && (
          <div className="hint-box">
            <p>Для начала добавьте счёт с текущим остатком. Это не доход.</p>
            <button
              className="secondary-btn"
              onClick={() => {
                Tab('accounts');
                CreateAccount(true);
              }}
            >
              Создать первый счёт
            </button>
          </div>
        )}
        {journal('root')}
      </section>
      {createAccount && (
        <FinanceDialog
          title="Новый счёт"
          className="entity-dialog"
          busy={busy}
          onClose={() => {
            if (!saving.current) {
              CreateAccount(false);
              E('');
            }
          }}
        >
          {error && (
            <p className="hint-box" role="alert">
              {error}
            </p>
          )}
          <AccountForm
            state={s}
            apply={apply}
            close={() => {
              CreateAccount(false);
              E('');
            }}
            onSaved={() => {
              CreateAccount(false);
              Tab('accounts');
            }}
          />
        </FinanceDialog>
      )}
      {createOperation && (
        <FinanceDialog
          title="Добавить операцию"
          className="entity-dialog"
          busy={busy}
          onClose={() => {
            if (!saving.current) {
              CreateOperation(false);
              E('');
            }
          }}
        >
          {error && (
            <p className="hint-box" role="alert">
              {error}
            </p>
          )}
          <OperationEditor
            state={s}
            hidden={hidden}
            type={newType}
            onTypeChange={NewType}
            busy={busy}
            onCancel={() => {
              CreateOperation(false);
              E('');
            }}
            onSave={async (fields) => {
              if (await apply((x) => saveOperation(x, fields))) {
                RN('Операция сохранена. Фильтры могут скрывать новую запись.');
                CreateOperation(false);
                return true;
              }
              return false;
            }}
          />
        </FinanceDialog>
      )}
      {accountWindow && (
        <FinanceDialog
          className="entity-dialog"
          title={`${{ details: 'Счёт', operation: 'Операция', history: 'Операции', edit: 'Редактировать счёт', opening: 'Начальный остаток', check: 'Сверка остатка', archive: 'Архивирование' }[accountWindow.screen]} · ${s.accounts.find((a) => a.id === accountWindow.id)?.name || 'Счёт'}`}
          busy={busy}
          onClose={closeAccount}
          onBack={
            accountWindow.screen === 'details'
              ? undefined
              : () => backToDetails()
          }
          viewKey={`${accountWindow.id}:${accountWindow.screen}:${accountWindow.key || ''}`}
        >
          {accountWindow.screen !== 'details' &&
            (() => {
              const a = s.accounts.find((a) => a.id === accountWindow.id);
              return (
                a && (
                  <EntityContext
                    entity={a}
                    kind="account"
                    type={a.type}
                    value={
                      hidden
                        ? '••••••'
                        : new Intl.NumberFormat('ru-RU', {
                            style: 'currency',
                            currency: a.currency,
                          }).format(b.accounts[a.id] / 100)
                    }
                    label={
                      accountWindow.screen === 'operation'
                        ? {
                            income: 'Пополнение',
                            expense: 'Списание',
                            refund: 'Возврат',
                            transfer: 'Перевод',
                            repayment: 'Погашение',
                          }[accountWindow.type]
                        : {
                            history: 'История',
                            edit: 'Настройки',
                            opening: 'Начальный остаток',
                            check: 'Сверка',
                            archive: 'Архивирование',
                          }[accountWindow.screen]
                    }
                  />
                )
              );
            })()}
          <div className="entity-action-body" key={accountWindow.screen}>
            {error && !editWindow && !deleteWindow && (
              <p className="hint-box" role="alert">
                {error}
              </p>
            )}
            {!s.accounts.some((a) => a.id === accountWindow.id) ? (
              <p>Счёт больше не существует.</p>
            ) : accountWindow.screen === 'details' ? (
              <AccountDetails
                state={s}
                accountId={accountWindow.id}
                hidden={hidden}
                busy={busy}
                notice={accountWindow.notice}
                onAction={(action, options) =>
                  openAccount(accountWindow.id, action, options)
                }
              />
            ) : accountWindow.screen === 'history' ? (
              journal('account')
            ) : accountWindow.screen === 'operation' ? (
              <OperationEditor
                key={accountWindow.key}
                state={s}
                lockedType={accountWindow.type}
                accountId={accountWindow.id}
                hidden={hidden}
                busy={busy}
                onCancel={() => backToDetails()}
                onSave={async (fields) => {
                  if (await apply((x) => saveOperation(x, fields))) {
                    backToDetails('Операция сохранена');
                    return true;
                  }
                  return false;
                }}
              />
            ) : accountWindow.screen === 'archive' ? (
              <div className="panel form-panel">
                <p>
                  Убрать счёт в архив? Его остаток{' '}
                  {hidden
                    ? '••••••'
                    : new Intl.NumberFormat('ru-RU', {
                        style: 'currency',
                        currency: s.accounts.find(
                          (a) => a.id === accountWindow.id,
                        ).currency,
                      }).format(b.accounts[accountWindow.id] / 100)}{' '}
                  останется в активах и общей аналитике. История сохранится.
                </p>
                <HelpLink topic="archive" />
                <button
                  className="primary-btn"
                  disabled={busy}
                  onClick={async () => {
                    if (await apply((x) => archiveAccount(x, accountWindow.id)))
                      backToDetails('Статус счёта обновлён');
                  }}
                >
                  Подтвердить архивирование
                </button>
                <button
                  className="secondary-btn"
                  onClick={() => backToDetails()}
                >
                  Отмена
                </button>
              </div>
            ) : (
              <AccountMaintenance
                key={accountWindow.id + accountWindow.screen}
                screen={accountWindow.screen}
                accountId={accountWindow.id}
                state={s}
                apply={apply}
                hidden={hidden}
                busy={busy}
                onBack={() => backToDetails()}
                onSaved={backToDetails}
                onAction={(action, options) =>
                  openAccount(accountWindow.id, action, options)
                }
              />
            )}
          </div>
        </FinanceDialog>
      )}
      {editWindow && (
        <FinanceDialog
          title="Изменить операцию"
          busy={busy}
          onClose={() => {
            if (!saving.current) {
              EditWindow(null);
              E('');
            }
          }}
          returnFocus={() =>
            editOpener.current?.isConnected
              ? editOpener.current
              : document.querySelector(
                  editWindow.context === 'account'
                    ? '#account-journal input'
                    : '#finance-journal input',
                )
          }
          viewKey={editWindow.operation.id}
        >
          {error && (
            <p className="hint-box" role="alert">
              {error}
            </p>
          )}
          <OperationEditor
            key={editWindow.operation.id}
            state={s}
            previous={editWindow.operation}
            hidden={hidden}
            busy={busy}
            onCancel={() => {
              EditWindow(null);
              E('');
            }}
            onSave={async (fields) => {
              if (
                await apply((x) =>
                  saveOperation(
                    x,
                    fields,
                    editWindow.operation.id,
                    editWindow.operation,
                  ),
                )
              ) {
                (editWindow.context === 'account' ? AN : RN)(
                  `Операция сохранена: «${fields.title}». Остатки пересчитаны. Фильтры сохранены и могут скрывать запись.`,
                );
                EditWindow(null);
                return true;
              }
              return false;
            }}
          />
        </FinanceDialog>
      )}
      {deleteWindow && (
        <FinanceDialog
          title="Удалить операцию"
          busy={busy}
          onClose={() => {
            if (!saving.current) {
              DeleteWindow(null);
              E('');
            }
          }}
          returnFocus={() =>
            deleteOpener.current?.isConnected
              ? deleteOpener.current
              : document.querySelector(
                  deleteWindow.context === 'account'
                    ? '#account-journal input'
                    : '#finance-journal input',
                )
          }
          viewKey={deleteWindow.operation.id}
        >
          <HelpLink topic="journal-delete" />
          <p>
            Удалить «{deleteWindow.operation.title}» от{' '}
            {deleteWindow.operation.date}? Остатки, доходы, расходы, денежный
            поток и связанные обязательства будут пересчитаны. Это удаление
            записи, а не отмена банковского платежа. Нарушение истории будет
            отклонено.
          </p>
          {error && (
            <p className="hint-box" role="alert">
              {error}
            </p>
          )}
          <button
            className="primary-btn"
            disabled={busy}
            onClick={async () => {
              if (
                await apply((x) =>
                  deleteOperation(
                    x,
                    deleteWindow.operation.id,
                    deleteWindow.operation,
                  ),
                )
              ) {
                (deleteWindow.context === 'account' ? AN : RN)(
                  'Операция удалена, остатки пересчитаны.',
                );
                DeleteWindow(null);
              }
            }}
          >
            Подтвердить удаление операции
          </button>
          <button
            className="secondary-btn"
            disabled={busy}
            onClick={() => {
              DeleteWindow(null);
              E('');
            }}
          >
            Отмена
          </button>
        </FinanceDialog>
      )}
    </>
  );
}
