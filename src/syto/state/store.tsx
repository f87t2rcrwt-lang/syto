import { createContext, useContext, useEffect, useReducer, type ReactNode, type Dispatch } from 'react';
import type { AppState, Member, CartItem, Order, Tx, PartnerApp, EatenRecord, ExtraFood, Restriction, SpecialState, Measurement, PlanMode, FavWeek } from '../lib/types';
import { isHardRestriction } from '../lib/types';
import { STORES, cartTotal, deliveryFor, POINTS_RATE, REGIONS, regionById, storesInRegion } from '../data/products';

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
    pantry: [],
    favWeeks: [],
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

  const members: Member[] = (Array.isArray(p.members) ? p.members : []).map((m: any) => {
    let restrictions: Restriction[] = Array.isArray(m.restrictions) ? m.restrictions : [];
    if (!restrictions.length) {
      // из легаси-массивов; идемпотентно: только если restrictions ещё нет
      restrictions = [
        ...(Array.isArray(m.allergies) ? m.allergies : []).map((t: string) => ({ tag: t, kind: 'allergy' as const })),
        ...(Array.isArray(m.dislikes) ? m.dislikes : []).map((t: string) => ({ tag: t, kind: 'hate' as const })),
      ];
    }
    const derived = deriveLists(restrictions);
    const specialStates: SpecialState[] = ['none', 'pregnancy', 'lactation', 'chronic-disease'];
    const measurements: Measurement[] | undefined = Array.isArray(m.measurements)
      ? m.measurements.filter((x: any) => x && typeof x.date === 'string' && Number.isFinite(Number(x.weight)) && Number.isFinite(Number(x.height))).slice(-50)
      : undefined;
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

  return {
    ...seeded,
    ...p,
    regionId,
    storeId,
    // planMode защищён от мусора в localStorage: неизвестное значение → 'shared'
    planMode: p.planMode === 'personal' ? 'personal' : 'shared',
    members: safeMembers,
    orders,
    txs,
    swaps,
    // v3: pantry (есть дома), любимые недели, семейные фото блюд
    pantry: Array.isArray(p.pantry) ? p.pantry.filter((x) => typeof x === 'string') : [],
    favWeeks: Array.isArray(p.favWeeks)
      ? p.favWeeks.filter((w: any) => w && typeof w.id === 'string' && Number.isFinite(Number(w.seed)))
      : [],
    familyDishPhotos: p.familyDishPhotos && typeof p.familyDishPhotos === 'object' ? p.familyDishPhotos : {},
    familyCode: typeof p.familyCode === 'string' && p.familyCode ? p.familyCode : undefined,
    cloudSyncedAt: typeof p.cloudSyncedAt === 'string' ? p.cloudSyncedAt : undefined,
    eaten: p.eaten && typeof p.eaten === 'object' ? p.eaten : {},
    extraFoods: Array.isArray(p.extraFoods) ? p.extraFoods : [],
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
  | { type: 'cart-add'; items: CartItem[] }
  | { type: 'cart-grams'; productId: string; grams: number }
  | { type: 'cart-remove'; productId: string }
  | { type: 'cart-clear' }
  | { type: 'pantry-toggle'; productId: string }
  | { type: 'pantry-clear' }
  | { type: 'cart-cooked'; items: CartItem[] }
  | { type: 'favweek-save'; week: FavWeek }
  | { type: 'favweek-apply'; id: string }
  | { type: 'favweek-remove'; id: string }
  | { type: 'dishphoto-set'; recipeId: string; photo: string }
  | { type: 'dishphoto-remove'; recipeId: string }
  | { type: 'family-code-set'; code: string }
  | { type: 'family-unlink' }
  | { type: 'cloud-synced'; at: string }
  | { type: 'cloud-merge'; snapshot: unknown }
  | { type: 'store-set'; id: string }
  | { type: 'region-set'; id: string }
  | { type: 'checkout'; order: Order }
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
      // История измерений: добавляем запись при ИЗМЕНЕНИИ веса/роста (без интерпретации), иначе сохраняем прежнюю.
      // Накопление ведётся от ПРЕДЫДУЩЕГО состояния (prev.measurements), иначе история теряется
      // при каждом сохранении из формы, которая передаёт только свежие данные.
      const prev = exists ? s.members.find((m) => m.id === a.member.id) : undefined;
      const bodyChanged = !prev || prev.weight !== base.weight || prev.height !== base.height;
      const measurements: Measurement[] = bodyChanged
        ? [...(prev?.measurements ?? base.measurements ?? []), { date: new Date().toISOString().slice(0, 10), weight: base.weight, height: base.height }].slice(-50)
        : (prev?.measurements ?? base.measurements ?? []);
      const safe: Member = { ...base, ...derived, measurements };
      const members = exists
        ? s.members.map((m) => (m.id === safe.id ? safe : m))
        : [...s.members, safe];
      // ВАЖНО: swaps НЕ сбрасываются (ТЗ п.16 — остальные участники не теряют свои блюда).
      // buildWeek валидирует каждую замену против АКТУАЛЬНОГО пула участника:
      // ставшая небезопасной замена автоматически игнорируется без потери чужих.
      return { ...s, members };
    }
    case 'member-remove':
      return { ...s, members: s.members.filter((m) => m.id !== a.id) };
    case 'reroll':
      return { ...s, weekSeed: s.weekSeed + 1, swaps: {} };
    case 'swap': {
      // memberId обязателен в новой модели: замена конкретному человеку
      const key = a.memberId ? `${a.day}:${a.slot}:${a.memberId}` : `${a.day}:${a.slot}`;
      return { ...s, swaps: { ...s.swaps, [key]: a.recipeId } };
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
      return { ...s, swaps };
    }
    case 'plan-mode':
      return { ...s, planMode: a.mode };
    case 'cart-set':
      return { ...s, cart: a.items };
    case 'cart-add': {
      if (a.items.length === 0) return s;
      const acc = new Map(s.cart.map((i) => [i.productId, i.grams]));
      for (const i of a.items) acc.set(i.productId, (acc.get(i.productId) ?? 0) + i.grams);
      return { ...s, cart: [...acc].map(([productId, grams]) => ({ productId, grams })) };
    }
    case 'cart-grams':
      return {
        ...s,
        cart: s.cart.map((i) => (i.productId === a.productId ? { ...i, grams: Math.max(50, a.grams) } : i)),
      };
    case 'cart-remove':
      return { ...s, cart: s.cart.filter((i) => i.productId !== a.productId) };
    case 'cart-clear':
      return { ...s, cart: [] };
    case 'pantry-toggle':
      return {
        ...s,
        pantry: s.pantry.includes(a.productId)
          ? s.pantry.filter((x) => x !== a.productId)
          : [...s.pantry, a.productId],
      };
    case 'pantry-clear':
      return { ...s, pantry: [] };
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
      return { ...s, cart };
    }
    case 'favweek-save':
      return { ...s, favWeeks: [a.week, ...s.favWeeks].slice(0, 20) };
    case 'favweek-apply': {
      const w = s.favWeeks.find((x) => x.id === a.id);
      if (!w) return s;
      return { ...s, weekSeed: w.seed, swaps: { ...w.swaps }, planMode: w.planMode === 'personal' ? 'personal' : 'shared' };
    }
    case 'favweek-remove':
      return { ...s, favWeeks: s.favWeeks.filter((x) => x.id !== a.id) };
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
      return { ...s, familyCode: undefined, cloudSyncedAt: undefined };
    case 'cloud-synced':
      return { ...s, cloudSyncedAt: a.at };
    case 'cloud-merge':
      // Снапшот с сервера мигрирует к текущей схеме; вход не сбрасываем
      return { ...migrate(a.snapshot), onboarded: true };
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
      return {
        ...s,
        // «Есть дома» не покупается: остаётся в корзине как чек-лист остатков;
        // купленные товары удаляются
        cart: s.cart.filter((i) => s.pantry.includes(i.productId)),
        balance,
        points: s.points - o.pointsSpent + o.pointsEarned,
        orders: [o, ...s.orders],
        txs: [...txs, ...s.txs],
      };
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
