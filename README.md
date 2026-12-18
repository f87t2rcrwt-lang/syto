# СЫТО (SYTO)

PWA-приложение семейного планирования питания на Next.js 16 (App Router) + TypeScript.

- Что приготовить сегодня и на неделю для всех членов семьи — с учётом индивидуальных норм калорий, аллергий и предпочтений каждого.
- Единая продуктовая корзина на неделю из фактического состава блюд и порций.
- Демо-модель цен/магазинов и демо-оформление заказа (реальные интеграции не подключены).

## Быстрый старт

```bash
bun install            # или npm install / pnpm install
bun run db:push        # Prisma + SQLite (нужна только для /api/syto/sync)
bun run dev            # http://localhost:3000
bun run lint           # ESLint
npx tsc --noEmit       # TypeScript
bun run test           # unit-тесты (bun test src/syto/__tests__/)
```

Переменные окружения — см. `.env.example`.

## Документация

Полная карта архитектуры, модулей, потоков данных, инвариантов и истории
изменений: **`SYTO_CONTEXT_BINDING_REPORT.md`** (прочитайте его первым —
он написан для передачи проекта новому разработчику/агенту).

Дополнительно:
- `docs/market-research/COMPETITIVE_ANALYSIS_REPORT.md` — конкурентный анализ
  15 продуктов со стратегической гипотезой SYTO;
- `docs/GIT_HISTORY_CLEANUP_ANALYSIS.md` — анализ необходимости очистки
  истории Git (force push — только с согласия владельца).

## Ключевые каталоги

| Каталог | Назначение |
|---|---|
| `src/syto/` | Вся логика и UI SYTO (SPA внутри Next.js) |
| `src/syto/data/` | Каталог блюд (1888), продукты, магазины, регионы, фото |
| `src/syto/lib/` | Расчёты: питание, порции, корзина, разнообразие, типы |
| `src/syto/state/` | Единый React-context store (`localStorage['syto:v1']`) |
| `src/syto/screens/` | Today, Week, Recipes, Market, Family, Cabinet |
| `src/syto/__tests__/` | 26 файлов, 525 unit-тестов (bun test) |
| `src/app/api/` | `/api/syto/sync` (Prisma), `/api/market/offers` (демо-фид) |
| `public/` | PWA-манифест, sw.js, фото блюд (`dishes/`) |
