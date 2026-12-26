# Personal OS 2027 — Design System

## Document Status

- Base Design System (§01–10): Complete
- Refinement #1 — Color System & Accessibility: Complete
- Refinement #2 — Data Integrity & Privacy (§11): Complete
- Refinement #3 — Responsive App Shell (§12): Complete
- Refinement #4 — Interaction & Accessibility (§13): Complete
- Refinement #5 — Navigation & State Management (§14): Complete
- Refinement #6 — Data Presentation & Analytics (§15): Complete

Design System v1.0 — Architecture Approved (§01–15).

Implementation Verification — Not Verified. Приёмка реализации проводится отдельно для заявленной области по применимым Quality Gates.

При противоречии в пределах одной области приоритет имеет контракт Refinement с бо́льшим номером. Например, §15 уточняет §09 в части аналитики. Совместимые требования остальных разделов продолжают действовать.

### Quality Gates

См. [§12.11](#1211-responsive-quality-gate), [§13.11](#1311-interaction--accessibility-quality-gate), [§14.12](#1412-navigation--state-management-quality-gate) и [§15.12](#1512-data-presentation--analytics-quality-gate).

- **Not Verified** — проверка ещё не проведена. При принятии решения отсутствие обязательного доказательства означает Failed.
- **Not Applicable** — неприменимость обоснована для выбранной области. Пропуск проверки такого обоснования не даёт.
- **Passed** — выполнение обязательных контрактов подтверждено.
- **Conditional** — согласованы допустимые некритические отклонения с указанием области, обоснования и дальнейших действий.
- **Failed** — нарушен обязательный контракт, отсутствует необходимое доказательство или отклонение не согласовано.

## 01. UI Foundation

Архитектурные гарантии и независимость реализации — см. [§14.1](#141-navigation-principles--architecture), [§14.2](#142-state-architecture--ownership).

| Параметр               | Утверждено                                              |
| ---------------------- | ------------------------------------------------------- |
| Визуальное направление | Precision + Industrial                                  |
| Плотность              | Balanced                                                |
| Акцент                 | Cobalt `Cobalt 500`                                     |
| Основное скругление    | 6 px; иерархия — в разделе 04                           |
| Глобальная навигация   | Rail                                                    |
| Шрифты                 | Geist — интерфейс и текст; Geist Mono — числовые данные |
| Темы                   | Light / Dark                                            |
| Аналитические экраны   | Модульная компоновка                                    |

Нейтральные поверхности, чёткие границы, минимум декора и высокая визуальная дисциплина. Финансы служат полигоном; правила распространяются на всё приложение.

## 02. App Shell

Presentation-independent Navigation Identity — см. [§14.1](#141-navigation-principles--architecture), [§14.5](#145-navigation-guards--surface-coordination).

См. [Contextual Cross-module Presentation (§14.9)](#149-navigation-context--cross-module-transitions).

См. [Registry-derived Navigation Metadata (§14.3)](#143-routing--entity-navigation).

| Элемент            | Решение    | Назначение и поведение                                                                                                                                                                                                                                                                    |
| ------------------ | ---------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Navigation Rail    | Expandable | Глобальные модули; свёрнутый вид экономит место, раскрытый показывает названия. Адаптивные состояния — см. [§12.4](#124-navigation-rail)                                                                                                                                                  |
| Topbar             | Two levels | Primary — глобальный контекст, системные действия и Privacy Control (см. [§11.3](#113-sensitive-data-presentation)). Secondary — только для L3. Ширина равна ширине viewport за вычетом закреплённых Rail и Sidebar независимо от Inspector Push (см. [§12.6](#126-topbar--page-header)). |
| Workspace          | Flexible   | Основная рабочая область, занимает доступное пространство                                                                                                                                                                                                                                 |
| Contextual Sidebar | Contextual | Навигация страниц активного модуля; группировка по необходимости (см. [§8.1](#81-navigation-hierarchy--contextual-hybrid) и [§8.3](#83-contextual-navigation--shallow-grouped-navigation)). Состояния и адаптация — см. [§12.5](#125-contextual-sidebar)                                  |
| Inspector          | Hybrid     | Просмотр и редактирование объекта; Push, Overlay или Focused Overlay по правилам [§12.7](#127-inspector--drawer)                                                                                                                                                                          |
| Drawer             | Modal      | Создание и сложные самостоятельные операции. Side Modal или Full-surface Modal (см. [§12.7](#127-inspector--drawer)).                                                                                                                                                                     |

Inspector переключается по ширине оставшейся рабочей области, а не только по ширине окна. Standard Workspace и Inspector Push требуют соблюдения Standard Content Minimum (см. §12.2). Размеры Rail, Sidebar, Topbar, Inspector, Drawer и Workspace — см. [размеры App Shell в §04](#размеры-app-shell). Порядок адаптации определяет единый [Shell Resolver (§12.7)](#127-inspector--drawer). Архитектура прокрутки — см. [§12.10](#1210-scroll--overflow). Проверка адаптивной оболочки — см. [Responsive Quality Gate](#1211-responsive-quality-gate).

## 03. Interaction Patterns

Shared Protection Contract, Surface Coordination — см. [§14.5](#145-navigation-guards--surface-coordination).

См. [Command Invocation, Domain Form Delegation (§14.11)](#1411-command-palette--command-architecture).

См. [Semantic Dirty State и Capability-based Draft Resolution (§14.5)](#145-navigation-guards--surface-coordination).

Все способы завершения сессии используют Unified Close Intent (см. [§13.4](#134-surface-modality--interaction-stack)).

| Параметр           | Решение      | Правило                                                                                                                                                                                                                                                                                                                                                                                                                                                  |
| ------------------ | ------------ | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Inspector / Drawer | Separate     | Inspector — контекстный просмотр и редактирование сущности. Drawer — создание и сложные самостоятельные операции. Suspend & Resume сохраняет сессию Inspector на время работы Drawer (см. [§12.7](#127-inspector--drawer)).                                                                                                                                                                                                                              |
| Saving             | Hybrid       | Некритичные изменения сохраняются автоматически, критичные — вручную. Гарантии сохранения, восстановление черновиков и обработка ошибок записи — см. [§11.4](#114-data-lifecycle--persistence). Обработка отказов записи, неопределённых результатов и безопасного повторения операций — см. [§11.9](#119-error-recovery--failure-states). Выбор способа сохранения — Risk-aligned Saving Interaction (см. [§13.6](#136-forms--validation-interaction)). |
| Deletion           | Confirmation | обязательное подтверждение удаления. Содержание подтверждения определяется уровнем деструктивного риска. Архивирование, восстановление, Undo и сброс данных — см. [§11.6](#116-destructive-operations--recovery).                                                                                                                                                                                                                                        |
| Feedback           | Minimal      | Уведомления только о значимых событиях. См. [Context-first Feedback Channels (§13.9)](#139-feedback--accessible-announcements).                                                                                                                                                                                                                                                                                                                          |

| Действие                                   | Поверхность    |
| ------------------------------------------ | -------------- |
| Просмотреть транзакцию, редактировать долг | Inspector      |
| Создать транзакцию или счёт                | Drawer         |
| Подтвердить удаление                       | Dialog         |
| Выбрать период аналитики                   | Popover        |
| Изменить название объекта                  | Inline Editing |
| Настроить сложный финансовый план          | Full Page      |

- Сохранять рабочий контекст: скролл, сортировку, фильтры и выбранный период при открытии и закрытии объекта.
- После создания объект появляется в соответствующем списке без перезагрузки страницы.
- Описание, цвет категории и настройки отображения допускают автосохранение. Сумма транзакции, баланс счёта и условия долга требуют явного сохранения.
- Toast сообщает о результате значимого действия, inline-сообщение — об ошибке поля, Dialog используется для критического решения.

Индикаторы Quick Inspect, Bulk Selection и Keyboard Focus — см. [Border System](#border-system--functional-borders).

## 04. Design Tokens

См. [§15.9](#159-data-visualization--analytical-presentation) (Series Identity & Visual Encoding).

Отделение Preferred и Effective Configuration — см. [§14.2](#142-state-architecture--ownership), [§14.6](#146-state-persistence--session-lifecycle).

Visual Geometry задаёт видимые размеры контрола. Interactive Geometry определяет область взаимодействия независимо от визуальных размеров (см. [§13.5](#135-control-interaction--target-geometry)).

### Цвет

| Группа   | Решение                                   | Применение                                                                      |
| -------- | ----------------------------------------- | ------------------------------------------------------------------------------- |
| Neutral  | Cold; Light / Dark                        | Нейтральные поверхности с холодным подтоном                                     |
| Accent   | Cobalt `Cobalt 500`                       | Основные действия, активная навигация, выделение, focus и ключевые серии данных |
| Semantic | Success, Warning, Error, нейтральный Info | Изменения, статусы и предупреждения с учётом их смысла (см. раздел 05)          |

#### Accent Color System — Role-based Accent

Cobalt `Cobalt 500` — единственный фирменный акцент. Использовать Compact Tonal Scale и отдельное распределение ролей для Light / Dark.

| Role             | Light         | Dark         |
| ---------------- | ------------- | ------------ |
| Brand            | `Cobalt 500`  | `Cobalt 500` |
| Accent Text      | `Cobalt 700`  | `Cobalt 300` |
| Accent Solid     | `Cobalt 700`  | `Cobalt 500` |
| Accent Hover     | `Cobalt 800`  | `Cobalt 400` |
| Accent Pressed   | `Cobalt 900`  | `Cobalt 600` |
| On Accent        | `Neutral 000` | `Ink`        |
| Accent Subtle    | `Cobalt 100`  | `Cobalt 950` |
| Accent Indicator | `Cobalt 700`  | `Cobalt 300` |
| Focus Ring       | `Cobalt 700`  | `Cobalt 300` |

**Selective Accent**

- Основные действия, ссылки, активная навигация, выделение, элементы выбора, focus, прогресс и ключевые серии данных.
- Один Primary на логическую область.
- Открытая в Inspector запись и выделенные для групповых действий строки визуально различаются.
- Исключить акцент для обычных числовых значений, декоративных заголовков, контейнеров, теней и семантических статусов.
- Planned остаётся нейтральным. Forecast наследует цвет основной серии (см. [§9.6](#96-actual--planned--forecast--explicit-temporal-separation)).

Компоненты используют семантические цветовые роли без прямого обращения к примитивам. Требования к цветовым парам — см. [Accessibility & Contrast](#accessibility--contrast--accessibility-by-design).

#### Neutral Color System — Precision Cold

Единая холодная нейтральная палитра для Light / Dark. Использовать Unified Neutral Scale, Five Functional Surfaces, Zoned Shell и Role-based Depth.

**Surface System**

| Role     | Light         | Dark          |
| -------- | ------------- | ------------- |
| Canvas   | `Neutral 100` | `Neutral 950` |
| Surface  | `Neutral 000` | `Neutral 925` |
| Subtle   | `Neutral 050` | `Neutral 875` |
| Inset    | `Neutral 150` | `Neutral 950` |
| Floating | `Neutral 000` | `Neutral 850` |

Canvas — Workspace. Surface — основные панели, карточки и таблицы. Subtle — вложенные функциональные области. Inset — утопленные области. Floating — плавающие поверхности.

**App Shell — Zoned Shell**

- Rail, Contextual Sidebar, Topbar, Inspector Push — Surface.
- Workspace — Canvas.
- Inspector Overlay и Focused Overlay, Drawer, Dialog, Menu, Popover, Command Palette — Floating.

Light Theme разделяет поверхности преимущественно границами и нейтральными фонами. Dark Theme использует более светлые оттенки для приподнятых поверхностей. Дополнительные уровни допустимы только при функциональной необходимости.

**Text System — Three Levels + Disabled**

| Role      | Light         | Dark          |
| --------- | ------------- | ------------- |
| Primary   | `Neutral 900` | `Neutral 125` |
| Secondary | `Neutral 650` | `Neutral 400` |
| Tertiary  | `Neutral 625` | `Neutral 450` |
| Disabled  | `Neutral 400` | `Neutral 600` |

Primary — основной текст, заголовки и значения. Secondary — подписи, описания и вспомогательная информация. Tertiary — метаданные и служебный контекст.

Disabled применяется исключительно к действительно недоступным элементам управления. Исключить его для placeholder, важных пояснений, отсутствующих данных и доступных архивных записей.

#### Semantic Color System — Functional Semantic

Selective Semantic — Success, Warning, Error и нейтральный Info. Cobalt остаётся единственным фирменным акцентом.

**Compact Semantic Roles**

| Role               | Light         | Dark          |
| ------------------ | ------------- | ------------- |
| Success Foreground | `Success 800` | `Success 300` |
| Success Subtle     | `Success 100` | `Success 950` |
| Warning Foreground | `Warning 800` | `Warning 300` |
| Warning Subtle     | `Warning 100` | `Warning 950` |
| Error Foreground   | `Error 600`   | `Error 300`   |
| Error Subtle       | `Error 100`   | `Error 950`   |
| Info Foreground    | `Neutral 650` | `Neutral 400` |
| Info Subtle        | `Neutral 050` | `Neutral 875` |
| Error Solid        | `Error 600`   | `Error 300`   |
| Error On Solid     | `Neutral 000` | `Ink`         |

Foreground — текст, иконки и точки статусов. Subtle — фон значимых сообщений и badges. Solid / On Solid — деструктивные действия. Info наследует нейтральные токены. Обычные Primary actions используют Cobalt.

**Three Intensity Levels**

- Indicator — повседневные статусы, точки, иконки и изменения показателей. Уровень по умолчанию.
- Emphasis — значимые статусы с семантическим фоном.
- Alert — ошибки и предупреждения, требующие повышенного внимания или реакции.

**Context-aware Semantics** — направление изменения и его оценка независимы. Предметный модуль определяет благоприятные, неблагоприятные и нейтральные изменения. При отсутствии однозначной оценки использовать Neutral. Обычные доходы, расходы, категории, типы объектов и пользовательские теги не получают семантический цвет автоматически.

**Unified Status Mapping**

- Success — успешное завершение, достижение цели, устранение проблемы.
- Warning — приближение к ограничению, риск, необходимость внимания.
- Error — ошибка, невалидность, просрочка, критическое нарушение.
- Info / Neutral — информационные сообщения, Draft, Scheduled, Pending, Archived без дополнительной оценки.
- Accent — выделение, активная навигация и интерактивный прогресс.

#### Border System — Functional Borders

Разделять структурные границы и функциональные контуры. Пять функциональных ролей основаны на утверждённых цветовых примитивах.

| Role           | Light         | Dark          |
| -------------- | ------------- | ------------- |
| Border Divider | `Neutral 150` | `Neutral 800` |
| Border Surface | `Neutral 200` | `Neutral 750` |
| Border Control | `Neutral 500` | `Neutral 500` |
| Border Focus   | `Cobalt 700`  | `Cobalt 300`  |
| Border Error   | `Error 600`   | `Error 300`   |

**Border Width** — None — 0 px, Default — 1 px, Emphasis — 2 px. При смене состояния геометрия компонента сохраняется.

**Selective Containment**

- Самостоятельные панели, карточки и плавающие поверхности — Surface.
- Внутренние группы и плоские секции — Divider или отступы.
- Вложенные контейнеры получают границу только при функциональной необходимости.
- Смежные поверхности используют одну общую границу.

**Role-based Borders**

| Component                                | Role             | Width    |
| ---------------------------------------- | ---------------- | -------- |
| Card, Panel, App Shell                   | Surface          | 1 px     |
| Inspector, Dialog, Drawer, Popover, Menu | Surface          | 1 px     |
| Table Container                          | Surface          | 1 px     |
| Table Row, Section Divider               | Divider          | 1 px     |
| Input, Select, Textarea                  | Control          | 1 px     |
| Checkbox, Radio, Outline Button          | Control          | 1 px     |
| Primary, Ghost, Destructive Button       | None             | 0 px     |
| Secondary Button                         | None / Control   | 0 / 1 px |
| Invalid Control                          | Error            | 1 px     |
| Focus Ring                               | Focus            | 2 px     |
| Active Indicator                         | Accent Indicator | 2 px     |

Контур Secondary применяется при необходимости распознавания компонента. Disabled использует Surface вместо Control. Граница Readonly определяется по [Interactive Color States](#interactive-color-states--functional-feedback).

**Independent Focus Ring** — сохранять основную границу и компоновку. Геометрия и видимость контура — см. [Accessibility & Contrast](#accessibility--contrast--accessibility-by-design). Видимость фокуса при прокрутке — см. [§13.2](#132-focus-management).

**Horizontal Separation** — таблицы используют Surface для внешней границы, разделения Header / Body / Footer и функциональных групп. Между строками применяется Divider. Вертикальные линии по умолчанию отсутствуют, допускаются для закреплённых колонок, групп и специализированных таблиц.

**Independent Selection Indicators**

- Quick Inspect — Accent Subtle + индикатор Accent Indicator 2 px + обозначение открытого Inspector.
- Bulk Selection — отмеченный Checkbox.
- Keyboard Focus — независимый Focus Ring.

Состояния независимы, могут сочетаться и передаются программно.

Контраст функциональных границ и исключения — см. [Accessibility & Contrast](#accessibility--contrast--accessibility-by-design).

#### Elevation System — Hybrid Elevation

Обычные поверхности разделяются фоном и границами. Тени применяются исключительно для функционального отделения плавающих поверхностей.

**Four Elevation Levels**

| Level | Role     | Components                                                       |
| ----- | -------- | ---------------------------------------------------------------- |
| E0    | Flat     | App Shell, Card, Panel, Data Grid, Sticky Header, Inspector Push |
| E1    | Floating | Tooltip, Menu, Popover, Dropdown, Select, Toast                  |
| E2    | Overlay  | Inspector Overlay / Focused Overlay, Drawer                      |
| E3    | Modal    | Dialog, Confirmation Dialog, Command Palette                     |

**Dual-layer Shadows** — Contact + Ambient. Порядок значений — offset-x, offset-y, blur, spread, opacity. E0 — none.

Light — базовый цвет `Neutral 950`.

| Level | Contact           | Ambient             |
| ----- | ----------------- | ------------------- |
| E1    | 0 1px 2px 0 / 8%  | 0 4px 12px 0 / 8%   |
| E2    | 0 2px 6px 0 / 10% | 0 8px 24px 0 / 12%  |
| E3    | 0 4px 8px 0 / 12% | 0 16px 48px 0 / 16% |

Dark — базовый цвет `Black`.

| Level | Contact           | Ambient             |
| ----- | ----------------- | ------------------- |
| E1    | 0 1px 3px 0 / 24% | 0 4px 12px 0 / 24%  |
| E2    | 0 2px 6px 0 / 28% | 0 8px 24px 0 / 32%  |
| E3    | 0 4px 8px 0 / 32% | 0 16px 48px 0 / 40% |

**Role-based Surface Depth** — E1–E3 используют Floating + Border Surface + соответствующий Shadow. Для всех трёх уровней сохраняется единый фон Floating. Sticky Header использует Border Surface без автоматической тени при прокрутке.

**Overlay Scrim**

| Role  | Light               | Dark          |
| ----- | ------------------- | ------------- |
| None  | Transparent         | Transparent   |
| Soft  | `Neutral 950` / 24% | `Black` / 36% |
| Modal | `Neutral 950` / 40% | `Black` / 56% |

Scrim определяется модальностью независимо от уровня Elevation. Немодальные поверхности — None, Modal Drawer — Soft, Focused Overlay Inspector, Modal Dialog и Command Palette — Modal. Вложенные модальные поверхности используют один эффективный Scrim без суммирования затемнения. Backdrop Blur по умолчанию отключён.

**Context-aware Stacking** — Elevation и z-index независимы. Visual Stack задаёт визуальный порядок слоёв. Interaction Stack определяет доступность контекстов, обработку команд и модальность независимо от z-index (см. [§13.4](#134-surface-modality--interaction-stack)).

| Layer            | Base Index |
| ---------------- | ---------- |
| Workspace        | 0          |
| Persistent Shell | 10         |
| Sticky Elements  | 20         |
| Overlay          | 30         |
| Modal Scrim      | 40         |
| Modal Surface    | 50         |

Локальные плавающие поверхности размещаются относительно активного контекста. Уведомления сохраняют модальность и оставляют критические действия открытыми и доступными.

**Functional Depth Principles**

- Исключить цветные тени, Glow, декоративный Neumorphism и Hover Shadow обычных карточек.
- Помимо теней обозначать границы и интерактивные состояния другими визуальными признаками.
- Анимировать blur и spread только при функциональной необходимости.
- Показывать тени плавающих поверхностей и Focus Ring целиком, без обрезания.
- При использовании Scrim обеспечить управление фокусом, доступную семантику и блокировку фоновых взаимодействий.

#### Interactive Color States — Functional Feedback

**Composable States** — состояния разных групп могут сочетаться.

- Interaction — Default, Hover, Pressed.
- Focus — Unfocused, Focus-visible.
- Selection — Unselected, Selected, Checked, Mixed.
- Availability — Enabled, Disabled, Readonly.
- Validation — Neutral, Error.
- Operation — Idle, Loading.

Filled, Empty и Placeholder — состояния содержимого.

**Interactive Tokens**

| Role                           | Light         | Dark          |
| ------------------------------ | ------------- | ------------- |
| Neutral Default                | `Neutral 050` | `Neutral 875` |
| Neutral Hover                  | `Neutral 100` | `Neutral 850` |
| Neutral Pressed                | `Neutral 150` | `Neutral 800` |
| Control Border Hover / Pressed | `Neutral 600` | `Neutral 450` |
| Error Hover                    | `Error 700`   | `Error 200`   |
| Error Pressed                  | `Error 800`   | `Error 400`   |

Accent States наследуются из Accent Color System, Error Solid и Error On Solid — из Semantic Color System. Компоненты обращаются к цветам через функциональные роли.

**Unified Button State Matrix**

| Variant     | Default         | Hover         | Pressed         |
| ----------- | --------------- | ------------- | --------------- |
| Primary     | Accent Solid    | Accent Hover  | Accent Pressed  |
| Secondary   | Neutral Default | Neutral Hover | Neutral Pressed |
| Outline     | Transparent     | Neutral Hover | Neutral Pressed |
| Ghost       | Transparent     | Neutral Hover | Neutral Pressed |
| Destructive | Error Solid     | Error Hover   | Error Pressed   |

Outline использует Border Control, Secondary — при необходимости распознавания. Hover и Pressed усиливают существующий функциональный контур. Focus-visible добавляет независимый Focus Ring (см. [Border System](#border-system--functional-borders)).

**Stable Control Surface**

| State            | Background | Border               | Text                 |
| ---------------- | ---------- | -------------------- | -------------------- |
| Default / Filled | Surface    | Control              | Primary              |
| Empty            | Surface    | Control              | Tertiary placeholder |
| Hover            | Surface    | Control Hover        | Primary              |
| Focus-visible    | Surface    | Control + Focus Ring | Primary              |
| Error            | Surface    | Error                | Primary              |
| Readonly         | Subtle     | Surface / Control    | Primary              |
| Disabled         | Subtle     | Surface              | Disabled             |

Readonly сохраняет Border Control, если он необходим для распознавания компонента. Placeholder дополняет обязательный Label. Error отображается границей и текстовым пояснением.

**Accent Selection** — Checked / Mixed используют Accent Solid и соответствующий символ. Radio — Accent Indicator. Switch — Accent Solid и положение Thumb. Заполненные выбранные элементы наследуют Accent Hover / Pressed.

**Persistent Selection** — Navigation, Tabs, Menu и Rows используют Transparent по умолчанию, Neutral Hover / Pressed при взаимодействии и Accent Subtle + Accent Indicator для Selected / Current. При Hover сохраняется выбранное состояние. Quick Inspect, Bulk Selection и Keyboard Focus независимы (см. Border System). См. [Independent Grid Interaction State (§13.7)](#137-data-grid-interaction).

**Explicit Availability** — Disabled использует нейтральные токены без глобального снижения opacity. Readonly сохраняет читаемость и применимые взаимодействия. Loading сохраняет цветовую идентичность и геометрию компонента, обозначает выполнение операции и предотвращает недопустимый повторный запуск.

**State Composition** — Availability → Validation → Selection → Interaction → Operation → Focus. При Hover сохраняется Error Border, при Focus сохраняются Error и Selected. Disabled подавляет недоступные взаимодействия.

**Contextual Foreground Fallback** — при недостаточном контрасте Tertiary на интерактивном фоне использовать Secondary. На Dark Neutral Pressed (`Neutral 800`) заменить Tertiary (`Neutral 450`) на Secondary (`Neutral 400`). Снижать opacity функциональных цветов допустимо только после повторной проверки контраста.

**Functional Interaction Principles**

- Hover применяется на поддерживающих его устройствах. Доступность действия должна быть различима и без Hover.
- При смене состояния геометрия компонента сохраняется, дополнительные тени исключены.
- Focus-visible независим от Hover, Error и Selection.
- Цветовые переходы наследуют Motion Tokens (см. [§10.2](#102-motion-tokens--fixed-motion-scale)). Reduced Motion сохраняет визуальную обратную связь (см. [§10.10](#1010-reduced-motion--system--override)).

#### Data Visualization Colors — Controlled Hybrid

Cobalt — основной аналитический цвет. Дополнительная категориальная палитра применяется исключительно внутри аналитического слоя.

**Six Series Palette**

| Series      | Light         | Dark          |
| ----------- | ------------- | ------------- |
| 01 — Cobalt | `Cobalt 700`  | `Cobalt 500`  |
| 02 — Teal   | `Teal 700`    | `Teal 300`    |
| 03 — Ochre  | `Ochre 700`   | `Ochre 300`   |
| 04 — Violet | `Violet 700`  | `Violet 300`  |
| 05 — Rose   | `Rose 700`    | `Rose 300`    |
| 06 — Slate  | `Neutral 600` | `Neutral 450` |

**Visualization-only Colors** — исключить Teal, Ochre, Violet и Rose из навигации, кнопок, обычных тегов и оформления модулей.

**Five Analytical Roles**

- Primary — Cobalt.
- Comparative — Slate / Neutral.
- Categorical — Series Palette.
- Semantic — Success / Warning / Error по предметному значению.
- Contextual — нейтральные цели, ограничения и ориентиры.

**Explicit Temporal Separation**

| Data Type      | Color                  | Style                      |
| -------------- | ---------------------- | -------------------------- |
| Actual         | Series Color           | Solid, 2px                 |
| Planned        | Slate                  | Short dashed, 1.5px        |
| Forecast       | Inherited Series Color | Long dashed, 2px           |
| Forecast Range | Inherited Series Color | Area, Light 12% / Dark 16% |
| Today Marker   | Neutral                | Dotted, 1px                |

Показывать Forecast Range только при наличии соответствующих данных. Цвет и тип линии должны однозначно различать фактические, запланированные и прогнозные значения.

**Stable Series Mapping** — закрепить индекс цвета за стабильным идентификатором серии в аналитическом контексте. Сохранять индексы при сортировке, фильтрации, смене периода и темы. Cobalt приоритетен для основной серии. Slate резервируется для Other или нейтрального сравнения. Если серий больше шести, использовать Top 5 + Other с доступной детализацией либо альтернативное представление.

**Role-based Chart Mapping**

| Chart               | Strategy                            |
| ------------------- | ----------------------------------- |
| Line                | Primary / Comparative / Categorical |
| Bar                 | Primary by default                  |
| Grouped Bar         | Comparative / Categorical           |
| Stacked Bar / Donut | Categorical                         |
| Area                | Series Color + Subtle Fill          |
| Scatter             | Primary / Categorical               |
| Heatmap             | Sequential Scale                    |
| Progress            | Accent / Contextual Semantic        |

Donut показывает структуру целого. Для точного сравнения предпочтительны Bar Chart и Data Grid.

**Five-step Sequential Scale**

| Level   | Light         | Dark          |
| ------- | ------------- | ------------- |
| Zero    | `Neutral 100` | `Neutral 875` |
| Low     | `Cobalt 100`  | `Cobalt 950`  |
| Medium  | `Cobalt 200`  | `Cobalt 750`  |
| High    | `Cobalt 500`  | `Cobalt 600`  |
| Maximum | `Cobalt 700`  | `Cobalt 300`  |

Пороги интенсивности определяет предметный модуль. Отличать Missing Data от Zero с помощью штриховки или специального маркера с пояснением.

**Contextual Thresholds** — обычный прогресс использует Cobalt. Success обозначает достижение цели. Warning / Error обозначают приближение к ограничению или его нарушение по правилам предметного модуля. Универсальные процентные пороги отсутствуют.

**Neutral Infrastructure**

| Role                  | Light          | Dark           |
| --------------------- | -------------- | -------------- |
| Chart Background      | Surface        | Surface        |
| Axis Labels           | Text Secondary | Text Secondary |
| Axis Line / Crosshair | `Neutral 500`  | `Neutral 500`  |
| Grid Lines            | `Neutral 150`  | `Neutral 800`  |
| Reference Line        | `Neutral 600`  | `Neutral 450`  |
| Tooltip Background    | Floating       | Floating       |
| Tooltip Border        | Border Surface | Border Surface |
| Tooltip Shadow        | E1             | E1             |

Для функционально значимых линий использовать Reference Line вместо декоративных Grid Lines.

**Selective Highlighting** — выделенная серия сохраняет цвет. Выделение передаётся толщиной линии, маркером, контуром или выделением легенды. Остальные серии сохраняют читаемость. Highlight и Filter независимы. Точные значения доступны без обязательного Hover. См. [Series Visibility и независимые аналитические состояния (§13.8)](#138-chart--analytical-interaction).

**Redundant Visual Encoding** — дополнять цвет формой, маркерами, подписями, типом линии или альтернативным представлением. Тип линии сохраняет временную семантику. Текст легенд использует Primary / Secondary. Требования к графике и проверке цветового зрения — см. [Accessibility & Contrast](#accessibility--contrast--accessibility-by-design).

#### Accessibility & Contrast — Accessibility by Design

**Contrast Standard** — WCAG 2.2 AA обязателен для всех модулей. Для функционального текста любого размера внутренний минимум — 4.5:1. Цель для Primary Text на нейтральных поверхностях — ≥ 7:1. Значимые нетекстовые элементы требуют контраста ≥ 3:1 относительно смежных цветов.

**Approved Contrast Matrix** — минимальные расчётные значения на пяти основных нейтральных поверхностях.

| Role           | Light | Dark  | Required   |
| -------------- | ----- | ----- | ---------- |
| Primary        | 12.91 | 12.11 | 7.0 target |
| Secondary      | 5.88  | 6.05  | 4.5        |
| Tertiary       | 4.67  | 4.93  | 4.5        |
| Accent Text    | 5.05  | 5.78  | 4.5        |
| Control Border | 3.14  | 3.65  | 3.0        |

**Role-based Contrast Contract** — проверять пару Foreground / Background во всех применимых состояниях и обеих темах. Для акцентного текста использовать Accent Text, исключив подмену фирменным Brand Color. Учитывать итоговые цвета после композиции прозрачных слоёв. Сравнивать с порогами без округления.

**Functional Contrast Separation** — функциональные границы, иконки, индикаторы и значимая графика требуют контраста ≥ 3:1. Декоративные разделители, границы поверхностей и тени освобождаются от этого порога, если элемент можно распознать и понять без них.

**Independent Accessible Focus** — внешний Focus Ring толщиной 2 px с отступом 2 px и контрастом ≥ 3:1 относительно смежного фона. Контур остаётся видимым целиком независимо от границ контейнера, перекрывающих поверхностей, Error и Selection. Для нестандартного фона использовать проверенную контрастную альтернативу.

**Redundant State Encoding** — для статусов, ошибок, выделения, навигации, финансовых изменений и аналитических серий дополнять цвет независимым признаком — текстом, формой, маркером, знаком или другим обозначением.

**Color Vision Validation** — проверять графики обеих тем с симуляцией Protanopia, Deuteranopia, Tritanopia и Grayscale. При недостаточной различимости использовать независимые визуальные признаки или альтернативное представление.

**Explicit Contrast Exceptions**

- Disabled допускает сниженный контраст только для действительно неактивных контролов.
- Readonly, Placeholder, Archived Data и Missing Data сохраняют полный текстовый контраст.
- Декоративные элементы освобождаются от требований функционального контраста.
- Forecast Range и Heatmap используют прозрачность и последовательные оттенки при наличии доступного представления значений и соблюдении применимых требований WCAG.

**Contrast Fallback Chain** — Approved Role Pair → Contextual Fallback → Surface Adjustment → Design System Review. Запрещены произвольные локальные HEX, CSS-фильтры и снижение opacity для обхода требований контраста.

**Three-layer Accessibility Validation**

1. Token Validation — Node Test Runner проверяет цветовые пары, темы, состояния и композицию прозрачных слоёв.
2. Component Validation — Playwright + axe-core проверяют реальные стили, семантику, состояния и фокус.
3. Visual Validation — Manual Review + Visual Regression охватывают графики, цветовое зрение, сложные состояния и реальные экраны.

Общая Traceability и Regression Governance — см. [§14.12](#1412-navigation--state-management-quality-gate).

**Accessibility Quality Gate** — перед завершением компонента проверить обе темы, применимые состояния, текстовый и функциональный контраст, видимость фокуса, независимость информации от цвета, Disabled / Readonly и прозрачные слои. Обязательны автоматические тесты и ручная визуальная проверка. Нарушение обязательных требований блокирует завершение компонента. Проверка масштабирования и перестроения содержимого — см. Zoom & Reflow в [§12.11](#1211-responsive-quality-gate). См. [System-aware Accessibility Preferences (§13.10)](#1310-assistive-technology--semantics). Проверки доступности входят в общий контракт взаимодействия (см. [§13.11](#1311-interaction--accessibility-quality-gate)).

Расчётная проверка токенов не подтверждает соответствие реализованного приложения WCAG 2.2 AA.

#### Color Token Architecture — Selective Three-layer

**Architecture** — Primitive → Semantic → Component. Простые компоненты используют Semantic Tokens напрямую. Component Tokens создаются только при необходимости отдельного контракта.

**Unified Primitive Registry** — единый независимый от темы реестр. Каждый HEX объявляется один раз. В таблицах Light / Dark запись `Family Index` обозначает ссылку на примитив соответствующей семьи и индекса.

**Consolidated Neutral Scale**

| Index | HEX       |
| ----- | --------- |
| 000   | `#FFFFFF` |
| 050   | `#F7F8FA` |
| 100   | `#F0F2F5` |
| 125   | `#EEF0F5` |
| 150   | `#E7EAF0` |
| 200   | `#D8DDE5` |
| 300   | `#BFC6D1` |
| 400   | `#A5ACB9` |
| 450   | `#929BAA` |
| 500   | `#7A8494` |
| 600   | `#626975` |
| 625   | `#606875` |
| 650   | `#505966` |
| 700   | `#484F5B` |
| 750   | `#383D47` |
| 800   | `#30343D` |
| 850   | `#292D35` |
| 875   | `#252830` |
| 900   | `#20242C` |
| 925   | `#1E2025` |
| 950   | `#14161B` |

Исключать Neutral 300 и 700 из рабочего реестра только после подтверждения отсутствия зависимостей.

**Consolidated Cobalt Scale**

| Index | HEX       |
| ----- | --------- |
| 100   | `#E9EEFF` |
| 200   | `#B5C4FF` |
| 300   | `#8CA3FF` |
| 400   | `#7894FF` |
| 500   | `#6685FF` |
| 600   | `#5877EA` |
| 700   | `#3658CF` |
| 750   | `#4054A3` |
| 800   | `#2948B8` |
| 900   | `#203B9C` |
| 950   | `#252D48` |

Индексы — стабильные идентификаторы. Равномерность шага яркости не гарантируется.

**Semantic Primitives**

| Family  | Index → HEX                                                                                                            |
| ------- | ---------------------------------------------------------------------------------------------------------------------- |
| Success | 100 `#E8F5EC`, 300 `#86D9A2`, 800 `#166534`, 950 `#20382B`                                                             |
| Warning | 100 `#FFF4DB`, 300 `#F4C46B`, 800 `#92400E`, 950 `#3B3020`                                                             |
| Error   | 100 `#FDECEA`, 200 `#FFB3AC`, 300 `#FF9A91`, 400 `#F08077`, 600 `#B42318`, 700 `#912018`, 800 `#781B15`, 950 `#402827` |

**Visualization Primitives**

| Family | 300       | 700       |
| ------ | --------- | --------- |
| Teal   | `#55C5C9` | `#087F8C` |
| Ochre  | `#E6B45E` | `#95621B` |
| Violet | `#C4A0E8` | `#8054AD` |
| Rose   | `#E99BC1` | `#A34F76` |

**Additional Primitives** — Ink `#10141F`, Black `#000000`. Info, Slate и аналитический Cobalt наследуют существующие примитивы.

**Nine Functional Groups** — Background, Text, Border, Accent, Status, Interaction, Focus, Overlay, Chart. Elevation использует отдельную группу `--shadow-*`.

**Role-first Naming**

- Primitive — `--color-{family}-{index}`.
- Semantic — `--color-{group}-{role}-{state}`.
- Component — `--{component}-{property}-{state}`.

State добавляется только при необходимости. Имена функциональных токенов независимы от физического цвета, темы и предметного модуля.

**Semantic Theme Mapping** — Light и Dark используют одинаковые функциональные имена с тематическими ссылками на примитивы. Выбор цвета по теме выполняется на уровне Semantic.

**Selective Component Contracts**

| Component                                    | Strategy                |
| -------------------------------------------- | ----------------------- |
| Text, Icon, Card, Panel, Badge, Status       | Direct Semantic         |
| Button, Form Controls, Data Grid, Navigation | Component Contract      |
| Inspector, Dialog, Drawer                    | Shared Surface Contract |
| Chart                                        | Shared Chart Contract   |

**Strict Dependency Direction** — Primitive содержит физическое значение. Semantic ссылается на Primitive или базовую Semantic Role. Component ссылается на Semantic. UI использует Semantic / Component. Циклические зависимости и прямое использование примитивов предметными модулями запрещены.

**CSS-native Modular Tokens** — предлагаемая структура `src/styles/tokens/`

- `index.css` — единая точка подключения.
- `primitives.css` — физические значения.
- `semantic.css` — тематические соответствия.
- `visualization.css` — аналитические роли.
- `elevation.css` — тени и глубина.

Component Tokens располагаются рядом со стилями компонентов. Отдельный генератор токенов не требуется. Интеграция структуры с существующей архитектурой выполняется после проверки репозитория.

**Shared Visualization Adapter** — Recharts использует CSS Chart Tokens напрямую либо через общий адаптер вычисленных значений. Дублирование HEX в JavaScript запрещено. Переключение темы обновляет значения, сохраняя идентификаторы серий.

**Centralized Token Governance** — существующие роли имеют приоритет. Новые примитивы требуют обоснования и проверки контраста. Перед изменением или удалением токена проверить зависимости. Изменения цветовой системы сопровождаются обновлением DESIGN_SYSTEM.md и тестов.

**Structural Token Validation**

- Unique Primitives.
- Reference Integrity.
- Theme Parity.
- Dependency Integrity.
- Contrast Contracts.
- No Hardcoded Colors.
- Visualization Integrity.

Исключения из No Hardcoded Colors — пользовательские изображения, сторонние логотипы, импортированные SVG и внешние материалы, не принадлежащие цветовой системе интерфейса.

### Отступы

Базовый шаг — **4 px**. Не использовать произвольные значения без функциональной необходимости.

| Контекст                      | Значение                                       |
| ----------------------------- | ---------------------------------------------- |
| Иконка — текст                | 8 px                                           |
| Элементы внутри группы        | 8–12 px                                        |
| Внутренний отступ компонента  | 12–16 px                                       |
| Внутренний отступ карточки    | 16–20 px                                       |
| Между модулями Workspace Grid | См. Grid gap в таблице Responsive Grid ниже    |
| Workspace padding             | См. размеры App Shell ниже (§04)               |
| Между секциями                | См. Section gap в таблице Responsive Grid ниже |
| Module padding                | 16 px                                          |

**Responsive Grid** — размеры в CSS px. Совпадение значений независимых семантических ролей не связывает их токены. Количество колонок — параметр компоновки §12.8.

| Токен                                       | Значение        |
| ------------------------------------------- | --------------- |
| Grid threshold — Expanded                   | 960 px          |
| Grid threshold — Intermediate               | 600 px          |
| Grid gap — Expanded / Intermediate / Narrow | 16 / 16 / 12 px |
| Section gap                                 | 24 px           |
| Nested layout gap                           | 12–16 px        |
| Compact Metric min                          | 160 px          |
| Standard Metric min                         | 240 px          |
| Analytical Module min                       | 320 px          |
| Complex Module min                          | 480 px          |
| Content max — Narrow                        | 480 px          |
| Content max — Standard                      | 720 px          |
| Content max — Wide                          | 960 px          |

### Скругления

| Токен         | Значение | Применение                  |
| ------------- | -------- | --------------------------- |
| `radius.none` | 0 px     | Разделители, таблицы        |
| `radius.sm`   | 4 px     | Вложенные элементы, статусы |
| `radius.md`   | 6 px     | Кнопки, поля, карточки      |
| `radius.lg`   | 8 px     | Dialog, Popover             |
| `radius.full` | 9999 px  | Аватары, переключатели      |

Большие скругления не используются для основных поверхностей.

### Размеры компонентов

| Размер | Плотность   | Control height | Row height | Button padding X | Button icon size | Применение                                  |
| ------ | ----------- | -------------- | ---------- | ---------------- | ---------------- | ------------------------------------------- |
| SM     | Compact     | 28 px          | 32 px      | 8 px             | 16 px            | Фильтры, toolbar, компактные действия       |
| MD     | Balanced    | 36 px          | 40 px      | 12 px            | 16 px            | Основные кнопки и поля, размер по умолчанию |
| LG     | Comfortable | 44 px          | 48 px      | 16 px            | 20 px            | Крупные формы и основные CTA                |

Внутри одной группы размеры не смешиваются произвольно.

#### Data Grid Geometry

| Токен                              | Значение, px |
| ---------------------------------- | ------------ |
| Selection / Icon Action column min | 48           |
| Short Status column min            | 96           |
| Date / Short Context column min    | 120          |
| Numeric Data column min            | 144          |
| Entity Identity column min         | 160          |
| Description column min             | 200          |
| Cell padding X                     | 12           |

#### Form Geometry

| Токен                        | Значение, px |
| ---------------------------- | ------------ |
| Compact Field preferred min  | 120          |
| Standard Field preferred min | 200          |
| Field column gap             | 16           |
| Field row gap                | 16           |
| Label → Control gap          | 8            |
| Control → Helper/Error gap   | 4            |
| Form section gap             | 24           |

#### Chart Geometry

| Класс          | Preferred width, px | Preferred height, px |
| -------------- | ------------------- | -------------------- |
| Sparkline      | 96                  | 32                   |
| Compact Chart  | 240                 | 160                  |
| Standard Chart | 320                 | 240                  |
| Detailed Chart | 480                 | 320                  |

Размеры графиков относятся непосредственно к области построения. Минимумы столбцов, полей и графиков являются предпочтительными геометрическими ограничениями. Их применение описано в [§12.9](#129-adaptive-content). Универсальный жёсткий CSS `min-width` для них не задаётся.

#### Scroll & Overflow

| Токен                           | Значение |
| ------------------------------- | -------- |
| Workspace visible body minimum  | 240 px   |
| Inspector visible body minimum  | 160 px   |
| Drawer visible body minimum     | 160 px   |
| Dialog visible body minimum     | 120 px   |
| Data Grid unfrozen area minimum | 160 px   |
| Scroll visibility clearance     | 8 px     |

Минимумы определяют допустимость закрепления (§12.10). Они не задают жёстких CSS-ограничений размеров поверхностей.

### Размеры App Shell

| Токен                                      | Значение                                       |
| ------------------------------------------ | ---------------------------------------------- |
| Rail collapsed                             | 56 px                                          |
| Rail expanded                              | 208 px                                         |
| Rail item height                           | 36 px                                          |
| Rail navigation icon                       | 20 px                                          |
| Rail item gap                              | 4 px                                           |
| Rail zone gap                              | 16 px                                          |
| Primary / Secondary Topbar height          | 48 / 40 px                                     |
| Topbar inset — Standard / Compact / Reflow | 16 / 12 / 8 px                                 |
| Primary / Secondary control size           | [Control height MD / SM](#размеры-компонентов) |
| Topbar control gap                         | 4 px                                           |
| Topbar context gap                         | 8 px                                           |
| Topbar zone gap                            | 12 px                                          |
| Secondary tab gap                          | 4 px                                           |
| Secondary tab padding X                    | 12 px                                          |
| Page Header context gap                    | 8 px                                           |
| Page Header description gap                | 4 px                                           |
| Identity → Controls gap                    | 16 px                                          |
| Page Header action gap                     | 8 px                                           |
| Page Header control gap                    | 8 px                                           |
| Header → Content gap                       | 24 px                                          |
| Sidebar width                              | 224 px                                         |
| Sidebar header height                      | 48 px                                          |
| Sidebar item height                        | 32 px                                          |
| Sidebar navigation icon                    | 16 px                                          |
| Sidebar horizontal inset                   | 12 px                                          |
| Sidebar item padding X                     | 8 px                                           |
| Sidebar item gap                           | 4 px                                           |
| Sidebar group gap                          | 16 px                                          |
| Sidebar label line height                  | 16 px                                          |
| Sidebar label gap                          | 8 px                                           |
| Inspector min / default / max              | 360 / 400 / 480 px                             |
| Drawer min / default / max                 | 400 / 560 / 720 px                             |
| Standard Content Minimum                   | 720 px                                         |
| Compact Content Minimum                    | 480 px                                         |
| Non-modal Visible Content Minimum          | 320 px                                         |
| Drawer Background Reveal                   | 48 px                                          |
| Reflow reference                           | 320 CSS px                                     |
| Workspace padding / Standard               | 24 px на сторону                               |
| Workspace padding / Compact                | 16 px на сторону                               |
| Workspace padding / Reflow                 | 12 px на сторону                               |

**Внутренняя геометрия рабочих поверхностей** — размеры в CSS px. Общие интервалы используют существующие токены §04.

| Токен             | Inspector | Drawer |
| ----------------- | --------- | ------ |
| Header min-height | 48 px     | 56 px  |
| Header padding X  | 16 px     | 24 px  |
| Body padding      | 16 px     | 24 px  |
| Footer min-height | 56 px     | 64 px  |
| Footer padding X  | 16 px     | 24 px  |
| Section gap       | 24 px     | 24 px  |
| Field gap         | 16 px     | 16 px  |
| Action gap        | 8 px      | 8 px   |
| Reflow padding    | 12 px     | 12 px  |

### Статус проверки

- **P3-01** — геометрия оболочки определена на уровне дизайн-контракта (§12.1–12.3).
- **P2-01** — размерные правила зафиксированы. Требуется проверка компонентов.
- Геометрия **не протестирована в реальном приложении**. Необходимо проверить сочетания Rail, двухуровневого Topbar, Sidebar и Inspector, доступную ширину Workspace и переключение Push / Overlay.

## 05. Typography & Data

См. [§15.2](#152-numeric-formatting-precision--units), [§15.3](#153-currency--monetary-presentation), [§15.4](#154-temporal-model--period-architecture), [§15.9](#159-data-visualization--analytical-presentation).

Privacy и Validity при представлении состояния — см. [§14.2](#142-state-architecture--ownership), [§14.7](#147-state-restoration--invalidation).

- **Font Family:** Geist — интерфейс и текст; Geist Mono — числовые данные.
- **Typography Scale:**
  - Metric XL — 32/40px, 600.
  - Page Title — 24/32px, 600.
  - Section Title — 18/24px, 600.
  - Component Title — 14/20px, 600.
  - Body — 13/20px, 400.
  - Secondary — 12/16px, 400.
  - Micro Label — 11/16px, 500.
- **Numeric Typography — Data First:** monospace для сумм, процентов, дат, времени и числовых показателей. Числовые столбцы выравниваются вправо.
- **Data Formatting:** `$12,480.50`, `+$2,400.00`, `−$140.00`, `12.5%`, `+4.82%`, `24 Dec 2026`, `14:30`, `01:24:36`, `10.42 km`, `4:32 /km`. Подтверждённый ноль — `$0.00`, отсутствующее числовое значение — `—`. Правила доступности и достоверности данных — см. [§11.1](#111-data-integrity-principles--multidimensional-integrity). Сокращения (`$124.8k`) допустимы только в аналитике и на графиках. В формах, таблицах операций и Inspector — точные значения. Адаптация чисел при нехватке места — см. Precision-preserving Adaptation в [§12.9](#129-adaptive-content).
- **Metric Hierarchy:** Primary — 32px; Secondary — 20–24px; Supporting — 13–14px. Связанные метрики объединяются в группы.
- **Semantic Colors — Selective Semantic:** основные значения нейтральные; семантический цвет применяется к изменениям, статусам и предупреждениям с учётом их смысла. Цветовые роли — см. [раздел 04](#semantic-color-system--functional-semantic).
- **Data Visualization — Hybrid:** Line — динамика; Area — накопления и долгосрочная динамика; Bar — сравнение; Donut — распределение; Sparkline — компактная динамика; Progress Bar — выполнение целей. Тонкие линии, нейтральная сетка, минимум подписей и декоративных эффектов. Цветовые роли и стили серий — см. [Data Visualization Colors](#data-visualization-colors--controlled-hybrid).

## 06. Component System

См. [§15.9](#159-data-visualization--analytical-presentation), [§15.10](#1510-analytical-interaction--exploration).

Unified Palette, Domain-owned Forms — см. [§14.10](#1410-global-search--index-architecture), [§14.11](#1411-command-palette--command-architecture).

См. [Unified Multi-mode Palette (§14.11)](#1411-command-palette--command-architecture).

См. [Shared Discovery Surface, Semantic Search Results (§14.10)](#1410-global-search--index-architecture).

Перед завершением каждого компонента обязательна проверка его адаптивных контрактов по [Responsive Quality Gate (§12.11)](#1211-responsive-quality-gate).

Границы компонентов, разделители и контуры состояний — см. [Border System](#border-system--functional-borders).

Цветовые роли кнопок, полей, элементов выбора и строк таблиц, а также сочетания состояний — см. [Interactive Color States](#interactive-color-states--functional-feedback).

### 6.1. Buttons

Five Variants: Primary, Secondary, Outline, Ghost, Destructive. Fixed Height Control Geometry — фиксированная высота border-box, содержимое по центру. Высота, горизонтальные отступы и размер иконки — см. [размеры компонентов в §04](#размеры-компонентов) (по умолчанию MD). Скругление — `radius.md`, gap — «Иконка — текст» (§04). Один Primary на логическую область. Icon Button квадратная со стороной по высоте контрола. Ширина текстовой кнопки определяется содержимым. Без декоративных теней и градиентов. Сохранять прямой доступ к основным действиям. Для Icon-only обязательны однозначная иконка и доступное название (см. [§12.9](#129-adaptive-content)). Для кнопок без текста обязательны доступное имя и полноценная область активации (см. [§13.5](#135-control-interaction--target-geometry)).

### 6.2. Form Controls

Outlined. Input, Number Input, Currency Input, Textarea, Select, Multi Select, Combobox, Date Picker, Checkbox, Radio, Switch, Slider. Состояния полей и правила Placeholder — см. [Interactive Color States](#interactive-color-states--functional-feedback). Доступное имя включает видимую метку поля (см. [§13.5](#135-control-interaction--target-geometry)). Состав поля и программные связи с инструкциями, единицами измерения и ошибками определяет Semantic Field Anatomy (см. [§13.6](#136-forms--validation-interaction)). См. [Structured Form Accessibility Contract (§13.10)](#1310-assistive-technology--semantics).

Модель, серьёзность, момент выполнения и отображение ошибок валидации — см. [§11.5](#115-data-validation--consistency). При переносе связанных полей в одну колонку сохранять подписи, значения и результаты валидации (см. [Form Geometry](#form-geometry) и [§12.9](#129-adaptive-content)).

### 6.3. Selection Controls

Functional Hybrid. Tabs с нижним индикатором — навигация; Segmented Control — переключение представлений; Checkbox — множественный выбор; Radio — одиночный выбор; Switch — изменение состояния. Роль элемента выбора определяется его функцией (см. [§13.5](#135-control-interaction--target-geometry)).

### 6.4. Surfaces & Containers

Modular Hybrid. Surface, Panel, Card, Section, Metric Group, Divider. Связанные данные объединяются в модули. Избегать избыточных карточек и необоснованной вложенности контейнеров.

### 6.5. Data Tables

Dual-mode Scroll — Embedded Grid наследует вертикальную прокрутку Workspace, Workspace Grid управляет ею самостоятельно. Горизонтальная прокрутка локальна. Для Frozen Columns сохранять доступную незакреплённую область по [§04](#scroll--overflow) и [§12.10](#1210-scroll--overflow).

Data Grid. Paired Row-Control Dimensions — для каждой плотности использовать строку и встроенный контрол из одной пары (см. [размеры компонентов в §04](#размеры-компонентов)). По умолчанию — Balanced. Разделители таблицы — см. [Border System](#border-system--functional-borders). Числовые значения нейтральные, выравниваются вправо. Поддержка сортировки, фильтрации, выделения, групповых действий, управления столбцами и пагинации по необходимости. Открытие записи для Quick Inspect вызывает Inspector; Full Detail используется для полноценной работы с сущностью (см. [§8.5](#85-entity-navigation--entity-first-navigation)). Выделение строк для групповых действий — отдельное действие. Hybrid Adaptive Data Grid сохраняет двумерную структуру аналитических таблиц. Для журналов и списков доступны Priority Columns и Record View с сохранением пользовательских настроек (см. [Data Grid Geometry](#data-grid-geometry) и [§12.9](#129-adaptive-content)). См. [Data Grid Interaction (§13.7)](#137-data-grid-interaction). См. [Role-aware Tabular Semantics (§13.10)](#1310-assistive-technology--semantics).

### 6.6. Status Indicators

Dot Status + Neutral Tags. Цветные точки — статусы; нейтральные теги — категории; заполненные семантические badges — важные предупреждения.

### 6.7. Menus & Popovers

Unified Floating Surface. Общие правила фона, границ, отступов и elevation для Dropdown, Context Menu, Popover и Command Palette. Предусмотреть Command Palette с вызовом через Cmd/Ctrl + K для навигации и быстрых действий. Menu, Select, Combobox, Popover и Tooltip используют отдельные семантические контракты (см. [§13.5](#135-control-interaction--target-geometry)).

### 6.8. Dialog / Drawer / Inspector

Structured Adaptive Surface Layout — Header, прокручиваемый Body и при необходимости Footer с действиями. При недостатке высоты применять Progressive Surface Scroll Adaptation (см. [§12.10](#1210-scroll--overflow)). Dialog — подтверждения и короткие сценарии. Для Inspector и Drawer назначение и адаптация определены в [§12.7](#127-inspector--drawer), размеры — в [§04](#размеры-app-shell). Начальный фокус и его восстановление — см. [§13.2](#132-focus-management). Модальность поверхностей определяется Surface Modality Contract (см. [§13.4](#134-surface-modality--interaction-stack)).

### 6.9. Component States

Minimal Functional States. Empty, Loading, Error, Feedback. Skeleton сохраняет геометрию текущего представления. Empty State объясняет отсутствие данных и предлагает доступное действие. Ошибки локализуются рядом с проблемной областью. Длительность Toast зависит от типа сообщения (см. [§10.9](#109-system-feedback-timing--contextual-feedback-timing)). Состояния доступности и достоверности пользовательских данных — см. [§11.1](#111-data-integrity-principles--multidimensional-integrity). Без декоративных иллюстраций и избыточной анимации. Область представления ошибок, ограниченные режимы и действия восстановления определяются контрактом 11.9. Partial Data и Privacy сохраняют видимость критических предупреждений (см. [§12.9](#129-adaptive-content)). См. [Semantic Feedback Event Model (§13.9)](#139-feedback--accessible-announcements).
Интерактивный контракт визуализаций — [Chart & Analytical Interaction (§13.8)](#138-chart--analytical-interaction).

### 6.10. Component Architecture

Layered Architecture:

- Tokens — визуальные переменные.
- Primitives — базовые универсальные компоненты.
- Composite — составные универсальные компоненты.
- Domain — компоненты с предметной логикой.
- Screens — компоновка экранов.

Универсальные компоненты независимы от предметных модулей. Предметная логика остаётся внутри соответствующих модулей. Обязательны поддержка светлой и тёмной тем, клавиатурная навигация, видимый focus, доступные названия элементов управления и единая библиотека иконок Lucide. Семантические клавиатурные контракты компонентов — см. [§13.3](#133-keyboard-navigation). См. [Layered Semantic Responsibility (§13.10)](#1310-assistive-technology--semantics). Ответственность за проверки по слоям — Layer-aligned Validation Ownership (см. [§13.11](#1311-interaction--accessibility-quality-gate)).

## 07. Layout & Composition

См. [§15.9](#159-data-visualization--analytical-presentation).

Semantic Workspace Continuity — см. [§14.7](#147-state-restoration--invalidation), [§14.9](#149-navigation-context--cross-module-transitions).

См. [Domain-owned Workspace Composition (§14.9)](#149-navigation-context--cross-module-transitions).

### 7.1. Page Layout — Adaptive Hybrid

Компоновка страницы следует стратегии Adaptive Hybrid (см. [§12.1](#121-responsive-strategy)). Ширина страницы определяется её архетипом по правилам Archetype-based Width Policy (см. §7.6 и [§12.8](#128-responsive-grid)). Порядок учёта требований содержимого — см. Deterministic Content Resolution в [§12.9](#129-adaptive-content). Scroll Ownership и Sticky Budget — см. [§12.10](#1210-scroll--overflow). Проверки геометрии и экстремального содержимого — см. Geometry Validation и Content Stress в [§12.11](#1211-responsive-quality-gate).

### 7.2. Grid System — Adaptive Column Grid

- Workspace Grid использует 12 / 8 / 4 колонки по ширине Workspace Content (см. [§12.8](#128-responsive-grid)).
- Grid gap, Section gap, Nested layout gap, Module padding и базовый шаг — см. [§04](#отступы).
- Page padding задаётся режимом Workspace (см. §12.2). Сетка не добавляет внешний отступ.
- Вложенные структуры используют CSS Grid / Flexbox и адаптируются по ширине своего контейнера.

### 7.3. Page Header — Structured Header

Структура: Context → Identity + Actions → Controls. Обязателен только заголовок. Breadcrumbs, описание, действия и фильтры добавляются по необходимости. Вкладки L3 размещаются в Secondary Topbar. Адаптивная композиция — см. [§12.6](#126-topbar--page-header).

### 7.4. Surface Composition — Hybrid

Метрики и графики — самостоятельные модули; таблицы и журналы — преимущественно плоские поверхности; настройки — секции с разделителями; формы — логические группы полей. Правила вложенности контейнеров — см. [§6.4](#64-surfaces--containers).

### 7.5. Dashboard Composition — Modular Hierarchy

Асимметричная модульная композиция. Размер и визуальный вес блоков определяются значимостью информации.

Иерархия: Primary → Analytical → Operational → Supporting. Hierarchy-preserving Reflow сохраняет порядок и смысловые связи модулей при изменении числа колонок (см. [§12.8](#128-responsive-grid)).

### 7.6. Page Archetypes — Six Page Archetypes

- Overview — аналитические экраны. Ширина — Fluid.
- Data Management — журналы и реестры. Ширина — Full Width.
- Entity Detail — страницы сущностей. Ширина — Hybrid.
- Settings — настройки. Ширина — Constrained.
- Planner — календарь и планирование. Ширина — Fluid/Hybrid.
- Focus View — сосредоточенная работа. Ширина — Task-specific.

Классы максимальной ширины и выравнивание — см. [§12.8](#128-responsive-grid).

### 7.7. Content Density — Contextual Density

Смена числа колонок сохраняет выбранную плотность. По принципу Structure-first сначала перестраивать компоновку, затем при необходимости менять плотность компонентов (см. §12.1). Balanced — по умолчанию (см. раздел 01); Compact — насыщенные данными области; Comfortable — сложные формы и Focus View. Пары высот строк и контролов — см. [размеры компонентов в §04](#размеры-компонентов). Плотность компонентов определяется на уровне функциональной области независимо от адаптивных внешних отступов Workspace (см. §12.2).

### 7.8. Content Alignment — Functional Alignment

Заголовки, текст, метрики и фильтры выравниваются слева; числовые колонки таблиц, действия страницы и строки — справа; Empty States — по центру соответствующей области.

## 08. Navigation & Information Architecture

См. [§15.10](#1510-analytical-interaction--exploration).

Canonical Navigation Authority, Routing, History — см. [§14.1](#141-navigation-principles--architecture), [§14.2](#142-state-architecture--ownership), [§14.3](#143-routing--entity-navigation), [§14.4](#144-navigation-history--transactions), [§14.5](#145-navigation-guards--surface-coordination).

См. [Federated Command Registry, Shortcut Registry (§14.11)](#1411-command-palette--command-architecture).

См. [Federated Search, Scope, Result Activation (§14.10)](#1410-global-search--index-architecture).

См. [Context Transfer, Relationship Navigation, Return (§14.9)](#149-navigation-context--cross-module-transitions).

См. [Explicit Destination Precedence, Semantic Fallback (§14.7)](#147-state-restoration--invalidation).

См. [Route–View State Separation и Stable Typed State References (§14.2)](#142-state-architecture--ownership).

### 8.1. Navigation Hierarchy — Contextual Hybrid

См. [Semantic Application Structure (§13.10)](#1310-assistive-technology--semantics). См. [Functional Route Classification (§14.3)](#143-routing--entity-navigation).

- L0 — App Shell.
- L1 — Module / Rail.
- L2 — Page / Contextual Sidebar (страницы модуля, см. §12.5).
- L3 — Subsection / Secondary Topbar (подразделы страницы, см. [§12.6](#126-topbar--page-header)).
- L4 — Entity / Detail Page или Inspector.

См. [Semantic Navigation Hierarchy (§14.1)](#141-navigation-principles--architecture).

Не создавать дополнительные вложенные Sidebar. Глубокие связи реализовывать через переходы к сущностям.

### 8.2. Global Navigation — Zoned Rail

Три функциональные зоны: System, Workspace, Utilities. Адаптивные состояния и прокрутка зон — см. [§12.4](#124-navigation-rail).

Один модуль — одна иконка. Стабильный порядок элементов, один активный модуль, tooltip в свёрнутом состоянии. Фирменный акцент обозначает активный модуль.

### 8.3. Contextual Navigation — Shallow Grouped Navigation

Sidebar показывает страницы активного модуля без многоуровневых деревьев и вложенных Sidebar (см. [§12.5](#125-contextual-sidebar)). Страницы группируются по функциональному назначению. Заголовки групп не являются самостоятельными страницами. Группировка применяется только при необходимости.

### 8.4. Local Navigation — Functional Local Navigation

- Underline Tabs в Secondary Topbar адаптируются по схеме Tabs → Overflow → Selector (см. [§12.6](#126-topbar--page-header)); Segmented Control — представления одних данных (см. [§6.3](#63-selection-controls)).
- Anchor Navigation — навигация внутри длинной страницы.
- Breadcrumbs — положение в иерархии.
- Links — переходы к связанным сущностям.

### 8.5. Entity Navigation — Entity-first Navigation

Quick Inspect — просмотр и быстрые действия без ухода со страницы. Full Detail — полноценная работа с сущностью. См. [Explicit Entity Activation Contract (§13.7)](#137-data-grid-interaction). См. [Layered Semantic Context (§14.1)](#141-navigation-principles--architecture). См. [Stable Entity Addressability и Semantic Entity Destination (§14.3)](#143-routing--entity-navigation).

Каждая сущность имеет единый канонический маршрут и согласованный интерфейс независимо от точки входа.

### 8.6. Global Search — Universal Command Palette

Command Palette (см. [§6.7](#67-menus--popovers)) объединяет Navigation, Actions, Entities, System. См. [Domain-mediated Entity Resolution (§14.3)](#143-routing--entity-navigation).

Поиск по всем модулям, локальная индексация данных, недавние переходы и быстрые действия при пустом запросе.

Индексирование пользовательских данных выполняется локально. Поисковые результаты, история поиска и связанные представления подчиняются Global Privacy Context (см. [§11.2](#112-data-ownership--privacy)).

Поисковый индекс отражает подтверждённое состояние сущностей. Удалённые и архивные сущности обрабатываются согласно 11.6.

### 8.7. Navigation State — Selective Persistence

См. [Selective Workspace Continuity и Intent-aware View Persistence (§14.6)](#146-state-persistence--session-lifecycle).

Semantic Reference Entry и History Restoration Boundary — см. [§14.4](#144-navigation-history--transactions).

| Состояние                                      | Между модулями                         | После перезапуска       |
| ---------------------------------------------- | -------------------------------------- | ----------------------- |
| Последняя страница                             | Да                                     | Да                      |
| Rail — Preferred State                         | Да                                     | Да                      |
| Rail — Effective State                         | Вычисляется по доступному пространству | Вычисляется при запуске |
| Rail — Temporary State (Overlay Expanded)      | Нет                                    | Нет                     |
| Sidebar — Preferred State (Docked / Collapsed) | Отдельно для каждого модуля            | Да                      |
| Sidebar — Effective State                      | Вычисляется для активного модуля       | Вычисляется при запуске |
| Sidebar — Temporary State (Overlay)            | Нет                                    | Нет                     |
| Выбранная вкладка                              | Да                                     | Да                      |
| Фильтры и сортировка                           | Да                                     | Да                      |
| Позиция прокрутки                              | Да                                     | Нет                     |
| Inspector                                      | Да                                     | Нет                     |
| Предпочтительная ширина Inspector              | Глобально                              | Да                      |
| Dialog                                         | Нет                                    | Нет                     |
| Выделенные строки                              | Нет                                    | Нет                     |

Фильтры и сортировка сохраняются отдельно для каждой страницы с возможностью сброса.

Privacy Mode сохраняется между модулями и запусками приложения. Временное раскрытие чувствительных данных не сохраняется (см. [§11.3](#113-sensitive-data-presentation)).

Открытие временной навигационной поверхности заменяет предыдущую (см. §12.5). Координация с Inspector и Drawer, включая Suspend & Resume, — см. [§12.7](#127-inspector--drawer).

При адаптации компоновки сохранять состояние согласно [Responsive State Continuity (§12.1)](#121-responsive-strategy). Позицию прокрутки восстанавливать по правилам Semantic Scroll Restoration (см. [§12.10](#1210-scroll--overflow)).

### 8.8. Navigation Behavior — History-aware Navigation

См. [Unified Navigation Guard Pipeline (§14.5)](#145-navigation-guards--surface-coordination).

Основной контракт History и Traversal — см. [§14.4](#144-navigation-history--transactions).

При выборе модуля без явной цели последняя посещённая страница восстанавливается при её доступности и актуальности (см. §14.7). Повторный выбор активного модуля не сбрасывает состояние. Back / Forward используют историю навигации. Escape завершает локальное взаимодействие или запрашивает закрытие верхнего слоя, допускающего закрытие (см. §13.3–13.4 и §14.5). Несохранённые изменения защищены от случайной потери. Защита несохранённых изменений подчиняется Dirty-state Protection (см. [§11.4](#114-data-lifecycle--persistence)). Один переход не должен инициировать несколько подтверждений потери данных. Если переход завершает сессию, он проходит через Unified Close Intent (см. [§13.4](#134-surface-modality--interaction-stack)). См. [Unified Navigation Authority и Explicit Navigation Lifecycle (§14.1)](#141-navigation-principles--architecture). См. [Context-independent Deep Linking и Contextual Route Recovery (§14.3)](#143-routing--entity-navigation).

Базовые keyboard shortcuts:

- Cmd/Ctrl + K — Command Palette.
- Cmd/Ctrl + Shift + B — Toggle Rail.
- Escape — Close active overlay.
- Cmd/Ctrl + [ — Navigate back.
- Cmd/Ctrl + ] — Navigate forward.

До проверки на целевых платформах в режимах Browser и PWA указанные сочетания клавиш считаются предварительными. Проверять конфликты с системными и браузерными командами согласно [§13.3, Platform-aware Shortcut Policy](#133-keyboard-navigation).

После удаления или сброса недействительный контекст заменяется допустимым. Согласованность представлений — см. [§11.6](#116-destructive-operations--recovery).

### 8.9. Information Architecture — Seven IA Principles

1. Single Source of Truth — единый источник данных и каноническая страница сущности. Владение исходными данными и согласованность производных представлений — см. Canonical Data Ownership (11.4).
2. Progressive Disclosure — подробности по запросу.
3. Functional Grouping — группировка по пользовательским задачам.
4. Consistent Naming — единая терминология.
5. Cross-module References — связи между модулями без дублирования данных.
6. Predictable Placement — предсказуемое расположение аналогичных функций.
7. Scalable Structure — расширение системы без перестройки глобальной навигации.

## 09. Data Presentation & Analytics

#### Refinement Reference

§09 определяет базовые принципы Data Presentation & Analytics.

Детализированные нормативные контракты аналитической архитектуры, числовых и денежных значений, времени, метрик, агрегации, аналитических контекстов, целей, планирования, прогнозирования, визуализации, исследования данных, производительности и приёмки определены в [§15.1](#151-data-presentation-principles--architecture)–[§15.12](#1512-data-presentation--analytics-quality-gate).

В пределах соответствующей области §15 уточняет требования §09 и имеет приоритет при разрешении семантических противоречий согласно общей иерархии Design System.

Контракты §11–14 сохраняют силу и применяются ко всем аналитическим возможностям.

Утверждение аналитической архитектуры не означает обязательной реализации всех расширенных возможностей в первом релизе.

Context Transfer, Projection Consistency — см. [§14.8](#148-state-synchronization--concurrency), [§14.9](#149-navigation-context--cross-module-transitions).

См. [Result Count Integrity, Partial Results (§14.10)](#1410-global-search--index-architecture).

См. [Public Projections, Source Traceability (§14.9)](#149-navigation-context--cross-module-transitions).

См. [Revision-consistent Projection (§14.8)](#148-state-synchronization--concurrency).

См. [Dependency-aware Invalidation, Validity-aware State Usage (§14.7)](#147-state-restoration--invalidation).

См. [Controlled Derived State и Single Logical Source of Truth (§14.2)](#142-state-architecture--ownership). См. [Semantic View Parameter Persistence (§14.6)](#146-state-persistence--session-lifecycle).

### 9.1. Analytical Scope — Hybrid Scope

Общий аналитический контекст для связанных блоков. Независимые блоки могут иметь собственные фильтры и период. Локальные исключения явно обозначаются. При адаптации графиков сохранять период, состав серий, аналитический смысл и точность значений (см. [Chart Geometry](#chart-geometry) и [§12.9](#129-adaptive-content)). См. [Contextual Analytical Value Semantics (§13.10)](#1310-assistive-technology--semantics).

### 9.2. Temporal Model — Unified Temporal Model

Поддерживаемые модели: Calendar Period, Rolling Period, Custom Range, All Time. Период по умолчанию определяется предметной областью. Выбор периода — Popover (см. раздел 03).

### 9.3. Comparison Model — Contextual Comparison

Поддерживаемые модели: Previous Period, Year over Year, Plan vs Actual, Personal Benchmark, Custom Baseline. Основание сравнения явно указано. Несопоставимые периоды требуют пояснения. Форматирование и семантические цвета — см. раздел 05.

### 9.4. Analytical Interaction — Progressive Analytical Interaction

Уровни взаимодействия: Inspect, Select, Cross-filter, Drill-down. Поддержка определяется назначением аналитического блока. Активная фильтрация явно обозначается и допускает сброс. Переходы к сущностям — Quick Inspect / Full Detail (см. [§8.5](#85-entity-navigation--entity-first-navigation)). См. [Explicit Query Interaction (§13.7)](#137-data-grid-interaction). См. [Explicit Analytical Intent Model (§13.8)](#138-chart--analytical-interaction).

### 9.5. Data Integrity — Transparent Data Integrity

Аналитические показатели наследуют общий контракт достоверности данных (см. [§11.1](#111-data-integrity-principles--multidimensional-integrity)). Расчётные показатели сопровождаются доступным пояснением методики (см. [§9.9](#99-analytical-traceability--traceable-analytics)). Ограничения качества исходных данных учитываются при агрегации, сравнении и интерпретации результатов.

### 9.6. Actual / Planned / Forecast — Explicit Temporal Separation

Фактические, плановые и прогнозируемые данные разделяются логически и визуально:
Правила отображения Actual, Planned, Forecast и Forecast Range — см. [Explicit Temporal Separation в разделе 04](#data-visualization-colors--controlled-hybrid).

Различия обозначаются не только цветом, но также формой линии, подписями и легендой.

### 9.7. Goals & Constraints — Contextual Progress

Различать Goal, Limit, Threshold, Milestone. Семантика прогресса определяется назначением показателя. Превышение цели и превышение ограничения интерпретируются по-разному. Пороги предупреждений определяются предметным модулем.

### 9.8. Aggregation & Granularity — Adaptive Hybrid

Автоматическая детализация в зависимости от периода с возможностью ручного переключения. Метод агрегации определяется природой показателя: Sum, Average, Last Value, Min, Max или предметная формула.

### 9.9. Analytical Traceability — Traceable Analytics

**Traceable Analytics** — значимые аналитические показатели предоставляют доступ к методике, составляющим и каноническим источникам с сохранением контекста расчёта. Контракт прозрачности и происхождения данных — см. [§11.8](#118-data-transparency--traceability). См. [Traceable Analytical Navigation (§13.8)](#138-chart--analytical-interaction).

Все аналитические представления соблюдают Global Privacy Context и наследование чувствительности исходных данных (см. [§11.3](#113-sensitive-data-presentation)).

## 10. Motion & System Behavior

См. [§15.11](#1511-analytical-performance--resource-management).

Animation-independent Commit и Lifecycle — см. [§14.4](#144-navigation-history--transactions), [§14.8](#148-state-synchronization--concurrency).

См. [Command Execution Lifecycle (§14.11)](#1411-command-palette--command-architecture).

См. [Generation-bound Search Execution (§14.10)](#1410-global-search--index-architecture).

См. [Async Arbitration, Cancellation, Scheduling (§14.8)](#148-state-synchronization--concurrency).

См. [Generation-bound Restoration (§14.7)](#147-state-restoration--invalidation).

См. [Operation-defined Exit Eligibility (§14.5)](#145-navigation-guards--surface-coordination). См. [Explicit Durability State (§14.6)](#146-state-persistence--session-lifecycle).

См. [Operation-owned Lifecycle State (§14.2)](#142-state-architecture--ownership). Commit Boundary и Transaction-aware Feedback — см. [§14.4](#144-navigation-history--transactions).

### 10.1. Motion Philosophy — Functional Motion

Анимация объясняет пространственные изменения, причинно-следственные связи и обратную связь. Без декоративного движения, параллакса, пружинных эффектов и анимированных фонов.

### 10.2. Motion Tokens — Fixed Motion Scale

| Токен             | Значение |
| ----------------- | -------- |
| `motion.instant`  | 0 ms     |
| `motion.fast`     | 80 ms    |
| `motion.micro`    | 120 ms   |
| `motion.standard` | 200 ms   |
| `motion.layout`   | 280 ms   |

Использовать общую шкалу. Исключения допускаются только при функциональной необходимости.

### 10.3. Easing System — Semantic Easing

| Токен           | Значение                     | Назначение           |
| --------------- | ---------------------------- | -------------------- |
| `ease.enter`    | `cubic-bezier(0.16,1,0.3,1)` | Появление            |
| `ease.exit`     | `cubic-bezier(0.4,0,1,1)`    | Исчезновение         |
| `ease.standard` | `cubic-bezier(0.4,0,0.2,1)`  | Изменение геометрии  |
| `ease.linear`   | `linear`                     | Непрерывный прогресс |

Без Bounce, Elastic и Overshoot.

### 10.4. Surface Transitions — Surface-specific Motion

| Поверхность                         | Переход               | Длительность |
| ----------------------------------- | --------------------- | ------------ |
| Inspector Overlay / Focused Overlay | Slide                 | 280 ms       |
| Inspector Push                      | Layout transition     | 280 ms       |
| Drawer                              | Slide                 | 280 ms       |
| Dialog                              | Fade + Scale 0.98 → 1 | 200 ms       |
| Popover / Menu                      | Fade + Offset 4px     | 120 ms       |
| Command Palette                     | Fade                  | 200 ms       |
| Toast                               | Fade + Offset 4px     | 120 ms       |

При адаптации оболочки анимировать только переход к итоговой конфигурации Shell Resolver (см. [§12.7](#127-inspector--drawer)). Промежуточные шаги расчёта выполняются без анимации.

### 10.5. Navigation Transitions — Persistent Shell

Мгновенная смена контента между страницами и модулями. App Shell не перемонтируется без необходимости. Индикатор активной вкладки — 120 ms. Без полноэкранных переходов, анимации всей страницы и декоративного восстановления скролла. Состояния и история — см. раздел 08. Programmatic Scroll и Scroll Stability — см. [§12.10](#1210-scroll--overflow). При адаптации проверять стабильность переходов и сохранение состояния по State Continuity и Scroll Validation в [§12.11](#1211-responsive-quality-gate). Navigation Commit выполняется независимо от анимации перехода.

### 10.6. Data Motion — Selective Data Motion

Числовые значения обновляются мгновенно. Сопоставимые изменения графиков и прогресса допускают переход 200 ms. Несопоставимые наборы данных, периоды и единицы измерения не морфируются. Без Count-up и повторных вступительных анимаций графиков. См. [Performance-first Analytical Interaction (§13.8)](#138-chart--analytical-interaction).

### 10.7. Loading & Rendering — Progressive Loading

- До 150 ms — без промежуточного индикатора.
- Более 150 ms — локальный Loading / Skeleton.
- Более 1000 ms — пояснение длительной операции.
- Известный объём работы — Determinate Progress.
- Неизвестный объём — Indeterminate Progress.

При обновлении сохранять предыдущий контент, если он применим, с соблюдением правил достоверности и актуальности данных (см. [§11.1](#111-data-integrity-principles--multidimensional-integrity)). Не блокировать несвязанные области. Предотвращать повторное выполнение критических операций сразу. Геометрия Skeleton — см. [§6.9](#69-component-states).

### 10.8. Operation Lifecycle — Risk-aware Hybrid

См. [Commit-aware Feedback Lifecycle (§13.9)](#139-feedback--accessible-announcements).

**Risk-aware Hybrid** — Ready → Processing → Committed / Not Committed / Unknown. Отправка формы от намерения до сверки результата описана в Commit-aware Submission Pipeline (см. [§13.6](#136-forms--validation-interaction)).

Некритические обратимые операции допускают оптимистичное обновление с откатом. Критические операции подтверждаются только после успешной записи. Предотвращать повторное применение, сохранять незавершённый ввод и проверять неопределённые результаты согласно 11.4, 11.5 и 11.9.

### 10.9. System Feedback Timing — Contextual Feedback Timing

См. [Identity-bound Notification Lifecycle (§13.9)](#139-feedback--accessible-announcements).

| Состояние             | Продолжительность          |
| --------------------- | -------------------------- |
| Success Toast         | 3 секунды                  |
| Informational Toast   | 5 секунд                   |
| Actionable Error      | До закрытия или устранения |
| Inline Error          | До исправления             |
| Operation Progress    | До завершения              |
| Critical Confirmation | До решения пользователя    |

Обычные автосохранения не сопровождаются Toast. Критическая информация не существует исключительно в кратковременном уведомлении. Общие правила Feedback — см. раздел 03.

Быстрый Undo для допустимых обратимых операций доступен 10 секунд. Доступность Undo не ограничивается стандартной продолжительностью Success Feedback. Контракт — см. [§11.6](#116-destructive-operations--recovery).

Неустранённые и критические сбои требуют устойчивого контекстного представления согласно 11.9. Исчезновение уведомления не означает устранение ошибки.

### 10.10. Reduced Motion — System + Override

См. [Motion-independent Feedback (§13.9)](#139-feedback--accessible-announcements).

Режимы: System, Standard, Reduced. По умолчанию — System с учётом `prefers-reduced-motion`. Reduced отключает пространственные переходы, масштабирование, анимацию графиков и декоративное движение. Функциональные индикаторы, focus и доступность действий сохраняются.

### 10.11. Performance Principles — Performance-first Motion

Проверка обратной связи и стабильности взаимодействия — Feedback & Announcement Validation и Performance & Interaction Stability (см. [§13.11](#1311-interaction--accessibility-quality-gate)).

- Input First — приоритет пользовательского ввода.
- Interruptible Motion — возможность прервать переход.
- Compositor First — предпочтение `transform` и `opacity`, где применимо.
- Stable Layout — отсутствие непредвиденных скачков контента.
- Local Updates — обновление затронутых областей.
- No Idle Motion — отсутствие необоснованной фоновой анимации.
- No Artificial Delay — отсутствие искусственной задержки готовых данных.

Целевой ориентир — 60 FPS на поддерживаемых устройствах.

### Статус проверки

Длительности переходов, кривые easing, пороги загрузки, производительность анимаций и поведение Reduced Motion требуют проверки при реализации. Не обозначать эти параметры как протестированные.

## 11. Data Integrity & Privacy

См. [§15.1](#151-data-presentation-principles--architecture)–[§15.12](#1512-data-presentation--analytics-quality-gate).

Protected Persistence, Revision, Recovery — см. [§14.5](#145-navigation-guards--surface-coordination), [§14.6](#146-state-persistence--session-lifecycle), [§14.7](#147-state-restoration--invalidation), [§14.8](#148-state-synchronization--concurrency).

См. [Command Authorization, Privacy, Outcomes (§14.11)](#1411-command-palette--command-architecture).

См. [Privacy-aware Search Pipeline (§14.10)](#1410-global-search--index-architecture).

См. [Inherited Cross-module Sensitivity (§14.9)](#149-navigation-context--cross-module-transitions).

См. [Commit-time Validation, Conflict Resolution, Synchronization Privacy (§14.8)](#148-state-synchronization--concurrency).

См. [Privacy-first Restoration, Draft и Operation Recovery (§14.7)](#147-state-restoration--invalidation).

См. [Non-destructive Coordination Recovery и Revision-bound Decisions (§14.5)](#145-navigation-guards--surface-coordination). См. [Persistence Privacy, Storage Availability, Migration, Scoped Reset (§14.6)](#146-state-persistence--session-lifecycle).

См. [Canonical State Authority, Explicit Resource Lifecycle и Central Privacy Authority (§14.2)](#142-state-architecture--ownership). См. [Privacy-filtered Addressability (§14.3)](#143-routing--entity-navigation). History Privacy и Commit-aware Recovery — см. [§14.4](#144-navigation-history--transactions).

### 11.1. Data Integrity Principles — Multidimensional Integrity

См. [Integrity-aware Analytical Interaction (§13.8)](#138-chart--analytical-interaction). См. [Integrity-aware Semantic Representation (§13.10)](#1310-assistive-technology--semantics).

**Integrity Model** — независимые характеристики достоверности:

| Dimension    | States                                        |
| ------------ | --------------------------------------------- |
| Availability | Loading, Available, Empty, Unavailable, Error |
| Provenance   | Recorded, Calculated, Estimated               |
| Completeness | Complete, Partial                             |
| Freshness    | Current, Outdated                             |

Actual / Planned / Forecast — независимая временная характеристика (см. [§9.6](#96-actual--planned--forecast--explicit-temporal-separation)). Calculated не означает недостоверность. Неприменимые характеристики не назначаются.

**Explicit Availability**

- Loading — получение или расчёт данных.
- Available — значение доступно.
- Empty — источник доступен, соответствующие записи отсутствуют.
- Unavailable — значение невозможно получить или определить.
- Error — ошибка получения или расчёта данных.

**Verified Values Only** — запрещено подменять отсутствующие, недоступные и невалидные значения нулём. Подтверждённый ноль — корректное значение Available. Отсутствие записей допускает нулевой результат только при наличии соответствующего предметного правила и достаточной полноты данных.

**Context-aware Partial** — частичный результат отображается только при сохранении самостоятельного смысла. Указывать неполноту, известный объём данных и ограничения интерпретации. Не выдавать частичный результат за полный итог. При невозможности корректной интерпретации использовать Unavailable. Оценочное дополнение допустимо только при наличии определённой предметной методики.

**Inherited Integrity** — производные показатели наследуют существенные ограничения участвующих в расчёте источников: Partial, Outdated, Estimated. Unavailable / Error блокируют результат, если отсутствующие данные необходимы для его корректной интерпретации.

**Unified Data Contract** — одинаковые показатели при совпадающем контексте расчёта используют единые значения, характеристики достоверности и ограничения независимо от модуля и представления. Допускается различная степень детализации, но не изменение смысла данных.

**Exception-first Communication** — нормальные состояния визуально нейтральны. Существенные ограничения отображаются непосредственно рядом со значением, дополнительные характеристики доступны по запросу. Не использовать цвет как единственный признак достоверности.

**Contextual Integrity Priority** — Error → Unavailable → Loading → Partial → Outdated → Estimated → Normal. Приоритет определяет основное сообщение, но не скрывает дополнительные существенные ограничения. Empty обрабатывается отдельно. При фоновом обновлении допускается сохранение предыдущего применимого значения с явным обозначением его состояния.

Общая Traceability и Regression Governance — см. [§14.12](#1412-navigation--state-management-quality-gate).

**Integrity Quality Gate** — проверять применимые сценарии:

- Loading, Empty, Unavailable, Error и подтверждённый ноль.
- Partial, Outdated и Estimated.
- Наследование ограничений производными показателями.
- Согласованность между представлениями.
- Доступность существенных ограничений без Hover.
- Сохранение критических сообщений до устранения или явного закрытия.

Обязательны проверки предметной логики, контракта данных и интерфейса. Нарушение требований достоверности блокирует завершение компонента. Проверка целостности и приватности во всех представлениях — Cross-representation Privacy & Integrity Validation (см. [§13.11](#1311-interaction--accessibility-quality-gate)).

### 11.2. Data Ownership & Privacy

**Local-only Ownership** — пользовательские данные хранятся локально. Облачное хранение, синхронизация и обязательная регистрация отсутствуют.

**Privacy by Default** — телеметрия и поведенческая аналитика отключены по умолчанию. Рекламные трекеры, удалённое логирование пользовательских данных и неразрешённая передача данных запрещены. Локальная диагностика не содержит избыточной чувствительной информации.

**Controlled Connectivity** — внешние запросы разрешены для получения необходимых справочных данных с минимальным набором параметров, без передачи пользовательских записей. Основные локальные операции не зависят от доступности внешних сервисов. Недоступность источников обрабатывается согласно 11.1.

**Three-level Sensitivity**

| Level | Classification     | Examples                                 |
| ----- | ------------------ | ---------------------------------------- |
| L0    | Public / Reference | Справочники, валюты, версия приложения   |
| L1    | Personal           | Привычки, тренировки, цели, настройки    |
| L2    | Sensitive          | Финансы, долги, здоровье, личные заметки |

L1 и L2 остаются локальными. Классификация определяет требования к отображению, экспорту и диагностике, но не разрешение на внешнюю передачу. Предметные модули могут повышать уровень чувствительности данных.

**Global Privacy Context** — единый контекст конфиденциальности для всех модулей, компонентов, поиска и связанных представлений. Правила отображения — см. [§11.3](#113-sensitive-data-presentation).

**Centralized Storage Transparency** — системный раздел Data & Privacy объединяет информацию о хранении, настройки конфиденциальности и управление данными. Явно обозначать привязку данных к браузерному профилю и origin, отсутствие облачной копии и риск потери при очистке хранилища. Управление резервными копиями, восстановлением и переносимостью данных — см. [§11.7](#117-backup-export--import).

**Explicit Security Boundaries** — разделять конфиденциальность отображения, безопасность доступа и достоверность данных. Маскирование не является шифрованием или авторизацией. Не заявлять о несуществующих механизмах защиты.

**Full User Data Control** — пользователь управляет просмотром, исправлением, переносом, резервным копированием, восстановлением, удалением и сбросом собственных данных с соблюдением предметных инвариантов.

**Privacy Quality Gate** — проверять:

- Локальность пользовательских данных.
- Отсутствие неразрешённых внешних передач.
- Минимизацию параметров внешних запросов.
- Независимость основных операций от внешних сервисов.
- Согласованность конфиденциальности между представлениями.
- Отсутствие утечек через диагностику.
- Изоляцию демонстрационных данных.
- Корректность заявлений о безопасности.
- Прозрачность ограничений хранения.
- Доступность предусмотренных средств управления данными.

Проверки охватывают интерфейс, сетевые взаимодействия и поведение хранилища.

### 11.3. Sensitive Data Presentation

**Tiered Privacy**

| Mode        | Behavior                                       |
| ----------- | ---------------------------------------------- |
| Off         | Обычное отображение данных                     |
| Hide Values | Скрытие чувствительных числовых значений       |
| Private     | Скрытие L2-данных и раскрывающей их информации |

L0 остаётся доступным во всех режимах.

**Global Privacy Control** — постоянный элемент Primary Topbar с прямым доступом во всех режимах, включая Reflow (см. [§12.6](#126-topbar--page-header)). Управление также доступно через Command Palette и Data & Privacy. Все точки управления используют Global Privacy Context (см. [§11.2](#112-data-ownership--privacy)).

**Semantic Fixed Masking**

- Числовые значения — `••••••`.
- Чувствительный текст — `Hidden`.
- Длинный текст — `Content hidden`.
- Изображения — нейтральный placeholder.

Маска не раскрывает длину, величину, знак и формат исходного значения. Скрытые данные отличаются от отсутствующих и недоступных. Privacy не является состоянием Data Integrity.

**Sensitivity Inheritance** — производные показатели, агрегаты, графики, проценты, прогресс, сравнения и цветовое кодирование наследуют ограничения чувствительности, если способны раскрыть скрываемые данные.

**Stable Layout Masking** — сохранять геометрию компонентов, контекст навигации и расположение элементов. Если структура или количество элементов раскрывают чувствительные данные, заменять соответствующий блок нейтральным состоянием.

**Scoped Temporary Reveal** — явное временное раскрытие конкретного значения без изменения глобального режима. Максимальная продолжительность — 10 секунд. Повторное скрытие при смене экрана, закрытии поверхности, потере фокуса приложения или переключении Privacy Mode. Hover не раскрывает данные. Раскрытие не распространяется на связанные представления.

**Persistent Privacy Preference** — сохранять выбранный режим между модулями и запусками приложения. Применять до первого отображения пользовательских данных. Временные раскрытия не сохраняются. См. [Sensitivity-aware Analytical Presentation (§13.8)](#138-chart--analytical-interaction). См. [Privacy-aware Feedback & Announcements (§13.9)](#139-feedback--accessible-announcements). См. [Privacy-safe Semantic Representation (§13.10)](#1310-assistive-technology--semantics).

**Controlled Editing** — сохранённые чувствительные значения не раскрываются автоматически при открытии формы. Необходимые поля раскрываются явным действием. Новые значения видимы во время активного редактирования. Критические операции требуют осознанной проверки необходимых точных значений. Маски не участвуют в записи данных. Конфиденциальность полей, ошибок и объявлений регулирует Privacy-aware Form Interaction (см. [§13.6](#136-forms--validation-interaction)). См. [Privacy-aware Grid Interaction (§13.7)](#137-data-grid-interaction).

**Universal Privacy Coverage** — единый контракт распространяется на Dashboard, Data Grid, списки, Inspector, Drawer, графики, поиск, историю поиска, Tooltip, Dialog, Toast, печать и доступные описания. Копирование скрытых значений требует явного раскрытия. Экспорт исходных данных требует явного обозначения состава и чувствительности файла (см. [§11.7](#117-backup-export--import)). Конфиденциальность экспортируемых файлов и резервных копий регулируется отдельным контрактом (см. [§11.7](#117-backup-export--import)). Экранное маскирование не является защитой содержимого файла. История изменений, происхождение данных и объяснения расчётов наследуют Global Privacy Context согласно 11.8.

**Render-level Masking** — заменять чувствительные значения на уровне отображения. Не использовать CSS Blur или визуальное перекрытие как механизм маскирования. Скрытые значения не должны присутствовать в отображаемом DOM и accessibility tree. Маскирование не является защитой памяти или хранилища.

**Sensitive Presentation Quality Gate** — проверять:

- Единое состояние Privacy Mode и отсутствие раскрытия при первом рендере.
- Независимость маски от исходного значения.
- Отсутствие прямого и косвенного раскрытия.
- Наследование чувствительности производными данными.
- Стабильность геометрии интерфейса.
- Ограниченность и автоматический сброс временного раскрытия.
- Корректность чувствительных форм.
- Соблюдение контракта всеми поверхностями.
- Неизменность исходных данных при маскировании.

### 11.4. Data Lifecycle & Persistence

**Dual Lifecycle** — независимые состояния данных и выполняемых операций. Data Lifecycle: Draft, Committed, Archived, Deleted. Архивирование применяется согласно предметной логике. Deleted не гарантирует возможность восстановления. Operation Lifecycle — см. [§10.8](#108-operation-lifecycle--risk-aware-hybrid).

**Four-tier Persistence**

| Class                  | Persistence                             |
| ---------------------- | --------------------------------------- |
| Durable Data           | Подтверждённые пользовательские записи  |
| Persistent Preferences | Долгосрочные пользовательские настройки |
| Recoverable Drafts     | Восстанавливаемая незавершённая работа  |
| Ephemeral State        | Временное состояние без восстановления  |

Классификация определяет ожидаемое поведение, а не технологию хранения. Сохранение навигационного состояния — см. [§8.7](#87-navigation-state--selective-persistence).

**Commit-aware Saving** — успешное сохранение подтверждается только после завершения записи. Черновики не участвуют в фактических расчётах. Критические связанные изменения атомарны. Ошибка записи сохраняет пользовательский ввод, повторная попытка не создаёт дубликаты. Optimistic UI допускается согласно 10.8. Предметная допустимость записи и согласованность связанных изменений — см. [§11.5](#115-data-validation--consistency).

**Selective Recoverable Drafts** — значимые черновики сохраняются отдельно от подтверждённых записей и соблюдают Global Privacy Context. Восстановление требует проверки актуальности исходных данных. Черновик удаляется после успешного сохранения или явного отказа. Автоматическое удаление по возрасту не применяется.

**Dirty-state Protection** — защищать несохранённые изменения при действиях, способных привести к их потере. Допустимые действия: Continue editing, Discard, Keep draft & leave. Последнее доступно при возможности надёжного сохранения черновика. Один переход — одно подтверждение. Единое решение при выходе — см. Single-decision Exit Protection (см. [§13.4](#134-surface-modality--interaction-stack)). В рамках Form Session состояние Dirty определяется сравнением Draft и Baseline по правилам Semantic Baseline Comparison (см. [§13.6](#136-forms--validation-interaction)).

**Canonical Data Ownership** — каждая сущность имеет авторитетный источник данных. Производные показатели и кеши не являются независимыми источниками истины. Изменения источника обновляют зависимые представления или обозначают их неактуальность согласно 11.1.

**Conflict-aware Persistence** — учитывать изменения между экземплярами приложения. При конфликте сохранять черновик и блокировать критическую запись до проверки актуальных данных. Скрытая перезапись и автоматическое слияние конфликтующих финансовых изменений запрещены.

**Capability-aware Storage**

| State       | Behavior                             |
| ----------- | ------------------------------------ |
| Available   | Чтение и запись доступны             |
| Limited     | Подтверждённые ограничения хранилища |
| Read-only   | Чтение доступно, запись недоступна   |
| Unavailable | Доступ к данным отсутствует          |

Статусы назначаются по подтверждённым возможностям хранилища. Недоступность не интерпретируется как Empty. Ошибки не инициируют автоматический сброс. При невозможности записи сохранять ввод в памяти, явно обозначая ограничение его сохранности. Ограниченные режимы, восстановление доступа и обработка прерванных операций — см. [§11.9](#119-error-recovery--failure-states).

**Deterministic Initialization** — восстанавливать критические настройки и зависимости до отображения соответствующих данных. Privacy Mode применяется до первого отображения чувствительной информации. До получения данных использовать Loading. Независимые модули могут загружаться параллельно. Несовместимость хранилища не допускает автоматической очистки или подмены данных.

Резервное копирование, переносимость и восстановление подтверждённого состояния — см. [§11.7](#117-backup-export--import).

**Persistence Quality Gate** — проверять:

- Разделение черновиков и подтверждённых записей.
- Подтверждение записи, атомарность и отсутствие дубликатов.
- Сохранение ввода при ошибках.
- Восстановление значимых черновиков.
- Защиту несохранённых изменений.
- Обработку конфликтов между экземплярами.
- Согласованность производных данных.
- Корректную обработку ограничений хранилища.
- Безопасную инициализацию и восстановление настроек.

Нарушение гарантий сохранности данных является блокирующим дефектом.

### 11.5. Data Validation & Consistency

**Layered Validation** — пять уровней проверки:

| Level      | Scope                                     |
| ---------- | ----------------------------------------- |
| Field      | Тип, формат, диапазон, обязательность     |
| Entity     | Согласованность полей сущности            |
| Domain     | Предметные правила и инварианты           |
| Relational | Корректность связей и зависимостей        |
| Commit     | Актуальность и допустимость перед записью |

Интерфейс не является единственной точкой валидации. Предметные ограничения применяются ко всем способам изменения данных, включая импорт и восстановление.

**Semantic Validation Severity**

| Severity    | Behavior                                            |
| ----------- | --------------------------------------------------- |
| Error       | Нарушение обязательного правила; запись запрещена   |
| Warning     | Допустимое состояние с потенциальными последствиями |
| Information | Дополнительный контекст без ограничений             |

Warning требует подтверждения только при существенных последствиях. Отклонение от цели или плана само по себе не является ошибкой.

**Progressive Validation** — проверять данные контекстно: при завершении ввода, изменении зависимых полей и сохранении. Не показывать ошибки преждевременно. После обнаружения ошибки обновлять её состояние при исправлении. Обязательные ограничения повторно проверяются перед записью. Момент показа ошибок и навигацию к ним определяет интерактивный контракт форм (см. [§13.6](#136-forms--validation-interaction)).

**Invariant-first Validation** — предметные инварианты имеют приоритет над интерфейсом и пользовательскими настройками. Финансовые инварианты определяются AGENTS.md и предметной документацией.

**Referential Integrity** — проверять обязательные связи перед записью. Отсутствие необязательной связи допускается согласно предметной модели. Запрещены произвольная подстановка, угадывание и автоматическая замена связей. Повреждённые связи требуют явного обозначения и допустимого разрешения. Разрешение зависимостей при удалении, архивировании и сбросе — см. [§11.6](#116-destructive-operations--recovery).

**Atomic Domain Consistency** — критические связанные изменения выполняются как единая операция. Частичное применение недопустимо. После успешной записи зависимые показатели обновляются согласованно или обозначаются согласно 11.1. Гарантии сохранения — см. [§11.4](#114-data-lifecycle--persistence). Обязательная история критических изменений входит в контракт согласованности операции (см. [§11.8](#118-data-transparency--traceability)).

**Safe Normalization** — автоматическая нормализация допустима без изменения предметного смысла. Неоднозначные преобразования, потеря значимой точности и подстановка отсутствующих значений требуют явного разрешения.

**Identity-aware Duplicate Prevention** — предотвращать техническое повторение операций и нарушение уникальности. Предупреждать о вероятных дубликатах при наличии предметных оснований. Сходство содержимого не является основанием для автоматического объединения или удаления записей.

**Controlled Reconciliation** — допускается безопасный детерминированный пересчёт производных данных. Исправление исходных записей требует явного действия и повторной валидации. Запрещено скрывать расхождения произвольными корректировками. Недостоверные результаты обрабатываются согласно 11.1.

**Actionable Validation Feedback** — сообщать нарушенное правило, причину и допустимый способ исправления. Ошибки полей отображаются локально, ошибки сущностей и связей — на уровне формы или операции. Соблюдать Global Privacy Context. Системные сбои не представлять как ошибки пользовательского ввода.

**Validation Quality Gate** — проверять:

- Все применимые уровни валидации.
- Различимость Error, Warning и Information.
- Соблюдение предметных инвариантов и целостности связей.
- Атомарность и отсутствие технических дубликатов.
- Безопасность нормализации.
- Согласованность производных данных.
- Контролируемое устранение расхождений.
- Информативность сообщений и соблюдение конфиденциальности.

Проверки охватывают предметную логику, операции записи и интерфейс. Нарушение обязательных инвариантов является блокирующим дефектом.

### 11.6. Destructive Operations & Recovery

См. [Eligibility-aware Bulk Operation Contract (§13.7)](#137-data-grid-interaction).

**Explicit Operation Semantics**

| Operation | Meaning                                                     |
| --------- | ----------------------------------------------------------- |
| Archive   | Исключение из активного использования с сохранением истории |
| Delete    | Удаление подтверждённой записи                              |
| Discard   | Отказ от незавершённых изменений                            |
| Reset     | Очистка явно определённой области данных или настроек       |
| Restore   | Восстановление с повторной валидацией                       |

**Risk-based Classification & Risk-adaptive Confirmation**

| Level | Risk                                 | Confirmation                  |
| ----- | ------------------------------------ | ----------------------------- |
| D0    | Безопасное обратимое изменение       | Без обязательного диалога     |
| D1    | Изолированное удаление               | Стандартное подтверждение     |
| D2    | Изменение связанных данных           | Подтверждение с последствиями |
| D3    | Критическое или массовое уничтожение | Расширенное подтверждение     |

Все удаления требуют подтверждения. Риск определяется фактическими последствиями. Неопределённые последствия не считаются безопасными. Для полного сброса и сопоставимых операций применяется дополнительное осознанное действие, включая ввод контрольного слова.

**Dependency-aware Resolution** — допустимые стратегии: Restrict, Archive, Reassign, Detach, Cascade. Стратегия определяется предметной моделью. Неявное каскадное удаление и произвольное изменение исторических связей запрещены. Обязательные связи защищены согласно 11.5.

**Contextual Archive-first** — предпочитать архивирование исторически значимых сущностей. Сохранять идентификаторы, связи и историю. Исключать архивные сущности из активного выбора согласно предметной модели. Архивирование не изменяет фактические балансы и обязательства.

**Contextual Impact Preview** — для D2/D3 показывать существенные последствия, затронутые сущности и достоверно вычисляемые изменения показателей. Preview не изменяет данные. При существенном изменении последствий требуется повторное подтверждение. Соблюдать Global Privacy Context.

**Selective Recovery** — архивирование, безопасный Undo и восстановление из резервной копии. Универсальная корзина не предусмотрена. Необратимость удаления обозначается до подтверждения. История изменений не является универсальным механизмом восстановления. Хранение и удаление исторических сведений — см. [§11.8](#118-data-transparency--traceability).

**Validated Undo** — обратное действие выполняется как новая валидируемая операция. Проверять актуальность, зависимости и инварианты. Не перезаписывать последующие изменения. Быстрый Undo доступен 10 секунд; истечение срока не ограничивает обычное восстановление архивной сущности.

**Validated Batch Operations** — проверять весь выбранный набор до выполнения. Критические связанные изменения атомарны. Частичное выполнение независимых некритических операций допускается только при заранее обозначенном поведении и прозрачном результате.

**Scoped Reset** — области сброса: Preferences, Module Data, All Data. Явно обозначать удаляемые и сохраняемые данные, настройки, черновики и архивы. Межмодульные зависимости обрабатываются согласно Dependency-aware Resolution. Полный сброс данных относится к D3.

**Backup-first Recovery** — перед D3 предлагать резервное копирование. Продолжение без копии требует явного принятия риска. Не сообщать об успешном создании копии без подтверждения результата. Контракт резервного копирования — см. [§11.7](#117-backup-export--import).

**Post-operation Reconciliation** — после подтверждённой операции согласованно обновлять производные показатели, связи, поисковый индекс и открытые представления. Недействительные ссылки не должны представляться доступными сущностями. Навигация переводится в допустимый контекст.

**Destructive Operations Quality Gate** — проверять:

- Корректность семантики и классификации риска.
- Подтверждение удаления и прозрачность последствий.
- Целостность связей и отсутствие неявного Cascade.
- Сохранение истории при архивировании.
- Безопасность Undo и повторную валидацию восстановления.
- Атомарность критических и массовых операций.
- Явность области сброса и предложение Backup перед D3.
- Согласованность зависимых представлений.
- Соблюдение Global Privacy Context.

Потеря данных вне подтверждённой области операции, нарушение обязательных связей и частичное выполнение критической операции являются блокирующими дефектами.

### 11.7. Backup, Export & Import

**Purpose-separated Portability**

| Operation | Purpose                                     |
| --------- | ------------------------------------------- |
| Backup    | Создание восстанавливаемого снимка данных   |
| Export    | Использование данных вне приложения         |
| Import    | Добавление и объединение внешних данных     |
| Restore   | Восстановление ранее сохранённого состояния |

Экспорт не считается резервной копией без соблюдения контракта Backup.

**Scoped Backup** — Full Application и Module Backup. Сохранять подтверждённые записи, архивы, необходимые связи, восстанавливаемые черновики и применимые долгосрочные настройки. Исключать временное состояние интерфейса, кеш и временные раскрытия данных. Неавтономность копии модуля обозначается явно.

**Versioned Portable Backup** — структурированный JSON. Сохранять версию формата и приложения, дату создания, область, состав данных, идентификаторы, исторические связи и точность значений. Предусматривать проверку целостности и совместимости.

**Assisted Backup** — ручное создание, контекстные предложения и напоминания. Перед D3 применять Backup-first Recovery (см. [§11.6](#116-destructive-operations--recovery)). Копия внутри исходного хранилища не считается независимой резервной копией.

**Change-aware Backup Reminders** — интервал по умолчанию 7 дней; доступные настройки: 7/14/30 дней и Off. Учитывать изменения после последней подтверждённой копии. Напоминания не блокируют работу и не гарантируют сохранность данных за указанный период.

**Optional Encryption** — поддерживать обычные и зашифрованные копии при наличии проверенного механизма защиты. Явно обозначать чувствительность незашифрованных файлов и последствия утраты пароля. Privacy Mode не является шифрованием.

**Evidence-based Backup Status**

| Status           | Meaning                                         |
| ---------------- | ----------------------------------------------- |
| Not created      | Подтверждённая копия отсутствует                |
| Creating         | Формируется согласованный снимок                |
| Prepared         | Файл сформирован                                |
| Export initiated | Запущено сохранение файла                       |
| Verified         | Доступная копия прошла предусмотренные проверки |
| Failed           | Ошибка создания или проверки                    |

Не подменять формирование файла подтверждением его сохранения. Проверять читаемость, совместимость, целостность и предметную согласованность. Verified не гарантирует дальнейшую доступность файла.

**Scope-aware Export** — CSV для табличных данных, JSON для структурированных. Область: Filtered, Selected, All Module Data. Privacy-safe Export исключает или маскирует чувствительные поля. Экспорт исходных значений требует явного выбора. Маскированные данные не представляются полными исходными данными.

**Staged Import** — Select → Inspect & Validate → Map → Resolve → Preview & Confirm → Commit → Result. Проверка выполняется локально. До подтверждённой записи импортируемые данные не участвуют в фактических расчётах. Содержимое файла считается недоверенными данными.

**Explicit Conflict Resolution** — идентичные записи с подтверждённой общей идентичностью пропускаются. Конфликтующие записи требуют явного разрешения. Вероятные дубликаты обозначаются. Обязательные связи и инварианты проверяются согласно 11.5. Неявная перезапись, угадывание связей и создание фиктивных данных запрещены.

**Validated Import Batch** — записывать только подтверждённый и повторно проверенный набор. Исключение записей требует явного решения. Критические связанные изменения атомарны. Показывать фактический результат: Added, Updated, Skipped, Rejected.

**Controlled Restore** — Replace восстанавливает подтверждённую область данных; Merge выполняется по контракту Import. Замена существующих данных относится к D3. Проверять весь набор до записи. Не уничтожать текущее состояние до готовности нового. Перед заменой предлагать Backup. Отказы и неопределённые результаты Import, Restore и Migration обрабатываются согласно 11.9.

**Non-destructive Compatibility Migration** — состояния Compatible, Migration Required, Unsupported, Corrupted. Преобразования выполняются над подготовленной копией с повторной валидацией. Исходный файл сохраняется неизменным. Потеря точности, связей и значимых данных недопустима. Небезопасное преобразование блокируется.

**Centralized Portability Management** — Backup, Restore, Verify, Export, Import и настройки напоминаний доступны в Data & Privacy. Контекстные действия модулей используют единый системный контракт.

**Backup & Portability Quality Gate** — проверять:

- Полноту и согласованность резервного снимка.
- Совместимость, целостность и достоверность статусов.
- Конфиденциальность файлов и безопасность импорта.
- Валидацию связей, конфликтов и дубликатов.
- Атомарность критических изменений.
- Сохранение текущего состояния при ошибке восстановления.
- Недеструктивность миграций.
- Предметную эквивалентность Backup → Restore.
- Согласованность зависимых представлений.

Потеря подтверждённых данных при неудачном импорте или восстановлении является блокирующим дефектом.

### 11.8. Data Transparency & Traceability

**Progressive Transparency** — основное представление содержит значимые данные и существенные ограничения достоверности. Происхождение, методика, составляющие и история доступны через Progressive Disclosure.

**Contextual Data Provenance** — использовать Provenance согласно 11.1. Дополнительный контекст: Origin, Created At, Modified At, Source Reference, Calculation Context. Отображать только применимые и достоверно известные сведения. Неизвестные метаданные не реконструируются предположительно.

**Explicit Temporal Context**

| Role           | Meaning                            |
| -------------- | ---------------------------------- |
| Effective Date | Дата, к которой относится событие  |
| Recorded At    | Момент внесения записи             |
| Modified At    | Момент изменения записи            |
| Observed At    | Момент получения внешнего значения |
| Calculated At  | Момент формирования расчёта        |
| As Of          | Момент актуальности показателя     |

Временные характеристики не взаимозаменяемы. Actual / Planned / Forecast остаются независимыми характеристиками.

**Contextual Calculation Breakdown** — для значимых производных показателей предоставлять методику, составляющие, область расчёта, исключения и ограничения достоверности. Объяснение должно соответствовать фактически применённому расчёту.

**Canonical Source Traceability** — обеспечивать переход от производных показателей к каноническим сущностям и исходным записям с сохранением применимого контекста. Архивные источники доступны согласно 11.6. Недоступные источники обозначаются явно. Независимые копии исходных данных не создаются.

**Selective Change History** — сохранять историю значимых подтверждённых изменений. Универсальное версионирование и восстановление произвольной версии не предусмотрены. Восстановление — согласно 11.6 и 11.7.

**Domain-aware Change Tracking** — отслеживать создание значимых сущностей, изменение критических значений, дат, условий, исторических курсов и связей, архивирование и восстановление. Для удаления допустимы только ограниченные метаданные. Состав отслеживаемых полей определяется предметной моделью. Временное состояние, оформление и обычные пересчёты не отслеживаются.

**Structured Change Timeline** — событие содержит тип, время, сущность, изменённые характеристики и допустимые предыдущие/новые значения. Изменения одной подтверждённой операции группируются. История доступна в контексте сущности.

**Significant Data Activity** — централизованная история Backup, Restore, Import, Migration, Reset и критических операций с данными. Не регистрировать обычные взаимодействия с интерфейсом. Представления одного события не должны противоречить друг другу.

**Historical Value Preservation** — различать исходное значение, историческую оценку и текущую переоценку. Для внешних значений предоставлять источник, применённое значение, актуальность и назначение. Текущая переоценка не изменяет исторические данные. Исправления выполняются как валидируемые изменения.

**Inherited Traceability Privacy** — происхождение, история, формулы, составляющие и системные события наследуют чувствительность данных согласно 11.2–11.3. Прямое и косвенное раскрытие скрытых значений запрещено.

**User-controlled Retention** — сохранять значимую историю до явного удаления или сброса. Не хранить скрытые полные копии окончательно удалённых сущностей. Включать применимую историю в Backup. Удаление истории не изменяет подтверждённые предметные данные. История не является альтернативным источником расчётов или неизменяемым аудитом.

**Commit-consistent Traceability** — обязательная история критических изменений сохраняется согласованно с каноническими данными. Не подтверждать изменение при нарушении обязательной согласованности. Неуспешные попытки не представляются состоявшимися изменениями. Отсутствующая историческая информация обозначается явно.

**Traceability Quality Gate** — проверять:

- Достоверность происхождения и временного контекста.
- Соответствие объяснений фактическим расчётам.
- Доступность канонических источников.
- Согласованность критических изменений и истории.
- Сохранение исторической точности.
- Наследование конфиденциальности.
- Управляемое удаление и резервное копирование истории.
- Явность отсутствующих сведений и существенных ограничений.

Ложное происхождение, недостоверная история критических изменений, нарушение исторической точности и раскрытие чувствительных данных являются блокирующими дефектами.

### 11.9. Error Recovery & Failure States

**Recovery-first** — при сбое приоритетны защита подтверждённых данных, сохранение незавершённого ввода, изоляция ошибки, безопасное восстановление функциональности и проверка согласованности. Восстановление формы с учётом результата записи — Outcome-aware Form Recovery (см. [§13.6](#136-forms--validation-interaction)). См. [Scope-matched Feedback Escalation (§13.9)](#139-feedback--accessible-announcements).

**Domain-aware Failure Classification** — Validation, Conflict, Dependency, Connectivity, Persistence, Capacity, Compatibility, Integrity, Unexpected. Классификация определяет способ восстановления, а не визуальную семантику.

**Independent Failure Severity & Scope**

| Severity         | Meaning                                         |
| ---------------- | ----------------------------------------------- |
| F1 — Recoverable | Восстанавливаемый сбой без угрозы данным        |
| F2 — Blocking    | Продолжение действия требует устранения причины |
| F3 — Critical    | Риск потери данных или нарушения целостности    |

Scope: Field, Operation, Surface, Module, Application.
Критичность и область сбоя независимы. F1–F3 не заменяют классификацию деструктивных операций D0–D3.

**Hierarchical Failure Containment** — изолировать сбой на минимально безопасном уровне. Независимые функции остаются доступными при подтверждённой безопасности. При неопределённости расширять область ограничения.

**Capability-based Degraded Modes**

| Mode      | Contract                                    |
| --------- | ------------------------------------------- |
| Normal    | Предусмотренные функции доступны            |
| Limited   | Доступны подтверждённо безопасные функции   |
| Read-only | Чтение проверенных данных без изменения     |
| Recovery  | Обычная работа ограничена до восстановления |

Режим определяется фактическими возможностями приложения или модуля. Offline сам по себе не является ошибкой.

**Non-destructive Save Recovery** — при отказе записи сохранять форму, введённые значения и контекст согласно 11.4. Не изменять фактические показатели на основании неподтверждённой операции. Предоставлять безопасный Retry или отказ от изменений. Явно различать временный ввод и сохранённый черновик.

**Risk-aware Retry** — ограниченное автоматическое повторение допустимо для подтверждённо безопасных действий. Критические операции требуют проверки предыдущего результата, актуальности условий и защиты от повторного применения. Бесконечные повторения запрещены.

**Explicit Outcome Reconciliation**

| Outcome       | Meaning                            |
| ------------- | ---------------------------------- |
| Committed     | Применение операции подтверждено   |
| Not Committed | Отсутствие применения подтверждено |
| Unknown       | Результат достоверно не установлен |

При Unknown выполнять сверку с каноническим источником. Повтор критической операции блокируется до безопасного разрешения неопределённости.

**Scope-matched Failure Presentation**

| Scope       | Presentation                              |
| ----------- | ----------------------------------------- |
| Field       | Inline Error                              |
| Operation   | Contextual Operation Error                |
| Surface     | Local Error State                         |
| Module      | Persistent Banner / Module Recovery State |
| Application | Application Recovery State                |

Toast не является единственным представлением критического или неустранённого сбоя.

**Action-oriented Error Contract** — сообщать применимые Problem, Cause, Impact, Data Status и Recovery Action. Неизвестные причины не подменять предположениями. Технические сведения дополняют, но не заменяют понятное сообщение.

**Non-destructive Storage Recovery** — недоступность хранилища не означает отсутствие данных. Запрещены автоматическое удаление пользовательских записей, создание пустого хранилища вместо недоступного, Reset, подстановка демо-данных и непроверенные миграции. Допустимы безопасный повтор доступа, очистка некритического кеша, сохранение читаемых данных и контролируемое восстановление.

**Reconciled Restart** — после прерывания проверять обнаруженные незавершённые критические операции. Committed не повторяется; Not Committed допускает восстановление черновика и валидируемый Retry; Unknown требует сверки. Особый контроль Import, Restore, Migration и Reset.

**Hybrid Recovery Workspace** — обычные ошибки устраняются контекстно. Сложные проблемы доступны через Data & Privacy / Recovery. При отказе основной оболочки предусматривать минимальный сценарий восстановления в пределах возможностей среды исполнения.

**Privacy-safe Diagnostic Disclosure** — диагностика содержит минимально необходимые технические сведения. Исключать чувствительные значения, содержимое записей и полные дампы. Копирование и экспорт выполняются явно. Автоматическая внешняя отправка не предусмотрена.

**Verified Recovery Completion** — восстановление завершается после проверки возможностей хранилища, сверки результатов операций, валидации затронутых данных и обновления зависимых представлений. Возвращать только подтверждённо безопасные функции. Частичное восстановление сохраняет соответствующие ограничения.

**Error Recovery Quality Gate** — проверять:

- Классификацию, изоляцию и локализацию сбоев.
- Защиту подтверждённых данных и незавершённого ввода.
- Достоверность результатов операций.
- Безопасность Retry и восстановления после прерывания.
- Соответствие ограниченных режимов реальным возможностям.
- Доступность понятных сообщений и действий восстановления.
- Недеструктивность восстановления хранилища.
- Конфиденциальность диагностики.
- Согласованность данных и представлений после восстановления.

Потеря подтверждённых данных, дублирование критических операций, ложное подтверждение записи, автоматическое уничтожение данных при сбое и небезопасное возобновление записи являются блокирующими дефектами.

## 12. Responsive App Shell

См. [§15.9](#159-data-visualization--analytical-presentation).

Независимость Context и Presentation — см. [§14.5](#145-navigation-guards--surface-coordination), [§14.7](#147-state-restoration--invalidation).

См. [Adaptive Transient Command Surface (§14.11)](#1411-command-palette--command-architecture).

См. [Recomputed Effective Presentation (§14.7)](#147-state-restoration--invalidation).

Effective Configuration вычисляется, а не восстанавливается из снимка (см. [§14.6](#146-state-persistence--session-lifecycle)).

Responsive Adaptation не инициирует Navigation Exit (см. [§14.5](#145-navigation-guards--surface-coordination)).

См. [Preferred–Effective Configuration Separation и Session-owned Surface State (§14.2)](#142-state-architecture--ownership).

### 12.1. Responsive Strategy

- **Responsive Model — Adaptive Hybrid:** оболочка адаптируется централизованно с учётом доступного пространства; страницы и компоненты — локально, по размерам контейнеров. См. [Logical Semantic Reading Order (§13.10)](#1310-assistive-technology--semantics).
- **Responsive Architecture — Three-level:** Shell — распределение пространства и поверхностей; Workspace — компоновка страниц и сетки; Component — внутренняя адаптация компонентов. Нижние уровни не управляют геометрией верхних.
- **Space Model — Available Space First:** решения принимаются на основании фактически доступного пространства, а не только ширины viewport.
- **Adaptation — Structure-first:** перестроение компоновки имеет приоритет над изменением плотности. Сохраняются читаемость, точность данных и функциональные размеры контролов.
- **Operating Modes:** Standard, Compact, Reflow — функциональные состояния единой desktop-first оболочки без привязки к типу устройства.
- **State Continuity:** изменение компоновки не является навигацией или закрытием поверхности. Сохраняются контекст, открытые сущности, ввод, черновики, выделение, валидация и смысловая позиция прокрутки. Применяются требования §11.
- **User Preference — Constraint-aware:** Preferred State отделён от Effective State. Временная адаптация не перезаписывает пользовательские предпочтения; восстановление выполняется при достаточном пространстве.
- **Responsive Stability — Deterministic:** единый порядок разрешения ограничений, отсутствие циклических переключений, стабильная итоговая компоновка и соблюдение Reduced Motion.

### 12.2. Viewport & Workspace

- **Viewport Reference:** фактическая доступная область приложения в CSS px, независимо от физического разрешения и DPR.
- **Workspace Geometry:** Outer — выделенная область с отступами; Content — полезная область контента; Visible — область, не перекрытая плавающими поверхностями.
- **Box Model:** border-box; размеры закреплённых поверхностей включают границы и padding. Межпанельные промежутки отсутствуют, общие границы не дублируются. Тени и focus ring не участвуют в расчёте.
- **Standard Content Minimum:** минимум полезной ширины из §04 обязателен для Standard Workspace и Inspector Push. CSS min-width приложения этим токеном не задаётся.
- **Horizontal Geometry:** `Wo = Vw − R − S − Ip`; `Wc = max(0, Wo − Pl − Pr − Gv)`. Учитываются только закреплённые панели. Overlay и Drawer не уменьшают геометрическую ширину Workspace.
- **Push Threshold:** `Vmin = 720 + R + S + Ip + Pl + Pr + Gv`.
- **Scrollbar Geometry:** учитывается фактически занимаемое пространство scrollbar/gutter без повторного вычитания; появление прокрутки не должно вызывать нестабильность компоновки.
- **Vertical Geometry:** `Ho = Vh − T1 − T2 − Bd`; `Hc = max(0, Ho − Pt − Pb − Gh)`. Page Header входит в Workspace Content. Фиксированный минимум высоты не устанавливается.
- **Workspace Padding:** отступы на каждую сторону для Standard, Compact и Reflow — см. [размеры App Shell в §04](#размеры-app-shell).
- **Reflow:** от ширины Reflow reference (§04) без глобальной горизонтальной прокрутки, потери информации или функциональности. Локальная двумерная прокрутка допустима для содержимого, которому она необходима. Состояние сохраняется согласно §12.1 и §11.

### 12.3. Shell Dimensions

- **Dimension Architecture:** Fixed — размеры в конкретном состоянии; Bounded — ограниченные диапазоны; Flexible — оставшееся пространство; Constraint — условия допустимости компоновки.
- **Core Dimensions:** базовые размеры оболочки определены в §04. Rail и Sidebar используют дискретные состояния; Topbar — дискретную структуру; Inspector и Drawer — ограниченные диапазоны; Workspace — гибкую геометрию.
- **Surface Fit:** предпочтительный размер ограничивается фактически доступным пространством. Минимум нормального диапазона не является абсолютным CSS min-width при Reflow.
- **Row-Control Pairing:** Compact, Balanced и Comfortable используют согласованные пары высот строк и контролов из §04.
- **Control Geometry:** фиксированная высота, border-box, горизонтальные отступы по размерному токену, центрирование содержимого. Icon-only controls — квадратные; ширина текстовых кнопок определяется содержимым. Минимальная интерактивная область обычного контрола — 28 × 28 CSS px. Условия исключений определены в Minimum Target Size (см. [§13.5](#135-control-interaction--target-geometry)).
- **Dimension Tokens:** primitives → semantic dimensions → selective component contracts. Независимые функциональные роли не связываются только на основании совпадения числовых значений.
- **Geometry Governance:** §04 — единый источник числовых токенов; §12 — формулы, ограничения и адаптация. Производные пороги вычисляются, а не задаются независимыми константами.
- **Geometry Consistency:** геометрия независима от цветовой темы. Privacy Mode сохраняет компоновку с исключениями, предусмотренными §11.

### 12.4. Navigation Rail

- **State Model:** Collapsed и Expanded — закреплённые состояния. Overlay Expanded временно раскрывает Rail поверх соседних областей, сохраняя закреплённую ширину Collapsed. В Hidden закреплённый Rail отсутствует, навигация доступна через Topbar.
- **Internal Geometry:** Stable Icon Axis — размеры элементов, иконок и интервалов определены в [§04](#размеры-app-shell). Раскрытие добавляет текстовую область без смещения иконок. Горизонтальный inset вычисляется как `(Rail collapsed − Rail item height) / 2`, ширина раскрытого элемента — `Rail expanded − 2 × inset`.
- **Vertical Zoning:** System / Workspace / Utilities. При недостатке высоты прокручивается Workspace Zone. Если закреплённые зоны не помещаются, весь Rail прокручивается по вертикали.
- **Expansion Policy:** Adaptive Expansion — закреплённое раскрытие при допустимой геометрии, временный Overlay при недостатке пространства.
- **Thresholds:** пороги вычисляются согласно §12.2 с учётом фактических размеров панелей, padding и scrollbar.
- **Collapse Priority:** Expanded Rail сворачивается раньше Docked Sidebar и до изменения режима рабочей поверхности Inspector. Полный порядок разрешения ограничений — см. [§12.7](#127-inspector--drawer).
- **Exclusive Navigation Overlays:** координация временных поверхностей Rail и Sidebar — см. [§12.5](#125-contextual-sidebar).
- **Interaction:** раскрытие и сворачивание выполняются явным действием. Hover сохраняет геометрию. В Collapsed использовать доступные названия и контекстные tooltip.
- **Reflow:** On-demand Navigation через Topbar. Во всех режимах действует единая модель глобальной навигации.
- **Preference:** Preferred State сохраняется, Effective State вычисляется. Temporary Overlay действует только на время раскрытия. Предпочтение восстанавливается при допустимой геометрии.
- **Transitions:** сохраняются навигационный контекст, открытые сущности и черновики. Применяются существующие [Motion Tokens (§10.2)](#102-motion-tokens--fixed-motion-scale), правила §10 и [State Continuity (§12.1)](#121-responsive-strategy).

### 12.5. Contextual Sidebar

- **State Model:** Docked — закреплённая панель; Collapsed — скрытая панель с сохранением доступа; Overlay — временная поверхность без уменьшения Workspace; Absent — отсутствие контекстной навигации.
- **Availability:** наличие контекстной навигации определяется информационной архитектурой модуля независимо от viewport и пользовательского предпочтения.
- **Internal Geometry:** Structured Sidebar Geometry — размеры определены в [§04](#размеры-app-shell). Ширина навигационного элемента и текстовой области вычисляется из доступного пространства. Сохранять стабильное выравнивание элементов и индикаторов активного состояния.
- **Hierarchy:** Shallow Grouped Navigation без многоуровневых деревьев и дополнительных вложенных Sidebar.
- **Docking:** Adaptive Docking — допустимость закрепления вычисляется согласно §12.2.
- **Collapse Priority:** Expanded Rail сворачивается раньше Docked Sidebar. Полный порядок адаптации — см. [§12.7](#127-inspector--drawer).
- **Overlay Coordination:** Rail Overlay и Sidebar Overlay взаимоисключающие. Открытие одной временной навигационной поверхности заменяет другую.
- **Responsive Access:** при Collapsed доступ осуществляется через Primary Topbar. Глобальная и контекстная навигация сохраняют независимые роли.
- **Vertical Layout:** Navigation Body прокручивается независимо по вертикали. Header закреплён при достаточной высоте. При недостатке высоты прокручивается вся поверхность.
- **Labels:** однострочные названия с доступом к полному тексту. При увеличении текста и Reflow допускаются перенос и увеличение высоты элементов. Активное состояние обозначается также независимым от цвета признаком.
- **Preference:** Docked / Collapsed сохраняется отдельно для каждого модуля. По умолчанию — Docked. Effective State вычисляется. Temporary Overlay не сохраняется и не переносится между модулями.
- **Continuity:** адаптация сохраняет активный раздел, навигационный контекст и позицию прокрутки согласно §12.1.

### 12.6. Topbar & Page Header

- **Responsibility:** Primary Topbar — глобальный контекст и системные действия; Secondary Topbar — локальная навигация L3; Page Header — идентификация страницы и основные действия; Page Controls — управление представлением данных.
- **Primary Topbar:** Three-zone — Leading Context, Flexible Space, Trailing System Actions.
- **Geometry:** размеры и интервалы определены в [§04](#размеры-app-shell). Topbar занимает ширину viewport за вычетом закреплённых Rail и Sidebar, независимо от Inspector Push.
- **Page Identity:** Context + Single Page Title. Контекстная навигация и breadcrumb не дублируют роль основного заголовка.
- **Secondary Topbar:** отображается только при наличии L3 Navigation; пустая поверхность не резервируется.
- **Adaptive Priority:** обязательные навигационные триггеры и Privacy Control сохраняют прямой доступ; контекст компактизируется; Global Search и дополнительные действия адаптируются через Overflow.
- **Local Navigation:** Tabs → Overflow → Selector по доступной ширине; сохраняются активный раздел, канонический порядок и состояние страницы.
- **Page Header:** Content-driven Structured Header — Context → Identity + Actions → Controls. Высота определяется содержимым; интервалы — §04.
- **Composition:** Structure-first; компактизация второстепенных действий, перенос Actions и Controls, вертикальная композиция без уменьшения функциональных размеров.
- **Actions & Controls:** Role-based Adaptation; Primary Action непосредственно доступен; второстепенные действия могут переноситься в Overflow; активные фильтры, период и режим представления сохраняются и остаются идентифицируемыми.
- **Vertical Behavior:** Selective Sticky; Topbar закреплён при допустимой высоте; Page Header прокручивается по умолчанию. Необязательные sticky-области отключаются при недостатке пространства согласно §12.10.

### 12.7. Inspector & Drawer

- **Responsibility:** Inspector — контекстный просмотр и редактирование сущности; Drawer — создание и сложные самостоятельные операции.
- **Inspector States:** Closed / Push / Overlay / Focused Overlay. Push и Overlay немодальные; Focused Overlay модальный. Push доступен только в Standard.
- **Inspector Width:** Adaptive Width в пределах [§04](#размеры-app-shell). Допустимая ширина Push — `I_available = Vw − R − S − Pl − Pr − Gv − 720`. При `I_available ≥ I_min` используется `min(I_preferred, I_available)`. Обозначения — см. §12.2. Число 720 в обеих формулах соответствует Standard Content Minimum из §04.
- **Constraint Resolution:** единый детерминированный Shell Resolver — Preferred Configuration → Collapse Rail → Reduce Inspector → Collapse Sidebar → Recalculate Inspector Width → Inspector Overlay → Compact → Reflow. Неприменимые шаги пропускаются. Выбирается первая допустимая конфигурация.
- **Functional Modes:** Standard Content Minimum — 720 px; Compact Content Minimum — 480 px при Collapsed Rail; Reflow — без закреплённой навигации. Пороги вычисляются согласно §12.2 с использованием токенов §04, без универсальных viewport breakpoints.
- **Inspector Modality:** немодальный Overlay допустим при видимом Workspace Content ≥ 320 px (Non-modal Visible Content Minimum) и безопасном взаимодействии с ним. Иначе используется Focused Overlay, в Reflow — всегда.
- **Drawer:** Closed / Side Modal / Full-surface Modal. Ширина Side Modal ограничена доступной шириной за вычетом Drawer Background Reveal. Если минимальная ширина Drawer недостижима или действует Reflow, используется Full-surface Modal. Drawer не уменьшает Workspace.
- **Coexistence:** Suspend & Resume. Drawer временно деактивирует Inspector без завершения его сессии. При восстановлении пересчитывается геометрия и проверяется актуальность данных согласно §11. Приостановка и восстановление фокуса — см. [§13.2](#132-focus-management).
- **Surface Coordination:** один Inspector на рабочий контекст, один активный Drawer, одна временная навигационная поверхность, один эффективный scrim. Конфликтующие немодальные поверхности временно уступают видимость без потери сессии. Stacking и Elevation — §04.
- **Internal Layout:** Structured Adaptive Surface Layout — Header / Scrollable Body / Optional Footer. Размеры — §04. При недостатке высоты допускается прокрутка всей поверхности согласно §12.10.
- **Session Continuity:** представление независимо от сессии редактирования. Resize, zoom и изменение модальности не инициируют сохранение, закрытие, сброс или подтверждение выхода. Lifecycle и восстановление после сбоев — §11. Согласованная смена модальности — см. Responsive Modality Transition (см. [§13.4](#134-surface-modality--interaction-stack)).
- **Preference Restoration:** Preferred State отделён от Effective State. Предпочтительная ширина Inspector сохраняется глобально. Представление Drawer определяется типом операции. Восстановление выполняется тем же Shell Resolver без автоматического открытия ранее закрытых сущностей.

### 12.8. Responsive Grid

- **Architecture:** Three-level — Workspace Grid / Section Layout / Component Layout. Каждый уровень адаптируется в пределах выделенного пространства.
- **Column Model:** Adaptive Column Grid определяется шириной Workspace Content `Wc` (§12.2) независимо от режима App Shell. Expanded — 12 колонок при `Wc ≥ 960 px`, Intermediate — 8 при `600 px ≤ Wc < 960 px`, Narrow — 4 при `Wc < 600 px`.
- **Spacing:** Grid Gap — 16/16/12 px для Expanded / Intermediate / Narrow. Section Gap — 24 px. Nested Gap — 12–16 px. Сетка не добавляет внешний padding. Источник размеров — [§04](#отступы).
- **Geometry:** `C = (Wc − (N − 1) × G) / N`; `M = S × C + (S − 1) × G`, где C — ширина колонки, N — количество колонок, G — gap, S — span, M — ширина модуля. Независимое округление колонок не допускается.
- **Module Spans:** Role-based — Full Width, Equal Split, Primary + Secondary, Equal Thirds, Equal Quarters. Span адаптируется с учётом композиционной роли и предпочтительной минимальной ширины модуля.
- **Module Width Classes:** Compact Metric — 160 px; Standard Metric — 240 px; Analytical Module — 320 px; Complex Module — 480 px. Это предпочтительные внешние минимумы. При нехватке пространства допускается меньшая ширина без жёсткого CSS min-width.
- **Dashboard Reflow:** сохраняются аналитическая иерархия, логический порядок и смысловые связи модулей.
- **Grid Packing:** Ordered Grid. Автоматическая перестановка модулей для заполнения пустот запрещена. Высота определяется содержимым. Выравнивание высоты допустимо внутри сравнительных групп.
- **Nested Layouts:** независимые локальные компоновки с общими токенами отступов и собственными ограничениями содержимого.
- **Page Width Policy:** Archetype-based Width Policy — Overview — Fluid; Data Management — Full Width; Entity Detail — Hybrid; Settings — Constrained; Planner — Fluid/Hybrid; Focus View — Task-specific. Классы максимальной ширины — Narrow (480 px), Standard (720 px), Wide (960 px) и Fluid. Ограниченные области выравниваются слева по умолчанию.
- **Stability:** односторонняя геометрическая зависимость Shell → Workspace → Section → Component. При адаптации сетки сохраняются конфигурация оболочки и состояние страницы. Требования содержимого учитываются до распределения пространства (см. [§12.9](#129-adaptive-content)).

### 12.9. Adaptive Content

- **Adaptation:** Structure-first — перераспределение пространства, перенос, перестроение композиции, прогрессивное раскрытие и локальный overflow. Автоматическое изменение плотности не применяется.
- **Content Priority:** Essential — непосредственно доступно; Contextual — сохраняет смысл и связь с данными; Supporting — допускает прогрессивное раскрытие; Decorative — может удаляться. Приоритет независим от чувствительности данных.
- **Text:** Role-based Adaptation. Заголовки, labels, описания и ошибки переносятся; Ellipsis допустим в компактных строках с доступом к полному тексту без зависимости от hover. Длинные идентификаторы используют контролируемый перенос.
- **Numeric Content:** Precision-preserving Adaptation. Перераспределение пространства → отделение контекста → увеличение span → утверждённая типографическая роль → доступ к точному значению. Произвольное масштабирование, обрезка и потеря точности запрещены. Сокращения — согласно §05 и §09.
- **Metric Cards:** Expanded / Stacked / Constrained. Представление определяется требованиями содержимого без универсальных порогов. Основное значение и обязательный контекст сохраняются.
- **Data Grid:** Hybrid Adaptive Data Grid. Табличное представление является основным; аналитические таблицы сохраняют двумерную структуру. Для журналов и списков допустимы Priority Columns и альтернативный Record View. См. [Presentation-independent Grid Interaction (§13.7)](#137-data-grid-interaction).
- **Column Policy:** Identity / Primary / Contextual / Supporting / Selection / Actions. Семантические минимумы — [§04](#data-grid-geometry); ширина учитывает реальные значения. Временная адаптация не перезаписывает пользовательскую конфигурацию столбцов.
- **Forms:** Semantic Adaptive Form Layout; связанные поля объединяются при достаточной полезной ширине, иначе располагаются вертикально. Геометрия — [§04](#form-geometry). Labels, validation и введённые значения сохраняются. Сохранение состояния полей и логического фокуса при адаптации — Context-preserving Form Adaptation (см. [§13.6](#136-forms--validation-interaction)).
- **Charts:** Meaning-preserving Adaptation; адаптируются подписи, легенда, контролы и композиция. Период, серии, аналитический смысл и точность не изменяются ради размещения. Классы геометрии — [§04](#chart-geometry). См. [Presentation-independent Analytical Interaction (§13.8)](#138-chart--analytical-interaction).
- **Controls:** Role-preserving Adaptation; основные действия сохраняются, второстепенные доступны через Overflow. Icon-only требует однозначности и доступного названия. Активные состояния остаются различимыми. При выборе размера цели учитывать доступное пространство и возможности ввода согласно Capability-aware Target Geometry (см. [§13.5](#135-control-interaction--target-geometry)).
- **States:** Loading, Empty, Error, Partial Data и Privacy адаптируются в пределах текущей композиции. Критические предупреждения сохраняются; Skeleton соответствует текущему представлению; Privacy — согласно §11.
- **Resolution:** Deterministic Content Resolution в пределах выделенного контейнера. Section Layout учитывает требования модулей до распределения пространства. Циклическое перераспределение и обратное изменение геометрии Shell запрещены.

### 12.10. Scroll & Overflow

- **Architecture:** Independent Workspace Scroll. App Shell сохраняет положение; Workspace является основной вертикальной областью прокрутки. Глобальный горизонтальный overflow запрещён.
- **Ownership:** явный владелец прокрутки по каждой оси. Rail, Sidebar и рабочие поверхности используют независимую прокрутку согласно своим контрактам.
- **Nested Scroll:** вложенная прокрутка по одной оси допускается только при функциональной необходимости; cross-axis scroll — для специализированного содержимого. Обычные компоненты наследуют прокрутку родителя.
- **Sticky Surfaces:** Role-based Sticky Model. Topbar — persistent; Page Identity и Section Header — в потоке; Page Controls — selective sticky; Data Grid Header — в пределах таблицы; Surface Header/Footer — при достаточной высоте.
- **Sticky Budget:** Content-first. Закрепление допускается при сохранении предпочтительной видимой высоты Body согласно [§04](#scroll--overflow). `Hbody = Havailable − ΣHsticky`. При недостатке пространства дополнительные sticky-элементы возвращаются в поток.
- **Low-height Surfaces:** последовательное снятие второстепенного закрепления → Footer в потоке → единая прокрутка поверхности. Действия, контекст и сессия редактирования сохраняются.
- **Data Grid Scroll:** Embedded Grid наследует вертикальную прокрутку Workspace; Workspace Grid принимает её как основная рабочая область. Горизонтальная прокрутка локальна. При недостаточной высоте допускается переход к единой прокрутке страницы.
- **Frozen Columns:** Constraint-aware; сохраняется минимум незакреплённой области согласно [§04](#scroll--overflow). При недостатке ширины закрепление снимается по приоритету без удаления столбцов.
- **Overflow:** семантическая обработка согласно §12.9. Clipping не используется для сокрытия значимых данных, ошибок, действий или focus indicators.
- **Scrollbar:** System-aware; нативная прокрутка с ограниченной стилизацией. Учитывается фактический gutter согласно §12.2; резервирование пространства предотвращает нестабильность компоновки.
- **Containment:** контекстная передача прокрутки для вложенного содержимого; независимость рабочих поверхностей; изоляция модальных поверхностей от фона. Scroll lock не изменяет геометрию Workspace. При активном модальном контексте прокрутка доступна только внутри него и его дочерних поверхностей (см. [§13.4](#134-surface-modality--interaction-stack)).
- **Restoration:** Semantic Anchor → Relative Offset → Pixel Position. При изменении компоновки сохраняется смысловой контекст; при удалении якоря используется ближайший логический элемент. Навигационная политика — §08.
- **Programmatic Scroll:** минимально необходимое перемещение с учётом видимой области, sticky-элементов, перекрытий, focus ring, clearance из [§04](#scroll--overflow) и Reduced Motion. Видимость активного контрола и Focus Ring — см. [§13.2](#132-focus-management).
- **Performance:** стабильная геометрия, идентификация записей независимо от индекса, готовность к виртуализации, сохранение контекста и состояния. Прокрутка не инициирует лишние глобальные перерасчёты; требования §11 сохраняются.

### 12.11. Responsive Quality Gate

Общая Traceability и Regression Governance — см. [§14.12](#1412-navigation--state-management-quality-gate).

- **Validation Architecture:** Multilayer — Geometry, Component, Integration и Scenario Validation. Визуальная проверка не заменяет функциональные контракты.
- **Viewport Coverage:** 1920×1080, 1440×900, 1366×768, 1024×768, 768×600, 480×640, 320×640, 1280×480 и 640×256 CSS px; непрерывное изменение размеров. Контрольные точки не являются breakpoint.
- **Boundary Testing:** вычисляемые пороги проверяются в T−1, T, T+1 CSS px и дробных значениях. Пороговые условия выводятся из утверждённых токенов и формул.
- **Configuration Coverage:** обязательные критические сценарии, попарное покрытие совместимых состояний и проверка недопустимых комбинаций Shell.
- **Geometry Validation:** инварианты распределения пространства, допустимости Push, независимости Overlay, сетки, темы, предпочтений и детерминированности Resolver. При адаптации проверять размеры Hit Areas, отсутствие пересечений независимых целей и видимость Focus Ring (см. [§13.5](#135-control-interaction--target-geometry)).
- **Content Stress:** синтетические экстремальные числовые, текстовые, временные и табличные данные; сложные формы, графики, Loading, Empty, Error, Partial Data и Privacy. Реальные пользовательские данные исключены.
- **Zoom & Reflow:** 100/125/200/400% browser zoom, 200% text resize, применимые WCAG text-spacing overrides и Reflow при 320 CSS px. Эмуляция viewport не заменяет реальный zoom.
- **State Continuity:** проверка сохранения сущностей, черновиков, dirty state, validation, selection, аналитического контекста, scroll anchors и предпочтений при адаптации и Suspend/Resume. Требования §11 обязательны.
- **Scroll Validation:** ownership, nesting, sticky budget, frozen columns, scrollbar stability, modal containment, semantic restoration, visibility и low-height adaptation согласно §12.10.
- **Visual Regression:** выборочные эталоны критических компоновок, архетипов, состояний и обеих тем. Обновление эталонов требует проверки.
- **Platform Coverage:** Chromium — primary; WebKit и Firefox — compatibility; Installed PWA и системное окружение — runtime/manual validation.
- **Tooling:** Node Test Runner, Playwright, axe-core, visual snapshots и manual review. Запуск проверок регулируется AGENTS.md.
- **Acceptance:** Passed — обязательные контракты подтверждены; Conditional — согласованы некритические отклонения; Failed — нарушение обязательного контракта, P0/P1 или отсутствие необходимых подтверждений. P2 требует устранения либо согласованного исключения; P3 — фиксации.
- **Governance:** изменения адаптивных контрактов требуют регрессионной проверки. Исключения ограничены областью действия, обоснованы и согласованы; обязательные требования доступности, целостности, приватности и функциональности не отменяются. Проверка взаимодействия при смене компоновки — Cross-context Interaction Validation (см. [§13.11](#1311-interaction--accessibility-quality-gate)).

## 13. Interaction & Accessibility

См. [§15.9](#159-data-visualization--analytical-presentation), [§15.10](#1510-analytical-interaction--exploration), [§15.12](#1512-data-presentation--analytics-quality-gate).

Guard Coordination, Focus, Palette, Shortcuts — см. [§14.5](#145-navigation-guards--surface-coordination), [§14.11](#1411-command-palette--command-architecture).

См. [Palette Modality, Focus, Keyboard, Handoff (§14.11)](#1411-command-palette--command-architecture).

См. [Search Input, Keyboard, Focus Contracts (§14.10)](#1410-global-search--index-architecture).

См. [Cross-module Surface Ownership (§14.9)](#149-navigation-context--cross-module-transitions).

См. [Contextual Conflict Interface, Background Feedback (§14.8)](#148-state-synchronization--concurrency).

См. [Semantic Scroll, Selection, Focus и Surface Restoration (§14.7)](#147-state-restoration--invalidation).

См. [Independent Draft Workspace и Explicit Lifecycle Responsibility (§14.2)](#142-state-architecture--ownership). См. [Semantic Destination Accessibility (§14.3)](#143-routing--entity-navigation). Distinct Navigation & Dismissal Semantics и Commit-aligned Accessibility — см. [§14.4](#144-navigation-history--transactions). См. [Protected Draft Checkpointing и Persistence Feedback (§14.6)](#146-state-persistence--session-lifecycle).

Инварианты §13.1–13.10 входят в Unified Interaction Invariant Registry (см. [§13.11](#1311-interaction--accessibility-quality-gate)).

### 13.1. Interaction Principles

- **Interaction Philosophy — Input-independent Interaction.**
  Desktop-first определяет компоновку, но не способ ввода.
  Pointer, Keyboard, Touch и Assistive Technology используют
  эквивалентные функциональные контракты.

- **Interaction Architecture — Unified Intent Model.**
  Способ ввода отделён от пользовательского намерения.
  Эквивалентные намерения используют единые контракты
  взаимодействия и предметных операций.

- **Functional Parity — Equivalent Functional Access.**
  Значимые действия доступны без обязательного Hover,
  Drag-and-drop, сложных жестов или конкретного устройства ввода.

- **Interaction Discoverability — Role-based Discoverability.**
  Основные действия доступны непосредственно, второстепенные —
  через доступные контекстные механизмы. Hover не является
  обязательным условием обнаружения или выполнения действия.

- **Interaction State Model — Composable Interaction State.**
  Interaction, Focus, Selection, Availability, Validation,
  Operation и Context являются независимыми измерениями.
  Визуальная композиция состояний наследует §04.
  Quick Inspect, Bulk Selection и Keyboard Focus независимы.

- **Interaction Consistency — Role-based Interaction Consistency.**
  Одинаковые функциональные роли используют единые контракты
  взаимодействия во всех модулях. Предметная логика определяет
  допустимость операции, но не базовое поведение компонента.

- **Interaction Continuity — Context-preserving Interaction.**
  Взаимодействие сохраняет незатронутый пользовательский контекст.
  Изменение представления не инициирует сохранение, отмену,
  закрытие или потерю ввода. Наследует §12.1 и §12.7.

- **Interaction Safety — Risk-aware Interaction.**
  Защита определяется последствиями действия независимо
  от способа вызова. Наследует Operation Lifecycle,
  Dirty-state Protection и контракты §11.

- **Interaction Feedback — Proportional Feedback.**
  Обратная связь соответствует значимости и результату действия.
  Наследует Minimal Feedback, Contextual Feedback Timing
  и Recovery-first.

- **Accessibility Foundation — Accessibility as a Functional Contract.**
  WCAG 2.2 AA, клавиатурная доступность, управление фокусом,
  программная семантика, независимость от цвета, Hover и движения,
  доступность при масштабировании и соблюдение Global Privacy
  Context являются обязательными функциональными контрактами.

### 13.2. Focus Management

- **Focus Management Architecture — Coordinated Hybrid Focus Management.**
  Системный координатор управляет межконтекстными переходами,
  поверхности — локальным жизненным циклом фокуса,
  компоненты — внутренним взаимодействием.

- **Focus Ownership — Hierarchical Focus Ownership.**
  Application → Interaction Context → Surface →
  Composite Component → Element.
  Фокус принадлежит доступному активному контексту.
  Немодальные поверхности не монополизируют фокус.

- **Focus Identity — Semantic Focus Identity.**
  Логическая цель определяется контекстом, сессией поверхности,
  идентификатором сущности и ролью элемента.
  DOM Reference является вспомогательным механизмом.

- **Focus Lifecycle — Explicit Focus Lifecycle.**
  Capture → Resolve → Activate → Maintain → Restore.
  Устаревшие асинхронные запросы отменяются.
  Перемещение не зависит от завершения анимации.

- **Initial Focus — Context-aware Initial Focus.**
  Quick Inspect сохраняет фокус на источнике.
  Редактирование направляет фокус к целевому полю.
  Модальные поверхности получают внутренний фокус.
  Информационные диалоги — начало содержимого;
  destructive confirmation — безопасное действие;
  Command Palette — поиск; Menu — допустимый пункт.
  Tooltip не получает фокус.

- **Focus Transfer Policy — Intent-driven Focus Transfer.**
  Фокус перемещается по пользовательскому намерению
  или системной необходимости. Обновление данных, Toast,
  смена темы и другие фоновые изменения не перехватывают фокус. См. [Non-disruptive Feedback Focus Policy (§13.9)](#139-feedback--accessible-announcements).

- **Focus Restoration — Hierarchical Focus Restoration.**
  Original Target → Semantic Equivalent → Contextual Successor →
  Context Owner → Stable Context Anchor.
  Цель должна существовать, быть доступной и принадлежать
  активному контексту. document.body не является целевой
  точкой восстановления.

- **Focus After Data Mutation — Mutation-aware Focus Recovery.**
  Редактирование сохраняет идентичность цели.
  Удаление активной записи: следующая доступная запись →
  предыдущая → доступная цель Empty State.
  Порядок определяется текущим представлением.
  Создание и Undo не перехватывают фокус без намерения. См. [Mutation-aware Grid Continuity (§13.7)](#137-data-grid-interaction).

- **Responsive Focus Continuity — Presentation-independent
  Focus Continuity.**
  Resize, Zoom и смена представления сохраняют логическую цель,
  позицию курсора и выделение текста в эквивалентном поле.
  При переходе в модальный режим внешний фокус переносится
  внутрь поверхности. Обратный переход не требует возврата
  в Workspace. Наследует §12.7.

- **Suspend & Resume Focus — Session-aware Focus Suspension.**
  Приостановленная поверхность сохраняет логическую цель,
  но исключается из активного взаимодействия.
  Resume проверяет актуальность данных и доступность цели
  перед восстановлением.

- **Focus Visibility & Geometry — Visibility-preserving Focus.**
  Наследует Focus Ring и Contrast из §04,
  Scroll Clearance и Scroll Ownership из §12.10.
  Используется минимальная необходимая прокрутка.
  Активный контрол и Focus Ring не перекрываются и не обрезаются.

- **Focus Persistence — Session-scoped Focus Persistence.**
  Логический фокус сохраняется в пределах интерактивной сессии.
  Не сохраняется между перезапусками приложения.
  Восстановленный черновик использует Initial Focus.

- **Focus Integrity & Privacy — Privacy-safe Focus Management.**
  Идентификаторы и объявления не раскрывают чувствительные данные.
  Восстановление фокуса не активирует Temporary Reveal.
  Недоступная из-за Privacy Mode цель заменяется безопасной.

- **Focus Quality Contract — Invariant-based Focus Validation.**
  Обязательны доступность активного контекста, корректный
  начальный и возвращаемый фокус, непрерывность при адаптации,
  восстановление после мутаций, видимость, отсутствие
  непреднамеренного перехвата, корректный Suspend & Resume,
  отмена устаревших запросов, соблюдение Privacy Context
  и независимость от анимации. Проверяется через §13.11.

### 13.3. Keyboard Navigation

- **Keyboard Navigation Architecture — Hybrid Semantic Navigation.**
  Tab / Shift+Tab обеспечивают последовательную навигацию.
  Составные компоненты используют внутреннюю навигацию
  согласно своей семантической роли.

- **Sequential Navigation Order — Semantic Sequential Order.**
  Порядок фокуса соответствует логической структуре интерфейса
  и сохраняется при адаптации. Скрытые, заблокированные
  и приостановленные области исключаются из последовательности.
  Положительные значения tabindex запрещены.

- **App Shell Navigation — Region-aware Shell Navigation.**
  Rail, Sidebar, Topbar, Workspace и Inspector образуют
  программно идентифицируемые области взаимодействия.
  Доступность областей определяется конфигурацией и модальностью.

- **Bypass Navigation — Accessible Bypass Navigation.**
  Обязателен Skip Link к Main Content.
  Дополнительные точки пропуска определяются сложностью страницы.
  Skip Links видимы при клавиатурном фокусе.

- **Composite Component Navigation — Role-based Hybrid Navigation.**
  Roving Tabindex и Active Descendant применяются согласно
  семантической роли компонента. Нативное поведение приоритетно.
  Data Grid наследует специализированный контракт §13.7.

- **Focus & Activation Separation — Role-based Activation Model.**
  Automatic Activation допустима для мгновенных безопасных
  переключений. Manual Activation применяется при значимом
  изменении контекста. Предметные команды требуют активации.
  Нативные контракты контролов сохраняются.

- **Standard Keyboard Contracts — Semantic Key Mapping.**
  Tab, Shift+Tab, Enter, Space, Escape, Arrow Keys,
  Home, End и Page Keys используются согласно роли элемента.
  Глобальные обработчики не подменяют нативное поведение.

- **Shortcut Architecture — Scoped Shortcut Registry.**
  Global → Module → Surface → Component.
  Команда имеет идентификатор, область действия, сочетание,
  условия доступности, описание и единое намерение (§13.1).

- **Shortcut Conflict Resolution — Context-aware Shortcut Resolution.**
  Учитываются Platform & Browser, Native Input & IME,
  Active Interaction Layer, Focused Component, Surface,
  Module и Global Application.
  Одно событие не инициирует несколько независимых команд.

- **Text Input & IME Protection — Input-safe Keyboard Handling.**
  Сохраняются нативное редактирование, выделение текста,
  управление курсором и IME Composition.
  Конфликтующие команды приложения подавляются.

- **Escape Handling — Layer-aware Escape Resolution.**
  Escape завершает допустимое локальное взаимодействие
  либо инициирует Close Intent верхнего активного слоя.
  Одно нажатие обрабатывает не более одного уровня.
  Наследует Dirty-state Protection и Focus Restoration.

- **Global Shortcut Policy — Platform-aware Shortcut Policy.**
  Команды §08.8 сохраняются. Физические сочетания проверяются
  в Browser и PWA режимах на целевых платформах.
  Зарезервированные команды не перехватываются принудительно.
  Каждая команда имеет альтернативный способ вызова.

- **Shortcut Discoverability — Contextual Shortcut Discoverability.**
  Сочетания отображаются в Menu, Tooltip, Command Palette
  и Shortcut Reference. Tooltip доступен при фокусе,
  но не является единственным источником информации.

- **Shortcut Customization — Controlled Shortcut Customization.**
  Допустимые пользовательские команды могут отключаться
  или переназначаться с проверкой конфликтов.
  Семантические клавиши компонентов не переназначаются.
  Глобальные одиночные символьные команды не используются.
  Редактор сочетаний не обязателен для первой реализации.

- **Keyboard Operation Safety — Intent-equivalent Keyboard Safety.**
  Клавиатурные команды наследуют валидацию, подтверждение,
  защиту черновиков и предотвращение дублирования операций.
  Удержание клавиши не повторяет критические команды.

- **Keyboard Quality Contract — Invariant-based Keyboard Validation.**
  Проверяются функциональная доступность без мыши,
  логический Tab-порядок, отсутствие Keyboard Traps,
  Bypass Navigation, семантические контракты, разрешение
  конфликтов, защита ввода, Escape, модальность,
  безопасность операций и адаптивность. Наследует §13.11.

### 13.4. Surface Modality & Interaction Stack

Close Pipeline и Navigation Pipeline используют общий Shared Protection Contract (см. [§14.5](#145-navigation-guards--surface-coordination)).

- **Surface Interaction Architecture — Coordinated Surface Architecture.**
  Surface Coordinator управляет совместимостью, модальностью,
  Interaction Stack и переходами. Предметное состояние
  и черновики принадлежат локальным сессиям.

- **Surface Modality Model — Explicit Modality Contract.**
  Inspector Push / Overlay — non-modal.
  Focused Overlay, Drawer, Dialog, Confirmation и Command Palette — modal.
  Menu, Select и Popover — contextual non-modal.
  Tooltip — passive; Toast — non-modal notification.

- **Interaction Stack Architecture — Dual-layer Stack Architecture.**
  Visual Stack наследует Elevation System (§04).
  Interaction Stack определяет доступность контекстов,
  порядок обработки команд и активную модальность.
  Z-index не определяет право взаимодействия.

- **Surface Ownership — Hierarchical Surface Ownership.**
  Поверхность имеет логического владельца, независимого от DOM.
  Владение определяет контекст, фокус, зависимости
  и согласованное завершение дочерних поверхностей.

- **Surface Lifecycle — Explicit Surface Lifecycle.**
  Closed → Opening → Open → Close Requested → Closing → Closed.
  Open допускает Suspend / Resume.
  Close Requested допускает Awaiting Decision и возврат в Open.
  Жизненный цикл независим от анимации и Operation Lifecycle. См. [Coordinated Lifecycle Independence (§14.1)](#141-navigation-principles--architecture).

- **Modal Interaction Isolation — Full Interaction Isolation.**
  Фон исключается из pointer interaction, keyboard navigation,
  accessibility interaction, команд и прокрутки.
  Scrim не является механизмом блокировки.
  Дочерние поверхности активного контекста остаются доступны. См. [Modality-aligned Surface Semantics (§13.10)](#1310-assistive-technology--semantics).

- **Focus Containment — Active-context Focus Containment.**
  Focus Trap применяется только к активному модальному контексту.
  Допустимые цели пересчитываются динамически.
  При отсутствии контролов используется внутренняя статическая цель.
  Немодальные поверхности не ограничивают Tab-навигацию.

- **Surface Compatibility — Contract-based Surface Compatibility.**
  Наследует ограничения §12.7.
  Inspector Push / Overlay совместимы с Workspace.
  Drawer приостанавливает Inspector.
  Вложенное подтверждение блокирует родительскую поверхность.
  Конфликт не уничтожает существующую сессию.

- **Nested Modal Policy — Controlled Nested Modality.**
  Вложенность допустима для подтверждения, защиты черновика,
  восстановления и необходимых зависимых действий.
  Один активный модальный контекст.
  Обычная навигация не создаёт вложенные модальные слои.

- **Scrim & Visual Isolation — Single Effective Scrim.**
  Один эффективный Scrim согласно роли активной поверхности.
  Интенсивность не накапливается.
  При закрытии восстанавливается родительский контекст.

- **Unified Close Intent — Unified Close Intent Pipeline.**
  Eligibility → Operation State → Dependent Sessions →
  Dirty-state Protection → Resolution → Focus Restoration.
  Все способы завершения сессии используют единый контракт.

- **Dismissal Policy — Role-based Dismissal Policy.**
  Escape наследует §13.3.
  Outside Click допустим для временных поверхностей,
  но не закрывает Inspector, Drawer и Dialog.
  Confirmation отменяется, но не подтверждается через Escape.
  Command Palette допускает безопасное внешнее закрытие.
  Все способы закрытия наследуют защиту операций и черновиков.

- **Outside Interaction — Context-aware Outside Interaction.**
  Учитываются логическое владение, допустимость фонового
  действия и завершённость pointer interaction.
  Запрещены Click-through и случайная активация скрытых целей.
  Дочерний Portal не считается внешней областью.

- **Dirty-state Integration — Single-decision Exit Protection.**
  Один переход — одно согласованное решение.
  Continue Editing / Discard / Keep Draft & Leave согласно §11.4.
  Повторное подтверждение одного намерения запрещено.

- **Operation-aware Dismissal — Risk-aware Surface Dismissal.**
  Закрытие интерфейса не означает отмену предметной операции.
  Критические записи защищены до определения результата.
  Неопределённый результат наследует Outcome Reconciliation
  и Recovery-first (§11.9).

- **Responsive Modality Transition — Presentation-independent
  Modality Transition.**
  Изменение представления сохраняет Surface Session,
  черновик, операцию и логический фокус.
  Modality, Scrim, Focus Containment и Scroll Isolation
  изменяются согласованно, без Close Intent.

- **Suspend & Resume Integration — Non-destructive Surface Suspension.**
  Suspend сохраняет сессию и исключает её из взаимодействия.
  Resume проверяет сущность, актуальность данных, геометрию
  и доступность фокуса. Конфликты наследуют §11.4.
  Черновик не заменяется автоматически.

- **Surface Feedback & Notifications — Modality-preserving Feedback.**
  Уведомления не перехватывают фокус и не обходят модальность.
  Действия доступны только в допустимом контексте.
  Временные действия наследуют §13.9. См. [Active-context Feedback Routing (§13.9)](#139-feedback--accessible-announcements).

- **Surface Integrity & Privacy — Privacy-safe Surface Lifecycle.**
  Все слои наследуют Global Privacy Context и Render-level Masking.
  Suspend, Resume и вложенность не продлевают Temporary Reveal.
  Scrim и inert не являются механизмами защиты данных.

- **Surface Quality Contract — Invariant-based Surface Validation.**
  Проверяются модальность, изоляция, владение, совместимость,
  Focus Containment, единый Scrim, Close Intent, защита черновиков,
  Operation Lifecycle, адаптация, Suspend & Resume,
  уведомления, восстановление фокуса и Privacy Context.
  Наследует §13.11.

### 13.5. Control Interaction & Target Geometry

- **Control Interaction Architecture — Native-first Semantic Architecture.**
  Нативные HTML-контролы приоритетны. Custom Controls допустимы
  при эквивалентной семантике, доступности и поведении.

- **Target Geometry Model — Layered Target Geometry.**
  Content, Visual, Interactive и Focus Geometry независимы.
  Визуальный размер не определяет размер интерактивной цели.

- **Minimum Target Size — Token-aligned Minimum Target Size.**
  Минимальная интерактивная область обычного контрола — 28×28 CSS px.
  Default — 36 px; Large — 44 px.
  Исключения допустимы только при функциональном обосновании
  и соответствии WCAG 2.2 AA.

- **Adaptive Target Geometry — Capability-aware Target Geometry.**
  Размеры учитывают доступное пространство и возможности ввода.
  Large предпочтителен для преимущественно сенсорного взаимодействия.
  Единичное изменение способа ввода не перестраивает интерфейс.
  Наследует адаптивные контракты §12.

- **Target Expansion & Separation — Non-overlapping Target Geometry.**
  Независимые интерактивные цели не пересекаются.
  Расширение Hit Area не перехватывает соседние действия.
  Предпочтительный промежуток компактных контролов — 4 px.
  Focus Ring сохраняет видимость.

- **Pointer Interaction Lifecycle — Cancellation-safe Pointer Interaction.**
  Обычная активация выполняется после завершённого действия.
  Pointer Cancel, отменённый жест и начало прокрутки
  не инициируют предметную команду.
  Исключения наследуют WCAG 2.5.2.

- **Hover & Pressed Interaction — Capability-aware Interaction States.**
  Hover применяется только при поддержке устройством.
  Pressed и Focus независимы.
  Hover-only функциональность запрещена.
  Второстепенные действия имеют постоянную доступную точку входа.

- **Control Availability Model — Semantic Availability Contract.**
  Enabled, Disabled, Read-only, Processing и Unavailable различаются.
  Disabled исключает активацию; Read-only сохраняет чтение.
  Processing блокирует повторную операцию.
  Unavailable наследует Data Integrity.
  Значимые ограничения объясняются без обязательного Hover.

- **Icon-only Controls — Semantic Icon-only Control Contract.**
  Обязательны однозначное назначение, доступное имя,
  корректная роль и полноценная интерактивная область.
  Критические подтверждения используют явные текстовые обозначения.

- **Label & Accessible Name — Role-aligned Accessible Naming.**
  Доступное имя включает видимую метку.
  Placeholder, Tooltip и Description не заменяют Label.
  Контекстные уточнения наследуют Privacy Context.

- **Selection & Toggle Controls — Role-specific Selection Contract.**
  Checkbox — независимый выбор; Radio — взаимоисключающий выбор;
  Switch — бинарная настройка; Toggle Button — состояние действия;
  Segmented Control — локальный выбор; Tabs — связанные области.
  Семантика определяется функцией, а не внешним видом.

- **Composite & Nested Control Interaction — Independent Interaction Zones.**
  Дочернее действие не активирует независимую родительскую команду.
  Некорректное вложение интерактивных HTML-элементов запрещено.
  Data Grid наследует §13.7.

- **Tooltip Interaction — Passive Accessible Tooltip.**
  Tooltip доступен при Hover и Focus, не содержит контролов
  и не получает фокус. Dismissible, Hoverable, Persistent
  согласно WCAG 1.4.13. Не является единственным источником
  обязательной информации.

- **Menu & Popover Interaction — Role-based Floating Interaction.**
  Menu, Select, Combobox, Popover и Tooltip имеют отдельные
  семантические контракты. Focus, Ownership, Dismissal
  и Restoration наследуют §13.2–13.4.

- **Drag & Gesture Interaction — Gesture-independent Functional Access.**
  Drag и сложные жесты имеют функциональные альтернативы.
  Перетаскивание доступно через одиночные pointer-действия
  и клавиатурное управление. Исключения требуют обоснования.

- **Control Feedback & State Stability — Geometry-preserving
  Interaction Feedback.**
  Состояния сохраняют геометрию, идентичность команды и фокус.
  Processing предотвращает повторную активацию.
  Feedback наследует §04, §10 и §13.9.

- **Control Integrity & Privacy — Privacy-safe Control Interaction.**
  Контролы наследуют Data Integrity, Privacy Context
  и Operation Lifecycle. Скрытые значения не раскрываются
  через Accessible Name, Tooltip, идентификаторы или Focus.
  Маска не является предметным значением.

- **Control Quality Contract — Invariant-based Control Validation.**
  Проверяются семантика, Hit Areas, разделение целей,
  Focus Visibility, Pointer Cancellation, доступность без Hover,
  Availability, Accessible Naming, Floating Surfaces,
  альтернативы жестам, стабильность геометрии и Privacy.
  Наследует §13.11.

### 13.6. Forms & Validation Interaction

- **Form Interaction Architecture — Unified Form Interaction Architecture.**
  Общий интерактивный контракт форм независим от предметной
  валидации, хранения и доменных операций.

- **Form Session Model — Presentation-independent Form Session.**
  Session содержит Entity Reference, Baseline, Draft, Validation,
  Operation State и Focus Identity. Изменение представления
  не создаёт новую сессию. См. [Form-backed Cell Editing Lifecycle (§13.7)](#137-data-grid-interaction).

- **Form State Architecture — Multidimensional Form State.**
  Change State, Validation State, Operation State, Availability
  и Field Interaction независимы. Допустимость комбинаций
  определяется предметными контрактами.

- **Form Composition — Structured Form Composition.**
  Context, Field Groups, Supporting Information, Validation
  и Action Area образуют предсказуемую структуру.
  Progressive Disclosure не скрывает обязательную информацию.
  Footer наследует Sticky Budget (§12.10).

- **Field Anatomy — Semantic Field Anatomy.**
  Label, Requirement, Control, Affix / Unit, Description,
  Validation Message и Contextual Action.
  Label обязателен. Ошибки, инструкции и единицы измерения
  программно связаны с контролом.

- **Input Value Lifecycle — Draft-to-Canonical Value Pipeline.**
  Raw Input → Parsed Candidate → Validated Value →
  Canonical Value → Committed Data.
  Промежуточный ввод сохраняется. Пустое значение не равно нулю.
  Неявная потеря точности и предметно значимые исправления запрещены.

- **Validation Interaction Timing — Progressive Contextual Validation.**
  Проверка и отображение ошибок независимы.
  Initial Render не создаёт преждевременных ошибок.
  Blur, Input Completion и Dependency Change актуализируют проверку.
  Submit и Commit выполняют обязательную валидацию (§11.5).

- **Validation Severity & Presentation — Severity-aligned
  Validation Presentation.**
  Error блокирует Commit; Warning сообщает о последствиях;
  Info не ограничивает взаимодействие.
  Подтверждение Warning определяется предметным контрактом.
  Цвет не является единственным индикатором.
  Системные ошибки отделены от ошибок ввода.

- **Validation Scope & Error Navigation — Scope-matched
  Validation & Error Navigation.**
  Field, Group, Form, Domain и Operation используют
  соответствующие области обратной связи.
  Одиночная локальная ошибка направляет фокус к полю.
  Сложные формы используют Error Summary с переходами.
  Исправление не вызывает автоматический перенос фокуса. См. [Contextual Validation Announcements (§13.9)](#139-feedback--accessible-announcements).

- **Dependent & Conditional Fields — Dependency-aware Field Lifecycle.**
  Изменение зависимости инициирует повторную проверку.
  Неактивные поля исключаются из Validation и Commit Payload.
  Безопасные черновые значения могут сохраняться в сессии.
  Неоднозначные замены требуют явного выбора.

- **Dirty State & Baseline — Semantic Baseline Comparison.**
  Dirty определяется значимым отличием Draft от Baseline.
  Возврат исходного значения снимает Dirty State.
  Незавершённый ввод защищён от потери.
  Baseline обновляется после подтверждённой записи
  или согласованного сброса. Внешние изменения не заменяют Draft.

- **Saving Interaction Model — Risk-aligned Saving Interaction.**
  Наследует Hybrid Saving (§03).
  Explicit Save применяется к предметно значимым изменениям.
  Auto-save использует предсказуемый триггер и подтверждённый результат.
  Незавершённая запись не снимает защиту черновика.

- **Submit & Action Eligibility — Validation-on-intent Submit.**
  Submit Eligibility независима от Commit Eligibility.
  Ошибки ввода не блокируют единственную точку полной проверки.
  Processing, Read-only, отсутствие изменений и системные
  ограничения блокируют объективно недоступные команды.

- **Keyboard Form Interaction — Semantic Form Keyboard Contract.**
  Наследует §13.3. Enter учитывает роль контрола, IME
  и активные составные поверхности.
  Textarea сохраняет многострочный ввод.
  Explicit Save регистрируется в Shortcut Registry.
  Физическое сочетание определяется после проверки конфликтов.

- **Asynchronous Validation — Revision-aware Asynchronous Validation.**
  Результат связан с ревизией ввода и зависимого контекста.
  Устаревшие результаты игнорируются.
  Pending не считается успешной проверкой.
  Сбой проверки классифицируется как системная ошибка.

- **Submit & Commit Lifecycle — Commit-aware Submission Pipeline.**
  Intent → Eligibility → Validation → Required Confirmation →
  Processing → Commit → Outcome Resolution → Reconciliation.
  Подтверждение связано с актуальным снимком данных.
  Commit наследует предметные инварианты и §11.

- **Processing Interaction — Operation-scoped Processing.**
  Отправленный снимок фиксируется.
  Повторные и конфликтующие операции блокируются.
  Независимые действия сохраняются в допустимом контексте.
  Новые ревизии Auto-save не изменяют отправленный снимок.

- **Save Outcome & Error Recovery — Outcome-aware Form Recovery.**
  Committed обновляет Baseline.
  Not Committed сохраняет ввод и предоставляет восстановление.
  Unknown требует Outcome Reconciliation перед повторной записью.
  Наследует §11.9.

- **Post-submit Behavior — Intent-based Post-submit Resolution.**
  Save, Save & Close, Create, Create Another и Auto-save
  имеют явные контракты завершения.
  Новая форма получает новую Session Identity.
  Навигационный контекст сохраняется согласно §08.

- **Cancel, Reset & Draft Protection — Intent-separated Form Termination.**
  Cancel и Close наследуют Unified Close Intent (§13.4).
  Reset восстанавливает Baseline без завершения сессии.
  Значимая потеря ввода требует защиты.
  Keep Draft & Leave доступен при надёжном сохранении черновика.

- **Privacy-safe Form Editing — Privacy-aware Form Interaction.**
  Controlled Editing наследует §11.3.
  Маска не является предметным значением.
  Поля, ошибки, описания и объявления наследуют Privacy Context.
  Изменение Privacy Mode не уничтожает черновик.

- **Responsive & Accessible Form Continuity — Context-preserving
  Form Adaptation.**
  Адаптация сохраняет Field Identity, Draft, Validation,
  Operation State и логический фокус.
  Метки, ошибки и Action Area остаются доступными.
  Наследует §12 и §13.2.

- **Form Quality Contract — Invariant-based Form Validation.**
  Проверяются Session Identity, независимость состояний,
  семантика полей, Value Lifecycle, Validation Timing,
  Error Navigation, зависимости, Dirty State, Submit,
  асинхронные проверки, Commit, Recovery, Draft Protection,
  Privacy, адаптация и предметные инварианты.
  Наследует §13.11.

### 13.7. Data Grid Interaction

- **Data Grid Interaction Architecture — Role-based Hybrid
  Data Grid Architecture.**
  Data Grid является визуальным семейством компонентов.
  Semantic Table используется по умолчанию.
  Interactive Grid применяется при необходимости навигации
  между ячейками и реализует полный ролевой контракт.

- **Data Grid Interaction Model — Independent Grid Interaction State.**
  Quick Inspect, Bulk Selection, Keyboard Focus, Hover,
  Editing и Operation State независимы. Наследует §13.1.

- **Row & Cell Interaction Zones — Semantic Row Interaction Zones.**
  Selection, Entity, Data, Link, Editing и Row Actions
  образуют независимые области взаимодействия.
  Row Activation не перехватывает дочерние контролы,
  выделение текста, прокрутку и отменённые жесты.

- **Entity Activation Model — Explicit Entity Activation Contract.**
  Quick Inspect сохраняет Workspace.
  Full Detail открывает самостоятельный контекст сущности.
  Обе команды имеют явные доступные точки входа.
  Double-click является дополнительным способом активации.

- **Row Action Architecture — Contextual Row Action Hierarchy.**
  Основные действия доступны непосредственно.
  Второстепенные группируются в Row Actions Menu.
  Точка входа доступна без Hover.
  Допустимость определяется предметным контрактом.

- **Keyboard Navigation — Role-specific Grid Keyboard Navigation.**
  Semantic Table использует нативную последовательность Tab.
  Interactive Grid использует управляемый фокус,
  Arrow Keys, Home / End и ролевые команды активации.
  Наследует §13.3.

- **Bulk Selection Model — Identity-based Bulk Selection.**
  Выделение хранится по стабильным Entity ID.
  Не является свойством предметных данных.
  Сортировка и изменение представления сохраняют выбор.

- **Selection Scope & Select All — Explicit Selection Scope.**
  Header Checkbox управляет допустимыми записями текущей
  страницы и поддерживает Unchecked / Checked / Mixed.
  Расширение на весь отфильтрованный набор требует
  отдельной команды и достоверного определения целей.

- **Selection Continuity & Invalidation — Context-bounded
  Selection Continuity.**
  Sorting, Pagination и Adaptation сохраняют выделение.
  Query Change согласует выбор с новым допустимым набором.
  Новые записи не включаются автоматически.
  Удалённые цели исключаются. Изменения количества сообщаются.
  Module Change и Restart наследуют §08.

- **Range Selection — Bounded Range Selection.**
  Диапазон определяется текущим порядком записей страницы.
  Sorting, Filtering и Pagination сбрасывают Range Anchor.
  Shift Selection является дополнительным способом выбора.

- **Bulk Action Architecture — Selection-scoped Bulk Actions.**
  Bulk Action Area содержит количество целей, команды
  и Clear Selection. Не перехватывает фокус автоматически.
  Второстепенные действия адаптируются через Overflow.
  Наследует Sticky Budget (§12.10).

- **Bulk Action Eligibility & Safety — Eligibility-aware
  Bulk Operation Contract.**
  Перед операцией проверяются цели, допустимость,
  зависимости и последствия.
  Исключение недоступных записей не выполняется скрытно.
  Подмножество требует предметной допустимости и согласования.
  Финансовые операции наследуют атомарность AGENTS.md.

- **Sorting Interaction — Explicit Sort Interaction.**
  Сортировка имеет доступный контрол и явное направление.
  Single-column Sorting используется по умолчанию.
  Multi-column Sorting допускается по назначению.
  Равные значения имеют детерминированный вторичный порядок.
  Недоступное значение не интерпретируется как ноль.

- **Filtering & Search Interaction — Explicit Query Interaction.**
  Search, Filters и Sort образуют Query Context.
  Активные ограничения видимы, изменяемы и сбрасываемы.
  Простые фильтры применяются непосредственно,
  сложные могут использовать Apply.
  Устаревшие результаты запросов игнорируются.

- **Pagination Interaction — Contextual Pagination.**
  Явная пагинация предпочтительна для журналов.
  Сохраняет Query Context и допустимое выделение.
  Фокус остаётся на доступном контроле пагинации.
  Недоступная страница заменяется ближайшей существующей.

- **Column Interaction & Management — Constraint-aware
  Column Management.**
  Essential Columns защищены от потери обязательного смысла.
  Optional Columns допускают настройку.
  Resize и Reorder имеют альтернативы перетаскиванию.
  Preferred Configuration отделена от Effective Configuration.

- **Inline Editing Policy — Risk-aware Selective Inline Editing.**
  Inline Editing разрешается для предметно допустимых полей.
  Критические изменения выполняются через Structured Editor.
  Доступность редактора не означает допустимость записи.

- **Cell Editing Lifecycle — Form-backed Cell Editing Lifecycle.**
  Read → Edit → Validate → Submit → Processing →
  Outcome → Read / Recovery.
  Редактирование наследует Form Session (§13.6).
  Focus не изменяет значение. Blur не является универсальным Save.

- **Data Mutation & Focus Recovery — Mutation-aware Grid Continuity.**
  Незатронутые состояния сохраняются.
  Focus и Selection следуют за Entity Identity.
  Удаление активной цели использует следующий,
  предыдущий или стабильный контекстный контрол.
  Inspector согласуется с состоянием сущности.

- **Responsive Data Grid Interaction — Presentation-independent
  Grid Interaction.**
  Table, Compact Table и Record View сохраняют Query Context,
  Entity Identity, Selection, Inspector, Draft и логический фокус.
  Аналитические таблицы сохраняют необходимую двумерную структуру.
  Наследует §12.

- **Large Dataset & Virtualization — Progressive Dataset Optimization.**
  Виртуализация применяется после измерения необходимости.
  Не изменяет семантику данных, выбора и операций.
  Обеспечивает логические позиции, доступность записей
  и восстановление фокуса.
  При нарушении доступности используется пагинация.

- **Grid Availability & Failure States — Integrity-aware
  Grid Availability.**
  Loading, Empty, No Matches, Unavailable, Error и Partial
  имеют различные представления и допустимые действия.
  No Matches является результатом запроса.
  Итоги и массовые операции учитывают полноту данных (§11).

- **Data Grid Privacy & Data Access — Privacy-aware Grid Interaction.**
  Privacy Context наследуют ячейки, команды, описания,
  объявления, копирование и экспорт.
  Сортировка, фильтрация, количество и состав результатов
  не должны косвенно раскрывать защищённые сведения.

- **Grid Feedback & Operation State — Scope-matched
  Grid Operation Feedback.**
  Field, Cell, Row, Selection и Dataset определяют
  область Processing и Feedback.
  Блокируются повторные и конфликтующие операции.
  Независимые области сохраняют доступность.
  Неподтверждённые значения не представляются как Committed. См. [Contextual Data Interaction Announcements (§13.9)](#139-feedback--accessible-announcements).

- **Grid Semantics & Assistive Technology — Semantic Grid
  Accessibility Contract.**
  Корректные роли, названия, заголовки, связи, состояния,
  позиции, сортировка, выбор и контекстные команды.
  Accessible Names наследуют Privacy Context.
  Динамические изменения используют §13.9–13.10.

- **Data Grid Quality Contract — Invariant-based Grid Validation.**
  Проверяются ролевые контракты, независимость состояний,
  Entity Identity, Selection Scope, Query, Bulk Safety,
  Editing, Focus Recovery, Adaptation, Virtualization,
  Integrity, Privacy, Operation Feedback и доступность.
  Наследует §13.11.

### 13.8. Chart & Analytical Interaction

- **Chart Interaction Architecture — Progressive Chart Interaction
  Architecture.**
  Три уровня: Informational, Inspectable, Analytical.
  Уровень определяется назначением компонента,
  а не типом графика или библиотекой визуализации.

- **Analytical Interaction State — Independent Analytical
  Interaction State.**
  Hover, Focus, Inspection, Selection, Filter,
  Series Visibility и Viewport независимы.
  Focus и Inspection не применяют фильтры автоматически.

- **Analytical Target Identity — Semantic Analytical Target Identity.**
  Цель определяется Metric, Series, Dimension, Bucket
  и Query Context. Data Revision используется для проверки
  актуальности. Координаты и индексы не являются идентичностью.

- **Analytical Intent Model — Explicit Analytical Intent Model.**
  Inspect, Select, Cross-filter, Drill-down, View Records
  и Compare являются самостоятельными намерениями.
  Поддерживаемые команды определяются назначением графика.

- **Pointer & Touch Interaction — Capability-aware Chart Interaction.**
  Pointer, Touch, Keyboard и Assistive Technology
  обеспечивают эквивалентный функциональный доступ.
  Hover, Drag и сложные жесты не обязательны.
  Наследует Target Geometry и Scroll Ownership.

- **Chart Keyboard Navigation — Role-aware Managed Chart Navigation.**
  Интерактивные графики используют управляемую навигацию
  по смысловой структуре данных.
  Tab управляет входом и выходом, Arrow Keys — перемещением,
  Home / End — границами, Enter / Space — активацией.
  Информационные графики не создают лишних Tab Stops.

- **Inspection & Exact Value Access — Unified Analytical Inspection.**
  Inspection предоставляет идентификацию цели, точное
  доступное значение, единицу измерения, временной тип,
  контекст и существенные ограничения достоверности.
  Доступ не зависит от Hover.

- **Chart Tooltip Architecture — Dual Inspection Presentation.**
  Chart Tooltip является пассивным временным представлением.
  Inspection Detail предоставляет устойчивый контекст.
  Интерактивные команды размещаются в соответствующих
  Popover, Inspector или отдельных контролах.

- **Chart Selection Model — Explicit Analytical Selection.**
  Single Selection используется по умолчанию.
  Multiple Selection допускается при определённой семантике.
  Выбор основан на Semantic Analytical Target Identity,
  имеет явное представление и возможность сброса.

- **Cross-filter Interaction — Intent-based Cross-filter.**
  Inspection и Selection не применяют скрытые ограничения.
  Immediate Cross-filter допустим для явного Filter Control.
  Активный фильтр имеет область действия и способ сброса.

- **Analytical Context Propagation — Scoped Analytical
  Context Propagation.**
  Local, Group и Page определяют область воздействия.
  Компоненты формируют намерения через Analytical Context,
  не изменяя напрямую внутреннее состояние друг друга.
  Циклические обновления исключаются.

- **Drill-down & Source Record Access — Traceable Analytical
  Navigation.**
  Drill-down изменяет детализацию.
  View Records открывает соответствующие исходные записи.
  Сохраняются период, ограничения, смысл метрики,
  временной тип и происхождение данных.

- **Legend & Series Interaction — Role-based Series Visibility.**
  Интерактивная легенда использует доступные контролы.
  Visibility не изменяет скрытно Query или исходные данные.
  No Visible Series отличается от No Data.
  Сопоставление ряда и визуального кодирования стабильно.

- **Comparison Interaction — Explicit Comparison Context.**
  Primary Context и Reference Context определены явно.
  Reference Context изменяется только соответствующим
  намерением. Недопустимое сравнение не создаёт
  фиктивные результаты.

- **Range & Brush Interaction — Accessible Bounded
  Range Interaction.**
  Brush и Drag имеют доступные альтернативы.
  Границы диапазона проверяются.
  Visible Range отделён от Applied Analytical Period.

- **Zoom & Pan Interaction — Contextual Analytical Viewport.**
  Применяются по функциональной необходимости.
  Предусматриваются доступные контролы, границы
  перемещения и Reset View.
  Chart Zoom не заменяет Browser Zoom.

- **Multi-chart Synchronization — Context-compatible
  Analytical Synchronization.**
  Синхронизация разрешается для совместимых измерений.
  Shared Inspection не переносит Keyboard Focus
  и не применяет фильтры автоматически.
  Отсутствующие значения не подменяются соседними.

- **Accessible Alternative Representation — Equivalent
  Analytical Representation.**
  Chart, Data View и Summary наследуют единый контракт.
  Точные данные и эквивалентные действия доступны
  без восприятия графической формы.
  Data View наследует §13.7.

- **Analytical Data Integrity — Integrity-aware
  Analytical Interaction.**
  Availability, Completeness, Provenance и Freshness
  определяют допустимость аналитических действий.
  Недоступные значения не интерпретируются как нули.
  Наследует §11.

- **Temporal Interaction Integrity — Temporal-context-preserving
  Interaction.**
  Inspect, Select, Compare, Cross-filter и Drill-down
  сохраняют различие Actual, Planned и Forecast.
  Прогнозные значения не представляются как подтверждённые
  предметные записи.

- **Analytical Privacy — Sensitivity-aware Analytical Presentation.**
  Privacy Context распространяется на значения, геометрию,
  пропорции, ранжирование, подписи, Tooltip, Data View,
  Summary, Accessible Names и аналитические действия.
  Раскрывающая геометрия заменяется безопасным представлением.
  Наследует Render-level Masking и Scoped Reveal (§11.3).

- **Responsive Analytical Interaction — Presentation-independent
  Analytical Interaction.**
  Адаптация сохраняет Target Identity, Selection, Query,
  Inspection, Series Visibility и логический фокус.
  При необходимости используется эквивалентное представление.
  Наследует §12.

- **Analytical Updates & Focus Recovery — Revision-aware
  Analytical Continuity.**
  Обновления сохраняют допустимые аналитические цели.
  Устаревшие результаты игнорируются.
  Исчезнувшие цели не заменяются автоматически
  соседними фильтрами. Focus Recovery наследует §13.2.

- **Analytical Feedback & Loading — Scope-matched Analytical Feedback.**
  Loading, Processing, Error и Recovery соответствуют
  области воздействия. Независимые компоненты доступны.
  Предыдущие данные сохраняются только с явным контекстом
  и обозначением актуальности. См. [Contextual Data Interaction Announcements (§13.9)](#139-feedback--accessible-announcements).

- **Analytical Motion & Interaction Performance — Performance-first
  Analytical Interaction.**
  Взаимодействие не зависит от анимации.
  Inspection обновляется локально.
  Оптимизация применяется после измерений и сохраняет
  смысл, точность и доступность данных.
  Наследует Functional Motion и Reduced Motion (§10).

- **Chart Semantics & Assistive Technology — Semantic
  Analytical Accessibility Contract.**
  Названия, измерения, ряды, значения, состояния,
  ограничения и команды программно определяемы.
  Декоративная геометрия исключается из избыточной семантики.
  Наследует Privacy Context и §13.9–13.10.

- **Chart & Analytical Quality Contract — Invariant-based
  Analytical Interaction Validation.**
  Проверяются Interaction Levels, State Independence,
  Target Identity, Keyboard Access, Exact Values,
  Selection, Cross-filter, Context Propagation, Traceability,
  Alternative Representation, Integrity, Privacy,
  Adaptation, Focus Recovery, Feedback и Performance.
  Наследует §13.11.

### 13.9. Feedback & Accessible Announcements

- **Feedback Architecture — Coordinated Feedback Architecture.**
  Domain Events определяют результат, Feedback Coordinator —
  правила коммуникации, компоненты — представление.
  Локальная и глобальная обратная связь согласованы.

- **Feedback Event Model — Semantic Feedback Event Model.**
  Event Identity, Operation Identity, Type, Outcome, Scope,
  Severity, Priority, Persistence, Recovery Action,
  Sensitivity и Revision формируют смысловой контракт. См. [Revision-aware Semantic Consistency (§13.10)](#1310-assistive-technology--semantics).

- **Feedback Classification — Multidimensional Feedback Classification.**
  Purpose, Scope, Severity, Priority, Persistence
  и Actionability являются независимыми измерениями.

- **Feedback Channel Architecture — Context-first Feedback Channels.**
  Control, Inline, Surface, Toast, Banner и Dialog
  выбираются согласно контексту и последствиям.
  Dialog применяется при необходимости решения пользователя.

- **Feedback Scope & Escalation — Scope-matched Feedback Escalation.**
  Обратная связь соответствует области воздействия.
  Эскалация допускается при расширении последствий.

- **Operation Feedback Lifecycle — Commit-aware Feedback Lifecycle.**
  Processing, Committed, Not Committed, Unknown
  и Reconciliation имеют самостоятельное представление.
  Success допускается только после подтверждения результата.

- **Feedback Timing & Persistence — Lifecycle-bound Feedback Timing.**
  Наследует Contextual Feedback Timing (§10).
  Существенная информация и обязательные действия
  не зависят от времени жизни временного сообщения.
  Dismissal не означает Resolution.

- **Toast Lifecycle & Timer Ownership — Identity-bound
  Notification Lifecycle.**
  Created → Queued → Visible → Dismissed / Expired / Resolved.
  Таймер принадлежит Notification Instance.
  Устаревшие callback не изменяют другие уведомления.

- **Toast Presentation & Queue — Bounded Notification Stack.**
  Видимый стек ограничен доступным пространством.
  Совместимые Routine Events объединяются или ожидают.
  Существенные ошибки имеют устойчивый канал представления.

- **Feedback Deduplication & Aggregation — Semantic
  Feedback Deduplication.**
  Deduplication основана на идентичности события,
  операции и контексте. Aggregation сохраняет достоверность
  результатов и доступность восстановления.

- **Actionable Feedback & Undo — Operation-bound Feedback Actions.**
  Retry, Undo и View Details привязаны к операции.
  Допустимость проверяется перед выполнением.
  Undo Availability независима от Toast Lifecycle.
  Наследует §11.6 и §11.9.

- **Accessible Announcement Architecture — Coordinated
  Accessible Announcements.**
  Visual Feedback и Accessible Announcements используют
  общий смысловой источник и согласованную семантику.

- **Announcement Priority — Semantic Announcement Priority.**
  Silent, Routine, Important и Urgent определяют
  необходимость и приоритет объявления.
  Assertive применяется только при существенной срочности.

- **Live Region & Semantic Status Model — Role-based
  Live Region Architecture.**
  Status, Alert, Live Region, Busy State и Native Semantics
  применяются согласно функциональному назначению.
  Исключаются конфликтующие и дублирующие объявления.

- **Announcement Queue & Coalescing — Context-aware
  Announcement Scheduling.**
  Устаревшие сообщения заменяемых состояний исключаются.
  Совместимые события объединяются.
  Существенные независимые результаты сохраняются.

- **Announcement Deduplication — Semantic Announcement Deduplication.**
  Accessible Name, Description, Native State и Live Region
  не дублируют одну информацию без функциональной причины.

- **Form & Validation Announcements — Contextual
  Validation Announcements.**
  Ошибки связаны с полями и соответствующим контекстом.
  Submit Feedback наследует Error Navigation (§13.6).
  Асинхронные объявления учитывают Revision.

- **Progress & Loading Announcements — Meaningful
  Progress Announcements.**
  Determinate Progress отражает достоверное выполнение.
  Indeterminate Progress не создаёт фиктивных процентов.
  Объявляются существенные этапы и результаты.

- **Data Grid & Analytical Announcements — Contextual
  Data Interaction Announcements.**
  Объявляются существенные изменения Query, Selection,
  Sorting, Availability и Analytical Context.
  Inspection наследует семантику текущей цели.

- **Feedback & Focus Management — Non-disruptive
  Feedback Focus Policy.**
  Feedback не перехватывает фокус произвольно.
  Удаление активного уведомления наследует Focus Recovery.
  Feedback не перекрывает обязательные области взаимодействия.

- **Feedback & Surface Modality — Active-context Feedback Routing.**
  Feedback доступен внутри соответствующего Interaction Context.
  Фоновые уведомления не нарушают Modal Isolation.
  Критические состояния маршрутизируются в активный контекст.

- **Feedback Privacy — Privacy-aware Feedback & Announcements.**
  Privacy Context применяется до публикации сообщений.
  Активные и ожидающие сообщения повторно проверяются
  при изменении Privacy Mode.
  Scoped Reveal не распространяется автоматически.

- **Feedback Persistence & History — Selective Feedback Persistence.**
  Routine Notifications являются Ephemeral State.
  Нерешённые состояния восстанавливаются из актуального
  состояния операций, данных и Recovery Context.
  Отдельный Notification Center не требуется.

- **Feedback Motion & Reduced Motion — Motion-independent Feedback.**
  Анимация не определяет доступность, смысл,
  продолжительность и жизненный цикл обратной связи.
  Наследует System / Standard / Reduced (§10).

- **Feedback Quality Contract — Invariant-based Feedback Validation.**
  Проверяются Event Integrity, Scope, Commit Awareness,
  Timer Ownership, Queue, Deduplication, Action Eligibility,
  Announcement Priority, Semantic Consistency, Focus,
  Modality, Privacy, Recovery и Reduced Motion.
  Наследует §13.11.

### 13.10. Assistive Technology & Semantics

- **Semantic Architecture — Native-first Semantic Architecture.**
  Native HTML является основой семантики.
  ARIA расширяет нативные возможности при необходимости
  и не заменяет функциональное поведение.

- **Assistive Technology Coverage — Multimodal Assistive
  Technology Support.**
  Screen Reader, Braille Display, Voice Control,
  Switch Access, Screen Magnifier и Keyboard-only
  обеспечивают эквивалентный функциональный доступ.

- **Application Document Semantics — Semantic Application Structure.**
  Документ имеет понятное название, Main Content,
  логическую структуру заголовков и навигационных областей.
  Глобальный Application Role не используется.

- **Landmark Architecture — Role-based Landmark Architecture.**
  Landmarks определяются функциональным назначением.
  Navigation, Banner, Main и Complementary / Region
  согласованы с App Shell и активным контекстом.

- **Heading & Content Hierarchy — Semantic Content Hierarchy.**
  Heading Level определяется структурой содержания.
  Активная страница имеет основной H1.
  Поверхности имеют собственные доступные названия.

- **Accessible Name Architecture — Contextual Accessible Naming.**
  Интерактивные элементы имеют краткие, однозначные
  и контекстно достаточные названия.
  Наследует Privacy Context.

- **Visible Label & Name Consistency — Label-in-name Consistency.**
  Accessible Name содержит видимый Label,
  предпочтительно в начале названия.

- **Accessible Description Architecture — Supplementary
  Semantic Description.**
  Description дополняет Name существенным контекстом.
  Критическая информация не зависит от скрытого описания.

- **Semantic Role & Behavior Consistency — Role-behavior
  Semantic Contract.**
  Role определяется функциональным назначением
  и соответствует фактическому поведению.
  Наследует §13.3 и §13.5.

- **Semantic State & Value Exposure — State-aligned
  Semantic Exposure.**
  Value, Checked, Selected, Pressed, Expanded, Current,
  Disabled, Read-only, Invalid, Required и Busy
  программно отражают актуальное состояние согласно роли.

- **Semantic Relationships — Explicit Semantic Relationships.**
  Label, Description, Error, Trigger, Panel, Header
  и Group имеют действительные программные связи.

- **Semantic Identity & Reference Stability — Stable
  Semantic Reference Architecture.**
  Семантические ссылки устойчивы к обновлениям,
  адаптации и изменению представления.
  DOM ID не заменяет Entity Identity или Focus Identity.
  Чувствительные значения исключаются из идентификаторов.

- **Accessibility Tree Exposure — Context-aware
  Accessibility Exposure.**
  Семантическая доступность соответствует активному контексту.
  Hidden, Blocked и Suspended Surfaces не предоставляют
  недоступных действий. Активный фокус не скрывается
  исключительно через aria-hidden.

- **Decorative & Informational Visual Semantics — Meaning-based
  Visual Semantics.**
  Декоративные элементы исключаются из избыточной семантики.
  Информационные изображения имеют эквивалентное описание.
  Функциональные иконки наследуют название контрола.

- **Semantic Reading & Navigation Order — Logical
  Semantic Reading Order.**
  Reading Order, DOM Order и Keyboard Navigation
  согласованы с логической структурой.
  Наследует §12 и §13.3.

- **Composite Component Semantics — Role-specific
  Composite Semantics.**
  Container, Child Roles, Active Target и State
  соответствуют назначению составного компонента.
  Managed Focus применяется согласно роли.

- **Form & Validation Semantics — Structured Form
  Accessibility Contract.**
  Form, Field Group, Label, Value, Required,
  Description, Validation и Error Relationship
  образуют единый семантический контракт.
  Наследует §13.6 и §13.9.

- **Data Grid & Table Semantics — Role-aware Tabular Semantics.**
  Native Table используется для табличного чтения.
  Interactive Grid применяется по функциональной необходимости.
  Headers, Sorting, Selection и Record Context
  программно определяемы. Наследует §13.7.

- **Analytical & Numeric Semantics — Contextual
  Analytical Value Semantics.**
  Значение, знак, единица измерения, период,
  временной тип и ограничения достоверности
  доступны независимо от визуального представления.
  Наследует §13.8.

- **Surface & Modality Semantics — Modality-aligned
  Surface Semantics.**
  Semantic Modality соответствует Interaction Modality.
  Изоляция, Focus Containment и семантические роли
  изменяются согласованно. Наследует §13.4.

- **Dynamic Semantic Consistency — Revision-aware
  Semantic Consistency.**
  Visual State, Semantic State и Feedback
  представляют согласованную актуальную версию данных.
  Устаревшие состояния и ссылки исключаются.

- **Semantic Data Integrity — Integrity-aware
  Semantic Representation.**
  Availability, Completeness, Provenance и Freshness
  сохраняются в доступном представлении.
  Недоступные значения не подменяются нулями.
  Наследует §11.1.

- **Semantic Privacy & Protected Content — Privacy-safe
  Semantic Representation.**
  Privacy Context применяется к Name, Description,
  Value, Relationships, Announcements и DOM Content.
  Защищённые значения не остаются в DOM
  или Accessibility Tree после маскирования.
  Наследует §11.3.

- **User Accessibility Preferences — System-aware
  Accessibility Preferences.**
  Browser Zoom, Text Resize, Text Spacing, Forced Colors,
  System Contrast и Reduced Motion поддерживаются
  без потери функциональности.

- **Language & Localization Semantics — Language-aware
  Semantic Presentation.**
  Язык документа и содержательных фрагментов
  программно определяем. Labels, Errors, Announcements
  и значения согласованы с языковым контекстом.

- **Semantic Component Architecture — Layered
  Semantic Responsibility.**
  Tokens обеспечивают визуальную доступность;
  Primitives — базовую семантику;
  Composites — Relationships и Keyboard Model;
  Domain — Meaning, Integrity и Privacy;
  Screens — Structure и Reading Order.

- **Semantic Implementation Governance — Contract-based
  Semantic Governance.**
  Переиспользуемые компоненты имеют обязательные
  семантические контракты. Изменения Role, State,
  Relationships и Keyboard Behavior требуют проверки.

- **Assistive Technology & Semantic Quality Contract —
  Invariant-based Semantic Validation.**
  Проверяются Native Semantics, Functional Access,
  Document Structure, Naming, Roles, States, Relationships,
  Reading Order, Modality, Dynamic Consistency,
  Data Integrity, Privacy и System Preferences.
  Наследует §13.11.

### 13.11. Interaction & Accessibility Quality Gate

Общая Traceability и Regression Governance — см. [§14.12](#1412-navigation--state-management-quality-gate).

- **Quality Gate Architecture — Multilayer Interaction
  & Accessibility Validation.**
  Structural, Component, Integration, Scenario
  и Assistive Technology Validation образуют единый Gate.
  Наследует Accessibility, Integrity и Responsive Quality Gates.

- **Requirements Traceability — Traceable Interaction Validation.**
  Design Contract → Invariant → Test Scenario →
  Expected Outcome → Validation Evidence.
  Каждый обязательный контракт имеет проверяемое покрытие.

- **Accessibility Compliance Model — Standards-plus-contract
  Compliance.**
  WCAG 2.2 AA и обязательные внутренние контракты
  являются независимыми требованиями приёмки.
  Automated Accessibility Testing не подтверждает
  полное соответствие стандарту самостоятельно.

- **Validation Domain Architecture — Unified Interaction
  Invariant Registry.**
  Инварианты §13.1–13.10 объединяются в логический реестр
  с устойчивой идентичностью, источником, областью,
  обязательностью и методом проверки.
  Составной идентификатор объединяет номер подраздела и локальный ID,
  например `13.2:F01` и `13.6:F01`. Локальные ID сохраняются.

- **Validation Ownership — Layer-aligned Validation Ownership.**
  Ответственность распределяется между Tokens, Primitives,
  Composites, Domain, Screens и Application.
  Интеграционные сценарии проверяют взаимодействие слоёв.

- **Structural & Component Validation — Contract-based
  Component Validation.**
  Проверяются Identity, Role, Name, State, Relationships,
  Keyboard, Geometry, Focus, Availability, Privacy
  и Adaptation согласно контракту компонента.

- **Interaction State Coverage — Risk-based
  Interaction State Matrix.**
  Проверяются базовые состояния, допустимые сочетания
  и рискованные конфликты без полного перебора комбинаций.

- **Input Method Coverage — Equivalent Input Path Validation.**
  Pointer, Keyboard, Touch и Assistive Technology
  обеспечивают эквивалентный функциональный результат,
  валидацию, подтверждение и восстановление.

- **Focus Management Validation — Lifecycle-based
  Focus Validation.**
  Проверяется Capture → Resolve → Activate →
  Maintain → Restore, включая Mutation Recovery,
  Suspend & Resume и Presentation Changes.

- **Keyboard & Shortcut Validation — Semantic
  Keyboard Contract Validation.**
  Проверяются Sequential Navigation, Composite Navigation,
  Activation, Escape, Shortcut Scope, IME, Key Repeat,
  Bypass Navigation и реальные платформенные конфликты.

- **Surface & Modality Validation — Interaction
  Stack Scenario Validation.**
  Проверяются Surface Compatibility, Active Context,
  Focus Containment, Background Isolation, Close Intent,
  Dirty-state Protection и Presentation Transitions.

- **Form & Operation Validation — Transactional
  Interaction Scenario Validation.**
  Проверяются Form Session, Validation, Submit Eligibility,
  Atomic Commit, Duplicate Prevention, Draft Recovery,
  Unknown Outcome и Reconciliation.

- **Data Grid & Analytical Validation — Data
  Interaction Scenario Validation.**
  Проверяются Inspection, Selection, Query, Sorting,
  Pagination, Bulk Operations, Cross-filter, Drill-down,
  Accessible Alternatives и Context Continuity.

- **Feedback & Announcement Validation — Event-lifecycle
  Feedback Validation.**
  Проверяются Event Identity, Commit Awareness,
  Timer Ownership, Deduplication, Announcement Priority,
  Undo Availability, Modality, Privacy и Reduced Motion.

- **Semantic & Accessibility Tree Validation —
  Semantic Contract Inspection.**
  Проверяются Name, Role, State, Value, Relationships,
  Reading Order, Landmarks, Modality и фактическая
  доступность предусмотренных действий.

- **Assistive Technology Test Matrix — Tiered
  Assistive Technology Validation.**
  Primary: macOS Safari / VoiceOver;
  macOS Chromium / Keyboard / VoiceOver / PWA.
  Compatibility: Windows Firefox / Chromium / NVDA.
  Additional: Voice Control, Switch Access,
  Magnification и другие применимые AT.
  Непроверенные комбинации фиксируются явно.

- **Responsive Interaction Coverage — Cross-context
  Interaction Validation.**
  Наследует §12.11. Проверяются Standard, Compact,
  Reflow и переходы между ними во время взаимодействия.
  Focus, Session, Draft, Selection, Query и Modality
  сохраняются согласно соответствующим контрактам.

- **Accessibility Preference Validation — System
  Preference Compatibility Validation.**
  Проверяются Reduced Motion, Forced Colors, System Contrast,
  Browser Zoom, Text Resize, Text Spacing и Keyboard-only.

- **Privacy & Integrity Validation — Cross-representation
  Privacy & Integrity Validation.**
  Проверяются Visual Content, DOM, Accessibility Tree,
  Announcements, Tooltips, Charts, Clipboard Actions
  и другие пользовательские представления.
  Наследует §11.1–11.3.

- **Asynchronous & Failure Validation — Deterministic
  Failure & Race-condition Validation.**
  Задержки, устаревшие ответы, повторные команды,
  ошибки записи, Unknown Outcome и Storage Failure
  воспроизводятся контролируемо.

- **Performance & Interaction Stability — Measured
  Interaction Stability Validation.**
  Измеряются Interaction Latency, Focus Activation,
  Render Stability, Grid / Analytical Update Cost
  и Announcement Frequency.
  Performance Budgets определяются после Baseline Measurement.

- **Test Data Architecture — Synthetic Interaction Stress Matrix.**
  Используются Empty, Typical, Large, Extreme,
  Incomplete, Protected, Conflicting и Failure datasets.
  Реальные персональные данные исключаются.

- **Validation Tooling Architecture — Existing-stack
  Validation Architecture.**
  Node Test Runner, fake-indexeddb, Playwright,
  axe-core, Browser DevTools и Assistive Technology.
  Правила запуска проверок наследуются из AGENTS.md.

- **Automated & Manual Validation Boundary —
  Complementary Validation Strategy.**
  Воспроизводимые инварианты автоматизируются.
  Semantic Quality, AT Behavior и Contextual Usability
  дополнительно проверяются вручную.

- **End-to-end Critical Scenario Coverage — Risk-based
  Critical Workflow Validation.**
  Обязательное ядро включает Shell Navigation,
  Create / Edit / Delete, Draft Recovery, Suspend & Resume,
  Bulk Operations, Analytical Navigation, Responsive Adaptation,
  Privacy Reveal, Failed Save, Unknown Outcome,
  AT Workflow, Nested Modality, Reduced Motion
  и Storage Recovery.

- **Defect Classification — Impact-based
  Accessibility Defect Classification.**
  P0–P3 определяются последствиями нарушения.
  Нарушение обязательного контракта не понижается
  из-за сложности устранения.

- **Acceptance Criteria & Gate Status —
  Contract-based Acceptance Gate.**
  Passed — обязательные контракты подтверждены.
  Conditional — допустимые отклонения согласованы.
  Failed — обязательный контракт нарушен,
  необходимое доказательство отсутствует
  или допустимое отклонение не согласовано.

- **Exception & Remediation Governance — Controlled
  Quality Exception Policy.**
  Исключения имеют область, причину, последствия,
  альтернативу, условие устранения и согласование.
  Обязательные Accessibility, Integrity, Privacy
  и Critical Functionality Contracts не отменяются.

- **Validation Evidence & Reporting — Evidence-based
  Quality Reporting.**
  Фиксируются версия, область проверки, платформа,
  контракты, результаты, дефекты, исключения
  и отсутствующие доказательства.
  Процент успешных тестов не определяет Gate Status.

- **Regression & Release Governance — Continuous
  Interaction Quality Governance.**
  Change → Impact Analysis → Targeted Validation →
  Regression Validation → Quality Gate → Acceptance.
  Полная приёмка проводится на соответствующем
  релизном этапе. Повседневные проверки — согласно AGENTS.md.

## 14. Navigation & State Management

См. [§15.6](#156-analytical-context--comparison-model), [§15.10](#1510-analytical-interaction--exploration), [§15.11](#1511-analytical-performance--resource-management).

### 14.1. Navigation Principles & Architecture

См. [State Ownership Registry и Functional State Domains (§14.2)](#142-state-architecture--ownership). См. [Federated Route Registry и Stable Logical Route Identity (§14.3)](#143-routing--entity-navigation). Этапы Navigation Lifecycle — см. [§14.4](#144-navigation-history--transactions).

- **Navigation Architecture — Coordinated Modular Navigation.**
  Единая навигационная координация; предметные модули
  предоставляют декларативные контракты маршрутов,
  контекстов, доступности и ограничений.

- **Navigation Philosophy — Intent-driven Navigation.**
  Все источники переходов используют единый Navigation Intent.
  Источник влияет на контекст и восстановление,
  но не позволяет обходить обязательные проверки.
  Наследует Unified Intent Model (§13).

- **Navigation Responsibility — Layered Navigation Responsibility.**
  Navigation Coordinator разрешает и координирует переходы.
  Module Contracts определяют предметные контексты;
  Domain Services проверяют сущности;
  State Owners управляют принадлежащим им состоянием;
  Surface Coordinator управляет поверхностями;
  App Shell представляет активный контекст;
  Platform / History Adapters обеспечивают интеграцию с платформой.

- **Navigation Hierarchy — Semantic Navigation Hierarchy.**
  L1 — Module; L2 — Page; L3 — Subpage.
  Entity Context не является обязательным L4.
  Иерархия независима от структуры URL, компонентов и Shell.
  Наследует §08.

- **Navigation Boundary — Semantic Context Boundary.**
  Navigation изменяет логический рабочий контекст.
  View State, Interaction State, Surface Session,
  Preferences и Responsive Presentation не являются
  самостоятельными навигационными переходами по умолчанию.

- **Navigation Identity — Presentation-independent Navigation Identity.**
  Идентичность контекста сохраняется при Resize, Zoom,
  изменении Shell и представления поверхностей.
  Адаптация не создаёт Navigation History Entry.
  Наследует §12–13.

- **Navigation Context Model — Layered Semantic Context.**
  Destination, Entity, Scope, Origin и Transfer Context
  логически связаны, но имеют независимое владение.
  Navigation Context не содержит полный снимок Workspace
  или копии канонических предметных данных.

- **Navigation Lifecycle — Explicit Navigation Lifecycle.**
  Intent → Resolve → Validate → Coordinate → Commit →
  Activate → Reconcile → Complete.
  До Commit исходный контекст остаётся каноническим.
  Отмена сохраняет рабочую сессию.
  Ошибка после Commit обрабатывается отдельно.
  Устаревшие намерения не активируются.
  Завершение не зависит от анимации и фоновых загрузок.

- **Navigation Determinism — Deterministic Context Resolution.**
  Одинаковые намерения, входные данные и состояние
  дают одинаковый результат разрешения.
  Конфликты разрешаются явной политикой приоритетов.

- **Navigation Authority — Unified Navigation Authority.**
  Изменение канонического Navigation Context проходит
  через единый логический контракт записи.
  Независимое изменение маршрута компонентами запрещено.
  Единый физический Store не требуется.

- **Navigation & Surface Independence — Coordinated Lifecycle Independence.**
  Navigation и Surface Sessions имеют независимые lifecycle.
  Пересечения координируются через Surface Coordinator,
  Unified Close Intent, Suspend & Resume и
  Single-decision Exit Protection (§13.4).

- **Navigation Modularity — Declarative Module Integration.**
  Модуль предоставляет Identity, Navigation Definitions,
  Metadata, Entity Resolution, Availability,
  Domain Constraints и Integration Points.
  Навигационное ядро не содержит предметную бизнес-логику.

- **Navigation Availability — Capability-aware Navigation.**
  Available / Pending / Restricted / Unavailable / Invalid.
  Недоступность не является доказательством отсутствия.
  Наследует Data Integrity и Capability-based Degraded Modes (§11).

- **Navigation Platform Independence — Platform-adapted Navigation.**
  Browser и Installed PWA используют единые логические
  контракты с учётом возможностей платформы.
  Внешнее завершение приложения наследует Recovery Contracts.

- **Navigation Privacy — Privacy-safe Navigation.**
  URL, History, Page Title, Breadcrumbs, Metadata
  и Diagnostics наследуют Privacy Context.
  Чувствительные значения не включаются в URL и History.
  Temporary Reveal не переносится через навигационные метаданные.
  Наследует §11.2–11.3.

- **Navigation Integrity — Integrity-preserving Navigation.**
  Навигация не изменяет предметные данные неявно.
  Navigation History не является Domain History.
  Back / Forward не выполняют предметные Undo / Redo.
  Предметные операции используют отдельный Operation Contract.

- **Navigation Invariants — Unified Navigation Invariant Contract.**
  NAV-01 — единый канонический активный контекст;
  NAV-02 — единая граница записи;
  NAV-03 — обязательные проверки всех переходов;
  NAV-04 — детерминированное разрешение;
  NAV-05 — независимость идентичности от представления;
  NAV-06 — отсутствие неявных предметных изменений;
  NAV-07 — защита черновиков и операций;
  NAV-08 — отсутствие повторных подтверждений;
  NAV-09 — независимость предметных модулей;
  NAV-10 — явная доступность и актуальность;
  NAV-11 — Privacy & Integrity;
  NAV-12 — исключение устаревших намерений;
  NAV-13 — согласованность контекста и представления;
  NAV-14 — эквивалентность способов навигации;
  NAV-15 — независимость от анимации.

- **Navigation Architecture Quality Contract —
  Invariant-based Navigation Architecture Validation.**
  Проверяются Authority, Intent, Determinism, Lifecycle,
  Modularity, Presentation, Coordination, Availability,
  Platform, Integrity, Privacy и Accessibility.
  Наследует Navigation & State Management Quality Gate (§14.12).

### 14.2. State Architecture & Ownership

См. [Command State Ownership (§14.11)](#1411-command-palette--command-architecture).

См. [Derived Index Ownership (§14.10)](#1410-global-search--index-architecture).

См. [Relationship & Shared Scope Ownership (§14.9)](#149-navigation-context--cross-module-transitions).

См. [Scope-aware Revision Model (§14.8)](#148-state-synchronization--concurrency).

См. [Multidimensional Validation (§14.7)](#147-state-restoration--invalidation).

См. [Owner-managed Suspended Sessions (§14.5)](#145-navigation-guards--surface-coordination). См. [Persistence Contract, Durability и Session Lifecycle (§14.6)](#146-state-persistence--session-lifecycle).

См. [Federated Route Registry и Stable Logical Route Identity (§14.3)](#143-routing--entity-navigation). Независимые жизненные циклы History и Restoration State — см. [§14.4](#144-navigation-history--transactions).

- **State Architecture — Federated State Ownership.**
  Состояние распределяется между логическими владельцами
  согласно назначению, области действия и lifecycle.
  Единый физический Store не требуется.

- **State Classification — Multidimensional State Classification.**
  Независимые измерения: Purpose, Authority, Ownership,
  Lifetime, Sensitivity, Validity.
  Чувствительность и актуальность наследуют §11.

- **State Domain Architecture — Functional State Domains.**
  Domain, Navigation, View, Surface Session, Draft,
  Operation, Interaction, Preference, Environment,
  Privacy, Derived и Resource State.
  Функциональные области не определяют количество Stores.

- **Canonical State Authority — Single Logical Source of Truth.**
  Каждый канонический факт имеет один авторитетный источник.
  Производные представления не создают независимую
  предметную авторитетность.

- **State Ownership Model — Scope-aligned State Ownership.**
  Application / Module / Context / Session / Component.
  Состояние принадлежит наиболее узкой стабильной области,
  обеспечивающей его lifecycle и обязательные гарантии.

- **State Access & Mutation — Owner-mediated State Mutation.**
  Чтение осуществляется через разрешённые контракты.
  Изменения проходят через соответствующего владельца.
  Прямая запись во внутреннее состояние другого владельца
  запрещена.

- **Domain State Ownership — Domain-owned Canonical State.**
  Предметный модуль владеет своими каноническими данными
  и бизнес-инвариантами.
  Межмодульный доступ использует публичные контракты,
  типизированные ссылки и контролируемые проекции.

- **Navigation & View State — Route–View State Separation.**
  Navigation State определяет логический рабочий контекст.
  View State определяет конфигурацию его представления.
  Участие View State в History регулируется §14.3–14.4.

- **Surface Session Ownership — Session-owned Surface State.**
  Идентичность и lifecycle поверхности независимы
  от компонента и эффективного представления.
  Наследует §12–13.

- **Draft State Architecture — Independent Draft Workspace.**
  Черновик отделён от подтверждённых предметных данных.
  Содержит исходную ссылку, базовую ревизию и изменения.
  Dirty State определяется семантическими изменениями
  и состоянием подтверждённого сохранения.

- **Operation State Architecture — Operation-owned Lifecycle State.**
  Операция владеет идентичностью, контекстом, lifecycle
  и результатом независимо от монтирования UI.
  Неопределённый результат требует Outcome Reconciliation.

- **Interaction State — Local-first Interaction Ownership.**
  Временное взаимодействие остаётся локальным,
  пока более широкая область не требуется для согласованности,
  восстановления или доступности.
  Наследует Focus и Modality Contracts (§13).

- **Configuration State — Preferred–Effective Configuration Separation.**
  Preference State, Environment State и Effective Configuration
  разделены. Адаптация не перезаписывает предпочтения.
  Effective Configuration вычисляется согласно §12.

- **Privacy State Ownership — Central Privacy Authority.**
  Global Privacy Mode имеет системного владельца.
  Sensitivity принадлежит предметному владельцу.
  Effective Masking является производным состоянием.
  Scoped Reveal ограничен контекстом и сроком действия.
  Наследует §11.2–11.3.

- **Derived State Architecture — Controlled Derived State.**
  Производные значения вычисляются из объявленных источников.
  Допускаются memoization, cache и materialized projections
  при соблюдении контрактов актуальности и инвалидации.

- **State Representation — Canonical, Derived & Replica Separation.**
  Canonical State авторитетен.
  Derived State вычисляется из источников.
  Replica State является контролируемой копией или проекцией.
  Derived и Replica State не имеют независимой авторитетности.
  Draft State представляет незавершённое намерение изменения.

- **Resource State — Explicit Resource Lifecycle.**
  Uninitialized / Loading / Ready / Refreshing /
  Failed / Unavailable.
  Empty является подтверждённым результатом Ready.
  Lifecycle ресурса отделён от характеристик Data Integrity.

- **State Dependency Direction — Unidirectional State Dependency.**
  Intent → Owner → Canonical State → Read / Derived Projection.
  Запрещены циклические зависимости между владельцами
  и обратная запись производных значений в источник.

- **State Identity & References — Stable Typed State References.**
  Ссылки используют Module Namespace, Entity Type
  и Stable Identity.
  Названия, индексы, DOM References и копии сущностей
  не являются канонической идентичностью.

- **State Versioning — Revision-aware State Contracts.**
  Schema Version, Data Revision и Session / Intent Generation
  имеют независимое назначение.
  Версионирование применяется в границах, требующих
  проверки совместимости и актуальности.

- **State Isolation — Domain & Context Isolation.**
  Независимые модули, сущности, контексты и сессии
  не наследуют состояние друг друга неявно.
  Общие данные доступны через разрешённые контракты.

- **State Lifecycle Ownership — Explicit Lifecycle Responsibility.**
  Владелец отвечает за Initialize, Activate, Maintain,
  Suspend, Reconcile, Release и Dispose / Retain
  согласно назначению состояния.
  Lifecycle не определяется монтированием компонентов.

- **State Persistence Boundary — Ownership–Persistence Separation.**
  Логическое владение независимо от физического хранения.
  Persistence Adapters обеспечивают разрешённую сериализацию,
  валидацию и восстановление.
  Политика сохранения определяется §14.6.

- **State Consistency — Boundary-aligned State Consistency.**
  Каждая область обеспечивает собственные гарантии
  согласованности и явные границы reconciliation.
  Глобальная атомарность всех областей не требуется.
  Устаревшие значения не представляются как актуальные.

- **State Ownership Registry — Traceable State Ownership Registry.**
  Значимые классы состояния определяют Identity, Domain,
  Owner, Authority, Read / Write Contracts, Dependencies,
  Lifetime, Sensitivity и Invalidation.
  Отдельный Runtime Registry не требуется.
  Тривиальное состояние наследует общие контракты.

- **State Architecture Quality Contract —
  Invariant-based State Ownership Validation.**
  STA-01 — единый канонический источник;
  STA-02 — определённый владелец;
  STA-03 — owner-mediated mutation;
  STA-04 — отсутствие независимой derived authority;
  STA-05 — Route–View separation;
  STA-06 — Draft–Domain separation;
  STA-07 — независимый Operation Lifecycle;
  STA-08 — presentation-independent Surface Session;
  STA-09 — Preferred–Effective separation;
  STA-10 — отсутствие прямой межмодульной записи;
  STA-11 — стабильная идентичность ссылок;
  STA-12 — проверка актуальности;
  STA-13 — наследование чувствительности;
  STA-14 — Ownership–Persistence separation;
  STA-15 — сохранение защищённого состояния;
  STA-16 — отсутствие циклических зависимостей;
  STA-17 — Resource Failure не является Empty State;
  STA-18 — изоляция независимых контекстов.
  Наследует §11–13 и Quality Gate (§14.12).

### 14.3. Routing & Entity Navigation

См. [Navigation Commands, Transactions, Guards (§14.11)](#1411-command-palette--command-architecture).

См. [Result Resolution, History, Guards (§14.10)](#1410-global-search--index-architecture).

См. [Typed Cross-module References (§14.9)](#149-navigation-context--cross-module-transitions).

См. [Entity и Scope Reconciliation (§14.7)](#147-state-restoration--invalidation).

History Eligibility, Mutation Policy и Commit Boundary — см. [§14.4](#144-navigation-history--transactions).

- **Routing Architecture — Federated Route Registry.**
  Модули декларативно предоставляют маршруты.
  Единый логический реестр обеспечивает их разрешение,
  валидацию и согласованность.

- **Canonical Route Model — Semantic Canonical Route.**
  Route Identity, Module Namespace, Destination,
  Entity Reference и обязательные Scope Parameters.
  URL сериализует адресуемую часть маршрута,
  но не полный Navigation Context.

- **Route Identity — Stable Logical Route Identity.**
  Идентичность маршрута независима от URL,
  локализованного названия и представления.

- **Route Taxonomy — Functional Route Classification.**
  Application, Module, Workspace, Scoped и Entity Routes.
  Классы определяют назначение, а не глубину адресации.

- **Route Namespace — Module-scoped Route Namespace.**
  Стабильные пространства имён модулей;
  уникальность Route Identity;
  отдельная область системных маршрутов.

- **Route Registration — Declarative Route Contract.**
  Identity, Owner, Class, Address Definition,
  Required Parameters, Context Resolver, Availability,
  Entity Resolver, Metadata и Fallback Policy.
  Предметная логика принадлежит Domain Owner.

- **Route Addressing Strategy — Semantic Addressing.**
  Адрес содержит устойчивую идентичность назначения
  и необходимые разрешённые параметры.
  Временное состояние интерфейса хранится отдельно.

- **Route Serialization — Canonical Address Serialization.**
  Детерминированная сериализация, однозначный разбор,
  нормализация и валидация параметров.
  Канонизация не создаёт лишний пользовательский переход.

- **Route Parameter Architecture — Semantic Parameter Separation.**
  Identity, Scope, Addressable View, Transfer,
  Presentation, Interaction и Sensitive Parameters.
  URL содержит только явно разрешённые параметры.
  Addressability не определяет History Eligibility.

- **Entity Identity — Stable Entity Addressability.**
  Стабильная типизированная идентичность сущности.
  Переименование и изменение данных не меняют Identity.
  Удалённая идентичность не присваивается другой сущности.

- **Entity Context Resolution — Domain-mediated Entity Resolution.**
  Сущность разрешается через публичный контракт
  предметного владельца.
  Navigation Coordinator получает необходимые метаданные,
  а не независимую копию предметных данных.

- **Scoped Entity Navigation — Scope-aware Entity Resolution.**
  Разрешение учитывает идентичность рабочего контекста.
  Совместимость Scope и Entity Reference проверяется
  предметным владельцем.

- **Entity Presentation — Semantic Entity Destination.**
  Quick Inspect использует Surface Session.
  Full Detail использует адресуемый рабочий контекст.
  Идентичность сущности независима от представления.
  Responsive adaptation не изменяет назначение.

- **Entity Navigation Intent — Purpose-aware Entity Navigation.**
  Inspect / Open / Edit / Locate / Follow Reference.
  Намерения не требуют отдельных URL.
  Edit наследует Operation и Draft Contracts.

- **Direct Navigation — Context-independent Deep Linking.**
  Прямое открытие не зависит от предыдущего контекста.
  Явное назначение имеет приоритет над сохранённым.
  Инициализация данных учитывается через Pending.

- **Route Resolution Lifecycle — Staged Route Resolution.**
  Parse → Match → Normalize → Validate → Resolve Scope →
  Resolve Entity → Check Availability → Produce Destination.
  Resolution не является Navigation Commit.
  Актуальность проверяется перед фиксацией при необходимости.

- **Route Availability — Explicit Route Resolution Outcomes.**
  Resolved / Pending / Restricted / Unavailable /
  Unknown Route / Invalid Parameters / Scope Mismatch /
  Entity Not Found.
  Недоступность не интерпретируется как отсутствие.

- **Invalid Route Recovery — Contextual Route Recovery.**
  Причина недоступности объясняется явно.
  Предоставляются контекстные действия восстановления.
  Автоматическая канонизация не скрывает значимые ошибки.

- **Deleted & Changed Entity Navigation —
  Identity-preserving Entity Reconciliation.**
  Изменения данных сохраняют идентичность.
  Изменение Scope требует повторного разрешения.
  Подтверждённое удаление инвалидирует назначение.
  Защищённые Draft и Operation State не уничтожаются неявно.

- **Default Destination Policy — Explicit Entry Resolution.**
  Open Module, Open Module Default, Resume Workspace,
  Open Explicit Destination и Launch Application
  имеют независимую семантику.
  Приоритеты восстановления определяются §14.7.

- **Route Aliases & Evolution — Compatibility-aware Route Evolution.**
  Допускаются явные совместимые преобразования адресов.
  Запрещены циклические aliases, неоднозначное разрешение
  и подмена идентичности назначения.

- **Route Privacy — Privacy-filtered Addressability.**
  URL не является приватным хранилищем.
  Чувствительные значения исключаются до сериализации.
  Адресуемость идентификаторов учитывает их чувствительность.
  Privacy Mode не гарантирует удаление ранее раскрытых адресов.

- **Local PWA Routing Strategy — Transport-independent Routing.**
  Логическая маршрутизация независима от Path / Hash
  и особенностей платформенного транспорта.
  Конкретный механизм определяется при реализации.

- **Offline & Bootstrap Resolution — Bootstrap-aware Local Routing.**
  App Shell, Route Registry, Storage Readiness
  и Domain Availability проверяются независимо.
  Offline не означает недоступность локальных данных
  и не гарантирует готовность App Shell.

- **Route Metadata & Navigation Projection —
  Registry-derived Navigation Metadata.**
  Rail, Sidebar, Topbar, Breadcrumbs, Search, Commands
  и Accessible Titles используют согласованные метаданные.
  Active Navigation вычисляется из committed context.

- **Route Accessibility — Semantic Destination Accessibility.**
  Самостоятельное назначение имеет доступное название,
  семантическое активное состояние, Focus Context
  и корректное объявление значимого перехода.
  Наследует §13.

- **Route Contract Validation — Declarative Route Validation.**
  Проверяются Identity, Namespace, Address Determinism,
  Serialization Round-trip, Parameters, Resolvers,
  Aliases, Fallbacks, Privacy и Metadata Consistency.

- **Routing Quality Contract — Invariant-based Routing Validation.**
  RTE-01 — стабильная Route Identity;
  RTE-02 — уникальность идентичности;
  RTE-03 — однозначное разрешение адреса;
  RTE-04 — сохранение семантики при сериализации;
  RTE-05 — Privacy-safe адресация;
  RTE-06 — Domain-mediated Entity Resolution;
  RTE-07 — совместимость Scope и Entity;
  RTE-08 — независимость от представления;
  RTE-09 — независимость Direct Navigation;
  RTE-10 — Pending / Unavailable ≠ Not Found;
  RTE-11 — отсутствие подмены удалённых сущностей;
  RTE-12 — Resolution не обходит Commit;
  RTE-13 — явная политика восстановления;
  RTE-14 — семантическая совместимость aliases;
  RTE-15 — независимость от транспорта;
  RTE-16 — согласованность метаданных;
  RTE-17 — семантическая доступность;
  RTE-18 — сохранение защищённого состояния.
  Наследует NAV, STA и Quality Gate (§14.12).

### 14.4. Navigation History & Transactions

См. [Navigation Commands, Transactions, Guards (§14.11)](#1411-command-palette--command-architecture).

См. [Result Resolution, History, Guards (§14.10)](#1410-global-search--index-architecture).

См. [Return–Back Separation (§14.9)](#149-navigation-context--cross-module-transitions).

См. [Purpose-aware Result Arbitration (§14.8)](#148-state-synchronization--concurrency).

См. [Committed-context Recovery (§14.7)](#147-state-restoration--invalidation).

Reference-based History не заменяет Persistence (см. [§14.6](#146-state-persistence--session-lifecycle)).

Порядок выполнения Coordinate Phase (см. [§14.5](#145-navigation-guards--surface-coordination)).

- **History Architecture — Coordinated Semantic History.**
  Navigation Coordinator и History Adapter обеспечивают
  согласованность логической и платформенной истории.
  Независимый конкурирующий стек не создаётся.

- **History Semantics — Committed Navigation History.**
  History отражает значимые состоявшиеся переходы.
  Не является Domain History, Undo / Redo,
  журналом взаимодействий или хранилищем черновиков.

- **History Entry Model — Semantic Reference Entry.**
  Entry Identity, Route Reference, Scope / Entity Reference,
  Allowed Parameters, Restoration Reference
  и Compatibility Metadata.
  Полные снимки предметного состояния исключены.

- **History Entry Identity — Independent Entry Identity.**
  Идентичность посещения независима от Route Identity.
  Повторное посещение допускает отдельную запись;
  эквивалентная активация текущего контекста — no-op.

- **History Eligibility — Semantic History Eligibility.**
  Значимые изменения адресуемого контекста создают записи.
  View State, Surface Sessions, Interaction State
  и Responsive Adaptation исключены по умолчанию.
  Исключения определяются Route Contract.

- **History Mutation Policy — Explicit History Mutation.**
  Push — новое значимое назначение.
  Replace — канонизация и допустимая коррекция записи.
  Traverse — переход между существующими записями.
  Preserve — отсутствие изменения истории.

- **History Branching — Linear History with Forward Invalidation.**
  Новый Push после Back исключает прежнюю Forward-ветку.
  Lifecycle рабочих контекстов остаётся независимым.

- **Navigation Transaction Architecture — Transactional Navigation.**
  Разрешение, проверка и координация предшествуют Commit.
  Активация и reconciliation завершают переход.

- **Navigation Transaction Model — Identifiable Navigation Transaction.**
  Transaction Identity, Intent, Source / Target Context,
  Resolution State, History Policy, Coordination State,
  Generation и Outcome.

- **Transaction Lifecycle — Phase-separated Navigation Transaction.**
  Prepare: Intent → Resolve → Validate.
  Coordinate: Guards → Surface Coordination → Revalidation.
  Commit: Context → History → Activation Identity.
  Finalize: Activate → Reconcile → Complete.
  Наследует Navigation Lifecycle (§14.1).

- **Navigation Commit Boundary — Explicit Logical Commit Boundary.**
  Commit требует разрешённого назначения, актуального Intent,
  обязательных Guard Decisions, Surface Coordination,
  Context Integrity и определённой History Policy.
  Фоновая загрузка ресурсов не блокирует Commit.
  Физическая межсистемная атомарность не предполагается.

- **Commit Consistency — Coordinated Commit Consistency.**
  Active Navigation, Workspace и метаданные происходят
  из единого committed context.
  Платформенное рассогласование требует reconciliation.

- **Navigation Cancellation — Non-destructive Pre-commit Cancellation.**
  Отмена сохраняет исходный контекст, защищённые сессии,
  черновики и допустимое View State.
  Новая History Entry не создаётся.
  Отдельно подтверждённые предметные действия не отменяются.

- **Post-commit Failure — Commit-aware Navigation Recovery.**
  Ошибки до и после Commit имеют различную семантику.
  Post-commit Failure использует Contextual Recovery,
  Resource Failure или History Reconciliation.
  Неявный универсальный rollback запрещён.

- **Concurrent Navigation Policy — Risk-aware Intent Arbitration.**
  Безопасные незавершённые намерения могут замещаться.
  Защищённые стадии и активные решения пользователя
  не прерываются произвольно.
  Наследует §14.8.

- **Commit Serialization — Single Active Commit Authority.**
  Только одна актуальная транзакция имеет право Commit.
  Параллельное безопасное разрешение допустимо.

- **Intent Deduplication — Semantic Intent Deduplication.**
  Эквивалентность определяется назначением, целью
  и существенными параметрами.
  Повторные намерения не создают конфликтующие транзакции.

- **Back / Forward Architecture — Transactional History Traversal.**
  Traversal наследует Resolution, Validation, Guards,
  Surface Coordination и Restoration.
  Новая History Entry не создаётся.

- **Platform History Synchronization —
  Platform-aware History Reconciliation.**
  Платформенное перемещение не означает логический Commit.
  Отменённый traversal требует допустимой компенсации.
  Исключаются циклы событий, искусственные записи
  и повторные подтверждения.

- **Back / Close / Cancel / Escape Semantics —
  Distinct Navigation & Dismissal Semantics.**
  Back / Forward — History Traversal.
  Close — завершение Surface Session.
  Cancel — отмена незавершённого намерения.
  Escape — обработка верхнего dismissible layer.
  Return — явный переход к связанному контексту.

- **Surface-aware History Traversal —
  Coordinated Traversal with Active Surfaces.**
  Активные поверхности учитываются согласно их lifecycle,
  совместимости, Dirty State и Operation State.
  Наследует §13 и §14.5.

- **History Restoration Boundary — Reference-based Context Restoration.**
  Восстанавливаются допустимые ссылки, View Context,
  Semantic Scroll Anchor и Focus Context.
  Предметные данные разрешаются заново.
  Stale Data, Expired Reveal и Unavailable Actions
  не восстанавливаются.

- **Invalid History Entries — Contextual History Recovery.**
  Недействительные записи повторно разрешаются.
  Причина недоступности и допустимые действия явны.
  Исключаются скрытый пропуск значимых ошибок
  и циклические fallback-переходы.

- **Navigation Feedback — Transaction-aware Navigation Feedback.**
  Feedback соответствует фактической стадии перехода.
  Pending не подменяет committed context.
  Устаревшие транзакции не публикуют обратную связь.

- **Navigation Focus & Announcements —
  Commit-aligned Accessibility Lifecycle.**
  Фокус и объявления согласованы с Commit и Activation.
  Отмена восстанавливает допустимый исходный Focus Context.
  Значимый переход объявляется без дублирования
  и зависимости от завершения анимации.

- **History Privacy — Privacy-minimized History.**
  History содержит минимально необходимые разрешённые ссылки.
  Draft Content, Sensitive Queries, Domain Snapshots
  и Scoped Reveal исключены.
  Browser History State не является приватным хранилищем.

- **Navigation History Lifetime — Platform-scoped History Lifecycle.**
  History, Restoration State, Workspace, Draft
  и Operation State имеют независимые lifecycle.
  Восстановленные платформой записи проверяются повторно.
  Искусственное воспроизведение прежнего стека запрещено.

- **External Navigation Boundary — Platform-limited Exit Coordination.**
  Внешняя навигация, Reload, Close Window
  и Process Termination учитывают ограничения платформы.
  Гарантированная блокировка внешнего выхода не предполагается.
  Надёжность обеспечивается Recovery Contracts.

- **Navigation Transaction Outcomes — Explicit Transaction Outcomes.**
  Completed / No-op / Cancelled / Rejected / Superseded /
  Failed Before Commit / Committed with Recovery /
  Reconciliation Required.
  Pending не является терминальным результатом.

- **History & Transaction Quality Contract —
  Invariant-based History & Transaction Validation.**
  HST-01 — история значимых состоявшихся переходов;
  HST-02 — независимая Entry Identity;
  HST-03 — явная History Mutation Policy;
  HST-04 — Forward Invalidation после Push;
  HST-05 — отсутствие записи при отмене;
  HST-06 — Transaction Identity;
  HST-07 — сохранение Source Context до Commit;
  HST-08 — единственная актуальная Commit Authority;
  HST-09 — Semantic Intent Deduplication;
  HST-10 — обязательные проверки Traversal;
  HST-11 — отсутствие новой записи при Traversal;
  HST-12 — сохранение защищённого состояния;
  HST-13 — разделение Pre / Post-commit Failure;
  HST-14 — Platform History Reconciliation;
  HST-15 — отсутствие циклических переходов;
  HST-16 — независимая семантика dismissal;
  HST-17 — отсутствие восстановления stale domain data;
  HST-18 — явная Invalid Entry Recovery;
  HST-19 — Commit-aligned Accessibility;
  HST-20 — History Privacy;
  HST-21 — однозначный Transaction Outcome;
  HST-22 — учёт платформенных ограничений.
  Наследует NAV, STA, RTE и Quality Gate (§14.12).

### 14.5. Navigation Guards & Surface Coordination

См. [Navigation Commands, Transactions, Guards (§14.11)](#1411-command-palette--command-architecture).

См. [Result Resolution, History, Guards (§14.10)](#1410-global-search--index-architecture).

См. [Protected Source Context (§14.9)](#149-navigation-context--cross-module-transitions).

См. [Concurrent Constraint Revalidation (§14.8)](#148-state-synchronization--concurrency).

См. [Revalidated Session Resumption (§14.7)](#147-state-restoration--invalidation).

См. [Verified Keep Draft & Leave, Protected Session Retention (§14.6)](#146-state-persistence--session-lifecycle).

- **Guard Architecture — Coordinated Guard Architecture.**
  Владельцы состояния предоставляют ограничения;
  Guard Coordinator согласовывает их в Navigation Transaction.
  Не предполагает отдельный глобальный Store.

- **Guard Philosophy — Protection without Obstruction.**
  Защита соответствует реальному риску потери,
  нарушения целостности или lifecycle.
  Наличие открытой поверхности не является основанием блокировки.

- **Guard Responsibility — Layered Guard Responsibility.**
  Navigation Coordinator управляет транзакцией;
  Guard Coordinator согласовывает ограничения;
  Surface Coordinator управляет сессиями;
  Draft, Operation и Domain Owners определяют допустимые действия.
  Privacy, History и Focus наследуют профильные контракты.

- **Guard Taxonomy — Functional Guard Classification.**
  Destination / Integrity / Operation / Surface /
  Draft / Privacy / Platform Guards.

- **Guard Registration — Declarative Guard Contract.**
  Identity, Owner, Applicability, Protected Scope,
  Evaluation, Constraint, Resolution Options,
  Decision Scope, Revision и Recovery Policy.
  Регистрация не зависит исключительно от UI Mount.

- **Guard Evaluation — Side-effect-free Guard Evaluation.**
  Evaluation не изменяет Domain, Draft, Surface,
  Operation или History State.
  Мутации выполняются только как разрешённые Resolution Actions.

- **Guard Outcome Model — Explicit Guard Outcomes.**
  Allow / Requires Decision / Defer / Block / Failed.
  Failed не интерпретируется как Allow
  для обязательных защитных проверок.

- **Guard Constraint Model — Risk-based Constraint Classification.**
  Advisory / Decision-required / Deferred / Hard Constraint.
  Hard Constraints не обходятся подтверждением пользователя.

- **Guard Priority Architecture — Dependency-aware Guard Priority.**
  Destination Eligibility → Integrity & Availability →
  Operation Constraints → Dependent Sessions →
  Dirty-state Protection → Resolution Validation.
  Privacy и Platform Constraints действуют
  на соответствующих границах процесса.

- **Guard Pipeline — Unified Navigation Guard Pipeline.**
  Collect → Evaluate → Normalize → Plan →
  Resolve → Revalidate → Authorize.
  Authorization не заменяет Navigation Commit.

- **Navigation Guard & Close Pipeline Integration —
  Shared Protection Contract.**
  Navigation и Unified Close Intent Pipeline (§13)
  используют общие контракты защиты и решения.
  Самостоятельное закрытие поверхности
  не требует Navigation Transaction.

- **Surface Coordination Architecture —
  Session-aware Surface Coordination.**
  Координация определяется Session Identity,
  Ownership, Purpose, Dependencies и Compatibility,
  а не визуальным типом поверхности.

- **Surface Compatibility — Semantic Surface Compatibility.**
  Compatible / Adaptable / Incompatible / Unresolved.
  Совместимость учитывает Entity, Scope и Session Context.

- **Surface Resolution Model — Explicit Surface Disposition.**
  Preserve / Adapt / Suspend / Close / Defer / Block.
  Discard Draft и Cancel Operation являются
  отдельными разрешёнными действиями владельцев.

- **Surface Coordination Policy —
  Compatibility-based Surface Coordination.**
  Сессии сохраняются, адаптируются, приостанавливаются
  или завершаются согласно совместимости и ограничениям.
  Responsive Adaptation не является Navigation Exit.

- **Surface Dependency Architecture —
  Hierarchical Session Dependency.**
  Зависимые сессии разрешаются до завершения родительской.
  Dependency Hierarchy независима от DOM Hierarchy.

- **Surface Coordination Plan — Declarative Coordination Plan.**
  План содержит Session References, Revisions,
  Dependencies, Dispositions и Required Decisions.
  Подготовка плана не выполняет необратимые действия.

- **Dirty-state Detection — Semantic Dirty-state Protection.**
  Dirty определяется предметными изменениями
  относительно подтверждённой базовой ревизии.
  Field Interaction и View Changes не создают Dirty State.
  Revision Conflict рассматривается независимо.

- **Dirty-state Protection Scope — Loss-aware Draft Protection.**
  Защита активируется при риске потери,
  недопустимого изменения или нарушения lifecycle.
  Безопасное сохранение сессии не требует
  избыточного подтверждения.

- **Dirty-state Resolution — Capability-based Draft Resolution.**
  Continue Editing / Discard & Leave / Keep Draft & Leave.
  Доступность определяется контрактом владельца.
  Save & Leave допускается отдельным Operation Contract.

- **Single-decision Exit Protection —
  Transaction-scoped Decision Coordination.**
  Эквивалентные ограничения объединяются.
  Один риск не подтверждается повторно
  без существенного изменения условий.
  Независимые риски сохраняют самостоятельную семантику.

- **Decision Identity & Validity — Revision-bound Guard Decisions.**
  Decision Identity, Transaction Reference,
  Protected Resource, Authorized Resolution,
  Relevant Revision, Scope и Validity.
  Решения не переносятся на несвязанные намерения.

- **Multiple Protected Sessions —
  Contextual Decision Aggregation.**
  Связанные риски группируются;
  независимые черновики сохраняют отдельные
  идентичности и допустимые Resolution Options.

- **Operation-aware Navigation — Operation-defined Exit Eligibility.**
  Detachable / Decision-required / Completion-required /
  Reconciliation-required / Exit-prohibited.
  Ограничения определяются Operation Owner.

- **Operation Continuity — Navigation-independent Operation Lifecycle.**
  Navigation, Surface Dismissal и UI Unmount
  не отменяют предметную операцию неявно.
  Результат не активирует прежний контекст автоматически.

- **Unknown Operation Outcome — Reconciliation-before-release.**
  Неопределённый результат требует проверки.
  Освобождение защищённой сессии допускается
  после reconciliation или безопасной передачи
  ответственности Recovery Mechanism (§11.9).

- **Suspend / Resume Architecture — Identity-preserving Suspension.**
  Suspend сохраняет Session Identity и защищённое состояние.
  Suspended Session исключается из активного взаимодействия,
  modality, keyboard routing и focus trapping.

- **Suspension Eligibility — Capability-based Session Suspension.**
  Suspend допускается только по контракту сессии.
  Не используется для обхода обязательных решений
  или Operation Constraints.

- **Resume Validation — Revalidated Session Resumption.**
  Проверяются Identity, Entity, Scope, Revision,
  Draft, Operation, Geometry, Focus и Privacy.
  Expired Reveal и устаревшие разрешения не восстанавливаются.

- **Suspended Session Ownership — Owner-managed Suspended Sessions.**
  Состояние остаётся у логического владельца.
  Retention и Resource Lifecycle определяются §14.6–14.7.
  Технический лимит не разрешает потерю защищённых черновиков.

- **Modality & Active Decision Coordination —
  Modality-aware Decision Coordination.**
  Активные решения не заменяются, не подтверждаются
  и не отменяются неявно новым Navigation Intent.

- **Guard Concurrency — Risk-aware Guard Arbitration.**
  Наследует §14.4 и §14.8.
  Безопасные проверки могут замещаться;
  защищённые решения и стадии требуют согласования.
  Устаревшие результаты не авторизуют переход.

- **Guard Revalidation — Pre-commit Constraint Revalidation.**
  До Commit проверяются актуальность Intent,
  Destination, Sessions, Operations и Decisions.
  Неизменившиеся разрешения не запрашиваются повторно.

- **Coordination Execution — Commit-aligned Surface Resolution.**
  Prepare Resolution → Commit Coordination →
  Finalize Resolution.
  Необратимое удаление Draft откладывается
  до подтверждённого Commit.
  Самостоятельные подтверждённые Domain Actions
  не отменяются при отмене навигации.

- **Guard Cancellation & Recovery —
  Non-destructive Coordination Recovery.**
  Отмена и Pre-commit Failure сохраняют исходный контекст
  и защищённые состояния.
  Частичные сбои разрешаются Recovery Contract.

- **Guard Feedback & Accessibility —
  Constraint-aware Accessible Feedback.**
  Feedback отражает фактическое ограничение
  и только доступные Resolution Options.
  Dialog, Modality, Keyboard и Escape наследуют §13.

- **Focus Recovery — Outcome-aware Focus Recovery.**
  Focus Destination определяется итогом координации.
  Navigation Commit использует целевой Focus Anchor;
  Cancellation — допустимый исходный Focus Context.
  Промежуточное восстановление фокуса исключается.

- **Guard Privacy — Privacy-safe Guard Coordination.**
  Guard Metadata, Decisions, Feedback и Diagnostics
  наследуют Privacy Contracts.
  Scoped Reveal не переносится и не продлевается.

- **External Exit Protection — Platform-aware Exit Protection.**
  Внутренние переходы используют полный Guard Pipeline.
  Reload, Window Close и Process Termination
  учитывают ограничения платформы.
  Надёжность обеспечивается Persistence и Recovery,
  а не гарантированной блокировкой внешнего выхода.

- **Navigation Guards & Surface Coordination Quality Contract —
  Invariant-based Guard & Surface Validation.**
  GRD-01 — обязательность применимых Guards;
  GRD-02 — авторитетный владелец ограничения;
  GRD-03 — side-effect-free Evaluation;
  GRD-04 — невозможность обхода Hard Constraints;
  GRD-05 — Shared Protection Contract;
  GRD-06 — Semantic Surface Compatibility;
  GRD-07 — явный Surface Disposition;
  GRD-08 — согласование зависимых сессий;
  GRD-09 — Semantic Dirty State;
  GRD-10 — Loss-aware Protection;
  GRD-11 — отсутствие повторных подтверждений;
  GRD-12 — Revision-bound Decisions;
  GRD-13 — независимость Draft Decisions;
  GRD-14 — независимый Operation Lifecycle;
  GRD-15 — Unknown Outcome Reconciliation;
  GRD-16 — стабильная Suspended Session Identity;
  GRD-17 — исключение Suspended Session из modality;
  GRD-18 — обязательная Resume Validation;
  GRD-19 — запрет устаревшей Authorization;
  GRD-20 — Commit-aligned Resolution;
  GRD-21 — Non-destructive Cancellation;
  GRD-22 — защита активных решений;
  GRD-23 — Constraint-aware Feedback;
  GRD-24 — Outcome-aware Focus Recovery;
  GRD-25 — Privacy-safe Coordination;
  GRD-26 — Platform-aware Exit Protection.
  Наследует NAV, STA, RTE, HST и Quality Gate (§14.12).

### 14.6. State Persistence & Session Lifecycle

См. [Preferences, History, Recovery, Concurrency (§14.11)](#1411-command-palette--command-architecture).

См. [Index Persistence, Opt-in Search History (§14.10)](#1410-global-search--index-architecture).

См. [Independent Context Continuity (§14.9)](#149-navigation-context--cross-module-transitions).

См. [Multi-instance Persistence Coordination (§14.8)](#148-state-synchronization--concurrency).

См. [Validity-aware Record Maintenance (§14.7)](#147-state-restoration--invalidation).

- **State Persistence Architecture — Selective Contract-based Persistence.**
  Сохраняется только состояние с явным Persistence Contract.
  Полная сериализация Application State не допускается.

- **Persistence Philosophy — Continuity without State Accumulation.**
  Persistence обеспечивает непрерывность работы,
  сохранение предпочтений и защиту незавершённых изменений
  без накопления необязательного состояния.

- **State Lifetime Architecture — Explicit State Lifetime Classification.**
  Ephemeral / Session / Persistent.
  Lifetime независим от Persistence и Durability.
  Session State может иметь долговременный Recovery Checkpoint.

- **Persistence Scope — Scope-aligned Persistence.**
  Application / Module / Workspace / Context /
  Entity / Session / Component.
  Scope наследует Ownership и не определяет физическое хранилище.

- **Persistence Eligibility — Explicit Persistence Allowlist.**
  Domain Data и разрешённые Preferences сохраняются;
  Workspace, View, Draft и Recovery State — по контракту.
  Transient Interaction, Guard Decisions, Scoped Reveal,
  Active Modality и Effective Configuration не сохраняются.

- **Persistence Contract — Declarative Persistence Contract.**
  Identity, Owner, Scope, Lifetime, Eligibility,
  Storage Class, Write Policy, Durability, Schema Version,
  Revision, Sensitivity, Retention, Recovery и Reset Policy.

- **Storage Architecture — Capability-based Storage Architecture.**
  Storage Adapter выбирается по необходимым гарантиям.
  Физическое хранение независимо от Logical Ownership.
  Изменение существующего стека требует отдельного решения.

- **Persistence Ownership — Owner-mediated Persistence.**
  State Owner определяет допустимое представление и lifecycle;
  Storage Adapter выполняет операции хранения.
  Прямые неконтролируемые записи из UI запрещены.

- **Storage Namespace & Identity — Scoped Storage Identity.**
  Устойчивые идентификаторы учитывают Application,
  Module, State Type, Scope и Identity.
  Sensitive Values не используются как Storage Keys.

- **Persistence Representation — Minimal Sufficient Representation.**
  Сохраняются необходимые данные, ссылки и метаданные.
  DOM, Rendered State и полные UI Snapshots исключаются.
  Derived Cache требует собственного Validity Contract.

- **Persistence Write Strategy — Risk-aware Hybrid Persistence.**
  Domain Commit — согласно предметному контракту;
  Preferences — immediate или coalesced;
  Draft — protected checkpoint;
  Workspace — selective checkpoint.
  External Exit не является гарантированным Save Hook.

- **Persistence Durability — Risk-tiered Durability.**
  D0 — Volatile;
  D1 — Best-effort;
  D2 — Protected;
  D3 — Critical.
  Durability определяет требования приложения,
  а не абсолютную физическую сохранность данных.

- **Persistence Lifecycle — Explicit Persistence Lifecycle.**
  Resolve → Prepare → Validate → Write →
  Verify → Publish → Recover при необходимости.

- **Persistence Status — Explicit Durability State.**
  Not Applicable / Pending / Writing /
  Persisted / Failed / Unknown.
  Persisted относится только к подтверждённой ревизии.

- **Persistence Consistency — Revision-aware Persistence.**
  Устаревшие записи и результаты не перезаписывают
  актуальное состояние и не подтверждают новые ревизии.
  Конкурентный доступ регулируется §14.8.

- **Persistence Failure — Risk-aware Persistence Recovery.**
  Recovery соответствует Durability и Scope.
  Ошибка защищённой записи не разрешает потерю состояния.
  Unknown Outcome требует reconciliation.

- **Session Architecture — Hierarchical Session Scopes.**
  Runtime, Module, Workspace, Context и Surface Sessions
  имеют логические области, независимые от Component Tree.

- **Session Identity — Stable Logical Session Identity.**
  Identity, Purpose, Owner, Context Reference,
  Entity Reference и Session Generation.
  Identity независима от UI Mount и Presentation.

- **Session Lifecycle — Explicit Session Lifecycle.**
  Created / Active / Suspended / Revalidating /
  Resolving / Completed / Released / Recovery.
  Допустимые переходы определяются Session Contract.

- **Session Termination — Resolution-before-release.**
  Close, Release и Delete имеют различную семантику.
  Release требует разрешения защищённого состояния
  или безопасной передачи ответственности.

- **Workspace Continuity — Selective Workspace Continuity.**
  Восстанавливаются допустимый рабочий контекст
  и разрешённые параметры представления.
  Transient Interactions не восстанавливаются.

- **Preference Architecture — Explicit Preference Hierarchy.**
  Application / Module / Workspace / Context Preferences.
  Временное изменение View State не обязательно
  является изменением Preference.

- **Preference Resolution — Contextual Preference Inheritance.**
  Default → Module → Workspace → Context Override →
  Effective Configuration.
  Наследование применяется только к разрешённым параметрам.
  Глобальные Privacy Constraints не переопределяются локально.

- **View State Persistence — Intent-aware View Persistence.**
  Preferred / Working / Transferred / Interaction View.
  Persistence учитывает Origin, Purpose и Scope.
  Transferred View не перезаписывает Preferred View.

- **Filter, Sort & Period Persistence —
  Semantic View Parameter Persistence.**
  Sort, Grouping, Filters, Period и View Configuration
  сохраняются согласно контракту представления.
  Relative Period сохраняет семантическое выражение.
  Search Query — Session по умолчанию.
  Analytical Semantics детализируются на этапе 6.

- **Scroll Persistence — Semantic Scroll Checkpoint.**
  Scroll Container Identity, Semantic Anchor,
  Relative Offset, View Context и Validity Metadata.
  Pixel Offset является вспомогательным параметром.

- **Selection Persistence — Selective Selection Retention.**
  Selection сохраняется только по контекстному контракту.
  Bulk Selection не восстанавливается автоматически после Restart.
  Selection не является Operation Authorization.

- **Draft Persistence Architecture — Protected Draft Checkpointing.**
  Draft Checkpoint независим от Domain Save.
  Незавершённые изменения не участвуют в Actual Data.

- **Draft Persistence Eligibility — Capability-based Draft Persistence.**
  Долговременное хранение Draft допускается
  при наличии соответствующего Owner и Privacy Contract.
  Keep Draft & Leave требует достаточной Durability.

- **Draft Checkpoint Model — Revision-bound Draft Checkpoint.**
  Draft Identity, Owner, Context, Entity Reference,
  Purpose, Base Revision, Draft Revision, Draft Content,
  Schema Version, Checkpoint Metadata,
  Sensitivity и Recovery Metadata.

- **Draft Checkpoint Policy — Risk-aware Draft Checkpointing.**
  Checkpoints создаются согласно риску и lifecycle.
  Keep Draft & Leave требует подтверждения актуального Checkpoint.
  Backgrounding допускает best-effort checkpoint.
  External Exit не гарантирует завершение записи.

- **Draft Reconciliation — Save-aware Draft Reconciliation.**
  Domain Save согласуется с сохранённой Draft Revision.
  Подтверждение предыдущей ревизии
  не уничтожает последующие изменения.

- **Draft Retention — Protected Draft Retention.**
  Protected Draft не удаляется по TTL,
  неактивности, Session Limit или недоступности Entity.
  Завершение хранения требует разрешённого Resolution.

- **Operation Recovery Persistence — Minimal Operation Recovery Record.**
  Operation Identity, Target, Revision,
  Confirmed Stage, Reconciliation Reference
  и допустимый Recovery Payload.
  Recovery Record не инициирует автоматический повтор операции.

- **Application Restart Policy — Validated Continuity.**
  Новый Runtime восстанавливает проверенный Context.
  Protected Unfinished Work доступна через Recovery.
  Exact Session Replay не допускается.

- **Runtime Session Boundary — Runtime-independent Logical Sessions.**
  Restart создаёт новый Runtime Identity.
  Допустимые Draft и Logical Session Identity сохраняются.
  Guard Decisions, Scoped Reveal и Active Transactions
  автоматически не возобновляются.

- **Session Retention Architecture — Risk-tiered Session Retention.**
  Transient / Reconstructable / Restorable /
  Protected / Critical.
  Retention определяется lifecycle, риском и стоимостью ресурсов.

- **Resource Eviction — Protection-aware Resource Eviction.**
  Технические ресурсы могут освобождаться
  независимо от Logical Session.
  Protected State и обязательные Operation Resources сохраняются.

- **Session Cleanup — Lifecycle-driven State Cleanup.**
  Cleanup определяется Ownership, Scope и lifecycle.
  Общая очистка кэша не удаляет Protected State.

- **Persistence Versioning — Versioned Persistence Contracts.**
  Storage Schema, Record Schema, Domain Revision,
  Draft Revision и Session Generation независимы.
  Unsupported Schema не интерпретируется как Empty State.

- **Persistence Migration — Non-destructive Compatibility Migration.**
  Assess → Transform → Validate → Commit.
  Unsupported или Failed Migration:
  Preserve → Restrict → Recover.
  Автоматический destructive reset критических данных запрещён.

- **Storage Availability — Capability-aware Persistence Availability.**
  Available / Initializing / Read-only / Capacity-limited /
  Unavailable / Recovery-required.
  Fallback Storage не обходит требования Durability.

- **Storage Pressure & Quota — Risk-aware Storage Pressure Management.**
  Приоритет очистки: Recomputable Cache →
  Expired Transient Records → Reconstructable Resources.
  При недостаточных гарантиях ограничиваются новые записи.
  Canonical Data и Protected Drafts исключены из auto-eviction.

- **Persistence Privacy — Privacy-minimized Local Persistence.**
  Local-only Ownership, минимизация копий,
  Privacy-safe Keys и Diagnostics.
  Privacy Mode сохраняется как Preference.
  Scoped Reveal и Guard Authorization не сохраняются.
  Privacy Mode не является Storage Encryption.

- **Reset Architecture — Scoped Non-ambiguous Reset.**
  View / Workspace / Preference / Session /
  Module Data / Application Data Reset.
  Reset ограничен заявленным Scope.
  Cross-module References подлежат reconciliation.
  Destructive Reset наследует §11, §13 и §14.5.

- **Export & Persistence Boundary — Explicit Data Portability Boundary.**
  Internal Persistence, Domain Export, Backup,
  Preference Export, Draft Export и Diagnostic Export
  имеют самостоятельные контракты.
  Transient State и непроверенные кэши исключаются из Backup.

- **Persistence Feedback & Accessibility —
  Risk-proportional Persistence Feedback.**
  Feedback соответствует Durability, Scope и Outcome.
  Draft Checkpoint и Domain Save семантически различимы.
  Ошибки защищённых записей сопровождаются Recovery Actions.

- **State Persistence & Session Lifecycle Quality Contract —
  Invariant-based Persistence & Session Validation.**
  PST-01 — explicit Persistence Contract;
  PST-02 — независимость Lifetime и Durability;
  PST-03 — Owner-mediated Persistence;
  PST-04 — Storage Capability Compatibility;
  PST-05 — Minimal Representation;
  PST-06 — Stable Privacy-safe Storage Identity;
  PST-07 — Risk-aware Write Policy;
  PST-08 — Verified Persistence Revision;
  PST-09 — запрет устаревшей перезаписи;
  PST-10 — достоверный Persistence Outcome;
  PST-11 — Presentation-independent Session Identity;
  PST-12 — Protected Release;
  PST-13 — Selective Workspace Continuity;
  PST-14 — Preferred–Effective Separation;
  PST-15 — Transferred–Preferred View Isolation;
  PST-16 — Semantic Relative Parameters;
  PST-17 — Semantic Scroll Anchor;
  PST-18 — Contract-based Selection;
  PST-19 — Draft–Domain Separation;
  PST-20 — Revision-bound Draft;
  PST-21 — Verified Keep Draft & Leave;
  PST-22 — Save-aware Draft Reconciliation;
  PST-23 — Protected Draft Retention;
  PST-24 — запрет неявного Operation Replay;
  PST-25 — New Runtime Identity;
  PST-26 — обязательная Session Revalidation;
  PST-27 — Protection-aware Resource Eviction;
  PST-28 — Scope-aligned Cleanup;
  PST-29 — Unsupported Schema ≠ Empty State;
  PST-30 — Non-destructive Migration;
  PST-31 — Explicit Storage Availability;
  PST-32 — Protected Storage Pressure Management;
  PST-33 — Non-persistent Reveal & Authorization;
  PST-34 — Scoped Reset;
  PST-35 — Explicit Portability Boundary;
  PST-36 — Distinct Draft & Domain Feedback;
  PST-37 — Platform-limited Exit Persistence;
  PST-38 — Explicit Local Storage Limitations.
  Наследует NAV, STA, RTE, HST, GRD и Quality Gate (§14.12).

### 14.7. State Restoration & Invalidation

См. [Preferences, History, Recovery, Concurrency (§14.11)](#1411-command-palette--command-architecture).

См. [Index Invalidation, Revision-aware Synchronization (§14.10)](#1410-global-search--index-architecture).

См. [Independent Context Continuity (§14.9)](#149-navigation-context--cross-module-transitions).

См. [Resume Revalidation, Concurrent Recovery (§14.8)](#148-state-synchronization--concurrency).

- **Restoration Architecture — Validated Semantic Restoration.**
  Восстановление выполняется через проверенные ссылки,
  семантические параметры и актуальные данные.
  Exact State Snapshot Replay не допускается.

- **Restoration Philosophy — Validity before Continuity.**
  Integrity, Privacy и Validity имеют приоритет над Continuity.
  Неудачное восстановление не разрешает потерю Protected State.

- **Restoration Responsibility — Layered Restoration Responsibility.**
  Restoration Coordinator координирует процесс;
  State Owners разрешают принадлежащее им состояние.
  Navigation, Surface, Privacy и Focus Contracts сохраняют authority.

- **Restoration Taxonomy — Functional Restoration Classification.**
  Bootstrap / Navigation / History / Session /
  Presentation / Recovery / Resource Reconstruction.

- **Restoration Contract — Declarative Restoration Contract.**
  Identity, Owner, Trigger, Source, Scope, Dependencies,
  Compatibility, Validity, Resolution, Fallback,
  Protection, Privacy и Completion.

- **Restoration Representation — Reference-based State Reconstruction.**
  References и Semantic Parameters разрешаются
  относительно актуального Canonical State.
  Protected Draft Content сохраняет самостоятельную семантику.

- **Restoration Lifecycle — Staged Restoration Lifecycle.**
  Identify → Collect → Validate → Resolve → Reconcile →
  Prepare → Apply → Verify → Complete.
  Navigation Restoration подчиняется Navigation Commit (§14.4).

- **Restoration Outcome Model — Explicit Restoration Outcomes.**
  Restored / Reconstructed / Partially Restored /
  Fallback Applied / Deferred / Recovery Required /
  Rejected / Cancelled / Superseded / Failed.

- **Restoration Priority Architecture — Intent-aware Restoration Priority.**
  Приоритет определяется Intent, State Category и Constraints.
  Универсальное объединение всех источников не допускается.

- **Destination Restoration Priority — Explicit Destination Precedence.**
  Explicit Destination → указанный маршрут;
  History Traversal → целевая History Entry;
  Resume → допустимый Session Context;
  Open Module → последний допустимый Workspace;
  Open Module Default → Module Default;
  Launch → явный адрес или допустимый Startup Context;
  Reset → соответствующий Reset Contract.
  Недоступный Explicit Destination требует Contextual Recovery.

- **View Restoration Priority — Layered View Resolution.**
  Explicit Parameters → Transferred Context →
  History / Session Context → Working View →
  Preferred View → Default View.
  Используются только применимые к Intent источники.

- **Constraint Precedence — Mandatory Constraint Supremacy.**
  Integrity, Privacy, Availability, Scope Compatibility,
  Operation, Draft Protection, Storage, Accessibility
  и Environment Constraints не переопределяются Restoration.

- **Restoration Merge Policy — Contract-based Semantic Merge.**
  Объединяются только совместимые семантические параметры.
  Canonical Identity не объединяется с другой Identity.
  Generic Deep Merge значимого состояния запрещён.

- **Restoration Determinism — Deterministic Context Reconstruction.**
  Результат определяется Intent, Records, Domain State,
  Preferences и Environment, а не порядком Mount,
  асинхронных ответов или завершением анимаций.

- **State Validation Architecture — Multidimensional Restoration Validation.**
  Structural, Compatibility, Identity, Ownership, Scope,
  Availability, Revision, Semantic, Privacy и Lifecycle Validation.

- **State Validity Model — Explicit State Validity.**
  Current / Pending / Stale / Invalid / Unknown.
  Validity независима от Availability и Durability.

- **Invalidation Architecture — Dependency-aware Invalidation.**
  Инвалидация распространяется на фактические зависимости.
  Критическое использование требует актуальной проверки.

- **Invalidation Trigger Model — Explicit Invalidation Triggers.**
  Mutation, Deletion, Scope Change, Migration, Preference,
  Time Boundary, Privacy, Reset, External Mutation,
  Resource Failure.

- **Invalidation Scope — Minimal Affected Scope.**
  Record / Entity / Context / Module / Application.
  Учитываются прямые и транзитивные зависимости.

- **Invalidation Disposition — Explicit State Disposition.**
  Preserve / Mark Stale / Recompute / Revalidate /
  Reconcile / Restrict / Replace / Clear / Recover.
  Invalidation не является автоматическим удалением.

- **Invalidation Propagation — Dependency-bound Propagation.**
  Зависимости явны и трассируемы.
  Cross-module Propagation использует публичные контракты.

- **Invalidation Timing — Risk-aware Invalidation Timing.**
  Критические ограничения применяются до использования.
  Некритичные пересчёты могут объединяться или откладываться.

- **Stale State Handling — Validity-aware State Usage.**
  Stale State не представляется как Current.
  Предыдущие проверенные значения допускаются
  только согласно Data Integrity Contract (§11).

- **Revision-aware Restoration — Dependency Revision Validation.**
  Revision Mismatch требует проверки затронутых зависимостей,
  а не универсального сброса состояния.

- **Entity Restoration — Identity-preserving Entity Restoration.**
  Entity разрешается по Stable Typed Reference.
  Rename и Reorder не изменяют Identity.
  Сопоставление по названию или позиции запрещено.

- **Deleted Entity Recovery — Contextual Entity Recovery.**
  Recovery определяется ролью Entity, Context,
  Protected Draft и Operation State.
  Read Failure не считается подтверждением Deletion.

- **Changed Scope Recovery — Scope-aware Context Reconciliation.**
  Изменение Scope требует проверки Identity,
  Compatibility и зависимых Sessions.
  Cross-context State Transfer не выполняется неявно.

- **Workspace Restoration — Context-compatible Workspace Restoration.**
  Destination, Entity, View, Filters, Sort, Period,
  Selection, Scroll, Surface и Focus проверяются
  согласно собственным контрактам.

- **Partial Restoration Policy — Dependency-aware Partial Restoration.**
  Независимые допустимые части восстанавливаются отдельно.
  Связанные семантические группы разрешаются согласованно.

- **Restoration Fallback Architecture — Semantic Fallback Hierarchy.**
  Original Context → Semantic Equivalent →
  Contextual Parent → Module Default → Application Recovery.
  Существенная подмена Destination не выполняется молча.

- **Fallback Transparency — Semantic Recovery Transparency.**
  Feedback отражает значимость изменения.
  Изменение семантики данных или Destination требует
  явного объяснения и допустимых Recovery Actions.

- **Scroll Restoration Architecture — Semantic Anchor Restoration.**
  Scroll восстанавливается по Semantic Anchor,
  Context и Relative Offset, а не только Pixel Offset.

- **Scroll Restoration Fallback — Contextual Anchor Resolution.**
  Original Anchor → Semantic Equivalent →
  Compatible Neighbor → Section Anchor → Container Start.
  Старый индекс строки не является Semantic Identity.

- **Scroll Restoration Timing — Layout-ready Scroll Restoration.**
  Restoration выполняется после готовности необходимых
  данных, Container и Geometry.
  Поздний результат не отменяет пользовательский Scroll.

- **Selection Restoration — Validated Selection Reconstruction.**
  Selection проверяется по Identity, Scope, View,
  Lifecycle и Privacy.
  Selection не восстанавливает Operation Authorization.
  Bulk Selection не восстанавливается автоматически после Restart.

- **Focus Restoration — Semantic Focus Reconstruction.**
  Наследует Focus Recovery Hierarchy (§13).
  Учитывает Intent, Modality, Availability и User Interaction.
  Старый DOM Target не является источником authority.

- **Surface Restoration Architecture — Capability-based Surface Restoration.**
  Восстанавливаются допустимые Logical Sessions.
  Restart не воспроизводит Dialog, Popover,
  Command Palette или Active Guard Decision.
  Protected Editing State разрешается через Recovery.

- **Presentation Restoration — Recomputed Effective Presentation.**
  Effective Configuration вычисляется по текущим
  Environment Constraints и Shell Resolver (§12).
  Logical Session Identity независима от Presentation.

- **Draft Restoration Architecture — Protected Draft Reconstruction.**
  Проверяются Draft Identity, Owner, Schema, Context,
  Base Revision, Draft Revision, Privacy и Domain Constraints.
  Restoration не инициирует Domain Save.

- **Draft Conflict Resolution Architecture —
  Domain-aware Draft Reconciliation.**
  Conflict разрешается Domain Owner.
  Automatic Merge допускается только при доказанной
  совместимости и наличии соответствующего контракта.
  Hidden Overwrite запрещён.

- **Draft Recovery Outcomes — Capability-based Draft Recovery.**
  Resume / Rebase / Review Conflict / Recover as New /
  Preserve for Recovery / Discard.
  Recover as New не создаёт Domain Entity автоматически.

- **Operation Restoration — Reconciliation-first Operation Recovery.**
  Сначала устанавливается фактический Operation Outcome.
  Unknown Outcome не инициирует Automatic Retry.

- **Interrupted Navigation Recovery — Committed-context Recovery.**
  Restart разрешает допустимый Committed Context
  согласно Intent Priority.
  Незавершённые Transactions и Guard Decisions
  автоматически не воспроизводятся.

- **Recovery Discovery — Non-disruptive Recovery Discovery.**
  Contextual Recovery и Hybrid Recovery Workspace (§11.9).
  Ограничиваются только зависимые capabilities.
  Независимые контексты не блокируются без основания.

- **Restoration Concurrency — Generation-bound Restoration.**
  Устаревшая Restoration Generation не активирует
  Context, Selection, Scroll или Focus.
  Domain Operations сохраняют собственный lifecycle.

- **Restoration Application Boundary —
  Owner-mediated Restoration Application.**
  Apply выполняется через State Owners и утверждённые
  Navigation, Surface, Privacy и Focus Contracts.
  UI Restoration не является Domain Mutation.

- **Restoration Completion — Capability-based Restoration Completion.**
  Допустимый Context активирован, обязательные данные
  и Constraints проверены, Sessions и Focus согласованы,
  остаточные проблемы переданы в Recovery.
  Необязательные фоновые ресурсы не блокируют Completion.

- **Restoration Record Maintenance — Validity-aware Record Maintenance.**
  Records обновляются согласно Persistence Contract.
  Transferred Context не перезаписывает Preferred View.
  Protected Draft не удаляется из-за Restoration Failure.
  Устаревшие результаты не восстанавливают удалённые Records.

- **Restoration Privacy — Privacy-first Restoration.**
  Privacy Authority разрешается до раскрытия данных.
  Scoped Reveal и Guard Authorization не восстанавливаются.
  Diagnostics и Metadata соблюдают Privacy Contracts.

- **Restoration Feedback & Accessibility —
  Outcome-aware Restoration Feedback.**
  Feedback соответствует Outcome и значимости изменений.
  Focus и Announcements наследуют §13 и §14.4.

- **Restoration Diagnostics — Traceable Privacy-safe Restoration.**
  Identity, Trigger, Source Category, Validation Outcome,
  Rejection Reason, Fallback, Scope и Final Outcome.
  Постоянное хранение требует отдельного контракта.

- **State Restoration & Invalidation Quality Contract —
  Invariant-based Restoration & Invalidation Validation.**
  RST-01 — Validated Restoration;
  RST-02 — Validity before Continuity;
  RST-03 — Logical Ownership;
  RST-04 — Explicit Restoration Contract;
  RST-05 — Reference–Domain Separation;
  RST-06 — Explicit Restoration Outcome;
  RST-07 — Intent-aware Destination Priority;
  RST-08 — Explicit Destination Protection;
  RST-09 — Contextual View Resolution;
  RST-10 — Mandatory Constraint Supremacy;
  RST-11 — Semantic Merge;
  RST-12 — Deterministic Reconstruction;
  RST-13 — Multidimensional Validation;
  RST-14 — Validity–Availability–Durability Separation;
  RST-15 — Dependency-aware Invalidation;
  RST-16 — Minimal Affected Scope;
  RST-17 — Invalidation–Deletion Separation;
  RST-18 — Public Cross-module Contracts;
  RST-19 — Critical Pre-use Validation;
  RST-20 — Explicit Stale State;
  RST-21 — Contextual Revision Validation;
  RST-22 — Stable Entity Identity;
  RST-23 — No Entity Substitution;
  RST-24 — Scope Reconciliation;
  RST-25 — Dependency-aware Partial Restoration;
  RST-26 — Semantic Fallback;
  RST-27 — Fallback Transparency;
  RST-28 — Semantic Scroll Restoration;
  RST-29 — User Interaction Priority;
  RST-30 — Validated Selection;
  RST-31 — Semantic Focus Recovery;
  RST-32 — Capability-based Surface Restoration;
  RST-33 — Recomputed Presentation;
  RST-34 — Draft–Domain Separation;
  RST-35 — No Hidden Conflict Overwrite;
  RST-36 — Protected Draft Recovery;
  RST-37 — Reconciliation-first Operation Recovery;
  RST-38 — No Unknown-outcome Replay;
  RST-39 — No Transaction Replay on Restart;
  RST-40 — Scoped Recovery Restrictions;
  RST-41 — Current Restoration Generation;
  RST-42 — Owner-mediated Apply;
  RST-43 — Capability-based Completion;
  RST-44 — Contract-based Record Maintenance;
  RST-45 — Privacy-first Restoration;
  RST-46 — Non-restorable Reveal & Authorization;
  RST-47 — Outcome-aware Feedback;
  RST-48 — Privacy-safe Diagnostics.
  Наследует NAV, STA, RTE, HST, GRD, PST
  и Navigation & State Management Quality Gate (§14.12).

### 14.8. State Synchronization & Concurrency

См. [Preferences, History, Recovery, Concurrency (§14.11)](#1411-command-palette--command-architecture).

См. [Index Invalidation, Revision-aware Synchronization (§14.10)](#1410-global-search--index-architecture).

См. [Public Dependency & Outcome Propagation (§14.9)](#149-navigation-context--cross-module-transitions).

- **Synchronization Architecture — Federated Revision-aware Synchronization.**
  State Owners сохраняют authority. Согласованность обеспечивается
  Revision Validation, Commit Boundaries, Change Notifications
  и Reconciliation.

- **Synchronization Philosophy — Consistency without Global Coupling.**
  Согласованность ограничена фактическими зависимостями.
  Независимые модули не образуют глобальную транзакционную систему.

- **Synchronization Boundary — Local Capability Boundary.**
  Поддерживаются Runtime, Async Execution и совместимые
  Local Storage Partitions. Cloud и Cross-device Sync
  не входят в текущую архитектуру.

- **Synchronization Responsibility — Layered Synchronization Responsibility.**
  Domain, Navigation, Draft, Operation, Persistence, Dependency,
  Projection и Runtime Owners сохраняют ответственность.
  Synchronization Adapter не является Domain Authority.

- **Synchronization Contract — Declarative Synchronization Contract.**
  Authority, Scope, Revision, Read Policy, Write Policy,
  Commit Boundary, Conflict Policy, Propagation,
  Reconciliation, Privacy и Recovery.

- **Consistency Architecture — Boundary-aligned Hybrid Consistency.**
  Consistency Guarantees определяются Domain, Risk,
  Dependency и Storage Capabilities.

- **Consistency Classification — Functional Consistency Guarantees.**
  Atomic Domain / Logical Commit / Revision-bound Draft /
  Preference Convergence / Dependency-consistent Projection /
  Controlled Eventual Index / Lifecycle / Runtime-local /
  Pre-use Privacy Consistency.

- **Consistency Boundary — Domain-defined Consistency Boundary.**
  Предметная граница определяется Domain Contract,
  а не UI, количеством компонентов или таблиц.

- **Revision Architecture — Scope-aware Revision Model.**
  Schema Version, Entity, Domain, Draft, Persistence,
  Projection Revision, Session и Intent Generation,
  Runtime Identity применяются по необходимости.

- **Revision Semantics — Authority-defined Revision Ordering.**
  Revision Ordering определяется соответствующим Owner.
  Wall-clock Timestamp не является универсальным
  механизмом разрешения конфликтов.

- **Read Consistency — Dependency-consistent Reads.**
  Связанные чтения используют совместимые версии зависимостей.
  Неподтверждённая согласованность требует Revalidation
  или явного ограничения результата.

- **Snapshot Architecture — Scoped Consistent Read Snapshot.**
  Domain Read, Analytical Input, Draft Baseline и Operation Input
  ограничены задачей и не заменяют Canonical State.

- **Mutation Concurrency Architecture —
  Optimistic Concurrency with Protected Commit.**
  Независимое редактирование допускается.
  Commit требует проверки Revision и Domain Preconditions.
  Optimistic Editing не означает подтверждённый Domain State.

- **Mutation Authority — Owner-mediated Mutation Authority.**
  Значимые Mutation выполняются через соответствующего Owner.
  Direct Storage Mutation в обход Domain Contract запрещена.

- **Mutation Contract — Revision-bound Mutation Contract.**
  Mutation Identity, Target, Expected Revision, Intent,
  Preconditions, Operation Identity и Outcome.

- **Write Validation — Commit-time Preconditions.**
  Критические Preconditions проверяются в общей
  гарантированной Consistency Boundary с записью.

- **Atomicity Architecture — Domain-scoped Atomic Commit.**
  Связанные предметные изменения атомарны согласно Domain Contract.
  Последовательные независимые записи не имитируют Atomicity.

- **Write Serialization — Conflict-scope Write Serialization.**
  Сериализация ограничивается конфликтующими областями
  и фактическими Storage Guarantees.

- **Mutation Outcome — Verified Mutation Outcomes.**
  Committed / No-op / Rejected / Conflict /
  Cancelled / Failed / Unknown.

- **Duplicate Mutation Protection — Operation-aware Deduplication.**
  Deduplication определяется Mutation или Operation Identity,
  а не совпадением предметных значений.

- **Idempotency Architecture — Contract-based Idempotency.**
  Повторное выполнение допускается только при доказанной
  безопасности. Unknown Outcome требует Reconciliation.

- **Conflict Architecture — Semantic Conflict Classification.**
  Revision / Field / Invariant / Identity / Scope /
  Deletion / Schema / Lifecycle / Durability Conflict.

- **Conflict Resolution Architecture — Domain-aware Conflict Resolution.**
  Conflict разрешается Domain Owner.
  Universal Last Write Wins запрещён для Canonical Domain
  и Protected Draft State.

- **Merge Policy — Proven-compatible Semantic Merge.**
  Automatic Merge допускается только при доказанной
  семантической совместимости изменений.

- **Conflict Resolution Lifecycle — Explicit Conflict Reconciliation.**
  Detect → Preserve → Read Current → Classify →
  Resolve → Revalidate → Commit → Reconcile.

- **Conflict Presentation — Contextual Conflict Resolution Interface.**
  Conflict отображается в затронутом Context.
  Original, Current и Draft различаются явно.
  Universal Force Save не допускается.

- **Asynchronous Architecture — Lifecycle-bound Asynchronous Execution.**
  Async Execution принадлежит соответствующему Owner.
  UI Unmount не является универсальной отменой.

- **Asynchronous Identity — Generation-bound Execution Identity.**
  Execution Identity, Owner, Scope, Generation,
  Dependency Revisions и Lifecycle.

- **Asynchronous Arbitration — Purpose-aware Result Arbitration.**
  Arbitration определяется назначением результата.
  Latest Intent Wins не применяется универсально
  к подтверждённым Domain Operations.

- **Stale Result Protection — Generation & Revision Validation.**
  Актуальность проверяется перед применением результата.
  Stale Result не заменяет Current Context.

- **Cancellation Architecture — Capability-aware Cancellation.**
  Execution Cancellation, Result Suppression
  и Domain Operation Cancellation различаются.

- **Operation Continuity — Independent Operation Reconciliation.**
  Operation Owner обрабатывает фактический Outcome
  независимо от Navigation, Surface и UI Mount.

- **Resource Request Coordination — Identity-aware Request Coalescing.**
  Эквивалентные безопасные запросы могут объединяться
  при совместимых Scope, Parameters и Revisions.

- **Retry Architecture — Risk-aware Retry Coordination.**
  Retry учитывает Intent, Lifecycle, Failure и Outcome.
  Unknown Commit требует предварительного Reconciliation.

- **Backpressure Architecture — Bounded Work Scheduling.**
  Coalescing, Prioritization, Bounded Concurrency
  и Deferred Work не нарушают критические гарантии.

- **Change Propagation Architecture — Revision-aware Change Notification.**
  Уведомление сообщает об изменении.
  Canonical State разрешается через соответствующий Owner.

- **Change Notification Contract — Minimal Semantic Change Envelope.**
  Change Identity, Source Runtime, Owner Namespace,
  Affected Scope, Change Category, Revision Reference
  и допустимый Entity Reference.

- **Change Publication — Post-commit Change Publication.**
  Confirmed Change публикуется после фактического Commit.
  Notification Failure не отменяет подтверждённый Commit.

- **Delivery Semantics — Duplicate & Gap-tolerant Delivery.**
  Duplicate, Missing и Out-of-order Notifications
  обрабатываются через Revision Validation и Reconciliation.

- **Subscription Architecture — Scoped Lifecycle-bound Subscriptions.**
  Subscriptions ограничены фактическими зависимостями,
  Scope и Lifecycle.

- **Derived State Synchronization — Revision-consistent Projection.**
  Derived State учитывает ревизии значимых зависимостей.
  Изменение источника инициирует соответствующую Invalidation.

- **Projection Publication — Validated Projection Publication.**
  Projection публикуется как Current только после
  проверки совместимости входных зависимостей.

- **Cross-module Synchronization — Public Dependency Synchronization.**
  Межмодульные зависимости используют публичные контракты.
  Direct Cross-module Internal Mutation запрещена.

- **Cross-domain Operation Boundary — Explicit Partial-outcome Coordination.**
  Cross-domain Atomicity не предполагается без общей
  транзакционной гарантии. Partial Outcomes и Recovery явны.

- **Multi-instance Architecture —
  Independent Runtimes, Shared Canonical State.**
  Совместимые Runtime используют общие Canonical Data,
  сохраняя независимые рабочие контексты.

- **Runtime Identity — Independent Runtime Identity.**
  Runtime Identity разграничивает источники выполнения,
  Sessions и Diagnostics. Не является Authorization.

- **Multi-instance State Scope — Shared–Runtime State Separation.**
  Domain Data и допустимые Preferences/Recovery Records общие.
  Navigation, History, Working View, Interaction,
  Surface, Reveal и Guard Decisions независимы.

- **Multi-instance Preference Synchronization —
  Scope-aware Preference Convergence.**
  Shared Preferred State согласуется по контракту.
  Effective State вычисляется отдельно в каждом Runtime.

- **Multi-instance Draft Architecture —
  Independent Draft Sessions with Conflict Protection.**
  Draft Sessions имеют самостоятельную Identity.
  Сохранение одного Draft не удаляет другой.
  Shared Draft Recovery требует Lifecycle Coordination.

- **Multi-instance Operation Coordination — Shared Outcome Reconciliation.**
  Recovery проверяет фактический Outcome.
  Критическое выполнение требует доказуемой Coordination
  или безопасного Idempotency Contract.

- **Multi-instance Transport — Transport-independent Synchronization.**
  Transport не определяет Domain Authority.
  Конкретный механизм выбирается на этапе реализации.

- **Runtime Reconciliation — Resume-aware Runtime Revalidation.**
  Resume проверяет значимые Revision, Schema,
  Privacy и Dependency State без неявного уничтожения Draft.

- **Multi-instance Schema Coordination —
  Compatibility-aware Runtime Coordination.**
  Incompatible Runtime ограничивается в небезопасных записях.
  Migration не допускает восстановления устаревшей структуры.

- **Synchronization Status — Scoped Synchronization Status.**
  Current / Pending / Stale / Reconciling /
  Restricted / Failed / Unknown.

- **Synchronization Failure Architecture —
  Scope-contained Synchronization Recovery.**
  Recovery соответствует фактическому Failure и Affected Scope.
  Notification, Projection, Storage и Domain Failure различаются.

- **Synchronization Privacy — Privacy-minimized Synchronization.**
  Notifications и Diagnostics минимизируют чувствительные данные.
  Scoped Reveal не переносится между Runtime.
  Privacy Authority проверяется перед раскрытием данных.

- **Synchronization Feedback & Accessibility —
  Risk-proportional Synchronization Feedback.**
  Feedback соответствует значимости изменения.
  Background Updates не перехватывают Focus.

- **Synchronization Diagnostics — Traceable Concurrency Diagnostics.**
  Runtime, Mutation, Operation, Expected/Observed Revision,
  Generation, Scope, Conflict, Commit и Recovery Outcome.
  Persistent Diagnostics требуют отдельного контракта.

- **Synchronization Performance — Correctness-preserving Optimization.**
  Optimization не нарушает Integrity, Privacy, Validity,
  Protected State и Operation Guarantees.

- **State Synchronization & Concurrency Quality Contract —
  Invariant-based Synchronization & Concurrency Validation.**
  SYN-01 — Logical Ownership;
  SYN-02 — Dependency-scoped Consistency;
  SYN-03 — Local Capability Boundary;
  SYN-04 — Explicit Synchronization Contract;
  SYN-05 — Risk-aligned Consistency;
  SYN-06 — Domain-defined Commit Boundary;
  SYN-07 — Scope-aware Revision;
  SYN-08 — Authority-defined Revision Ordering;
  SYN-09 — Dependency-consistent Reads;
  SYN-10 — Snapshot–Authority Separation;
  SYN-11 — No Silent Overwrite;
  SYN-12 — Owner-mediated Mutation;
  SYN-13 — Verifiable Preconditions;
  SYN-14 — Commit-time Validation;
  SYN-15 — Domain Atomicity;
  SYN-16 — Conflict-scope Serialization;
  SYN-17 — Verified Mutation Outcome;
  SYN-18 — Duplicate Commit Protection;
  SYN-19 — Contract-based Idempotency;
  SYN-20 — Semantic Conflict Classification;
  SYN-21 — Domain-aware Resolution;
  SYN-22 — Proven-compatible Merge;
  SYN-23 — Protected Draft Preservation;
  SYN-24 — Resolution Revalidation;
  SYN-25 — Async Lifecycle Ownership;
  SYN-26 — Execution Identity;
  SYN-27 — Purpose-aware Arbitration;
  SYN-28 — Stale Result Protection;
  SYN-29 — Cancellation–Reconciliation Separation;
  SYN-30 — Independent Operation Lifecycle;
  SYN-31 — Semantic Request Coalescing;
  SYN-32 — Outcome-aware Retry;
  SYN-33 — Correctness-preserving Scheduling;
  SYN-34 — Notification–Authority Separation;
  SYN-35 — Post-commit Publication;
  SYN-36 — Duplicate & Gap Tolerance;
  SYN-37 — Scoped Subscriptions;
  SYN-38 — Dependency Revision Validation;
  SYN-39 — Validated Projection Publication;
  SYN-40 — Public Cross-module Contracts;
  SYN-41 — Explicit Partial Outcomes;
  SYN-42 — Independent Runtime Context;
  SYN-43 — Identity–Authorization Separation;
  SYN-44 — Shared–Runtime State Separation;
  SYN-45 — Preference–Working View Separation;
  SYN-46 — Independent Draft Protection;
  SYN-47 — Recovery Deduplication;
  SYN-48 — Transport–Authority Separation;
  SYN-49 — Resume Revalidation;
  SYN-50 — Schema Compatibility Protection;
  SYN-51 — Scoped Synchronization Status;
  SYN-52 — Failure-specific Recovery;
  SYN-53 — Synchronization Privacy;
  SYN-54 — Accessible Background Updates;
  SYN-55 — Privacy-safe Diagnostics;
  SYN-56 — Correctness-preserving Optimization.
  Наследует NAV, STA, RTE, HST, GRD, PST, RST
  и Navigation & State Management Quality Gate (§14.12).

### 14.9. Navigation Context & Cross-module Transitions

См. [Cross-module Commands, Composite Workflows (§14.11)](#1411-command-palette--command-architecture).

См. [Public Search Providers, Context Transfer (§14.10)](#1410-global-search--index-architecture).

- **Cross-module Architecture — Federated Interconnected Modules.**
  Самостоятельные Domain Modules интегрируются через общие
  Navigation, Relationship, Projection и Action Contracts.

- **Cross-module Philosophy — Interconnection without Ownership Dilution.**
  Межмодульное взаимодействие не изменяет Domain Ownership.

- **Module Boundary — Explicit Domain Boundary.**
  Каждый модуль определяет собственные Entities,
  Invariants, Mutations и Domain Constraints.

- **Module Integration Contract — Declarative Module Integration.**
  Module Identity, Routes, Entity Resolution, Relationships,
  Projections, Context Transfer, Actions, Availability,
  Privacy и Invalidation.

- **Cross-module Dependency Architecture — Public Contract Dependency.**
  Direct Cross-module Internal Dependency запрещена.

- **Module Independence — Independent Module Capability.**
  Независимые возможности сохраняются при недоступности
  других модулей.

- **Cross-module Identity — Stable Typed Cross-module References.**
  Module Namespace, Entity Type и Stable Entity Identity.

- **Relationship Architecture — Federated Relationship Contracts.**
  Связи используют общие контракты без обязательного
  централизованного Entity Graph.

- **Relationship Ownership — Explicit Relationship Ownership.**
  Каждая связь имеет одного логического Owner.

- **Relationship Semantics — Typed Semantic Relationships.**
  Тип связи определяет её предметное значение.

- **Relationship Direction — Explicit Relationship Direction.**
  Reverse Relationships могут быть Derived Projections.

- **Relationship Representation — Reference-first Relationship Representation.**
  Связи содержат References, а не Canonical Entity Copies.

- **Relationship Cardinality — Domain-defined Relationship Cardinality.**
  Cardinality определяется предметным контрактом.

- **Relationship Validation — Domain-aware Relationship Validation.**
  Identity, Type, Scope, Domain Constraints, Revision,
  Availability и Privacy.

- **Relationship Lifecycle — Owner-managed Relationship Lifecycle.**
  Создание, изменение и удаление выполняются через Owner.
  Navigation не создаёт Relationship автоматически.

- **Relationship Invalidation — Dependency-aware Relationship Invalidation.**
  Изменения зависимостей требуют Revalidation.
  Implicit Destructive Cascade запрещён.

- **Unresolved References — Explicit Reference Availability.**
  Resolved / Pending / Restricted / Unavailable /
  Missing / Invalid / Incompatible.

- **Relationship Discovery — Contextual Relationship Discovery.**
  Связанные сущности обнаруживаются через публичные контракты.
  Reverse Index и Relationship Counts являются Derived State.

- **Navigation Context Architecture — Layered Transferable Context.**
  Передаётся минимальный семантический контекст,
  необходимый для продолжения работы.

- **Context Classification — Functional Context Classification.**
  Destination / Entity / Scope / Origin /
  Transfer / Return / Constraint Context.

- **Context Identity — Stable Semantic Context Identity.**
  Context Identity независима от UI Geometry и Presentation.

- **Context Ownership — Scope-aligned Context Ownership.**
  Navigation Coordinator управляет Navigation Context.
  Domain и View Owners разрешают принадлежащие им параметры.

- **Context Transfer Contract — Declarative Context Transfer Contract.**
  Source, Destination, Purpose, Parameters, Scope,
  Lifetime, Validation, Fallback и Privacy.

- **Context Transfer Policy — Explicit Semantic Context Transfer.**
  Передаются только параметры конкретного Intent.

- **Context Transfer Lifetime — Intent-scoped Transfer Lifetime.**
  Transferred Context не перезаписывает Preferred State
  без отдельного пользовательского намерения.

- **Context Compatibility — Destination-defined Context Compatibility.**
  Destination Owner определяет допустимость параметров.

- **Context Transformation — Explicit Semantic Context Transformation.**
  Преобразование между различными предметными моделями
  должно сохранять семантику.

- **Context Resolution Priority — Intent-aware Context Resolution.**
  Mandatory Constraints → Explicit Destination →
  Allowed Transfer → Compatible Restoration →
  Preferences → Defaults согласно §14.7.

- **Context Isolation — Non-leaking Context Isolation.**
  Контекст не распространяется на независимые Scope.

- **Context Privacy — Privacy-filtered Context Transfer.**
  Передача минимизирует Sensitive Data.
  Reveal и Guard Authorization не передаются.

- **Cross-module Transition Architecture — Coordinated Semantic Transition.**
  Используются общие Navigation Lifecycle,
  Transaction и Guard Contracts.

- **Cross-module Intent Model — Purpose-aware Cross-module Intents.**
  Open Module / Open Related Entity / Inspect /
  Locate / Open Scoped View / Return / Initiate Action.

- **Cross-module Presentation — Context-aware Entity Presentation.**
  Inline Projection, Inspector или Full Workspace
  выбираются согласно Intent и Capability.

- **Cross-module Surface Ownership — Domain-owned Surface Content.**
  Domain Owner определяет предметное содержимое.
  Surface Coordinator управляет Lifecycle.

- **Cross-module Surface Capabilities — Capability-based Embedded Interaction.**
  Preview / Inspect / Open / Edit / Link / Locate
  предоставляются независимо.

- **Source Workspace Continuity — Protected Source Context.**
  Source View, Draft, Operation и Session сохраняются
  согласно §14.5–14.7.

- **Destination Workspace Resolution — Context-compatible Destination Activation.**
  Explicit Destination не заменяется несовместимым Saved Context.

- **Cross-module History — Semantic Cross-module History.**
  Full Navigation подчиняется History Eligibility.
  Inline Projection и Quick Inspect сохраняют History.

- **Return Navigation Architecture — Explicit Semantic Return Context.**
  Return to Origin отличается от Back и History Traversal.

- **Origin Context — Reference-based Origin Context.**
  Origin хранит допустимые Workspace, Entity,
  Scope и Session References.

- **Return Context Contract — Declarative Return Context Contract.**
  Origin, Transition, Restoration Parameters,
  Purpose, Lifetime, Constraints и Fallback.

- **Return Context Propagation — Purpose-bound Origin Propagation.**
  Origin сохраняется в пределах связанного сценария.
  Независимый Intent не наследует его автоматически.

- **Return History Policy — Intent-defined Return History.**
  Return является самостоятельным Navigation Intent.
  Traverse применяется только при History Traversal.

- **Return Validation — Revalidated Origin Resolution.**
  Origin проверяется перед восстановлением.

- **Invalid Origin Recovery — Contextual Origin Fallback.**
  Допускается семантически совместимый Recovery
  с объяснением существенного изменения назначения.

- **Return Presentation — Contextual Return Affordance.**
  Return отображается в релевантных рабочих контекстах.

- **Cross-module Data Architecture — Public Reference-based Projections.**
  Внешние данные предоставляются через публичные
  Revision-aware Projections.

- **Projection Contract — Declarative Cross-module Projection.**
  Authority, Entity Reference, Purpose, Allowed Fields,
  Revision, Availability, Sensitivity и Invalidation.

- **Projection Composition — Contextual Projection Composition.**
  Workspace объединяет собственные данные
  и разрешённые внешние проекции.

- **Cross-module Analytical Boundary — Provenance-preserving Aggregation.**
  Сохраняются Source, Units, Temporal Semantics,
  Validity, Completeness и Interpretation Constraints.

- **Cross-module Action Architecture — Owner-mediated Contextual Actions.**
  Действие инициируется из связанного Context,
  но выполняется соответствующим Owner.

- **Action Capability Resolution — Context-aware Action Eligibility.**
  Capability проверяется непосредственно перед использованием.

- **Cross-module Mutation — Domain-mediated Cross-module Mutation.**
  Direct Cross-module Canonical Mutation запрещена.

- **Composite Action Architecture — Explicit Cross-domain Workflow.**
  Sequence, Dependencies, Confirmation, Partial Outcomes
  и Recovery определяются явно.
  Cross-domain Atomicity не предполагается.

- **Cross-module Automation Boundary — Explicit Automation Authorization.**
  Relationship и Navigation не являются разрешением
  на автоматическое выполнение Domain Actions.

- **Action Outcome Propagation — Verified Cross-module Outcome.**
  Передаётся фактический подтверждённый Outcome.

- **Cross-module Workspace Architecture —
  Domain-owned Workspaces with Cross-module Composition.**
  Workspace имеет Owner и поддерживает допустимые
  внешние Projections и Actions.

- **Cross-module Composition — Owner-defined Workspace Composition.**
  Workspace Owner определяет семантически допустимую композицию.

- **Shared Scope Architecture — Semantic Shared Scope.**
  Общие рабочие области связываются через Stable References.

- **Universal Scope Ownership — Explicit Shared Scope Authority.**
  Shared Scope имеет одного логического Owner.

- **Multi-context Architecture — Independent Parallel Contexts.**
  Один модуль поддерживает несколько независимых Scope.

- **Context Switching — Scope-preserving Context Switching.**
  Working View, Draft, Progress и Operation State
  не смешиваются между независимыми Scope.

- **Cross-module Overview — Federated Overview Composition.**
  Application Overview объединяет публичные проекции,
  не создавая универсальный Canonical Domain Store.

- **Workspace Traceability — Source-traceable Workspace Composition.**
  Внешние данные имеют понятное происхождение
  и допустимый путь к Source Context.

- **Cross-module Extensibility — Capability-driven Module Extensibility.**
  Новые модули интегрируются через публичные контракты.

- **Cross-module Availability — Capability-aware Module Availability.**
  Availability определяется на уровне конкретной Capability.

- **Cross-module Failure Containment — Dependency-scoped Failure Containment.**
  Failure ограничивается фактически зависимыми областями.

- **Cross-module Privacy — Inherited Sensitivity & Privacy Enforcement.**
  Sensitive Data сохраняют ограничения во всех проекциях.

- **Cross-module Accessibility — Semantic Context Accessibility.**
  Links, Actions и Projections семантически различаются.
  Focus Lifecycle соответствует Navigation Contract.

- **Cross-module Feedback — Contextual Transition & Action Feedback.**
  Navigation Outcome и Domain Operation Outcome различаются.

- **Cross-module Diagnostics — Traceable Privacy-safe Context Diagnostics.**
  Source, Destination, Scope, Relationship, Intent,
  Validation и Outcome без Sensitive Payload.

- **Navigation Context & Cross-module Transitions Quality Contract —
  Invariant-based Cross-module Context Validation.**
  CTX-01–05 — Ownership, Boundaries, Integration,
  Public Dependencies, Module Independence;
  CTX-06–16 — References, Relationship Ownership,
  Semantics, Direction, Representation, Cardinality,
  Validation, Lifecycle, Cascade Protection,
  Availability, Discovery;
  CTX-17–27 — Context Architecture, Identity, Ownership,
  Transfer Contract, Purpose, Lifetime, Compatibility,
  Transformation, Resolution, Isolation, Privacy;
  CTX-28–35 — Navigation Lifecycle, Intents,
  Presentation, Surface Ownership, Capabilities,
  Source Protection, Activation, History;
  CTX-36–43 — Return Semantics, Origin, Return Contract,
  Propagation, History, Validation, Recovery, Presentation;
  CTX-44–53 — Projections, Authority Separation,
  Composition, Provenance, Contextual Actions,
  Eligibility, Mutation, Workflow, Automation, Outcomes;
  CTX-54–62 — Workspace Ownership, Composition,
  Shared Scope, Scope Authority, Parallel Contexts,
  Context Switching, Overview, Traceability, Extensibility;
  CTX-63–68 — Availability, Failure Containment,
  Sensitivity, Accessibility, Feedback, Diagnostics.
  Наследует NAV, STA, RTE, HST, GRD, PST, RST, SYN
  и Navigation & State Management Quality Gate (§14.12).

### 14.10. Global Search & Index Architecture

См. [Shared Discovery Surface, Independent Relevance (§14.11)](#1411-command-palette--command-architecture).

- **Global Search Architecture — Federated Indexed Search.**
  Module Search Providers интегрируются через единый Search
  Coordinator и производные Search Indexes.

- **Search Philosophy — Discovery without Authority.**
  Search не является источником Canonical Domain State.

- **Search Boundary — Local-only Search Boundary.**
  Queries, Indexes, Results и History остаются локальными.

- **Search Responsibility — Layered Search Responsibility.**
  Search Coordinator, Module Provider, Index Manager,
  Query Processor, Ranking, Domain Owner, Privacy Authority,
  Navigation Coordinator и Presentation.

- **Search Provider Architecture — Declarative Search Providers.**
  Модули регистрируют поисковые возможности через публичные контракты.

- **Search Provider Contract — Declarative Search Capability Contract.**
  Identity, Entity Types, Fields, Scope, Query Capabilities,
  Projection, Resolution, Availability, Privacy, Invalidation.

- **Search Coverage — Capability-defined Search Coverage.**
  Покрытие определяется разрешёнными возможностями провайдеров.

- **Searchable Entity Architecture — Typed Searchable Entities.**
  Searchable Entities имеют предметный тип и стабильную идентичность.

- **Search Eligibility — Explicit Search Allowlist.**
  Индексируются только явно разрешённые данные.
  Drafts, Guard Decisions, Reveals и Runtime Interaction
  исключаются по умолчанию.

- **Search Field Architecture — Semantic Search Fields.**
  Primary Label, Secondary Label, Alias, Identifier,
  Classification, Content, Scope, Relationship, Temporal Metadata.

- **Search Document Architecture — Minimal Semantic Search Document.**
  Search Document содержит Reference и минимальные разрешённые поля,
  а не полную копию Canonical Entity.

- **Search Document Identity — Stable Search Document Identity.**
  Entity Reference, Provider и Projection Type определяют идентичность.

- **Search Document Contract — Declarative Search Document Contract.**
  Identity, Reference, Type, Scope, Fields, Source Revision,
  Schema Version, Sensitivity, Availability, Capabilities.

- **Search Metadata — Minimal Semantic Metadata.**
  Metadata ограничивается потребностями поиска и разрешения результата.

- **Search Scope Identity — Scope-aware Search Identity.**
  Одноимённые сущности независимых Scope не объединяются.

- **Index Architecture — Capability-based Hybrid Index.**
  Runtime и Persistent Indexes используются согласно требованиям
  и подтверждённым Storage Capabilities.

- **Index Ownership — Derived Index Ownership.**
  Index Manager владеет поисковым представлением,
  Domain Owner — исходными данными.

- **Index Partitioning — Semantic Index Partitioning.**
  Module, Entity Type, Scope, Sensitivity и Lifecycle.

- **Index Lifecycle — Explicit Index Lifecycle.**
  Discover → Project → Validate → Index →
  Publish → Maintain → Reconcile.

- **Index Update Strategy — Incremental Update with Reconciliation.**
  Инкрементальные обновления дополняются проверкой согласованности
  и возможностью полного перестроения.

- **Index Change Propagation — Post-commit Index Synchronization.**
  Изменения поступают после подтверждённого Domain Commit.

- **Index Revision Model — Dependency-aware Index Revisions.**
  Schema Version, Source Revision, Partition Revision
  и Build Generation независимы.

- **Index Consistency — Controlled Eventual Index Consistency.**
  Допускается временное отставание производного индекса.
  Privacy, подтверждённое удаление и Action Eligibility
  не могут игнорироваться из-за этого отставания.

- **Index Publication — Validated Index Publication.**
  Публикуются только совместимые версии.
  Stale Build не заменяет актуальный индекс.

- **Index Invalidation — Dependency-bound Index Invalidation.**
  Domain Mutation, Delete, Scope, Privacy, Reset,
  Schema и Storage Changes обрабатываются согласно §14.7–14.8.

- **Index Rebuild Architecture — Non-destructive Index Rebuild.**
  Rebuild не изменяет Canonical Domain State.

- **Index Recovery — Reconstructable Index Recovery.**
  Индекс восстанавливается из актуальных публичных источников.

- **Index Persistence — Contract-based Derived Persistence.**
  Persistent Index подчиняется Derived State и Persistence Contracts.

- **Index Resource Management — Bounded Index Resources.**
  Index Work не препятствует Critical Operations,
  Protected Sessions и пользовательскому вводу.

- **Query Architecture — Progressive Structured Search.**
  Plain Text дополняется Scope, Filters и Structured Conditions.

- **Query Contract — Declarative Search Query Contract.**
  Identity, Raw Input, Normalized Input, Scope, Filters,
  Matching Policy, Ranking Context, Privacy, Generation, Limits.

- **Query Normalization — Language-aware Non-destructive Normalization.**
  Unicode, Case, Whitespace и Language-specific Normalization
  не изменяют исходный запрос и Canonical Labels.

- **Multilingual Search — Language-independent Search Capability.**
  Search не ограничивается языком интерфейса.

- **Matching Architecture — Controlled Hybrid Matching.**
  Exact, Prefix, Token, Substring, Alias и ограниченный Fuzzy Matching.
  Approximate Match не разрешает Entity Identity автоматически.

- **Alias Architecture — Owner-defined Search Aliases.**
  Предметные Aliases определяются соответствующим Owner.

- **Transliteration & Keyboard Layout — Controlled Alternative Matching.**
  Дополнительные стратегии не заменяют исходный запрос
  и не получают приоритет над Exact Match.

- **Structured Search Filters — Semantic Search Filters.**
  Filter Semantics определяются Search Provider.

- **Query Interpretation — Deterministic Query Interpretation.**
  Неоднозначный текст не становится скрытым обязательным фильтром.

- **Empty Query Policy — Contextual Discovery State.**
  Пустой запрос отображает допустимые Discovery Capabilities,
  а не полный набор предметных сущностей.

- **Search Scope Architecture — Progressive Scoped Search.**
  Global Search поддерживает явные ограничения Scope.

- **Search Scope Classification — Functional Search Scopes.**
  Global / Module / Workspace / Entity Type /
  Domain Scope / Related / Custom Filtered.

- **Default Search Scope — Explicit Global Search Default.**
  Global Invocation охватывает все доступные модули.
  Current Context не исключает остальные источники неявно.

- **Contextual Search — Intent-bound Contextual Search.**
  Local Search имеет явный Scope и не изменяет Global Preferences.

- **Relationship Search — Public Relationship-aware Discovery.**
  Используются Relationship Contracts согласно §14.9.

- **Search Context Transfer — Purpose-limited Search Context.**
  Передаются только разрешённые Destination, Entity,
  Scope и View Parameters.

- **Ranking Architecture — Context-aware Deterministic Ranking.**
  Text Relevance дополняется контролируемыми Context Signals.

- **Ranking Signals — Explicit Ranking Signals.**
  Match Quality, Field Relevance, Context, Relationship,
  Explicit Preference и Validity.

- **Ranking Precedence — Relevance-first Ranking.**
  Context Boost не вытесняет существенно более точное совпадение.

- **Ranking Comparability — Cross-provider Ranking Normalization.**
  Provider Scores приводятся к сопоставимой семантике.

- **Ranking Determinism — Stable Ranking Resolution.**
  Эквивалентные Query, Context и Index State дают стабильный порядок.

- **Result Deduplication — Identity-based Result Deduplication.**
  Дедупликация по Stable Identity, а не Label.

- **Result Grouping Architecture — Relevance-led Hybrid Grouping.**
  Relevance Ranking дополняется предметной группировкой.

- **Result Diversity — Relevance-preserving Result Diversity.**
  Разнообразие источников не подменяет фактическую релевантность.

- **Result Limits — Progressive Result Expansion.**
  Первичная выдача ограничена с возможностью расширения.

- **Result Count Integrity — Verified Result Counts.**
  Exact Count допускается только при подтверждённой полноте.

- **Search Result Contract — Reference-based Search Result Contract.**
  Identity, Entity Reference, Labels, Module, Type, Scope,
  Match Evidence, Validity, Capabilities и Sensitivity.

- **Result Presentation — Semantic Search Result Presentation.**
  Результат различает сущность, источник, контекст и доступное действие.

- **Match Highlighting — Semantic Match Highlighting.**
  Highlight не раскрывает Restricted Fields.

- **Search Snippets — Privacy-filtered Contextual Snippets.**
  Snippets разрешаются Provider и Privacy Authority.

- **Result Validation — Pre-activation Result Revalidation.**
  Identity, Scope, Availability, Privacy и Capability
  проверяются перед активацией.

- **Search Result Activation — Purpose-aware Search Navigation.**
  Open / Inspect / Locate / Open Scoped View согласно §14.9.

- **Search Preview Architecture — Capability-based Contextual Preview.**
  Preview предоставляется только при соответствующей Capability.

- **Search Navigation History — Semantic Search History Eligibility.**
  Query и Filter Changes не создают History Entry по умолчанию.
  Full Navigation подчиняется §14.4.

- **Search Continuity — Session-scoped Search Continuity.**
  Query, Filters, Selection и Scroll сохраняются в допустимой Session.

- **Stale Search Result Recovery — Contextual Result Reconciliation.**
  Изменённые и недоступные сущности повторно разрешаются.
  Deleted Entity не заменяется одноимённой сущностью.

- **Search Execution Architecture — Generation-bound Search Execution.**
  Только актуальная Execution Generation публикует результаты.

- **Query Scheduling — Adaptive Search Scheduling.**
  Debouncing, Coalescing, Cancellation и Prioritization
  определяются фактической стоимостью запроса.

- **Search Cancellation — Query-scoped Cancellation.**
  Отмена запроса не отменяет независимые Domain Operations.

- **Partial Result Architecture — Validated Progressive Results.**
  Частичные результаты публикуются с явной полнотой и валидностью.

- **Result Stability — Interaction-preserving Result Updates.**
  Обновление сохраняет Active Result Identity при её допустимости.

- **Search Availability — Capability-aware Search Availability.**
  Недоступность одного Provider не отключает независимые источники.

- **Search Outcome Model — Explicit Search Outcomes.**
  Idle / Searching / Partial / Complete / No Match /
  Restricted / Unavailable / Failed / Cancelled.
  No Match требует подтверждённого отсутствия совпадений.

- **Search Failure Recovery — Scope-contained Search Recovery.**
  Retry, Direct Search, Rebuild или Domain Navigation
  предоставляются согласно доступным Recovery Capabilities.

- **Search Performance — Correctness-preserving Search Optimization.**
  Оптимизация не нарушает Integrity, Privacy и Operation Lifecycle.

- **Search Privacy Architecture — Privacy-aware Search Pipeline.**
  Privacy применяется к Indexing, Matching, Ranking,
  Counts, Suggestions, Snippets и Presentation.

- **Sensitive Index Policy — Explicit Sensitive Field Indexing.**
  Sensitive Fields требуют отдельного Purpose,
  Privacy Contract и Storage Capability.

- **Privacy-mode Matching — Privacy-filtered Match Eligibility.**
  Restricted Fields не раскрываются косвенно через
  совпадения, ранжирование, подсказки и количество результатов.

- **Privacy Change Handling — Immediate Search Disclosure Revalidation.**
  Изменение Privacy Context инвалидирует несовместимое раскрытие
  и устаревшие асинхронные результаты.

- **Search Reveal Boundary — Non-transferable Reveal Context.**
  Scoped Reveal не переносится и не продлевается поиском.

- **Search History Architecture — Explicit Opt-in Local Search History.**
  Persistent Query History отключена по умолчанию.

- **Search History Retention — User-controlled Search History Retention.**
  Пользователь управляет сохранением и очисткой истории.

- **Search Preferences — Query-independent Search Preferences.**
  Search Preferences сохраняются независимо от Raw Queries.

- **Search Diagnostics — Privacy-safe Search Diagnostics.**
  Identity, Generation, Provider, Revision, Duration,
  Outcome и Failure Category без Sensitive Payload.

- **Search Reset & Export Boundary — Scoped Search Data Control.**
  History Clear, Preference Reset и Index Rebuild независимы.
  Индекс не является Canonical Backup.

- **Search Surface Architecture — Shared Discovery Surface.**
  Global Search и Command Architecture используют общую поверхность,
  сохраняя независимые контракты.

- **Search Input Behavior — Predictable Search Input.**
  Text Editing, Scope, Filters и IME Composition
  не инициируют непреднамеренную активацию.

- **Search Keyboard Navigation — Semantic Search Keyboard Contract.**
  Selection и Activation семантически разделены.

- **Search Focus Architecture — Stable Search Focus Lifecycle.**
  Focus Identity и Restoration соответствуют §13.

- **Search Feedback — Outcome-aware Search Feedback.**
  Feedback отражает фактическую доступность, полноту и Outcome.

- **Search Accessibility — Equivalent Accessible Search Interaction.**
  Keyboard, Pointer и Assistive Technology имеют
  эквивалентные пути взаимодействия.

- **Global Search & Index Architecture Quality Contract —
  Invariant-based Search & Index Validation.**
  SRC-01–07 — Architecture, Authority, Boundary, Responsibility,
  Providers, Contracts, Coverage;
  SRC-08–15 — Entities, Eligibility, Fields, Documents,
  Identity, Metadata, Scope;
  SRC-16–29 — Index Architecture, Ownership, Partitioning,
  Lifecycle, Updates, Revisions, Consistency, Publication,
  Invalidation, Recovery, Persistence, Resources;
  SRC-30–39 — Query, Normalization, Languages, Matching,
  Aliases, Filters, Interpretation, Discovery;
  SRC-40–45 — Scope, Contextual Search, Relationships, Transfer;
  SRC-46–55 — Ranking, Comparability, Determinism,
  Deduplication, Grouping, Diversity, Limits, Counts;
  SRC-56–65 — Results, Presentation, Privacy, Validation,
  Activation, Preview, History, Continuity, Recovery;
  SRC-66–74 — Execution, Scheduling, Cancellation,
  Partial Results, Stability, Availability, Outcomes, Performance;
  SRC-75–84 — Privacy Pipeline, Sensitive Indexing, Matching,
  Disclosure, Reveal, History, Preferences, Diagnostics, Reset;
  SRC-85–90 — Surface, Input, Keyboard, Focus, Feedback, Accessibility.
  Наследует NAV, STA, RTE, HST, GRD, PST, RST, SYN, CTX
  и Navigation & State Management Quality Gate (§14.12).

### 14.11. Command Palette & Command Architecture

- **Command Architecture — Federated Command Architecture.**
  Module Command Providers интегрируются через единый Command
  Registry и Command Coordinator.

- **Command Philosophy — Unified Access without Authority Transfer.**
  Единая точка управления не изменяет Ownership возможностей.

- **Command Responsibility — Layered Command Responsibility.**
  Registry, Provider, Coordinator, Context Resolver, Capability
  Resolver, Command Owner, Guard Coordinator, Privacy Authority
  и Presentation.

- **Command Identity — Stable Namespaced Command Identity.**
  Command Identity стабильна и принадлежит namespace владельца.

- **Command Registry Architecture — Declarative Command Registry.**
  Registry содержит определения команд, а не Domain State.

- **Command Registration — Capability-driven Command Registration.**
  Модули регистрируют команды через публичные Capability Contracts.

- **Command Ownership — Single Logical Command Owner.**
  Каждая команда имеет одного логического владельца.

- **Command Contract — Declarative Command Contract.**
  Identity, Owner, Labels, Aliases, Category, Context, Parameters,
  Capability, Effect, Risk, Confirmation, Execution, Outcome,
  Privacy, Recovery и Presentation.

- **Command Classification — Functional Command Classification.**
  Navigation / Entity / Workspace / Session / System /
  Privacy / Data Management / Recovery / Workflow.

- **Command Effect Architecture — Explicit Command Effect Classification.**
  Navigation / Read / Presentation / Preference /
  Domain Mutation / Session / Composite.

- **Command Risk Architecture — Risk-aware Command Execution.**
  R0 Non-mutating; R1 Reversible; R2 Material;
  R3 Destructive; R4 Critical.
  Risk определяется фактическими последствиями и Domain Contract.

- **Command Invocation Semantics — Explicit Activation Semantics.**
  Discovery, Selection, Parameterization, Authorization
  и Execution семантически разделены.

- **Command Authority Boundary — Owner-mediated Command Authority.**
  Command Coordinator не выполняет прямые Domain Mutations.

- **Command Context Architecture — Layered Command Context.**
  Команды используют разрешённые контекстные слои.

- **Command Context Classification — Functional Command Context.**
  Application, Module, Workspace, Entity, Selection,
  Session, Operation, Privacy и Environment.

- **Command Context Resolution — Intent-aware Command Context Resolution.**
  Mandatory Constraints → Explicit Parameters →
  Explicit Invocation Context → Compatible Active Context →
  Allowed Preferences & Defaults.

- **Command Context Capture — Reference-based Context Capture.**
  Используются Stable References и необходимые Revision Metadata.

- **Command Context Lifetime — Invocation-scoped Context Lifetime.**
  Context принадлежит конкретному Command Invocation.

- **Command Availability Architecture — Capability-aware Command Availability.**
  Available / Requires Context / Requires Parameters /
  Restricted / Temporarily Unavailable / Unsupported /
  Pending Validation.

- **Command Visibility Architecture — Context-aware Command Visibility.**
  Недоступные команды могут отображаться с объяснением.
  Privacy-restricted Presence не раскрывается.

- **Command Capability Validation — Pre-execution Capability Revalidation.**
  Context, Target, Parameters, Revision и Capability
  повторно проверяются перед исполнением.

- **Command Context Isolation — Non-leaking Command Context.**
  Независимые Scope, Selection, Draft и Session не смешиваются.

- **Palette Architecture — Unified Multi-mode Palette.**
  Search и Commands используют общую поверхность
  с независимыми контрактами.

- **Palette Mode Architecture — Explicit Discovery Modes.**
  All / Search / Commands.

- **Palette Default Mode — Unified Discovery Default.**
  Global Invocation открывает All Mode.

- **Palette Invocation Architecture — Multi-entry Unified Invocation.**
  Shortcut, Shell Control, Context Action и Workspace Invocation
  используют единый Palette Lifecycle.

- **Palette Shortcut Architecture — Semantic Shortcut Integration.**
  Cmd/Ctrl + K — предварительный Global Shortcut,
  подчинённый Platform и Interaction Contracts.

- **Palette Query Interpretation — Mode-aware Query Interpretation.**
  Query обнаруживает возможности, но не исполняет команды.

- **Command Matching — Semantic Command Matching.**
  Label, Description, Aliases, Category и разрешённый Context.

- **Command Ranking — Context-aware Deterministic Command Ranking.**
  Relevance, Context, Capability и Explicit Preferences.

- **Unified Result Composition — Type-separated Unified Results.**
  Commands и Search Results семантически и визуально различимы.

- **Unified Ranking Boundary — Independent Relevance Contracts.**
  Несопоставимые Search и Command Scores не объединяются напрямую.

- **Empty Palette Architecture — Contextual Command Discovery.**
  Empty Query отображает допустимые Contextual Capabilities,
  Favorites и Discovery Entry Points.

- **Command Suggestions — Capability-filtered Suggestions.**
  Suggestions не являются разрешением на исполнение.

- **Command Parameter Architecture — Progressive Parameter Resolution.**
  Простые параметры разрешаются внутри Palette,
  сложные передаются Domain-owned Surfaces.

- **Command Parameter Contract — Declarative Parameter Contract.**
  Identity, Type, Required State, Default Source, Validation,
  Sensitivity, Dependencies и Resolution Capability.

- **Parameter Resolution — Explicit Parameter Resolution.**
  Неоднозначные обязательные параметры требуют разрешения.

- **Parameter Interaction — Progressive Command Interaction.**
  Параметры разрешаются последовательно согласно Dependencies.

- **Complex Command Forms — Domain-owned Form Delegation.**
  Palette не дублирует предметные формы и Domain Logic.

- **Parameter Validation — Owner-defined Parameter Validation.**
  Окончательная валидация принадлежит Command Owner.

- **Parameter State Ownership — Invocation-owned Parameter State.**
  Передача параметров в Draft осуществляется явным контрактом.

- **Parameter Cancellation — Non-destructive Parameter Cancellation.**
  Cancellation не выполняет Mutation и не удаляет Protected Draft.

- **Command Preview — Capability-based Command Preview.**
  Preview не изменяет Canonical State и не является Authorization.

- **Command Execution Architecture — Coordinated Intent Execution.**
  Исполнение проходит через Command Coordinator и Owner.

- **Command Execution Identity — Stable Command Invocation Identity.**
  Command Definition, Invocation и Domain Operation
  имеют независимые Identity.

- **Command Execution Lifecycle — Explicit Command Execution Lifecycle.**
  Discover → Resolve → Parameterize → Validate →
  Coordinate → Authorize → Execute → Reconcile → Complete.

- **Command Guard Integration — Shared Command Protection Contract.**
  Используются Guard Contracts согласно §14.5.

- **Command Confirmation Architecture — Risk-proportional Command Confirmation.**
  Confirmation определяется Target, Effect и фактическим Risk.

- **Command Authorization Scope — Invocation-bound Authorization.**
  Authorization ограничена Command, Target, Parameters,
  Revision и Risk.

- **Command Execution Boundary — Owner-defined Execution Boundary.**
  Navigation, Domain, Preference и Session Operations
  используют соответствующие Commit Contracts.

- **Command Concurrency — Generation & Revision-aware Command Execution.**
  Асинхронность и конкуренция подчиняются §14.8.

- **Duplicate Command Protection — Intent & Operation-aware Deduplication.**
  Invocation Deduplication не заменяет Domain Idempotency.

- **Command Cancellation — Capability-aware Command Cancellation.**
  Palette Dismissal не отменяет независимую Domain Operation.

- **Command Outcome Model — Explicit Command Outcomes.**
  Completed / No-op / Delegated / Pending / Cancelled /
  Rejected / Failed / Partial / Reconciliation Required.
  Delegated не означает завершённую Domain Mutation.

- **Command Retry — Risk-aware Command Retry.**
  Unknown Outcome требует Reconciliation перед повтором.

- **Command Recovery — Outcome-aware Command Recovery.**
  Retry, Continue Editing, Resolve Conflict, Inspect Outcome
  и Recovery Workspace предоставляются согласно Capability.

- **Palette Surface Architecture — Adaptive Transient Command Surface.**
  Desktop Floating Surface и Compact Expanded Presentation
  подчиняются Responsive App Shell.

- **Palette Modality — Surface-stack-aware Modality.**
  Palette не обходит Active Modality и Critical Confirmation.

- **Palette Session Architecture — Independent Palette Session.**
  Mode, Query, Scope, Active Result, Parameters и Invocation References.

- **Palette Lifecycle — Explicit Palette Lifecycle.**
  Open → Activate → Discover → Resolve →
  Delegate / Execute → Reconcile → Close / Continue.

- **Palette Dismissal — Shared Surface Dismissal Contract.**
  Dismissal подчиняется §13 и §14.5.

- **Palette Execution Disposition — Outcome-defined Palette Disposition.**
  Close, Continue, Suspend и Delegate определяются Outcome.

- **Palette Surface Handoff — Coordinated Surface Handoff.**
  Surface Transition не создаёт конкурирующие Focus Traps.

- **Palette Focus Architecture — Lifecycle-bound Palette Focus.**
  Activation и Restoration соответствуют Focus Contracts §13.

- **Palette Keyboard Contract — Semantic Palette Keyboard Navigation.**
  Arrow Navigation, Explicit Enter Activation, Escape,
  Tab Navigation и IME-safe Text Input.

- **Palette Selection Stability — Identity-preserving Palette Selection.**
  Active Result определяется Stable Identity, а не List Index.

- **Palette Accessibility — Equivalent Accessible Palette Interaction.**
  Keyboard, Pointer и Assistive Technology имеют
  эквивалентные пути взаимодействия.

- **Shortcut Architecture — Context-aware Shortcut Registry.**
  Global, Module и Contextual Shortcuts используют общий контракт.

- **Shortcut Resolution — Context-aware Shortcut Arbitration.**
  Active Surface, Context, Platform Constraints и Capability
  определяют допустимую активацию.

- **Shortcut Customization — Capability-based Shortcut Customization.**
  Customization допускается без обязательного Shortcut Editor.

- **Command Favorites — Explicit Command Favorites.**
  Favorites содержат Command References, а не Authorization.

- **Command History Architecture — Explicit Opt-in Command History.**
  Persistent Command History отключена по умолчанию.

- **Command History Representation — Minimal Command History Representation.**
  Sensitive Parameters, Draft Content и Authorization исключаются.
  Повтор исторической команды является новым Intent.

- **Command Preferences — Scope-aware Command Preferences.**
  Favorites, Shortcuts и Presentation Preferences
  отделены от Invocation State.

- **Command Privacy — Privacy-aware Command Discovery & Execution.**
  Privacy применяется ко всему Command Lifecycle.

- **Command Reveal Boundary — Non-transferable Command Reveal.**
  Scoped Reveal не переносится и не продлевается.

- **Command Diagnostics — Traceable Privacy-safe Command Diagnostics.**
  Command, Invocation, Owner, Effect, Risk, Duration и Outcome
  без Sensitive Payload.

- **Command Reset & Data Control — Scoped Command Data Control.**
  History Clear, Favorites Clear и Shortcut Reset независимы
  и не изменяют Domain Data.

- **Command Extensibility — Capability-driven Command Extensibility.**
  Новые модули подключаются через публичные Registry Contracts.

- **Composite Command Architecture — Explicit Owner-mediated Workflows.**
  Cross-domain Workflows используют явного Owner,
  подтверждённые этапы и Partial Outcome Contracts.

- **Automation Boundary — Explicit Automation Authorization.**
  Command Registration не разрешает автоматическое исполнение.

- **Natural Language Boundary — Deterministic Command Interpretation.**
  Free Text обнаруживает зарегистрированные команды.
  Произвольное исполнение кода и непроверенных действий запрещено.

- **Command Failure Containment — Capability-scoped Command Failure Containment.**
  Ошибка одного Owner не отключает независимые возможности.

- **Command Performance — Correctness-preserving Command Performance.**
  Оптимизация сохраняет Integrity, Privacy и Critical Operations.

- **Command Feedback — Outcome-aware Command Feedback.**
  Feedback отражает фактический этап и подтверждённый Outcome.

- **Command Palette & Command Architecture Quality Contract —
  Invariant-based Command & Palette Validation.**
  CMD-01–08 — Architecture, Authority, Identity, Registry, Ownership;
  CMD-09–13 — Classification, Effects, Risk, Activation;
  CMD-14–22 — Context, Availability, Visibility, Revalidation;
  CMD-23–34 — Palette, Modes, Discovery, Matching, Ranking;
  CMD-35–43 — Parameters, Delegation, Validation, Preview;
  CMD-44–56 — Execution, Guards, Authorization, Concurrency,
  Deduplication, Outcomes, Retry, Recovery;
  CMD-57–67 — Surface, Modality, Lifecycle, Handoff,
  Focus, Keyboard, Selection, Accessibility;
  CMD-68–78 — Shortcuts, Favorites, History, Privacy, Data Control;
  CMD-79–85 — Extensibility, Workflows, Automation,
  Interpretation, Failure Containment, Performance, Feedback.
  Наследует NAV, STA, RTE, HST, GRD, PST, RST, SYN, CTX, SRC
  и Navigation & State Management Quality Gate (§14.12).

### 14.12. Navigation & State Management Quality Gate

#### Architecture & Governance

- **Quality Gate Architecture — Multilayer Navigation & State Validation.**
  Structural, Contract, Integration, End-to-end и System Validation
  образуют единую модель проверки.

- **Validation Philosophy — Correctness before Continuity.**
  Integrity, Privacy, Operation Safety и Validity имеют приоритет
  над Continuity и Performance.

- **Validation Scope — Unified Navigation & State Validation Scope.**
  Все контракты §14.1–14.11 и применимые зависимости §11–13.

- **Requirements Traceability — Invariant-to-evidence Traceability.**
  Requirement → Invariant → Scenario → Execution → Evidence → Status.

- **Invariant Registry — Unified Navigation & State Invariant Registry.**
  NAV, STA, RTE, HST, GRD, PST, RST, SYN, CTX, SRC, CMD и NSQ.
  Существующие инварианты не дублируются.

- **Validation Ownership — Layer-aligned Validation Ownership.**
  Owners проверяют собственные контракты; Integration и System
  Validation проверяют межконтрактные гарантии.

- **Validation Independence — Implementation-independent Acceptance.**
  Соответствие определяется подтверждёнными гарантиями,
  а не выбором библиотеки или внутренней реализации.

#### Risk, Coverage & Acceptance

- **Validation Risk Architecture — Risk-based Validation Coverage.**
  Все применимые инварианты проверяются с глубиной,
  пропорциональной последствиям нарушения.

- **Validation Severity — Impact-based Violation Classification.**
  P0 Critical / P1 High / P2 Medium / P3 Low.
  Severity определяется фактическим воздействием.

- **Coverage Architecture — Invariant-driven Coverage.**
  Code Coverage не заменяет Contract и Scenario Coverage.

- **Scenario Classification — Functional Validation Scenario Matrix.**
  Nominal / Boundary / Negative / Interrupted / Concurrent /
  Recovery / Compatibility / Privacy / Accessibility.

- **Scenario Combination — Risk-based Interaction Coverage.**
  Обязательны комбинации контрактов, создающие существенные риски.

- **Acceptance Architecture — Evidence-based Acceptance Gate.**
  Passed / Conditional / Failed / Not Verified / Not Applicable.
  Not Applicable требует обоснования; отсутствие проверки
  не является основанием для неприменимости.

- **Blocking Criteria — Integrity-first Release Blocking.**
  P0/P1 в заявленной области, неподтверждённые критические
  гарантии и нарушения обязательных Integrity, Privacy,
  Operation Safety и Accessibility Contracts блокируют релиз.

- **Capability Acceptance — Capability-scoped Acceptance.**
  Implemented / Partially Implemented / Planned /
  Unsupported / Disabled.
  Реализованные возможности подчиняются всем применимым
  контрактам; Planned не считается Implemented.

#### Structural & Contract Validation

- **Architecture Validation — Structural Boundary Validation.**
  Authority Boundaries, Public Dependencies, Domain Independence
  и отсутствие циклических зависимостей.

- **State Ownership Validation — Logical Authority Validation.**
  Owner, Scope, Lifecycle, Mutation Contract и Validity.

- **Contract Validation — Declarative Contract Conformance.**
  Проверка полноты, совместимости и допустимости регистрации
  декларативных контрактов.

- **Identity Validation — Stable Semantic Identity Validation.**
  Uniqueness, Stability, Namespace, Scope Compatibility
  и отсутствие повторного использования удалённой Entity Identity.

- **Dependency Validation — Explicit Dependency Validation.**
  Derived State, Indexes, Projections и Restoration Records
  проверяются относительно объявленных зависимостей.

- **Lifecycle Validation — State-transition Contract Validation.**
  Допустимые и запрещённые переходы состояния.

- **Mutation Validation — Owner-mediated Mutation Verification.**
  Owner Authority, Preconditions, Domain Invariants
  и Commit Boundary обязательны для Canonical Mutation.

#### Navigation, Routing & History

- **Navigation Validation — Intent-to-commit Scenario Validation.**
  Intent, Resolution, Coordination, Commit, Activation,
  Cancellation, Supersession и Recovery.

- **Route Validation — Semantic Route Resolution Matrix.**
  Explicit Destination, Invalid Parameters, Unknown Route,
  Scope Mismatch, Entity Not Found и Resource Unavailability.

- **Addressability Validation — Canonical Address Round-trip Validation.**
  Семантическая эквивалентность Serialization и Resolution;
  исключение запрещённого Sensitive и Transient State.

- **History Validation — Semantic History Sequence Validation.**
  Push, Replace, Traverse, Preserve и Forward Invalidation.

- **Platform History Validation — Platform Reconciliation Scenarios.**
  Согласование Platform History, URL и Canonical Context
  после Traversal, Cancellation и Failure.

- **Navigation Transaction Validation — Commit-boundary Validation.**
  Независимая проверка Pre-commit и Post-commit Outcomes.

- **Intent Arbitration Validation — Deterministic Intent Arbitration.**
  Deduplication, Supersession и Single Active Commit Authority.

#### Guards, Surfaces & Protected State

- **Guard Validation — Risk-aware Guard Scenario Validation.**
  Allow / Requires Decision / Defer / Block / Failed.

- **Guard Decision Validation — Revision-bound Decision Validation.**
  Decision Scope, Target, Revision и Risk повторно проверяются.

- **Surface Coordination Validation — Cross-surface Lifecycle Validation.**
  Preserve / Adapt / Suspend / Close / Defer / Block.

- **Dirty-state Validation — Protected Draft Scenario Matrix.**
  Navigation, Failed Save, Cancellation, Conflict,
  Suspension, Responsive Adaptation и Recovery.

- **Operation Protection Validation — Operation-aware Exit Validation.**
  Surface Dismissal не отменяет независимую Domain Operation.

- **Confirmation Validation — Non-duplicating Confirmation Validation.**
  Один Intent не создаёт повторных подтверждений
  эквивалентного риска.

- **Interaction Continuity Validation — Semantic Interaction Continuity.**
  Focus, Scroll, Selection, Draft и Session восстанавливаются
  согласно семантическим контрактам.

#### Persistence, Restoration & Recovery

- **Persistence Validation — Contract-based Persistence Validation.**
  Allowlist, Storage Identity, Durability, Version,
  Revision, Retention и Recovery.

- **Durability Validation — Risk-tiered Durability Verification.**
  D0 Volatile / D1 Best-effort / D2 Protected / D3 Critical.
  Persisted State требует соответствующего подтверждения.

- **Session Lifecycle Validation — Protected Session Lifecycle Validation.**
  Protected State сохраняется при освобождении Runtime Resources.

- **Restoration Validation — Priority-based Restoration Scenarios.**
  Explicit Intent, History, Session, Working State,
  Preferences, Defaults и Mandatory Constraints.

- **Invalidation Validation — Dependency-bound Invalidation Verification.**
  Инвалидируется минимальная затронутая область.

- **Migration Validation — Non-destructive Compatibility Validation.**
  Compatible, Incompatible и Interrupted Migration.

- **Storage Failure Validation — Deterministic Storage Failure Injection.**
  Read Failure, Write Failure, Capacity, Unavailability
  и Interrupted Operations.

- **Reset Validation — Scope-safe Reset Validation.**
  View, Workspace, Preference, Session, Module Data
  и Application Data Reset проверяются независимо.

- **Recovery Validation — Verified Recovery Completion.**
  Recovery завершается после подтверждения согласованности.

#### Synchronization & Concurrency

- **Concurrency Validation Architecture —
  Deterministic Concurrency & Fault Injection.**
  Контролируемый порядок событий и завершения операций;
  Stress Testing применяется дополнительно.

- **Revision Validation — Revision-aware Consistency Validation.**
  Schema, Entity, Domain, Draft, Persistence, Projection
  Revisions и Execution Generations проверяются независимо.

- **Atomicity Validation — Domain Transaction Integrity Validation.**
  Critical Preconditions, Domain Mutations и Commit Evidence
  проверяются в соответствующей Transaction Boundary.

- **Conflict Validation — Semantic Conflict Scenario Matrix.**
  Revision, Field, Invariant, Identity, Scope, Deletion,
  Schema, Lifecycle и Durability Conflicts.

- **Asynchronous Validation — Out-of-order Result Validation.**
  Stale Results не заменяют актуальное состояние;
  подтверждённые Operation Outcomes не игнорируются.

- **Idempotency Validation — Duplicate Execution Protection.**
  Повтор одного Operation Intent не дублирует Domain Mutation.

- **Unknown Outcome Validation — Reconciliation-before-retry Validation.**
  Unknown Outcome разрешается до повторного исполнения.

- **Notification Validation — Duplicate & Missing Notification Validation.**
  Duplicate, Missing, Delayed и Out-of-order Notifications.

- **Projection Validation — Dependency-consistent Projection Validation.**
  Projection Publication требует совместимых Dependency Revisions.

- **Multi-instance Validation — Independent Runtime Scenario Matrix.**
  Concurrent Editing, Operation Recovery, Privacy Changes,
  Reset, Resume, Schema Compatibility и Context Isolation.

- **Resource Lifecycle Validation —
  Subscription & Resource Lifecycle Validation.**
  Неактуальные ресурсы освобождаются без нарушения
  независимых защищённых операций.

#### Cross-module, Search & Commands

- **Cross-module Validation — Public Contract Integration Validation.**
  Public Dependencies, Owner Authority и Module Independence.

- **Relationship Validation — Reference & Relationship Integrity Validation.**
  Stable References, Scope Changes, Unavailability,
  Deletion и Relationship Reconciliation.

- **Context Transfer Validation — Semantic Context Transfer Matrix.**
  Compatibility, Transformation, Priority, Isolation,
  Transfer Removal и Privacy.

- **Return Navigation Validation — Revalidated Origin Scenarios.**
  Origin Identity, Availability, Revision и Contextual Fallback.

- **Composite Workflow Validation — Explicit Partial-outcome Validation.**
  Confirmed Stages, Partial Outcomes и Recovery;
  глобальная атомарность не предполагается.

- **Search Index Validation — Derived Index Consistency Validation.**
  Incremental Update, Invalidation, Rebuild и Recovery.

- **Search Query Validation — Deterministic Search Scenario Matrix.**
  Matching, Aliases, Multilingual Search, Scope, Filters,
  Ranking и Progressive Results.

- **Search Result Validation — Reference-based Result Activation Validation.**
  Result References повторно разрешаются перед активацией.

- **Command Registry Validation — Declarative Command Registry Validation.**
  Identity, Owner, Capability, Parameters, Risk и Execution.

- **Command Execution Validation — Intent-to-outcome Command Validation.**
  Полный Lifecycle, Delegation, Cancellation,
  Partial Outcome и Reconciliation.

- **Command Authorization Validation — Effect-bound Authorization Validation.**
  Authorization ограничена Invocation, Target,
  Parameters, Revision и Risk.

- **Palette Validation — Unified Discovery Interaction Validation.**
  Modes, Parameter Resolution, Selection Stability,
  Surface Handoff и Accessibility.

- **Shortcut Validation — Contextual Shortcut Conflict Validation.**
  Modality, Context, Platform, Text Input и IME.

- **Automation Boundary Validation —
  Explicit Automation Authorization Validation.**
  Automation не обходит Owner, Capability, Authorization,
  Privacy и Operation Contracts.

#### Privacy, Accessibility & Platform

- **Privacy Validation Architecture —
  Cross-representation Privacy Validation.**
  URL, History, Persistence, Index, Commands,
  Diagnostics и Accessibility Representations.

- **Indirect Disclosure Validation — Side-channel Disclosure Validation.**
  Matching, Counts, Ranking, Snippets, Visibility
  и Announcements не раскрывают запрещённые данные.

- **Reveal Lifecycle Validation — Scoped Reveal Boundary Validation.**
  Duration, Scope, Expiration и Non-transferability.

- **Accessibility Validation — Equivalent Navigation & Command Paths.**
  Keyboard, Pointer и Assistive Technology.

- **Focus Validation — Lifecycle-based Focus Verification.**
  Commit, Cancellation, Handoff, Recovery и Responsive Adaptation.

- **Responsive State Validation —
  Presentation-independent State Continuity.**
  Presentation Changes не создают новый Navigation Context
  и не уничтожают Protected State.

- **Platform Validation — Tiered Runtime Compatibility Validation.**
  Поддерживаемые Browser и PWA Environments проверяются
  в соответствии с заявленными возможностями.

- **Offline Validation — Local-only Offline Capability Validation.**
  Offline Launch, Navigation, Local Operations и Recovery
  проверяются в пределах заявленных Offline Capabilities.

#### Test Data, Tooling & Performance

- **Test Data Architecture — Synthetic State Stress Matrix.**
  Empty / Standard / Dense / Ambiguous / Stale /
  Conflicting / Interrupted / Sensitive / Incompatible.

- **Validation Tooling Architecture —
  Existing-stack Validation Architecture.**
  Node Test Runner, fake-indexeddb, Playwright,
  Browser DevTools, Accessibility Tooling и Manual Validation.
  Simulated Storage не заменяет реальные Browser Tests.
  Новые зависимости требуют отдельного утверждения.

- **Test Isolation — Deterministic Test Isolation.**
  Контролируемые Initial State, Test Data и Dependencies.

- **Fault Injection — Controlled Failure Simulation.**
  Storage, Resolution, Availability, Execution
  и Change Propagation Failures.

- **Performance Validation — Correctness-preserving Performance Validation.**
  Navigation Latency, Restoration Cost, Search Responsiveness,
  Command Resolution, Projection Cost и Resource Retention.

- **Performance Budget Boundary — Evidence-based Budget Definition.**
  Числовые бюджеты определяются на основе измерений
  и репрезентативных нагрузок.

- **Diagnostic Validation — Privacy-safe Diagnostic Evidence.**
  Test Reports и Diagnostics исключают реальные Sensitive
  Payload и Protected Draft Content.

#### Regression & Release Acceptance

- **Regression Architecture — Continuous Invariant Regression.**
  Изменение контрактов требует повторной проверки
  затронутых инвариантов.

- **Change Impact Validation — Dependency-aware Regression Selection.**
  Учитываются прямые и транзитивные зависимости.

- **Evidence Architecture — Traceable Validation Evidence.**
  Invariant, Scenario, Environment, Expected Outcome,
  Actual Outcome и Status.

- **Exception Governance — Explicit Conditional Acceptance.**
  Scope, Reason, Risk, Mitigation и Resolution Conditions.
  Обязательные гарантии Integrity, Privacy, Operation Safety
  и Accessibility не отменяются исключениями.

- **Audit Reconciliation — Requirement-to-audit Traceability.**
  Design Status и Implementation Status независимы.
  Design Resolution не означает Verified Implementation.

- **Release Acceptance — Capability-scoped Release Quality Gate.**
  Приёмка ограничена заявленным объёмом возможностей,
  но не ослабляет применимые обязательные контракты.

- **Quality Gate Governance — Continuous Architecture Governance.**
  Validation и Regression являются постоянной частью
  развития приложения.

- **Navigation & State Management Quality Contract —
  Unified Invariant-based Acceptance.**
  NSQ-01–07 — Architecture & Governance;
  NSQ-08–15 — Risk, Coverage & Acceptance;
  NSQ-16–22 — Structural & Contract Validation;
  NSQ-23–29 — Navigation, Routing & History;
  NSQ-30–36 — Guards, Surfaces & Protected State;
  NSQ-37–45 — Persistence, Restoration & Recovery;
  NSQ-46–56 — Synchronization & Concurrency;
  NSQ-57–70 — Cross-module, Search & Commands;
  NSQ-71–78 — Privacy, Accessibility & Platform;
  NSQ-79–85 — Test Data, Tooling & Performance;
  NSQ-86–92 — Regression & Release Acceptance.

  NSQ определяет процесс подтверждения соответствия
  предметным инвариантам NAV–CMD и не заменяет их.

  Architecture Approval ≠ Implementation Verification.

## 15. Data Presentation & Analytics

### 15.1. Data Presentation Principles & Architecture

- **Analytical Architecture — Federated Analytical Architecture.** Модули владеют предметной аналитикой и используют общие аналитические контракты без централизации предметной логики.
- **Presentation Philosophy — Meaning-first Presentation.** Корректность, предметный смысл и интерпретируемость данных имеют приоритет над визуальной формой.
- **Analytical Responsibility — Layer-aligned Analytical Responsibility.** Предметная семантика, контракты, вычисления, проекции, представление и взаимодействие имеют явные логические границы ответственности.
- **Analytical Authority — Domain-owned Analytical Semantics.** Предметный владелец определяет семантику метрик, источники, формулы, единицы и ограничения вычислений.
- **State Classification — Explicit Analytical State Separation.** Canonical Domain State, Analytical Definition, Analytical Context, Derived Analytical State и Presentation State логически разделены. Производные результаты не являются альтернативным источником канонических данных.
- **Contract Architecture — Composable Analytical Contracts.** Обязательное универсальное ядро дополняется контрактами применимых аналитических возможностей.
- **Representation — Representation-independent Analytics.** Предметный смысл результата независим от способа отображения. Эквивалентные представления используют согласованные определения, контексты и зависимости.
- **Context Ownership — Scope-owned Analytical Context.** Аналитический контекст имеет явного владельца. Связанные представления могут разделять контекст; независимые области сохраняют собственный.
- **Cross-module Analytics — Federated Analytical Composition.** Межмодульная аналитика использует публичные контракты и разрешённые проекции без передачи владения предметными данными.
- **Compatibility — Explicit Semantic Compatibility.** Сравнение, объединение и агрегация требуют подтверждённой предметной совместимости.
- **Integrity — Inherited Analytical Integrity.** Аналитические результаты наследуют применимые гарантии §11, включая доступность, качество, полноту и ограничения исходных данных.
- **Consistency — Revision-consistent Analytical Presentation.** Взаимосвязанные результаты используют согласованные зависимости и публикуются после применимой валидации согласно §14.
- **Privacy — End-to-end Analytical Privacy.** Central Privacy Authority применяется ко всем аналитическим представлениям, проекциям и производным раскрытиям чувствительных данных.
- **Transparency — Progressive Analytical Transparency.** Необходимый контекст доступен непосредственно в представлении; методы, источники и детализация раскрываются прогрессивно. Критические ограничения достоверности не скрываются.
- **Capabilities — Capability-based Analytics.** Аналитические возможности явно декларируются и применяются только в поддерживаемом объёме.
- **Extensibility — Contract-driven Analytical Extensibility.** Новые модули, метрики, единицы и представления интегрируются через расширение применимых контрактов.
- **Performance — Correctness-preserving Analytical Performance.** Оптимизация не нарушает семантику, точность, целостность, приватность и согласованность результатов.
- **Implementation — Progressive Contract-based Implementation.** Возможности внедряются постепенно. Все реализованные возможности соблюдают применимые обязательные контракты.
- **Quality Gate — Contract-based Analytical Architecture Validation.** Приёмка проверяет владение семантикой, границы ответственности, независимость представлений, совместимость, согласованность, целостность, приватность и соответствие заявленным возможностям согласно §15.12.

Логические архитектурные границы не предписывают физическую структуру сервисов, хранилищ или файлов. Применяются ранее утверждённые контракты §05, §09 и §11–14.

### 15.2. Numeric Formatting, Precision & Units

#### Numeric Foundation

- **Numeric Architecture — Semantic Numeric Architecture.** Общие числовые контракты сохраняют предметную семантику значений.
- **Value Classification — Semantic Numeric Types.** Числовые типы определяют применимые правила вычисления, сравнения, точности и представления. Классификация расширяема.
- **Representation — Canonical, Computational & Display Separation.** Канонические, вычислительные и отображаемые значения логически разделены. Форматированные значения не являются источником вычислений.
- **Storage — Domain-owned Numeric Storage.** Способ хранения определяется предметным контрактом с сохранением необходимых гарантий точности.

#### Locale & Formatting

- **Locale — Configurable Formatting Locale.** Локаль форматирования является централизованным пользовательским предпочтением, независимым от языка интерфейса и предметного контекста.
- **Locale Resolution — Deterministic Locale Resolution.** Приоритет: явное предпочтение → поддерживаемая системная локаль → en-US.
- **Formatting — Native-first Formatting Architecture.** Используются общие контракты форматирования на основе стандартных возможностей платформы и необходимых предметных расширений.
- **Parsing — Locale-aware Validated Parsing.** Ввод, промежуточное состояние поля и подтверждённое значение разделены. Неоднозначный ввод требует разрешения; пустое поле не интерпретируется как ноль.

#### Precision & Rounding

- **Precision — Semantic Precision Contract.** Source, Storage, Computational и Display Precision разделены. Представление не создаёт ложной точности.
- **Display Precision — Contextual Display Precision.** Точность определяется типом значения, предметной семантикой и контекстом представления.
- **Rounding — Purpose-bound Rounding.** Display, Computational и Domain Rounding имеют явные правила. Стандартное округление отображения — Half Expand; предметные исключения определяются отдельно.
- **Rounding Boundary — Late Rounding by Default.** Округление выполняется на установленной границе вычисления или представления. Промежуточное округление допускается по предметному контракту.
- **Reconciliation — Precision-aware Reconciliation.** Корректный итог сохраняется независимо от округления составляющих. Значимые расхождения объясняются без произвольного изменения значений.
- **Approximation — Explicit Approximation Semantics.** Округление представления, компактное форматирование и приблизительность исходного значения семантически различаются.

#### Signs, Ratios & Numeric States

- **Sign — Semantic Sign Presentation.** Знаки отражают предметную семантику. Используется математический минус; положительный знак применяется при значимом направлении изменения.
- **Direction — Direction–Evaluation Separation.** Математическое направление и предметная оценка независимы. При отсутствии определённой оценки применяется нейтральное представление.
- **Availability — Explicit Numeric Availability.** Подтверждённый ноль, недоступность, неприменимость, ошибка, загрузка и частичный результат различаются согласно §11. Отрицательный ноль нормализуется, если не имеет отдельной семантики.
- **Percentage — Explicit Percentage Semantics.** Процент имеет определённый предметный смысл, основание и допустимый диапазон.
- **Percentage Points — Explicit Relative & Absolute Difference.** Относительное изменение и абсолютная разница процентных значений не взаимозаменяемы.
- **Denominator — Explicit Denominator Contract.** Относительные метрики определяют знаменатель, правила включения и условия применимости. Деление на ноль не подменяется произвольным числовым результатом.

#### Units & Measurement

- **Unit Architecture — Extensible Semantic Unit Architecture.** Единицы используют расширяемые семантические контракты и явные условия совместимости.
- **Unit Identity — Stable Semantic Unit Identity.** Идентичность единицы независима от локализованного обозначения.
- **Unit Preferences — Hierarchical Unit Preferences.** Приоритет: разрешённая единица аналитического контекста → предметное предпочтение → глобальное предпочтение → предметное значение по умолчанию.
- **Conversion — Validated Semantic Conversion.** Преобразования используют подтверждённые правила и исходные значения без накопления ошибок отображения. Валютная оценка регулируется §15.3.
- **Compound Units — Semantic Compound Units.** Составные единицы определяются предметной семантикой и применимыми формулами.
- **Unit Presentation — Contextual Unit Placement.** Единица однозначно доступна в значении, заголовке, оси или серии независимо от геометрии представления.

#### Numeric Presentation & Adaptation

- **Compact Formatting — Context-bound Compact Formatting.** Сокращение разрешено в поддерживаемых аналитических представлениях с доступом к точному значению. В операционных таблицах, полях ввода и точной детализации сокращение запрещено.
- **Compact Scale — Locale-aware Compact Scale.** Масштабы и сокращения учитывают локаль, предметную семантику и границы округления.
- **Typography — Role-based Numeric Typography.** Числовые роли используют утверждённую типографику §05. Значимые знаки и единицы сохраняются.
- **Adaptation — Precision-preserving Numeric Adaptation.** Длинные значения адаптируются согласно §12 без произвольного масштабирования, обрезания значимых цифр и потери доступа к точному значению.
- **Alignment — Semantic Numeric Alignment.** Сопоставимые числовые значения используют согласованное форматирование и правое выравнивание; десятичное выравнивание применяется по необходимости.
- **Consistency — Unified Numeric Presentation Contract.** Эквивалентные представления используют согласованные значения, единицы, оценки, контексты и ревизии. Различия допускаются только в разрешённом форматировании и детализации.
- **Accessibility & Privacy — Accessible & Privacy-safe Numeric Representation.** Значение, знак, единица и предметная оценка имеют эквивалентное доступное представление. Применяются контракты §11 и §13 без косвенного раскрытия чувствительных данных.
- **Quality Gate — Semantic Numeric Contract Validation.** Проверяются локализация, ввод, точность, округление, доступность, знаменатели, преобразования, компактное представление, адаптация, согласованность, доступность интерфейса и приватность согласно §15.12.

### 15.3. Currency & Monetary Presentation

#### Monetary Foundation

- **Monetary Architecture — Native Multi-currency Architecture.** Денежные значения сохраняют исходную валюту. Аналитическая конвертация использует явно определённые основания оценки.
- **Value Contract — Currency-bound Monetary Value.** Денежное значение имеет валютную идентичность, предметную семантику, точность, доступность и происхождение.
- **Currency Identity — Stable Currency Identity.** Стандартные валюты идентифицируются кодами ISO 4217. Символ валюты не является её идентификатором.
- **Representation — Explicit Monetary Representation Separation.** Исходное значение, историческая оценка, текущая оценка и форматированное представление логически разделены.
- **Authority — Domain-owned Monetary Authority.** Предметные модули владеют денежной семантикой собственных данных. Общая валютная инфраструктура не получает полномочий над каноническими финансовыми операциями.

#### Currency Context & Preferences

- **Currency Roles — Role-based Currency Architecture.** Original, Account, Obligation, Base, Presentation и Settlement Currency имеют независимую семантику.
- **Base Currency — Configurable Base Currency.** Основная валюта является пользовательским предпочтением финансового контекста. Текущая конфигурация — USD.
- **Presentation Currency — Hierarchical Currency Resolution.** Приоритет: явная аналитическая валюта → предметное предпочтение → основная валюта → исходная валюта, если единая оценка не требуется. Недоступная оценка не подменяется другой валютой.
- **Preference Changes — Non-destructive Currency Preference Changes.** Изменение валютных предпочтений не изменяет исходные суммы, валюты операций, счетов, обязательств и подтверждённые исторические курсы.

#### Monetary Precision & Formatting

- **Storage — Currency-aware Minor Unit Storage.** Канонические денежные суммы хранятся в целочисленных минимальных денежных единицах с учётом валютного масштаба.
- **Computation — Precision-safe Monetary Computation.** Вычисления сохраняют необходимую точность сумм и курсов без незаметной потери значимых разрядов.
- **Rounding — Domain-bound Monetary Rounding.** Предметное округление определяется назначением вычисления. Округление отображения наследуется из §15.2.
- **Display Precision — Currency-aware Display Precision.** Точность определяется валютой и назначением представления. Точные представления сохраняют необходимую дробную часть.
- **Formatting — Locale-aware Monetary Formatting.** Денежное форматирование учитывает валютную идентичность и локаль.
- **Disambiguation — Context-aware Currency Disambiguation.** Валютное обозначение должно быть однозначным. При неоднозначности символа используется валютный код или эквивалентный контекст.

#### Exchange Rate Architecture

- **Rate Architecture — Temporal Exchange Rate Architecture.** Валютный курс имеет собственную временную семантику, происхождение и условия применимости.
- **Rate Contract — Explicit Exchange Rate Semantics.** Курс определяет валютную пару, направление, значение, время применимости, источник, точность и доступность.
- **Rate Sources — Provenance-aware Hybrid Rates.** Допускаются подтверждённые транзакционные, ручные, справочные, внешние и производные курсы. Внешнее получение подчиняется Controlled Connectivity.
- **Rate Resolution — Purpose-bound Rate Resolution.** Источник курса определяется назначением оценки. Недоступный курс не заменяется произвольным значением.
- **Derived Rates — Validated Exchange Rate Derivation.** Обратные и кросс-курсы используют разрешённые формулы, совместимые источники и временные условия с сохранением происхождения.
- **Rate Freshness — Contextual Rate Freshness.** Current, Historical, Stale, Unavailable и Invalid различаются относительно назначения оценки. Исторический курс не считается устаревшим исключительно вследствие возраста.

#### Monetary Valuation

- **Valuation Architecture — Explicit Multi-basis Valuation.** Original, Historical, Current и поддерживаемая Scenario Valuation имеют независимые основания оценки.
- **Historical Valuation — Immutable Historical Valuation.** Подтверждённая историческая оценка сохраняет применённый курс и происхождение. Исправление выполняется через разрешённую предметную операцию.
- **Current Valuation — Non-destructive Current Revaluation.** Текущая переоценка является производным состоянием и не изменяет исходные операции или исторические оценки.
- **Valuation Time — Explicit Valuation Time.** Время операции, расчёта, применимости и получения курса, а также момент оценки семантически разделены.
- **Valuation Consistency — Basis-consistent Monetary Analytics.** Различные основания оценки не смешиваются без явно определённой предметной формулы.
- **Valuation Difference — Explicit Valuation Difference Classification.** Движение средств, доходы и расходы, реализованные валютные разницы, изменения текущей оценки и комиссии различаются согласно предметным контрактам.

#### Monetary Aggregation & Integrity

- **Aggregation — Valuation-aware Monetary Aggregation.** Объединение требует совместимости валюты представления, основания оценки, временного контекста и предметной семантики.
- **Availability — Explicit Monetary Availability Inheritance.** Недоступная валютная оценка не интерпретируется как отсутствие средств или подтверждённый ноль.
- **Partial Aggregation — Explicit Partial Monetary Aggregation.** Подтверждённый подытог представляется отдельно от недоступного полного результата с указанием покрытия и причины неполноты.
- **Conversion — Valuation–Transaction Separation.** Аналитическая конвертация и фактические валютные операции имеют независимую семантику. Оценка не создаёт канонических операций.
- **Financial Semantics — Preserved Financial Domain Semantics.** Валютная аналитика сохраняет действующие финансовые инварианты AGENTS.md, включая классификацию переводов, погашения основного долга, процентов, комиссий и прогнозов.
- **Reconciliation — Provenance-preserving Monetary Reconciliation.** Итоги прослеживаются до исходных сумм, валют, курсов и правил округления. Фактические суммы расчёта не подменяются справочными оценками.

#### Monetary Presentation

- **Disclosure — Progressive Monetary Disclosure.** Валюта, основание оценки и критические ограничения доступны непосредственно; источники, курсы и методы раскрываются прогрессивно.
- **Dual Representation — Contextual Dual Monetary Representation.** Исходная и конвертированная суммы могут отображаться совместно с контекстным приоритетом без двойного учёта.
- **Tables — Currency-aware Monetary Tables.** Смешанные валюты имеют однозначную идентичность. Агрегация и сортировка используют семантически корректные основания.
- **Visualization — Valuation-aware Monetary Visualization.** Денежные серии определяют валюту, основание оценки и временной контекст. Различимость не зависит исключительно от цвета.
- **Consistency — Unified Monetary Presentation Contract.** Finance, Overview и другие представления используют согласованные денежные определения, оценки и ревизии.
- **Privacy & Accessibility — End-to-end Monetary Privacy & Accessibility.** Исходные и производные денежные представления соблюдают §11 и §13 без косвенного раскрытия чувствительных значений.

#### Governance

- **Capabilities — Capability-based Monetary Support.** Валютные возможности внедряются постепенно согласно заявленным контрактам. Кросс-курсы, внешние источники и сценарная оценка не являются обязательными возможностями первого релиза.
- **Quality Gate — Monetary Integrity & Valuation Validation.** Проверяются валютная идентичность, точность, происхождение и применимость курсов, историческая неизменность, корректность переоценки, агрегация, доступность, финансовые инварианты, согласованность представлений, приватность и доступность интерфейса согласно §15.12.

### 15.4. Temporal Model & Period Architecture

#### Temporal Foundation

- **Architecture — Semantic Temporal Architecture.** Общая временная инфраструктура сохраняет предметную семантику временных значений.
- **Classification — Semantic Temporal Types.** Date, Instant, Local DateTime, Zoned DateTime, Time of Day, Duration, Calendar Duration, Interval и Recurrence имеют независимые контракты.
- **Representation — Canonical, Resolved & Display Temporal Separation.** Канонические, разрешённые и отображаемые временные значения логически разделены.
- **Storage — Semantic Temporal Storage.** Хранение определяется временным типом и предметным контрактом. Календарная дата не подменяется искусственным Instant.
- **Authority — Domain-owned Temporal Semantics.** Предметный модуль определяет временные атрибуты, их назначение и применимость.
- **Precision — Semantic Temporal Precision.** Временная точность сохраняет семантику источника без создания ложной детализации.

#### Calendar & Timezone

- **Calendar — Shared Calendar Contract.** Общая календарная семантика допускает разрешённые пользовательские и предметные настройки. Базовый календарь — Gregorian.
- **Timezone — Explicit Timezone Context.** Часовой пояс является явным параметром применимого временного контекста.
- **Timezone Identity — Stable Timezone Identity.** Именованные часовые пояса используют идентификаторы IANA.
- **Timezone Resolution — Hierarchical Timezone Resolution.** Приоритет: явная аналитическая зона → предметное предпочтение → глобальное предпочтение → системная зона → UTC. Закреплённая предметная зона не переопределяется.
- **Timezone Changes — Non-destructive Timezone Changes.** Изменение предпочтений не изменяет канонические моменты, календарные даты и закреплённые зоны; зависимые проекции пересчитываются.
- **Transitions — Transition-aware Temporal Resolution.** Неоднозначное и несуществующее локальное время разрешается согласно явному контракту без неявного изменения намерения.
- **Boundaries — Configurable Calendar Boundaries.** Стандартные календарные границы определяются применимым календарём. Начало недели по умолчанию — Monday. Предметные циклы имеют независимые границы.
- **Week Identity — Explicit Week Identity.** Неделя идентифицируется календарными границами и применимым правилом нумерации. ISO Week использует соответствующий week-year.

#### Temporal Intervals

- **Intervals — Half-open Interval.** Стандартные вычислительные интервалы используют включённую начальную и исключённую конечную границу.
- **Boundary Resolution — Calendar-aware Boundary Resolution.** Календарные границы разрешаются в применимом календарном и часовом контексте.
- **Date Ranges — Inclusive Display, Half-open Computation.** Пользовательские диапазоны календарных дат с включённым последним днём преобразуются в эквивалентные полуоткрытые интервалы.
- **Validation — Validated Temporal Intervals.** Проверяются границы, временные типы, зона, продолжительность и предметная применимость.
- **Membership — Domain-bound Temporal Membership.** Включение сущности в период определяется предметным временным атрибутом и правилом включения.
- **Allocation — Explicit Temporal Allocation.** Пересекающие границы сущности распределяются согласно контракту метрики без несанкционированного двойного учёта.

#### Period Architecture

- **Periods — Semantic & Resolved Period Architecture.** Семантическое намерение периода отделено от вычисленных границ.
- **Classification — Explicit Period Types.** Absolute, Relative Calendar, Rolling, To-date, Custom Range, All Time и Domain-defined Period имеют явную семантику.
- **Calendar Periods — Calendar-aligned Periods.** Календарные периоды используют естественные границы применимого календаря.
- **Rolling Windows — Explicit Rolling Window Semantics.** Календарные дни, завершённые календарные дни и непрерывная прошедшая продолжительность не взаимозаменяемы.
- **Relative Resolution — Reference-bound Period Resolution.** Связанные периоды разрешаются относительно согласованного Reference Time.
- **Presets — Shared Presets with Domain Extensions.** Общие семантические пресеты допускают предметные расширения.
- **Defaults — Domain-aware Default Period.** Период по умолчанию определяется предметным контекстом и применимыми предпочтениями.
- **All Time — Explicit Historical Coverage.** Вся доступная применимая история не интерпретируется как доказательство полноты исторических данных.

#### Completion & Coverage

- **Completion — Explicit Period Completion State.** Completed, In Progress, Future и Mixed различаются согласно временному контексту.
- **Partial Periods — Explicit Partial Period Presentation.** Незавершённость периода учитывается в представлении и интерпретации метрики.
- **Coverage — Temporal Completion–Coverage Separation.** Завершённость периода, покрытие данных и доступность метрики являются независимыми характеристиками.
- **Future Coverage — Future Interval Semantic Separation.** Будущая часть периода не интерпретируется как подтверждённый ноль фактической активности.
- **Gaps — Explicit Temporal Gap Semantics.** Подтверждённое отсутствие активности, отсутствующие данные, отсутствие отслеживания, неприменимость и будущее различаются.

#### Temporal Comparison

- **Comparison — Semantic Comparison Period Resolution.** Период сравнения имеет самостоятельное семантическое определение.
- **Incomplete Comparison — Matched Elapsed Comparison by Default.** Для применимых накопительных метрик незавершённый период по умолчанию сравнивается с сопоставимой прошедшей частью базового периода.
- **Unequal Periods — Explicit Period Length Compatibility.** Различия продолжительности учитываются согласно контракту метрики. Нормализация не применяется неявно.
- **Calendar Shifting — Validated Calendar Shifting.** Календарные смещения учитывают допустимые даты. Обычная календарная навигация ограничивается последним допустимым днём целевого месяца с сохранением намерения при необходимости.

#### Duration & Arithmetic

- **Duration — Elapsed & Calendar Duration Separation.** Фактическая и календарная продолжительность имеют независимую семантику.
- **Duration Meaning — Explicit Duration Meaning.** Elapsed, Active, Moving, Paused и Scheduled Duration используются согласно предметным определениям.
- **Duration Formatting — Contextual Duration Formatting.** Продолжительность форматируется согласно назначению и не интерпретируется как время суток.
- **Arithmetic — Type-aware Temporal Arithmetic.** Временные операции определяются семантикой операндов без неоднозначных неявных преобразований.

#### Context & Lifecycle

- **Ownership — Scope-owned Temporal Context.** Временной контекст принадлежит соответствующей аналитической области согласно §14 и §15.1.
- **Persistence — Semantic Period Persistence.** Относительные периоды сохраняют семантическое намерение; абсолютные периоды сохраняют конкретные границы.
- **Restoration — Validated Temporal Restoration.** Восстановление проверяет применимость периода, календаря, зоны, источников и актуальность разрешённых границ. Явное навигационное намерение имеет приоритет.
- **Transfer — Explicit Semantic Period Transfer.** Semantic, Resolved и Source-bound Transfer имеют независимые контракты. Временный переход не изменяет постоянное предпочтение неявно.
- **Rollover — Boundary-aware Temporal Refresh.** Относительные периоды обновляются при значимых временных переходах и восстановлении приложения.
- **Clock — Consistent Reference Clock.** Wall Clock, Reference Time и Monotonic Time различаются. Связанные вычисления используют согласованный временной контекст.
- **Invalidation — Dependency-aware Temporal Invalidation.** Временные изменения инвалидируют только зависимые аналитические проекции.

#### Presentation & Governance

- **Formatting — Locale-aware Temporal Formatting.** Даты, время и календарные обозначения учитывают локаль §15.2 и применимый контекст.
- **Relative Labels — Context-bound Relative Time Labels.** Относительные обозначения сохраняют доступ к точному значению там, где оно необходимо.
- **Disclosure — Progressive Temporal Disclosure.** Период и существенные ограничения доступны непосредственно; границы, зона и метод разрешения раскрываются прогрессивно.
- **Consistency — Unified Temporal Presentation Contract.** Связанные представления используют согласованные периоды, границы, зоны, правила включения и Reference Time.
- **Privacy & Accessibility — Accessible & Privacy-safe Temporal Representation.** Временные данные и производные представления соблюдают §11 и §13.
- **Capabilities — Capability-based Temporal Support.** Временные возможности внедряются согласно заявленным контрактам без обязательной реализации сложных календарей и повторений.
- **Quality Gate — Semantic Temporal Contract Validation.** Проверяются временные типы, календарные границы, зоны, переходы времени, интервалы, относительные периоды, восстановление, покрытие, сравнение, арифметика, инвалидация, согласованность, приватность и доступность согласно §15.12.

### 15.5. Metric Architecture, Aggregation & Granularity

#### Metric Foundation

- **Architecture — Federated Semantic Metric Architecture.** Предметные модули владеют определениями метрик и используют общие семантические контракты.
- **Identity — Stable Semantic Metric Identity.** Идентичность метрики независима от локализации, названия и представления.
- **Contract — Semantic Metric Contract.** Определение включает владельца, тип, формулу, единицу, применимость, временную семантику, агрегацию, точность, зависимости и ограничения.
- **Authority — Domain-owned Metric Authority.** Предметный владелец определяет семантику метрики; потребители не переопределяют её самостоятельно.
- **Definition & Instance — Definition–Instance Separation.** Определение метрики отделено от вычисленных экземпляров с конкретным аналитическим контекстом.
- **Evolution — Version-aware Metric Semantics.** Семантические изменения определений учитывают совместимость исторических результатов и необходимость пересчёта.

#### Metric Classification

- **Types — Semantic Metric Classification.** Расширяемая классификация включает Count, Flow, Stock, Duration, Ratio, Rate, Average, Extremum, Distinct Count, Streak, Ordinal и Distribution.
- **Stock & Flow — Explicit Stock–Flow Separation.** Потоковые показатели и состояния на момент времени имеют независимые правила агрегации.
- **Additivity — Dimension-aware Additivity.** Допустимость суммирования определяется метрикой и измерением агрегации.
- **Evaluation — Metric-specific Evaluation Semantics.** Математическое направление изменения отделено от предметной оценки: Higher, Lower, Target Range, Context-dependent или Neutral.

#### Metric Computation

- **Calculation — Contract-driven Metric Computation.** Вычисления независимы от потребляющего представления и сохраняют предметный контракт.
- **Inputs — Validated Metric Inputs.** Входные данные проверяются на применимость, тип, единицу, временную, валютную и ревизионную совместимость.
- **Eligibility — Explicit Metric Eligibility.** Правила предметного включения и исключения независимы от пользовательской фильтрации.
- **Formulas — Explicit Semantic Formulas.** Формулы определяют математические операции и семантику операндов.
- **Derived Metrics — Traceable Derived Metric Composition.** Производные метрики используют совместимые зависимости и сохраняют происхождение результата.
- **Dependencies — Explicit Acyclic Metric Dependencies.** Зависимости явны и не образуют неразрешимых циклов. Последовательные вычисления требуют определённых временных зависимостей и начальных условий.
- **Determinism — Context-bound Deterministic Computation.** Эквивалентные определения, входные данные, ревизии и контексты обеспечивают семантически эквивалентные результаты.
- **Precision — Semantic Computational Precision.** Вычисления наследуют §15.2–15.3 и не используют округлённые отображаемые значения вместо вычислительных.

#### Aggregation Architecture

- **Architecture — Contract-governed Aggregation.** Общие операции агрегации применяются только в пределах контракта метрики.
- **Functions — Extensible Semantic Aggregation Registry.** Поддерживаемые операции включают Sum, Count, Distinct Count, Min, Max, First, Last, Arithmetic Mean, Weighted Mean, Ratio of Sums, Median, Percentile и Domain Formula.
- **Compatibility — Explicit Aggregation Compatibility.** Агрегация требует совместимости семантики, единиц, оснований оценки, периодов, измерений и ревизий.
- **Weighted Aggregation — Semantically Weighted Aggregation.** Веса определяются предметным смыслом метрики.
- **Ratios — Denominator-preserving Ratio Aggregation.** Повторная агрегация относительных показателей сохраняет необходимые числители, знаменатели и правила их объединения.
- **Snapshots — Point-in-time Snapshot Resolution.** Метрики состояния определяют момент оценки и правило выбора применимого состояния.
- **Distinct — Identity-aware Distinct Aggregation.** Уникальность определяется стабильной семантической идентичностью.
- **Sequences — Order-preserving Sequence Computation.** Последовательные метрики сохраняют порядок, правила применимости и семантику пропусков.
- **Ordinal Metrics — Type-safe Non-numeric Aggregation.** Нечисловые и порядковые значения допускают только семантически корректные операции.
- **Reconciliation — Semantically Reconciled Aggregates.** Итоги согласуются с составляющими согласно аддитивности, точности и правилам членства. Существенные расхождения объяснимы.

#### Dimensions & Grouping

- **Dimensions — Extensible Semantic Dimensions.** Общие и предметные измерения расширяемы и имеют явные условия применимости.
- **Identity — Stable Semantic Dimension Identity.** Группировка использует стабильные идентификаторы, независимые от отображаемых названий.
- **Grouping — Contract-governed Grouping.** Группировка изменяет структуру результата без неявного изменения исходной области данных.
- **Cardinality — Explicit Group Membership Semantics.** Exclusive и Multiple Membership различаются; пересекающиеся группы не создают ложные аддитивные итоги.
- **Hierarchy — Hierarchy-aware Aggregation.** Иерархические итоги учитывают дочерние и прямые записи без двойного учёта.
- **Unclassified Data — Explicit Unclassified Group Semantics.** Uncategorized, Unknown, Not Applicable и Other имеют независимую семантику.
- **Top N & Other — Traceable Ranked Group Compression.** Сокращение групп сохраняет область данных, происхождение составляющих и корректную агрегацию.
- **Historical Dimensions — Explicit Historical Classification Basis.** Текущая и историческая классификации различаются согласно доступным предметным контрактам.

#### Granularity Architecture

- **Architecture — Adaptive Hybrid Granularity.** Автоматическая детализация допускает явное переопределение в поддерживаемых контекстах.
- **Types — Semantic Granularity Types.** Record-level, Temporal, Entity-level, Categorical, Hierarchical и Domain-defined Granularity имеют самостоятельную семантику.
- **Temporal Granularity — Calendar-aware Temporal Buckets.** Временные группы используют границы §15.4 и сохраняют фактическое покрытие.
- **Resolution — Context-aware Granularity Resolution.** Детализация определяется периодом, метрикой, данными, возможностями и назначением представления.
- **Override — Explicit Granularity Override.** Явный пользовательский выбор сохраняется до изменения намерения или утраты применимости.
- **Recalculation — Semantic Granularity Recalculation.** Изменение детализации использует корректную повторную агрегацию либо пересчёт из достаточных исходных данных.
- **Display Resolution — Analytical–Visual Resolution Separation.** Визуальная плотность, сокращение подписей и аналитическая гранулярность независимы.
- **Persistence — Semantic Granularity Persistence.** Auto и явная детализация сохраняются как разные семантические намерения.
- **Transition — Context-preserving Granularity Transition.** Изменение детализации сохраняет применимый контекст; зависимое состояние разрешается согласно §13–14.

#### Coverage, Integrity & Availability

- **Coverage — Explicit Metric Coverage.** Покрытие определяется применимыми периодами, источниками, сущностями или наблюдениями.
- **Missing Values — Availability-aware Aggregation.** Нули, отсутствующие значения, неприменимость и ошибки не взаимозаменяемы.
- **Partial Results — Contract-bound Partial Metrics.** Частичные результаты допускаются при корректной семантике и явном обозначении ограничений.
- **Empty Aggregation — Semantic Empty-set Resolution.** Пустой набор разрешается согласно метрике, доступности и подтверждённому покрытию.
- **Data Quality — Inherited Metric Integrity.** Производные показатели наследуют существенные ограничения исходных данных согласно §11.
- **Validity — Validated Metric Result Contract.** Результаты используют существующие контракты доступности, качества, покрытия и валидности.
- **Revision Consistency — Revision-consistent Metric Computation.** Связанные результаты используют совместимые ревизии и публикуются согласно §14.8.

#### Cross-module Metric Composition

- **Architecture — Federated Compatible Metric Composition.** Межмодульные показатели строятся через публичные аналитические контракты.
- **Compatibility — Explicit Cross-domain Metric Compatibility.** Совпадение единиц не заменяет проверку предметной совместимости.
- **Deduplication — Provenance-aware Cross-domain Deduplication.** Повторные представления одной сущности разрешаются через подтверждённые идентичности и связи.
- **Time Overlap — Explicit Overlap Aggregation Semantics.** Суммарная продолжительность активностей и объединённая продолжительность временных интервалов различаются.
- **Composite Metrics — Explicit Domain-compatible Composite Metrics.** Составные индексы требуют определённой цели, методологии, шкалы, весов, нормализации и обработки неполных данных.
- **Custom Metrics — Contract-governed Custom Metric Extensibility.** Пользовательские метрики подчиняются общим контрактам типов, вычислений, зависимостей, целостности и приватности.

#### Presentation & Governance

- **Transparency — Progressive Metric Methodology Disclosure.** Формула, составляющие, знаменатель, источники, покрытие и существенные ограничения доступны прогрессивно.
- **Traceability — Provenance-preserving Metric Traceability.** Результат прослеживается до определения, исходных данных, преобразований и аналитического контекста.
- **Consistency — Unified Metric Projection Contract.** Эквивалентные метрики в эквивалентных контекстах используют согласованные определения и результаты.
- **Privacy & Accessibility — End-to-end Metric Privacy & Accessibility.** Агрегаты, производные показатели, веса, распределения и методология соблюдают §11 и §13.
- **Performance — Correctness-preserving Metric Optimization.** Оптимизация сохраняет семантику, точность, ревизионную согласованность и корректную инвалидацию.
- **Capabilities — Capability-based Metric Support.** Реализованные метрики соблюдают обязательные контракты; расширенные вычислительные возможности внедряются по необходимости.
- **Quality Gate — Semantic Metric & Aggregation Validation.** Проверяются идентичность, владение, формулы, применимость, агрегация, аддитивность, группировка, детализация, покрытие, зависимости, совместимость, согласованность, прослеживаемость, приватность и доступность согласно §15.12.

### 15.6. Analytical Context & Comparison Model

#### Analytical Context Foundation

- **Architecture — Federated Semantic Analytical Context.** Связанные представления используют согласованный контекст своей области; независимые области сохраняют собственный контекст.
- **Identity — Stable Semantic Context Identity.** Идентичность аналитической области независима от компонентов, компоновки и визуального представления.
- **Contract — Composable Analytical Context Contract.** Контекст определяет применимые Scope, Period, Filters, Dimensions, Grouping, Granularity, Valuation, Scenario, Comparison, Reference Time и Revision.
- **Ownership — Scope-aligned Context Authority.** Каждый параметр имеет определённого логического владельца согласно §14.
- **Representation — Intent–Resolved Context Separation.** Семантическое намерение отделено от разрешённых параметров аналитического запроса.
- **Equivalence — Semantic Context Equivalence.** Эквивалентность определяется семантикой запроса; совпадение текущих результатов не означает идентичность намерений.
- **Lifecycle — Validated Analytical Context Lifecycle.** Контекст проходит получение намерения, разрешение, валидацию, вычисление и согласованную публикацию.

#### Scope & Inheritance

- **Architecture — Hierarchical Analytical Scopes.** Вложенные аналитические области имеют явные границы владения, наследования и распространения изменений.
- **Classification — Explicit Analytical Scope Types.** Поддерживаются Workspace, Page, Section, View, Entity, Exploration и Cross-module Scopes.
- **Inheritance — Selective Semantic Context Inheritance.** Наследуются только применимые параметры родительской области.
- **Override — Explicit Scoped Context Override.** Локальное переопределение не изменяет родительский контекст неявно.
- **Locking — Semantic Context Constraints.** Предметные ограничения определяют допустимость изменения параметров.
- **Resolution — Deterministic Context Resolution.** Приоритет: явное намерение, применимое локальное состояние, восстановленный контекст, наследование, предметные предпочтения, глобальные предпочтения, defaults. Предметные ограничения и специализированные контракты §15.2–15.4 сохраняют приоритет.
- **Linking — Explicit Analytical Context Linking.** Независимые области могут согласованно использовать отдельные параметры через явные связи.
- **Independence — Visible Context Independence.** Существенные исключения из общего контекста обозначаются в соответствующих представлениях.

#### Filter Architecture

- **Architecture — Semantic Scope-owned Filters.** Фильтры принадлежат аналитической области и определяются предметными контрактами.
- **Classification — Explicit Filter Role Classification.** Различаются Eligibility, Scope Constraint, User Filter, Cross-filter, Navigation Filter и System Constraint.
- **Contract — Semantic Filter Predicate Contract.** Предикат определяет измерение, оператор, типизированное значение, область действия и применимость.
- **Operators — Type-aware Filter Operators.** Операторы соответствуют семантическому типу данных и поддерживаемым возможностям.
- **Composition — Explicit Logical Filter Composition.** По умолчанию выбранные значения одного измерения объединяются через OR, независимые измерения — через AND; расширенная логика требует явного контракта.
- **Applicability — Capability-aware Filter Applicability.** Неприменимые фильтры не создают ложного представления об ограничении метрики.
- **Propagation — Explicit Filter Propagation Boundaries.** Изменения распространяются только на объявленные зависимые области.
- **Dependencies — Dependency-aware Filter Resolution.** Изменение родительских ограничений требует проверки зависимых параметров.
- **Empty Selection — Explicit Empty Filter Semantics.** No Filter, Explicit Selection, Explicit Empty Set и Invalid Selection различаются. Снятие последнего значения стандартного многозначного фильтра удаляет ограничение.
- **Availability — Availability-aware Filtering.** Неизвестные, неклассифицированные и неприменимые значения обрабатываются согласно предметной семантике.
- **Empty Results — Semantic Filtered Empty States.** Отсутствие совпадений, отсутствие данных и подтверждённый ноль различаются.
- **Visibility — Persistent Active Filter Awareness.** Существенные активные ограничения остаются доступными после закрытия управляющих поверхностей.
- **Reset — Scope-aware Filter Reset.** Clear Filters, Reset Context и Restore Defaults имеют определённые границы и не снимают обязательные ограничения.
- **Persistence — Intent-aware Filter Persistence.** Постоянные предпочтения, сохранённый контекст и временные исследовательские ограничения разделяются.
- **Recovery — Non-destructive Filter Reconciliation.** Недействительные ограничения разрешаются без скрытого существенного расширения области данных.

#### Context Transitions

- **Mutation — Owner-mediated Context Mutation.** Изменения выполняются через логического владельца согласно §14.
- **Application — Risk-aware Hybrid Context Application.** Простые изменения могут применяться непосредственно; сложные используют явное применение.
- **Draft — Draft–Committed Context Separation.** Черновые параметры не изменяют опубликованный аналитический результат до применения.
- **Commit — Atomic Semantic Context Commit.** Связанные параметры применяются как согласованное намерение.
- **Invalidation — Dependency-aware Context Invalidation.** Инвалидируются только зависимые аналитические проекции.
- **Pending — Context-consistent Pending Presentation.** Предыдущие результаты при пересчёте сохраняют связь с исходным контекстом и не представляются как результаты нового запроса.
- **Transfer — Selective Semantic Context Transfer.** Между областями передаются применимые параметры и семантическое намерение перехода.
- **Compatibility — Validated Context Transfer Compatibility.** Целевая область проверяет переданные ограничения; существенные несовместимости не игнорируются.
- **Temporary Transfer — Navigation-scoped Analytical Context.** Исследовательские переходы не перезаписывают постоянный контекст назначения неявно.
- **Restoration — Validated Analytical Context Restoration.** Восстанавливается применимое намерение, а не устаревший снимок канонических данных.
- **Persistence — Selective Semantic Context Persistence.** Сохранение параметров определяется их семантикой, областью и жизненным циклом согласно §14.

#### Comparison Architecture

- **Architecture — Semantic Contextual Comparison.** Сравнение определяется метрикой, контекстом и совместимостью базового результата.
- **Contract — Explicit Comparison Context Contract.** Сравнение включает основной и базовый результаты, их контексты, метод сопоставления, виды разницы и предметную интерпретацию.
- **Baseline Types — Extensible Semantic Baseline Types.** Поддерживаются Previous Period, Year-over-year, Plan, Forecast, Personal Benchmark, Target, Entity Benchmark и Custom Baseline.
- **Ownership — Scope-owned Comparison Baseline.** Базовый контекст принадлежит аналитической области и не изменяет основной контекст неявно.
- **Resolution — Semantic Baseline Resolution.** Baseline может разрешаться относительно основного контекста либо иметь независимое определение.
- **Defaults — Metric-aware Comparison Defaults.** Сравнение по умолчанию определяется предметной семантикой и применимостью.
- **Filter Alignment — Context-aligned Baseline Filtering.** По умолчанию используются совместимые ограничения обеих сторон; намеренные различия обозначаются явно.
- **Cardinality — Progressive Comparison Cardinality.** Один baseline является достаточной базовой возможностью; множественные сравнения поддерживаются по необходимости.
- **Transparency — Explicit Comparison Basis Presentation.** Основание сравнения доступно в соответствующем представлении.

#### Comparison Compatibility

- **Architecture — Multidimensional Semantic Compatibility.** Математическая возможность вычисления разницы не заменяет проверку предметной сопоставимости.
- **Dimensions — Explicit Comparison Compatibility Matrix.** Проверяются определения, версии, единицы, валютная оценка, периоды, области, применимость, знаменатели, покрытие, сценарии и ревизии.
- **Classification — Semantic Comparison Eligibility States.** Различаются Comparable, Comparable with Qualification, Incomparable, Unavailable и Not Applicable.
- **Suppression — Non-misleading Comparison Suppression.** Несопоставимые значения могут представляться независимо, но не образуют ложную аналитическую разницу.
- **Definitions — Version-aware Comparison Compatibility.** Изменение методологии требует проверки совместимости результатов.
- **Coverage — Coverage-aware Comparison Eligibility.** Частичные результаты сравниваются только при допустимой семантике покрытия.
- **Partial Periods — Matched Elapsed Comparison.** Применимые накопительные метрики незавершённых периодов по умолчанию используют сопоставимые прошедшие интервалы согласно §15.4.
- **Unequal Periods — Metric-aware Period Length Compatibility.** Допустимость различной продолжительности определяется типом метрики.
- **Entities — Semantic Entity Benchmark Compatibility.** Межсущностные сравнения требуют общего совместимого измерения и методологии.
- **Scenarios — Explicit Cross-scenario Comparison.** Сравнение Actual, Planned и Forecast сохраняет основания, версии и применимые моменты оценки согласно §15.8.

#### Difference & Normalization

- **Difference Types — Semantic Difference Classification.** Absolute Difference, Relative Difference, Percentage Point Difference, Ratio, Target Deviation и Ordinal Transition имеют независимую семантику.
- **Absolute Difference — Unit-preserving Absolute Difference.** Разница сохраняет применимые единицы, основание оценки и точность.
- **Relative Difference — Explicit Relative Change Contract.** Относительное изменение требует допустимого знаменателя и определённой математической интерпретации.
- **Zero Baseline — Explicit Zero-baseline Resolution.** Нулевой знаменатель не создаёт искусственные проценты или бесконечность; специальные предметные обозначения требуют подтверждённой семантики.
- **Negative Baseline — Domain-bound Signed Baseline Comparison.** Отрицательные основания и переходы через ноль требуют предметного контракта; по умолчанию используется применимая абсолютная разница.
- **Percentage Points — Percentage Point–Relative Change Separation.** Абсолютное изменение процентного показателя и относительное изменение различаются.
- **Normalization — Explicit Semantic Normalization.** Нормализация является явным аналитическим преобразованием и не изменяет канонические данные.
- **Methods — Extensible Contract-bound Normalization Methods.** Поддерживаемые методы определяют знаменатель, единицу, область применимости и преобразования.
- **Identity — Explicit Normalized Metric Identity.** Нормализованный показатель имеет самостоятельную определённую семантику.
- **Limitations — Explicit Normalization Limitations.** Нормализация не устраняет автоматически различия в покрытии, составе источников и применимости.
- **Evaluation — Contextual Difference Evaluation.** Математическое направление изменения отделено от предметной оценки согласно §15.5.
- **Precision — Precision-aware Difference Computation.** Разницы вычисляются из применимых вычислительных значений с наследованием ограничений точности.

#### Presentation & Governance

- **Presentation — Progressive Contextual Comparison Presentation.** Основной результат и основание сравнения доступны непосредственно; подробные контексты, значения и методология раскрываются прогрессивно.
- **Encoding — Semantic Comparison Encoding.** Основной результат, baseline и отклонение имеют различимые визуальные роли, независимые исключительно от цвета.
- **Integrity — Inherited Comparison Integrity.** Сравнение наследует существенные ограничения обоих результатов.
- **Consistency — Revision-consistent Comparison Projection.** Основной и базовый результаты используют согласованные зависимости и ревизии с сохранением намеренно выбранных исторических версий.
- **Traceability — Dual-context Comparison Traceability.** Обе стороны сравнения независимо прослеживаются до соответствующих контекстов и источников.
- **Privacy & Accessibility — End-to-end Context Privacy & Accessibility.** Контексты, ограничения, baseline, нормализованные значения и разницы соблюдают §11 и §13, включая предотвращение косвенного раскрытия.
- **Performance — Dependency-scoped Analytical Context Processing.** Обработка ограничивается затронутыми зависимостями; устаревшие результаты не публикуются как актуальные.
- **Capabilities — Capability-based Context & Comparison Support.** Реализованные контексты и сравнения соблюдают обязательные контракты; расширенные фильтры, нормализация и множественные baseline внедряются по необходимости.
- **Quality Gate — Semantic Context & Comparison Validation.** Проверяются владение, области, наследование, фильтрация, переходы, восстановление, сопоставимость, вычисление разниц, нормализация, целостность, ревизионная согласованность, приватность и доступность согласно §15.12.

### 15.7. Goals, Constraints & Progress

#### Goal & Constraint Foundation

- **Architecture — Federated Semantic Goal Architecture.** Общие контракты целей, ограничений и прогресса сочетаются с независимым предметным владением и правилами оценки.
- **Separation — Explicit Goal–Constraint Separation.** Goal, Constraint, Threshold, Milestone, Benchmark и Commitment имеют самостоятельную семантику.
- **Identity — Stable Semantic Goal Identity.** Идентичность цели независима от названия, прогресса и представления.
- **Authority — Domain-owned Goal Semantics.** Предметный владелец определяет допустимые показатели и правила достижения.
- **Contract — Composable Semantic Goal Contract.** Определение включает применимые Identity, Owner, Scope, Metric, Target, Baseline, Evaluation, Time, Lifecycle, Dependencies, Revision и Sensitivity.
- **Definition — Goal Definition–Evaluation Separation.** Определение цели отделяется от вычисляемого результата оценки.
- **Data Authority — Canonical Source-bound Progress.** Предметный прогресс вычисляется из канонических источников.
- **Inputs — Hybrid Authoritative Goal Inputs.** Допускаются предметные метрики и явные ручные наблюдения с самостоятельным происхождением; ручные данные не подменяют канонические источники.
- **Extensibility — Contract-driven Goal Extensibility.** Новые типы целей добавляются через семантические контракты.

#### Goal Classification & Target Semantics

- **Types — Semantic Multi-type Goal Model.** Поддерживаются Accumulation, Reduction, Threshold, Maintenance, Frequency, Consistency, Completion, Ordinal, Milestone-based и Composite Goals; классификация расширяема.
- **Target — Typed Semantic Target Contract.** Целевое условие определяет значение, оператор, единицу, применимость и правило оценки.
- **Direction — Explicit Target Direction Semantics.** Increasing, Decreasing, Within Range, Outside Range, Exact, Completion и Domain-defined направления имеют независимую семантику.
- **Boundaries — Explicit Inclusive & Exclusive Boundaries.** Строгие и нестрогие границы различаются.
- **Range — Semantic Range-based Evaluation.** Диапазон оценивается по принадлежности и применимому отклонению.
- **Precision — Precision-aware Target Evaluation.** Достижение проверяется на вычислительных значениях, а не округлённом представлении.
- **Tolerance — Explicit Domain-bound Target Tolerance.** Допуски определяются предметным контрактом.
- **Compatibility — Metric–Target Semantic Compatibility.** Проверяются тип, единица, основание оценки, область и временная семантика.
- **Composition — Explicit Compound Target Conditions.** Составные условия используют явную логику и согласованную область оценки.

#### Baseline & Temporal Architecture

- **Baseline — Semantic Goal Baseline.** Начальная точка определяется семантикой цели.
- **Baseline Types — Explicit Goal Baseline Types.** Zero, Initial Snapshot, Historical Reference, User-defined, Dynamic Reference и Not Applicable.
- **Resolution — Validated Baseline Resolution.** Проверяются происхождение, время, единица, основание оценки и доступность; отсутствующий baseline не заменяется нулём.
- **Stability — Version-bound Baseline Stability.** Начальная точка сохраняет определённую семантику в рамках версии цели.
- **Time — Semantic Goal Time Contract.** Deadline-bound, Period-bound, Recurring, Rolling, Continuous и Open-ended цели наследуют §15.4.
- **Deadline — Explicit Deadline Evaluation.** Истечение срока определяет своевременность, но не означает автоматическую отмену цели.
- **Reference — Consistent Goal Reference Time.** Временные показатели используют согласованный момент оценки.
- **Recurrence — Definition–Occurrence Recurrence.** Повторяющееся определение создаёт самостоятельные оцениваемые периоды с сохранением истории.
- **Schedule — Schedule-aware Goal Evaluation.** Учитываются применимые возможности выполнения, расписания и исключения.
- **Pause — Explicit Pause Time Semantics.** Влияние паузы на сроки, расписание и оценку определяется контрактом.

#### Progress Architecture

- **Architecture — Semantic Multi-model Progress.** Модель прогресса определяется типом цели; универсальный процент не обязателен.
- **Contract — Typed Goal Progress Contract.** Результат содержит применимые Current Value, Baseline, Target, Change, Remaining, Relative Progress, Achievement, Coverage и Limitations.
- **Accumulation — Baseline-relative Accumulation Progress.** Для совместимых целей P = (Current − Baseline) / (Target − Baseline).
- **Reduction — Baseline-relative Reduction Progress.** Для совместимых целей P = (Baseline − Current) / (Baseline − Target).
- **Threshold — Threshold-relative Goal Evaluation.** Используются текущее значение, целевая граница, отклонение и результат проверки.
- **Range — Range Membership & Deviation Evaluation.** Используются принадлежность диапазону, отклонение и применимая продолжительность.
- **Frequency — Occurrence-based Frequency Progress.** Учитывается количество применимых выполнений за период.
- **Consistency — Eligibility-aware Consistency Evaluation.** Регулярность определяется относительно применимых возможностей выполнения; пропуски, исключения и неизвестные результаты различаются.
- **Ordinal — Semantic Ordinal Achievement.** Порядковые уровни не преобразуются автоматически в количественный процент.
- **Completion — Evidence-based Completion Evaluation.** Завершение требует подтверждения применимых условий.
- **Degenerate Cases — Explicit Degenerate Progress Resolution.** Нулевой знаменатель и неприменимая модель не создают искусственный процент.
- **Bounds — Unclamped Semantic Progress.** Вычисленный прогресс может выходить за диапазон 0–100%; ограничение визуального заполнения не изменяет фактическое значение.
- **Regression — Explicit Progress Regression.** Текущий прогресс может ухудшаться согласно предметной семантике.
- **Availability — Availability-aware Goal Progress.** Неизвестный результат, отсутствие данных, подтверждённый ноль и неприменимость различаются.
- **Consistency — Unified Goal Progress Projection.** Эквивалентные контексты используют согласованные определения и результаты.

#### Constraints, Limits & Thresholds

- **Architecture — Semantic Constraint Architecture.** Ограничения имеют определённые область, оператор, период и правила реакции.
- **Classification — Explicit Constraint Role Classification.** Upper Limit, Lower Limit, Allowed Range, Capacity, Budget, Threshold и Domain Constraint.
- **Enforcement — Explicit Advisory & Enforced Constraints.** Предупреждающие и обязательные ограничения разделяются; превышение аналитического лимита не препятствует регистрации фактических событий.
- **Scope — Explicit Constraint Scope & Applicability.** Определяются применимые сущности, категории, периоды, единицы и операции.
- **Consumption — Semantic Limit Consumption.** Использование ресурса вычисляется из применимой предметной метрики.
- **Remaining — Signed Remaining Capacity.** Остаток сохраняет знак; превышение не скрывается ограничением нулём.
- **Thresholds — Domain-bound Semantic Thresholds.** Пороги определяются предметной семантикой, без универсальных процентных границ.
- **Evaluation — Explicit Threshold Boundary Evaluation.** Near Limit, At Limit и Exceeded различаются согласно определённым условиям.
- **Transition — Stable Threshold Transition Semantics.** Изменение статуса основано на подтверждённом переходе; стабилизация не скрывает фактическое нарушение.
- **Recurrence — Period-bound Constraint Instances.** Повторяющиеся ограничения сохраняют самостоятельную историю периодов.
- **Carryover — Explicit Resource Carryover Policy.** Перенос остатков и превышений требует явного правила.
- **Composition — Independent Constraint Composition.** Ограничения оцениваются независимо, если не определена совместная семантика.

#### Milestones, Dependencies & Composition

- **Milestones — Semantic Milestone Architecture.** Этапы определяются событиями, метриками, условиями или достижением связанных целей.
- **Contract — Typed Milestone Achievement Contract.** Этап имеет идентичность, условие, область, применимый срок, подтверждение и состояние.
- **Ordering — Explicit Milestone Ordering.** Последовательные, независимые и параллельные этапы различаются.
- **Weighting — Explicit Semantic Milestone Weighting.** Весовой прогресс требует определённой методологии; этапы не считаются равнозначными автоматически.
- **Reversibility — Evidence-aware Milestone Reversibility.** Исторические достижения и изменяемые состояния различаются; исправления могут требовать пересмотра подтверждений.
- **Relationships — Typed Semantic Goal Relationships.** Parent–Child, Requires, Contributes To, Related To, Conflicts With и Shares Resource имеют самостоятельную семантику.
- **Dependencies — Validated Goal Dependency Graph.** Вычислительные и обязательные зависимости не образуют неразрешимых циклов.
- **Composite Goals — Explicit Composite Goal Semantics.** Составная цель имеет собственное условие достижения и применимую методологию агрегации.
- **Composite Progress — Compatibility-bound Composite Progress.** Агрегация требует совместимости, определённых весов и методологии.
- **Cross-module — Federated Cross-module Goal Composition.** Межмодульные цели используют публичные предметные контракты согласно §14.9.
- **Contribution — Provenance-aware Goal Contribution.** Повторное использование события не создаёт неявного двойного учёта.
- **Resources — Explicit Shared Resource Relationships.** Общие ресурсы не считаются независимо доступными для взаимоисключающих распределений.
- **Conflict — Evidence-based Goal Conflict Detection.** Конфликты определяются подтверждённой несовместимостью условий и ограничений.

#### Goal Lifecycle & Historical Integrity

- **Architecture — Multidimensional Goal Lifecycle.** Жизненный цикл, достижение, своевременность и доступность оцениваются независимо.
- **Lifecycle — Explicit Goal Lifecycle States.** Draft, Active, Paused, Cancelled, Closed и Archived имеют определённые переходы.
- **Achievement — Independent Goal Achievement State.** Not Achieved, Achieved, Partially Achieved, Unknown и Not Applicable применяются согласно контракту.
- **Temporal Status — Independent Goal Temporal Status.** Upcoming, In Period, Due, Overdue и Period Ended не подменяют состояние достижения.
- **Availability — Independent Goal Evaluation Availability.** Доступность оценки наследует §11.
- **Events — Evidence-bound Achievement Events.** Подтверждённое достижение может фиксироваться с моментом времени, версией цели и основанием оценки.
- **Stability — Goal-specific Achievement Stability.** Однократные достижения и поддерживаемые состояния различаются.
- **Revision — Version-aware Goal Definition Evolution.** Существенные изменения определения учитывают совместимость исторических оценок.
- **Modification — Non-destructive Target Modification.** Изменение цели не подменяет изменение фактического результата.
- **Correction — Provenance-preserving Goal Correction.** Исправления источников пересчитывают зависимые оценки и подтверждения.
- **Closure — Explicit Goal Closure Semantics.** Закрытие не является автоматическим подтверждением достижения.
- **Deletion — Ownership-aware Goal Archival & Deletion.** Архивирование и удаление цели не удаляют независимые канонические источники.

#### Pace, Trajectory & Expected Progress

- **Architecture — Explicit Semantic Progress Trajectory.** Ожидаемая динамика определяется применимой моделью цели.
- **Types — Extensible Goal Trajectory Types.** Linear, Scheduled, Milestone-based, Custom Planned, Domain-defined и None.
- **Separation — Elapsed Time–Actual Progress Separation.** Прошедшее время не подменяет фактический прогресс.
- **Expected Progress — Plan-bound Expected Progress.** Ожидаемое значение определяется выбранной траекторией и моментом оценки.
- **Deviation — Semantic Progress Trajectory Deviation.** Отклонение вычисляется между совместимыми фактическими и ожидаемыми результатами.
- **Required Pace — Remaining Requirement-based Pace.** Требуемый темп определяется оставшимся объёмом и применимым доступным временем.
- **Observed Pace — Context-bound Observed Progress Rate.** Наблюдаемый темп имеет определённые период, знаменатель и покрытие.
- **Projection — Explicit Forecast-based Goal Projection.** Ожидаемая дата достижения и конечный результат являются прогнозами согласно §15.8.
- **Trajectory Status — Evidence-based Goal Trajectory Status.** Ahead, On Track, Behind и At Risk требуют применимой модели и достаточных данных.
- **Feasibility — Constraint-aware Goal Feasibility.** Оценка осуществимости основана на известных ресурсах, сроках и ограничениях.

#### Presentation & Governance

- **Presentation — Semantic Goal Presentation Selection.** Представление выбирается согласно модели цели, ограничения и прогресса.
- **Hierarchy — Contextual Goal Information Hierarchy.** Первичный показатель определяется предметной задачей пользователя.
- **Status — Semantic Multi-axis Goal Status Encoding.** Жизненный цикл, достижение, риск, превышение и доступность имеют независимые визуальные роли.
- **Transparency — Progressive Goal Methodology Disclosure.** Определение, baseline, методология, период, источники и ограничения доступны прогрессивно.
- **Traceability — Provenance-preserving Goal Traceability.** Оценка прослеживается до определения, метрик, записей и преобразований.
- **Integrity — Inherited Goal Evaluation Integrity.** Наследуются существенные ограничения целостности, доступности, точности и покрытия.
- **Consistency — Revision-consistent Goal Evaluation.** Определение, baseline, метрика, временной контекст и оценка используют согласованные версии и ревизии.
- **Privacy & Accessibility — End-to-end Goal Privacy & Accessibility.** Защита и доступность распространяются на цели, прогресс, производные показатели, этапы и источники согласно §11 и §13.
- **Feedback — Event-bound Goal Feedback.** Обратная связь привязана к подтверждённым событиям и переходам; повторное представление не создаёт новое событие.
- **Performance — Dependency-scoped Goal Evaluation.** Пересчитываются затронутые зависимости с сохранением корректности и своевременности оценки.
- **Capabilities — Capability-based Goal & Constraint Support.** Реализованные возможности соблюдают обязательные контракты; расширенные модели, композиция, прогнозы и универсальное управление внедряются прогрессивно.
- **Quality Gate — Semantic Goal, Constraint & Progress Validation.** Проверяются владение, идентичность, целевые условия, baseline, прогресс, ограничения, повторяемость, зависимости, композиция, жизненный цикл, история, траектории, целостность, приватность и доступность согласно §15.12.

### 15.8. Actual, Planned & Forecast Data

#### Analytical Data Foundation

- **Architecture — Federated Semantic Scenario Architecture.** Фактические, плановые и прогнозные данные используют общие семантические контракты при независимом предметном владении, происхождении и жизненном цикле.
- **Classification — Explicit Actual–Planned–Forecast Separation.** Actual представляет подтверждённое событие или состояние; Planned — намерение, обязательство или распределение; Forecast — предполагаемый результат при определённых условиях.
- **Temporal Independence — Data Role–Temporal Position Separation.** Роль данных определяется семантикой и происхождением, а не принадлежностью прошлому или будущему периоду.
- **Authority & Identity — Domain-owned Scenario Data Authority; Stable Role-aware Data Identity.** Предметный владелец определяет семантику данных; связанные фактические и плановые записи сохраняют самостоятельную идентичность.
- **Contract — Composable Scenario Data Contract.** Применимые атрибуты включают Identity, Role, Owner, Value, Scope, Effective Time, Reference Time, Scenario, Version, Provenance, Quality и Sensitivity.
- **Representation — Definition–Result–Presentation Separation.** Канонические записи, определения, вычисляемые результаты и представления разделяются.
- **Mutation — Role-isolated Data Mutation.** Изменение планов, прогнозов и предположений не изменяет фактические записи. Изменение факта не переписывает исходный план.
- **Relationships & Extensibility — Explicit Cross-role Data Relationships; Contract-driven Scenario Extensibility.** Межролевые связи определяются явно; новые предметные модели внедряются через публичные контракты.

#### Actual Data Architecture

- **Authority — Canonical Actual Data Authority.** Фактические показатели вычисляются из авторитетных предметных источников.
- **Qualification — Domain-bound Actual Qualification.** Условия признания записи фактической определяются предметным контрактом.
- **Availability & Coverage — Explicit Actual Data Availability; Coverage-aware Actual Data.** Отсутствие подтверждённого события не означает нулевой результат; завершение периода не гарантирует полноту данных.
- **Correction — Provenance-preserving Actual Correction.** Исправления канонических записей пересчитывают зависимые результаты с сохранением применимого происхождения.
- **Time — Effective Time–Recorded Time Separation.** Время события и время регистрации различаются.
- **Revision & Finality — Revision-aware Actual Data; Explicit Actual Finality Semantics.** Фактические данные используют согласованные ревизии; предварительные и окончательно подтверждённые состояния различаются, если это предусмотрено предметной семантикой.

#### Planned Data Architecture

- **Architecture — Semantic Multi-model Planning.** Поддерживаются планы значений, событий, распределений, обязательств, расписаний и траекторий.
- **Classification — Extensible Semantic Plan Types.** Allocation, Scheduled Event, Commitment, Target, Recurring, Trajectory, Milestone, Capacity и Domain-defined Plans.
- **Contract & Authority — Typed Semantic Plan Contract; Domain-owned Planning Authority.** План определяет область, тип, значения, время, зависимости, ограничения и жизненный цикл. Предметная семантика принадлежит соответствующему владельцу.
- **Granularity & Distribution — Semantic Plan Granularity; Explicit Planned Value Distribution.** Плановые значения распределяются по периодам и сущностям только согласно определённой методологии.
- **Commitment & Flexibility — Intent–Commitment Separation; Explicit Plan Flexibility Semantics.** Намерения, обязательства, фиксированные, изменяемые и условные планы различаются.
- **Recurrence — Definition–Occurrence Planned Recurrence.** Повторяющееся определение отделяется от самостоятельных экземпляров; изменение будущего расписания не переписывает историю.
- **Dependencies — Validated Planning Dependencies.** Зависимости и конфликты разрешаются согласно явным предметным правилам.
- **Coverage & Validation — Explicit Planned Coverage; Semantic Planned Data Validation.** Неполный план не считается полным; отсутствие планового значения не означает ноль. Проверяются единицы, периоды, распределения и применимость.

#### Plan Lifecycle & Reconciliation

- **Lifecycle — Version-aware Plan Lifecycle.** Применимые состояния Draft, Active, Superseded, Cancelled, Closed и Archived имеют определённые переходы.
- **Versioning & Baseline — Semantic Plan Versioning; Explicit Planning Baseline.** Существенные изменения учитываются при историческом сравнении; Original, Current и Selected Historical Plan различаются.
- **Revision — Non-destructive Plan Revision.** Изменение плана не переписывает фактические результаты и не скрывает отклонения от исторически применимого baseline.
- **Activation — Explicit Plan Activation Semantics.** Черновые изменения становятся действующими через определённый переход.
- **Fulfillment — Independent Plan Fulfillment Evaluation.** Выполнение плана оценивается независимо от жизненного цикла определения.
- **Reconciliation — Explicit Semantic Plan–Actual Reconciliation.** Сопоставление использует подтверждённые предметные связи; совпадение суммы, даты или названия не является достаточным основанием.
- **Cardinality — Explicit Plan–Actual Matching Cardinality.** Поддерживаются применимые one-to-one, one-to-many и many-to-one отношения с предотвращением двойного учёта.
- **Partial & Unmatched — Semantic Partial Plan Fulfillment; Explicit Unplanned & Unfulfilled Data.** Частичное выполнение, незапланированные факты и невыполненные планы имеют самостоятельную семантику.
- **Execution — Explicit Plan-to-Actual Execution.** Фактическая запись создаётся через предметный контракт операции, а не вследствие наступления запланированной даты.
- **Correction & Cancellation — Non-destructive Reconciliation Correction; History-preserving Plan Cancellation.** Изменение связи или отмена плана не удаляет независимые фактические записи.

#### Forecast Architecture

- **Architecture — Federated Semantic Forecast Architecture.** Общие контракты прогнозирования сочетаются с независимыми предметными моделями.
- **Contract — Typed Semantic Forecast Contract.** Применимые атрибуты включают Metric, Model, Model Version, Input Revision, As-of Time, Horizon, Assumptions, Scenario, Output, Uncertainty, Validity и Provenance.
- **Definition — Forecast Definition–Run Separation.** Определение модели отделяется от результата конкретного вычисления.
- **Classification — Extensible Semantic Forecast Types.** Scheduled Projection, Deterministic, Trend-based, Conditional, Statistical, Simulation-based и Domain-defined.
- **Inputs & Eligibility — Validated Forecast Input Authority; Explicit Forecast Eligibility.** Используются совместимые факты, планы и явные предположения; минимальные требования к качеству, покрытию и объёму данных определяются моделью.
- **Time — Explicit Forecast Horizon; As-of-bound Forecast Semantics.** Прогноз имеет горизонт, момент формирования и определённый набор доступных тогда данных.
- **Boundary & Continuity — Explicit Actual–Forecast Boundary; Semantically Anchored Forecast Continuity.** Прогноз продолжает фактическую траекторию только при совместимой начальной точке; неизвестный факт не подменяется прогнозом.
- **Determinism — Reproducible Forecast Computation.** Одинаковые определения, входы, параметры и вычислительный контекст обеспечивают воспроизводимость согласно модели.
- **Evolution — Version-aware Forecast Methodology.** Существенные изменения модели учитываются при сравнении прогнозов.
- **Invalidation & Refresh — Dependency-aware Forecast Invalidation; Context-aware Hybrid Forecast Refresh.** Зависимые прогнозы инвалидируются при изменении существенных входов; обновление может быть автоматическим или явно инициируемым.
- **Freshness & Failure — Explicit Forecast Freshness; Non-destructive Forecast Failure.** Current, Stale, Pending и Unavailable различаются; ошибка вычисления не изменяет источники и не уничтожает предыдущий валидный результат.

#### Assumptions & Uncertainty

- **Architecture — Explicit Semantic Forecast Assumptions.** Существенные предположения являются частью прогнозного контракта.
- **Classification — Typed Forecast Assumptions.** Fixed, Scheduled, Derived, User-defined, Conditional и Model-default.
- **Provenance & Override — Provenance-aware Assumption Resolution; Explicit Scenario-bound Assumption Override.** Предположения сохраняют происхождение, время и применимость; переопределения принадлежат конкретному сценарию.
- **Validation — Semantic Assumption Validation.** Проверяются диапазоны, единицы, периоды, зависимости и совместимость.
- **Uncertainty — Semantic Multi-model Uncertainty.** Point Estimate, Conditional Range, Scenario Range, Prediction Interval, Probability Distribution и Unknown Uncertainty имеют самостоятельную семантику.
- **Probability — Evidence-bound Probability Presentation.** Вероятности и статистические уровни уверенности допускаются только при наличии соответствующей методологии.
- **Range Separation — Scenario Range–Statistical Interval Separation.** Диапазон результатов сценариев не является статистическим интервалом.
- **Precision & Propagation — Uncertainty-aware Forecast Precision; Inherited Forecast Uncertainty.** Точность и производные результаты наследуют существенную неопределённость; границы диапазонов не агрегируются механически.
- **Limitations — Explicit Forecast Applicability Limitations.** Существенные ограничения, неизвестные факторы и условия применимости доступны пользователю.
- **Sensitivity — Assumption-bound Sensitivity Analysis.** Влияние изменения предположений оценивается без изменения канонических данных.

#### Scenario & Simulation Architecture

- **Architecture — Federated Semantic Scenario Model.** Сценарии используют общие контракты и изолированные предположения.
- **Identity & Contract — Stable Semantic Scenario Identity; Composable Scenario Definition Contract.** Сценарий определяет идентичность, область, baseline, планы, предположения, зависимости и правила вычисления.
- **Classification — Extensible Semantic Scenario Types.** Base, Alternative, Conservative, Optimistic, Stress, What-if и Custom; название не определяет вероятность.
- **Isolation — Non-destructive Scenario Isolation.** Альтернативные сценарии не изменяют факты и действующий план без отдельного подтверждённого действия.
- **Baseline & Inheritance — Explicit Scenario Baseline; Selective Semantic Scenario Inheritance.** Исходные данные, план и момент оценки определяются явно; наследование параметров и переопределения контролируются.
- **Derivation — Provenance-preserving Scenario Derivation.** Альтернативы сохраняют происхождение и существенные различия без обязательного копирования хранилища.
- **Lifecycle & Activation — Explicit Scenario Lifecycle; Explicit Scenario Selection–Activation Separation.** Просмотр сценария не делает его действующим.
- **Simulation — Isolated What-if Simulation.** Симуляции работают в изолированном контексте.
- **Commit — Validated Simulation-to-Plan Commit.** Результат симуляции может стать основой плана через явное подтверждение и предметную валидацию, но не преобразуется непосредственно в факт.
- **Comparison — Semantic Cross-scenario Comparison; Explicit Scenario Compatibility Contract.** Учитываются метрики, время, единицы, основания оценки, входные данные и методология согласно §15.6.
- **Cross-module — Federated Cross-module Scenario Composition.** Межмодульные сценарии используют публичные контракты согласно §14.9.
- **Resources — Shared Resource-aware Scenario Evaluation.** Общие ресурсы не распределяются повторно между взаимоисключающими обязательствами.

#### Temporal Alignment & Combined Projections

- **Architecture — Semantic Role-aware Projection Composition.** Композиция факта, плана и прогноза определяется явными правилами выбора, замещения и объединения.
- **Role Composition — Explicit Actual–Planned–Forecast Composition.** Результат сохраняет итоговую семантическую роль и происхождение составляющих; прогноз, включающий фактические данные, остаётся прогнозом.
- **Deduplication — Role-aware Deduplicated Composition.** Выполненное обязательство не учитывается повторно как будущая операция.
- **Partitioning — Explicit Projection Interval Partitioning.** Временные области и пересечения компонентов определяются явно.
- **Historical Estimates — Explicit Historical Estimation Semantics.** Оценка неизвестного исторического значения не становится фактом.
- **Future Data — Domain-bound Future Effective Data.** Будущая дата записи не подтверждает наступление будущего события.
- **Alignment — Role-aware Temporal Alignment.** Используются совместимые календарные интервалы, часовые пояса и временные контексты.
- **Partial Period — Explicit Partial Period Scenario Composition.** Факт за прошедшую часть, сопоставимый план и прогноз полного периода различаются.
- **Allocation — Distribution-aware Plan Alignment.** Частичный план вычисляется согласно определённому распределению, а не автоматически пропорционально времени.
- **Metric Types — Metric-type-aware Temporal Composition.** Stock, Flow, Ratio и другие типы используют совместимые правила композиции согласно §15.5.

#### Variance & Forecast Evaluation

- **Architecture — Semantic Cross-role Variance Architecture.** Actual vs Planned, Forecast vs Planned, Actual vs Historical Forecast, Forecast vs Previous Forecast и Planned vs Original Plan имеют самостоятельную семантику.
- **Compatibility — Role-aware Variance Compatibility.** Проверяются определения, единицы, периоды, покрытие, версии и основания оценки.
- **Calculation — Semantic Variance Computation.** Абсолютное отклонение совместимых значений определяется как Observed − Baseline; относительное отклонение наследует §15.6.
- **Evaluation — Domain-bound Variance Evaluation.** Математический знак отделяется от предметной оценки.
- **Attribution — Evidence-based Variance Attribution.** Причины отклонения определяются только при наличии подтверждённой методологии декомпозиции.
- **History — Capability-based Forecast History.** Исторические результаты сохраняются при необходимости воспроизводимости, анализа ожиданий и оценки точности.
- **Historical Integrity — As-of-preserving Historical Forecasts.** Исторический прогноз сохраняет исходный момент оценки и применимые тогда данные.
- **Eligibility — Maturity-aware Forecast Evaluation.** Точность оценивается после появления достаточных совместимых фактических результатов.
- **Error — Semantic Forecast Error Contract.** Направление и формула ошибки определяются явно и согласованно.
- **Accuracy — Model-aware Forecast Accuracy Metrics.** Используются применимые MAE, RMSE, Bias, MAPE и другие показатели; процентные ошибки требуют валидного знаменателя.
- **Evaluation Integrity — Leakage-free Historical Forecast Evaluation.** При воспроизведении исторического прогноза не используются данные, неизвестные на момент его формирования.
- **Revision — Explicit Forecast Revision Attribution.** Изменения фактов, планов, предположений, горизонта и методологии различаются при наличии соответствующей информации.

#### Presentation & Governance

- **Presentation — Role-preserving Analytical Presentation.** Семантические роли сохраняются во всех представлениях.
- **Encoding — Redundant Semantic Role Encoding.** Факт, план и прогноз различаются независимо от цвета согласно §15.9.
- **Priority — Contextual Actual Data Priority.** Фактические данные имеют приоритет в представлениях текущего состояния; специализированные рабочие пространства используют предметную иерархию.
- **Boundary & Uncertainty — Explicit Forecast Transition Encoding; Methodology-aware Uncertainty Encoding.** Существенные границы и диапазоны обозначаются согласно их методологии.
- **Identity — Independent Scenario–Role Encoding.** Идентичность сценария не подменяет роль данных.
- **Tables — Explicit Role-aware Tabular Presentation.** Роль, период, версия и сценарий обозначаются в применимых строках и столбцах.
- **Disclosure — Explicit Mixed-component Projection Disclosure; Progressive Forecast Methodology Disclosure.** Раскрываются существенные компоненты, ограничения, методология, предположения и источники.
- **Awareness — Persistent Active Scenario Awareness; Explicit Historical Version Awareness.** Активный сценарий и историческая версия остаются различимыми.
- **Context — Scope-owned Scenario Context; Selective Semantic Scenario Persistence.** Сценарий, версия, горизонт и временные симуляции принадлежат определённой области и восстанавливаются согласно §14 и §15.6.
- **Integrity — Inherited Scenario Data Integrity.** Наследуются существенные ограничения качества, доступности, покрытия и точности.
- **Consistency — Revision-consistent Scenario Projection.** Используются согласованные версии, определения, предположения и ревизии.
- **Traceability — End-to-end Scenario Provenance.** Факты прослеживаются до канонических источников, планы — до определений, прогнозы — до моделей, входов и предположений.
- **Privacy & Accessibility — End-to-end Scenario Privacy & Accessibility.** Защита и доступность распространяются на все роли, сценарии, диапазоны, сравнения и производные результаты.
- **Performance — Dependency-scoped Forecast Computation; Interaction-aware Simulation Scheduling.** Пересчитываются затронутые зависимости; ресурсоёмкие симуляции сохраняют отзывчивость интерфейса согласно §15.11.
- **Capabilities — Capability-based Planning & Forecast Support.** Расширенные модели, история прогнозов, сценарии и симуляции внедряются прогрессивно; реализованные возможности соблюдают применимые контракты.
- **Quality Gate — Semantic Scenario & Forecast Validation.** Проверяются роли, владение, канонические источники, версии, сопоставление, предположения, неопределённость, изоляция, композиция, историческая оценка, визуальная различимость, целостность, приватность и доступность согласно §15.12.

### 15.9. Data Visualization & Analytical Presentation

#### Presentation Architecture

- **Architecture — Semantic Hybrid Visualization.** Карточки, таблицы, графики и специализированные представления выбираются согласно аналитической задаче, типу метрики, контексту и доступности данных.
- **Philosophy — Meaning-first Visual Representation.** Визуальная выразительность не имеет приоритета над корректностью, читаемостью и интерпретируемостью.
- **Representation — Representation-independent Analytical Semantics.** Представления используют общие аналитические проекции согласно §15.1; изменение типа представления не изменяет методологию.
- **Responsibility — Layer-aligned Visualization Responsibility.** Предметные контракты определяют смысл данных; аналитический слой формирует проекции; визуализация отвечает за их представление.
- **Infrastructure — Shared Visualization Adapter.** Общий адаптер визуализации связывает утверждённые токены, форматирование, семантические роли и библиотечные компоненты без переноса предметных вычислений в графики.
- **Extensibility — Contract-driven Visualization Extensibility.** Новые представления добавляются через совместимые контракты без изменения канонических источников.

#### Visualization Selection

- **Selection — Analytical Task-driven Representation Selection.** Выбор определяется задачами Overview, Trend, Comparison, Composition, Distribution, Relationship, Progress, Schedule и Exact Inspection.
- **Line Charts — Temporal Trend Representation.** Используются для упорядоченной динамики; соединение значений допускается при семантической непрерывности.
- **Area Charts — Meaningful Area Representation.** Используются при осмысленной площади относительно baseline; накопительный характер не подразумевается автоматически.
- **Bar Charts — Comparable Magnitude Representation.** Используются для сравнения категорий, периодов и дискретных значений.
- **Stacked Charts — Additive Composition Representation.** Допускаются для совместимых аддитивных компонентов с определённой семантикой суммы.
- **Normalized Stacks — Explicit Relative Composition.** Нормализованные представления имеют явный знаменатель и не подменяют абсолютные значения.
- **Donut & Pie — Valid Part-to-whole Representation.** Используются для неотрицательных, непересекающихся компонентов определённого целого; при высокой кардинальности предпочтительны ранжированные столбцы или таблицы.
- **Scatter & Distribution — Capability-based Statistical Representation.** Используются при наличии совместимых наблюдений и определённой методологии распределения.
- **Sparklines — Contextual Compact Trend Representation.** Показывают компактную динамику с доступным периодом, направлением и существенными ограничениями.
- **Progress — Semantic Goal & Constraint Representation.** Прогресс, лимиты, диапазоны и этапы наследуют §15.7; универсальный progress bar не обязателен.
- **Calendar & Heatmap — Semantic Temporal Matrix Representation.** Ячейки имеют определённые интервалы, единицы и состояния доступности.
- **Specialized Charts — Contract-bound Specialized Representation.** Дополнительные типы графиков допускаются при определённой аналитической задаче и совместимом контракте.

#### Metric Cards & Analytical Summaries

- **Hierarchy — Existing Metric Hierarchy.** Используются утверждённые Primary, Secondary и Supporting Metric Levels согласно §05.
- **Card Contract — Context-complete Metric Presentation.** Карточка содержит применимые название, значение, единицу, период, роль данных, сравнение и существенные ограничения.
- **Primary Value — Semantic Primary Metric Selection.** Главный показатель определяется задачей представления, а не максимальным числовым значением.
- **Supporting Values — Contextual Supporting Metrics.** Дополнительные значения раскрывают контекст без дублирования первичной метрики.
- **Comparison — Explicit Baseline-aware Metric Comparison.** Изменение сопровождается доступным основанием сравнения согласно §15.6.
- **Card Consistency — Shared Metric Projection.** Карточка, график и детализация используют согласованные определения и ревизии.
- **Density — Contextual Analytical Density.** Количество метрик и деталей определяется доступным пространством и аналитической задачей.
- **Decorative Data — No Non-semantic Analytical Decoration.** Графики, индикаторы и числовые элементы не используются исключительно как декоративные заполнители.

#### Axes, Scales & Geometry

- **Axes — Semantic Axis Contract.** Оси имеют определённые метрику, единицу, шкалу, диапазон и применимый временной контекст.
- **Scale — Meaning-preserving Scale Selection.** Linear является базовой числовой шкалой; Logarithmic и другие шкалы допускаются при совместимой семантике и явном обозначении.
- **Baseline — Geometry-aware Baseline Policy.** Столбцы и другие представления длины или площади используют корректный baseline, обычно нулевой; исключения требуют специализированной семантики и явного обозначения.
- **Truncation — Explicit Non-zero Axis Disclosure.** Усечённая шкала не скрывает существенное влияние диапазона на визуальную интерпретацию.
- **Domain — Context-aware Scale Domain.** Диапазон включает применимые данные, пороги и сравнения без необоснованного искажения.
- **Shared Scale — Comparable Scale Alignment.** Представления, предназначенные для прямого визуального сравнения, используют совместимые шкалы или явно обозначают различия.
- **Multiple Axes — Restricted Multi-axis Representation.** Независимые шкалы используются только при обоснованной задаче и однозначной привязке серий; предпочтительны согласованные отдельные панели.
- **Ticks — Semantic Tick Resolution.** Шаг и формат делений учитывают единицу, диапазон, точность, временную семантику и доступное пространство.
- **Temporal Geometry — Interval-aware Temporal Positioning.** Реальные интервалы сохраняют временную семантику; категориальная равномерная шкала не выдаётся за непрерывную временную.
- **Negative Values — Signed Geometry Representation.** Отрицательные значения и переход через ноль сохраняют математический смысл.
- **Clipping — Explicit Visible-domain Boundaries.** Обрезка области просмотра не скрывает существование данных за её пределами.
- **Interpolation — Semantic Interpolation Policy.** Линейное, ступенчатое и иное соединение выбирается согласно природе метрики; сглаживание не создаёт неподтверждённых экстремумов и значений.
- **Grid — Neutral Analytical Infrastructure.** Сетка, оси и вспомогательные линии используют утверждённые нейтральные токены и не конкурируют с данными.

#### Series Identity & Visual Encoding

- **Architecture — Orthogonal Semantic Visual Encoding.** Идентичность серии, роль данных, предметная оценка, доступность и интерактивное состояние имеют независимые визуальные семантики.
- **Identity — Stable Semantic Series Identity.** Серия определяется метрикой, измерением, областью и ролью, а не индексом или цветом.
- **Color — Existing Visualization Color Contract.** Используются утверждённая палитра серий и аналитические роли Color System Refinement; новые произвольные палитры не вводятся.
- **Mapping — Stable Contextual Series Mapping.** Цвет и другие идентификаторы сохраняются при фильтрации, сортировке, изменении периода и обновлении данных в совместимом контексте.
- **Cardinality — Distinguishability-bound Series Cardinality.** Число одновременно отображаемых серий ограничивается фактической различимостью; применяются выбор серий, группировка, small multiples и детализация.
- **Role Encoding — Redundant Temporal Role Encoding.** Actual, Planned и Forecast различаются независимо от цвета.
- **Actual — Solid Line & Filled Circle.** Для линейных представлений базовое кодирование факта использует сплошную линию и заполненный круглый маркер.
- **Planned — Long Dash & Square.** План использует длинный штрих и квадратный маркер.
- **Forecast — Short Dash & Hollow Circle.** Прогноз использует короткий штрих и незаполненный круглый маркер.
- **Non-line Encoding — Representation-specific Role Encoding.** Для столбцов, областей и других представлений используются совместимые контуры, текстуры, заполнения и явные обозначения ролей.
- **Marker Density — Contextual Marker Visibility.** Маркеры могут отображаться выборочно при высокой плотности при условии сохранения различимости ролей и доступности точных значений.
- **Scenario Identity — Independent Scenario Encoding.** Идентичность сценария не заменяет кодирование Actual, Planned или Forecast.
- **Semantic Evaluation — Selective Semantic Highlighting.** Семантические цвета применяются только при подтверждённой предметной оценке.
- **Selection — Independent Interaction Encoding.** Hover, Focus, Selected и Muted не подменяют идентичность серии и роль данных.
- **Monochrome — Color-independent Analytical Interpretation.** Существенные серии, роли, пороги и состояния остаются различимыми без восприятия цвета.

#### Labels, Legends & Annotations

- **Labels — Semantic Data Label Contract.** Подписи используют согласованные единицы, точность, локаль и обозначения доступности согласно §15.2–15.4.
- **Density — Selective Data Label Presentation.** Постоянные подписи применяются там, где улучшают интерпретацию; остальные значения доступны через инспекцию или таблицу.
- **Collision — Meaning-preserving Label Resolution.** Пересечения разрешаются перераспределением, переносом, изменением плотности или доступной альтернативой; существенная информация не скрывается необратимо.
- **Legend — Semantic Series Legend.** Легенда однозначно связывает серию, роль, единицу и визуальное кодирование.
- **Legend Interaction — Explicit Legend Selection Semantics.** Скрытие серии, выделение и фильтрация различаются.
- **Hidden Series — Visible Series Visibility State.** Скрытые серии остаются доступными для восстановления; изменение видимости не изменяет исходные данные.
- **Annotations — Provenance-aware Analytical Annotations.** События, пороги, изменения и комментарии имеют определённое происхождение и привязку.
- **Thresholds — Semantic Reference Encoding.** Цели, ограничения, baseline и предупреждающие границы имеют самостоятельное обозначение.
- **Uncertainty — Methodology-aware Range Encoding.** Диапазоны, интервалы и области неопределённости раскрывают соответствующую семантику.
- **Transition — Explicit Temporal Role Boundary.** Существенная граница фактической и прогнозной областей обозначается явно.

#### Analytical Tables & Exact Values

- **Architecture — Shared Analytical Data Grid Contract.** Таблицы наследуют утверждённую компонентную архитектуру Data Grid и контракты §13.
- **Columns — Semantic Analytical Column Contract.** Столбцы имеют идентичность, тип, единицу, роль, формат, применимую сортировку и правила агрегации.
- **Alignment — Comparable Numeric Alignment.** Сопоставимые числовые значения выравниваются согласно §15.2.
- **Precision — Exact-value Access.** Округление представления не изменяет вычисления; существенные точные значения доступны без потери точности.
- **Sorting — Semantic Value Sorting.** Сортировка выполняется по исходной семантике, а не форматированным строкам; отсутствующие значения имеют определённое положение.
- **Totals — Contract-governed Table Totals.** Итоги вычисляются согласно типу метрики, области, фильтрам и правилам агрегации.
- **Total Scope — Explicit Total Scope.** Итог видимых строк, отфильтрованного набора и полной области различаются.
- **Grouping — Semantic Grouped Table Presentation.** Группировка, подытоги и раскрытие строк сохраняют идентичность и происхождение.
- **Mixed Roles — Explicit Role-aware Tabular Presentation.** Факт, план, прогноз, версии и сценарии обозначаются согласно §15.8.
- **Long Values — Precision-preserving Adaptation.** Длинные значения наследуют §12.9; произвольное усечение и потеря существенных цифр запрещены.

#### Integrity, Availability & Responsive Presentation

- **Availability — Semantic Analytical Availability States.** Confirmed Zero, Missing, Unavailable, Invalid, Partial, Pending, Stale и Not Applicable не подменяют друг друга.
- **Gaps — Explicit Missing Data Geometry.** Неизвестные значения не отображаются как нулевые; соединение через пропуски допускается только при явно определённой семантике оценки.
- **Partial Data — Scope-matched Partial Presentation.** Частичный результат имеет обозначение покрытия и существенных ограничений.
- **Empty States — Semantic Empty Analytical States.** Отсутствие источников, отсутствие подходящих записей, фильтрация и недоступность вычисления различаются.
- **Loading — Context-consistent Analytical Loading.** Загрузка не создаёт фиктивных значений; предыдущая проекция обозначается согласно её актуальности.
- **Responsive — Meaning-preserving Analytical Adaptation.** Адаптация сохраняет период, единицы, серии, роли, точность и доступность согласно §12.
- **Resolution — Analytical–Visual Resolution Separation.** Уменьшение визуальной плотности не изменяет аналитическую гранулярность без явного перехода.
- **Reduction — Meaning-preserving Visual Reduction.** Прореживание, агрегация для отображения и выбор точек сохраняют существенные экстремумы, границы, пропуски и пороги.
- **Alternative — Equivalent Accessible Analytical Representation.** Если график невозможно корректно представить в доступной области, используется совместимая альтернативная форма.

#### Accessibility, Privacy & Governance

- **Accessibility — Accessible Analytical Representation Contract.** Графики и таблицы предоставляют доступные названия, контекст, единицы, серии, существенные изменения и точные значения согласно §13.
- **Alternative Access — Equivalent Non-visual Data Access.** Существенная информация доступна через семантическое описание, структурированные данные или совместимую таблицу.
- **Interaction — Existing Accessible Interaction Contract.** Инспекция, выделение, фильтрация и навигация наследуют §13.8 и §15.10.
- **Privacy — End-to-end Visualization Privacy.** Защита распространяется на значения, геометрию, оси, подписи, легенды, цвета, пропорции, tooltip, доступные описания и производные показатели.
- **Masked Geometry — Inference-safe Analytical Masking.** Если геометрия раскрывает скрытые значения, соответствующая визуальная информация заменяется безопасным представлением с сохранением применимой структуры.
- **Consistency — Unified Analytical Presentation Contract.** Эквивалентные представления используют согласованные определения, контексты, единицы, версии и ревизии.
- **Performance — Correctness-preserving Visualization Performance.** Визуальные оптимизации не изменяют предметные результаты и наследуют §15.11.
- **Capabilities — Capability-based Visualization Support.** Реализуются только необходимые типы представлений; расширенные графики и статистические визуализации внедряются прогрессивно.
- **Quality Gate — Semantic Visualization & Presentation Validation.** Проверяются выбор представления, шкалы, геометрия, идентичность серий, различимость ролей, точность, адаптация, доступность, приватность и согласованность согласно §15.12.

### 15.10. Analytical Interaction & Exploration

#### Interaction Architecture

- **Architecture — Progressive Semantic Exploration.** Аналитическое взаимодействие развивается от обзора и инспекции к исследованию, детализации и авторитетным источникам.
- **Foundation — Existing Interaction & Navigation Contracts.** Применяются §13 и §14; аналитические взаимодействия не создают независимую систему навигации и управления состоянием.
- **Intent — Explicit Analytical Interaction Intent.** Inspect, Highlight, Select, Filter, Compare, Change Granularity, Zoom, Drill-down, Drill-through и Navigate имеют самостоятельную семантику.
- **Identity — Stable Semantic Analytical Target.** Цель взаимодействия определяется идентичностью метрики, серии, измерения, интервала или сущности, а не экранными координатами.
- **Capability — Contextual Analytical Interaction Capability.** Доступные действия определяются предметным контрактом и возможностями представления.
- **Discoverability — Explicit Analytical Affordance.** Интерактивные элементы имеют различимые признаки и доступные способы активации.
- **Equivalence — Representation-independent Interaction Semantics.** Эквивалентные действия в карточках, графиках и таблицах сохраняют смысл и область воздействия.

#### Inspection & Analytical Disclosure

- **Architecture — Progressive Analytical Inspection.** Quick Inspect раскрывает необходимый контекст; Full Detail предоставляет расширенную методологию, происхождение и связанные записи.
- **Quick Inspect — Context-complete Value Inspection.** Применимые атрибуты включают Metric, Value, Unit, Period, Series, Role, Scenario, Comparison и существенные ограничения.
- **Tooltip — Non-mutating Analytical Inspection.** Tooltip не изменяет фильтры, выбор, период и навигационное состояние.
- **Persistent Inspection — Explicit Inspection Persistence.** Закреплённая инспекция имеет определённую цель, состояние и способ закрытия.
- **Full Detail — Structured Analytical Detail Surface.** Расширенная детализация использует утверждённые Inspector, Drawer или Workspace согласно характеру задачи.
- **Methodology — Progressive Calculation Disclosure.** Определение, формула, входы, знаменатель, агрегация, единицы, версия и ограничения доступны согласно §15.5.
- **Coverage — Inspectable Data Quality & Coverage.** Частичные, устаревшие, оценочные и недоступные результаты раскрывают применимые причины.
- **Comparison — Inspectable Comparison Context.** Обе стороны сравнения, baseline и условия совместимости доступны согласно §15.6.
- **Forecast — Inspectable Forecast Methodology.** Прогноз раскрывает модель, as-of, горизонт, предположения и неопределённость согласно §15.8.
- **Precision — Accessible Exact-value Inspection.** Точные значения доступны без подмены округлённым или компактным представлением.

#### Highlight, Selection & Cross-filtering

- **Highlight — Non-mutating Analytical Highlight.** Hover и Focus обозначают текущую цель без изменения аналитического контекста.
- **Selection — Explicit Semantic Analytical Selection.** Выбор имеет определённую идентичность, область и жизненный цикл.
- **Selection Modes — Capability-bound Selection Modes.** Single, Multiple, Range и Domain-defined Selection допускаются при совместимой семантике.
- **Selection–Filter Separation — Explicit Selection–Filter Boundary.** Выделение не становится фильтром без определённого действия или явно обозначенного режима.
- **Cross-filter — Scope-bound Cross-filtering.** Межкомпонентная фильтрация применяется только к совместимым связанным областям.
- **Propagation — Explicit Analytical Propagation Contract.** Определяются источник, получатели, семантический предикат, зависимости и область воздействия.
- **Composition — Semantic Cross-filter Composition.** Новые предикаты объединяются, заменяются или исключаются согласно определённым правилам §15.6.
- **Linked Views — Explicit Linked-view Semantics.** Связанные представления могут синхронизировать инспекцию, выбор или фильтры; эти режимы не смешиваются.
- **Independent Views — Preserved Independent Analytical Scope.** Независимые аналитические области не изменяются вследствие взаимодействия в соседнем представлении.
- **Awareness — Persistent Active Analytical Filter Awareness.** Активные аналитические фильтры, их происхождение и область остаются различимыми.
- **Reset — Scope-aware Analytical Reset.** Сброс восстанавливает применимый контекст, не изменяя независимые предпочтения и области.
- **Lifecycle — Revision-aware Selection Reconciliation.** При изменении данных выбранная цель проверяется по семантической идентичности; исчезнувшая цель не заменяется произвольной соседней.

#### Drill-down, Drill-through & Traceability

- **Architecture — Semantic Analytical Exploration Graph.** Детализация использует определённые предметные отношения, измерения и источники.
- **Drill-down — Hierarchy-bound Analytical Breakdown.** Переход раскрывает совместимые составляющие метрики или более детальную гранулярность.
- **Drill-up — Context-preserving Analytical Ascent.** Возврат восстанавливает применимый уровень, область и условия исследования.
- **Drill-through — Source-bound Analytical Navigation.** Переход открывает исходные записи или совместимое представление, соответствующее выбранной метрике.
- **Traceability — Provenance-preserving Exploration.** Аналитический результат прослеживается до определения, компонентов, преобразований и канонических источников.
- **Contribution — Semantic Contribution Inspection.** Вклад записи или группы раскрывается согласно методологии; неаддитивные показатели не представляются как простая сумма вкладов.
- **Reconciliation — Source-to-result Reconciliation.** Детализация объясняет применимые правила включения, исключения, дедупликации, агрегации и оценки.
- **Navigation — Semantic Entity-first Analytical Navigation.** Переход к сущности использует каноническую идентичность и контракты §14.
- **Cross-module — Public-contract Analytical Navigation.** Межмодульные переходы используют публичные ссылки, совместимые контексты и определённые границы владения.
- **Unavailable Sources — Explicit Traceability Limitations.** Недоступный, удалённый или скрытый источник обозначается согласно целостности и приватности; фиктивная детализация запрещена.

#### Analytical Context Transfer & Restoration

- **Transfer — Selective Semantic Exploration Transfer.** При переходе передаются только совместимые период, фильтры, метрика, измерения, сценарий, версия и основание оценки.
- **Temporary Context — Navigation-scoped Analytical Exploration.** Фильтр, созданный переходом из аналитики, принадлежит контексту исследования и не становится постоянным предпочтением без отдельного действия.
- **Compatibility — Validated Exploration Context Transfer.** Целевой модуль проверяет применимость переданных параметров; несовместимые ограничения не применяются молча.
- **Awareness — Explicit Transferred Context Presentation.** Пользователь видит, почему целевое представление ограничено конкретным периодом, категорией или набором записей.
- **Restoration — Validated Analytical Return Context.** Возврат восстанавливает применимые исходные период, фильтры, гранулярность, сценарий, выбор и позицию согласно §14.
- **History — Semantic Exploration History.** Существенные переходы учитываются навигационной историей; hover, временная инспекция и визуальные эффекты не создают самостоятельные записи.
- **Addressability — Capability-bound Analytical Addressability.** Стабильные аналитические области могут иметь канонические адреса; временные состояния не обязаны становиться частью маршрута.
- **Persistence — Selective Exploration State Persistence.** Постоянные предпочтения, контекст исследования и кратковременные состояния имеют независимые правила сохранения.
- **Recovery — Non-destructive Exploration Reconciliation.** Устаревший или несовместимый контекст восстанавливается безопасно с обозначением существенных изменений.

#### Viewport, Zoom & Analytical Controls

- **Viewport — Analytical–Visual Viewport Separation.** Визуальная область просмотра не изменяет аналитический период автоматически.
- **Zoom — Explicit Zoom Semantics.** Visual Zoom и Analytical Range Selection являются различными действиями.
- **Pan — Context-bound Analytical Panning.** Перемещение внутри доступной области не изменяет определения метрики и не создаёт неподтверждённые данные.
- **Range — Explicit Analytical Range Commit.** Выбранный диапазон становится аналитическим периодом через определённый переход.
- **Granularity — Semantic Granularity Transition.** Изменение гранулярности пересчитывает совместимую метрику согласно §15.5.
- **Controls — Unified Analytical Control Contract.** Период, сравнение, фильтры, группировка, гранулярность и сценарий используют утверждённые компоненты и контракты §15.6.
- **View Switching — Context-preserving Representation Switching.** Переключение между графиком, таблицей и другими представлениями сохраняет совместимый контекст.
- **Reset View — Visual–Analytical Reset Separation.** Сброс масштаба и сброс аналитических фильтров имеют самостоятельную семантику.

#### Interaction Integrity & Accessibility

- **Lifecycle — Revision-aware Analytical Interaction.** Действия применяются к валидной цели и согласованному контексту; устаревшие результаты не подменяют актуальную область.
- **Pending — Context-consistent Interaction Feedback.** При пересчёте сохраняется различимость применённого, ожидающего и предыдущего контекста.
- **Failure — Non-destructive Analytical Interaction Recovery.** Ошибка исследования не изменяет канонические данные; применяются контракты восстановления §11.
- **Focus — Semantic Analytical Focus Management.** Фокус привязывается к семантической цели и восстанавливается при обновлении согласно §13.
- **Input — Equivalent Analytical Input Paths.** Существенные действия доступны через поддерживаемые клавиатурные, указательные и альтернативные способы ввода.
- **Keyboard — Existing Semantic Keyboard Contract.** Аналитические компоненты наследуют правила клавиатурной навигации и не создают конфликтующие глобальные команды.
- **Announcement — Event-bound Analytical Announcement.** Существенные изменения фильтров, выбора, результатов и ошибок доступны вспомогательным технологиям без избыточных повторов.
- **Privacy — End-to-end Exploration Privacy.** Инспекция, фильтры, связанные представления, история, навигация и источники не раскрывают защищённые данные прямо или косвенно.
- **Reveal — Scoped Temporary Analytical Reveal.** Временное раскрытие наследует утверждённые границы и длительность §11; переход к другому представлению не расширяет разрешение автоматически.
- **Performance — Interaction-aware Analytical Exploration.** Интерактивные действия сохраняют отзывчивость и согласованность согласно §15.11.
- **Capabilities — Capability-based Analytical Exploration.** Реализованные действия соблюдают обязательные контракты; расширенные cross-filtering, zoom и drill-down внедряются по предметной необходимости.
- **Quality Gate — Semantic Analytical Exploration Validation.** Проверяются намерение, идентичность цели, инспекция, выбор, фильтрация, область распространения, детализация, передача контекста, возврат, доступность, приватность и ревизионная согласованность согласно §15.12.

### 15.11. Analytical Performance & Resource Management

#### Performance Architecture

- **Architecture — Correctness-first Adaptive Performance.** Производительность оптимизируется при сохранении предметной корректности, целостности, доступности и приватности.
- **Philosophy — Evidence-driven Optimization.** Существенные оптимизации обосновываются измерениями, воспроизводимыми сценариями и наблюдаемыми ограничениями.
- **Responsibility — Layer-aligned Performance Responsibility.** Владение источниками, вычисления, публикация проекций и представление имеют определённые границы ответственности.
- **Resource Model — Bounded Analytical Resource Usage.** Вычисления, подписки, кэши, фоновые задачи и представления имеют контролируемую область и жизненный цикл.
- **Architecture Independence — Implementation-neutral Performance Contracts.** Контракты не требуют отдельного аналитического сервиса, глобального store, worker или дополнительного хранилища.
- **Priority — Interaction-first Scheduling.** Интерактивные действия и критические операции имеют приоритет над необязательными фоновыми вычислениями.
- **Degradation — Correctness-preserving Performance Degradation.** При ограниченных ресурсах уменьшается необязательная сложность представления или частота обновления, но не скрывается потеря точности и актуальности.

#### Derived Projections & Computation

- **Architecture — Dependency-scoped Analytical Computation.** Вычисляются только проекции, необходимые активным или обоснованно подготовленным областям.
- **Ownership — Domain-owned Analytical Computation.** Предметная методология принадлежит владельцу метрики; общие механизмы не содержат произвольных междоменных правил.
- **Identity — Semantic Projection Identity.** Проекция определяется метрикой, версией определения, областью, контекстом, единицами, основанием оценки и применимыми зависимостями.
- **Dependency — Explicit Analytical Dependency Graph.** Существенные зависимости определяются явно и не образуют неразрешимых вычислительных циклов.
- **Invalidation — Dependency-aware Projection Invalidation.** Изменение источника, определения, периода, фильтра, курса, единицы, сценария или другой существенной зависимости инвалидирует затронутые результаты.
- **Scope — Minimal Valid Invalidation Scope.** Инвалидация ограничивается зависимыми областями, если корректность такого ограничения подтверждена.
- **Reuse — Compatible Projection Reuse.** Эквивалентные запросы могут использовать общий результат при совместимых контекстах, ревизиях и правилах доступа.
- **Computation — Adaptive Full & Incremental Computation.** Полный пересчёт является допустимой базовой стратегией; инкрементальные вычисления применяются при доказанной эквивалентности.
- **Incremental Integrity — Full-result Equivalence.** Инкрементальные обновления корректно обрабатывают добавление, изменение, удаление, изменение классификации и исторические исправления.
- **Determinism — Context-bound Deterministic Projection.** Одинаковые входы и вычислительный контекст обеспечивают согласованный результат.
- **Canonical Boundary — Derived Data Non-authority.** Вычисляемые проекции и кэши не становятся независимым источником канонических данных.

#### Caching & Memoization

- **Architecture — Selective Derived Result Caching.** Кэширование применяется для подтверждённо повторяющихся или ресурсоёмких вычислений.
- **Key — Semantic Cache Identity.** Ключ учитывает все существенные зависимости результата; форматированная строка или идентичность UI-компонента не является достаточным ключом.
- **Validity — Revision-bound Cache Validity.** Кэшированный результат используется только при совместимых определениях, контекстах, ревизиях и правилах доступа.
- **Freshness — Explicit Cache Freshness.** Устаревшие результаты не представляются актуальными; применяются утверждённые состояния Stale и Pending.
- **Invalidation — Deterministic Cache Invalidation.** Изменения существенных зависимостей приводят к определённой инвалидации.
- **Lifecycle — Bounded Cache Lifecycle.** Кэш имеет контролируемый объём, срок жизни и правила освобождения.
- **Persistence — Selective Persistent Projection Policy.** Постоянное хранение производных результатов допускается при обоснованной необходимости, определённой версии и безопасном восстановлении.
- **Recovery — Rebuildable Derived Cache.** Повреждение или удаление кэша не приводит к потере канонических данных.
- **Memoization — Evidence-based Computation Memoization.** Мемоизация применяется при измеримой пользе и не используется как механизм обеспечения корректности.
- **Privacy — Privacy-aware Derived Cache.** Производные данные наследуют чувствительность источников; очистка и доступ регулируются §11.

#### Subscriptions & Reactive Updates

- **Architecture — Scope-bound Reactive Analytics.** Подписки принадлежат определённой области и жизненному циклу.
- **Granularity — Dependency-aware Subscription Granularity.** Область подписки соответствует необходимым данным и не требует глобального наблюдения за всеми модулями.
- **Deduplication — Shared Compatible Subscription Reuse.** Совместимые подписки могут переиспользоваться без смешения областей владения и доступа.
- **Isolation — Interaction–Subscription Isolation.** Локальный ввод, hover, focus и временные состояния не запускают несвязанные предметные запросы и пересчёты.
- **Lifecycle — Lifecycle-bound Subscription Cleanup.** Неактуальные подписки освобождаются при завершении применимого жизненного цикла.
- **Batching — Semantically Safe Update Batching.** Совместимые обновления могут объединяться без потери подтверждённых изменений.
- **Publication — Revision-consistent Reactive Publication.** Связанные представления получают согласованные проекции согласно §14.8.
- **Cross-module — Public-contract Reactive Dependencies.** Межмодульные подписки используют публичные контракты и не зависят от внутренних реализаций других модулей.

#### Scheduling, Cancellation & Concurrency

- **Architecture — Adaptive Analytical Scheduling.** Стратегия выполнения определяется стоимостью, срочностью и жизненным циклом вычисления.
- **Execution Classes — Semantic Computation Priority.** Interactive, Visible Analytical, Background и Deferred задачи имеют различимый приоритет.
- **Input — Responsive Draft Interaction.** Редактирование и управление аналитическими контролами не блокируются необязательными вычислениями.
- **Debouncing — Intent-preserving Input Coalescing.** Объединение частых изменений допускается для производных вычислений; подтверждённые операции и финальные намерения не теряются.
- **Cancellation — Lifecycle-aware Computation Cancellation.** Неактуальные вычисления отменяются при поддержке соответствующего механизма.
- **Supersession — Latest-valid-intent Publication.** Результат устаревшего намерения не публикуется вместо результата актуального контекста.
- **Concurrency — Revision-aware Concurrent Computation.** Параллельные вычисления проверяют применимые ревизии, контексты и владельцев перед публикацией.
- **Atomic Publication — Consistent Projection Commit.** Логически связанные результаты публикуются согласованно; промежуточные состояния обозначаются явно.
- **Background — Evidence-bound Background Execution.** Фоновые задачи имеют определённую необходимость, ограничения и жизненный цикл.
- **Workers — Measurement-driven Off-main-thread Computation.** Перенос вычислений с основного потока допускается при подтверждённой пользе с учётом передачи данных, памяти, отмены и приватности.
- **Failure — Non-destructive Analytical Computation Failure.** Ошибка или отмена не изменяет канонические источники и не уничтожает независимые валидные результаты.

#### Rendering & Large Data Presentation

- **Architecture — Selective Analytical Rendering.** Обновляются представления, затронутые изменением применимых данных или контекста.
- **Identity — Stable Rendering Identity.** Серии, строки, ячейки и интерактивные цели используют стабильную семантическую идентичность.
- **Virtualization — Capability-bound Large Data Virtualization.** Виртуализация применяется при измеримой необходимости и сохраняет фокус, доступность, выбор и корректность итогов.
- **Pagination — Semantic Data Pagination.** Страницы и частично загруженные наборы не подменяют полную аналитическую область.
- **Chart Resolution — Adaptive Visual Data Resolution.** Визуальная плотность адаптируется независимо от аналитической гранулярности.
- **Downsampling — Meaning-preserving Data Reduction.** Прореживание сохраняет существенные экстремумы, пропуски, границы, пороги и временную семантику.
- **Exact Access — Full-resolution Analytical Inspection.** Оптимизированное представление не ограничивает доступ к применимым точным данным и источникам.
- **Layout — Stable Analytical Geometry.** Обновления не создают необоснованных смещений, потери фокуса и нестабильности области взаимодействия.
- **Motion — Performance-aware Analytical Motion.** Анимация наследует §10 и не блокирует обновление данных или пользовательские действия.
- **Hidden Views — Lifecycle-aware Hidden Presentation.** Невидимые представления не требуют непрерывной визуальной обработки без обоснованной необходимости.
- **Responsive — Resource-aware Responsive Presentation.** Адаптация сохраняет аналитический смысл согласно §12 и §15.9.

#### Performance Measurement & Budgets

- **Architecture — Evidence-based Analytical Performance Budgets.** Бюджеты определяются измеримыми требованиями к реализованным возможностям и репрезентативным окружениям.
- **Metrics — Multidimensional Performance Measurement.** Учитываются задержка ввода, время до обратной связи, вычисление, публикация, отрисовка, запросы, память, объём кэша и количество подписок.
- **Scenarios — Representative Analytical Workload Matrix.** Проверяются типичные, расширенные и стрессовые наборы данных, сложные фильтры, длинные периоды, множественные серии и связанные представления.
- **Environment — Reproducible Performance Environment.** Измерения фиксируют версию приложения, окружение, набор данных, конфигурацию и сценарий.
- **Baseline — Measured Performance Baseline.** Оптимизации сравниваются с воспроизводимым исходным состоянием.
- **Budget Definition — Capability-specific Measurable Budgets.** Численные пределы утверждаются после получения базовых измерений и определения целевого окружения.
- **Regression — Evidence-based Performance Regression Detection.** Существенные ухудшения оцениваются относительно утверждённых бюджетов и сопоставимых условий.
- **Profiling — Existing-stack Diagnostic Strategy.** Используются доступные инструменты браузера, React, хранилищ и существующей тестовой инфраструктуры; новые зависимости требуют обоснования.
- **Diagnostics — Privacy-safe Performance Diagnostics.** Измерения и диагностические данные не раскрывают защищённые пользовательские значения.
- **Governance — Explicit Optimization Trade-offs.** Существенные компромиссы между временем, памятью, сложностью и поддерживаемостью документируются.

#### Resource Governance & Acceptance

- **Resource Ownership — Lifecycle-aligned Resource Ownership.** Подписки, кэши, задачи и визуальные ресурсы имеют определённого владельца.
- **Cleanup — Deterministic Analytical Resource Cleanup.** Завершённые и неактуальные области освобождают принадлежащие им ресурсы.
- **Pressure — Capability-based Resource Pressure Handling.** При ограничениях ресурсов допускается безопасное сокращение необязательных вычислений и представлений.
- **Recovery — Non-destructive Performance Recovery.** Перезапуск, очистка производных данных и восстановление не повреждают канонические источники.
- **Integrity — Performance-independent Analytical Correctness.** Оптимизированный и базовый вычислительные пути сохраняют эквивалентную предметную семантику.
- **Accessibility — Performance-preserving Accessible Interaction.** Оптимизация не удаляет доступные способы взаимодействия, фокус и существенные объявления.
- **Privacy — Resource-layer Privacy Inheritance.** Кэши, фоновые задачи, диагностические данные и временные проекции наследуют требования §11.
- **Capabilities — Progressive Performance Optimization.** Расширенные механизмы внедряются по измеримой необходимости, а не как обязательная часть первого релиза.
- **Quality Gate — Correctness-preserving Analytical Performance Validation.** Проверяются зависимости, инвалидация, согласованность, устаревшие результаты, отзывчивость, жизненный цикл ресурсов, эквивалентность оптимизаций и утверждённые бюджеты согласно §15.12.

### 15.12. Data Presentation & Analytics Quality Gate

#### Quality Gate Architecture

- **Architecture — Multilayer Analytical Validation.** Аналитическая архитектура проверяется на структурном, семантическом, вычислительном, интеграционном, презентационном и системном уровнях.
- **Philosophy — Correctness before Presentation & Performance.** Визуальная завершённость, отзывчивость и непрерывность не компенсируют некорректную аналитическую семантику.
- **Scope — Unified Analytical Validation Scope.** Проверки охватывают применимые требования §15.1–15.11 и наследуемые контракты §01–14.
- **Traceability — Invariant-to-evidence Traceability.** Нормативное требование связывается с инвариантом, сценарием, проверкой, доказательством и статусом.
- **Registry — Unified Analytical Invariant Registry.** Аналитические инварианты имеют стабильную идентичность, область, владельца, критичность и применимость.
- **Ownership — Layer-aligned Validation Ownership.** Проверки принадлежат соответствующим архитектурным слоям и предметным владельцам.
- **Independence — Implementation-independent Analytical Acceptance.** Корректность оценивается относительно контрактов, а не только текущей реализации.
- **Risk — Risk-based Analytical Validation Coverage.** Глубина проверок определяется последствиями ошибки, сложностью и областью воздействия.
- **Severity — Impact-based Violation Classification.** Используется существующая классификация критичности; дублирующая шкала не вводится.
- **Coverage — Invariant-driven Analytical Coverage.** Наличие тестов само по себе не подтверждает покрытие всех существенных инвариантов.

#### Structural & Semantic Validation

- **Architecture — Analytical Boundary Validation.** Проверяются предметное владение, публичные контракты, границы канонических и производных данных.
- **Identity — Stable Semantic Identity Validation.** Проверяются идентичности метрик, единиц, периодов, контекстов, целей, серий, сценариев и источников.
- **Contracts — Declarative Analytical Contract Conformance.** Проверяются обязательные и применимые атрибуты, типы, семантика и совместимость.
- **Dependencies — Explicit Analytical Dependency Validation.** Проверяются полнота существенных зависимостей, направление владения и отсутствие неразрешимых циклов.
- **Cross-module — Federated Analytical Boundary Validation.** Проверяются публичные проекции, совместимость, происхождение и отсутствие неявного двойного учёта.
- **Capabilities — Capability Contract Validation.** Реализованные, частично реализованные, запланированные и неподдерживаемые возможности различаются согласно существующей модели.

#### Numeric, Monetary & Temporal Validation

- **Numeric — Semantic Numeric Contract Validation.** Проверяются типы, точность, округление, локаль, парсинг, знаки, проценты, процентные пункты, знаменатели и состояния доступности.
- **Units — Semantic Unit Compatibility Validation.** Проверяются идентичность, размерность, преобразования, составные единицы и несовместимые операции.
- **Monetary — Monetary Integrity & Valuation Validation.** Проверяются minor units, валютная идентичность, точность, конвертация, историческая и текущая оценка, происхождение курсов и частичные результаты.
- **Financial Invariants — Canonical Financial Semantics Validation.** Проверяются применимые правила операций, переводов, задолженности, основного долга, процентов, комиссий и отсутствия двойного учёта.
- **Temporal — Semantic Temporal Contract Validation.** Проверяются типы времени, часовые пояса, календарные границы, интервалы, относительные периоды и восстановление.
- **Boundary Cases — Temporal Boundary Stress Validation.** Покрываются переходы суток, недель, месяцев, годов, високосные даты, изменения часового пояса и переходы локального времени.
- **Duration — Type-aware Temporal Arithmetic Validation.** Проверяются календарные и фактически прошедшие длительности, совместимость и арифметика.
- **Partial Period — Temporal Completion & Coverage Validation.** Проверяются незавершённые периоды, фактическое покрытие и сопоставимые интервалы.

#### Metric, Context & Comparison Validation

- **Metric — Semantic Metric Contract Validation.** Проверяются определения, версии, входы, формулы, допустимость и семантика результатов.
- **Aggregation — Aggregation Invariant Validation.** Проверяются Stock, Flow, Ratio, Weighted, Distinct, Snapshot, Sequence, Ordinal и предметные агрегаты.
- **Compatibility — Semantic Compatibility Matrix Validation.** Проверяются совместимые, условно совместимые, несовместимые и недоступные комбинации.
- **Grouping — Dimension & Cardinality Validation.** Проверяются идентичность измерений, членство, иерархии, неклассифицированные записи и исторические основания классификации.
- **Granularity — Semantic Granularity Transition Validation.** Проверяются автоматический выбор, ручное переопределение, пересчёт, границы интервалов и сохранение контекста.
- **Coverage — Metric Coverage & Availability Validation.** Проверяются пустые наборы, подтверждённый ноль, отсутствующие значения, частичные результаты и ограничения качества.
- **Reconciliation — Aggregate-to-source Reconciliation.** Проверяются итоги, компоненты, происхождение и применимые правила точности.
- **Context — Analytical Scope & Ownership Validation.** Проверяются наследование, переопределение, независимые области, разрешение приоритетов и жизненный цикл.
- **Filters — Semantic Filter Scenario Validation.** Проверяются типы предикатов, логика, зависимости, пустой выбор, применимость, сброс и восстановление.
- **Comparison — Semantic Comparison Validation.** Проверяются baseline, версии, покрытие, периоды, единицы, основания оценки и условия совместимости.
- **Difference — Numeric Difference Semantics Validation.** Проверяются абсолютные, относительные, процентные и нормализованные различия, включая нулевые и отрицательные baseline.
- **Normalization — Methodology-bound Normalization Validation.** Проверяются знаменатели, применимость, идентичность нормализованных метрик и раскрытие ограничений.

#### Goal, Constraint & Scenario Validation

- **Goals — Semantic Goal Evaluation Validation.** Проверяются типы целей, операторы, границы, baseline, точность, допуски и составные условия.
- **Progress — Multi-model Progress Validation.** Проверяются накопление, снижение, пороги, диапазоны, частота, регулярность, порядковые уровни, регресс и вырожденные случаи.
- **Constraints — Constraint & Resource Validation.** Проверяются область, потребление, остаток, превышение, пороги, повторяемость и перенос ресурсов.
- **Lifecycle — Goal Lifecycle & Historical Integrity Validation.** Проверяются состояния, достижение, сроки, версии, исправления, закрытие и архивирование.
- **Composition — Goal Dependency & Composition Validation.** Проверяются зависимости, веса, совместимость, общие ресурсы и отсутствие двойного учёта.
- **Trajectory — Goal Trajectory Validation.** Проверяются ожидаемый прогресс, темп, отклонение, прогноз и ограничения осуществимости.
- **Roles — Actual–Planned–Forecast Separation Validation.** Проверяется отсутствие подмены факта планом, прогнозом или оценкой неизвестного значения.
- **Planning — Plan Definition & Lifecycle Validation.** Проверяются распределения, обязательства, версии, повторяемость, активация и исторические baseline.
- **Reconciliation — Plan–Actual Relationship Validation.** Проверяются кардинальность, частичное выполнение, несопоставленные записи, отмена и исправление связей.
- **Forecast — Forecast Model Contract Validation.** Проверяются входы, as-of, горизонт, предположения, применимость, воспроизводимость и инвалидация.
- **Uncertainty — Forecast Uncertainty Semantics Validation.** Проверяются различия сценарных и статистических диапазонов, точность и отсутствие неподтверждённых вероятностей.
- **Scenarios — Scenario Isolation & Compatibility Validation.** Проверяются наследование, переопределения, активация, сравнение и изоляция симуляций.
- **Projection — Role-aware Projection Composition Validation.** Проверяются временные области, Stock–Flow семантика, частичные периоды и предотвращение двойного учёта.
- **Evaluation — Historical Forecast Integrity Validation.** Проверяются исторические версии, применимость оценки точности и отсутствие использования неизвестных на момент прогноза данных.

#### Visualization & Presentation Validation

- **Selection — Analytical Representation Suitability Validation.** Проверяется соответствие типа представления метрике и аналитической задаче.
- **Geometry — Meaning-preserving Visualization Geometry Validation.** Проверяются шкалы, baseline, диапазоны, интервалы, пропуски, отрицательные значения и интерполяция.
- **Series — Stable Series Identity Validation.** Проверяется сохранение идентичности при фильтрации, сортировке, обновлении и адаптации.
- **Encoding — Redundant Semantic Encoding Validation.** Проверяются независимые каналы идентичности серии, роли данных, оценки и интерактивного состояния.
- **Monochrome — Multi-series Monochrome Validation.** Проверяется различимость нескольких категорий и Actual, Planned, Forecast без использования цветовых различий.
- **Labels — Analytical Label & Legend Validation.** Проверяются единицы, точность, роли, коллизии, скрытые серии и доступность контекста.
- **Tables — Semantic Analytical Table Validation.** Проверяются сортировка, выравнивание, группировка, точные значения, подытоги и область итогов.
- **States — Analytical Availability State Validation.** Проверяются нулевые, отсутствующие, частичные, устаревшие, вычисляемые и неприменимые результаты.
- **Responsive — Meaning-preserving Analytical Adaptation Validation.** Проверяются период, единицы, серии, роли, длинные значения, точность и альтернативные представления.
- **Reduction — Visual Reduction Equivalence Validation.** Проверяется сохранение существенных экстремумов, пропусков, границ и доступа к точным данным.
- **Consistency — Cross-representation Analytical Equivalence.** Карточки, графики, таблицы, инспекторы и экспорт используют согласованные семантические результаты.

#### Interaction & Exploration Validation

- **Intent — Analytical Interaction Intent Validation.** Проверяются различия инспекции, выделения, выбора, фильтрации, изменения периода и навигации.
- **Inspection — Context-complete Inspection Validation.** Проверяются точные значения, методология, ограничения и отсутствие неявных мутаций.
- **Selection — Semantic Selection Lifecycle Validation.** Проверяются стабильная идентичность, множественный выбор и восстановление после обновления.
- **Cross-filter — Scoped Analytical Propagation Validation.** Проверяются область распространения, совместимость, композиция, видимость и сброс фильтров.
- **Exploration — Drill-down & Drill-through Scenario Validation.** Проверяются детализация, происхождение, вклад, источники и корректность переходов.
- **Transfer — Analytical Context Transfer Validation.** Проверяются совместимые параметры, временные ограничения, межмодульные переходы и отсутствие изменения постоянных предпочтений.
- **Restoration — Analytical Return-context Validation.** Проверяется восстановление применимых периода, фильтров, гранулярности, сценария, выбора и позиции.
- **Viewport — Visual–Analytical Viewport Validation.** Проверяются масштаб, перемещение, выбор диапазона и независимость визуального состояния.
- **Input — Equivalent Analytical Interaction Path Validation.** Проверяются поддерживаемые способы ввода, клавиатура, фокус и доступные альтернативы.
- **Failure — Non-destructive Exploration Recovery Validation.** Проверяются отмена, ошибки, исчезнувшие цели и несовместимый контекст.

#### Integrity, Privacy & Accessibility Validation

- **Integrity — End-to-end Analytical Integrity Validation.** Проверяются наследование качества, доступность, покрытие, точность и отсутствие неподтверждённых значений.
- **Revision — Revision-consistent Analytical Publication Validation.** Проверяется согласованность источников, определений, контекстов, версий и проекций.
- **Traceability — End-to-end Analytical Provenance Validation.** Проверяется прослеживаемость от представления до применимых канонических источников.
- **Privacy — Cross-representation Analytical Privacy Validation.** Проверяются значения, геометрия, пропорции, оси, сравнения, tooltip, легенды, история, экспорт и доступные описания.
- **Inference — Derived Data Disclosure Validation.** Проверяется отсутствие косвенного восстановления скрытых данных через производные результаты и связанные представления.
- **Reveal — Scoped Analytical Reveal Validation.** Проверяются область, длительность и прекращение временного раскрытия.
- **Accessibility — Existing Accessibility Quality Contract.** Применяются утверждённые WCAG 2.2 AA и дополнительные контракты §13.
- **Alternative Access — Non-visual Analytical Equivalence Validation.** Проверяется доступность существенной аналитической информации без визуального восприятия.
- **Recovery — Analytical Failure & Recovery Validation.** Проверяются ошибки источников, частичная доступность, повреждённые производные данные и безопасное восстановление.

#### Performance & Resource Validation

- **Computation — Analytical Computation Equivalence Validation.** Оптимизированные и базовые вычисления проверяются на семантическую эквивалентность.
- **Invalidation — Dependency Invalidation Scenario Validation.** Проверяются изменения, добавления, удаления, исторические исправления и зависимые проекции.
- **Caching — Derived Cache Validity Validation.** Проверяются идентичность, ревизии, актуальность, очистка и безопасное восстановление.
- **Subscriptions — Reactive Scope & Lifecycle Validation.** Проверяются области подписок, отсутствие необоснованных пересчётов и освобождение ресурсов.
- **Concurrency — Stale-result & Race-condition Validation.** Проверяются конкурирующие вычисления, отмена, изменение контекста и защита от устаревших результатов.
- **Interaction Performance — Measured Analytical Responsiveness.** Проверяются ввод, фильтрация, инспекция, обновление и сложные представления.
- **Workload — Representative Analytical Workload Validation.** Используются воспроизводимые типичные, расширенные и стрессовые наборы данных.
- **Resources — Bounded Analytical Resource Validation.** Проверяются память, кэши, подписки, фоновые задачи и освобождение ресурсов.
- **Budgets — Evidence-based Performance Budget Validation.** Численные пределы проверяются после их утверждения на основе репрезентативных измерений.
- **Regression — Continuous Analytical Performance Regression Governance.** Существенные ухудшения оцениваются относительно утверждённых baseline и бюджетов.

#### Validation Infrastructure & Evidence

- **Test Data — Synthetic Analytical Stress Matrix.** Используются синтетические воспроизводимые данные, включая граничные, несовместимые, частичные и ошибочные состояния.
- **Reference Cases — Independent Reference Calculation Validation.** Существенные формулы проверяются по независимо определённым ожидаемым результатам.
- **Invariant Testing — Property & Invariant-based Validation.** Проверяются применимые свойства сохранения, монотонности, совместимости, эквивалентности и отсутствия двойного учёта.
- **Scenario Coverage — Risk-based Analytical Scenario Combination.** Комбинации периодов, единиц, ролей, фильтров, ревизий, приватности и ошибок выбираются согласно риску.
- **Tooling — Existing-stack Validation Architecture.** Используются существующие unit, integration, Playwright, браузерные и ручные проверки; новые инструменты требуют обоснования.
- **Visual Regression — Selective Analytical Visual Regression.** Проверяются критические графики, таблицы, адаптивность, темы, монохромная различимость и состояния данных.
- **Assistive Technology — Existing Tiered Accessibility Validation.** Применяется утверждённая матрица вспомогательных технологий.
- **Evidence — Reproducible Analytical Validation Evidence.** Доказательства фиксируют требование, сценарий, окружение, набор данных, ожидаемый и фактический результат.
- **Diagnostic Privacy — Privacy-safe Validation Evidence.** Тесты, скриншоты, логи и отчёты не раскрывают защищённые пользовательские данные.

#### Acceptance & Release Governance

- **Architecture — Evidence-based Analytical Acceptance Gate.** Приёмка определяется подтверждённым соблюдением применимых инвариантов.
- **Status — Existing Validation Status Model.** Используются Passed, Conditional, Failed, Not Verified и Not Applicable согласно ранее утверждённым контрактам.
- **Capability Acceptance — Capability-scoped Analytical Acceptance.** Приёмка относится к конкретной реализованной возможности и области релиза.
- **Blocking — Integrity-first Release Blocking.** P0/P1 нарушения в заявленной области блокируют приёмку согласно существующей политике; обязательные непроверенные инварианты не считаются выполненными.
- **Conditional Acceptance — Explicit Non-critical Acceptance Conditions.** Условная приёмка допускается только для некритических ограничений с определённой областью, обоснованием и дальнейшими действиями.
- **Not Applicable — Evidence-bound Applicability Classification.** Неприменимость требует обоснования; отсутствие реализации не подменяет обязательную проверку заявленной возможности.
- **Progressive Release — Contract-preserving Capability Delivery.** Finance, Habits и будущие модули могут внедрять аналитические возможности независимо при соблюдении применимых контрактов.
- **Design–Implementation Separation — Explicit Design & Implementation Status.** Утверждение архитектуры не подтверждает корректность программной реализации.
- **Regression Governance — Continuous Analytical Contract Governance.** Изменения метрик, формул, источников, контекстов, визуальных представлений и вычислительных механизмов требуют повторной проверки затронутых инвариантов.
- **Completion — Evidence-bound Analytical Quality Completion.** Quality Gate считается пройденным только после подтверждения обязательных требований заявленной области без блокирующих нарушений.
