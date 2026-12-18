export type Sex = 'f' | 'm';
export type Goal = 'lose' | 'keep' | 'gain';
export type MealSlot = 'breakfast' | 'lunch' | 'dinner' | 'snack';

/** Родственная роль в семье — для визуальной ясности профилей */
export type FamilyRole =
  | 'father'
  | 'mother'
  | 'son'
  | 'daughter'
  | 'brother'
  | 'sister'
  | 'grandfather'
  | 'grandmother'
  | 'other';

/**
 * Категория пищевого ограничения.
 * Жёсткие (hard): allergy, intolerance, religious, never — блюдо полностью блокируется.
 * Мягкие (soft): hate, lifestyle, temporary — избегаем при автогенерации, но вручную допускается с предупреждением.
 */
export type RestrictionKind =
  | 'allergy'       // медицинская аллергия — жёсткий блок
  | 'intolerance'   // непереносимость — жёсткий блок
  | 'never'         // принципиально не ест — жёсткий блок
  | 'religious'     // религиозное/этическое — жёсткий блок
  | 'hate'          // не любит — мягкое избегание
  | 'lifestyle'     // пищевой образ жизни (вегетарианство и т.п.) — мягкое
  | 'temporary';    // временное ограничение — мягкое

export function isHardRestriction(kind: RestrictionKind): boolean {
  return kind === 'allergy' || kind === 'intolerance' || kind === 'never' || kind === 'religious';
}

/**
 * Статус присутствия аллергена в продукте/рецепте (4 состояния, см. ТЗ п.13).
 * verified-free НЕ означает «100% безопасно»: он означает, что аллерген
 * не обнаружен в проверенном составе доступного источника.
 */
export type AllergenStatus = 'contains' | 'may-contain' | 'unknown' | 'verified-free';

/** Источник сведений о составе. Приравнивание источников по достоверности запрещено. */
export type AllergenSource = 'label' | 'database' | 'supplier-catalog' | 'user' | 'demo' | 'unconfirmed';

/** Особые физиологические состояния взрослого (влияют на статус достоверности расчёта). */
export type SpecialState = 'none' | 'pregnancy' | 'lactation' | 'chronic-disease';

/** Запись антропометрии: хранится БЕЗ медицинской интерпретации (см. WHO 2006/2007 — не реализовано). */
export interface Measurement {
  date: string;   // ISO YYYY-MM-DD
  weight: number; // кг
  height: number; // см
}

export interface Restriction {
  tag: string;       // тег продукта или произвольная метка
  kind: RestrictionKind;
}

export interface Member {
  id: string;
  name: string;
  emoji: string;                  // эмодзи-аватар (режим 'emoji')
  photo?: string;                 // data URL загруженного фото (режим 'photo')
  avatarMode: 'illustration' | 'emoji' | 'photo'; // какой аватар показывать
  role: FamilyRole;
  sex: Sex;
  /** Возраст (лет). Хранится явно — все расчёты nutrition.ts читают m.age. */
  age: number;
  /** Опционально: дата рождения (ISO YYYY-MM-DD). Если задано — age пересчитывается
   *  при сохранении автоматически; хранится как метаданные для UI (без времени, без ПД). */
  birthDate?: string;
  weight: number; // кг
  height: number; // см
  activity: number; // коэффициент (при расчёте приводится к PAL-якорю EFSA 1.4/1.6/1.8)
  goal: Goal; // для детей принудительно 'keep' в логике расчёта
  /** Особое состояние взрослого: требует статуса «подтверждение специалиста». */
  specialState?: SpecialState;
  /**
   * Индивидуальный множитель аппетита (тонкая настройка порций).
   * 1.0 — ориентир из формул; 0.8 — ест меньше на 20%; 1.2 — больше на 20%.
   * Диапазон 0.8–1.2 — защита от клинически опасных отклонений.
   * Применяется в portionGrams к итоговой порции (а не к BMR/TEE — ориентир в UI не меняется).
   */
  appetite?: number;
  /** История измерений роста/веса (без интерпретации; добавляется при изменении веса/роста). */
  measurements?: Measurement[];
  /** Полный список ограничений с категориями (источник истины). */
  restrictions: Restriction[];
  /** Совместимость со старыми версиями: производные от restrictions (аллергии и «не ест»). */
  allergies: string[];
  dislikes: string[];
}

export interface Product {
  id: string;
  name: string;
  emoji: string;
  unit: 'г' | 'мл';
  basePrice: number; // ₽ за 1000 г/мл, базовый рынок
  tags: string[];
  fresh?: boolean; // скоропорт — дешевле на рынке
  /** Состав подтверждён по доступному источнику? false → статус 'unknown' для любого аллергена. */
  compositionKnown?: boolean;
  /** Предупреждения производителя о возможных следах (перекрёстное загрязнение), теги аллергенов. */
  mayContain?: string[];
  /** Откуда сведения о составе. Отсутствие поля = источник не подтверждён ('unconfirmed'). */
  allergenSource?: AllergenSource;
  /** Дата получения/проверки сведений о составе (ISO). */
  allergenCheckedAt?: string;
  /**
   * P1.2: фасовка товара (г/мл в одной упаковке) — ТОЛЬКО из достоверного источника.
   * undefined = данных о фасовке нет: количество показывается в базовых единицах,
   * а расчёт упаковок не выполняется (не выдумываем размеры упаковок).
   */
  packGrams?: number;
}

/** Регион — определяет доступные магазины и ценообразование */
export interface Region {
  id: string;
  name: string;
  storeIds: string[];
  priceFactor: number;
}

export interface Store {
  id: string;
  name: string;
  emoji: string;
  kind: 'ООО' | 'ИП' | 'Сеть';
  factor: number;
  freshFactor: number;
  delivery: number;
  freeFrom: number;
  cashback: number;
  commission: number;
  slots: string[];
  eta: string;
  /** Демо-режим: реальные API/остатки не подключены */
  demo: boolean;
}

export interface RecipeIngredient {
  productId: string;
  grams: number;
}

export interface Recipe {
  id: string;
  title: string;
  emoji: string;
  slot: MealSlot;
  time: number;
  kcal100: number;
  p100: number;
  f100: number;
  c100: number;
  baseGrams: number;
  tags: string[];
  ingredients: RecipeIngredient[];
  steps: string[];
  /** Категория иллюстративного фото (public/dishes/cats/<cat>.jpg), если нет авторского фото. */
  photoCat?: string;
  /**
   * Идентификатор индивидуального фото блюда (public/dishes/individual/<photoId>.jpg).
   * Для уникальных блюд каталога — собственный снимок (не общий на категорию).
   * Для составных тарелок «основное + гарнир (+ салат)» — photoId основного блюда,
   * чтобы все вариации с одним и тем же основным показывали его фото.
   * Если photoId не задан или снимка нет — fallback на photoCat → CAT_PHOTOS.
   */
  photoId?: string;
  /** Составное блюдо «основное + гарнир (+ салат)» — названия частей для карточки меню. */
  parts?: { main: string; side?: string; salad?: string };
}

export interface CartItem {
  productId: string;
  grams: number;
}

/**
 * Запланированный приём пищи.
 * Если для слота безопасно одно блюдо на всех — у всех одинаковый recipeId (общий режим).
 * Если общее блюдо невозможно (конфликт ограничений) ИЛИ включён режим «каждому своё» —
 * у каждого своё из личного безопасного пула;
 * у кого личного пула нет — recipeId = null (пустой слот для этого человека).
 */
export interface PlannedMeal {
  slot: MealSlot;
  /** memberId -> recipeId (или null, если безопасного блюда этому человеку не нашлось) */
  byMember: Record<string, string | null>;
  /** memberId -> граммовка его порции */
  gramsByMember: Record<string, number>;
  /** все участники едят одно блюдо */
  shared: boolean;
  /** полностью пустой слот (ни у кого нет блюда) */
  empty?: boolean;
  emptyReason?: string;
  /**
   * Второе блюдо / гарнир к основному (реалистичный рацион: «суп + второе», «котлеты + салат»).
   * memberId -> recipeId (null, если к этому человеку гарнир не подходит или не нужен).
   * В калории, корзину и списание включается автоматически.
   */
  side?: { byMember: Record<string, string | null>; gramsByMember: Record<string, number> };
  /**
   * P0.1: memberId -> целевая калорийность слота с учётом аппетита (ккал).
   * Заполняется solvePortions для тех, у кого есть блюдо; undefined — нет данных
   * (старые сохранённые недели без этих полей — отклонение просто не показывается).
   */
  kcalTargetByMember?: Record<string, number>;
  /**
   * P0.1: memberId -> отклонение фактической калорийности слота от цели
   * (ккал, факт − цель). Отрицательное — недобор (диапазон порций не позволяет
   * достичь цели), положительное — перебор. UI показывает заметное отклонение.
   */
  kcalDeltaByMember?: Record<string, number>;
}

/** Статус фактического приёма пищи конкретным человеком */
export type EatenStatus = 'full' | 'partial' | 'skipped';

export interface EatenRecord {
  status: EatenStatus;
  /** фактические граммы; для 'full' не задан = вся запланированная порция */
  grams?: number;
}

/** Дополнительная еда вне плана (из каталога продуктов или своя запись) */
export interface ExtraFood {
  id: string;
  memberId: string;
  day: number; // 0–6, день текущей недели
  name: string;
  grams: number;
  kcal100: number; // пищевая ценность на 100 г
  p100?: number;
  f100?: number;
  c100?: number;
  productId?: string; // если выбран из каталога
}

export interface Order {
  id: string;
  date: string;
  storeId: string;
  items: CartItem[];
  itemsTotal: number;
  delivery: number;
  pointsSpent: number;
  paid: number;
  method: 'sbp' | 'card' | 'balance';
  cashback: number;
  pointsEarned: number;
  slot: string;
  status: string;
  demo: boolean;
  /** Этапы доставки: для отрисовки прогресса (если задано — переопределяет status). */
  deliverySteps?: DeliveryStep[];
}

/** Один этап доставки: заголовок, иконка, время наступления (если есть). */
export interface DeliveryStep {
  id: string;
  label: string;
  emoji: string;
  at?: string; // ISO datetime
  done?: boolean;
}

export interface Tx {
  id: string;
  date: string;
  label: string;
  amount: number;
  kind: 'cashback' | 'topup' | 'payment' | 'referral';
  demo?: boolean;
}

export interface PartnerApp {
  id: string;
  role: 'store' | 'blogger';
  form: 'ИП' | 'ООО' | 'Самозанятый';
  name: string;
  inn: string;
  ogrn: string;
  tax: 'УСН' | 'ОСНО';
  nds: 'без НДС' | '10%' | '20%';
  plan: string;
  contact: string;
  status: 'review' | 'approved';
  date: string;
}

export type Role = 'client' | 'blogger' | 'store';

/**
 * Режим недельного плана:
 *  - 'shared'   — по умолчанию одно блюдо на всех (когда это безопасно);
 *  - 'personal' — у каждого члена семьи своё меню (аллергены всё равно исключены).
 * Режим выбирается пользователем на экране «Неделя».
 */
export type PlanMode = 'shared' | 'personal';

export interface Invite {
  id: string;
  code: string;
  date: string;
  status: 'pending' | 'joined';
}

/**
 * Любимая неделя: сохранённый seed + замены + режим плана.
 * «Нравилась неделя → сохранить как любимую» и повторить её позже.
 */
export interface FavWeek {
  id: string;
  name: string;
  seed: number;
  swaps: Record<string, string>;
  planMode: PlanMode;
  savedAt: string;
}

/**
 * Запись в архиве недель: что планировали и что съели фактически.
 * Сохраняется автоматически в конце недели (или вручную из экрана «Неделя»).
 * Архивируем «что готовили 12-ю неделю» — план и факт, чтобы видеть динамику.
 */
export interface WeekHistoryItem {
  id: string;
  /** Дата начала недели (Пн, ISO). */
  weekStart: string;
  /** Дата сохранения в архив. */
  savedAt: string;
  seed: number;
  swaps: Record<string, string>;
  planMode: PlanMode;
  /** Сводка по неделе: суммарный план и съеденное (в ккал). */
  summary: WeekHistorySummary;
  /** Имена участников на момент сохранения (для отображения, если состав семьи изменился). */
  memberNames: string[];
  /** Фото недели от семьи («как это было»): сжатые data URL, до 4 штук. */
  photos?: string[];
}

export interface WeekHistorySummary {
  /** Суммарный план ккал на неделю по всем участникам. */
  planKcal: number;
  /** Суммарно съедено (по факту). */
  eatenKcal: number;
  /** Процент выполнения плана: eatenKcal / planKcal * 100 (0–100+). */
  pct: number;
  /** Сколько приёмов было отмечено съеденным vs сколько запланировано. */
  mealsMarked: number;
  mealsTotal: number;
}

/** Товар в холодильнике: productId → количество (г/мл), срок годности. */
export interface FridgeItem {
  productId: string;
  grams: number;
  /** ISO YYYY-MM-DD — срок годности (или undefined, если срок не указан). */
  expiresAt?: string;
  /** Когда добавлено в холодильник (ISO). */
  addedAt: string;
}

/** Настройки уведомлений (PWA push). */
export interface NotificationSettings {
  /** Разрешены ли уведомления в приложении (тумблер в кабинете). */
  enabled: boolean;
  /** Напомнить «пора готовить ужин» за N минут до слота ужина. */
  cookReminder: boolean;
  /** Напоминание о доставке: «доставка приедет в 19:00». */
  deliveryReminder: boolean;
  /** Время по умолчанию для напоминания о готовке (HH:MM) — к ужину. */
  cookTime?: string;
}

export interface AppState {
  onboarded: boolean;
  role: Role;
  regionId: string;
  /** Режим плана: общий семейный рацион или личный для каждого. */
  planMode: PlanMode;
  invites: Invite[];
  members: Member[];
  weekSeed: number;
  /**
   * Замены блюд. Формат v2: `${day}:${slot}:${memberId}` -> recipeId (замена конкретному человеку).
   * Легаси-формат `${day}:${slot}` мигрирует в per-member записи.
   */
  swaps: Record<string, string>;
  cart: CartItem[];
  /**
   * P1.2: ручной слой корзины — позиции, добавленные пользователем САМИМИ
   * (из рецепта или вручную). Хранятся отдельно от автоматического слоя:
   * пересчёт корзины из меню НЕ уничтожает их. Для позиции, которая есть
   * и в меню, хранится ДОБАВКА поверх автоматического количества.
   */
  cartManual: CartItem[];
  /**
   * P1.2: корзина активна — автоматический слой пересчитывается при каждом
   * изменении меню (замены, перегенерация, режим, состав семьи).
   * Становится true при «Корзина на неделю» / ручном добавлении;
   * false — у никогда не собиравшейся корзины и после оформления заказа.
   */
  cartAuto: boolean;
  /**
   * «Есть дома»: productId продуктов, которые уже есть — они остаются в списке
   * корзины (чек-лист остатков), но исключаются из итогов и из заказа.
   */
  pantry: string[];
  /** Список «в холодильнике» с количествами и сроками (скоропорт) — вычитается из корзины. */
  fridge: FridgeItem[];
  /** Любимые недели для повторного использования. */
  favWeeks: FavWeek[];
  /** Архив недель: «что готовили N-ю неделю» (план vs съедено). */
  weekHistory: WeekHistoryItem[];
  /** Фото готовых блюд от семьи: recipeId -> data URL («наше фото»). */
  familyDishPhotos: Record<string, string>;
  /** Код семьи (SYTO-XXXX) для синхронизации между устройствами. */
  familyCode?: string;
  /** Время последней успешной синхронизации с облаком (ISO). */
  cloudSyncedAt?: string;
  /** Автосохранение в облако с debounce (после изменения состояния). */
  autoSync: boolean;
  storeId: string;
  balance: number;
  points: number;
  orders: Order[];
  txs: Tx[];
  partners: PartnerApp[];
  invited: number;
  doneSteps: Record<string, number[]>;
  /** Фактически съеденное: `${day}:${slot}:${memberId}` -> EatenRecord */
  eaten: Record<string, EatenRecord>;
  /** Дополнительная еда вне плана */
  extraFoods: ExtraFood[];
  /** Настройки уведомлений PWA (push). */
  notifications: NotificationSettings;
}
