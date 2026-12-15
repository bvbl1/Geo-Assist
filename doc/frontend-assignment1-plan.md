# План разработки фронтенда GeoAssist Console

**Курс:** Advanced Frontend (AF 1302), Assignment 1 — Design and Implementation of a Modular Frontend Application Architecture (20 баллов, LO1).
**Срок:** около 2 недель.
**Связь с диссертацией:** «Разработка метода перевода запросов на естественном языке в геопространственные запросы в мессенджере».

---

## 1. Цель

Заменить текущий `web/` (каталог мест без глобального стейта, аналитики и связи с темой диссертации) новым модульным SPA **GeoAssist Console**. Это аналитическая консоль и исследовательский стенд, который:

1. закрывает все требования Assignment 1: модули, паттерны, стейт, асинхронность, документацию;
2. служит прототипом пользовательской части диссертации: диалоговый NL-ассистент, модель пространственного намерения, уточняющие вопросы, эксперименты и метрики;
3. использует существующий Go-бэкенд GeoAssist без изменений, а недостающие API на время задания закрывает моками.

## 2. Требования задания и где они закрыты

| Требование | Где реализовано |
|---|---|
| Модули: auth/profile, dashboard/analytics, project/task management, data visualization, notifications/settings | `features/auth`, `features/analytics`, `features/experiments`, `features/explore` + `features/assistant` (карта, графики), `features/notifications`, `features/settings` |
| Независимая разработка модулей, минимум связей | Публичный API фичи через `index.ts`, запрет глубоких импортов (eslint-plugin-boundaries), связь через события store |
| Task 1: архитектура, ответственность компонентов, диаграмма | `doc/frontend/architecture.md`, Mermaid-диаграммы (раздел 12) |
| Task 2: структура, ≥3 независимые фичи, разделение UI / логики / доступа к данным, общие хуки и сервисы, глобальный стейт | Feature-based структура, Container/Presenter, слои `api → model → hooks → containers → components`, Redux Toolkit |
| Task 3: REST или mock API, loading/success/error, предсказуемые обновления, связь независимых компонентов | RTK Query + MSW, общий `<AsyncBoundary>`, чистые редьюсеры, `listenerMiddleware` |
| Task 4: обоснование паттернов, риски масштабирования, сравнение с альтернативой | Технический отчёт (раздел 13) |
| Deliverables | GitHub, диаграмма, описание структуры, отчёт на 5–7 страниц, README, демо и защита |

### Распределение по критериям оценки

| Критерий | Баллы | Чем закрываем |
|---|---:|---|
| Architectural design and modularity | 5 | Feature-based + слои + boundaries-lint + composition root + диаграммы |
| Implementation of components and features | 5 | 7 фич, Container/Presenter, переиспользуемый UI-кит |
| State management and async operations | 4 | RTK slices, RTK Query, thunks с DI, listener middleware, три состояния запроса везде |
| Architectural justification and comparative analysis | 4 | Отчёт: сравнение с TanStack Query + Context, Angular DI, микрофронтендами; ADR-заметки |
| Code quality and documentation | 2 | TS strict, ESLint, Prettier, тесты, CI, README, `architecture.md` |

## 3. Решения (кратко, подробнее в ADR)

| # | Решение | Альтернатива | Почему так |
|---|---|---|---|
| ADR-1 | **React 19 + TypeScript strict + Vite** | Angular 19 | Опыт и код от текущего `web/`, типы из OpenAPI уже генерируются |
| ADR-2 | **Feature-based архитектура** (облегчённый Feature-Sliced Design) | Слои по типам (`components/`, `pages/`, `services/`) | Фича меняется в одной папке, модули развиваются независимо |
| ADR-3 | **Redux Toolkit** для клиентского стейта + **RTK Query** для серверного | Context API + TanStack Query (как в старом `web/`) | Один предсказуемый поток действий, DevTools и time-travel, `listenerMiddleware` для межмодульных событий, кэш-теги для инвалидации |
| ADR-4 | **DI через composition root**: сервисы передаются в `thunk.extraArgument`, `baseQuery` и `ServicesContext` | Прямые импорты реализаций | Mock- и HTTP-реализации переключаются без изменений в фичах, проще тестировать; будущий настоящий NL-сервис подключается без правок UI |
| ADR-5 | **MSW** для недостающих API и офлайн-режима | json-server, ручные моки в коде | Перехват на уровне сети: фичи не знают, что ответ замокан; работает в тестах и браузере |
| ADR-6 | **Tailwind CSS v4 + shadcn/ui (Radix)** | 1400 строк самописного CSS (как сейчас), MUI | Компоненты принадлежат проекту, доступность из Radix, быстрая и аккуратная консоль |
| ADR-7 | **Новый фронт в этом же репозитории, в `web/`** (ветка `feature/console`, старый фронт помечен тегом `db-course-final`) | Отдельный репозиторий | Go уже раздаёт `web/dist`, Docker Compose продолжает работать; история проекта едина. Если преподаватель требует отдельный репозиторий, `web/` выносится без правок благодаря mock-режиму |

## 4. Модули (фичи)

### 4.1 `auth`: аутентификация и профиль
- Вход, регистрация, выход, профиль (`/api/v1/auth/*`, `/api/v1/me`).
- `sessionSlice`: `user`, `status: 'unknown' | 'authenticated' | 'anonymous'`.
- `RequireAuth` и `RequireRole('admin')` защищают маршруты.
- При выходе вызываются `api.util.resetApiState()` и отмена активных запросов (логика старого `resetRequests`).

### 4.2 `explore`: каталог и карта
- Поиск: `q`, `category`, `tag`, точка и радиус, пагинация. Карточка места, избранное и оценка.
- RTK Query: `getPlaces`, `getPlace`, `getCategories`, `toggleFavorite`, `ratePlace`; теги `Place` и `Favorite`.
- Параметры фильтра хранятся в URL (`search-params.ts` из старого кода), чтобы ссылкой можно было поделиться.

### 4.3 `assistant`: NL-ассистент (ключевая фича, связь с диссертацией)
Экран в стиле мессенджера, разделённый на три части:
1. **Чат.** Сообщения пользователя, ответы ассистента, уточняющие вопросы с кнопками быстрых ответов.
2. **Intent Inspector.** Текущее пространственное намерение в виде полей. У каждого условия есть бейдж источника: `текущее сообщение` или `контекст диалога`. Под ним история версий намерения с подсветкой изменений.
3. **Карта и результаты.** Опорная точка, круг радиуса, найденные места.

Поток одной реплики:
1. `sendMessage(text)` отправляется в `NlInterpreter.interpret({ message, dialog })`.
2. Сервер (сейчас mock) возвращает либо `{ kind: 'query', intent, query }`, либо `{ kind: 'clarification', intent, question, options }`.
3. Если это `query`, `PlacesGateway.search(query)` выполняет поиск через `GET /api/v1/places?...`.
4. Store получает `intentResolved` и `resultsReceived`, и карта с инспектором обновляются.
5. Каждый ход пишется в журнал запросов (`interactionLog`), а из него строится аналитика.

### 4.4 `experiments`: управление задачами и экспериментами
Это раздел «project/task management» из задания, переосмысленный под диссертацию:
- **Набор (Suite):** проект с названием, описанием и списком тест-кейсов.
- **Тест-кейс (Task):** цепочка реплик (1–3 сообщения), ожидаемое намерение, статус `draft | ready | passed | failed`, теги (тип отношения, наличие уточнения).
- CRUD наборов и кейсов, фильтры и поиск, канбан или таблица по статусам.
- **Прогон (Run):** асинхронный thunk проходит кейсы через `NlInterpreter`, сравнивает результат с ожиданием и показывает прогресс (`3/20`). Прогон можно отменить через `AbortController`. Итог сохраняется как `RunResult`.
- Здесь появляется прообраз экспериментальной главы: точность, число уточнений и время по каждому прогону.

### 4.5 `analytics`: дашборд
- KPI-плитки: доля успешно выполненных задач, среднее число уточнений, медианная латентность, число диалогов.
- Графики (Recharts): распределение отношений (`near`, `within`, `nearest`…), динамика точности по прогонам, латентность (гистограмма), топ категорий и ориентиров.
- Фильтр периода и набора экспериментов. Данные берутся из `GET /analytics/summary`, который mock вычисляет по журналу и прогонам.

### 4.6 `notifications`: уведомления
- `notificationsSlice` на `createEntityAdapter`: `id`, `type`, `title`, `createdAt`, `read`, `link`.
- Колокольчик со счётчиком, выпадающий центр уведомлений, тосты.
- **Не импортирует другие фичи.** Подписывается через `listenerMiddleware` на публичные события:
  - `experiments/runFinished`: «Прогон завершён: 17/20 пройдено»;
  - `assistant/clarificationRequested`, если пользователь ушёл со страницы ассистента;
  - любой `rejected` RTK Query с 5xx или сетевой ошибкой: «Сервер недоступен»;
  - `admin/modelRebuilt`, если позже подключим рекомендации.

### 4.7 `settings`: настройки
- Тема (light, dark, system), единицы расстояния (м/км), радиус по умолчанию, центр карты по умолчанию.
- **Режим данных:** `live` (настоящий бэкенд) или `mock` (MSW). Для демонстрации на защите можно задать задержку mock-API и процент ошибок, чтобы показать loading и error.
- Сохраняется в `localStorage` через listener (`settings/*` → persist), гидрация при старте.

### 4.8 Что берём из старого `web/`
| Что | Куда |
|---|---|
| `shared/api/client.ts` (CSRF, ApiError, отмена при смене сессии) | `shared/api/http-client.ts` + `baseQuery` |
| `shared/api/generated/schema.d.ts` (openapi-typescript) | Без изменений |
| `modules/catalog/search-params.ts` + тесты | `features/explore/lib` |
| `shared/map/MapCanvas.tsx` | `shared/ui/map` (расширяем кругом радиуса и опорной точкой) |
| zod-схемы форм | `features/auth/model`, `features/explore/model` |

Рекомендации (`/me/recommendations`) и админка мест не входят в обязательный объём. Их можно перенести последними как отдельную фичу `recommendations`, если останется время.

## 5. Структура проекта

```text
web/
├─ src/
│  ├─ app/                         # Сборка приложения, знает обо всех фичах
│  │  ├─ composition.ts            # composition root: выбор реализаций сервисов (mock/live)
│  │  ├─ store.ts                  # configureStore, extraArgument, listenerMiddleware
│  │  ├─ listeners.ts              # регистрация межмодульных слушателей
│  │  ├─ router.tsx                # маршруты, lazy-загрузка страниц фич
│  │  ├─ providers.tsx             # Redux, ServicesContext, Theme, Router
│  │  └─ layout/                   # AppShell: сайдбар, топбар, колокольчик
│  ├─ features/
│  │  ├─ auth/
│  │  ├─ explore/
│  │  ├─ assistant/
│  │  │  ├─ api/                   # assistantApi (RTK Query endpoints), DTO-мапперы
│  │  │  ├─ model/                 # dialogSlice, selectors, thunks, intent-update rules
│  │  │  ├─ hooks/                 # useDialog, useSendMessage, useIntentHistory
│  │  │  ├─ containers/            # AssistantPageContainer, ChatContainer, InspectorContainer
│  │  │  ├─ components/            # ChatMessageList, MessageBubble, IntentCard, ConstraintBadge…
│  │  │  ├─ lib/                   # чистые функции: diffIntent, formatRelation
│  │  │  └─ index.ts               # публичный API: страница, события, селекторы
│  │  ├─ experiments/
│  │  ├─ analytics/
│  │  ├─ notifications/
│  │  └─ settings/
│  ├─ entities/                    # доменные типы, общие для нескольких фич
│  │  ├─ place/                    # Place, Category, PlaceCard (презентер)
│  │  └─ spatial-intent/           # SpatialIntent, Constraint, Relation + валидаторы
│  ├─ shared/                      # Ничего не знает о фичах
│  │  ├─ api/                      # http-client, baseApi (createApi + baseQuery), ApiError, generated/
│  │  ├─ services/                 # интерфейсы: NlInterpreter, PlacesGateway, Clock, Storage
│  │  ├─ ui/                       # shadcn-компоненты, AsyncBoundary, EmptyState, ErrorState, MapView
│  │  ├─ hooks/                    # useDebounce, useMediaQuery, useServices, useAbortableAction
│  │  ├─ lib/                      # format, geo (haversine), units
│  │  └─ config/                   # env, константы
│  ├─ mocks/                       # MSW: handlers, in-memory db, rule-based интерпретатор, газеттир
│  └─ main.tsx
├─ e2e/                            # Playwright (2–3 сценария)
└─ ...
```

### Правила зависимостей (проверяет ESLint)

```text
app → features → entities → shared
```

- `shared` не импортирует ничего выше себя.
- `entities` импортируют только `shared`.
- Фича не импортирует другую фичу. Связь идёт только через store-события, `entities` или композицию в `app`.
- Снаружи фичи доступен только её `index.ts`, глубокие импорты `features/x/model/...` запрещены.
- `mocks/` подключается только в `app/composition.ts` и в тестах.

Реализация: `eslint-plugin-boundaries` (или `import/no-restricted-paths`) + `no-restricted-imports` на глубокие пути. Нарушение роняет `npm run lint` и CI.

### Слои внутри фичи

| Слой | Ответственность | Что может импортировать |
|---|---|---|
| `api/` | Эндпоинты RTK Query, DTO ↔ доменные типы | `shared/api`, `entities` |
| `model/` | Slices, селекторы, thunks, чистые доменные правила | `api/`, `entities`, `shared/services` (только интерфейсы) |
| `hooks/` | Фасад для UI: объединяет селекторы, мутации и навигацию | `model/`, `api/` |
| `containers/` | Получают данные через хуки, обрабатывают состояния, передают props | `hooks/`, `components/`, `shared/ui` |
| `components/` | **Презентеры**: только props → JSX, без store и fetch | `shared/ui`, `entities` (типы, презентеры) |

## 6. Глобальный стейт

```ts
RootState = {
  api: /* RTK Query cache: places, categories, favorites, experiments, analytics */,
  session:       { user: User | null; status: 'unknown' | 'authenticated' | 'anonymous' },
  assistant:     { dialogId; turns: Turn[]; intentHistory: SpatialIntent[]; pending: boolean;
                   lastError: AppError | null; selectedPlaceId: string | null },
  experiments:   { activeRun: { runId; suiteId; done; total; status } | null;   // CRUD в RTK Query
                   filters },
  notifications: EntityState<Notification> & { panelOpen: boolean },
  settings:      { theme; units; defaultRadiusM; mapCenter; dataMode: 'live' | 'mock';
                   mockLatencyMs; mockErrorRate },
}
```

**Принципы:**
- Серверные данные живут только в кэше RTK Query, в slices их не копируем.
- Slices хранят клиентский стейт: сессию, диалог, прогресс прогона, UI-состояния.
- Все изменения идут через именованные actions, а редьюсеры остаются чистыми функциями. Это обеспечивает предсказуемость и упрощает тесты.
- Производные данные (непрочитанные уведомления, текущее намерение, процент прохождения) считаются мемоизированными селекторами `createSelector`.

### Асинхронность: единый контракт трёх состояний
- RTK Query даёт `isLoading`, `isFetching`, `isError`, `data`.
- Thunks используют `createAsyncThunk` с `pending`, `fulfilled` и `rejected`, ошибки нормализуются в `AppError { code, message, status, retryable }`.
- `shared/ui/AsyncBoundary` принимает `{ status, error, onRetry, empty }` и рисует скелетон, ошибку с кнопкой «Повторить», пустое состояние или контент. Так все фичи отображают состояния одинаково.
- Устаревшие ответы ассистента отбрасываются по `requestId` (`condition` и `signal` в thunk). Новое сообщение отменяет предыдущий запрос.

### Связь независимых компонентов (что показать на защите)
1. **Через store-события.** `assistant` выдаёт `intentResolved(intent)`. Карта, инспектор и журнал аналитики подписаны на селекторы и ничего не знают друг о друге.
2. **Через `listenerMiddleware`.** `experiments/runFinished` создаёт уведомление и инвалидирует тег `Analytics`, после чего дашборд перезапрашивает данные. Ни `notifications`, ни `analytics` не импортируют `experiments`.
3. **Через инвалидацию кэша.** `toggleFavorite` в explore инвалидирует `Favorite`, и счётчик в профиле обновляется сам.

## 7. Внедрение зависимостей

```ts
// shared/services/contracts.ts — только интерфейсы
export interface NlInterpreter {
  interpret(input: { message: string; dialog: DialogContext }, signal?: AbortSignal): Promise<InterpretResult>;
}
export interface PlacesGateway { search(q: GeoQuery, signal?: AbortSignal): Promise<PlacePage>; }
export interface Clock { now(): Date }
export interface KeyValueStorage { get<T>(k: string): T | null; set<T>(k: string, v: T): void }
export type Services = { http: HttpClient; nl: NlInterpreter; places: PlacesGateway; clock: Clock; storage: KeyValueStorage };

// app/composition.ts — единственное место, где выбираются реализации
export function createServices(mode: 'live' | 'mock'): Services { ... }

// app/store.ts
configureStore({
  reducer,
  middleware: (gDM) => gDM({ thunk: { extraArgument: services } })
                       .prepend(listener.middleware).concat(baseApi.middleware),
});
// thunk: createAsyncThunk<..., { extra: Services }>(..., (arg, { extra }) => extra.nl.interpret(...))
```

- React-компонентам сервисы доступны через `ServicesContext` и `useServices()`, например для геолокации и форматирования единиц.
- В тестах создаётся store с фейковыми сервисами: `createTestStore({ nl: fakeInterpreter })`.
- **Связь с диссертацией:** настоящий интерпретатор (Go или Python + LLM) позже станет новой реализацией `NlInterpreter`, и фронт не изменится.

## 8. Модель пространственного намерения (entities/spatial-intent)

Модель берётся из научной новизны диссертации:

```ts
type Source = 'current' | 'dialog' | 'default' | 'clarification';

type Relation = 'near' | 'within' | 'nearest' | 'not_farther_than';

interface Constraint<T> { value: T; source: Source; turn: number }

interface SpatialIntent {
  version: number;
  target:   Constraint<{ category?: string; tags?: string[]; nameQuery?: string }> | null;
  anchor:   Constraint<{ name: string; lon: number; lat: number; ambiguous?: Candidate[] }> | null;
  relation: Constraint<Relation> | null;
  distance: Constraint<{ meters: number }> | null;
  limit:    Constraint<number> | null;
}

type InterpretResult =
  | { kind: 'query'; intent: SpatialIntent; query: GeoQuery; explanation: string }
  | { kind: 'clarification'; intent: SpatialIntent; missing: keyof SpatialIntent;
      question: string; options?: { label: string; value: unknown }[] }
  | { kind: 'unsupported'; reason: string };

// GeoQuery однозначно соответствует GET /api/v1/places
interface GeoQuery { category?: string; tag?: string; q?: string; longitude: number; latitude: number; radius_m: number; limit: number }
```

### Правила обновления (чистые функции `applyTurn(prev, parsed) → next`)
| Реплика | Действие | Пример |
|---|---|---|
| Новое условие | Добавить, `source='current'` | «найди кафе» → target |
| Уточнение существующего | Заменить значение, старое уходит в историю | «а теперь в пределах 500 м» → distance |
| Отмена | Удалить условие | «без ограничения по расстоянию» |
| Не упомянуто | Перенести из прошлого намерения, `source='dialog'` | anchor остаётся «AITU» |
| Новая тема | Сброс контекста | «а где библиотеки у Байтерека?» → новые target и anchor |

**Выбор уточнения:** если нет `anchor` и нет точки пользователя, ассистент спрашивает «Рядом с чем искать?» с вариантами (моё местоположение, центр, выбрать на карте). Если `anchor` неоднозначен, предлагаются кандидаты. Если нет `target`, спрашивается «Что искать?» с категориями.

Правила покрываются юнит-тестами: таблица из реплик и ожидаемых намерений. Эту же таблицу можно использовать в диссертации.

## 9. Mock API (MSW)

| Эндпоинт | Режим `live` | Режим `mock` |
|---|---|---|
| `/api/v1/auth/*`, `/api/v1/me` | Go-бэкенд | MSW, in-memory пользователи (`student01@…`) |
| `/api/v1/places`, `/categories`, `/me/favorites`, `/me/ratings` | Go-бэкенд | MSW по `internal/platform/mongostore/astana-demo-locations.json` + haversine-фильтр |
| `POST /api/v1/nl/interpret` | **MSW** (бэкенда пока нет) | MSW |
| `/api/v1/experiments/suites`, `/cases`, `/runs` | **MSW** + `localStorage` | MSW |
| `GET /api/v1/analytics/summary` | **MSW** (считает по журналу и прогонам) | MSW |
| `/api/v1/notifications` (опционально) | MSW | MSW |

- В режиме `live` MSW стартует с `onUnhandledRequest: 'bypass'` и перехватывает только новые эндпоинты, остальное через Vite-прокси уходит в Go на `:8080`.
- **Mock-интерпретатор на правилах** (`mocks/nl/`):
  - газеттир ориентиров Астаны: AITU, Байтерек, Хан Шатыр, EXPO, Mega Silk Way, Ак Орда, вокзал «Нурлы Жол», Центральный парк, пр. Мангилик Ел, у каждого координаты;
  - словари категорий (кафе, кофейня, парк, библиотека, коворкинг, достопримечательность);
  - шаблоны отношений («рядом с», «возле», «в пределах N м/км», «не дальше N», «ближайшие»).

  В отчёте он честно называется **прототипом и заглушкой**, а научный метод — это предмет диссертации.
- Задержка и процент ошибок задаются в настройках, чтобы на демонстрации показать loading и error.

## 10. Экраны и маршруты

| Маршрут | Экран | Доступ |
|---|---|---|
| `/login`, `/register` | Вход и регистрация | Гость |
| `/` → `/dashboard` | Analytics dashboard | Пользователь |
| `/assistant` | NL-ассистент (чат, инспектор, карта) | Пользователь |
| `/explore`, `/places/:id` | Каталог, карта, карточка места | Все |
| `/experiments`, `/experiments/:suiteId`, `/experiments/:suiteId/runs/:runId` | Наборы, кейсы, результаты прогона | Пользователь |
| `/notifications` | Все уведомления | Пользователь |
| `/settings`, `/profile` | Настройки, профиль | Пользователь |

**Layout:**
- desktop: сайдбар с разделами, топбар с поиском, колокольчиком и аватаром;
- mobile: нижняя навигация, а ассистент переключается вкладками «Чат / Карта / Намерение»;
- светлая и тёмная тема через CSS-переменные.

Страницы фич подключаются через `React.lazy`, у каждой фичи свой чанк, а каждый маршрут обёрнут в `ErrorBoundary`.

## 11. Этапы работ

Оценки ориентировочные, рассчитаны на ~2 недели вечерами. Каждый этап заканчивается рабочим состоянием и коммитом.

### Этап 0. Подготовка (0,5 дня)
- [ ] Тег `db-course-final` на текущем коммите, ветка `feature/console`.
- [ ] Перенести старый `web/` в историю (удалить из ветки) и создать новый `web/` на Vite + React 19 + TS strict.
- [ ] ESLint (typescript-eslint, react-hooks, boundaries), Prettier, Vitest + Testing Library, Playwright.
- [ ] Tailwind v4 + shadcn/ui (button, input, card, dialog, dropdown, toast, table, tabs, badge, skeleton).
- [ ] GitHub Actions: `lint → typecheck → test → build`.
- **Готово, когда:** `npm run dev` открывает пустой AppShell, CI зелёный.

### Этап 1. Shared и каркас (1 день)
- [ ] `shared/api`: http-client (CSRF, ApiError, таймаут, отмена), `baseApi` на `createApi` с `fetchBaseQuery`-обёрткой и нормализацией ошибок.
- [ ] `shared/services/contracts.ts`, `app/composition.ts`, `ServicesContext`, `useServices`.
- [ ] `app/store.ts` с `extraArgument` и `listenerMiddleware`, типизированные `useAppDispatch` и `useAppSelector`.
- [ ] MSW: `mocks/browser.ts`, in-memory db, загрузка демо-мест.
- [ ] UI-кит: `AsyncBoundary`, `EmptyState`, `ErrorState`, `PageHeader`, `StatCard`, `MapView`.
- [ ] AppShell, роутер, `ErrorBoundary`, `RequireAuth`.
- **Готово, когда:** приложение запускается в режимах mock и live, а глубокий импорт в чужую фичу роняет lint.

### Этап 2. Auth и Settings (1 день)
- [ ] Формы входа и регистрации (react-hook-form + zod), `sessionSlice`, восстановление сессии через `/me`.
- [ ] Профиль: просмотр и редактирование имени.
- [ ] Settings: тема, единицы, радиус, режим данных, задержка и ошибки mock; persist через listener.
- [ ] Тесты: `sessionSlice`, `settingsSlice`, форма входа (презентер).

### Этап 3. Explore (1 день)
- [ ] `placesApi`: список, деталь, категории, избранное, оценка; теги кэша.
- [ ] Фильтры в URL, список и карта, карточка места.
- [ ] Containers и Presenters: `ExploreContainer` → `PlaceFilters`, `PlaceList`, `PlaceMap`.

### Этап 4. Assistant (3 дня, главный этап)
- [ ] `entities/spatial-intent`: типы, `applyTurn`, `diffIntent`, `toGeoQuery` + табличные тесты.
- [ ] Mock-интерпретатор и газеттир в `mocks/nl`, `POST /nl/interpret`.
- [ ] `dialogSlice` + thunk `sendMessage` (interpret, затем search, отмена прошлого запроса).
- [ ] UI: `ChatMessageList`, `MessageBubble`, `ClarificationChips`, `Composer`, `IntentInspector` (бейджи источника, история версий), карта с опорной точкой и кругом.
- [ ] События `assistant/intentResolved` и `assistant/clarificationRequested`, запись в журнал.
- **Готово, когда:** сценарий «Найди кафе рядом с AITU» → «а теперь в пределах 500 м» → «а ближайшие 3?» работает; источники условий видны в инспекторе; на «найди кафе» без ориентира задаётся уточнение.

### Этап 5. Experiments (1,5 дня)
- [ ] `experimentsApi`: CRUD наборов и кейсов (MSW + localStorage).
- [ ] Таблица и канбан кейсов по статусу, форма кейса (реплики + ожидаемое намерение).
- [ ] Thunk `runSuite`: последовательный прогон с прогрессом, отмена, сравнение и `RunResult`.
- [ ] Событие `experiments/runFinished`.
- [ ] Предзаполненный набор «Baseline v1» из 15–20 кейсов.

### Этап 6. Analytics (1 день)
- [ ] `GET /analytics/summary` в MSW (агрегация журнала и прогонов).
- [ ] KPI-плитки и 4 графика (Recharts), фильтр периода и набора.
- [ ] Инвалидация `Analytics` по `runFinished` через listener.

### Этап 7. Notifications (0,5 дня)
- [ ] `notificationsSlice` (entity adapter), колокольчик, панель, тосты, страница `/notifications`.
- [ ] Слушатели: `runFinished`, `clarificationRequested` (если пользователь не на `/assistant`), сетевые и 5xx ошибки RTK Query.

### Этап 8. Качество (1 день)
- [ ] Покрытие тестами: правила намерения, slices, селекторы, ключевые презентеры, один контейнер с MSW.
- [ ] Playwright: вход → ассистент, сценарий из 3 реплик; прогон набора → уведомление → дашборд обновился.
- [ ] Доступность (фокус, aria-live для чата, контраст), адаптивность, тёмная тема.
- [ ] Обновить `deploy/Dockerfile`, если поменялась сборка `web/` (Go по-прежнему раздаёт `web/dist`).

### Этап 9. Документация и защита (1,5–2 дня)
- [ ] `doc/frontend/architecture.md`: структура, слои, правила зависимостей, поток данных.
- [ ] Диаграммы (Mermaid → PNG для отчёта).
- [ ] `doc/frontend/adr/` с ADR-1…7 (по полстраницы).
- [ ] README: установка, режимы mock и live, скрипты, демо-аккаунты.
- [ ] Технический отчёт (.docx, 5–7 страниц).
- [ ] Сценарий демо и шпаргалка к защите.

## 12. Диаграммы (для отчёта и защиты)

1. **Архитектура слоёв и модулей:** `app → features → entities → shared`, фичи как независимые блоки, MSW и Go-бэкенд справа.
2. **Компоненты фичи assistant:** Container → Presenters, hooks → model → api → services.
3. **Последовательность обработки реплики:** User → Composer → `sendMessage` thunk → `NlInterpreter` → (clarification | query) → `PlacesGateway` → store → Map, Inspector, Log.
4. **Межмодульные события:** experiments → listener → notifications + analytics (инвалидация).

Черновик диаграммы 1:

```mermaid
flowchart LR
  subgraph app[app — composition root]
    store[Redux store + listenerMiddleware]
    comp[composition.ts: Services]
    router[router + AppShell]
  end
  subgraph features
    auth[auth]; explore[explore]; assistant[assistant]
    experiments[experiments]; analytics[analytics]
    notifications[notifications]; settings[settings]
  end
  subgraph entities
    place[place]; intent[spatial-intent]
  end
  subgraph shared
    api[api: http-client, baseApi]; ui[ui kit]; services[service contracts]; lib[lib/hooks]
  end
  app --> features --> entities --> shared
  comp -->|live| go[(Go API :8080 / MongoDB)]
  comp -->|mock| msw[(MSW handlers + rule-based NL)]
  experiments -. runFinished .-> store
  store -. listener .-> notifications
  store -. invalidate Analytics .-> analytics
```

## 13. Технический отчёт (5–7 страниц): структура

1. **Введение и требования** (0,5 стр.): цель, связь с диссертацией, функциональные модули.
2. **Архитектура** (1,5 стр.): диаграмма, слои, правила зависимостей, ответственность компонентов, структура каталогов.
3. **Паттерны** (1 стр.): Feature-based, Container/Presenter, Redux Toolkit + RTK Query, DI через composition root, event-driven связь через listenerMiddleware, Error Boundary, lazy-загрузка.
4. **Состояние и асинхронность** (1 стр.): форма стейта, три состояния запроса, отмена и гонки, предсказуемость (чистые редьюсеры), пример сценария ассистента.
5. **Сравнение с альтернативами** (1,5 стр.):
   - **Context API + TanStack Query** (наш прежний `web/`): меньше кода, но нет единого журнала действий; межмодульные события делаются вручную; Context вызывает лишние ререндеры.
   - **Angular** (standalone components + иерархический DI): DI встроен (+), RxJS сложнее (−), команда уже работает с React (−).
   - **Микрофронтенды** (Module Federation): максимальная независимость команд, но для проекта одного разработчика это избыточно; модульность достигается и внутри монолита.
   - Таблица по критериям: модульность, порог входа, тестируемость, размер бандла, DX.
6. **Масштабируемость и сопровождаемость: риски** (1 стр.): рост `RootState` и связность через события («event spaghetti») → каталог публичных событий в `index.ts`; дублирование серверных данных в slices → запрещено правилом; размер бандла → lazy-чанки и анализ (`rollup-plugin-visualizer`); расхождение типов с бэкендом → `openapi-typescript` в CI; моки отстают от реального API → контрактные проверки по OpenAPI.
7. **Заключение** (0,5 стр.): что получилось, как фронт будет использоваться в диссертации (подключение настоящего интерпретатора, сбор экспериментальных метрик).

## 14. Сценарий демонстрации (5–7 минут)

1. (30 с) Проблема и связь с диссертацией. Слайд с диаграммой архитектуры.
2. (60 с) Структура репозитория: `features/*/index.ts`; ломаем правило импорта, и lint падает.
3. (2 мин) Ассистент: «Найди кафе рядом с AITU», затем «а теперь в пределах 500 м», затем «а ближайшие 3?». Инспектор показывает источники условий. Отдельно показываем уточнение на «найди библиотеку».
4. (60 с) Experiments: запуск набора «Baseline v1», прогресс, затем уведомление в колокольчике и обновление дашборда без перезагрузки (связь независимых модулей).
5. (60 с) Settings: включить задержку 1500 мс и 30 % ошибок; показать скелетоны, ошибку и «Повторить». Переключить mock и live.
6. (30 с) Redux DevTools: последовательность actions и time-travel.
7. (30 с) Тесты и CI, затем итоги.

## 15. Риски и как их снижаем

| Риск | Мера |
|---|---|
| Ассистент разрастается и съедает сроки | Mock-интерпретатор на правилах, 4 отношения и ~10 ориентиров; научная часть остаётся в диссертации |
| Задание просит «project management», а у нас эксперименты | В отчёте и на защите явно показать соответствие: Suite = проект, Case = задача со статусом, Run = выполнение |
| Старый фронт сдан в курсе БД | Тег `db-course-final`, работа в отдельной ветке |
| Бэкенд не запущен на защите | Режим `mock` полностью автономен |
| Перегрузка зависимостями | Только перечисленные библиотеки; всё остальное в `shared` |
| CORS, cookie или CSRF в dev | Vite-прокси и `APP_ORIGIN=http://localhost:5173`, как описано в README |

## 16. Чек-лист сдачи

- [ ] Репозиторий на GitHub, ветка влита или ссылка на ветку, CI зелёный.
- [ ] README: установка, `npm ci`, `npm run dev` (mock), запуск с Go-бэкендом, тесты, демо-аккаунты.
- [ ] `doc/frontend/architecture.md` (описание структуры) + диаграммы PNG и Mermaid.
- [ ] ADR-1…7.
- [ ] Отчёт .docx (5–7 стр.).
- [ ] ≥3 независимые фичи (сделано 7), Container/Presenter, кастомные хуки, RTK, async-состояния, межмодульная связь.
- [ ] Сценарий демо отрепетирован (≤7 мин).
