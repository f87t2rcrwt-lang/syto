import type { Product, Store, Region, AllergenStatus, AllergenSource } from '../lib/types';
import { RF_CITIES, POPULAR_CITIES } from './rfCities';

export const PRODUCTS: Product[] = [
  { id: 'oats', name: 'Овсяные хлопья', emoji: '🌾', unit: 'г', basePrice: 90, tags: [] },
  { id: 'milk', name: 'Молоко 2,5%', emoji: '🥛', unit: 'мл', basePrice: 80, tags: ['молочное'], fresh: true },
  { id: 'eggs', name: 'Яйца С1 (≈10 шт / 550 г)', emoji: '🥚', unit: 'г', basePrice: 130, tags: ['яйца'], fresh: true },
  { id: 'chicken', name: 'Куриное филе', emoji: '🍗', unit: 'г', basePrice: 330, tags: [], fresh: true },
  { id: 'turkey', name: 'Филе индейки', emoji: '🍗', unit: 'г', basePrice: 420, tags: [], fresh: true },
  { id: 'beef', name: 'Говядина (лопатка)', emoji: '🥩', unit: 'г', basePrice: 750, tags: [], fresh: true },
  { id: 'salmon', name: 'Лосось (стейк)', emoji: '🐟', unit: 'г', basePrice: 1900, tags: ['рыба'], fresh: true },
  { id: 'cod', name: 'Треска (филе)', emoji: '🐟', unit: 'г', basePrice: 850, tags: ['рыба'], fresh: true },
  { id: 'rice', name: 'Рис басмати', emoji: '🍚', unit: 'г', basePrice: 120, tags: [] },
  { id: 'buckwheat', name: 'Гречка', emoji: '🌰', unit: 'г', basePrice: 110, tags: [] },
  { id: 'pasta', name: 'Паста из твёрдых сортов', emoji: '🍝', unit: 'г', basePrice: 160, tags: ['глютен'] },
  { id: 'potato', name: 'Картофель', emoji: '🥔', unit: 'г', basePrice: 45, tags: [], fresh: true },
  { id: 'broccoli', name: 'Брокколи', emoji: '🥦', unit: 'г', basePrice: 220, tags: ['брокколи'], fresh: true },
  { id: 'carrot', name: 'Морковь', emoji: '🥕', unit: 'г', basePrice: 40, tags: [], fresh: true },
  { id: 'onion', name: 'Лук репчатый', emoji: '🧅', unit: 'г', basePrice: 35, tags: ['лук'], fresh: true },
  { id: 'tomato', name: 'Помидоры', emoji: '🍅', unit: 'г', basePrice: 180, tags: [], fresh: true },
  { id: 'cucumber', name: 'Огурцы', emoji: '🥒', unit: 'г', basePrice: 140, tags: [], fresh: true },
  { id: 'pepper', name: 'Перец болгарский', emoji: '🫑', unit: 'г', basePrice: 240, tags: [], fresh: true },
  { id: 'zucchini', name: 'Кабачок', emoji: '🥬', unit: 'г', basePrice: 120, tags: [], fresh: true },
  { id: 'mushrooms', name: 'Шампиньоны', emoji: '🍄‍🟫', unit: 'г', basePrice: 280, tags: ['грибы'], fresh: true },
  { id: 'spinach', name: 'Шпинат', emoji: '🌿', unit: 'г', basePrice: 400, tags: ['шпинат'], fresh: true },
  { id: 'apple', name: 'Яблоки', emoji: '🍎', unit: 'г', basePrice: 110, tags: [], fresh: true },
  { id: 'banana', name: 'Бананы', emoji: '🍌', unit: 'г', basePrice: 130, tags: [], fresh: true },
  { id: 'berries', name: 'Ягоды (заморозка)', emoji: '🫐', unit: 'г', basePrice: 600, tags: [] },
  { id: 'cottage', name: 'Творог 5%', emoji: '🥣', unit: 'г', basePrice: 320, tags: ['молочное', 'творог'], fresh: true },
  { id: 'yogurt', name: 'Йогурт греческий', emoji: '🥛', unit: 'г', basePrice: 260, tags: ['молочное'], fresh: true },
  { id: 'cheese', name: 'Сыр полутвёрдый', emoji: '🧀', unit: 'г', basePrice: 900, tags: ['молочное'], fresh: true },
  { id: 'honey', name: 'Мёд', emoji: '🍯', unit: 'г', basePrice: 700, tags: ['мёд'] },
  { id: 'walnut', name: 'Грецкий орех', emoji: '🌰', unit: 'г', basePrice: 1200, tags: ['орехи'] },
  { id: 'oil', name: 'Масло оливковое', emoji: '🫒', unit: 'мл', basePrice: 900, tags: [] },
  { id: 'butter', name: 'Масло сливочное', emoji: '🧈', unit: 'г', basePrice: 1100, tags: ['молочное'], fresh: true },
  { id: 'bread', name: 'Хлеб цельнозерновой', emoji: '🍞', unit: 'г', basePrice: 220, tags: ['глютен'], fresh: true },
  { id: 'chocolate', name: 'Шоколад горький 70%', emoji: '🍫', unit: 'г', basePrice: 1400, tags: [] },
  { id: 'lentil', name: 'Чечевица красная', emoji: '🫘', unit: 'г', basePrice: 180, tags: ['бобовые'] },
  { id: 'chickpea', name: 'Нут', emoji: '🧆', unit: 'г', basePrice: 220, tags: ['бобовые'] },
  { id: 'cream', name: 'Сливки 10%', emoji: '🥛', unit: 'мл', basePrice: 300, tags: ['молочное'], fresh: true },
  { id: 'chili', name: 'Перец чили', emoji: '🌶️', unit: 'г', basePrice: 600, tags: ['острое'], fresh: true },
  { id: 'beet', name: 'Свёкла', emoji: '🍠', unit: 'г', basePrice: 40, tags: [], fresh: true },
  { id: 'cabbage', name: 'Капуста белокочанная', emoji: '🥬', unit: 'г', basePrice: 35, tags: ['капуста'], fresh: true },
  { id: 'pumpkin', name: 'Тыква', emoji: '🎃', unit: 'г', basePrice: 60, tags: [], fresh: true },
  { id: 'garlic', name: 'Чеснок', emoji: '🧄', unit: 'г', basePrice: 250, tags: [], fresh: true },
  { id: 'herbs', name: 'Зелень (укроп/петрушка)', emoji: '🌿', unit: 'г', basePrice: 800, tags: [], fresh: true },
  { id: 'lemon', name: 'Лимон', emoji: '🍋', unit: 'г', basePrice: 160, tags: ['цитрус'], fresh: true },
  { id: 'sourcream', name: 'Сметана 15%', emoji: '🥄', unit: 'г', basePrice: 300, tags: ['молочное'], fresh: true },
  { id: 'kefir', name: 'Кефир 2,5%', emoji: '🫙', unit: 'мл', basePrice: 90, tags: ['молочное'], fresh: true },
  { id: 'flour', name: 'Мука пшеничная', emoji: '🌾', unit: 'г', basePrice: 70, tags: ['глютен'] },
  { id: 'sugar', name: 'Сахар', emoji: '🍬', unit: 'г', basePrice: 80, tags: [] },
  { id: 'semolina', name: 'Манная крупа', emoji: '🌾', unit: 'г', basePrice: 90, tags: ['глютен'] },
  { id: 'barley', name: 'Перловка', emoji: '🌾', unit: 'г', basePrice: 80, tags: ['глютен'] },
  { id: 'peas', name: 'Горох колотый', emoji: '🫘', unit: 'г', basePrice: 90, tags: ['бобовые'] },
  { id: 'pickles', name: 'Огурцы солёные', emoji: '🥒', unit: 'г', basePrice: 250, tags: [], fresh: true },
  { id: 'mackerel', name: 'Скумбрия', emoji: '🐟', unit: 'г', basePrice: 450, tags: ['рыба'], fresh: true },
  { id: 'pollock', name: 'Минтай', emoji: '🐟', unit: 'г', basePrice: 320, tags: ['рыба'], fresh: true },
  { id: 'corngrits', name: 'Кукурузная крупа', emoji: '🌽', unit: 'г', basePrice: 90, tags: [] },
  { id: 'bulgur', name: 'Булгур', emoji: '🌾', unit: 'г', basePrice: 160, tags: ['глютен'] },
  { id: 'couscous', name: 'Кускус', emoji: '🌾', unit: 'г', basePrice: 200, tags: ['глютен'] },
  { id: 'lavash', name: 'Лаваш тонкий', emoji: '🫓', unit: 'г', basePrice: 250, tags: ['глютен'], fresh: true },
  { id: 'tpaste', name: 'Томатная паста', emoji: '🥫', unit: 'г', basePrice: 350, tags: [] },
];

export const STORES: Store[] = [
  {
    id: 'pyater', name: 'Пятёрочка', emoji: '⭐', kind: 'Сеть',
    factor: 0.94, freshFactor: 1.03, delivery: 129, freeFrom: 2500,
    cashback: 2, commission: 10, eta: '45–70 мин',
    slots: ['Сегодня, 18:00–20:00', 'Завтра, 09:00–11:00', 'Завтра, 17:00–19:00'],
    demo: true, // реальные API цен/остатков не подключены — цены рассчитываются по формуле
  },
  {
    id: 'magnit', name: 'Магнит', emoji: '🧲', kind: 'ООО',
    factor: 0.96, freshFactor: 1.0, delivery: 149, freeFrom: 3000,
    cashback: 3, commission: 9, eta: '60–90 мин',
    slots: ['Сегодня, 18:00–20:00', 'Завтра, 10:00–12:00', 'Завтра, 18:00–20:00'],
    demo: true, // реальные API цен/остатков не подключены — цены рассчитываются по формуле
  },
  {
    id: 'lenta', name: 'Лента', emoji: '🛒', kind: 'Сеть',
    factor: 0.9, freshFactor: 1.0, delivery: 199, freeFrom: 4000,
    cashback: 4, commission: 8, eta: '90–120 мин',
    slots: ['Сегодня, 19:00–21:00', 'Завтра, 09:00–11:00', 'Завтра, 17:00–19:00'],
    demo: true,
  },
  {
    id: 'perek', name: 'Перекрёсток', emoji: '✳️', kind: 'Сеть',
    factor: 1.08, freshFactor: 0.98, delivery: 249, freeFrom: 5000,
    cashback: 4, commission: 7, eta: '60 мин',
    slots: ['Сегодня, 17:00–18:00', 'Сегодня, 20:00–21:00', 'Завтра, 11:00–13:00'],
    demo: true,
  },
  {
    id: 'vill', name: 'ВкусВилл', emoji: '🌿', kind: 'ООО',
    factor: 1.22, freshFactor: 1.1, delivery: 0, freeFrom: 2000,
    cashback: 5, commission: 9, eta: '45–60 мин',
    slots: ['Сегодня, 16:00–17:00', 'Сегодня, 19:00–20:00', 'Завтра, 10:00–11:00'],
    demo: true,
  },
  {
    id: 'market', name: 'Фермерский рынок', emoji: '🧺', kind: 'ИП',
    factor: 1.05, freshFactor: 0.8, delivery: 299, freeFrom: 6000,
    cashback: 8, commission: 12, eta: 'завтра до 12:00',
    slots: ['Завтра, 08:00–10:00', 'Завтра, 10:00–12:00', 'Послезавтра, 08:00–10:00'],
    demo: true,
  },
];

/**
 * Регионы с ПОДКЛЮЧЁННЫМИ магазинами (демо-покрытие). priceFactor — региональный
 * множитель цен (в Москве дороже, чем в регионах). Остальные города РФ доступны
 * через поиск (CITY_CATALOG) и создаются как «пользовательские регионы»
 * с универсальным набором магазинов.
 */
export const REGIONS: Region[] = [
  { id: 'moscow', name: 'Москва', storeIds: ['pyater', 'magnit', 'lenta', 'perek', 'vill', 'market'], priceFactor: 1.0 },
  { id: 'spb', name: 'Санкт-Петербург', storeIds: ['pyater', 'magnit', 'lenta', 'perek', 'vill', 'market'], priceFactor: 0.94 },
  { id: 'kzn', name: 'Казань', storeIds: ['pyater', 'magnit', 'lenta', 'market'], priceFactor: 0.88 },
  { id: 'ekb', name: 'Екатеринбург', storeIds: ['pyater', 'magnit', 'lenta', 'market'], priceFactor: 0.9 },
  { id: 'nsk', name: 'Новосибирск', storeIds: ['pyater', 'magnit', 'lenta', 'market'], priceFactor: 0.92 },
];

/* ==================== Города: поиск и установка ==================== */

/**
 * ПОЛНЫЙ каталог городов РФ (~1100): официальный перечень + встроенные
 * поддерживаемые регионы. Дедупликация (Советск/Киров/Никольск и др.
 * однофамильцы в разных областях) и алфавитная сортировка.
 */
export const CITY_CATALOG: string[] = Array.from(
  new Set<string>([...REGIONS.map((r) => r.name), ...RF_CITIES, ...POPULAR_CITIES]),
).sort((a, b) => a.localeCompare(b, 'ru'));

/** Витрина при пустом поиске: поддерживаемые сверху, затем крупные города. */
const EMPTY_QUERY_ROWS: string[] = (() => {
  const seen = new Set<string>();
  const out: string[] = [];
  for (const name of [...REGIONS.map((r) => r.name), ...POPULAR_CITIES, ...CITY_CATALOG]) {
    if (!seen.has(name)) {
      seen.add(name);
      out.push(name);
    }
  }
  return out;
})();

/** Префикс id пользовательского (добавленного вручную) региона. */
export const CUSTOM_REGION_PREFIX = 'custom:';
/** Множитель цен для пользовательских городов (типичная региональная скидка к Москве). */
export const CUSTOM_REGION_PRICE_FACTOR = 0.9;

export function customRegionId(name: string): string {
  return CUSTOM_REGION_PREFIX + name;
}

/** Имя города из id пользовательского региона (или null, если id не пользовательский). */
export function customRegionName(id: string): string | null {
  return id.startsWith(CUSTOM_REGION_PREFIX) ? id.slice(CUSTOM_REGION_PREFIX.length) : null;
}

/** Нормализация поискового запроса города: ё→е, нижний регистр, схлопнутые пробелы. */
export function normalizeCity(s: string): string {
  return s.toLowerCase().replace(/ё/g, 'е').replace(/\s+/g, ' ').trim();
}

export interface CitySearchRow {
  name: string;
  /** true — встроенный регион с подключёнными магазинами (демо-покрытие). */
  supported: boolean;
  /** id региона для dispatch('region-set'). */
  id: string;
}

/**
 * Поиск города: точное совпадение первым, затем поддерживаемые города,
 * затем весь каталог по подстроке. Запрос короче 1 символа — весь каталог
 * (поддерживаемые сверху). Максимум 40 строк — список остаётся лёгким.
 */
export function searchCities(query: string): CitySearchRow[] {
  const q = normalizeCity(query);
  const rows: CitySearchRow[] = CITY_CATALOG.map((name) => {
    const builtin = REGIONS.find((r) => r.name === name);
    return { name, supported: !!builtin, id: builtin?.id ?? customRegionId(name) };
  });
  if (!q) {
    // Витрина: поддерживаемые регионы сверху, затем крупные города, затем весь каталог
    const rank = (name: string): number => {
      const i = EMPTY_QUERY_ROWS.indexOf(name);
      return i === -1 ? EMPTY_QUERY_ROWS.length : i;
    };
    return [...rows].sort((a, b) => rank(a.name) - rank(b.name)).slice(0, 40);
  }
  const scored = rows
    .map((row) => {
      const n = normalizeCity(row.name);
      let score = -1;
      if (n === q) score = 0;
      else if (n.startsWith(q)) score = 1;
      else if (n.includes(q)) score = 2;
      return { row, score };
    })
    .filter((x) => x.score >= 0)
    .sort((a, b) => a.score - b.score || a.row.name.localeCompare(b.row.name, 'ru'))
    .map((x) => x.row);
  return scored.slice(0, 40);
}

export function regionById(id: string): Region | undefined {
  const builtin = REGIONS.find((r) => r.id === id);
  if (builtin) return builtin;
  const custom = customRegionName(id);
  if (custom) {
    return {
      id,
      name: custom,
      storeIds: STORES.map((s) => s.id),
      priceFactor: CUSTOM_REGION_PRICE_FACTOR,
    };
  }
  return undefined;
}

/** Человекочитаемое имя региона (встроенного или пользовательского). */
export function regionNameById(id: string): string {
  return regionById(id)?.name ?? id;
}

function hash(s: string): number {
  let h = 2166136261;
  for (let i = 0; i < s.length; i++) {
    h ^= s.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return (h >>> 0) / 4294967296;
}

/**
 * Цена продукта в магазине с учётом региона.
 * Все цены демо — рассчитываются по формуле (factor · freshFactor · regionFactor · jitter).
 * Реальные API цен/остатков не подключены — см. флаг Store.demo.
 */
export function priceFor(productId: string, storeId: string, regionId?: string): number {
  const p = PRODUCTS.find((x) => x.id === productId)!;
  const s = STORES.find((x) => x.id === storeId)!;
  const jitter = 0.94 + hash(productId + storeId) * 0.12;
  const factor = p.fresh ? s.freshFactor : s.factor;
  const regionFactor = regionId ? (regionById(regionId)?.priceFactor ?? 1) : 1;
  return Math.round(p.basePrice * factor * regionFactor * jitter);
}

export function itemCost(productId: string, grams: number, storeId: string, regionId?: string): number {
  return (priceFor(productId, storeId, regionId) * grams) / 1000;
}

export function cartTotal(items: { productId: string; grams: number }[], storeId: string, regionId?: string): number {
  return Math.round(items.reduce((s, i) => s + itemCost(i.productId, i.grams, storeId, regionId), 0));
}

export function deliveryFor(items: { productId: string; grams: number }[], storeId: string, regionId?: string): number {
  const s = STORES.find((x) => x.id === storeId)!;
  return cartTotal(items, storeId, regionId) >= s.freeFrom ? 0 : s.delivery;
}

/** Доступные магазины в регионе. */
export function storesInRegion(regionId: string): Store[] {
  const r = regionById(regionId);
  if (!r) return STORES; // fallback: все магазины (для обратной совместимости)
  return STORES.filter((s) => r.storeIds.includes(s.id));
}

export const POINTS_RATE = 0.02; // баллы = 2% от заказа, фондируются платформой из комиссии
export const POINTS_SPEND_CAP = 0.3; // баллами можно оплатить до 30% заказа

/**
 * Мягкие ограничения «не любит / избегает» — расширенный список.
 * Теги, которые реально есть у продуктов каталога, блокируют автоподбор сразу;
 * остальные сохраняются и сработают при появлении таких продуктов (расширяемость).
 */
export const DISLIKE_TAGS = [
  'грибы', 'лук', 'чеснок', 'острое',
  'брокколи', 'капуста', 'шпинат', 'кабачок', 'свёкла', 'сельдерей',
  'бобовые', 'творог', 'кефир', 'сметана', 'яйца',
  'рыба', 'морепродукты', 'печень', 'цитрус', 'мёд',
];
export const ALLERGY_TAGS = ['орехи', 'молочное', 'глютен', 'яйца', 'мёд', 'рыба', 'цитрус'];

/**
 * P0.1 — известные категории-теги БЕЗ товаров в демо-каталоге.
 *
 * Легаси-совместимость: старые версии приложения сохраняли жёсткие ограничения
 * («свинина» — религиозное/этическое) тегами, которых нет среди тегов товаров.
 * После P0 такой тег давал каждому блюду статус 'unknown' → жёсткое ограничение
 * выметало ВСЁ меню, хотя все 62 состава демо-каталога проверены и свинина/баранина
 * в них подтверждённо ОТСУТСТВУЮТ — честный статус такого блюда 'verified-free'.
 *
 * Тег из этого списка считается известным справочнику (пользователь видит
 * распознанное ограничение, а не «не в справочнике»). Правило то же, что у всех
 * известных тегов: при появлении в каталоге реального товара этой категории он
 * ОБЯЗАН нести тег (или попасть в DERIVED_ALLERGENS) — тогда блокировка
 * возобновится автоматически. Список намеренно узкий: только точные,
 * однозначные категории мяса; никаких широких «мясо/колбаса/субпродукты».
 */
export const KNOWN_CATEGORY_TAGS = ['свинина', 'баранина'];

/**
 * Расширенный каталог аллергенов (основа — список Codex Alimentarius / EU 1169/2011
 * + распространённые в РФ). Каталог расширяемый: пользователь может добавлять свои теги.
 * Обратите внимание: блокировка работает по тегам продуктов. Если в каталоге продуктов
 * нет ингредиента с этим тегом, ограничение сохраняется и сработает при появлении
 * соответствующих продуктов (расширяемость без переписывания логики).
 */
export interface AllergenInfo {
  tag: string;
  label: string;
  hint: string;
}

export const ALLERGEN_CATALOG: AllergenInfo[] = [
  { tag: 'арахис', label: 'Арахис', hint: 'Бобовая культура, частая тяжёлая аллергия' },
  { tag: 'орехи', label: 'Орехи', hint: 'Фундук, грецкий, миндаль и др. (без арахиса)' },
  { tag: 'молочное', label: 'Молоко и молочные', hint: 'Включая сыр, творог, сливки, масло, йогурт' },
  { tag: 'яйца', label: 'Яйца', hint: 'Куриные яйца и блюда с ними' },
  { tag: 'рыба', label: 'Рыба', hint: 'Любая рыба и рыбные продукты' },
  { tag: 'ракообразные', label: 'Ракообразные', hint: 'Креветки, крабы, лангустины' },
  { tag: 'моллюски', label: 'Моллюски', hint: 'Мидии, устрицы, кальмары' },
  { tag: 'глютен', label: 'Глютен / пшеница', hint: 'Пшеница, рожь, ячмень: хлеб, паста, крупы' },
  { tag: 'соя', label: 'Соя', hint: 'Соевые бобы, соус, тофу' },
  { tag: 'кунжут', label: 'Кунжут', hint: 'Семена кунжута, тахини' },
  { tag: 'горчица', label: 'Горчица', hint: 'Горчица и соусы с ней' },
  { tag: 'сельдерей', label: 'Сельдерей', hint: 'Стебли, корень, зелень' },
  { tag: 'люпин', label: 'Люпин', hint: 'Люпиновая мука, перекрёстные реакции с арахисом' },
  { tag: 'сульфиты', label: 'Сульфиты', hint: 'Консерванты E220–E228: сухофрукты, вино' },
  { tag: 'мёд', label: 'Мёд', hint: 'Продукт пчеловодства; не давать детям до 1 года' },
  { tag: 'цитрус', label: 'Цитрус', hint: 'Апельсин, лимон и др. — частый пищевой триггер' },
];

/**
 * Производные (скрытые) источники аллергенов: тег аллергена -> продукты,
 * которые содержат этот аллерген, даже если в названии это не очевидно.
 * Например, «молочное» покрывает сливочное масло и сливки.
 */
export const DERIVED_ALLERGENS: Record<string, string[]> = {
  'молочное': ['milk', 'cream', 'cheese', 'butter', 'cottage', 'yogurt', 'sourcream', 'kefir'],
  'творог': ['cottage'],
  'глютен': ['pasta', 'bread', 'flour', 'semolina', 'barley', 'bulgur', 'couscous', 'lavash', 'oats'],
  'яйца': ['eggs'],
  'рыба': ['salmon', 'cod', 'mackerel', 'pollock'],
  'орехи': ['walnut'],
  'мёд': ['honey'],
  'цитрус': ['lemon'],
};

/* ==================== Источники сведений о составе (ТЗ п.19) ==================== */

/**
 * Демо-каталог: состав всех 62 продуктов подтверждён ВНУТРЕННЕЙ картой
 * ингредиентов проекта (дата проверки ниже), а НЕ этикеткой производителя.
 * Источник приравнивается к «демонстрационному каталогу» и НЕ считается
 * этикеточным/официальным. При подключении реальных товаров поля
 * compositionKnown/allergenSource/allergenCheckedAt/mayContain заполняются
 * из внешнего источника данных.
 */
export const DEMO_ALLERGEN_SOURCE: AllergenSource = 'demo';
export const DEMO_ALLERGEN_CHECKED_AT = '2026-12-02';

export const ALLERGEN_SOURCE_LABELS: Record<AllergenSource, string> = {
  label: 'этикетка производителя',
  database: 'официальная база данных',
  'supplier-catalog': 'подтверждённый каталог поставщика',
  user: 'ручной ввод пользователя',
  demo: 'демонстрационный каталог СЫТО',
  unconfirmed: 'источник не подтверждён',
};

// Enrichment демо-каталога: состав известен (по внутренней карте), но источник — демо
for (const p of PRODUCTS) {
  p.compositionKnown = true;
  p.allergenSource = DEMO_ALLERGEN_SOURCE;
  p.allergenCheckedAt = DEMO_ALLERGEN_CHECKED_AT;
}

/**
 * 14 обязательных категорий аллергенов ЕС (Регламент (ЕС) 1169/2011, Annex II),
 * отображённых на теги каталога. Список НЕ исчерпывающий: пользователь может
 * добавить индивидуальные аллергены и конкретные продукты своими тегами.
 */
export const EU14_ALLERGEN_TAGS: { eu: string; tag: string; label: string }[] = [
  { eu: 'Злаки, содержащие глютен', tag: 'глютен', label: 'Глютен / пшеница' },
  { eu: 'Ракообразные', tag: 'ракообразные', label: 'Ракообразные' },
  { eu: 'Яйца', tag: 'яйца', label: 'Яйца' },
  { eu: 'Рыба', tag: 'рыба', label: 'Рыба' },
  { eu: 'Арахис', tag: 'арахис', label: 'Арахис' },
  { eu: 'Соя', tag: 'соя', label: 'Соя' },
  { eu: 'Молоко', tag: 'молочное', label: 'Молоко и молочные' },
  { eu: 'Орехи', tag: 'орехи', label: 'Орехи' },
  { eu: 'Сельдерей', tag: 'сельдерей', label: 'Сельдерей' },
  { eu: 'Горчица', tag: 'горчица', label: 'Горчица' },
  { eu: 'Кунжут', tag: 'кунжут', label: 'Кунжут' },
  { eu: 'Диоксид серы и сульфиты', tag: 'сульфиты', label: 'Сульфиты' },
  { eu: 'Люпин', tag: 'люпин', label: 'Люпин' },
  { eu: 'Моллюски', tag: 'моллюски', label: 'Моллюски' },
];

/* ==================== Статусы аллергенной совместимости (ТЗ п.13–14) ==================== */

export const ALLERGEN_STATUS_LABELS: Record<AllergenStatus, string> = {
  'contains': 'Содержит аллерген (подтверждено в составе источника)',
  'may-contain': 'Может содержать следы (предупреждение производителя)',
  'unknown': 'Состав неизвестен или недостаточен — требуется проверка',
  'verified-free': 'Аллерген не обнаружен в проверенном составе (НЕ абсолютная гарантия)',
};

/**
 * Статус присутствия аллергена (тег) в конкретном продукте.
 * Приоритет обнаружения: прямой состав/производные → 'contains';
 * mayContain → 'may-contain'; состав неизвестен → 'unknown'; иначе 'verified-free'.
 * Статусы 'may-contain' и 'unknown' НЕ считаются безопасными для жёстких ограничений.
 */
export function allergenPresenceFor(p: Product, tag: string): AllergenStatus {
  const derived = DERIVED_ALLERGENS[tag] ?? [];
  // Тег-идентификатор продукта: ограничение конкретным продуктом (P0) —
  // сам продукт всегда «содержит» сам себя.
  if (p.tags.includes(tag) || p.id === tag || derived.includes(p.id)) return 'contains';
  if (p.mayContain?.includes(tag)) return 'may-contain';
  if (!p.compositionKnown) return 'unknown';
  return 'verified-free';
}

/** Информация о перекрёстном загрязнении в виде человекочитаемой строки. */
export function crossContaminationInfo(p: Product): string {
  if (p.mayContain && p.mayContain.length > 0) {
    return `Возможные следы: ${p.mayContain.join(', ')} (предупреждение производителя, источник: ${ALLERGEN_SOURCE_LABELS[p.allergenSource ?? 'unconfirmed']}).`;
  }
  return 'Информация о перекрёстном загрязнении отсутствует. Отсутствие предупреждения не доказывает отсутствие риска.';
}

/** Мягкие ограничения (не любит / не ест принципиально) — быстрый выбор. */
export const SOFT_TAGS = DISLIKE_TAGS;
/** Быстрый выбор для жёстких ограничений — из каталога. */
export const HARD_TAGS = ALLERGEN_CATALOG.map((a) => a.tag);
