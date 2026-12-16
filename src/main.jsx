import useRates from './finance/useRates';
import ResetDataDialog from './components/ResetDataDialog';
import { APP_STORAGE_KEY, readResetId, resetLocalData } from './storage/reset';
import Select from './components/Select';
import Input from './components/Input';
import React, { useEffect, useMemo, useRef, useState } from 'react';
import { createRoot } from 'react-dom/client';
import {
  Activity,
  ArrowDownRight,
  ArrowUpRight,
  BookOpen,
  CalendarDays,
  CarFront,
  Check,
  ChevronDown,
  CircleDollarSign,
  Download,
  Dumbbell,
  FileUp,
  Flag,
  Goal,
  House,
  Languages,
  LayoutDashboard,
  ListTodo,
  Moon,
  Palette,
  Plus,
  Search,
  Settings,
  Sun,
  Target,
  Trash2,
  TrendingDown,
  Wallet,
  X,
} from 'lucide-react';
import {
  Area,
  AreaChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
  BarChart,
  Bar,
} from 'recharts';
import './style.css';
import './components/controls.css';
import FinanceV2 from './finance/Finance';
import { initialize, snapshot, mutate } from './finance/store';
import { balances, usd, migrate } from './finance/core';

const initial = {
  theme: 'dark',
  active: 'overview',
  goals: [
    {
      id: 1,
      title: 'Закрыть долги',
      category: 'Финансы',
      why: 'Освободить доход от процентов и платежей',
      target: 'Полностью погасить задолженность $10 000+',
      deadline: '2027-12-31',
      priority: 'Высокий',
      status: 'В процессе',
      progress: 0,
    },
    {
      id: 2,
      title: 'Ремонт в квартире родителей',
      category: 'Семья',
      why: 'Обновить родительскую квартиру',
      target: 'Завершить ремонт в рамках бюджета $5 000',
      deadline: '2027-10-31',
      priority: 'Высокий',
      status: 'Не начато',
      progress: 0,
    },
    {
      id: 3,
      title: 'Переехать в съёмную квартиру',
      category: 'Самостоятельность',
      why: 'Начать самостоятельную жизнь',
      target: 'Переезд ближе к концу года',
      deadline: '2027-12-01',
      priority: 'Высокий',
      status: 'Не начато',
      progress: 0,
    },
    {
      id: 4,
      title: '10 км быстрее 40 минут',
      category: 'Спорт',
      why: 'Развить скорость и выносливость',
      target: '10 км < 40:00; текущий результат < 45:00',
      deadline: '2027-12-31',
      priority: 'Высокий',
      status: 'В процессе',
      progress: 0,
    },
    {
      id: 5,
      title: 'Улучшить физическую форму',
      category: 'Спорт',
      why: 'Сильное, здоровое и эстетичное тело',
      target: 'Регулярный бег и силовые тренировки',
      deadline: '2027-12-31',
      priority: 'Средний',
      status: 'В процессе',
      progress: 0,
    },
    {
      id: 6,
      title: 'Английский B1 → B2',
      category: 'Образование',
      why: 'Свободнее понимать контент и общаться',
      target: 'Уверенный B1, амбиция — B2',
      deadline: '2027-12-31',
      priority: 'Высокий',
      status: 'В процессе',
      progress: 0,
    },
    {
      id: 7,
      title: 'Получить водительские права',
      category: 'Навыки',
      why: 'Мобильность и независимость',
      target: 'Сдать экзамены и получить удостоверение',
      deadline: '2027-12-31',
      priority: 'Средний',
      status: 'Не начато',
      progress: 0,
    },
    {
      id: 8,
      title: 'Прочитать 12 книг',
      category: 'Развитие',
      why: 'Регулярно читать и расширять кругозор',
      target: '12 законченных книг за год',
      deadline: '2027-12-31',
      priority: 'Средний',
      status: 'В процессе',
      progress: 0,
    },
    {
      id: 9,
      title: 'Найти творческое направление',
      category: 'Творчество',
      why: 'Найти занятие, которое увлекает',
      target: 'Попробовать 3 направления и завершить 1 проект',
      deadline: '2027-12-31',
      priority: 'Средний',
      status: 'Не начато',
      progress: 0,
    },
  ],
  debts: [],
  transactions: [],
  runs: [],
  books: [],
  tasks: [],
  habits: [],
  monthly: [],
  notes: '',
};
const nav = [
  ['overview', 'Обзор', LayoutDashboard],
  ['goals', 'Цели и проекты', Target],
  ['finance', 'Финансы', Wallet],
  ['sport', 'Спорт', Activity],
  ['english', 'Английский', Languages],
  ['reading', 'Книги', BookOpen],
  ['planning', 'Планирование', CalendarDays],
  ['creative', 'Творчество', Palette],
];
const money = (n) =>
  new Intl.NumberFormat('en-US', {
    style: 'currency',
    currency: 'USD',
    maximumFractionDigits: 0,
  }).format(Number(n) || 0);
const today = () => new Date().toISOString().slice(0, 10);
function App() {
  const [data, setData] = useState(() => {
    try {
      return {
        ...initial,
        ...JSON.parse(localStorage.getItem(APP_STORAGE_KEY) || '{}'),
      };
    } catch {
      return initial;
    }
  });
  const resetVersion = useRef(data.resetId || '');
  const [finance, setFinance] = useState(null);
  const rateStatus = useRates(finance, setFinance);
  useEffect(() => {
    initialize(data)
      .then(setFinance)
      .catch((e) => alert('Финансовая база: ' + e.message));
  }, []);
  const [modal, setModal] = useState(null);
  const [query, setQuery] = useState('');
  const [toast, setToast] = useState('');
  useEffect(() => {
    if (
      readResetId(localStorage.getItem(APP_STORAGE_KEY)) !==
      resetVersion.current
    ) {
      window.location.reload();
      return;
    }
    localStorage.setItem(APP_STORAGE_KEY, JSON.stringify(data));
    document.documentElement.dataset.theme = data.theme;
  }, [data]);
  useEffect(() => {
    const syncReset = (event) => {
      if (
        event.key === APP_STORAGE_KEY &&
        readResetId(event.newValue) !== resetVersion.current
      )
        window.location.reload();
    };
    window.addEventListener('storage', syncReset);
    return () => window.removeEventListener('storage', syncReset);
  }, []);
  const clearData = async () => {
    const cleared = {
      ...structuredClone(initial),
      goals: [],
      theme: data.theme,
      active: 'settings',
      resetId: crypto.randomUUID(),
    };
    const clearedFinance = await resetLocalData(cleared);
    resetVersion.current = cleared.resetId;
    setFinance(clearedFinance);
    setData(cleared);
    setModal(null);
    setQuery('');
    notify('Данные очищены');
  };
  const update = (k, v) => setData((d) => ({ ...d, [k]: v }));
  const notify = (t) => {
    setToast(t);
    setTimeout(() => setToast(''), 2200);
  };
  const exportData = async () => {
    try {
      const blob = new Blob(
        [
          JSON.stringify(
            { format: 'personal-os-2', app: data, finance: await snapshot() },
            null,
            2,
          ),
        ],
        { type: 'application/json' },
      );
      const a = document.createElement('a');
      a.href = URL.createObjectURL(blob);
      a.download = 'personal-os-backup.json';
      a.click();
      URL.revokeObjectURL(a.href);
      notify('Резервная копия скачана');
    } catch (e) {
      notify(e.message);
    }
  };
  const importData = (e) => {
    const f = e.target.files?.[0];
    if (!f) return;
    const r = new FileReader();
    r.onload = async () => {
      try {
        const parsed = JSON.parse(r.result);
        const app = parsed.format === 'personal-os-2' ? parsed.app : parsed;
        if (!app || !Array.isArray(app.goals) || !Array.isArray(app.tasks))
          throw Error('Неверный формат резервной копии');
        if (parsed.finance) setFinance(await mutate(() => parsed.finance));
        else setFinance(await mutate(() => migrate(app)));
        setData({ ...initial, ...app, resetId: resetVersion.current });
        notify('Данные восстановлены');
      } catch (e) {
        notify(e.message);
      }
    };
    r.readAsText(f);
  };
  const fb = finance ? balances(finance) : null;
  const income = (fb?.income || 0) / 100,
    essentials = 0,
    discretionary = 0,
    debtPayment = 0;
  const totalDebt = finance
    ? Object.entries(fb.debts).reduce(
        (n, [k, v]) =>
          n +
          usd(
            v.principal + v.interest + v.fees,
            finance.debts.find((d) => d.id === k).currency,
            finance,
          ),
        0,
      ) / 100
    : 0;
  const paidDebt = data.debts.reduce((s, x) => s + Number(x.paid || 0), 0);
  const spent = data.transactions.reduce(
    (s, x) => s + Number(x.amount || 0),
    0,
  );
  const avgPace = data.runs.length
    ? data.runs.reduce((s, r) => s + Number(r.minutes || 0), 0) /
      data.runs.reduce((s, r) => s + Number(r.km || 0), 0)
    : 0;
  const completed = data.goals.filter((g) => g.status === 'Выполнено').length;
  const pageTitle = nav.find((n) => n[0] === data.active)?.[1] || 'Обзор';
  return (
    <div className="app-shell">
      <aside className="sidebar">
        <div className="brand">
          <div className="brand-mark">P</div>
          <div>
            <b>PERSONAL OS</b>
            <small>YOUR LIFE, ORGANIZED</small>
          </div>
        </div>
        <div className="workspace-label">
          WORKSPACE <span>2027</span>
        </div>
        <nav>
          {nav.map(([id, label, Icon]) => (
            <button
              key={id}
              className={data.active === id ? 'nav-item active' : 'nav-item'}
              onClick={() => update('active', id)}
            >
              <Icon size={17} />
              <span>{label}</span>
              {id === 'goals' && <em>{data.goals.length}</em>}
            </button>
          ))}
        </nav>
        <div className="sidebar-bottom">
          <div className="local-card">
            <div className="local-dot" />
            <div>
              <b>Локальное хранилище</b>
              <small>Данные только на этом устройстве</small>
            </div>
          </div>
          <button
            className="nav-item"
            onClick={() => update('active', 'settings')}
          >
            <Settings size={17} />
            Настройки
          </button>
        </div>
      </aside>
      <main className="main">
        <header className="topbar">
          <div className="breadcrumbs">
            PERSONAL OS <span>/</span> 2027 <span>/</span> <b>{pageTitle}</b>
          </div>
          <div className="top-actions">
            <div className="date-label">
              {new Date().toLocaleDateString('ru-RU', {
                day: 'numeric',
                month: 'long',
                year: 'numeric',
              })}
            </div>
            <button
              className="icon-btn"
              title="Переключить тему"
              onClick={() =>
                update('theme', data.theme === 'dark' ? 'light' : 'dark')
              }
            >
              {data.theme === 'dark' ? <Sun size={18} /> : <Moon size={18} />}
            </button>
            <button className="avatar">A</button>
          </div>
        </header>
        <div className="content">
          {data.active === 'overview' && (
            <>
              <div className="page-heading">
                <div>
                  <div className="eyebrow">MONDAY MINDSET · ANNUAL SYSTEM</div>
                  <h1>
                    Твой 2027 год<span>.</span>
                  </h1>
                  <p>
                    Большие изменения складываются из небольших последовательных
                    действий.
                  </p>
                </div>
                <button
                  className="primary-btn"
                  onClick={() => setModal({ type: 'task' })}
                >
                  <Plus size={16} /> Новая задача
                </button>
              </div>
              <section className="hero-card">
                <div className="hero-copy">
                  <div className="hero-kicker">
                    <Flag size={14} /> ГЛАВНЫЙ ФОКУС ГОДА
                  </div>
                  <h2>
                    Построить жизнь,
                    <br />к которой стремишься.
                  </h2>
                  <p>
                    Финансовая устойчивость, самостоятельность, здоровье и
                    развитие.
                  </p>
                  <button
                    className="hero-link"
                    onClick={() => update('active', 'goals')}
                  >
                    Посмотреть цели <ArrowUpRight size={15} />
                  </button>
                </div>
                <div className="hero-stats">
                  <div>
                    <small>Целей выполнено</small>
                    <strong>
                      {completed}
                      <i> / {data.goals.length}</i>
                    </strong>
                  </div>
                  <div className="hero-progress">
                    <div
                      style={{
                        width: `${data.goals.length ? (completed / data.goals.length) * 100 : 0}%`,
                      }}
                    />
                  </div>
                  <small className="muted-light">
                    Общий прогресс обновляется по мере выполнения целей
                  </small>
                </div>
                <div className="hero-orbit orbit-one" />
                <div className="hero-orbit orbit-two" />
              </section>
              <div className="section-title">
                <div>
                  <h3>Обзор года</h3>
                  <p>Ключевые показатели и текущее состояние</p>
                </div>
                <span className="live-label">
                  <i /> LIVE OVERVIEW
                </span>
              </div>
              <div className="stat-grid">
                <Stat
                  icon={CircleDollarSign}
                  label="Общий долг"
                  value={money(totalDebt)}
                  note="По журналу операций"
                  tone="red"
                />
                <Stat
                  icon={Wallet}
                  label="Доход за всё время"
                  value={money(income)}
                  note="По журналу операций"
                  tone="green"
                />
                <Stat
                  icon={Activity}
                  label="Пробежек"
                  value={data.runs.length}
                  note="Записано тренировок"
                  tone="blue"
                />
                <Stat
                  icon={BookOpen}
                  label="Прочитано книг"
                  value={
                    data.books.filter((b) => b.status === 'Прочитана').length +
                    ' / 12'
                  }
                  note="Годовой читательский план"
                  tone="amber"
                />
              </div>
              <div className="dashboard-grid">
                <div className="panel">
                  <div className="panel-head">
                    <div>
                      <h3>Главные цели</h3>
                      <p>Твой список приоритетов на год</p>
                    </div>
                    <button
                      className="text-btn"
                      onClick={() => update('active', 'goals')}
                    >
                      Все цели <ArrowUpRight size={14} />
                    </button>
                  </div>
                  <div className="goal-list">
                    {data.goals.slice(0, 5).map((g) => (
                      <div className="goal-row" key={g.id}>
                        <div className="goal-icon">
                          <Target size={17} />
                        </div>
                        <div className="goal-info">
                          <b>{g.title}</b>
                          <small>
                            {g.category} ·{' '}
                            {g.deadline === '2027-12-31'
                              ? 'До конца года'
                              : new Date(g.deadline).toLocaleDateString(
                                  'ru-RU',
                                )}
                          </small>
                          <div className="mini-progress">
                            <span style={{ width: g.progress + '%' }} />
                          </div>
                        </div>
                        <strong className="goal-percent">{g.progress}%</strong>
                      </div>
                    ))}
                  </div>
                </div>
                <div className="panel">
                  <div className="panel-head">
                    <div>
                      <h3>Финансовый ориентир</h3>
                      <p>Предварительное распределение дохода</p>
                    </div>
                    <button
                      className="round-arrow"
                      onClick={() => update('active', 'finance')}
                    >
                      <ArrowUpRight size={16} />
                    </button>
                  </div>
                  <div className="budget-total">
                    <strong>{money((fb?.cashflow || 0) / 100)}</strong>
                    <span>фактический денежный поток за всё время</span>
                  </div>
                  <div className="hint-box">
                    Расчёт по журналу Finance 2.0. Переводы не входят в доходы и
                    расходы.
                  </div>
                </div>
              </div>
              <div className="dashboard-grid lower-grid">
                <div className="panel">
                  <div className="panel-head">
                    <div>
                      <h3>Ближайшие задачи</h3>
                      <p>То, что требует внимания</p>
                    </div>
                    <button
                      className="text-btn"
                      onClick={() => update('active', 'planning')}
                    >
                      План недели <ArrowUpRight size={14} />
                    </button>
                  </div>
                  <TaskList
                    tasks={data.tasks.slice(0, 4)}
                    onToggle={(id) =>
                      update(
                        'tasks',
                        data.tasks.map((t) =>
                          t.id === id ? { ...t, done: !t.done } : t,
                        ),
                      )
                    }
                    onAdd={() => setModal({ type: 'task' })}
                  />
                </div>
                <div className="panel quote-panel">
                  <div className="quote-mark">“</div>
                  <h3>
                    Consistency
                    <br />
                    beats intensity.
                  </h3>
                  <p>Регулярность важнее идеального старта.</p>
                  <span>PERSONAL PRINCIPLE / 001</span>
                </div>
              </div>
            </>
          )}
          {data.active === 'goals' && (
            <Goals data={data} update={update} openModal={setModal} />
          )}
          {data.active === 'finance' && (
            <FinanceV2
              state={finance}
              onChange={setFinance}
              rateStatus={rateStatus}
            />
          )}
          {data.active === 'sport' && (
            <Sport data={data} update={update} openModal={setModal} />
          )}
          {data.active === 'english' && <English data={data} update={update} />}
          {data.active === 'reading' && (
            <Reading data={data} update={update} openModal={setModal} />
          )}
          {data.active === 'planning' && (
            <Planning data={data} update={update} openModal={setModal} />
          )}
          {data.active === 'creative' && (
            <Creative data={data} update={update} openModal={setModal} />
          )}
          {data.active === 'settings' && (
            <SettingsPage
              clearData={clearData}
              canReset={finance !== null}
              data={data}
              update={update}
              exportData={exportData}
              importData={importData}
            />
          )}
        </div>
        <footer>
          PERSONAL OS 2027 <span>LOCAL-FIRST · PRIVATE BY DESIGN</span>
        </footer>
      </main>
      {modal && (
        <Modal
          modal={modal}
          close={() => setModal(null)}
          data={data}
          update={update}
          notify={notify}
        />
      )}
      {toast && (
        <div className="toast">
          <Check size={16} />
          {toast}
        </div>
      )}
    </div>
  );
}
function Stat({ icon: Icon, label, value, note, tone }) {
  return (
    <div className="stat-card">
      <div className={'stat-icon ' + tone}>
        <Icon size={18} />
      </div>
      <div className="stat-label">{label}</div>
      <div className="stat-value">{value}</div>
      <div className="stat-note">{note}</div>
    </div>
  );
}
function BudgetBar({ label, amount, color }) {
  return (
    <div className="budget-row">
      <div>
        <span>{label}</span>
        <b>{money(amount)}</b>
      </div>
      <div className="budget-track">
        <i style={{ width: (amount / 2000) * 100 + '%', background: color }} />
      </div>
    </div>
  );
}
function PageHead({ eyebrow, title, desc, action }) {
  return (
    <div className="page-heading">
      <div>
        <div className="eyebrow">{eyebrow}</div>
        <h1>
          {title}
          <span>.</span>
        </h1>
        <p>{desc}</p>
      </div>
      {action}
    </div>
  );
}
function Goals({ data, update, openModal }) {
  const [filter, setFilter] = useState('Все');
  const list = data.goals.filter(
    (g) => filter === 'Все' || g.status === filter,
  );
  return (
    <>
      <PageHead
        eyebrow="STRATEGY & DIRECTION"
        title="Цели и проекты"
        desc="От большой картины к конкретным действиям."
        action={
          <button
            className="primary-btn"
            onClick={() => openModal({ type: 'goal' })}
          >
            <Plus size={16} /> Добавить цель
          </button>
        }
      />
      <div className="filter-row">
        {['Все', 'Не начато', 'В процессе', 'Выполнено', 'На паузе'].map(
          (x) => (
            <button
              className={filter === x ? 'filter active' : 'filter'}
              onClick={() => setFilter(x)}
              key={x}
            >
              {x}
            </button>
          ),
        )}
      </div>
      <div className="goal-cards">
        {list.map((g) => (
          <div className="goal-card" key={g.id}>
            <div className="goal-card-top">
              <span className="category-pill">{g.category}</span>
              <button
                className="more-btn"
                onClick={() => openModal({ type: 'editGoal', item: g })}
              >
                •••
              </button>
            </div>
            <h3>{g.title}</h3>
            <p>{g.why || 'Добавь мотивацию для этой цели.'}</p>
            <div className="goal-target">
              <small>КРИТЕРИЙ РЕЗУЛЬТАТА</small>
              <span>{g.target || 'Не определён'}</span>
            </div>
            <div className="goal-card-bottom">
              <span
                className={
                  'status ' +
                  (g.status === 'Выполнено'
                    ? 'done'
                    : g.status === 'В процессе'
                      ? 'progress'
                      : '')
                }
              >
                {g.status}
              </span>
              <span>Срок: {g.deadline || 'Не задан'}</span>
            </div>
            <div className="progress-line">
              <i style={{ width: g.progress + '%' }} />
            </div>
            <div className="progress-edit">
              <span>Прогресс</span>
              <input
                type="range"
                min="0"
                max="100"
                value={g.progress}
                onChange={(e) =>
                  update(
                    'goals',
                    data.goals.map((x) =>
                      x.id === g.id
                        ? {
                            ...x,
                            progress: +e.target.value,
                            status:
                              +e.target.value === 100
                                ? 'Выполнено'
                                : +e.target.value > 0
                                  ? 'В процессе'
                                  : x.status,
                          }
                        : x,
                    ),
                  )
                }
              />
              <b>{g.progress}%</b>
            </div>
          </div>
        ))}
      </div>
    </>
  );
}
function Finance({ data, update, openModal, totalDebt, exportData }) {
  const income = 2000,
    expense = 650 + 500 + 350;
  const tx = data.transactions;
  return (
    <>
      <PageHead
        eyebrow="MONEY & FREEDOM"
        title="Финансы"
        desc="Управляй денежным потоком, долгами и накоплениями."
        action={
          <button
            className="primary-btn"
            onClick={() => openModal({ type: 'transaction' })}
          >
            <Plus size={16} /> Добавить операцию
          </button>
        }
      />
      <div className="finance-summary">
        <div>
          <small>ОБЩИЙ ДОЛГ · ПРЕДВАРИТЕЛЬНО</small>
          <strong>{money(totalDebt)}</strong>
          <span>Уточни остатки кредиток и кредита для точного расчёта</span>
        </div>
        <div>
          <small>ДОХОД В МЕСЯЦ</small>
          <strong>$2,000</strong>
          <span>Текущий ориентир</span>
        </div>
        <div>
          <small>РАСЧЁТНЫЙ ОСТАТОК</small>
          <strong className="green-text">$500</strong>
          <span>До прочих неучтённых расходов</span>
        </div>
      </div>
      <div className="two-col">
        <div className="panel">
          <div className="panel-head">
            <div>
              <h3>Структура бюджета</h3>
              <p>Базовый сценарий, USD / месяц</p>
            </div>
          </div>
          <div className="budget-bars big">
            <BudgetBar label="Обязательные расходы" amount={650} />
            <BudgetBar label="Необязательные расходы" amount={500} />
            <BudgetBar label="Долговые платежи" amount={350} />
            <BudgetBar label="Не распределено" amount={500} />
          </div>
          <div className="hint-box">
            Это стартовая модель на основе твоих оценок. Фактические операции
            добавляй отдельно.
          </div>
        </div>
        <div className="panel">
          <div className="panel-head">
            <div>
              <h3>Цели накоплений</h3>
              <p>Целевые суммы и прогресс</p>
            </div>
          </div>
          <Saving label="Ремонт квартиры родителей" target={5000} current={0} />
          <Saving label="Фонд переезда" target={2500} current={0} />
          <Saving label="Резерв" target={1000} current={0} />
          <p className="muted small">
            Суммы накоплений можно будет редактировать после уточнения бюджета.
          </p>
        </div>
      </div>
      <div className="panel table-panel">
        <div className="panel-head">
          <div>
            <h3>Долги и обязательства</h3>
            <p>Добавь каждую кредитку и кредит отдельно</p>
          </div>
          <button
            className="secondary-btn"
            onClick={() => openModal({ type: 'debt' })}
          >
            <Plus size={15} /> Добавить долг
          </button>
        </div>
        {data.debts.length === 0 ? (
          <Empty
            icon={Wallet}
            title="Долги пока не детализированы"
            text="Известна общая сумма чуть больше $10 000. Добавь баланс, ставку и минимальный платёж каждой задолженности."
          />
        ) : (
          <table>
            <thead>
              <tr>
                <th>Название</th>
                <th>Остаток</th>
                <th>Ставка</th>
                <th>Мин. платёж</th>
                <th>Уплачено</th>
                <th></th>
              </tr>
            </thead>
            <tbody>
              {data.debts.map((d) => (
                <tr key={d.id}>
                  <td>{d.name}</td>
                  <td>{money(d.balance)}</td>
                  <td>{d.rate}%</td>
                  <td>{money(d.minimum)}</td>
                  <td>{money(d.paid)}</td>
                  <td>
                    <button
                      className="tiny-btn"
                      onClick={() =>
                        update(
                          'debts',
                          data.debts.filter((x) => x.id !== d.id),
                        )
                      }
                    >
                      <Trash2 size={14} />
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </div>
      <div className="panel table-panel">
        <div className="panel-head">
          <div>
            <h3>История операций</h3>
            <p>Локальный журнал доходов и расходов</p>
          </div>
        </div>
        {tx.length === 0 ? (
          <Empty
            icon={ListTodo}
            title="Операций пока нет"
            text="Добавляй реальные расходы и платежи, чтобы постепенно получить точную аналитику."
          />
        ) : (
          <table>
            <thead>
              <tr>
                <th>Дата</th>
                <th>Описание</th>
                <th>Категория</th>
                <th>Тип</th>
                <th>Сумма</th>
                <th></th>
              </tr>
            </thead>
            <tbody>
              {tx
                .slice()
                .reverse()
                .map((t) => (
                  <tr key={t.id}>
                    <td>{t.date}</td>
                    <td>{t.title}</td>
                    <td>{t.category}</td>
                    <td>{t.kind}</td>
                    <td>{money(t.amount)}</td>
                    <td>
                      <button
                        className="tiny-btn"
                        onClick={() =>
                          update(
                            'transactions',
                            tx.filter((x) => x.id !== t.id),
                          )
                        }
                      >
                        <Trash2 size={14} />
                      </button>
                    </td>
                  </tr>
                ))}
            </tbody>
          </table>
        )}
      </div>
    </>
  );
}
function Saving({ label, target, current }) {
  return (
    <div className="saving-item">
      <div>
        <b>{label}</b>
        <span>
          {money(current)} / {money(target)}
        </span>
      </div>
      <div className="progress-line">
        <i style={{ width: (current / target) * 100 + '%' }} />
      </div>
    </div>
  );
}
function Sport({ data, update, openModal }) {
  const km = data.runs.reduce((s, r) => s + Number(r.km || 0), 0);
  return (
    <>
      <PageHead
        eyebrow="PERFORMANCE & HEALTH"
        title="Спорт"
        desc="Бег, силовые тренировки и физическая форма."
        action={
          <button
            className="primary-btn"
            onClick={() => openModal({ type: 'run' })}
          >
            <Plus size={16} /> Добавить тренировку
          </button>
        }
      />
      <div className="stat-grid">
        <Stat
          icon={Activity}
          label="Общий километраж"
          value={km.toFixed(1) + ' км'}
          note="По внесённым тренировкам"
          tone="blue"
        />
        <Stat
          icon={Flag}
          label="Целевой результат"
          value="Sub-40"
          note="10 км быстрее 40 минут"
          tone="green"
        />
        <Stat
          icon={Dumbbell}
          label="Силовые"
          value={data.runs.filter((r) => r.kind === 'Силовая').length}
          note="Записано занятий"
          tone="amber"
        />
        <Stat
          icon={TrendingDown}
          label="Средний темп"
          value={
            data.runs.length && avgPace(data.runs)
              ? `${Math.floor(avgPace(data.runs))}:${String(Math.round((avgPace(data.runs) % 1) * 60)).padStart(2, '0')}`
              : '—'
          }
          note="Минут на километр"
          tone="red"
        />
      </div>
      <div className="panel table-panel">
        <div className="panel-head">
          <div>
            <h3>Дневник тренировок</h3>
            <p>Фиксируй дистанцию, время и тип нагрузки</p>
          </div>
        </div>
        {data.runs.length === 0 ? (
          <Empty
            icon={Activity}
            title="Тренировок пока нет"
            text="Добавь первую пробежку или силовую тренировку. История будет храниться локально."
          />
        ) : (
          <table>
            <thead>
              <tr>
                <th>Дата</th>
                <th>Тип</th>
                <th>Дистанция</th>
                <th>Время</th>
                <th>Темп</th>
                <th>Заметка</th>
                <th></th>
              </tr>
            </thead>
            <tbody>
              {data.runs
                .slice()
                .reverse()
                .map((r) => (
                  <tr key={r.id}>
                    <td>{r.date}</td>
                    <td>{r.kind}</td>
                    <td>{r.km || '—'} км</td>
                    <td>{r.minutes || '—'} мин</td>
                    <td>
                      {r.km && r.minutes ? (r.minutes / r.km).toFixed(2) : '—'}
                    </td>
                    <td>{r.note}</td>
                    <td>
                      <button
                        className="tiny-btn"
                        onClick={() =>
                          update(
                            'runs',
                            data.runs.filter((x) => x.id !== r.id),
                          )
                        }
                      >
                        <Trash2 size={14} />
                      </button>
                    </td>
                  </tr>
                ))}
            </tbody>
          </table>
        )}
      </div>
      <div className="panel">
        <h3>Спортивная стратегия</h3>
        <div className="milestone-grid">
          <div>
            <b>Бег</b>
            <p>
              Развивать скорость и выносливость, постепенно двигаться к 10 км
              sub-40.
            </p>
          </div>
          <div>
            <b>Силовая подготовка</b>
            <p>Регулярно укреплять всё тело, не ограничиваться только бегом.</p>
          </div>
          <div>
            <b>Восстановление</b>
            <p>
              Учитывать сон, самочувствие и нагрузку. Не гнаться за объёмом
              любой ценой.
            </p>
          </div>
        </div>
      </div>
    </>
  );
}
function avgPace(runs) {
  const k = runs.reduce((s, r) => s + Number(r.km || 0), 0);
  return k ? runs.reduce((s, r) => s + Number(r.minutes || 0), 0) / k : 0;
}
function English({ data, update }) {
  const [hours, setHours] = useState('');
  const [skill, setSkill] = useState('Грамматика');
  const [level, setLevel] = useState('A1');
  const [note, setNote] = useState('');
  const skills = [
    'Грамматика',
    'Словарь',
    'Чтение',
    'Аудирование',
    'Говорение',
    'Письмо',
    'Произношение',
  ];
  const logs = data.englishLogs || [];
  return (
    <>
      <PageHead
        eyebrow="LEARNING & LANGUAGE"
        title="Английский"
        desc="Цель — уверенный B1. B2 остаётся амбициозным ориентиром."
      />
      <div className="panel level-panel">
        <div>
          <small>ТЕКУЩИЙ УРОВЕНЬ</small>
          <h2>
            {data.englishLevel || 'A1'} <span>→</span> B1 <i>→ B2</i>
          </h2>
          <p>
            Фиксируй результаты тестов, а не только количество пройденных
            уроков.
          </p>
        </div>
        <Select
          aria-label="Уровень английского"
          value={data.englishLevel || 'A1'}
          onChange={(e) => update('englishLevel', e.target.value)}
        >
          <option>A1</option>
          <option>A2</option>
          <option>B1</option>
          <option>B2</option>
        </Select>
      </div>
      <div className="panel">
        <div className="panel-head">
          <div>
            <h3>Карта навыков</h3>
            <p>Оценивай навыки по мере обучения</p>
          </div>
        </div>
        <div className="skill-list">
          {skills.map((s) => (
            <div className="skill-row" key={s}>
              <span>{s}</span>
              <input
                type="range"
                min="0"
                max="100"
                value={(data.skills || {})[s] || 0}
                onChange={(e) =>
                  update('skills', {
                    ...(data.skills || {}),
                    [s]: +e.target.value,
                  })
                }
              />
              <b>{(data.skills || {})[s] || 0}%</b>
            </div>
          ))}
        </div>
      </div>
      <div className="panel">
        <div className="panel-head">
          <div>
            <h3>Журнал занятий</h3>
            <p>Добавляй часы и изученные темы</p>
          </div>
        </div>
        <div className="inline-form">
          <Input
            aria-label="Часы занятий"
            placeholder="Часы"
            type="number"
            min="0"
            step="0.5"
            value={hours}
            onChange={(e) => setHours(e.target.value)}
          />
          <Select
            aria-label="Навык"
            value={skill}
            onChange={(e) => setSkill(e.target.value)}
          >
            {skills.map((s) => (
              <option key={s}>{s}</option>
            ))}
          </Select>
          <Input
            aria-label="Тема занятия"
            placeholder="Что изучал?"
            value={note}
            onChange={(e) => setNote(e.target.value)}
          />
          <button
            className="primary-btn"
            onClick={() => {
              if (!hours) return;
              update('englishLogs', [
                ...logs,
                { id: Date.now(), date: today(), hours: +hours, skill, note },
              ]);
              setHours('');
              setNote('');
            }}
          >
            <Plus size={15} /> Добавить
          </button>
        </div>
        {logs.length > 0 && (
          <table>
            <thead>
              <tr>
                <th>Дата</th>
                <th>Часы</th>
                <th>Навык</th>
                <th>Тема</th>
                <th></th>
              </tr>
            </thead>
            <tbody>
              {logs
                .slice()
                .reverse()
                .map((l) => (
                  <tr key={l.id}>
                    <td>{l.date}</td>
                    <td>{l.hours}</td>
                    <td>{l.skill}</td>
                    <td>{l.note}</td>
                    <td>
                      <button
                        className="tiny-btn"
                        onClick={() =>
                          update(
                            'englishLogs',
                            logs.filter((x) => x.id !== l.id),
                          )
                        }
                      >
                        <Trash2 size={14} />
                      </button>
                    </td>
                  </tr>
                ))}
            </tbody>
          </table>
        )}
      </div>
    </>
  );
}
function Reading({ data, update, openModal }) {
  const done = data.books.filter((b) => b.status === 'Прочитана').length;
  return (
    <>
      <PageHead
        eyebrow="KNOWLEDGE & IDEAS"
        title="Книги"
        desc="12 книг за год. Одна книга — один месяц вдумчивого чтения."
        action={
          <button
            className="primary-btn"
            onClick={() => openModal({ type: 'book' })}
          >
            <Plus size={16} /> Добавить книгу
          </button>
        }
      />
      <div className="reading-hero">
        <div>
          <small>ГОДОВАЯ ЦЕЛЬ</small>
          <strong>
            {done}
            <i> / 12</i>
          </strong>
          <span>книг прочитано</span>
        </div>
        <div className="book-progress">
          {Array.from({ length: 12 }, (_, i) => (
            <div className={i < done ? 'filled' : ''} key={i}>
              {String(i + 1).padStart(2, '0')}
            </div>
          ))}
        </div>
      </div>
      <div className="panel table-panel">
        <div className="panel-head">
          <div>
            <h3>Моя библиотека</h3>
            <p>Список чтения и заметки</p>
          </div>
        </div>
        {data.books.length === 0 ? (
          <Empty
            icon={BookOpen}
            title="Библиотека пока пуста"
            text="Добавь первую книгу, автора и планируемый месяц чтения."
          />
        ) : (
          <table>
            <thead>
              <tr>
                <th>Книга</th>
                <th>Автор</th>
                <th>Месяц</th>
                <th>Статус</th>
                <th>Оценка</th>
                <th>Заметка</th>
                <th></th>
              </tr>
            </thead>
            <tbody>
              {data.books.map((b) => (
                <tr key={b.id}>
                  <td>{b.title}</td>
                  <td>{b.author}</td>
                  <td>{b.month}</td>
                  <td>
                    <Select
                      className="table-select"
                      aria-label={`Статус книги ${b.title}`}
                      value={b.status}
                      onChange={(e) =>
                        update(
                          'books',
                          data.books.map((x) =>
                            x.id === b.id
                              ? { ...x, status: e.target.value }
                              : x,
                          ),
                        )
                      }
                    >
                      <option>В планах</option>
                      <option>Читаю</option>
                      <option>Прочитана</option>
                    </Select>
                  </td>
                  <td>{b.rating || '—'}</td>
                  <td>{b.note}</td>
                  <td>
                    <button
                      className="tiny-btn"
                      onClick={() =>
                        update(
                          'books',
                          data.books.filter((x) => x.id !== b.id),
                        )
                      }
                    >
                      <Trash2 size={14} />
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </div>
    </>
  );
}
function Planning({ data, update, openModal }) {
  const tasks = data.tasks;
  return (
    <>
      <PageHead
        eyebrow="EXECUTION SYSTEM"
        title="Планирование"
        desc="Превращай годовые намерения в конкретные действия."
        action={
          <button
            className="primary-btn"
            onClick={() => openModal({ type: 'task' })}
          >
            <Plus size={16} /> Новая задача
          </button>
        }
      />
      <div className="panel">
        <div className="panel-head">
          <div>
            <h3>Задачи</h3>
            <p>
              {tasks.filter((t) => t.done).length} из {tasks.length} выполнено
            </p>
          </div>
        </div>
        <TaskList
          tasks={tasks}
          onToggle={(id) =>
            update(
              'tasks',
              tasks.map((t) => (t.id === id ? { ...t, done: !t.done } : t)),
            )
          }
          onAdd={() => openModal({ type: 'task' })}
          onDelete={(id) =>
            update(
              'tasks',
              tasks.filter((t) => t.id !== id),
            )
          }
        />
      </div>
      <div className="panel">
        <div className="panel-head">
          <div>
            <h3>Фокус на 2027</h3>
            <p>Квартальные ориентиры — предварительная структура</p>
          </div>
        </div>
        <div className="quarter-grid">
          {[
            [
              'Q1',
              'Январь — март',
              'Навести порядок в финансах, уточнить долги, выстроить регулярные занятия.',
            ],
            [
              'Q2',
              'Апрель — июнь',
              'Продвинуться в погашении долгов, английском и спортивной базе.',
            ],
            [
              'Q3',
              'Июль — сентябрь',
              'Оценить готовность к ремонту и переезду, пройти этапы обучения на права.',
            ],
            [
              'Q4',
              'Октябрь — декабрь',
              'Финализировать ремонт и переезд по финансовой готовности, подвести итоги года.',
            ],
          ].map((q) => (
            <div className="quarter-card" key={q[0]}>
              <span>{q[0]}</span>
              <small>{q[1]}</small>
              <p>{q[2]}</p>
            </div>
          ))}
        </div>
      </div>
    </>
  );
}
function TaskList({ tasks, onToggle, onAdd, onDelete }) {
  return (
    <div className="task-list">
      {tasks.length === 0 ? (
        <Empty
          icon={ListTodo}
          title="Задач пока нет"
          text="Добавь первое конкретное действие, которое приблизит тебя к цели."
        />
      ) : (
        tasks.map((t) => (
          <div className={'task-row ' + (t.done ? 'task-done' : '')} key={t.id}>
            <button className="task-check" onClick={() => onToggle(t.id)}>
              {t.done && <Check size={13} />}
            </button>
            <div>
              <b>{t.title}</b>
              <small>
                {t.date || 'Без срока'} · {t.category || 'Личное'}
              </small>
            </div>
            <span className="task-priority">{t.priority || 'Обычный'}</span>
            {onDelete && (
              <button className="tiny-btn" onClick={() => onDelete(t.id)}>
                <Trash2 size={14} />
              </button>
            )}
          </div>
        ))
      )}
      {onAdd && (
        <button className="add-task" onClick={onAdd}>
          <Plus size={15} /> Добавить задачу
        </button>
      )}
    </div>
  );
}
function Creative({ data, update, openModal }) {
  const items = data.creative || [];
  return (
    <>
      <PageHead
        eyebrow="EXPLORATION & MAKING"
        title="Творчество"
        desc="Не нужно заранее знать своё направление. Нужно начать исследовать."
        action={
          <button
            className="primary-btn"
            onClick={() => openModal({ type: 'creative' })}
          >
            <Plus size={16} /> Новый эксперимент
          </button>
        }
      />
      <div className="creative-intro">
        <Palette size={25} />
        <div>
          <h3>Цель — найти то, к чему хочется возвращаться.</h3>
          <p>
            Попробовать минимум три направления и завершить один собственный
            проект.
          </p>
        </div>
      </div>
      <div className="creative-grid">
        {[
          'Фотография',
          'Графический дизайн',
          'Рисование',
          'Музыка',
          '3D',
          'Видеомонтаж',
          'Письмо',
          'Другое',
        ].map((x) => (
          <div className="creative-option" key={x}>
            <span>{x}</span>
            <small>Идея для эксперимента</small>
          </div>
        ))}
      </div>
      <div className="panel table-panel">
        <div className="panel-head">
          <div>
            <h3>Журнал экспериментов</h3>
            <p>Записывай впечатления и желание продолжать</p>
          </div>
        </div>
        {items.length === 0 ? (
          <Empty
            icon={Palette}
            title="Первый эксперимент ещё впереди"
            text="Выбери что-нибудь из списка или добавь собственную идею."
          />
        ) : (
          <table>
            <thead>
              <tr>
                <th>Направление</th>
                <th>Дата</th>
                <th>Время</th>
                <th>Удовольствие</th>
                <th>Продолжать?</th>
                <th>Результат</th>
                <th></th>
              </tr>
            </thead>
            <tbody>
              {items.map((x) => (
                <tr key={x.id}>
                  <td>{x.name}</td>
                  <td>{x.date}</td>
                  <td>{x.hours} ч</td>
                  <td>{x.enjoy}/10</td>
                  <td>{x.continue}</td>
                  <td>{x.result}</td>
                  <td>
                    <button
                      className="tiny-btn"
                      onClick={() =>
                        update(
                          'creative',
                          items.filter((y) => y.id !== x.id),
                        )
                      }
                    >
                      <Trash2 size={14} />
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </div>
    </>
  );
}
function Empty({ icon: Icon, title, text }) {
  return (
    <div className="empty">
      <div>
        <Icon size={21} />
      </div>
      <b>{title}</b>
      <p>{text}</p>
    </div>
  );
}
function SettingsPage({
  data,
  update,
  exportData,
  importData,
  clearData,
  canReset,
}) {
  const [resetOpen, setResetOpen] = useState(false);
  return (
    <>
      <PageHead
        eyebrow="PREFERENCES & DATA"
        title="Настройки"
        desc="Управление внешним видом и локальными данными."
      />
      <div className="panel settings-panel">
        <h3>Внешний вид</h3>
        <p>Выбери оформление приложения.</p>
        <div className="theme-options">
          <button
            className={
              data.theme === 'light' ? 'theme-choice selected' : 'theme-choice'
            }
            onClick={() => update('theme', 'light')}
          >
            <Sun />
            Светлая тема
          </button>
          <button
            className={
              data.theme === 'dark' ? 'theme-choice selected' : 'theme-choice'
            }
            onClick={() => update('theme', 'dark')}
          >
            <Moon />
            Тёмная тема
          </button>
        </div>
      </div>
      <div className="panel settings-panel">
        <h3>Данные и резервные копии</h3>
        <p>
          Финансы хранятся в IndexedDB, остальные разделы — в LocalStorage на
          этом устройстве. Экспортируй резервную копию регулярно.
        </p>
        <div className="data-actions">
          <button className="primary-btn" onClick={exportData}>
            <Download size={16} /> Скачать резервную копию
          </button>
          <label className="secondary-btn upload-btn">
            <FileUp size={16} /> Восстановить из файла
            <input
              type="file"
              accept="application/json"
              onChange={importData}
            />
          </label>
        </div>
        <div className="hint-box">
          Важно: очистка данных браузера может удалить локальные записи. Храни
          экспортированный JSON в надёжном месте.
        </div>
      </div>
      <div className="panel settings-panel danger-zone">
        <h3>Очистка тестовых данных</h3>
        <p>
          Удалить записи во всех разделах и начать тестирование с чистого
          состояния. Очистка действует только для этого приложения на текущем
          адресе.
        </p>
        <button
          type="button"
          className="danger-btn"
          disabled={!canReset}
          onClick={() => setResetOpen(true)}
        >
          <Trash2 size={16} aria-hidden="true" />
          Очистить данные
        </button>
      </div>
      {resetOpen && (
        <ResetDataDialog
          onClose={() => setResetOpen(false)}
          onConfirm={clearData}
          onExport={exportData}
        />
      )}
      <div className="panel settings-panel">
        <h3>О приложении</h3>
        <p>
          PERSONAL OS 2027 · версия 1.0.0 · локальное приложение без облачной
          синхронизации.
        </p>
        <p className="muted small">
          Не отправляет данные на сервер. Для использования достаточно
          локального сервера разработки или собранной версии приложения.
        </p>
      </div>
    </>
  );
}
function Modal({ modal, close, data, update, notify }) {
  const [v, setV] = useState(modal.item || {});
  const field = (key, label, type = 'text', placeholder = '') => (
    <label className="field">
      {label}
      <Input
        type={type}
        placeholder={placeholder}
        value={v[key] ?? ''}
        onChange={(e) => setV({ ...v, [key]: e.target.value })}
      />
    </label>
  );
  const save = () => {
    const id = Date.now();
    if (modal.type === 'goal' || modal.type === 'editGoal') {
      const item = {
        ...v,
        id: modal.item?.id || id,
        progress: Number(v.progress || 0),
        status: v.status || 'Не начато',
        priority: v.priority || 'Средний',
      };
      update(
        'goals',
        modal.type === 'editGoal'
          ? data.goals.map((g) => (g.id === item.id ? item : g))
          : [...data.goals, item],
      );
    }
    if (modal.type === 'task')
      update('tasks', [
        ...data.tasks,
        { ...v, id, done: false, date: v.date || today() },
      ]);
    if (modal.type === 'debt')
      update('debts', [
        ...data.debts,
        {
          ...v,
          id,
          balance: +v.balance || 0,
          rate: +v.rate || 0,
          minimum: +v.minimum || 0,
          paid: 0,
        },
      ]);
    if (modal.type === 'transaction')
      update('transactions', [
        ...data.transactions,
        { ...v, id, amount: +v.amount || 0, date: v.date || today() },
      ]);
    if (modal.type === 'run')
      update('runs', [
        ...data.runs,
        {
          ...v,
          id,
          km: +v.km || 0,
          minutes: +v.minutes || 0,
          date: v.date || today(),
        },
      ]);
    if (modal.type === 'book')
      update('books', [
        ...data.books,
        { ...v, id, status: v.status || 'В планах' },
      ]);
    if (modal.type === 'creative')
      update('creative', [
        ...(data.creative || []),
        { ...v, id, date: v.date || today() },
      ]);
    notify('Сохранено');
    close();
  };
  const titles = {
    goal: 'Новая цель',
    editGoal: 'Редактировать цель',
    task: 'Новая задача',
    debt: 'Добавить долг',
    transaction: 'Новая операция',
    run: 'Добавить тренировку',
    book: 'Добавить книгу',
    creative: 'Новый эксперимент',
  };
  return (
    <div
      className="modal-backdrop"
      onMouseDown={(e) => e.target === e.currentTarget && close()}
    >
      <div
        className="modal"
        role="dialog"
        aria-modal="true"
        aria-labelledby="modal-title"
      >
        <div className="modal-head">
          <h3 id="modal-title">{titles[modal.type]}</h3>
          <button className="icon-btn" onClick={close}>
            <X size={18} />
          </button>
        </div>
        <div className="modal-body">
          {['goal', 'editGoal'].includes(modal.type) && (
            <>
              {field('title', 'Название')}
              {field('category', 'Направление')}
              {field('why', 'Зачем это важно?')}
              {field('target', 'Критерий результата')}
              {field('deadline', 'Срок', 'date')}
              <label className="field">
                Приоритет
                <Select
                  aria-label="Приоритет"
                  value={v.priority || 'Средний'}
                  onChange={(e) => setV({ ...v, priority: e.target.value })}
                >
                  <option>Высокий</option>
                  <option>Средний</option>
                  <option>Низкий</option>
                </Select>
              </label>
              <label className="field">
                Статус
                <Select
                  aria-label="Статус"
                  value={v.status || 'Не начато'}
                  onChange={(e) => setV({ ...v, status: e.target.value })}
                >
                  <option>Не начато</option>
                  <option>В процессе</option>
                  <option>На паузе</option>
                  <option>Выполнено</option>
                </Select>
              </label>
              {field('progress', 'Прогресс, %', 'number')}
            </>
          )}
          {modal.type === 'task' && (
            <>
              {field('title', 'Название задачи')}
              {field('category', 'Категория')}
              {field('date', 'Срок', 'date')}
              <label className="field">
                Приоритет
                <Select
                  aria-label="Приоритет"
                  value={v.priority || 'Обычный'}
                  onChange={(e) => setV({ ...v, priority: e.target.value })}
                >
                  <option>Обычный</option>
                  <option>Высокий</option>
                  <option>Низкий</option>
                </Select>
              </label>
            </>
          )}
          {modal.type === 'debt' && (
            <>
              {field('name', 'Название долга', 'text', 'Кредитка / кредит')}
              {field('balance', 'Текущий остаток, USD', 'number')}
              {field('rate', 'Процентная ставка, %', 'number')}
              {field('minimum', 'Минимальный платёж, USD', 'number')}
            </>
          )}
          {modal.type === 'transaction' && (
            <>
              {field('title', 'Описание')}
              {field('amount', 'Сумма, USD', 'number')}
              <label className="field">
                Тип
                <Select
                  aria-label={modal.type === 'run' ? 'Тип тренировки' : 'Тип'}
                  value={v.kind || 'Расход'}
                  onChange={(e) => setV({ ...v, kind: e.target.value })}
                >
                  <option>Расход</option>
                  <option>Доход</option>
                  <option>Погашение долга</option>
                  <option>Накопление</option>
                </Select>
              </label>
              {field('category', 'Категория')}
              {field('date', 'Дата', 'date')}
            </>
          )}
          {modal.type === 'run' && (
            <>
              <label className="field">
                Тип тренировки
                <Select
                  aria-label={modal.type === 'run' ? 'Тип тренировки' : 'Тип'}
                  value={v.kind || 'Бег'}
                  onChange={(e) => setV({ ...v, kind: e.target.value })}
                >
                  <option>Бег</option>
                  <option>Силовая</option>
                  <option>Мобильность</option>
                  <option>Другое</option>
                </Select>
              </label>
              {field('date', 'Дата', 'date')}
              {field('km', 'Дистанция, км', 'number')}
              {field('minutes', 'Время, минуты', 'number')}
              {field('note', 'Заметка')}
            </>
          )}
          {modal.type === 'book' && (
            <>
              {field('title', 'Название книги')}
              {field('author', 'Автор')}
              {field('month', 'Месяц чтения', 'text', 'Январь')}
              {field('rating', 'Оценка от 1 до 10', 'number')}
              {field('note', 'Заметка')}
            </>
          )}
          {modal.type === 'creative' && (
            <>
              {field('name', 'Направление / эксперимент')}
              {field('date', 'Дата', 'date')}
              {field('hours', 'Время, часов', 'number')}
              {field('enjoy', 'Удовольствие от 1 до 10', 'number')}
              <label className="field">
                Хочу продолжать?
                <Select
                  aria-label="Хочу продолжать?"
                  value={v.continue || 'Пока не знаю'}
                  onChange={(e) => setV({ ...v, continue: e.target.value })}
                >
                  <option>Да</option>
                  <option>Нет</option>
                  <option>Пока не знаю</option>
                </Select>
              </label>
              {field('result', 'Что получилось?')}
            </>
          )}
        </div>
        <div className="modal-foot">
          <button className="secondary-btn" onClick={close}>
            Отмена
          </button>
          <button className="primary-btn" onClick={save}>
            <Check size={15} /> Сохранить
          </button>
        </div>
      </div>
    </div>
  );
}

createRoot(document.getElementById('root')).render(<App />);

if (import.meta.env.PROD && 'serviceWorker' in navigator)
  navigator.serviceWorker
    .register(`${import.meta.env.BASE_URL}sw.js`)
    .catch((error) => console.error('Не удалось включить офлайн-режим', error));
