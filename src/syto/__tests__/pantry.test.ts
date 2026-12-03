import { test, expect, describe } from 'bun:test';
import { reducer, seedState } from '../state/store';
import { activeCartItems, cookDeduction, aggregateCart, buildWeek } from '../lib/nutrition';
import { cartTotal } from '../data/products';
import type { CartItem } from '../lib/types';
import { PRODUCTS } from '../data/products';

/** «Что в холодильнике»: pantry исключает товары из покупки, но оставляет в списке. */
describe('pantry — есть дома', () => {
  test('activeCartItems убирает только отмеченные товары', () => {
    const items: CartItem[] = [
      { productId: 'milk', grams: 1000 },
      { productId: 'oats', grams: 500 },
      { productId: 'eggs', grams: 550 },
    ];
    const active = activeCartItems(items, ['milk']);
    expect(active.map((i) => i.productId)).toEqual(['oats', 'eggs']);
    expect(activeCartItems(items, ['milk', 'oats', 'eggs'])).toEqual([]);
  });

  test('pantry-toggle добавляет и снимает отметку', () => {
    let s = seedState();
    s = { ...s, cart: [{ productId: 'milk', grams: 1000 }, { productId: 'oats', grams: 500 }] };
    s = reducer(s, { type: 'pantry-toggle', productId: 'milk' });
    expect(s.pantry).toEqual(['milk']);
    s = reducer(s, { type: 'pantry-toggle', productId: 'milk' });
    expect(s.pantry).toEqual([]);
  });

  test('checkout оставляет в корзине только «есть дома», купленные удаляются', () => {
    let s = seedState();
    const items: CartItem[] = [
      { productId: 'milk', grams: 1000 },
      { productId: 'oats', grams: 500 },
    ];
    s = { ...s, cart: items, pantry: ['oats'] };
    const order = {
      id: 'S-9001', date: new Date().toISOString(), storeId: 'lenta',
      items: [{ productId: 'milk', grams: 1000 }],
      itemsTotal: 100, delivery: 0, pointsSpent: 0, paid: 100,
      method: 'sbp' as const, cashback: 4, pointsEarned: 2,
      slot: '19:00–21:00', status: 'Собирается', demo: true,
    };
    const next = reducer(s, { type: 'checkout', order });
    expect(next.cart.map((i) => i.productId)).toEqual(['oats']);
    // заказ содержит только купленное
    expect(s.cart.length).toBe(2);
  });

  test('pantry-clear снимает все отметки', () => {
    let s = seedState();
    s = { ...s, pantry: ['milk', 'oats'] };
    s = reducer(s, { type: 'pantry-clear' });
    expect(s.pantry).toEqual([]);
  });
});

/** Петля «план → готовка → корзина»: cart-cooked вычитает продукты. */
describe('cart-cooked — приготовили', () => {
  test('вычитает граммы и удаляет товар, когда осталось < 50 г', () => {
    let s = seedState();
    s = { ...s, cart: [{ productId: 'milk', grams: 400 }, { productId: 'chicken', grams: 1200 }] };
    const next = reducer(s, { type: 'cart-cooked', items: [{ productId: 'milk', grams: 400 }, { productId: 'chicken', grams: 300 }] });
    const milk = next.cart.find((i) => i.productId === 'milk');
    const chicken = next.cart.find((i) => i.productId === 'chicken');
    expect(milk).toBeUndefined(); // 0 г < 50 — удалён
    expect(chicken?.grams).toBe(900);
  });

  test('cookDeduction по запланированным порциям из недели', () => {
    const members = seedState().members;
    const week = buildWeek(members, 7, {}, 'shared');
    const cart = aggregateCart(week);
    expect(cart.length).toBeGreaterThan(0);
    // берём сегодня, первый непустой слот — у каждого есть блюдо
    const day = 0;
    const meal = week[day].find((m) => !m.empty);
    expect(meal).toBeDefined();
    const recipeId = Object.values(meal!.byMember).find(Boolean)! as string;
    const deduction = cookDeduction(recipeId, week, day, meal!.slot);
    expect(deduction.length).toBeGreaterThan(0);
    for (const d of deduction) {
      expect(d.grams).toBeGreaterThan(0);
      expect(d.grams % 50).toBe(0);
      // продукт существует в каталоге
      expect(PRODUCTS.some((p) => p.id === d.productId)).toBe(true);
    }
  });

  test('cookDeduction для незапланированного слота — пусто', () => {
    const week = buildWeek(seedState().members, 7, {}, 'shared');
    expect(cookDeduction('oat-banana', week, 3, 'snack')).toEqual([]);
  });

  test('cartTotal считает только активные товары', () => {
    const items: CartItem[] = [{ productId: 'milk', grams: 1000 }, { productId: 'oats', grams: 1000 }];
    const full = cartTotal(items, 'lenta', 'moscow');
    const withoutMilk = cartTotal(activeCartItems(items, ['milk']), 'lenta', 'moscow');
    expect(withoutMilk).toBeLessThan(full);
    expect(withoutMilk).toBeGreaterThan(0);
  });
});
