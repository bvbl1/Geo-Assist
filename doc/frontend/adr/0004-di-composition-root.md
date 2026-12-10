# ADR-0004: Внедрение зависимостей через composition root

Статус: принято · 2026-12

## Контекст

Метод диссертации (интерпретатор NL) будет меняться: rule-based прототип → сервис на Go/Python → LLM. UI не должен зависеть от реализации; тесты должны подменять сеть и хранилище.

## Решение

Фичи объявляют интерфейсы зависимостей (`AssistantDeps`, `ExperimentsDeps`, `SettingsDeps`). `app/composition.ts` создаёт объект `Services`, который удовлетворяет всем; он передаётся в `thunk.extraArgument`, `listenerMiddleware({ extra })`, base query RTK Query (`api.extra`) и `ServicesContext` для React.

## Альтернативы

Прямые импорты реализаций — проще, но подмена только через моки модулей; DI-контейнер (InversifyJS) — избыточен для десятка сервисов.

## Последствия

Замена интерпретатора — одна строка в composition root; интеграционный тест собирает тот же store с другим `baseUrl` и памятью вместо localStorage.
