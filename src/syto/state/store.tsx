import { createContext, useContext, useEffect, useReducer, type ReactNode, type Dispatch } from 'react';
import type { AppState, Member, CartItem, Order, Tx, PartnerApp } from '../lib/types';
import { STORES, cartTotal, deliveryFor, POINTS_RATE, REGIONS, storesInRegion } from '../data/products';

const KEY = 'syto:v1';

const DEMO_MEMBERS: Member[] = [
  {
    id: 'm1', name: 'Аня', emoji: '👩', role: 'mother', sex: 'f', age: 32, weight: 62, height: 168,
    activity: 1.375, goal: 'keep', dislikes: ['грибы'], allergies: [],
  },
  {
    id: 'm2', name: 'Дмитрий', emoji: '👨', role: 'father', sex: 'm', age: 34, weight: 84, height: 182,
    activity: 1.55, goal: 'keep', dislikes: [], allergies: [],
  },
  {
    id: 'm3', name: 'Миша', emoji: '👦', role: 'son', sex: 'm', age: 8, weight: 26, height: 130,
    activity: 1.55, goal: 'keep', dislikes: ['брокколи'], allergies: [],
  },
];

function seedState(): AppState {
  const demoItems: CartItem[] = [
    { productId: 'chicken', grams: 1200 }, { productId: 'milk', grams: 2000 },
    { productId: 'oats', grams: 500 }, { productId: 'banana', grams: 1000 },
    { productId: 'eggs', grams: 550 }, { productId: 'tomato', grams: 800 },
    { productId: 'buckwheat', grams: 900 }, { productId: 'yogurt', grams: 600 },
  ];
  const regionId = REGIONS[0].id; // Москва по умолчанию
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
    demo: true, // демо-заказ — реальной оплаты не было
  };
  return {
    onboarded: false,
    role: 'client',
    regionId,
    invites: [],
    members: DEMO_MEMBERS,
    weekSeed: 7,
    swaps: {},
    cart: [],
    storeId: 'lenta',
    balance: cashback,
    points: pointsEarned,
    orders: [order],
    txs: [{ id: 't1', date, label: 'Кэшбэк · Лента (демо)', amount: cashback, kind: 'cashback', demo: true }],
    partners: [],
    invited: 0,
    doneSteps: {},
  };
}

/** Миграция старых данных localStorage к новой схеме (role, demo, regionId). */
function migrate(raw: any): AppState {
  const seeded = seedState();
  const parsed = raw as Partial<AppState>;
  // Миграция членов: добавляем role, если отсутствует
  const members: Member[] = (parsed.members ?? []).map((m: any) => ({
    ...m,
    role: m.role ?? 'other',
    photo: m.photo,
  }));
  // Миграция заказов: помечаем старые как демо, если поле отсутствует
  const orders: Order[] = (parsed.orders ?? []).map((o: any) => ({
    ...o,
    demo: o.demo ?? true, // все заказы из старой версии — демо
  }));
  // Миграция транзакций: демо-флаг
  const txs: Tx[] = (parsed.txs ?? []).map((t: any) => ({
    ...t,
    demo: t.demo ?? true,
  }));
  // Если выбранный магазин недоступен в регионе — берём первый доступный
  let regionId = parsed.regionId ?? seeded.regionId;
  if (!REGIONS.find((r) => r.id === regionId)) regionId = seeded.regionId;
  let storeId = parsed.storeId ?? seeded.storeId;
  const regionStores = storesInRegion(regionId);
  if (!regionStores.find((s) => s.id === storeId)) storeId = regionStores[0]?.id ?? storeId;
  return {
    ...seeded,
    ...parsed,
    regionId,
    storeId,
    members,
    orders,
    txs,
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
  | { type: 'swap'; day: number; slot: string; recipeId: string }
  | { type: 'cart-set'; items: CartItem[] }
  | { type: 'cart-add'; items: CartItem[] }
  | { type: 'cart-grams'; productId: string; grams: number }
  | { type: 'cart-remove'; productId: string }
  | { type: 'cart-clear' }
  | { type: 'store-set'; id: string }
  | { type: 'region-set'; id: string }
  | { type: 'checkout'; order: Order }
  | { type: 'topup'; amount: number }
  | { type: 'invite-create'; code: string }
  | { type: 'invite-join'; id: string }
  | { type: 'partner-submit'; app: PartnerApp }
  | { type: 'partner-approve'; id: string }
  | { type: 'role-set'; role: AppState['role'] }
  | { type: 'step-toggle'; recipeId: string; step: number };

function reducer(s: AppState, a: Action): AppState {
  switch (a.type) {
    case 'onboard': {
      // бонус новичка за вход по коду приглашения
      const valid = !!a.code && /^SYTO-\d{4,}$/.test(a.code.trim());
      return { ...s, onboarded: true, points: s.points + (valid ? 300 : 0) };
    }
    case 'member-save': {
      const exists = s.members.some((m) => m.id === a.member.id);
      // Принудительная безопасность для детей: цель всегда 'keep'
      const safe: Member = a.member.age < 18 ? { ...a.member, goal: 'keep' } : a.member;
      const members = exists
        ? s.members.map((m) => (m.id === safe.id ? safe : m))
        : [...s.members, safe];
      return { ...s, members, swaps: {} };
    }
    case 'member-remove':
      return { ...s, members: s.members.filter((m) => m.id !== a.id), swaps: {} };
    case 'reroll':
      return { ...s, weekSeed: s.weekSeed + 1, swaps: {} };
    case 'swap':
      return { ...s, swaps: { ...s.swaps, [`${a.day}:${a.slot}`]: a.recipeId } };
    case 'cart-set':
      return { ...s, cart: a.items };
    case 'cart-add': {
      // не добавляем пустой список (рецепт мог быть небезопасен)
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
    case 'store-set':
      return { ...s, storeId: a.id };
    case 'region-set': {
      // при смене региона проверяем, что выбранный магазин там доступен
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
        ...s, cart: [], balance, points: s.points - o.pointsSpent + o.pointsEarned,
        orders: [o, ...s.orders], txs: [...txs, ...s.txs],
      };
    }
    case 'topup':
      return {
        ...s, balance: s.balance + a.amount,
        txs: [{ id: 't' + Date.now(), date: new Date().toISOString(), label: 'Пополнение · СБП (демо)', amount: a.amount, kind: 'topup', demo: true }, ...s.txs],
      };
    case 'invite-create':
      // отправка ссылки не начисляет баллы — только создаёт ожидание
      return {
        ...s,
        invited: s.invited + 1,
        invites: [{ id: 'i' + Date.now(), code: a.code, date: new Date().toISOString(), status: 'pending' }, ...s.invites],
      };
    case 'invite-join':
      // баллы — за событие «друг присоединился»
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
