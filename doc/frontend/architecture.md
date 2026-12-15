# GeoAssist Console — архитектура фронтенда

Документ описывает фактическую реализацию `web/` (ветка `feature/console`). План и обоснование задания — [../frontend-assignment1-plan.md](../frontend-assignment1-plan.md), решения — [adr/](adr/).

## 1. Назначение

Консоль — исследовательский прототип к диссертации «Разработка метода перевода запросов на естественном языке в геопространственные запросы в мессенджере». Пользователь пишет в чат, система строит **пространственное намерение** (что ищем, рядом с чем, какое отношение, какое расстояние, сколько результатов; для каждого условия — откуда оно взято), при нехватке данных задаёт **уточняющий вопрос**, а при полноте — превращает намерение в геозапрос к существующему Go API `GET /api/v1/places`. Остальные модули поддерживают исследование: наборы тест-кейсов и их прогоны (эксперименты), дашборд метрик, каталог мест.

## 2. Слои и правило зависимостей

```mermaid
flowchart TB
  app["<b>app</b> — composition root<br/>composition.ts · store.ts (combineSlices)<br/>listeners.ts (медиатор событий) · router + AppShell"]
  features["<b>features</b> — независимые модули<br/>assistant · experiments · analytics · explore<br/>auth · notifications · settings<br/><i>фича не импортирует фичу</i>"]
  entities["<b>entities</b> — общие доменные модели<br/>place (placeApi, PlaceRow)<br/>spatial-intent (модель, правила, describe)"]
  shared["<b>shared</b> — инфраструктура без домена<br/>api: HttpClient, baseApi, AppError · ui: примитивы, AsyncBoundary, MapView<br/>lib: Preferences/Viewer context · services: контракты, ServicesContext"]
  mocks["<b>mocks</b><br/>MSW backend +<br/>rule-based интерпретатор"]
  app -->|"index.ts / pages.ts"| features
  features --> entities
  entities --> shared
  app -.-> entities
  features -.-> shared
  app -. "bootstrap: import('@/mocks')" .-> mocks
  mocks --> entities
```

| Слой | Может импортировать | Не может |
|---|---|---|
| `app` | features (только `index.ts` / `pages.ts`), entities, shared, `@/mocks` (только вход) | внутренние файлы фич |
| `features/X` | entities, shared, свои файлы | **другие фичи**, app, mocks |
| `entities/X` | shared, свои файлы | features, app, другие entities* |
| `shared` | только shared | всё остальное |
| `mocks` | entities, shared | features, app |

\* кроме публичного входа. Правила проверяет `eslint-plugin-boundaries` (`web/eslint.config.js`): `npm run lint` падает на `import … from "@/features/assistant/model/send-message"` внутри `explore` с сообщением *Architecture violation: feature → feature is not allowed*. Это проверено вручную добавлением нарушающих импортов.

### Слои внутри фичи (Container / Presenter)

```
features/assistant/
  api/          RTK Query endpoints (data access)
  model/        slice, thunks, listeners, чистые функции (business logic)
  hooks/        useChat, useIntentInspector — фасад над store для UI
  containers/   AssistantPage, ChatContainer … — берут данные из хуков, ничего не рисуют сами
  components/   MessageBubble, Composer, IntentInspector — презентеры: props in, callbacks out
  index.ts      публичный API для app (slice, события, типы зависимостей)
  pages.ts      ленивые экраны для роутера
```

Презентеры не знают о Redux и HTTP и тестируются рендером с props (`ExploreViews.test.tsx`). Контейнеры не содержат разметки сложнее композиции.

## 3. Глобальное состояние

```ts
RootState = {
  api:           RTK Query cache — places, categories, favorites, session, suites, cases, runs, analytics
  settings:      { theme, units, defaultRadiusM, mapCenter, dataMode, mockLatencyMs, mockErrorRate }
  session:       { user, status: "unknown" | "authenticated" | "anonymous" }
  notifications: EntityState<AppNotification> & { panelOpen, toastIds }
  assistant:     { dialogId, turns, intents[], pendingSlot, status, activeRequestId, lastQuery, selectedPlaceId, inspectedVersion }
  experiments:   { active: { requestId, suiteId, suiteName, done, passed, total, currentCase } | null, lastError }
}
```

Принципы:

- **Серверные данные — только в кэше RTK Query**, в слайсы не копируются. Слайсы держат клиентское состояние (диалог, прогресс прогона, настройки, уведомления).
- Все изменения — именованные actions, редьюсеры чистые (`notify` получает `id`/`createdAt` в `prepare`). Производные данные — мемоизированные селекторы (`selectUnreadCount`, `selectInspection` с diff версий намерения).
- `combineSlices` выводит тип `RootState` из слайсов; каждая фича типизирует свои селекторы локальным `Root = { assistant: AssistantState }` и не знает о форме всего стора.

### Асинхронность и предсказуемые обновления

| Механизм | Где | Что даёт |
|---|---|---|
| Единый `AppError {status, code, message, retryable, requestId}` | `shared/api/errors.ts` | все ошибки (HTTP, сеть, таймаут, abort) в одном виде, русские сообщения |
| `AsyncBoundary` | `shared/ui/states.tsx` | одинаковые loading / error+retry / empty / success во всех фичах |
| Stale-request guard | `assistant/model/dialog-slice.ts` | ответ на устаревшее сообщение отбрасывается по `requestId`, новое сообщение отменяет предыдущее (`AbortSignal`) |
| Оптимистичные обновления с откатом | `explore-api.ts` (`setFavorite`), `experiments-api.ts` (`updateCase`) | `updateQueryData` + `patch.undo()` при ошибке |
| Кэш-теги | `baseApi` (`Place`, `Favorite`, `Suite`, `Case`, `Run`, `Analytics` …) | мутация инвалидирует ровно те запросы, которые от неё зависят |
| `condition` в thunk | `runSuite` | второй прогон не стартует, пока идёт первый |

Сбой сети воспроизводится без бэкенда: «Настройки → Источник данных → Доля ошибок mock-API».

## 4. Связь независимых модулей

Фичи не импортируют друг друга. Есть три канала:

```mermaid
sequenceDiagram
  participant E as experiments
  participant L as app/listeners (mediator)
  participant N as notifications
  participant C as RTK Query cache
  participant A as analytics (Dashboard)
  E->>E: runSuite thunk: interpret каждый кейс
  E-->>L: runFinished {passed, total, runId}
  L->>N: notify({type, title, link})
  L->>C: invalidateTags(["Analytics"])
  C-->>A: refetch getSummary
  Note over N,A: ни notifications, ни analytics не знают про experiments
```

1. **События + listener middleware** (`app/listeners.ts`): `experiments/runFinished` → уведомление + инвалидация `Analytics`; `assistant/clarificationRequested` вне экрана чата → уведомление; любой `rejectedWithValue` с 401 → `auth/sessionExpired`, с 5xx/сетью → «Сервер недоступен» (с троттлингом); `logout` → `resetApiState()` + `dialogReset()`.
2. **Кэш-теги RTK Query**: избранное, отмеченное в каталоге, сразу видно на странице «Избранное».
3. **Контексты как инверсия зависимостей** (`shared/lib/preferences.tsx`, `viewer.tsx`): `explore` и `assistant` читают единицы, радиус и «вошёл ли пользователь» из `PreferencesContext`/`ViewerContext`, объявленных в `shared`. Заполняет их `app/providers.tsx` из слайсов `settings` и `session`. Так `explore` не зависит от `auth`.

Внутри `assistant` чат, инспектор намерения, карта и список результатов — независимые контейнеры, связанные только через селекторы одного слайса.

## 5. Внедрение зависимостей

```mermaid
flowchart LR
  subgraph root["app/composition.ts"]
    S["Services = CoreServices & AssistantDeps & ExperimentsDeps & SettingsDeps"]
  end
  S -->|"thunk.extraArgument"| T["thunks: sendMessage, runSuite"]
  S -->|"listener extra"| LI["listeners: persistence, mock.configure"]
  S -->|"api.extra → injectedBaseQuery"| Q["RTK Query endpoints"]
  S -->|"ServicesContext"| R["React: useServices()"]
  NL["NlInterpreter (интерфейс, entities/spatial-intent)"] -.реализует.- H["createHttpNlInterpreter(http)<br/>POST /nl/interpret"]
  S --- NL
```

- Каждая фича объявляет, что ей нужно (`AssistantDeps { nl, clock }`, `ExperimentsDeps { nl }`, `SettingsDeps { storage, mock? }`). Composition root обязан удовлетворить все интерфейсы — проверяет компилятор.
- Реализации выбираются в одном месте. Сейчас `NlInterpreter` ходит по HTTP в mock-эндпоинт; метод диссертации (Go/Python-сервис или LLM) подключается заменой одной строки.
- Тесты собирают тот же store с другим `baseUrl`/`storage` (`app/app.integration.test.ts`).

## 6. Модель пространственного намерения

`entities/spatial-intent` — ядро научной части, без React и сети:

```ts
type ConstraintSource = "current" | "dialog" | "clarification" | "default";
interface Constraint<T> { value: T; source: ConstraintSource; turn: number }
interface SpatialIntent {
  version: number;
  turn: number;
  target:   Constraint<{ category?, tags, label }> | null;
  anchor:   Constraint<{ id, name, latitude, longitude }> | null;
  relation: Constraint<"near" | "within" | "nearest"> | null;
  distance: Constraint<number> | null;   // метры
  limit:    Constraint<number> | null;
}
type InterpretResult = { kind: "query", intent, query: GeoQuery } | { kind: "clarification", intent, clarification } | { kind: "unsupported", reason };
```

Правила обновления — чистая функция `applyTurn(prev, parsed)` (`model/rules.ts`), покрыта табличными тестами:

| Реплика | Действие | Источник |
|---|---|---|
| новое условие | добавить | `current` |
| уточнение существующего | заменить значение | `current` |
| отмена («без ограничения по расстоянию») | удалить | — |
| не упомянуто | перенести из прошлой версии | `dialog` |
| смена темы (новая цель и новый ориентир) | сброс контекста | — |
| ответ на уточнение | заполнить спрошенный слот | `clarification` |

`findGap` определяет, какого слота не хватает (уточняющий вопрос), `toGeoQuery` однозначно отображает намерение на параметры `GET /places`. Инспектор в UI показывает источник каждого слота и что изменилось относительно прошлой версии.

## 7. Mock API и режимы данных

| Режим | Каталог/сессии/избранное | Интерпретатор, эксперименты, аналитика |
|---|---|---|
| `mock` (по умолчанию в dev) | MSW в браузере, данные в `localStorage` (`geoassist.mockdb.*`) | MSW |
| `live` (по умолчанию в production) | Go API через Vite proxy / тот же origin | MSW (прототип метода) |

Фичи не знают о режиме: MSW перехватывает на уровне сети, HTTP-клиент один и тот же. Задержка и доля ошибок настраиваются на лету (listener `settings` → `mock.configure`).

## 8. Масштабируемость и риски

| Риск | Сейчас | Что делать при росте |
|---|---|---|
| `app/listeners.ts` разрастается как «god mediator» | 6 правил, ~80 строк | разбить по доменам событий (`app/listeners/*.ts`), держать правило «одно событие — один файл» |
| Общий `baseApi` и список тегов | 8 тегов в `shared` | теги регистрировать из фич через `enhanceEndpoints`; при отдельных командах — отдельные API-слайсы |
| Межфичевые типы событий | payload `runFinished` импортирует только app | вынести контракты событий в `shared/events` и версионировать |
| Бандл | recharts и leaflet в отдельных чанках, экраны ленивые | бюджет размера в CI |
| Mock расходится с реальным API | типы Go API генерируются из OpenAPI | контрактные тесты MSW-обработчиков против `schema.d.ts` |
| Состояние диалога только в памяти | перезагрузка сбрасывает диалог | персистентность через listener, как у настроек |

## 9. Проверки

- `npm run lint` — правила React Hooks, `consistent-type-imports`, архитектурные границы.
- `npm test` — 41 тест: правила намерения, интерпретатор, оценка кейсов, фильтры, слайс уведомлений, презентеры, интеграция store + listeners + MSW (`msw/node`).
- `npm run test:e2e` — Playwright: защищённый маршрут → вход → возврат; диалог с сохранением контекста и уточнением; прогон эксперимента → уведомление.
- CI: `.github/workflows/web.yml` (lint → typecheck → test → build).
