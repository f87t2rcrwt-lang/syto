# SYTO_CONTEXT_BINDING_REPORT — SYTO

Технический документ передачи проекта следующему AI-агенту или разработчику.
Все утверждения проверены по актуальному исходному коду, конфигурации, тестам
и Git-истории на момент формирования. Ничего не выдумано: если механизм
отсутствует — это сказано прямо.

---

## А. Идентификация проекта

| Параметр | Значение (проверено) |
|---|---|
| Название | **SYTO (СЫТО)** — «что приготовить семье» |
| Версия приложения | Чип в Кабинете (`src/syto/screens/Cabinet.tsx`, блок 12): **«СЫТО · версия 5 · сборка от 08.12.2026»**. Это единственный достоверный маркер версии UI. |
| Про package.json version | `package.json` содержит `version: 0.2.1` и `name: nextjs_tailwind_shadcn_ts` — это **шаблонная** версия каркаса, к версиям SYTO отношения не имеет. |
| Про имя документа | Файл называется нейтрально `SYTO_CONTEXT_BINDING_REPORT.md`. Прежняя версия документа называлась `V1.2.6_CONTEXT_BINDING_REPORT.md` — «V1.2.6» было примером имени от владельца, **НЕ утверждённым номером релиза SYTO**; в P1.2.2 документ переименован. Официальную версию приложения объявляйте только по чипу в UI. |
| Git HEAD (цепочка этой итерации) | `4f694e1` (merge P1.2) → `5440377` (docs P1.2.1: отчёт+README+.env.example) → `0e10599` (chore P1.2.2: очистка tracking) → `c663950` (docs P1.2.2: маркет-исследование + анализ history). Настоящий отчёт коммитится docs-коммитом P1.2.2 поверх `c663950` — точный hash: `git log --oneline -3`. |
| Последний подтверждённый релизный коммит | `328bb05` «P1.2: интеллектуальная недельная продуктовая корзина» — присутствует в истории `origin/main` (проверено `git branch -r --contains 328bb05`). |
| Технологический стек | Next.js **16.1.3** (App Router, Turbopack), React **18**, TypeScript **5** (strict; `typescript.ignoreBuildErrors` удалён из конфига на этапе P0 — типы проверяются при сборке), **bun** (runtime/тесты), Tailwind CSS 4, Prisma **6** + SQLite (только синхронизация семьи), PWA (`public/manifest.webmanifest` + `public/sw.js`, CACHE `syto-v4`). |
| Рабочая директория | Чистая на момент формирования отчёта (`git status --short` пуст — включая untracked, после добавления gitignore-исключений P1.2.2). |
| Синхронизация с remote | Состояние на момент формирования: коммиты `0e10599`, `c663950` и docs-коммит настоящего отчёта созданы локально; проверка push — в конце сессии P1.2.2 (`git status -sb` + `git fetch`). |
| Remote | `origin → https://github.com/f87t2rcrwt-lang/syto.git` — **URL чистый, токена нет** (удалён в P1.2.1). Доступ через credential helper `gh auth git-credential` (GitHub CLI 2.108.0, токен в `~/.config/gh/hosts.yml`). |
| Статус PAT (критично) | gh CLI использует **тот же старый fine-grained PAT** (`github_pat_...`, 93 симв.), перенесённый из URL remote в P1.2.1. **Перенос в credential helper — НЕ ротация.** Токен считается скомпрометированным и должен быть отозван владельцем: GitHub → Settings → Developer settings → Personal access tokens → Revoke. После отзыва — повторный `gh auth login` С ВНЕШНЕГО КАНАЛА (не в чат). Программно отозвать токен невозможно. |

---

## Б. Архитектура проекта

### Б.1 Общая схема

SYTO — **клиентский SPA внутри Next.js**: почти вся логика и состояние живут
в браузере. SSR выключен (`src/app/page.tsx` → `dynamic(() => import("@/syto/App"), { ssr: false })`).
Серверная часть минимальна: два API-роута (синхронизация семьи и демо-фид
офферов) на Prisma/SQLite. Фоновый Shader-фон, таббар из 5 экранов, состояние
в одном localStorage-ключе.

```
src/app/page.tsx ("use client", ssr:false)
  └─ src/syto/App.tsx
       └─ <StoreProvider>            ← src/syto/state/store.tsx (React Context)
            └─ <ToastProvider>       ← ui.tsx
                 └─ <Shader/>        ← фоновый canvas-шейдер
                 └─ <Shell/>         ← таббар: today · week · recipes · market · cabinet
                      ├─ Today.tsx   (карусель «Сегодня» + приёмы пищи + готовка)
                      ├─ Week.tsx    (недельная сетка + swaps + разнообразие)
                      ├─ Recipes.tsx (каталог 1888 + RecipeSheet + «добавить в корзину»)
                      ├─ Market.tsx  (корзина, цены, магазины, демо-checkout)
                      └─ Cabinet.tsx (семья-синк, уведомления, холодильник-карта, баллы)
       если !state.onboarded → Welcome (4 слайда, код семьи SYTO-XXXX, демо-семья)
```

### Б.2 Каталоги и назначение

| Каталог | Назначение |
|---|---|
| `src/syto/App.tsx` | Корень: провайдеры, Shell-таббар, Welcome-карусель, глобальные Sheet'ы |
| `src/syto/styles.css` (142 КБ) | Весь дизайн SYTO (один CSS-файл, импортируется в layout.tsx) |
| `src/syto/data/` | dishCatalog.ts (1820 генеративных блюд), recipes.ts (68 авторских + индекс ALL_RECIPES=1888), products.ts (58 продуктов, 6 магазинов, регионы, формула цен), chains.ts (демо-фид промо), rfCities.ts (1035 городов), dishPhotos.ts (фото-карты) |
| `src/syto/lib/` | types.ts (все типы), nutrition.ts (ядро расчётов, 1358 строк), recipeVariety.ts (P1.1), shoppingCart.ts (P1.2 слои корзины), shoppingList.ts (экспорт текста), science.ts (методики КБЖУ), tagMatch.ts (синонимы ограничений), dishArt.ts (таблица КБЖУ продуктов + canvas-арт), showcase.ts, weekShare.ts, familySync.ts, photoResize.ts |
| `src/syto/state/` | store.tsx — ЕДИНСТВЕННЫЙ файл состояния (758 строк, 42 типа Action, персистентность, миграции) |
| `src/syto/screens/` | Family.tsx, Cabinet.tsx, Market.tsx, Recipes.tsx, Today.tsx, Week.tsx |
| `src/syto/components/` | ui.tsx (Sheet/Segmented/Field/Chip/Ring/Toast/Empty), DishVisual.tsx (canvas-иллюстрация), DishPhoto.tsx, SwapSheet.tsx, TargetsSheet.tsx, FridgeCard.tsx, CookMode.tsx, SyncCard.tsx, NotificationsCard.tsx, WeekHistoryCard.tsx, ArchiveSheet.tsx, Avatar.tsx, StepScene/StepTimer (режим готовки), KcalDelta.tsx, ProdGlyph.tsx, Tilt.tsx, HowTo.tsx, Shader.tsx |
| `src/syto/__tests__/` | 26 файлов *.test.ts + fixtures/catalog-snapshot-v4.json (bun test) |
| `src/app/api/syto/sync/` | GET/PUT синхронизация семьи (код `SYTO-\d{4,6}` → JSON-снапшот ≤ 2 МБ → Prisma `Family`) |
| `src/app/api/market/offers/` | GET демо-фид офферов сетей (из chains.ts, кэш в памяти TTL 5 мин, MAX_IDS=120) |
| `src/app/api/route.ts` | Шаблонная заглушка `{"message":"Hello, world!"}` — к SYTO не относится |
| `prisma/schema.prisma` | SQLite: модели `User`, `Post` (шаблонные, не используются) и `Family { code, snapshot, createdAt, updatedAt }`; БД `db/custom.db` создаётся `bun run db:push` (**untracked с P1.2.2** — `/db/` в .gitignore; в ней 2 тестовых снапшота Family от 02.12.2026) |
| `public/` | manifest.webmanifest, sw.js, logo.svg, robots.txt, `dishes/` (~35 МБ фото: 68 авторских + `thumbs/`, 217 индивидуальных `dishes/individual/` + `thumbs/`, 24 категорийных `dishes/cats/` + `thumbs/`, CREDITS.md) |
| `scripts/` | Офлайн-инструментарий (фото: apply-dish-photos.ts и пр.; бенчмарки разнообразия variety-benchmark.ts; инспекция каталога) — в рантайм не входит |
| `examples/`, `tests/`, `skills/`, `download/`, `extract_syto.py`, `syto-backup-*.tgz` | Служебное/шаблонное окружение песочницы: к исходникам SYTO не относится (**всё, кроме `skills/`, убрано из tracking в P1.2.2** и занесено в .gitignore; файлы остались на диске) |
| `docs/` | `market-research/COMPETITIVE_ANALYSIS_REPORT.md` — конкурентный анализ 15 продуктов (декабрь 2026, с URL-источниками и аддendum со стратегической гипотезой); `GIT_HISTORY_CLEANUP_ANALYSIS.md` — анализ рисков истории Git и вариантов её очистки (force push ТРЕБУЕТ согласия владельца) |
| `.github/` | **НЕ существует** — CI в репозитории нет |

### Б.3 Точки входа

- `src/app/layout.tsx` — HTML-оболочка `lang="ru"`, подключает `globals.css`, `@fontsource-variable/mulish`, `@/syto/styles.css`; metadata: title «СЫТО — что приготовить семье», `manifest: "/manifest.webmanifest"`, themeColor `#FAF6EE`.
- `src/app/page.tsx` — монтирует SYTO (`ssr: false`).
- `src/syto/App.tsx` — корень приложения (см. Б.1).

### Б.4 State management

Один React-context store (`src/syto/state/store.tsx`):

- `AppState` (types.ts:381–443) — 30+ полей: `onboarded, role, regionId, planMode ('shared'|'personal'), members: Member[], weekSeed, swaps, cart, cartManual, cartAuto, pantry, fridge, favWeeks, weekHistory, familyDishPhotos, familyCode, cloudSyncedAt, autoSync, storeId, balance, points, orders, txs, partners, invited, doneSteps, eaten, extraFoods, notifications, ...`
- `Action` — 42 дискриминированных типа (onboard, member-save/remove, reroll, swap, swap-family, plan-mode, cart-set/rebuild/add/grams/remove/clear/cooked, pantry-*, fridge-*, favweek-*, week-load, weekhistory-*, dishphoto-*, family-code-set, family-unlink, cloud-synced/merge, autosync-set, notifications-set, store-set, region-set, checkout, order-step, topup, invite-*, partner-*, role-set, step-toggle, eaten-set, extra-add/remove).
- Персистентность: **один ключ `localStorage['syto:v1']`**, запись всего стейта на каждое изменение (`useEffect`); загрузка через `load() → migrate(JSON)`, мусор → `seedState()`.
- `seedState()` (экспортирована для тестов) — демо-семья m1 Аня (hate: грибы), m2 Дмитрий, m3 Миша 8 лет (hate: брокколи), `weekSeed: 7`, демо-заказ S-1042 (`demo: true`), демо-холодильник (milk 400 г, eggs 250 г, chicken 350 г), `onboarded: false`.
- `migrate(raw)` (экспортирована, идемпотентна): легаси `allergies/dislikes` → `restrictions`; канонизация тегов через `resolveRestrictionTag`; свопы `day:slot` → `day:slot:memberId` для всех текущих участников; clamp `appetite` 0.8–1.2; `measurements` ≤ 50; валидация `regionId/storeId` (включая `custom:`); **слои корзины**: старые данные без `cartManual/cartAuto` → `cartAuto=true`, позиции не из текущего авто-расчёта → `cartManual`; валидация pantry/fridge/favWeeks/weekHistory/familyDishPhotos/familyCode/notifications.

### Б.5 Хранение и миграции

- Основные данные: `localStorage['syto:v1']` (единственный ключ; grep по src подтверждает — других нет).
- Синхронизация семьи (опционально): код `SYTO-1000..9999` → `pullFamily/pushFamily` (`lib/familySync.ts`) → `/api/syto/sync` → Prisma `Family.snapshot` (строка JSON ≤ 2 МБ). `autoSync` — debounce-эффект в SyncCard.
- Миграции стейта: см. `migrate()` (Б.4). Контракт: миграция всегда **идемпотентна** и не теряет пользовательские данные (покрыто `migration.test.ts`, 28 тестов).

### Б.6 PWA

- `public/manifest.webmanifest` — standalone, иконка `/logo.svg` (СЫТО), themeColor `#FAF6EE`.
- `public/sw.js` — Service Worker **v4** (`CACHE_NAME='syto-v4'`): cache-first статики, обход сети для навигации; регистрируется из `components/NotificationsCard.tsx`; локальные уведомления БЕЗ push-сервера.
- Anti-stale: `next.config.ts` ставит `no-store, must-revalidate` на `/`, `/sw.js` и `no-cache` на манифест (иначе новый таб показывает старую сборку — зафиксированный ранее баг).

### Б.7 Клиент/сервер

- Клиент: всё SYTO (расчёты локальны, офлайн-способно).
- Сервер: только `/api/syto/sync` (Prisma) и `/api/market/offers` (демо-фид из chains.ts, кэш 5 мин). Никаких внешних API цен/магазинов/оплаты.

---

## В. Контекст ключевых модулей

> Важное предупреждение о терминах: типов `Dish`, `FamilyMember`,
> `ShoppingItem`, `DishRecipe`, `priceComparison.ts` в кодовой базе **НЕТ**.
> Фактические имена: **`Recipe`** (блюдо), **`Member`** (член семьи),
> **`CartItem`** (позиция корзины) — всё в `src/syto/lib/types.ts`.
> Сравнение цен выполняют `data/products.ts` + `data/chains.ts` внутри `Market.tsx`.

### В.1 `src/syto/data/dishCatalog.ts` (1015 строк)

- **Ответственность**: генерация 1820 каталоговых блюд из «частей» без ручного забивания КБЖУ.
- **Экспорты**: `CATALOG: Recipe[]` (1820 записей, 1820 уникальных ID — замер факт), `COMPOSABLE_PART_IDS: string[]` (словарь ID частей для `id-stability.test.ts`), `CATALOG_PHOTO_CATS: string[]`.
- **Внутренние типы**: `Ing = [productId, grams]`, `Part { id, name, with?, ing, steps, time, yieldGrams?, tags?, photo, emoji }`, `SoupPart` (+`water`).
- **Генерация**: КБЖУ всегда считается `nutritionFromIngredients` из `lib/dishArt.ts` (`kcal100 = 4·p + 9·f + 4·c`). Завтраки: `PORRIDGE_BASES × PORRIDGE_TOPPINGS` (id `kasha-<b>-<t>`), EGG_BREAKFASTS(12), PANCAKES(9), TOASTS(9), BOWLS(9), BREAKFAST_DRINKS(4). Супы SOUPS (обед). ONEPOT(29) чередует lunch/dinner по индексу. SALAD_MEALS(9), SIDES(16), SALADS(9) как самостоятельные; SNACKS(24), DESSERTS(21), DRINKS(10). Составные тарелки `pushComposed(main, side, salad)`: MAINS(22)×SIDES(16)=352 + MAINS×SALADS(9)=198 + MAINS×SIDES×FULL_SALADS(3)=1056 → **1606 составных**. Итог по слотам: breakfast 73 / lunch 875 / dinner 817 / snack 55.
- **Контракт стабильности ID (P0.1)**: составной ID = конкатенация `main-side(-salad)`; порядок обхода зафиксирован (комментарии строк 993–1005: лимит TARGET_TOTAL снят, чтобы не ломать сохранённые меню/замены/любимые недели). Слот составного блюда зависит от `composed.length % 2` — порядок критичен и покрыт тестом.
- **Зависимости**: `lib/types.ts`, `lib/dishArt.ts`. **Пользователи**: `data/recipes.ts`, тесты `catalog-integrity`, `id-stability`.

### В.2 `src/syto/data/recipes.ts` (1155 строк)

- `RECIPES: Recipe[]` — **68 авторских блюд** (id типа `oat-banana`, `syrniki`, `omelet`, `chicken-soup`) с ручными КБЖУ и полными шагами; пересечение ID с CATALOG = 0.
- `ALL_RECIPES: Recipe[] = [...RECIPES, ...CATALOG]` — **1888 блюд**; `RECIPE_INDEX: Map`, `recipeById(id)`, `allRecipeById(id|null|undefined)`.
- Хвост файла: цикл проставляет тег `горячее` обедам/ужинам.
- **Зависимости**: dishCatalog, types. **Пользователи**: nutrition.ts, все экраны, showcase, тесты.

### В.3 `src/syto/data/dishPhotos.ts` (439 строк)

- `MEDIUM` (68, приватный) → `DISH_PHOTOS` / `DISH_THUMBS` (замена пути на `/dishes/thumbs/`).
- `PART_PHOTOS` — **219 записей** индивидуальных фото каталоговых блюд (`public/dishes/individual/`), `PART_PHOTOS_FALLBACK` — **13 записей** (переиспользование авторских), `CAT_PHOTOS` — **24** (категорийные).
- `dishPhotoFor(id, sizePx)`: авторские → PART_PHOTOS; ≤140px → thumb.
- **`photoForRecipe(id, sizePx, photoCat?, slot?, photoId?)`** — главная функция: 1) `photoId` (у составных — ID основной части) → PART_PHOTOS/FALLBACK; 2) свой `id`; 3) FALLBACK; 4) `CAT_PHOTOS[photoCat ?? SLOT_CAT[slot] ?? 'stew']`. `PHOTO_PLACEHOLDER` — SVG-подложка.
- **Пользователи**: DishPhoto.tsx, DishVisual.tsx, Recipes.tsx, showcase.ts, App.tsx, тест catalog-integrity. **Не трогать без регрессионных тестов** (карты связаны с файлами на диске и fixture-снапшотом).

### В.4 `src/syto/data/products.ts` (441 строка)

- `PRODUCTS: Product[]` — **58 позиций** (комментарий в файле «62 состава» — устарел, фактический замер 58).
- `Product` (types.ts:95–117): `{ id, name, emoji, unit: 'г'|'мл', basePrice (₽/1000 г/мл), tags[], fresh?, compositionKnown?, mayContain?, allergenSource?, allergenCheckedAt?, packGrams? }`.
- **Синонимов у Product НЕТ** — синонимы ограничений живут отдельно в `lib/tagMatch.ts` (`TAG_SYNONYMS`). Категорий нет — роль играют `tags[]` (аллергены/предпочтения).
- **`packGrams` не заполнен ни у одного продукта** (замер: 0) — данных о фасовках в каталоге нет; UI упаковки скрыт.
- `STORES: Store[]` — 6 (Пятёрочка, Магнит, Лента, Перекрёсток, ВкусВилл, Фермерский рынок), **все `demo: true`**; `Store` = `factor, freshFactor, delivery, freeFrom, cashback, commission, slots[], eta, kind`.
- `REGIONS` — 5 встроенных (Москва 1.0, СПб 0.94, Казань 0.88, Екатеринбург 0.9, Новосибирск 0.92) + `CITY_CATALOG` 1035 городов + `custom:<Имя>` (`CUSTOM_REGION_PRICE_FACTOR = 0.9`); `searchCities`, `regionById`, `regionNameById`, `storesInRegion`.
- **Цены — формула**: `priceFor(productId, storeId, regionId?) = round(basePrice × (fresh? freshFactor : factor) × region.priceFactor × jitter)`, где jitter = `0.94 + FNV(productId+storeId) × 0.12`. Прямая цитата из кода (строки 238–242): *«Все цены демо — рассчитываются по формуле… Реальные API цен/остатков не подключены — см. флаг Store.demo»*. Далее `itemCost`, `cartTotal(items, storeId, regionId)`, `deliveryFor` (бесплатно от `freeFrom`).
- Аллергены: `ALLERGEN_CATALOG` (16), `EU14_ALLERGEN_TAGS` (14), `DERIVED_ALLERGENS` (карта «молочное → [milk, cream, …]»), `allergenPresenceFor(p, tag): 'contains'|'may-contain'|'unknown'|'verified-free'`, `crossContaminationInfo`, `DISLIKE_TAGS`, `ALLERGY_TAGS`, `KNOWN_CATEGORY_TAGS = ['свинина','баранина']`. Enrichment-цикл ставит всем 58 продуктам `compositionKnown = true`, `allergenSource = 'demo'`, `DEMO_ALLERGEN_CHECKED_AT = '2026-12-02'`.
- Монетизация: `POINTS_RATE = 0.02`, `POINTS_SPEND_CAP = 0.3` (демо-кэшбэк).
- **Пользователи**: nutrition.ts, shoppingCart.ts, Market.tsx, FridgeCard, Recipes.tsx, тесты region-cart/cart-safety.

### В.5 `src/syto/data/chains.ts` (159 строк)

- Демо-фид промо-офферов сетей: `chainOffersFor(...)` детерминирован по `(product + сеть + ISO-неделя)` через weekNumber; ~32% позиций «промо» 10–35%, наличие 94/4/2%; `bestOffer`, `chainTotals`, `OFFERS_META` (честная подпись «Реальные API сетей не подключены (цены сетей закрыты)»).
- Используют: Market.tsx (сравнение цен) и `/api/market/offers/route.ts` (тот же генератор на сервере).

### В.6 `src/syto/data/rfCities.ts` (141 строка)

- `CITY_CATALOG` 1035 городов РФ для выбора региона (searchCities в products.ts). Пользователи: Family.tsx (выбор региона), cities.test.ts.

### В.7 `src/syto/lib/nutrition.ts` (1358 строк) — ядро расчётов

Ключевые экспорты:

- Слоты/доли: `SLOTS`, `SLOT_LABEL`, `SLOT_SHARE = { breakfast:0.27, lunch:0.34, dinner:0.29, snack:0.10 }`, `DAYS`.
- Калории: `memberBmr(m)` (Mifflin–St Jeor взрослые; Schofield дети 3–17), `memberKcal(m)` (дети <3: 80 ккал/кг; lose ×0.85 / gain ×1.12; PAL-якорь из science.ts), `memberMacros`, `familyKcal`, `kcalMethod`, `kcalRange (±10%)`, `memberFactors`.
- Безопасность: `restrictionTags(m, hard)`, `recipeAllergenStatus(r, tag): AllergenStatus` (канонизация через tagMatch; **нераспознанный тег → 'unknown', и 'unknown' блокируется жёсткими ограничениями**), `blockedFor(r, member)` (жёсткий блок всего кроме `verified-free`), `softHitFor` (мягкие — только `contains`), кэшированные пулы `POOL_CACHE` (ключ — сигнатура ограничений `memberSig`/`familySig`): `hotPoolFor/Family`, `soupPoolFor/Family`, `saladSidePoolFor/Family`, `memberSlotPool`, `familySlotPool`, `familySlotPoolPreferSoft`, `availableRecipes`, `recipeSafeForMember/Family`, `blockReason`, `hardConflictForProduct`, **`cartSafetyAudit(items, members): CartConflict[]`** — повторная проверка корзины против профилей (последняя линия защиты).
- Генерация недели: **`buildWeek(members, seed, swaps, mode): PlannedMeal[][]`** — двухфазная:
  - Фаза A `buildBaseWeek`: ГПСЧ mulberry32 (`mulberry(seed*7919+13)`; на каждого человека отдельный поток `mulberry(seed*7919+13 + hash(member.id))` — детерминизм); обед = с p=0.3 суп (`pickHot`) + обязательное «второе» (`pickSide`, kcal100 80–190); к ужину p=0.35 салат; завтрак/перекус из пулов слотов; окно «не повторять последние 3 ID слота»; выбор — `pickVariety` (P1.1). В shared-режиме небезопасное блюдо → каждому личное, у кого пусто — `byMember[id]=null` + `emptyReason`.
  - Фаза B `applySwapsToWeek`: замены — чистые переопределения ячеек; семейная `day:slot` (только shared), личная `day:slot:memberId`; **рецепт обязан быть в жёстко-безопасном пуле, иначе замена игнорируется** («безопасность выше выбора»); личная сильнее семейной; пересчёт `solvePortions` и `recomputeMealFlags`.
- Порции: `gramsRange(recipe, slot)` (суп 250–500 г, напиток 150–400, завтрак 120–500, перекус 60–350, прочее 120–550); **`portionGrams(m, slot, recipe)` = (memberKcal·SLOT_SHARE/kcal100)·100 × appetite(0.8–1.2)** с клампом; **`solvePortions(m, slot, main, side|null): PortionSolution { mainG, sideG, mainKcal, sideKcal, targetKcal, deltaKcal }`** — деление энергии слота (суп 38/62%, основное+салат 80/20%, иначе 62/38%), sideG=0 если бюджет не дотягивает до минимума.
- Корзина: `forEachPortion(week, cb)`, **`aggregateCart(week): CartItem[]`** (масштаб grams/baseGrams, **округление вверх до 50 г**), `cartPerMember`, `recipeToCart(r, members, slot)`, `recipeToCartForMember`, `activeCartItems(items, pantry)`, `applyFridgeToCart(cart, fridge)` (вычитает граммы холодильника), `fridgeAvailableForCart`, **`cookDeduction(recipeId, week, day, slot)`** — сколько списать при готовке (fallback на базовые ингредиенты рецепта).
- Приёмы/UI: `mealForMember`, `mealSideForMember`, `mealTitleForMember`, `mealSharedRecipe/Side`, `mealFamilyGrams`, `mealKcalForMember`, `mealKcalTargetForMember`, `mealKcalDeltaForMember`, `kcalDeltaVisible`, `mealTotalGramsForMember`, `eatenKey(day,slot,memberId)` → `"0:breakfast:m1"`, `eatenGrams/KcalForMember/MacrosForMember`, `extraKcalForMember`, `dayIntakeForMember`, `fmtRub`.
- **Не переписывать целиком** (соглашение P1.2): точечные изменения + регрессионные тесты. Пользователи: все экраны, store.tsx, showcase, тесты (13+ файлов).

### В.8 `src/syto/lib/recipeVariety.ts` (682 строки) — P1.1

- `varietyFeatures(r): RecipeVarietyFeatures { mainId, protein, side, veg, type }` — 5 уровней: основное блюдо (у составной тарелки — ID основной части), белок (9 категорий), гарнир (7), ключевые овощи (12, битмаска), тип блюда. Только по `ingredients[].productId` + `dishArt.pfcFor`.
- `recordPlacement(history, day, slot, kind, recipe)`, **`pickVariety(pool, ctx, rand)`**: окно ID (свежие кандидаты получают вес 0), штрафы: MAIN_REPEAT_WEIGHT=45, PROTEIN=9, SIDE=12 (+8 «тот же гарнир вчера в том же слоте»), VEG=14 (окно 3 дня), TYPE=4; затухание recency; вес = **целая степень двойки** `2^(20 − floor((score−best)/6))` — междвижковый детерминизм; **ровно один вызов `rand()` на выбор** → тот же seed = то же меню.
- `weekVarietyStats(week, memberIds): WeekVarietyStats` / `GroupVarietyStats` — метрики для тестов.
- Пользователи: nutrition.ts (buildWeek), тест variety.test.ts (27 тестов), scripts/variety-benchmark.ts.

### В.9 `src/syto/lib/shoppingCart.ts` (124 строки) — P1.2

- **`mergeCartLayers(auto: CartItem[], manual: CartItem[]): CartItem[]`** — сумма по `productId`; инвариант стейта: **`cart = mergeCartLayers(aggregateCart(buildWeek(...)), cartManual)`** при `cartAuto=true`.
- **`cartUsage(week): Record<productId, ProductUsage { dishes, days[], grams }>`** — «молоко в 4 блюдах · Пн, Вт…» (экономия от повторного использования).
- **`packsNeeded(grams, packGrams?): number | null`** — null, если фасовки нет (в каталоге её нет → упаковки не показываются вовсе; никогда не выдумываются).
- **`safeItemCost(productId, grams, storeId, regionId?): number | null`** — null для товара вне каталога цен; **`hasPriceData(productId): boolean`**.
- Агрегация ингредиентов здесь НЕ дублируется — используется `forEachPortion`/`aggregateCart` из nutrition.ts.
- Пользователи: store.tsx (syncCartFromMenu, reducer), Market.tsx, shopping-cart.test.ts (52 теста).

### В.10 `src/syto/lib/shoppingList.ts` (82 строки)

- Не корзина, а **экспорт текстового списка** офлайн: `buildShoppingListText(input: ShoppingListInput { storeName, regionName, slot, items, pantry, total, usage? })` — блоки «КУПИТЬ»/«ЕСТЬ ДОМА» + строки использования; `downloadTextFile(filename, text)`.
- Пользователи: Market.tsx, family-sync.test.ts.

### В.11 `src/syto/lib/types.ts` (~20.7 КБ) — все типы

- `Recipe` (149–175): `{ id, title, emoji, slot: MealSlot, time, kcal100, p100, f100, c100, baseGrams, tags[], ingredients: RecipeIngredient[], steps, photoCat?, photoId?, parts? }`; **`RecipeIngredient = { productId: string; grams: number }`** (144).
- `Product` (95–117) — см. В.4; `Member` (профиль человека: age/sex/weight/height/activity/goal/appetite/specialState/restrictions/avatarMode/…), `Restriction`, `PlannedMeal` (per-member карты `byMember/gramsByMember/side`, `shared`, `emptyReason`, kcalTarget/kcalDelta per member), `CartItem` (`productId, grams, perMember?: Record<memberId, grams>`), `FridgeItem { productId, grams, expiresAt?, addedAt }`, `Order` (`demo: true`, deliverySteps), `AppState` (381–443), `Action` (в store.tsx).
- Комментарий у `packGrams?` (113–115): «…не выдумываем размеры упаковок».

### В.12 `src/syto/state/store.tsx` (758 строк)

- См. Б.4/Б.5. Дополнительно:
- **`syncCartFromMenu(s)`** — если `cartAuto`: `cart = mergeCartLayers(aggregateCart(buildWeek(...)), cartManual)`; вызывается после `member-save/remove, reroll, swap, swap-family, plan-mode, favweek-apply, week-load, weekhistory-apply`. **`cartManual` при этом не трогается** — ручные покупки переживают любые изменения меню.
- **`checkout`** (586–634): кэшбэк-транзакция, оплата с баланса, купленное → `fridge` (expiresAt = +7 дней — фактическая константа, комментарий в коде про 3/7/14 противоречив), cart/cartManual сохраняют только pantry-позиции, `cartAuto=false`, заказ в начало `orders`. **Демо**: реальной оплаты нет.
- `order-step` (636+): продвижение этапов доставки **кликом** — демо-зашивка.
- `cart-cooked`: «приготовили» — вычитает `cookDeduction` из cart, cartManual **и fridge**.
- Прочее: `buildWeekHistorySummary(...)`, `weekStartISO()`, `StoreProvider`, `useStore()`.

### В.13 Экраны `src/syto/screens/`

- **Week.tsx** (427 строк): недельная сетка `buildWeek` (useMemo), свопы через SwapSheet, «🧺 Корзина на неделю» → `cart-rebuild`, шеринг недели (weekShare `?week=`), любимые недели.
- **Today.tsx** (496 строк): карусель `buildTodaySlides` (showcase.ts, swipe ≥40px), приёмы пищи per member, «＋» → FamilySheet, CookMode, чипы «+dish».
- **Market.tsx** (723 строк): корзина из стейта (не пересчитывает на рендере), «кому сколько» через `cartPerMember` + Avatar-чипы, маркер «✍️ добавлено вручную» (Market.tsx:469–474), «🏠 есть дома» (pantry-toggle → чек-лист, исключает из оплаты), вычитание холодильника `applyFridgeToCart`, сравнение магазинов (cartTotal по каждому STORES + демо-фид chains: «Цены — еженедельный фид сетей (демо)…», `{OFFERS_META.sourceLabel}` — Market.tsx:529/568), блок «⚠ N позиций без цены» (148–150, 386–394), **кнопка «Оформить» заблокирована при unpriced > 0** (595–600), демо-checkout: Sheet «Демо-оплата: деньги не списываются. В продакшн здесь ЮKassa/СБП и фискальный чек ОФД» (603–639), Order `demo: true` (293), экспорт текстового списка (shoppingList.ts).
- **Recipes.tsx** (567 строк): каталог 1888 с фильтрами, RecipeSheet (фото, КБЖУ, шаги, ингредиенты), «добавить в корзину» → `cart-add` из `recipeToCart` (327), «приготовили» → `handleCooked` → `cart-cooked` + `step-toggle`.
- **Family.tsx** (787 строк): FamilySheet (валидации: возраст 1–100, birthDate→ageFromBirthDate, вес 3–300, рост 50–250; дети <18 принудительно `goal:'keep'`; appetite clamp 0.8–1.2; история измерений), ограничения: жёсткие (HARD_KINDS: allergy/intolerance/religious/never) и мягкие (hate/lifestyle/temporary) чипами + свободный ввод через `resolveRestrictionTag` (нераспознанное — честное предупреждение «нет в справочнике»), выбор региона (searchCities, custom-регионы).
- **Cabinet.tsx** (740 строк): SyncCard (код семьи, push/pull, autoSync), NotificationsCard (SW-регистрация), FridgeCard (холодильник: добавление из PRODUCTS, граммовка ±50, срок, предупреждения скоропорта FRESH_TAGS ≤1–3 дней), WeekHistoryCard, ArchiveSheet, HowTo, демо-баланс/баллы с пометкой `demo-mark` («Реальных платежей нет», 56–90), версия сборки (`app-version`).

### В.14 Прочие lib-модули

- **science.ts**: `METHODOLOGY_REGISTRY`, `AGE_GROUPS/ageGroupOf`, `PAL_ANCHORS=[1.4,1.6,1.8]`, `activityAnchor(v)`, **`kcalReliability(m): ReliabilityInfo`** — 4 честных статуса (estimate/insufficient/not-applicable/needs-specialist; беременность/лактация/хронические → «подтвердите со специалистом»), `populationMacroGuides`. Пользователи: Today, Family, TargetsSheet, children.test.ts.
- **tagMatch.ts**: `normalizeTag`, `TAG_SYNONYMS` («фундук»→«орехи», «молоко»→«молочное»), `resolveRestrictionTag(raw): { tag, matched }`, `isKnownRestrictionTag`, `canonicalRestrictionTag`, `synonymTargets()`. Пользователи: store.tsx (миграция), nutrition.ts, Family.tsx, 2 тест-файла.
- **dishArt.ts**: таблица `PFC` всех продуктов, `KCAL_ENERGY {p:4,f:9,c:4}`, `pfcFor`, `kcalFor`, **`nutritionFromIngredients(ingredients, baseGrams?): DishNutrition`** — единственный источник КБЖУ каталога (гарантия `kcal100 = 4p+9f+4c`); canvas-утилиты (archetypeFor, paletteFor, mulberry, colorFor).
- **familySync.ts**: `isFamilyCodeValid`, `generateFamilyCode` (SYTO-1000..9999), `pullFamily` (GET), `pushFamily` (PUT), `peekFamily`.
- **weekShare.ts**: `encodeWeekShare/decodeWeekShare/shareWeekUrl/readWeekFromUrl/clearWeekFromUrl` — `{v:1, seed, swaps, mode}` в base64url, параметр `?week=`.
- **showcase.ts**: `buildTodaySlides`, `classifySwipe`, `SWIPE_THRESHOLD_PX=40` — чистая логика карусели под юнит-тесты.
- **photoResize.ts**: `resizeImageFile` для «нашего фото блюда» (familyDishPhotos).

### В.15 Тесты `src/syto/__tests__/` — 26 файлов, 525 тестов

Команда: `bun test src/syto/__tests__/` (script `test`). Фактический прогон 2026-12: **525 pass / 0 fail, 77 860 expect(), ~11.5 c**.

| Файл | Тестов | Покрывает |
|---|---|---|
| children.test.ts | 64 | science.ts: возрастные группы, детские калории/белки, kcalReliability, PAL |
| shopping-cart.test.ts (39 КБ) | 52 | P1.2: mergeCartLayers, cartUsage, packsNeeded, safeItemCost, hasPriceData, слои корзины редьюсера |
| regression.test.ts | 35 | регрессии ключевых багов (порции, eatenKey и др.) |
| allergen-status.test.ts | 32 | 4 статуса аллергенов |
| restrictions-matching.test.ts | 28 | tagMatch: синонимы, канонизация, нераспознанные |
| migration.test.ts | 28 | migrate(): легаси restrictions/swaps/корзины, идемпотентность |
| variety.test.ts (28 КБ) | 27 | P1.1: features, веса, stats, детерминизм |
| newfeatures.test.ts | 26 | fridge, favweeks, cart-cooked и др. |
| plan-mode.test.ts | 23 | shared/personal, замыкание замен, buildWeek |
| allergens.test.ts | 22 | блокировки в пулах/меню |
| showcase.test.ts | 20 | карусель «Сегодня» |
| cart.test.ts | 20 | агрегация, recipeToCart |
| reducer.test.ts | 16 | reducer: eaten-set, extra, базовые |
| legacy-restrictions-compat.test.ts | 16 | совместимость старых ограничений |
| soft-pools.test.ts | 14 | приоритет мягко-свободных пулов |
| avatars.test.ts | 14 | avatarMode/миграция аватаров |
| catalog-integrity.test.ts | 13 | целостность каталога (вкл. фото-файлы) |
| cities.test.ts | 11 | города, custom-регионы |
| portions.test.ts | 10 | portionGrams/solvePortions |
| cart-safety.test.ts | 10 | cartSafetyAudit (корзина vs профили) |
| region-cart.test.ts | 9 | регионы и цены корзины |
| favweeks.test.ts | 9 | любимые недели (seed+swaps+mode) |
| pantry.test.ts | 8 | pantry + cookDeduction + cart-cooked |
| kcal-delta-display.test.ts | 7 | kcalDeltaByMember / видимость |
| id-stability.test.ts | 6 | стабильность ID (fixture catalog-snapshot-v4.json, COMPOSABLE_PART_IDS) |
| family-sync.test.ts | 5 | коды семьи, buildShoppingListText |

---

## Г. Основные потоки данных

### Г.1 Создание семейного профиля
Приложение стартует с `seedState()` (демо-семья m1/m2/m3, `onboarded:false`). Welcome (App.tsx): 4 слайда → ввод кода `SYTO-XXXX` → `pullFamily` → `cloud-merge`/`family-code-set` (+300 баллов) → кнопка «Начать» → `dispatch('onboard')`. Правка состава: FamilySheet (Family.tsx:70, из Today «＋») → валидации → `dispatch('member-save')`. Всё persisted в `localStorage['syto:v1']`. Многошагового онбординга-опросника НЕТ.

### Г.2 Пищевые ограничения
Family.tsx: чипы жёстких (allergy/intolerance/religious/never) и мягких (hate/lifestyle/temporary) + свободный ввод через `resolveRestrictionTag` (нераспознанное → честное предупреждение). Хранение: `Member.restrictions: Restriction[]`. Фильтрация целиком в nutrition.ts: `recipeAllergenStatus` (по ингредиентам + `DERIVED_ALLERGENS` + `allergenPresenceFor`) → `blockedFor` (жёсткие блокируют contains/may-contain/**unknown**) → кэшированные пулы. Мягкие — приоритетом (`softFree.length ? softFree : pool`, `familySlotPoolPreferSoft`).

### Г.3 Формирование каталога рецептов
dishCatalog.ts (генерация 1820 из частей; КБЖУ = `nutritionFromIngredients`) + recipes.ts (68 авторских) → `ALL_RECIPES` (1888) → `RECIPE_INDEX` → пулы безопасности nutrition.ts (кэш по сигнатуре ограничений).

### Г.4 Генерация недельного меню
`buildWeek(members, state.weekSeed, state.swaps, state.planMode)` — вызывается в Week/Today/Market/Recipes (useMemo), в `syncCartFromMenu` и `buildWeekHistorySummary`. Seed: `weekSeed`; `reroll` = seed+1 и сброс swaps. Фазы A/B — см. В.7. Замены применяются только из безопасных пулов.

### Г.5 Расчёт порций и КБЖУ
У `PlannedMeal` всегда per-member карты `byMember/gramsByMember`. Общий режим (`shared: true`) — один recipeId на всех, но граммовки свои: `memberKcal × SLOT_SHARE × appetite` → кламп `gramsRange`. Поля Member: age, sex, weight, height, activity (→PAL), goal, appetite, specialState (только на статус достоверности). Дети <18: `goal:'keep'`, Schofield/80 ккал/кг. `solvePortions` делит энергию слота между main/side. КБЖУ блюд — из каталога (kcal100), порция → `grams·kcal100/100`.

### Г.6 Применение замен
SwapSheet (единый для Today/Week): выбор «кому» (всем/человеку), пул **только безопасных** (`hotPoolFor.../soupPool.../memberSlotPool`), повторная проверка при клике; `swap` (`day:slot:memberId`) / `swap-family` (чистит личные этого слота, ставит `day:slot`) → `syncCartFromMenu`. Личная замена сильнее семейной; swap в shared-режиме принудительно становится семейным.

### Г.7 Подбор разнообразных блюд
`pickVariety` в buildWeek (фаза A): фичи `varietyFeatures` (5 уровней), штрафы повторов (main 45, белок 9, гарнир 12/20, овощи 14, тип 4), окно 3 дня, вес = целая степень двойки, один `rand()` на выбор. Метрики: `weekVarietyStats`. Реролл (`reroll`) пересоздаёт неделю с новым seed.

### Г.8 Формирование продуктовой корзины
Кнопки «🧺 Корзина на неделю» (Today/Week) → `dispatch('cart-rebuild')` → `cart = mergeCartLayers(aggregateCart(buildWeek(...)), cartManual)`, `cartAuto=true`. Далее ЛЮБОЕ изменение меню → `syncCartFromMenu` (member-save/remove, reroll, swap, swap-family, plan-mode, favweek-apply, week-load, weekhistory-apply). Агрегация: `forEachPortion` по всем членам × всем приёмам, масштаб к baseGrams, округление вверх до 50 г; сумма по productId → одна позиция на продукт (молоко в 4 блюдах = одна строка). Экономия повторного использования: `cartUsage(week)` → «молоко · 4 блюда · Пн, Вт, Ср, Пт · 1200 г».

### Г.9 Авто/ручные покупки
Два массива стейта: `cart` (суммарный слой) и `cartManual` (пользовательские дополнения), флаг `cartAuto`. Ручное добавление: RecipeSheet → `cart-add` (`recipeToCart`) → в cartManual. Изменение граммовки: `cart-grams` (шаг ±50, минимум 50; дельта применяется и к cartManual). Удаление: `cart-remove` (из обоих слоёв). Маркер в UI: позиция без `perMember` → «✍️ добавлено вручную», с perMember → «✍️ +N вручную» (Market.tsx:469–474). При `cart-rebuild`/`syncCartFromMenu` auto-слой пересобирается, cartManual переживает. Панель «есть дома» (`pantry-toggle`) → `activeCartItems` исключает из оплаты. Холодильник: `applyFridgeToCart` вычитает остатки.

### Г.10 Оформление заказа и холодильник
Market.confirm(): Order (`demo: true`, deliverySteps, items = active — только то, чего нет дома/в холодильнике) → `dispatch('checkout')` → редьюсер: orders[0], txs (кэшбэк POINTS_RATE, оплата с balance), **купленное → fridge** (+7 дней), cart/cartManual сохраняют pantry-позиции, `cartAuto=false`. Этапы доставки продвигаются кликом (`order-step`, Cabinet.tsx:189) — демо. «Приготовили»: `cookDeduction(recipeId, week, day, slot)` → `cart-cooked` → вычитание из cart, cartManual и fridge. FridgeCard: добавление из PRODUCTS, граммовка ±50, срок, предупреждения скоропорта.

### Г.11 Сохранение и восстановление
`useEffect` пишет весь стейт в `localStorage['syto:v1']` на каждое изменение; `load()` при старте → `migrate()` → валидация/нормализация; мусор → `seedState()`. Семейная синхронизация (опционально): SyncCard push/pull снапшота ≤ 2 МБ в Prisma `Family` по коду; `autoSync` debounce; `cloud-merge` мержит вытащенный снапшот.

---

## Д. Критически важные инварианты (нарушать нельзя)

1. **Стабильность ID рецептов** — составные ID = `main-side(-salad)`; порядок обхода dishCatalog.ts зафиксирован (слот зависит от `composed.length % 2`). Любое изменение порядка генерации ломает сохранённые меню/замены/любимые недели. Защита: `id-stability.test.ts` + fixture `catalog-snapshot-v4.json` + `COMPOSABLE_PART_IDS`.
2. **Совместимость localStorage и миграций** — единственный ключ `syto:v1`; `migrate()` обязана быть идемпотентной и не терять данные (28 тестов). Новые поля — с бэкфиллом в migrate и тестом.
3. **Приоритет жёстких ограничений** — жёсткие ограничения блокируют `contains`, `may-contain` и `unknown` везде: пулы, замены, меню. «Безопасность выше выбора»: замена в небезопасный пул молча игнорируется.
4. **Безопасная обработка неизвестных аллергенов** — нераспознанный тег ограничения → `unknown` → блокируется при жёстких ограничениях; UI честно предупреждает «нет в справочнике» (никогда не молча пропускает).
5. **Детерминированность генерации через seed** — `mulberry(seed*7919+13)`, per-member поток `+hash(member.id)`; `pickVariety` делает ровно один `rand()` на выбор и использует целые степени двойки (междвижковая стабильность). Один seed = одно меню для всех участников семьи.
6. **Изоляция пользовательских замен** — swaps это карта ключей → recipeId в стейте; замены не мутируют каталог и переживают пересборку недели.
7. **Корректное индивидуальное и общее меню** — `PlannedMeal` всегда хранит per-member карты; shared-режим переопределяет рецепт, но не граммовки; в personal-режиме семейная замена не применяется.
8. **Корректное распределение порций** — `portionGrams`/`solvePortions` на основе `memberKcal`, `SLOT_SHARE`, `appetite` (0.8–1.2), клампы `gramsRange`; дети <18 `goal:'keep'`.
9. **Разделение авто- и ручной корзины** — `cart = mergeCartLayers(auto, cartManual)`; пересборка auto-слоя никогда не трогает `cartManual`.
10. **Сохранение пользовательских изменений** — ручные покупки, pantry, fridge, favWeeks, weekHistory, familyDishPhotos, eaten переживают reroll/swap/смену режима/состава семьи.
11. **Отсутствие фиктивных цен и упаковок** — цены только формула с флагом `demo: true` и честными пометками в UI; `packsNeeded` возвращает null без данных о фасовке; **никогда не выдумывать** packGrams, реальные магазины, API, оплату. Товары без цены — отдельный блок «без цены», checkout заблокирован.
12. **Безопасность расчётов продуктовой корзины** — `cartSafetyAudit(items, members)` — последняя линия: корзина не должна содержать продукты, конфликтующие с жёсткими ограничениями участников (защита от ошибок агрегации/замены).
13. **КБЖУ из одного источника** — `nutritionFromIngredients` (dishArt.ts) — единственный источник КБЖУ каталога; `kcal100 = 4p+9f+4c`.
14. **URL API — только относительные пути** (требование шлюза песочницы; порты через `?XTransformPort=` — сейчас не используется, портов нет).
15. **`dishes/` фото и карты dishPhotos.ts** согласованы (13 тестов catalog-integrity); новые фото — через scripts/, с CREDITS.md.

---

## Е. Текущее функциональное состояние

### Реализовано и протестировано
- Семейные профили (взрослые/дети/цели/активность/аппетит/особые состояния), демо-семья при старте.
- Ограничения: жёсткие/мягкие, синонимы, канонизация, честная обработка неизвестных; пулы с кэшем.
- Каталог 1888 блюд (68 авторских + 1820 генеративных), фото-система (68 + 217 + 24), canvas-фолбэк.
- Генерация недели: seed-детерминизм, two-phase buildWeek, супы/вторые/салаты, замены (личные/семейные), P1.1 разнообразие (5 уровней).
- Порции: индивидуальные граммовки на каждого члена семьи, solvePortions, КБЖУ-дельта.
- P1.2 корзина: агрегация фактических ингредиентов по всем членам и блюдам (одна позиция на продукт), слои auto/manual, cartUsage (повторное использование), packsNeeded (null без фасовок), safeItemCost/hasPriceData, cartSafetyAudit, вычитание pantry/fridge, cookDeduction при готовке, экспорт текстового списка.
- Холодильник: полный контур (добавление, граммовки, сроки, скоропорт-предупреждения, пополнение при checkout, списание при готовке, вычитание из корзины).
- PWA: манифест, SW v4, локальные уведомления, anti-stale заголовки.
- Семейная синхронизация по коду (Prisma/SQLite), шеринг недели по URL.
- Регионы: 1035 городов + custom-регионы.

### Работает ТОЛЬКО как демонстрация (честные пометки в UI есть)
- **Цены** — формула `basePrice × коэффициенты × jitter`; никаких реальных прайсов.
- **Магазины** — 6 реальных названий с вымышленными параметрами, все `demo: true`.
- **Сравнение цен/промо-фид** — chains.ts, детерминированный по неделе; `/api/market/offers` отдаёт тот же локальный генератор.
- **Оплата/checkout** — Order `demo: true`; «Демо-оплата: деньги не списываются»; этапы доставки — кликом; баланс/баллы/кэшбэк — локальная бухгалтерия с `demo-mark`.
- **Аллерген-обогащение** — `allergenSource='demo'` для всех продуктов (составы проставлены офлайн, не верифицированы внешним источником).

### Отсутствует
- Реальные ценовые фиды/интеграции магазинов, оплата, заказ — намеренно не делались (см. Д.11).
- Данные о фасовках (`packGrams` пуст у всех 58 продуктов) — упаковки не показываются.
- CI (.github нет), E2E-набор (только юнит-тесты bun), формальный онбординг-опросник.
- `priceComparison.ts` как отдельный модуль не существует (сравнение в products.ts+chains.ts внутри Market.tsx).

### Ограничения и известные вопросы к следующей итерации
- `db/custom.db` **закоммичен в git** вместе с 2 снапшотами Family (User rows = 0, вероятно тестовые) — рекомендовано: `git rm --cached db/custom.db`, добавить `db/` в .gitignore, очистить историю при необходимости (уровень: гигиена, не срочно).
- `syto-backup-2026-12-02-*.tgz` закоммичены (проверены на секреты — чисто) — кандидаты на удаление из репо.
- Комментарий в products.ts «62 состава» ≠ фактических 58; комментарий в store.tsx про сроки 3/7/14 противоречит фактической константе 7 дней.
- Сравнение магазинов использует формульные цены — «выгодный магазин» не отражает реальность; при подключении реальных цен — переписать сравнение (см. Д.11).
- Засвеченный GitHub PAT требует ручного отзыва владельцем.

---

## Ж. Тестирование и качество (фактические результаты последней перепроверки — сессия P1.2.2, 2026-12-18)

| Проверка | Команда | Результат |
|---|---|---|
| TypeScript | `npx tsc --noEmit` | 0 ошибок |
| ESLint | `bun run lint` | чисто, 0 ошибок/предупреждений |
| Unit-тесты | `bun test src/syto/__tests__/` | **525 pass / 0 fail**, 77 860 expect(), 26 файлов, ~5.8 c |
| Production build | `NEXT_DIST_DIR=.next-prod npx next build` | успех (Next 16.1.3, Turbopack; TypeScript в составе сборки; маршруты: `/` static, `/api`, `/api/market/offers`, `/api/syto/sync` dynamic) |
| Runtime-проверка | страница `/` на dev-сервере :3000 | HTTP 200 до и после build; агент-браузер: Welcome/Today/Week/Recipes/Market/Cabinet рендерятся, ошибок консоли нет, корзина P1.2 отображается, чип версии подтверждён |
| E2E | формального E2E-набора нет | юнит-тесты покрывают ключевые контракты; ручные браузерные проверки сессий P0–P1.2.2 |
| Build-артефакт | `.next-prod` | удалён после проверки; dev-сервер не пострадал (HTTP 200 после) |

Не покрыто тестами: canvas-рендер (Shader/DishVisual), SW-поведение, реальная браузерная синхронизация семьи (только юнит-контракты familySync), API-роуты (нет интеграционных тестов).

---

## З. История развития (подтверждённые этапы)

| Этап | Коммит | Содержание (по сообщениям коммитов и коду) |
|---|---|---|
| до P0 | 373a875 и ранее | Прототип, welcome-слайдер со свайпами (1149f27), SW-кэширование v4 + version chip (047b59f), иконка СЫТО в logo.svg (b205ad3), merge старого снимка (9977595), загрузка фото: 176→217 индивидуальных (1b18186, 8d6d460), dedupe аудит-фиксов через merge |
| **P0** | `1569794` | Безопасность ограничений, мягкие фильтры пулов, бюджет порций, целостность каталога |
| **P0.1** | `10ecb74` | Совместимость данных и production-готовность; стабильность ID (fixture снапшот каталога), 68 авторских + 1820 каталоговых |
| **P1.1** | `57e52bf` | Многоуровневое разнообразие недельного меню (recipeVariety.ts: 5 уровней фич, штрафы, детерминизм) |
| **P1.2** | `328bb05` | Интеллектуальная недельная продуктовая корзина: shoppingCart.ts (mergeCartLayers, cartUsage, packsNeeded, safeItemCost), слои cart/cartManual/cartAuto в store.tsx, cartSafetyAudit, UI «который сколько»/«есть дома»/без цены |
| параллельная линия | `8766906` | Аудит-фиксы: slider ref для быстрых жестов, ignore .netlify, version chip v5 |
| объединение | `4f694e1` | Merge `328bb05` + `8766906` → единая main; **обе линии опубликованы** (origin/main = 4f694e1) |
| **P1.2.1** (обеспечение преемственности) | `5440377` | Документация преемственности, README, .env.example, gitignore artifacts/; удаление токена из URL remote (gh CLI как credential helper); аудит корзины реал-vs-демо; конкурентный анализ (внешний в этой сессии) |
| **P1.2.2** (security cleanup) | `0e10599` | Очистка tracking: .env, db/custom.db, syto-backup-*.tgz, tool-results/, upload/, .qwen/, .zscripts/, mini-services/, download/, tests/, examples/, extract_syto.py + gitignore-исключения (файлы на диске сохранены) |
| **P1.2.2** (исследования) | `c663950` | docs/market-research/COMPETITIVE_ANALYSIS_REPORT.md (перенесён из /home/z/research, + аддendum: гипотеза SYTO, приоритеты изучения); docs/GIT_HISTORY_CLEANUP_ANALYSIS.md |
| **P1.2.2** (документация) | коммит поверх `c663950` | Переименование отчёта в нейтральное имя SYTO_CONTEXT_BINDING_REPORT.md + актуализация под состояние P1.2.2; README обновлён; ZIP `artifacts/SYTO_source_clean_<HEAD>.zip` (см. artifacts/MANIFEST.txt — точные hash/SHA-256/размер) |

Ранние коммиты-хэши UUID (`65b0758`, `8543463`, `e2d9e15` и др.) — автоснапшоты песочницы без смысловых сообщений.

---

## И. Инструкция следующему разработчику

### С чего начинать
1. Прочитать этот файл целиком.
2. Читать в порядке: `src/syto/lib/types.ts` → `src/syto/state/store.tsx` → `src/syto/lib/nutrition.ts` (только сигнатуры/комментарии, не весь код) → `src/syto/data/products.ts` → `src/syto/lib/shoppingCart.ts` → `src/syto/screens/Market.tsx`.
3. Прогнать проверки: `npx tsc --noEmit && bun run lint && bun test src/syto/__tests__/` — убедиться в базовой зелёности до любых правок.

### Команды
```bash
bun run dev                          # dev-сервер :3000 (лог в dev.log)
bun run lint                         # ESLint
npx tsc --noEmit                     # TypeScript
bun test src/syto/__tests__/         # 525 тестов
NEXT_DIST_DIR=.next-prod npx next build   # прод-сборка В ИЗОЛИРОВАННУЮ папку
                                     # (НЕ rm -rf .next при работающем dev-сервере!)
bun run db:push                      # применить схему Prisma
```
Production build всегда в `NEXT_DIST_DIR=.next-prod`, потом удалить папку — конфиг это специально поддерживает.

### Нельзя менять без регрессионных тестов
- `dishCatalog.ts` (порядок генерации/ID) — за этим следят `id-stability.test.ts` и fixture.
- `dishPhotos.ts` + файлы `public/dishes/` — 13 тестов catalog-integrity.
- `nutrition.ts` (buildWeek, solvePortions, блокировки) — ~200 тестов так или иначе.
- `recipeVariety.ts` (формулы весов, число вызовов rand) — variety.test.ts.
- `store.tsx` migrate() — migration.test.ts (идемпотентность!).
- Слои корзины cart/cartManual/cartAuto — shopping-cart.test.ts + cart.test.ts + pantry.test.ts.

### Ограничения, которые надо учитывать
- Не вводить реальные цены/магазины/оплату без отдельного задания и рабочего источника данных (инвариант Д.11).
- Не переписывать nutrition.ts целиком; не менять стабильные ID рецептов; не ломать localStorage-совместимость.
- Честные пометки demo — часть продукта: любую новую «цену/магазин/заказ» маркировать как демо до реальной интеграции.
- Секреты: не в исходники, не в логи, не в коммиты; доступ к GitHub — через `gh` CLI (токен в `~/.config/gh/hosts.yml`), НЕ через URL remote.

### Рекомендуемые следующие задачи (приоритет по ценности/рискам)
1. ~~Гигиена данных: убрать `db/custom.db` и `syto-backup-*.tgz` из git-трекинга~~ — ВЫПОЛНЕНО в P1.2.2 (`0e10599`); осталось: решение по истории (п. 5) и отзыв PAT (п. 6).
2. Данные о фасовках: подтвердить и заполнить `packGrams` для части каталога → включить расчёт упаковок `packsNeeded` в UI (механика уже готова и протестирована, ждёт данных).
3. P2 по направлениям отстройки (выбрать ОДНО): (а) «Cookplan» — планирование готовки впрок с общими ингредиентами и техникой; (б) контур «запасы → генерация меню из остатков → пересчёт корзины/сметы»; (в) семейные роли и мультиаккаунт. Конкурентная карта разрывов и механик для изучения: **`docs/market-research/COMPETITIVE_ANALYSIS_REPORT.md`** (разделы 3 и 5.2).
4. Интеграционные тесты API-роутов (sync/offers) — сейчас юнит-покрытия нет.
5. Решение владельца по Git history: см. `docs/GIT_HISTORY_CLEANUP_ANALYSIS.md` (переписывание — ТОЛЬКО после явного согласия).
6. Отзыв старого GitHub PAT владельцем (см. раздел А, строку «Статус PAT») — до этого считать доступ скомпрометированным.

---

*Документ сформирован сессией P1.2.1, актуализирован сессией P1.2.2 (2026-12-18). Все числа (версии, тесты, размеры) — фактические замеры; при сомнениях перезапустите команды из раздела Ж. Точные hash, SHA-256 и состав архива исходников — в `artifacts/MANIFEST.txt`.*
