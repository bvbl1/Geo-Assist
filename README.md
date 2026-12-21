# GeoAssist

Каталог мест в Астане: поиск на карте, профили, избранное, оценки и история действий. Go + Gin + MongoDB, модульный монолит с Clean Architecture. Веб-интерфейс на React + TypeScript покрывает весь текущий бизнес-API, включая управление местами для администратора. Сайт, API и MongoDB запускаются через Docker Compose. Реализованы персональные рекомендации (item-based collaborative filtering) и управление моделью для Final Project.

## Запуск

Нужен Docker Desktop в режиме Linux containers. Из корня проекта:

```powershell
docker compose up --build -d
docker compose ps
docker compose logs --tail=50 api
Invoke-RestMethod http://localhost:8080/health/ready
```

Первый запуск скачивает образы, собирает приложение, ждёт MongoDB, инициализирует replica set `rs0`, создаёт схему и индексы, импортирует демоданные. API начинает принимать запросы после успешного импорта. Health должен вернуть `{"status":"ready"}`.

- **Сайт: [http://localhost:8080](http://localhost:8080).**
- API: `http://localhost:8080/api/v1`.
- MongoDB: `localhost:27018` (порт 27017 был занят существующей службой).
- Остановка с сохранением данных: `docker compose down`.
- Данные остаются в volume `geoassist_mongo_data`; не удаляйте его, если хотите сохранить изменения.

## Автоматический импорт

При первом запуске добавляются 100 синтетических мест Астаны, 50 пользователей, один admin, 400 состояний избранного/оценок и 1200 событий. Категории: кафе, парки, библиотеки, коворкинги и достопримечательности. Демоточки распределены рядом с улицами в разных районах Астаны.

Места помечены `(демо)`: названия, адреса и характеристики вымышлены, это не сведения о реальных заведениях. Пересекающиеся группы интересов пользователей используются для демонстрации персональных рекомендаций.

| Роль | Email | Пароль локального демо |
|---|---|---|
| Admin | `admin@geoassist.local` | `Admin-demo-2026!` |
| User | `student01@geoassist.local` | `Student-demo-2026!` |
| Остальные пользователи | `student02@geoassist.local` … `student50@geoassist.local` | `Student-demo-2026!` |

Все данные и маркер `astana-demo-v1` в `app_meta` импортируются одной транзакцией. Ошибка откатывает весь импорт. Повторный запуск не создаёт дубликаты и не меняет пароли. Для старой версии демоданных однократно обновляются координаты нетронутых мест: точки распределены вдоль улиц Астаны по геометрии OpenStreetMap. Пользовательские правки, ID, избранное и оценки сохраняются. Для непустой базы без маркера отключите `AUTO_SEED` либо выберите отдельную пустую базу. Автоматического reset/drop нет.

Compose предназначен для локальной разработки: порты API и MongoDB доступны только на loopback. Демоаккаунты не предназначены для опубликованного приложения.

## Веб-интерфейс: GeoAssist Console

`web/` — исследовательская консоль к диссертации «Перевод запросов на естественном языке в геопространственные запросы в мессенджере» (Assignment 1, Advanced Frontend). Модули:

| Модуль | Экран | Что делает |
|---|---|---|
| assistant | `/assistant` | чат → пространственное намерение (цель, ориентир, отношение, расстояние, количество; источник каждого слота) → уточняющий вопрос или геозапрос `GET /places` на карте |
| experiments | `/experiments` | наборы тест-кейсов (канбан/таблица, статусы), прогон набора через интерпретатор, автоматическая оценка |
| analytics | `/dashboard` | KPI и графики: точность по прогонам, доля уточнений, время обработки, отношения, ориентиры |
| explore | `/explore`, `/places/:id`, `/favorites` | каталог мест Go API: фильтры, гео-радиус, избранное (оптимистично), оценки |
| auth | `/login`, `/register`, `/profile` | сессия по cookie, профиль |
| notifications | колокольчик, `/notifications` | уведомления от других модулей (через события) |
| settings | `/settings` | тема, единицы, радиус и центр карты, источник данных, задержка и ошибки mock-API |

### Как работает frontend

**Слои.** Код в `web/src` разделён на четыре слоя, импортировать можно только сверху вниз. Правило проверяет ESLint (`eslint-plugin-boundaries`).

| Слой | Назначение |
|---|---|
| `app` | сборка приложения: store, роутер, провайдеры, composition root (`composition.ts`), связи между модулями (`listeners.ts`) |
| `features` | модули из таблицы выше. Друг друга не импортируют, наружу отдают только свой `index.ts` |
| `entities` | общие бизнес-сущности: место (`place`), пространственное намерение (`spatial-intent`) |
| `shared` | без бизнес-смысла: HTTP-клиент, интерфейсы сервисов, UI-кит, общие хуки, утилиты |

**Устройство модуля.** Внутри фичи код разделён по ответственности:
- `api/`: эндпоинты RTK Query;
- `model/`: slice состояния и чистые функции;
- `containers/`: страницы, которые получают данные и решают, что показать;
- `components/`: презентационные компоненты, которые только рисуют по props;
- `hooks/`: логика фичи, которую используют несколько контейнеров.

**Запуск** (`app/bootstrap.tsx`):
1. Из `localStorage` читаются настройки. От них зависит режим данных.
2. Запускается MSW. В mock-режиме он отвечает на весь API, в live-режиме только на API исследования (интерпретатор, эксперименты, аналитика). Остальные запросы уходят в Go API.
3. `createServices` собирает зависимости: HTTP-клиент, часы, хранилище, интерпретатор.
4. Создаётся store, и приложение рендерится.

**Состояние.**
- Данные с сервера хранятся в кэше RTK Query. Он сам отдаёт состояния загрузки, успеха и ошибки и перезапрашивает данные по тегам кэша. Для избранного используются оптимистичные обновления.
- Клиентское состояние лежит в slice-ах фич: диалог, текущий прогон, уведомления, настройки, сессия.
- Ошибки HTTP приводятся к единому `AppError`. Для загрузки, ошибки и пустого результата есть общие компоненты (`shared/ui/states.tsx`).

**Пример запроса.** Открытие `/dashboard`:
1. Роутер показывает контейнер аналитики.
2. Контейнер вызывает хук RTK Query.
3. Запрос уходит через общий HTTP-клиент, на него отвечает MSW.
4. Ответ попадает в кэш, и контейнер передаёт данные графикам.
5. Фильтры хранятся в URL. При их смене меняются аргументы запроса, и данные загружаются заново.

**Связь модулей.** Фичи публикуют события (Redux actions), а `app/listeners.ts` решает, кто на них реагирует:

| Событие | Реакция |
|---|---|
| `experiments/runFinished` | уведомление и обновление аналитики |
| `assistant/clarificationRequested` | уведомление, если пользователь ушёл из чата |
| ответ API 401 | завершение сессии и уведомление |
| ответ API 5xx или нет сети | уведомление «Сервер недоступен» |
| `auth/loggedOut` | очистка кэша и диалога |

**Dependency Injection.**
- Интерфейсы зависимостей описаны в `shared/services/contracts.ts`.
- Реализации создаются только в `app/composition.ts`.
- В код они передаются через `thunk.extraArgument`, base query RTK Query и `ServicesContext`.

Интерпретатор естественного языка подключается там же. Сейчас это rule-based прототип (`src/mocks/nl`), и метод диссертации заменит его в composition root без изменений в фичах.

Архитектура и решения: [doc/frontend/architecture.md](doc/frontend/architecture.md), ADR — [doc/frontend/adr](doc/frontend/adr). Профилирование и оптимизация экрана «Журнал NL-запросов» (5 000 записей): [doc/frontend/performance.md](doc/frontend/performance.md), версии «до/после» — теги `a2-baseline` и `a2-optimized`. Старый интерфейс (рекомендации, админка мест) сохранён в теге `db-course-final`; API рекомендаций по-прежнему доступно.

## Рекомендации Final Project

Сервис рекомендаций использует item-based collaborative filtering по текущему избранному. Модель хранится в MongoDB, проверяется при старте и каждые пять минут; для новых пользователей есть подборка популярных мест. Экраны «Для вас» и управления моделью были в прежнем интерфейсе (тег `db-course-final`); в консоли они не переносились.

API рекомендаций: `GET /api/v1/me/recommendations`. Управление моделью: `GET /api/v1/admin/recommendations/status` и `POST /api/v1/admin/recommendations/rebuild` (admin).

## Разработка frontend

Нужен Node.js 22.21.0 (`web/.node-version`).

```powershell
cd web
npm ci
npm run dev        # mock-режим: весь API отвечает MSW в браузере, бэкенд не нужен
```

Откройте `http://localhost:5173`. Демо-аккаунты: `student01@geoassist.local` / `Student-demo-2026!`, `admin@geoassist.local` / `Admin-demo-2026!` (только для локального стенда).

Live-режим с настоящим Go API (каталог, сессии, избранное из MongoDB; API интерпретатора и экспериментов пока остаётся mock — это прототип метода диссертации):

```powershell
$env:APP_ORIGIN = 'http://localhost:5173'
docker compose up -d --force-recreate api
cd web
npm run dev:live   # или переключите «Источник данных» в настройках
```

Vite проксирует `/api` в Go на 8080. Production-сборка (`npm run build`) по умолчанию стартует в live-режиме; Go раздаёт `web/dist` из `/app/web`, API и сайт имеют один origin. Для возврата к готовому сайту: `$env:APP_ORIGIN = 'http://localhost:8080'; docker compose up --build -d`.

| Скрипт | Назначение |
|---|---|
| `npm run lint` | ESLint, включая архитектурные границы (eslint-plugin-boundaries) |
| `npm run typecheck` | TypeScript strict |
| `npm test` | Vitest: правила обновления намерения, интерпретатор, слайсы, презентеры, интеграция store + MSW |
| `npm run test:e2e` | Playwright: вход, диалог с уточнением, прогон эксперимента |
| `npm run build` | production-сборка в `web/dist` |
| `npm run api:generate` | типы из `api/openapi.yaml` |

## Postman

Импортируйте коллекцию и local environment из [api/postman](api/postman/README.md). Выберите environment и запускайте запросы по порядку или через Collection Runner. Cookie jar должен быть включён. Коллекция добавляет CSRF-заголовки и сохраняет ID/версию созданного места.

Для изменяющих запросов:

```http
Origin: http://localhost:8080
X-GeoAssist-CSRF: 1
Content-Type: application/json
```

Content-Type нужен при JSON-теле. Авторизация — cookie `geoassist_session`, не Bearer token. Регистрация не выполняет автоматический вход. Только admin меняет каталог. Для просмотра есть отдельный POST `/interactions`: GET карточки историю не изменяет.

Публичный геопоиск:

```text
http://localhost:8080/api/v1/places?category=cafe&tag=wifi&longitude=71.4304&latitude=51.1282&radius_m=2000&limit=20
```

`q` ищет префикс всего названия. Изменение и удаление места требуют `expected_version`; удаление логическое. Полный контракт: [OpenAPI](api/openapi.yaml).

## Go локально, база в Docker

```powershell
docker compose up -d mongo mongo-init
docker compose logs mongo-init
$env:MONGO_URI = 'mongodb://localhost:27018/?replicaSet=rs0&directConnection=true'
go run ./cmd/api
```

Дождитесь сообщения готовности replica set. Если API уже работает в Docker, сначала `docker compose stop api`, чтобы освободить порт 8080. Go должен соответствовать `go.mod` (1.24.5 или новее). Локальный URI выше также подходит для MongoDB Compass.

Дополнительные команды:

```powershell
go run ./cmd/migrate
go run ./cmd/seed
go run ./cmd/create-admin -email 'teacher@example.com' -name 'Teacher'
```

create-admin запрашивает пароль скрытым вводом и не повышает роль существующего пользователя. seed выполняет тот же одноразовый импорт. Go читает переменные окружения процесса, а не файл `.env`.

## Конфигурация

| Переменная | По умолчанию |
|---|---|
| APP_ENV | development |
| HTTP_ADDR | :8080 |
| APP_ORIGIN | http://localhost:8080 |
| MONGO_URI | localhost:27018, replicaSet=rs0, directConnection=true |
| MONGO_DATABASE | geoassist |
| AUTO_SEED | true |
| COOKIE_SECURE | false |
| WEB_DIR | пусто для локального Go; `/app/web` в Docker |

Compose автоматически читает `.env`; шаблон — [.env.example](.env.example). В контейнере API используется внутренний адрес `mongo:27017`. Production требует HTTPS origin, `COOKIE_SECURE=true`, `AUTO_SEED=false`; текущий Compose является локальным стендом.

## Проверки

```powershell
go test ./cmd/... ./internal/... ./tests/...
go vet ./cmd/... ./internal/... ./tests/...
$env:TEST_MONGO_URI = 'mongodb://localhost:27018/?replicaSet=rs0&directConnection=true'
go test ./cmd/... ./internal/... ./tests/... -count=1
```

Без TEST_MONGO_URI интеграционные тесты явно пропускаются. С ним они создают отдельные базы `geoassist_test_*` и очищают только их. Проверяются авторизация, роли, geo CRUD, версии, транзакции, гонки, дедупликация и seed. Рабочая база не используется.

Postman-коллекцию можно выполнить из терминала при установленном Node.js:

```powershell
npx --yes newman@6.2.1 run api/postman/GeoAssist.postman_collection.json -e api/postman/GeoAssist.local.postman_environment.json
```

Прогон создаёт тестовый аккаунт и место; место в конце логически удаляется, аккаунт и история остаются. Между прогонами учитывайте ограничения частоты запросов, описанные в инструкции Postman.

## Структура и документация

`cmd/` — команды; `internal/identity`, `catalog`, `activity`, `recommendation` — бизнес-модули; `internal/bootstrap` — их сборка; `platform` — инфраструктура; `shared` — общие типы; `api` — OpenAPI/Postman; `deploy` — Dockerfile; `tests/integration` — проверки на MongoDB.

`web/src`: `app` — composition root, store, межмодульные слушатели, роутер, оболочка; `features/*` — независимые модули (api / model / hooks / containers / components, публичный вход `index.ts` и `pages.ts`); `entities` — общие доменные модели (place, spatial-intent); `shared` — HTTP-клиент, базовый API, UI-кит, хуки, контексты; `mocks` — MSW-бэкенд и rule-based интерпретатор. Зависимости только вниз: app → features → entities → shared, проверяются линтером.

В каждом бизнес-модуле разделены domain, application, adapters/http и adapters/mongo. HTTP DTO не используются как BSON-документы.

Геометрия улиц для демокоординат: © [OpenStreetMap contributors](https://www.openstreetmap.org/copyright), [ODbL 1.0](https://opendatacommons.org/licenses/odbl/1-0/). Производный набор в `internal/platform/mongostore/astana-demo-locations.json` распространяется на тех же условиях. Это вымышленные места, не адреса реальных заведений.
