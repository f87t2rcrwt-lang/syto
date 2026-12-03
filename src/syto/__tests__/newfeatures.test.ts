import { test, expect, describe } from 'bun:test';
import { reducer, seedState, buildWeekHistorySummary, weekStartISO } from '../state/store';
import type { Member, CartItem, FridgeItem, WeekHistoryItem } from '../lib/types';
import { portionGrams, applyFridgeToCart, fridgeAvailableForCart } from '../lib/nutrition';

const baseMember = (over: Partial<Member> = {}): Member => ({
  id: 't', name: 'T', emoji: '🧑', avatarMode: 'illustration', role: 'other',
  sex: 'm', age: 30, weight: 70, height: 175, activity: 1.375, goal: 'keep',
  restrictions: [], allergies: [], dislikes: [], appetite: 1,
  ...over,
});

describe('appetite — тонкая настройка порций ±20%', () => {
  test('appetite=1 → базовая порция (по умолчанию)', () => {
    const m = baseMember();
    const r = { kcal100: 200, baseGrams: 200 } as any;
    const p = portionGrams(m, 'lunch', r);
    expect(p).toBeGreaterThan(0);
    // Базовый расчёт: (memberKcal * SLOT_SHARE[lunch=0.34]) / 200 * 100
  });

  test('appetite=0.8 → порция на 20% меньше', () => {
    const m = baseMember({ appetite: 1 });
    const m80 = baseMember({ appetite: 0.8 });
    const r = { kcal100: 200, baseGrams: 200 } as any;
    const pBase = portionGrams(m, 'lunch', r);
    const p80 = portionGrams(m80, 'lunch', r);
    expect(p80).toBeLessThan(pBase);
    // Не точно 80%, потому что memberKcal тот же, но аппетит умножается на итог
    expect(Math.round(p80 / pBase * 100)).toBeLessThanOrEqual(85);
    expect(Math.round(p80 / pBase * 100)).toBeGreaterThanOrEqual(75);
  });

  test('appetite=1.2 → порция на 20% больше', () => {
    const m = baseMember({ appetite: 1 });
    const m120 = baseMember({ appetite: 1.2 });
    const r = { kcal100: 200, baseGrams: 200 } as any;
    const pBase = portionGrams(m, 'lunch', r);
    const p120 = portionGrams(m120, 'lunch', r);
    expect(p120).toBeGreaterThan(pBase);
    expect(Math.round(p120 / pBase * 100)).toBeGreaterThanOrEqual(115);
  });

  test('appetite за пределами диапазона — клиппинг к 0.8–1.2 в reducer', () => {
    let s = seedState();
    const member = s.members[0];
    // Пытаемся сохранить appetite=2 (недопустимо)
    s = reducer(s, { type: 'member-save', member: { ...member, appetite: 2 } });
    const saved = s.members.find((m) => m.id === member.id);
    expect(saved?.appetite).toBe(1.2);
    // Пытаемся 0.5 (недопустимо)
    s = reducer(s, { type: 'member-save', member: { ...member, appetite: 0.5 } });
    const saved2 = s.members.find((m) => m.id === member.id);
    expect(saved2?.appetite).toBe(0.8);
  });

  test('appetite NaN/undefined → 1 (по умолчанию)', () => {
    let s = seedState();
    const member = s.members[0];
    s = reducer(s, { type: 'member-save', member: { ...member, appetite: NaN } });
    const saved = s.members.find((m) => m.id === member.id);
    expect(saved?.appetite).toBe(1);
  });
});

describe('fridge — реальные остатки с граммовками', () => {
  test('fridge-set добавляет товар', () => {
    let s = seedState();
    s = reducer(s, {
      type: 'fridge-set',
      item: { productId: 'milk', grams: 500, addedAt: new Date().toISOString(), expiresAt: '2026-12-31' },
    });
    expect(s.fridge.length).toBeGreaterThan(0);
    const milk = s.fridge.find((f) => f.productId === 'milk');
    expect(milk?.grams).toBe(500);
    expect(milk?.expiresAt).toBe('2026-12-31');
  });

  test('fridge-set заменяет существующий товар', () => {
    let s = seedState();
    s = reducer(s, {
      type: 'fridge-set',
      item: { productId: 'milk', grams: 300, addedAt: new Date().toISOString() },
    });
    s = reducer(s, {
      type: 'fridge-set',
      item: { productId: 'milk', grams: 600, addedAt: new Date().toISOString() },
    });
    expect(s.fridge.filter((f) => f.productId === 'milk').length).toBe(1);
    expect(s.fridge.find((f) => f.productId === 'milk')?.grams).toBe(600);
  });

  test('fridge-grams меняет граммовку, 0 — удаляет', () => {
    let s = seedState();
    s = reducer(s, {
      type: 'fridge-set',
      item: { productId: 'milk', grams: 500, addedAt: new Date().toISOString() },
    });
    s = reducer(s, { type: 'fridge-grams', productId: 'milk', grams: 800 });
    expect(s.fridge.find((f) => f.productId === 'milk')?.grams).toBe(800);
    s = reducer(s, { type: 'fridge-grams', productId: 'milk', grams: 0 });
    expect(s.fridge.find((f) => f.productId === 'milk')).toBeUndefined();
  });

  test('fridge-remove удаляет конкретный товар', () => {
    let s = seedState();
    s = reducer(s, {
      type: 'fridge-set',
      item: { productId: 'milk', grams: 500, addedAt: new Date().toISOString() },
    });
    s = reducer(s, { type: 'fridge-remove', productId: 'milk' });
    expect(s.fridge.find((f) => f.productId === 'milk')).toBeUndefined();
  });

  test('applyFridgeToCart: вычитает имеющиеся граммы', () => {
    const cart: CartItem[] = [
      { productId: 'milk', grams: 1000 },
      { productId: 'oats', grams: 500 },
    ];
    const fridge: FridgeItem[] = [
      { productId: 'milk', grams: 200, addedAt: new Date().toISOString() },
    ];
    const result = applyFridgeToCart(cart, fridge);
    const milk = result.find((i) => i.productId === 'milk');
    const oats = result.find((i) => i.productId === 'oats');
    expect(milk?.grams).toBe(800); // 1000 - 200
    expect(oats?.grams).toBe(500); // нет в холодильнике
  });

  test('applyFridgeToCart: всё есть в холодильнике → не покупаем', () => {
    const cart: CartItem[] = [{ productId: 'milk', grams: 500 }];
    const fridge: FridgeItem[] = [
      { productId: 'milk', grams: 800, addedAt: new Date().toISOString() },
    ];
    const result = applyFridgeToCart(cart, fridge);
    expect(result.length).toBe(0); // всё есть — не покупаем
  });

  test('fridgeAvailableForCart: возвращает сколько есть для каждого товара', () => {
    const cart: CartItem[] = [
      { productId: 'milk', grams: 1000 },
      { productId: 'oats', grams: 500 },
    ];
    const fridge: FridgeItem[] = [
      { productId: 'milk', grams: 200, addedAt: new Date().toISOString() },
    ];
    const result = fridgeAvailableForCart(cart, fridge);
    const milk = result.find((r) => r.productId === 'milk');
    expect(milk?.available).toBe(200);
    expect(result.find((r) => r.productId === 'oats')).toBeUndefined(); // нет в холодильнике
  });

  test('cart-cooked вычитает из холодильника', () => {
    let s = seedState();
    s = {
      ...s,
      cart: [{ productId: 'milk', grams: 1000 }, { productId: 'oats', grams: 500 }],
      fridge: [{ productId: 'milk', grams: 800, addedAt: new Date().toISOString() }],
    };
    s = reducer(s, {
      type: 'cart-cooked',
      items: [{ productId: 'milk', grams: 300 }],
    });
    const milk = s.fridge.find((f) => f.productId === 'milk');
    expect(milk?.grams).toBe(500); // 800 - 300
    expect(s.cart.find((c) => c.productId === 'milk')?.grams).toBe(700); // 1000 - 300
  });

  test('checkout добавляет купленные товары в холодильник', () => {
    let s = seedState();
    s = { ...s, cart: [{ productId: 'milk', grams: 1000 }], pantry: [], fridge: [] };
    const order = {
      id: 'S-9002', date: new Date().toISOString(), storeId: 'lenta',
      items: [{ productId: 'milk', grams: 1000 }],
      itemsTotal: 100, delivery: 0, pointsSpent: 0, paid: 100,
      method: 'sbp' as const, cashback: 4, pointsEarned: 2,
      slot: '19:00–21:00', status: 'Собирается', demo: true,
    };
    s = reducer(s, { type: 'checkout', order });
    expect(s.fridge.find((f) => f.productId === 'milk')?.grams).toBe(1000);
    // Корзина пуста (купленные товары удаляются)
    expect(s.cart.length).toBe(0);
  });
});

describe('week-history — архив недель', () => {
  test('weekhistory-save добавляет в архив', () => {
    let s = seedState();
    const item: WeekHistoryItem = {
      id: 'h1', weekStart: '2026-12-01', savedAt: new Date().toISOString(),
      seed: 7, swaps: {}, planMode: 'shared',
      summary: { planKcal: 14000, eatenKcal: 12000, pct: 86, mealsMarked: 12, mealsTotal: 28 },
      memberNames: ['Аня', 'Дима'],
    };
    s = reducer(s, { type: 'weekhistory-save', week: item });
    expect(s.weekHistory.length).toBe(1);
    expect(s.weekHistory[0].id).toBe('h1');
    expect(s.weekHistory[0].summary.pct).toBe(86);
  });

  test('weekhistory-remove удаляет по id', () => {
    let s = seedState();
    const item: WeekHistoryItem = {
      id: 'h1', weekStart: '2026-12-01', savedAt: new Date().toISOString(),
      seed: 7, swaps: {}, planMode: 'shared',
      summary: { planKcal: 14000, eatenKcal: 12000, pct: 86, mealsMarked: 12, mealsTotal: 28 },
      memberNames: ['Аня'],
    };
    s = reducer(s, { type: 'weekhistory-save', week: item });
    s = reducer(s, { type: 'weekhistory-remove', id: 'h1' });
    expect(s.weekHistory.length).toBe(0);
  });

  test('weekhistory-apply устанавливает seed/swaps/planMode', () => {
    let s = seedState();
    const item: WeekHistoryItem = {
      id: 'h1', weekStart: '2026-12-01', savedAt: new Date().toISOString(),
      seed: 42, swaps: { '0:breakfast:m1': 'oat-banana' }, planMode: 'personal',
      summary: { planKcal: 14000, eatenKcal: 12000, pct: 86, mealsMarked: 12, mealsTotal: 28 },
      memberNames: ['Аня'],
    };
    s = reducer(s, { type: 'weekhistory-save', week: item });
    s = reducer(s, { type: 'weekhistory-apply', id: 'h1' });
    expect(s.weekSeed).toBe(42);
    expect(s.planMode).toBe('personal');
    expect(s.swaps['0:breakfast:m1']).toBe('oat-banana');
  });

  test('buildWeekHistorySummary: пустые eaten → съедено 0', () => {
    const s = seedState();
    const sum = buildWeekHistorySummary(s.members, s.weekSeed, s.swaps, s.planMode, {});
    expect(sum.planKcal).toBeGreaterThan(0);
    expect(sum.eatenKcal).toBe(0);
    expect(sum.pct).toBe(0);
  });

  test('weekStartISO: дата Пн этой недели', () => {
    const iso = weekStartISO(new Date('2026-12-02T12:00:00Z')); // среда
    // Понедельник — 2026-11-30
    expect(iso).toBe('2026-11-30');
  });
});

describe('autosync и notifications', () => {
  test('autosync-set включает автосохранение только с кодом семьи', () => {
    let s = seedState();
    // Без familyCode → не включается
    s = reducer(s, { type: 'autosync-set', on: true });
    expect(s.autoSync).toBe(false);
    s = reducer(s, { type: 'family-code-set', code: 'SYTO-1234' });
    s = reducer(s, { type: 'autosync-set', on: true });
    expect(s.autoSync).toBe(true);
    s = reducer(s, { type: 'autosync-set', on: false });
    expect(s.autoSync).toBe(false);
  });

  test('family-unlink сбрасывает autoSync', () => {
    let s = seedState();
    s = reducer(s, { type: 'family-code-set', code: 'SYTO-1234' });
    s = reducer(s, { type: 'autosync-set', on: true });
    s = reducer(s, { type: 'family-unlink' });
    expect(s.familyCode).toBeUndefined();
    expect(s.autoSync).toBe(false);
  });

  test('notifications-set меняет настройки', () => {
    let s = seedState();
    s = reducer(s, { type: 'notifications-set', settings: { enabled: true } });
    expect(s.notifications.enabled).toBe(true);
    s = reducer(s, { type: 'notifications-set', settings: { cookReminder: false } });
    expect(s.notifications.cookReminder).toBe(false);
    s = reducer(s, { type: 'notifications-set', settings: { cookTime: '19:30' } });
    expect(s.notifications.cookTime).toBe('19:30');
  });
});

describe('order-step — статусы доставки', () => {
  test('order-step продвигает этапы', () => {
    let s = seedState();
    const baseOrder = s.orders[0];
    // Подменим deliverySteps на нашу схему
    s = {
      ...s,
      orders: [{
        ...baseOrder,
        slot: '19:00–21:00',
        deliverySteps: [
          { id: 'placed', label: 'Заказ принят', emoji: '📝', at: '2026-12-01T10:00:00Z', done: true },
          { id: 'prep', label: 'Собирается', emoji: '📦', done: false },
          { id: 'courier', label: 'Курьер в пути', emoji: '🛵', done: false },
          { id: 'delivered', label: 'Доставлен · 19:00–21:00', emoji: '✅', done: false },
        ],
      }],
    };
    // Продвигаем на 'prep'
    s = reducer(s, { type: 'order-step', orderId: s.orders[0].id, stepId: 'prep' });
    expect(s.orders[0].deliverySteps?.[0].done).toBe(true);
    expect(s.orders[0].deliverySteps?.[1].done).toBe(true);
    expect(s.orders[0].deliverySteps?.[2].done).toBe(false);
    expect(s.orders[0].status).toBe('Собирается');
    // Продвигаем на 'delivered'
    s = reducer(s, { type: 'order-step', orderId: s.orders[0].id, stepId: 'delivered' });
    expect(s.orders[0].deliverySteps?.every((st) => st.done)).toBe(true);
    expect(s.orders[0].status).toBe('Доставлен · 19:00–21:00');
  });

  test('order-step с неизвестным stepId — ничего не меняется', () => {
    let s = seedState();
    const order = s.orders[0];
    const before = JSON.stringify(order);
    s = reducer(s, { type: 'order-step', orderId: order.id, stepId: 'unknown-step' });
    expect(JSON.stringify(s.orders.find((o) => o.id === order.id))).toBe(before);
  });
});

describe('week-load — прямая установка недели (из расшаренной ссылки)', () => {
  test('week-load устанавливает seed, swaps и режим', () => {
    let s = seedState();
    s = reducer(s, {
      type: 'week-load',
      seed: 99,
      swaps: { '0:breakfast:m1': 'oat-banana' },
      planMode: 'personal',
    });
    expect(s.weekSeed).toBe(99);
    expect(s.swaps['0:breakfast:m1']).toBe('oat-banana');
    expect(s.planMode).toBe('personal');
  });

  test('week-load с неизвестным режимом → shared', () => {
    let s = seedState();
    s = reducer(s, {
      type: 'week-load',
      seed: 99,
      swaps: {},
      planMode: 'invalid' as any,
    });
    expect(s.planMode).toBe('shared');
  });
});
