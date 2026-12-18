import { createContext, useContext, useEffect, useReducer, type ReactNode, type Dispatch } from 'react';
import type { AppState, Member, CartItem, Order, Tx, PartnerApp, EatenRecord, ExtraFood, Restriction, RestrictionKind, SpecialState, Measurement, PlanMode, FavWeek, FridgeItem, WeekHistoryItem, WeekHistorySummary, NotificationSettings } from '../lib/types';
import { isHardRestriction } from '../lib/types';
import { resolveRestrictionTag } from '../lib/tagMatch';
import { STORES, cartTotal, deliveryFor, POINTS_RATE, REGIONS, regionById, storesInRegion } from '../data/products';
import { buildWeek, eatenKcalForMember, mealKcalForMember, aggregateCart } from '../lib/nutrition';
import { mergeCartLayers } from '../lib/shoppingCart';

const KEY = 'syto:v1';

const DEMO_MEMBERS: Member[] = [
  {
    id: 'm1', name: 'Аня', emoji: '👩', avatarMode: 'illustration', role: 'mother', sex: 'f', age: 32,
    weight: 62, height: 168, activity: 1.375, goal: 'keep',
    restrictions: [{ tag: 'грибы', kind: 'hate' }], dislikes: ['грибы'], allergies: [],
  },
  {
    id: 'm2', name: 'Дмитрий', emoji: '👨', avatarMode: 'illustration', role: 'father', sex: 'm', age: 34,
    weight: 84, height: 182, activity: 1.55, goal: 'keep',
    restrictions: [], dislikes: [], allergies: [],
  },
  {
    id: 'm3', name: 'Миша', emoji: '👦', avatarMode: 'illustration', role: 'son', sex: 'm', age: 8,
    weight: 26, height: 130, activity: 1.55, goal: 'keep',
    restrictions: [{ tag: 'брокколи', kind: 'hate' }], dislikes: ['брокколи'], allergies: [],
  },
];

/** Выводит allergies/dislikes из restrictions (совместимость + единый источник истины). */
function deriveLists(restrictions: Restriction[]): { allergies: string[]; dislikes: string[] } {
  const allergies = restrictions.filter((r) => isHardRestriction(r.kind)).map((r) => r.tag);
  const dislikes = restrictions.filter((r) => !isHardRestriction(r.kind)).map((r) => r.tag);
  return { allergies, dislikes };
}

/** Экспортируется для верификационных тестов. */
export function seedState(): AppState {
  const demoItems: CartItem[] = [
    { productId: 'chicken', grams: 1200 }, { productId: 'milk', grams: 2000 },
    { productId: 'oats', grams: 500 }, { productId: 'banana', grams: 1000 },
    { productId: 'eggs', grams: 550 }, { productId: 'tomato', grams: 800 },
    { productId: 'buckwheat', grams: 900 }, { productId: 'yogurt', grams: 600 },
  ];
  const regionId = REGIONS[0].id;
  const itemsTotal = cartTotal(demoItems, 'lenta', regionId);
  const delivery = deliveryFor(demoItems, 'lenta', regionId);
  const paid = itemsTotal + delivery;
  const cashback = Math.round((paid * STORES[1].cashback) / 100);
  const pointsEarned = Math.round(paid * POINTS_RATE);
  const date = new Date(Date.now() - 3 * 864e5).toISOString();
  const order: Order = {
    id: 'S-1042', date, storeId: 'lenta', items: demoItems, itemsTotal, delivery,
    pointsSpent: 0, paid, method: 'sbp', cashback, pointsEarned,
    slot: '19:00–21:00', status: 'Доставлен',
    demo: true,
    deliverySteps: [
      { id: 'placed', label: 'Заказ принят', emoji: '📝', at: date, done: true },
      { id: 'prep', label: 'Собирается', emoji: '📦', at: new Date(Date.now() - 2 * 864e5).toISOString(), done: true },
      { id: 'courier', label: 'Курьер в пути', emoji: '🛵', at: new Date(Date.now() - 1 * 864e5).toISOString(), done: true },
      { id: 'delivered', label: 'Доставлен', emoji: '✅', at: new Date(Date.now() - 0.5 * 864e5).toISOString(), done: true },
    ],
  };
  return {
    onboarded: false,
    role: 'client',
    regionId,
    planMode: 'shared',
    invites: [],
    members: DEMO_MEMBERS,
    weekSeed: 7,
    swaps: {},
    cart: [],
    // P1.2: слои корзины — авто (из меню) и ручные добавления пользователя
    cartManual: [],
    cartAuto: false,
    pantry: [],
    fridge: [
      { productId: 'milk', grams: 400, addedAt: date, expiresAt: new Date(Date.now() + 3 * 864e5).toISOString().slice(0, 10) },
      { productId: 'eggs', grams: 250, addedAt: date, expiresAt: new Date(Date.now() + 14 * 864e5).toISOString().slice(0, 10) },
      { productId: 'chicken', grams: 350, addedAt: date, expiresAt: new Date(Date.now() + 2 * 864e5).toISOString().slice(0, 10) },
    ],
    favWeeks: [],
    weekHistory: [],
    familyDishPhotos: {},
    storeId: 'lenta',
    balance: cashback,
    points: pointsEarned,
    orders: [order],
    txs: [{ id: 't1', date, label: 'Кэшбэк · Лента (демо)', amount: cashback, kind: 'cashback', demo: true }],
    partners: [],
    invited: 0,
    doneSteps: {},
    eaten: {},
    extraFoods: [],
    autoSync: false,
    notifications: { enabled: false, cookReminder: true, deliveryReminder: true, cookTime: '18:00' },
  };
}

/**
 * Миграция старых данных к текущей схеме. Идемпотентна: повторный запуск
 * не создаёт дублей и не затирает уже существующие новые поля.
 * Экспортируется для верификационных проверок.
 *
 * v1 -> v2:
 *  - members: restrictions из allergies(->hard allergy)/dislikes(->hate), avatarMode, role, photo
 *  - swaps: `${day}:${slot}` -> per-member ключи `${day}:${slot}:${memberId}`
 *  - state: eaten, extraFoods — безопасные дефолты
 */
export function migrate(raw: any): AppState {
  const seeded = seedState();
  const p = (raw && typeof raw === 'object') ? raw as Partial<AppState> & { members?: any[]; orders?: any[]; txs?: any[]; swaps?: Record<string, string> } : {};

  // Допустимые виды ограничений (легаси-данные могли содержать мусор в kind):
  // неизвестный вид безопаснее считать мягким 'hate', чем жёстким блоком.
  const RESTRICTION_KINDS: RestrictionKind[] = ['allergy', 'intolerance', 'never', 'religious', 'hate', 'lifestyle', 'temporary'];

  /**
   * P0.1 — нормализация легаси-тегов ограничений.
   * Старые версии сохраняли свободный текст («фундук», «  ОРЕХИ  ») как есть.
   * Совпадение со справочником/синонимами → канонический тег («фундук» → «орехи»):
   * ограничение начинает честно работать по тегам продуктов.
   * Нераспознанный текст остаётся как есть: статус блюд по нему — 'unknown'
   * (защита P0 не ослабляется), а Family.tsx помечает его «не в справочнике».
   * Точные дубли (тег+вид) схлопываем; операция идемпотентна.
   */
  const normalizeRestrictions = (list: Restriction[]): Restriction[] => {
    const seen = new Set<string>();
    const out: Restriction[] = [];
    for (const res of Array.isArray(list) ? list : []) {
      if (!res || typeof res.tag !== 'string' || !res.tag.trim()) continue;
      const kind: RestrictionKind = RESTRICTION_KINDS.includes(res.kind) ? res.kind : 'hate';
      const { tag, matched } = resolveRestrictionTag(res.tag);
      const finalTag = matched ? tag : res.tag.trim();
      const key = `${finalTag}|${kind}`;
      if (seen.has(key)) continue;
      seen.add(key);
      out.push({ tag: finalTag, kind });
    }
    return out;
  };

  const members: Member[] = (Array.isArray(p.members) ? p.members : []).map((m: any) => {
    let restrictions: Restriction[] = Array.isArray(m.restrictions) ? m.restrictions : [];
    if (!restrictions.length) {
      // из легаси-массивов; идемпотентно: только если restrictions ещё нет
      restrictions = [
        ...(Array.isArray(m.allergies) ? m.allergies : []).map((t: string) => ({ tag: t, kind: 'allergy' as const })),
        ...(Array.isArray(m.dislikes) ? m.dislikes : []).map((t: string) => ({ tag: t, kind: 'hate' as const })),
      ];
    }
    restrictions = normalizeRestrictions(restrictions);
    const derived = deriveLists(restrictions);
    const specialStates: SpecialState[] = ['none', 'pregnancy', 'lactation', 'chronic-disease'];
    const measurements: Measurement[] | undefined = Array.isArray(m.measurements)
      ? m.measurements.filter((x: any) => x && typeof x.date === 'string' && Number.isFinite(Number(x.weight)) && Number.isFinite(Number(x.height))).slice(-50)
      : undefined;
    // Аппетит: если legacy-данных нет — 1.0; иначе валидируем в диапазоне 0.8–1.2
    let appetite = typeof m.appetite === 'number' ? m.appetite : 1;
    if (!Number.isFinite(appetite)) appetite = 1;
    appetite = Math.max(0.8, Math.min(1.2, Math.round(appetite * 100) / 100));
    return {
      ...m,
      role: m.role ?? 'other',
      photo: m.photo ?? undefined,
      avatarMode: m.avatarMode ?? (m.photo ? 'photo' : 'illustration'),
      restrictions,
      allergies: derived.allergies,
      dislikes: derived.dislikes,
      specialState: specialStates.includes(m.specialState) ? m.specialState : undefined,
      measurements,
      appetite,
    };
  });

  // Свопы: легаси-ключи без memberId применяются каждому текущему участнику
  const swaps: Record<string, string> = {};
  const legacyBySlot: Record<string, string> = {};
  for (const [k, v] of Object.entries(p.swaps && typeof p.swaps === 'object' ? p.swaps : {})) {
    const parts = k.split(':');
    if (parts.length === 3) swaps[k] = v; // уже новый формат
    else legacyBySlot[k] = v;             // `day:slot`
  }
  for (const [k, recipeId] of Object.entries(legacyBySlot)) {
    for (const m of members) swaps[`${k}:${m.id}`] = recipeId;
  }

  const orders: Order[] = (Array.isArray(p.orders) ? p.orders : []).map((o: any) => ({ ...o, demo: o.demo ?? true }));
  const txs: Tx[] = (Array.isArray(p.txs) ? p.txs : []).map((t: any) => ({ ...t, demo: t.demo ?? true }));

  // Пустой список участников небезопасен для UI — откатываемся к демо-семье
  const safeMembers = members.length ? members : seeded.members;

  let regionId = p.regionId ?? seeded.regionId;
  // Валидация через regionById: принимает и встроенные, и пользовательские города
  // (custom:<Имя>, добавленные через поиск в разделе «Регион»)
  if (!regionById(regionId)) regionId = seeded.regionId;
  let storeId = p.storeId ?? seeded.storeId;
  const regionStores = storesInRegion(regionId);
  if (!regionStores.find((s) => s.id === storeId)) storeId = regionStores[0]?.id ?? storeId;

  const planMode: PlanMode = p.planMode === 'personal' ? 'personal' : 'shared';

  // P1.2: слои корзины. Валидация записей cart/cartManual.
  const validCart = (v: unknown): CartItem[] =>
    Array.isArray(v)
      ? (v as unknown[])
          .filter((i): i is { productId: string; grams: number } =>
            !!i && typeof (i as any).productId === 'string' && Number.isFinite(Number((i as any).grams)) && Number((i as any).grams) > 0)
          .map((i) => ({ productId: i.productId, grams: Math.round(Number(i.grams)) }))
      : [];
  const cart: CartItem[] = validCart(p.cart);
  let cartManual: CartItem[] = validCart(p.cartManual);
  let cartAuto = p.cartAuto === true;
  if (!Array.isArray(p.cartManual) && typeof p.cartAuto !== 'boolean' && cart.length > 0) {
    // Старые данные без слоёв: позиции, которых НЕТ в авто-расчёте текущего меню,
    // считаем ручными добавками пользователя (сохраняем их от потери);
    // совпадающие с меню — автоматическими (их граммовка и так пересчитается).
    cartAuto = true;
    try {
      const seed = Number.isFinite(Number(p.weekSeed)) ? Number(p.weekSeed) : seeded.weekSeed;
      const autoIds = new Set(aggregateCart(buildWeek(safeMembers, seed, swaps, planMode)).map((i) => i.productId));
      cartManual = cart.filter((i) => !autoIds.has(i.productId));
    } catch {
      // Неделя не построилась (повреждённые данные) — все позиции считаем авто, как раньше
      cartManual = [];
    }
  }

  return {
    ...seeded,
    ...p,
    regionId,
    storeId,
    // planMode защищён от мусора в localStorage: неизвестное значение → 'shared'
    planMode,
    // P1.2: слои корзины (авто из меню + ручные добавления)
    cart,
    cartManual,
    cartAuto,
    members: safeMembers,
    orders,
    txs,
    swaps,
    // v3: pantry (есть дома), любимые недели, семейные фото блюд
    pantry: Array.isArray(p.pantry) ? p.pantry.filter((x) => typeof x === 'string') : [],
    // v4: fridge — список «в холодильнике» с граммовками и сроками
    fridge: Array.isArray(p.fridge)
      ? p.fridge.filter((x: any) => x && typeof x.productId === 'string' && Number.isFinite(Number(x.grams)))
          .map((x: any) => ({
            productId: x.productId,
            grams: Math.max(0, Math.round(Number(x.grams))),
            expiresAt: typeof x.expiresAt === 'string' && x.expiresAt ? x.expiresAt : undefined,
            addedAt: typeof x.addedAt === 'string' ? x.addedAt : new Date().toISOString(),
          }))
      : [],
    favWeeks: Array.isArray(p.favWeeks)
      ? p.favWeeks.filter((w: any) => w && typeof w.id === 'string' && Number.isFinite(Number(w.seed)))
      : [],
    // v4: weekHistory — архив недель (план vs съедено)
    weekHistory: Array.isArray(p.weekHistory)
      ? p.weekHistory.filter((w: any) => w && typeof w.id === 'string' && typeof w.weekStart === 'string')
      : [],
    familyDishPhotos: p.familyDishPhotos && typeof p.familyDishPhotos === 'object' ? p.familyDishPhotos : {},
    familyCode: typeof p.familyCode === 'string' && p.familyCode ? p.familyCode : undefined,
    cloudSyncedAt: typeof p.cloudSyncedAt === 'string' ? p.cloudSyncedAt : undefined,
    autoSync: typeof p.autoSync === 'boolean' ? p.autoSync : false,
    eaten: p.eaten && typeof p.eaten === 'object' ? p.eaten : {},
    extraFoods: Array.isArray(p.extraFoods) ? p.extraFoods : [],
    // v4: notifications — настройки PWA push
    notifications: p.notifications && typeof p.notifications === 'object'
      ? {
          enabled: !!p.notifications.enabled,
          cookReminder: p.notifications.cookReminder !== false,
          deliveryReminder: p.notifications.deliveryReminder !== false,
          cookTime: typeof p.notifications.cookTime === 'string' ? p.notifications.cookTime : '18:00',
        }
      : { enabled: false, cookReminder: true, deliveryReminder: true, cookTime: '18:00' },
  };
}

function load(): AppState {
  try {
    const raw = localStorage.getItem(KEY);
    if (raw) return migrate(JSON.parse(raw));
  } catch { /* повреждённое хранилище — начинаем заново */ }
  return seedState();
}

export type Action =
  | { type: 'onboard'; code?: string }
  | { type: 'member-save'; member: Member }
  | { type: 'member-remove'; id: string }
  | { type: 'reroll' }
  | { type: 'swap'; day: number; slot: string; recipeId: string; memberId?: string }
  | { type: 'swap-family'; day: number; slot: string; recipeId: string }
  | { type: 'plan-mode'; mode: PlanMode }
  | { type: 'cart-set'; items: CartItem[] }
  | { type: 'cart-rebuild' }
  | { type: 'cart-add'; items: CartItem[] }
  | { type: 'cart-grams'; productId: string; grams: number }
  | { type: 'cart-remove'; productId: string }
  | { type: 'cart-clear' }
  | { type: 'pantry-toggle'; productId: string }
  | { type: 'pantry-clear' }
  | { type: 'fridge-set'; item: FridgeItem }
  | { type: 'fridge-grams'; productId: string; grams: number }
  | { type: 'fridge-remove'; productId: string }
  | { type: 'fridge-clear' }
  | { type: 'cart-cooked'; items: CartItem[] }
  | { type: 'favweek-save'; week: FavWeek }
  | { type: 'favweek-apply'; id: string }
  | { type: 'favweek-remove'; id: string }
  | { type: 'week-load'; seed: number; swaps: Record<string, string>; planMode: PlanMode }
  | { type: 'weekhistory-save'; week: WeekHistoryItem }
  | { type: 'weekhistory-remove'; id: string }
  | { type: 'weekhistory-apply'; id: string }
  | { type: 'dishphoto-set'; recipeId: string; photo: string }
  | { type: 'dishphoto-remove'; recipeId: string }
  | { type: 'family-code-set'; code: string }
  | { type: 'family-unlink' }
  | { type: 'cloud-synced'; at: string }
  | { type: 'cloud-merge'; snapshot: unknown }
  | { type: 'autosync-set'; on: boolean }
  | { type: 'notifications-set'; settings: Partial<NotificationSettings> }
  | { type: 'store-set'; id: string }
  | { type: 'region-set'; id: string }
  | { type: 'checkout'; order: Order }
  | { type: 'order-step'; orderId: string; stepId: string }
  | { type: 'topup'; amount: number }
  | { type: 'invite-create'; code: string }
  | { type: 'invite-join'; id: string }
  | { type: 'partner-submit'; app: PartnerApp }
  | { type: 'partner-approve'; id: string }
  | { type: 'role-set'; role: AppState['role'] }
  | { type: 'step-toggle'; recipeId: string; step: number }
  | { type: 'eaten-set'; day: number; slot: string; memberId: string; record: EatenRecord | null }
  | { type: 'extra-add'; food: ExtraFood }
  | { type: 'extra-remove'; id: string };

/** Экспортируется для верификационных тестов (детская цель, измерения, eaten). */

/**
 * P1.2: корзина активна → пересчитать автоматический слой из АКТУАЛЬНОГО меню.
 * Ручные позиции (cartManual) сохраняются. Вызывается ТОЛЬКО после действий,
 * меняющих меню (замена, перегенерация, режим, состав семьи) — buildWeek стоит
 * ~18 мс и не должен выполняться на каждом dispatch.
 */
function syncCartFromMenu(s: AppState): AppState {
  if (!s.cartAuto) return s;
  const auto = aggregateCart(buildWeek(s.members, s.weekSeed, s.swaps, s.planMode));
  return { ...s, cart: mergeCartLayers(auto, s.cartManual) };
}

export function reducer(s: AppState, a: Action): AppState {
  switch (a.type) {
    case 'onboard': {
      const valid = !!a.code && /^SYTO-\d{4,}$/.test(a.code.trim());
      return { ...s, onboarded: true, points: s.points + (valid ? 300 : 0) };
    }
    case 'member-save': {
      const exists = s.members.some((m) => m.id === a.member.id);
      // Дети: цель принудительно 'keep' (безопасность — запрет детского похудения), restrictions — источник истины
      const base: Member = a.member.age < 18 ? { ...a.member, goal: 'keep' } : a.member;
      const derived = deriveLists(base.restrictions ?? []);
      // Аппетит: защита — диапазон 0.8–1.2; по умолчанию 1
      let appetite = Number(base.appetite);
      if (!Number.isFinite(appetite)) appetite = 1;
      appetite = Math.max(0.8, Math.min(1.2, Math.round(appetite * 100) / 100));
      // История измерений: добавляем запись при ИЗМЕНЕНИИ веса/роста (без интерпретации), иначе сохраняем прежнюю.
      // Накопление ведётся от ПРЕДЫДУЩЕГО состояния (prev.measurements), иначе история теряется
      // при каждом сохранении из формы, которая передаёт только свежие данные.
      const prev = exists ? s.members.find((m) => m.id === a.member.id) : undefined;
      const bodyChanged = !prev || prev.weight !== base.weight || prev.height !== base.height;
      const measurements: Measurement[] = bodyChanged
        ? [...(prev?.measurements ?? base.measurements ?? []), { date: new Date().toISOString().slice(0, 10), weight: base.weight, height: base.height }].slice(-50)
        : (prev?.measurements ?? base.measurements ?? []);
      const safe: Member = { ...base, ...derived, measurements, appetite };
      const members = exists
        ? s.members.map((m) => (m.id === safe.id ? safe : m))
        : [...s.members, safe];
      // ВАЖНО: swaps НЕ сбрасываются (ТЗ п.16 — остальные участники не теряют свои блюда).
      // buildWeek валидирует каждую замену против АКТУАЛЬНОГО пула участника:
      // ставшая небезопасной замена автоматически игнорируется без потери чужих.
      // P1.2: состав семьи влияет на порции — корзина пересчитывается.
      return syncCartFromMenu({ ...s, members });
    }
    case 'member-remove':
      return syncCartFromMenu({ ...s, members: s.members.filter((m) => m.id !== a.id) });
    case 'reroll':
      return syncCartFromMenu({ ...s, weekSeed: s.weekSeed + 1, swaps: {} });
    case 'swap': {
      // memberId обязателен в новой модели: замена конкретному человеку
      const key = a.memberId ? `${a.day}:${a.slot}:${a.memberId}` : `${a.day}:${a.slot}`;
      return syncCartFromMenu({ ...s, swaps: { ...s.swaps, [key]: a.recipeId } });
    }
    case 'swap-family': {
      // «Одно блюдо на всех»: базовое блюдо слота меняется для всей семьи,
      // личные замены этого слота сбрасываются (иначе часть семьи не увидит смену).
      // Личные замены ДРУГИХ слотов и дней не трогаются.
      const prefix = `${a.day}:${a.slot}:`;
      const swaps: Record<string, string> = {};
      for (const [k, v] of Object.entries(s.swaps)) {
        if (!k.startsWith(prefix)) swaps[k] = v;
      }
      swaps[`${a.day}:${a.slot}`] = a.recipeId;
      return syncCartFromMenu({ ...s, swaps });
    }
    case 'plan-mode':
      return syncCartFromMenu({ ...s, planMode: a.mode });
    case 'cart-set':
      return { ...s, cart: a.items };
    case 'cart-rebuild': {
      // P1.2: ручная сборка корзины из актуального меню.
      // Автоматический слой пересчитывается, ручные позиции пользователя сохраняются.
      const auto = aggregateCart(buildWeek(s.members, s.weekSeed, s.swaps, s.planMode));
      return { ...s, cartAuto: true, cart: mergeCartLayers(auto, s.cartManual) };
    }
    case 'cart-add': {
      if (a.items.length === 0) return s;
      // P1.2: добавленное пользователем попадает в ручной слой — переживает
      // пересборку корзины из меню. Для позиции, которая есть и в меню,
      // хранится добавка поверх авто-количества (mergeCartLayers суммирует).
      const manualAcc = new Map(s.cartManual.map((i) => [i.productId, i.grams]));
      const cartAcc = new Map(s.cart.map((i) => [i.productId, i.grams]));
      for (const i of a.items) {
        manualAcc.set(i.productId, (manualAcc.get(i.productId) ?? 0) + i.grams);
        cartAcc.set(i.productId, (cartAcc.get(i.productId) ?? 0) + i.grams);
      }
      return {
        ...s,
        cartAuto: true,
        cartManual: [...manualAcc].map(([productId, grams]) => ({ productId, grams })),
        cart: [...cartAcc].map(([productId, grams]) => ({ productId, grams })),
      };
    }
    case 'cart-grams': {
      const cur = s.cart.find((i) => i.productId === a.productId);
      if (!cur) return s;
      const next = Math.max(50, a.grams);
      // P1.2: правка итоговой граммовки — дельта применяется и к ручному слою
      // (если позиция там есть), чтобы настройка пережила пересборку из меню.
      const delta = next - cur.grams;
      const cartManual = s.cartManual.some((i) => i.productId === a.productId)
        ? s.cartManual
            .map((i) => (i.productId === a.productId ? { ...i, grams: i.grams + delta } : i))
            .filter((i) => i.grams > 0)
        : s.cartManual;
      return {
        ...s,
        cart: s.cart.map((i) => (i.productId === a.productId ? { ...i, grams: next } : i)),
        cartManual,
      };
    }
    case 'cart-remove':
      // Ручная позиция удаляется насовсем. Авто-позиция вернётся при пересчёте
      // меню — чтобы не покупать её постоянно, есть отметка «🏠 есть дома».
      return {
        ...s,
        cart: s.cart.filter((i) => i.productId !== a.productId),
        cartManual: s.cartManual.filter((i) => i.productId !== a.productId),
      };
    case 'cart-clear':
      // Полный сброс: и итог, и ручной слой, и автосинк
      return { ...s, cart: [], cartManual: [], cartAuto: false };
    case 'pantry-toggle':
      return {
        ...s,
        pantry: s.pantry.includes(a.productId)
          ? s.pantry.filter((x) => x !== a.productId)
          : [...s.pantry, a.productId],
      };
    case 'pantry-clear':
      return { ...s, pantry: [] };
    case 'fridge-set': {
      // Список «в холодильнике»: заменяет запись продукта на новую (с количеством/сроком) или добавляет
      const next = s.fridge.filter((x) => x.productId !== a.item.productId);
      next.push(a.item);
      return { ...s, fridge: next };
    }
    case 'fridge-grams': {
      // Только меняет граммовку существующего товара (если 0 → удаляем)
      if (a.grams <= 0) return { ...s, fridge: s.fridge.filter((x) => x.productId !== a.productId) };
      return {
        ...s,
        fridge: s.fridge.map((x) => (x.productId === a.productId ? { ...x, grams: Math.max(50, a.grams) } : x)),
      };
    }
    case 'fridge-remove':
      return { ...s, fridge: s.fridge.filter((x) => x.productId !== a.productId) };
    case 'fridge-clear':
      return { ...s, fridge: [] };
    case 'cart-cooked': {
      // Петля «план → готовка → корзина»: приготовили — вычитаем из остатков
      const acc = new Map(s.cart.map((i) => [i.productId, i.grams]));
      for (const i of a.items) {
        const next = (acc.get(i.productId) ?? 0) - i.grams;
        acc.set(i.productId, next);
      }
      const cart: CartItem[] = [];
      for (const [productId, grams] of acc) {
        if (grams >= 50) cart.push({ productId, grams: Math.round(grams) });
      }
      // P1.2: списание уменьшает и ручную дельту — иначе пересборка корзины
      // вернёт уже приготовленное как «докупите»
      const manualAcc = new Map(s.cartManual.map((i) => [i.productId, i.grams]));
      for (const i of a.items) {
        if (!manualAcc.has(i.productId)) continue;
        const next = (manualAcc.get(i.productId) ?? 0) - i.grams;
        if (next > 0) manualAcc.set(i.productId, next);
        else manualAcc.delete(i.productId);
      }
      const cartManual: CartItem[] = [...manualAcc].map(([productId, grams]) => ({ productId, grams }));
      // И вычитаем из холодильника то, что забрали из реальных остатков
      const fridgeAcc = new Map(s.fridge.map((i) => [i.productId, i.grams]));
      for (const i of a.items) {
        // Предпочитаем продукт из холодильника, если он там есть и его больше 0
        const have = fridgeAcc.get(i.productId) ?? 0;
        if (have <= 0) continue;
        const next = have - i.grams;
        fridgeAcc.set(i.productId, next);
      }
      const fridge: FridgeItem[] = [];
      for (const f of s.fridge) {
        const g = fridgeAcc.get(f.productId) ?? 0;
        if (g >= 50) fridge.push({ ...f, grams: Math.round(g) });
      }
      return { ...s, cart, cartManual, fridge };
    }
    case 'favweek-save':
      return { ...s, favWeeks: [a.week, ...s.favWeeks].slice(0, 20) };
    case 'favweek-apply': {
      const w = s.favWeeks.find((x) => x.id === a.id);
      if (!w) return s;
      return syncCartFromMenu({ ...s, weekSeed: w.seed, swaps: { ...w.swaps }, planMode: w.planMode === 'personal' ? 'personal' : 'shared' });
    }
    case 'favweek-remove':
      return { ...s, favWeeks: s.favWeeks.filter((x) => x.id !== a.id) };
    case 'week-load':
      // Прямая установка недели (из расшаренной ссылки или импорта).
      // Замены копируем как есть — buildWeek валидирует их при построении.
      return syncCartFromMenu({
        ...s,
        weekSeed: a.seed,
        swaps: { ...a.swaps },
        planMode: a.planMode === 'personal' ? 'personal' : 'shared',
      });
    case 'weekhistory-save':
      // Архив: новый в начале, ограничение 52 недели (год)
      return { ...s, weekHistory: [a.week, ...s.weekHistory].slice(0, 52) };
    case 'weekhistory-remove':
      return { ...s, weekHistory: s.weekHistory.filter((x) => x.id !== a.id) };
    case 'weekhistory-apply': {
      const w = s.weekHistory.find((x) => x.id === a.id);
      if (!w) return s;
      return syncCartFromMenu({ ...s, weekSeed: w.seed, swaps: { ...w.swaps }, planMode: w.planMode === 'personal' ? 'personal' : 'shared' });
    }
    case 'dishphoto-set':
      return { ...s, familyDishPhotos: { ...s.familyDishPhotos, [a.recipeId]: a.photo } };
    case 'dishphoto-remove': {
      const familyDishPhotos = { ...s.familyDishPhotos };
      delete familyDishPhotos[a.recipeId];
      return { ...s, familyDishPhotos };
    }
    case 'family-code-set':
      return { ...s, familyCode: a.code };
    case 'family-unlink':
      return { ...s, familyCode: undefined, cloudSyncedAt: undefined, autoSync: false };
    case 'cloud-synced':
      return { ...s, cloudSyncedAt: a.at };
    case 'cloud-merge':
      // Снапшот с сервера мигрирует к текущей схеме; вход не сбрасываем
      return { ...migrate(a.snapshot), onboarded: true };
    case 'autosync-set':
      // Автосинхронизация: только если есть код семьи
      return { ...s, autoSync: !!s.familyCode && a.on };
    case 'notifications-set':
      return { ...s, notifications: { ...s.notifications, ...a.settings } };
    case 'store-set':
      return { ...s, storeId: a.id };
    case 'region-set': {
      const stores = storesInRegion(a.id);
      const storeId = stores.find((st) => st.id === s.storeId) ? s.storeId : stores[0]?.id ?? s.storeId;
      return { ...s, regionId: a.id, storeId };
    }
    case 'checkout': {
      const o = a.order;
      const txs: Tx[] = [];
      if (o.cashback > 0)
        txs.push({ id: 't' + o.id, date: o.date, label: `Кэшбэк · ${STORES.find((x) => x.id === o.storeId)?.name}${o.demo ? ' (демо)' : ''}`, amount: o.cashback, kind: 'cashback', demo: o.demo });
      let balance = s.balance + o.cashback;
      if (o.method === 'balance') {
        balance -= o.paid;
        txs.push({ id: 'p' + o.id, date: o.date, label: `Оплата · ${STORES.find((x) => x.id === o.storeId)?.name}${o.demo ? ' (демо)' : ''}`, amount: -o.paid, kind: 'payment', demo: o.demo });
      }
      // Купленные товары добавляем в холодильник (срок — по типу товара: молочное/мясо ≈3 дня, остальное ≈7)
      const now = new Date();
      const existingFridge = new Map(s.fridge.map((f) => [f.productId, f]));
      const newFridge: FridgeItem[] = [];
      const seenIds = new Set<string>();
      for (const i of o.items) {
        const prev = existingFridge.get(i.productId);
        // Типичный срок годности: молочное/мясо/рыба/яйца — 5 дней, овощи/фрукты — 7 дней, прочее — 14 дней
        const days = 7;
        const expiresAt = new Date(now.getTime() + days * 864e5).toISOString().slice(0, 10);
        newFridge.push({
          productId: i.productId,
          grams: (prev?.grams ?? 0) + i.grams,
          expiresAt: prev?.expiresAt ?? expiresAt,
          addedAt: prev?.addedAt ?? now.toISOString(),
        });
        seenIds.add(i.productId);
      }
      // Сохраняем продукты из холодильника, которых не было в заказе
      for (const f of s.fridge) {
        if (!seenIds.has(f.productId)) newFridge.push(f);
      }
      return {
        ...s,
        // «Есть дома» не покупается: остаётся в корзине как чек-лист остатков;
        // купленные товары удаляются
        cart: s.cart.filter((i) => s.pantry.includes(i.productId)),
        // P1.2: купленное уходит из ручного слоя (иначе пересборка вернёт купленное);
        // купленные товары перемещаются в холодильник
        cartManual: s.cartManual.filter((i) => s.pantry.includes(i.productId)),
        // P1.2: покупка завершена — автосинк выключается до следующей сборки корзины
        cartAuto: false,
        balance,
        points: s.points - o.pointsSpent + o.pointsEarned,
        orders: [o, ...s.orders],
        txs: [...txs, ...s.txs],
        fridge: newFridge,
      };
    }
    case 'order-step': {
      // Продвинуть статус доставки на следующий этап (демо-зашивка: кликом по этапу).
      const orders = s.orders.map((o) => {
        if (o.id !== a.orderId || !o.deliverySteps) return o;
        const idx = o.deliverySteps.findIndex((st) => st.id === a.stepId);
        if (idx < 0) return o;
        const deliverySteps = o.deliverySteps.map((st, i) => ({
          ...st,
          done: i <= idx,
          at: i === idx && !st.at ? new Date().toISOString() : st.at,
        }));
        const lastDone = deliverySteps[idx];
        const status = lastDone?.label ?? o.status;
        return { ...o, deliverySteps, status };
      });
      return { ...s, orders };
    }
    case 'topup':
      return {
        ...s, balance: s.balance + a.amount,
        txs: [{ id: 't' + Date.now(), date: new Date().toISOString(), label: 'Пополнение · СБП (демо)', amount: a.amount, kind: 'topup', demo: true }, ...s.txs],
      };
    case 'invite-create':
      return {
        ...s,
        invited: s.invited + 1,
        invites: [{ id: 'i' + Date.now(), code: a.code, date: new Date().toISOString(), status: 'pending' }, ...s.invites],
      };
    case 'invite-join':
      return {
        ...s,
        invites: s.invites.map((i) => (i.id === a.id ? { ...i, status: 'joined' } : i)),
        points: s.points + 300,
      };
    case 'partner-submit':
      return { ...s, partners: [a.app, ...s.partners] };
    case 'partner-approve': {
      const app = s.partners.find((p) => p.id === a.id);
      return {
        ...s,
        partners: s.partners.map((p) => (p.id === a.id ? { ...p, status: 'approved' } : p)),
        role: app ? app.role : s.role,
      };
    }
    case 'role-set':
      return { ...s, role: a.role };
    case 'step-toggle': {
      const done = s.doneSteps[a.recipeId] ?? [];
      const next = done.includes(a.step) ? done.filter((x) => x !== a.step) : [...done, a.step];
      return { ...s, doneSteps: { ...s.doneSteps, [a.recipeId]: next } };
    }
    case 'eaten-set': {
      const key = `${a.day}:${a.slot}:${a.memberId}`;
      const eaten = { ...s.eaten };
      if (a.record === null) delete eaten[key];
      else eaten[key] = a.record;
      return { ...s, eaten };
    }
    case 'extra-add':
      return { ...s, extraFoods: [...s.extraFoods, a.food] };
    case 'extra-remove':
      return { ...s, extraFoods: s.extraFoods.filter((e) => e.id !== a.id) };
    default:
      return s;
  }
}

const Ctx = createContext<{ state: AppState; dispatch: Dispatch<Action> } | null>(null);

/**
 * Сводка недели для архива: суммарный план / съедено / % выполнения.
 * Считается на основе построенной недели и записей eaten.
 * Используется и в редьюсере (при сохранении в архив), и из UI.
 */
export function buildWeekHistorySummary(
  members: Member[],
  seed: number,
  swaps: Record<string, string>,
  mode: PlanMode,
  eaten: Record<string, EatenRecord>,
): WeekHistorySummary {
  const week = buildWeek(members, seed, swaps, mode);
  let planKcal = 0;
  let eatenKcal = 0;
  let mealsMarked = 0;
  let mealsTotal = 0;
  for (let day = 0; day < week.length; day++) {
    for (const meal of week[day]) {
      mealsTotal++;
      for (const m of members) {
        const rec = eaten[`${day}:${meal.slot}:${m.id}`];
        planKcal += mealKcalForMember(meal, m.id);
        eatenKcal += eatenKcalForMember(meal, m.id, rec);
        if (rec) mealsMarked++;
      }
    }
  }
  const pct = planKcal > 0 ? Math.round((eatenKcal / planKcal) * 100) : 0;
  return { planKcal, eatenKcal, pct, mealsMarked, mealsTotal };
}

/** Дата начала текущей недели (Пн) в ISO YYYY-MM-DD. */
export function weekStartISO(now: Date = new Date()): string {
  const d = new Date(now);
  const day = (d.getDay() + 6) % 7; // 0 = Пн
  d.setDate(d.getDate() - day);
  d.setHours(0, 0, 0, 0);
  return d.toISOString().slice(0, 10);
}

export function StoreProvider({ children }: { children: ReactNode }) {
  const [state, dispatch] = useReducer(reducer, undefined, load);
  useEffect(() => {
    localStorage.setItem(KEY, JSON.stringify(state));
  }, [state]);
  return <Ctx.Provider value={{ state, dispatch }}>{children}</Ctx.Provider>;
}

export function useStore() {
  const ctx = useContext(Ctx);
  if (!ctx) throw new Error('StoreProvider missing');
  return ctx;
}
