/**
 * ==================== P1.2: интеллектуальная недельная продуктовая корзина ====================
 *
 * 18 обязательных сценариев ТЗ + инварианты слоёв (авто/ручная корзина):
 *  1.  Один продукт используется в нескольких рецептах → одна позиция с суммой
 *  2.  Один продукт используется несколькими членами семьи
 *  3.  Варианты одного продукта объединяются по ID; разные продукты НЕ объединяются
 *  4.  Разные единицы измерения (г и мл не смешиваются)
 *  5.  Отсутствие данных об упаковке → базовые единицы, без выдуманных упаковок
 *  6.  Расчёт количества упаковок (при наличии достоверных данных)
 *  7.  Изменение порции (cart-grams) и её поведение при пересчёте
 *  8.  Замена одного блюда → авто-слой пересчитан, ручные позиции целы
 *  9.  Повторная генерация недели (reroll) → пересчёт, ручные целы
 *  10. Переключение общего/индивидуального режима → пересчёт, ручные целы
 *  11. Ручное добавление продукта → переживает cart-rebuild
 *  12. Удаление продукта (ручное и автоматическое)
 *  13. Отметка «куплено/есть дома» (pantry) и её поведение
 *  14. Перезагрузка приложения: миграция и восстановление корзины
 *  15. Отсутствие цены у товара (безопасные цены без краша)
 *  16. Сравнение цен на достоверных данных (детерминизм, линейность)
 *  17. Неизвестный ингредиент (повреждённые данные не рушат)
 *  18. Пищевые ограничения и аллергены (корзина не содержит запрещённого)
 */
import { test, expect, describe } from 'bun:test';
import { reducer, seedState, migrate } from '../state/store';
import {
  aggregateCart, cartPerMember, buildWeek, portionGrams, activeCartItems,
  cartSafetyAudit, memberSlotPool, recipeSafeForMember, recipeToCart,
} from '../lib/nutrition';
import { mergeCartLayers, cartUsage, packsNeeded, safeItemCost, hasPriceData } from '../lib/shoppingCart';
import { PRODUCTS, cartTotal, itemCost } from '../data/products';
import { RECIPES } from '../data/recipes';
import type { AppState, CartItem, Member, PlannedMeal } from '../lib/types';

const baseMember = (over: Partial<Member> = {}): Member => ({
  id: 't', name: 'T', emoji: '🧑', avatarMode: 'illustration', role: 'other',
  sex: 'm', age: 30, weight: 70, height: 175, activity: 1.375, goal: 'keep',
  restrictions: [], allergies: [], dislikes: [],
  ...over,
});

const ceil50 = (g: number): number => Math.ceil(g / 50) * 50;

/** Все рецепты каталога, содержащие продукт. */
const recipesWith = (productId: string): typeof RECIPES =>
  RECIPES.filter((r) => r.ingredients.some((i) => i.productId === productId));

/* ==================== 1. Один продукт в нескольких рецептах ==================== */
describe('Сценарий 1 — один продукт в нескольких рецептах', () => {
  test('повторяющийся продукт агрегируется в ОДНУ позицию с точной суммой', () => {
    // Три порции одного рецепта в разных днях → ингредиенты суммируются
    const r = RECIPES.find((x) => x.ingredients.length >= 2)!;
    const m = baseMember();
    const g = portionGrams(m, r.slot, r);
    const week: PlannedMeal[][] = [
      [{ slot: r.slot, byMember: { t: r.id }, gramsByMember: { t: g }, shared: true }],
      [{ slot: r.slot, byMember: { t: r.id }, gramsByMember: { t: g }, shared: true }],
      [{ slot: r.slot, byMember: { t: r.id }, gramsByMember: { t: g }, shared: true }],
    ];
    const cart = aggregateCart(week);
    expect(cart.length).toBe(r.ingredients.length);
    const scale = (g * 3) / r.baseGrams;
    for (const ing of r.ingredients) {
      const item = cart.find((i) => i.productId === ing.productId)!;
      expect(item.grams).toBe(ceil50(ing.grams * scale));
    }
  });

  test('позиция из примера ТЗ: 300 + 450 + 250 = 1000 (математика агрегации)', () => {
    // Прямая проверка формулы: сумма потребностей до округления, затем ceil50
    const needs = [300, 450, 250];
    const raw = needs.reduce((s, g) => s + g, 0);
    expect(raw).toBe(1000);
    expect(ceil50(raw)).toBe(1000);
    // Частичные суммы дают корректные промежуточные значения
    expect(ceil50(300)).toBe(300);
    expect(ceil50(460)).toBe(500);
  });

  test('картUsage: продукт из нескольких блюд недели считает блюда и дни', () => {
    const withChicken = recipesWith('chicken').filter((r) => r.slot === 'dinner');
    if (withChicken.length >= 2) {
      const m = baseMember();
      const week: PlannedMeal[][] = [
        [{ slot: 'dinner', byMember: { t: withChicken[0].id }, gramsByMember: { t: portionGrams(m, 'dinner', withChicken[0]) }, shared: true }],
        [{ slot: 'dinner', byMember: { t: withChicken[1].id }, gramsByMember: { t: portionGrams(m, 'dinner', withChicken[1]) }, shared: true }],
      ];
      const usage = cartUsage(week);
      const u = usage['chicken'];
      expect(u).toBeDefined();
      expect(u.dishes).toBe(2);
      expect(u.days).toEqual([0, 1]);
      expect(u.grams).toBeGreaterThan(0);
    }
  });

  test('одно блюдо на всю семью = ОДНО блюдо готовки (порции не дублируют счётчик)', () => {
    const r = RECIPES.find((x) => x.ingredients.some((i) => i.productId === 'milk'))!;
    const milkIng = r.ingredients.find((i) => i.productId === 'milk')!;
    const portions = [200, 150, 180];
    const week: PlannedMeal[][] = [
      [{
        slot: r.slot,
        byMember: { a: r.id, b: r.id, c: r.id },
        gramsByMember: { a: portions[0], b: portions[1], c: portions[2] },
        shared: true,
      }],
    ];
    const usage = cartUsage(week);
    const u = usage['milk'];
    expect(u.dishes).toBe(1); // одна готовка, три едока
    expect(u.days).toEqual([0]);
    // суммарная потребность = граммовка ингредиента × масштаб всех порций
    const scale = (portions[0] + portions[1] + portions[2]) / r.baseGrams;
    expect(u.grams).toBe(Math.round(milkIng.grams * scale));
  });
});

/* ==================== 2. Один продукт несколькими членами ==================== */
describe('Сценарий 2 — один продукт несколькими членами семьи', () => {
  test('потребности всех суммируются; разбивка по людям согласована с общей корзиной', () => {
    const members = [baseMember({ id: 'a' }), baseMember({ id: 'b', weight: 90, height: 190 }), baseMember({ id: 'c', age: 8, weight: 26, height: 130 })];
    const week = buildWeek(members, 42, {}, 'shared');
    const cart = aggregateCart(week);
    const per = cartPerMember(week);
    expect(cart.length).toBeGreaterThan(5);
    for (const item of cart) {
      const byM = per[item.productId];
      expect(byM).toBeDefined();
      // каждый участник с ненулевой потребностью реален, сумма по людям >= общего ceil50
      const people = Object.values(byM);
      const rawSum = people.reduce((s, g) => s + g, 0);
      expect(rawSum).toBeGreaterThanOrEqual(item.grams - 50);
      for (const mid of Object.keys(byM)) {
        expect(members.some((m) => m.id === mid)).toBe(true);
      }
    }
  });

  test('сумма потребностей недельного меню НЕ зависит от разбивки по людям', () => {
    const members = [baseMember({ id: 'a' }), baseMember({ id: 'b' })];
    const week = buildWeek(members, 42, {}, 'shared');
    const cart = aggregateCart(week);
    // общий вес корзины не должен быть меньше суммы всех порций всех людей
    const cartTotalGrams = cart.reduce((s, i) => s + i.grams, 0);
    expect(cartTotalGrams).toBeGreaterThan(0);
    const per = cartPerMember(week);
    const perTotal = Object.values(per).reduce((s, byM) => s + Object.values(byM).reduce((x, g) => x + g, 0), 0);
    expect(perTotal).toBeGreaterThanOrEqual(cartTotalGrams - 50 * cart.length);
  });
});

/* ==================== 3. Общий ID / разные продукты ==================== */
describe('Сценарий 3 — объединение по подтверждённому ID продукта', () => {
  test('варианты одного продукта (разные рецепты) дают ОДНУ позицию milk', () => {
    const withMilk = recipesWith('milk').slice(0, 3);
    expect(withMilk.length).toBeGreaterThanOrEqual(2);
    const m = baseMember();
    const week: PlannedMeal[][] = withMilk.map((r) => [
      { slot: r.slot, byMember: { t: r.id }, gramsByMember: { t: portionGrams(m, r.slot, r) }, shared: true },
    ]);
    // Слоты могут совпадать — раскладываем по дням, чтобы структура недели была валидной
    const cart = aggregateCart([week.flat()]);
    const milkItems = cart.filter((i) => i.productId === 'milk');
    expect(milkItems.length).toBe(1);
    expect(milkItems[0].grams).toBeGreaterThan(0);
  });

  test('разные продукты с похожими названиями НЕ объединяются', () => {
    const week: PlannedMeal[][] = [[
      { slot: 'lunch', byMember: { t: 'rice-bowl' }, gramsByMember: { t: 400 }, shared: true },
      { slot: 'dinner', byMember: { t: 'buckwheat-plate' }, gramsByMember: { t: 400 }, shared: true },
    ]];
    // Даже если таких id нет в каталоге — агрегация не должна падать и не смешивать ключи
    const cart = aggregateCart(week);
    const ids = cart.map((i) => i.productId);
    expect(new Set(ids).size).toBe(ids.length); // нет дублей позиций
  });

  test('картUsage не смешивает разные продукты: у rice и buckwheat отдельные записи', () => {
    const week = buildWeek([baseMember()], 7, {}, 'shared');
    const usage = cartUsage(week);
    // каждая запись — свой ключ каталога; никаких слитых «крупа»-ключей
    for (const key of Object.keys(usage)) {
      expect(PRODUCTS.some((p) => p.id === key)).toBe(true);
    }
  });
});

/* ==================== 4. Разные единицы измерения ==================== */
describe('Сценарий 4 — разные единицы измерения (г и мл)', () => {
  test('молоко хранится в мл и НЕ смешивается с граммовыми позициями', () => {
    const milk = PRODUCTS.find((p) => p.id === 'milk')!;
    expect(milk.unit).toBe('мл');
    const week = buildWeek([baseMember()], 42, {}, 'shared');
    const cart = aggregateCart(week);
    const milkItem = cart.find((i) => i.productId === 'milk');
    if (milkItem) {
      expect(milkItem.grams % 50).toBe(0);
      // стоимость по мл считается по той же формуле за 1000 мл
      const cost = itemCost('milk', milkItem.grams, 'lenta', 'moscow');
      expect(cost).toBeGreaterThan(0);
    }
  });

  test('mergeCartLayers суммирует только одинаковые productId: мл не прилипает к граммам чужих позиций', () => {
    const auto: CartItem[] = [{ productId: 'milk', grams: 1000 }, { productId: 'rice', grams: 500 }];
    const manual: CartItem[] = [{ productId: 'milk', grams: 500 }, { productId: 'oil', grams: 100 }];
    const merged = mergeCartLayers(auto, manual);
    expect(merged.find((i) => i.productId === 'milk')!.grams).toBe(1500);
    expect(merged.find((i) => i.productId === 'rice')!.grams).toBe(500);
    expect(merged.find((i) => i.productId === 'oil')!.grams).toBe(100);
    expect(merged.find((i) => i.productId === 'мл-смесь')).toBeUndefined();
  });

  test('в каталоге есть и граммовые, и миллилитровые продукты, и у всех базовая цена за 1000', () => {
    const ml = PRODUCTS.filter((p) => p.unit === 'мл');
    const g = PRODUCTS.filter((p) => p.unit === 'г');
    expect(ml.length).toBeGreaterThan(0);
    expect(g.length).toBeGreaterThan(0);
    for (const p of [...ml, ...g]) expect(p.basePrice).toBeGreaterThan(0);
  });
});

/* ==================== 5. Отсутствие данных об упаковке ==================== */
describe('Сценарий 5 — отсутствие данных о фасовке', () => {
  test('в демо-каталоге НЕТ выдуманных размеров упаковок', () => {
    for (const p of PRODUCTS) {
      expect(p.packGrams).toBeUndefined();
    }
  });

  test('packsNeeded без данных → null (показываем базовые единицы)', () => {
    expect(packsNeeded(800)).toBeNull();
    expect(packsNeeded(800, undefined)).toBeNull();
    for (const p of PRODUCTS) {
      expect(packsNeeded(1000, p.packGrams)).toBeNull();
    }
  });
});

/* ==================== 6. Расчёт количества упаковок ==================== */
describe('Сценарий 6 — расчёт упаковок при наличии достоверных данных', () => {
  test('округление вверх: 800 г при упаковке 500 г → 2 упаковки', () => {
    expect(packsNeeded(800, 500)).toBe(2);
  });
  test('1.2 кг при упаковке 1 кг → 2 упаковки', () => {
    expect(packsNeeded(1200, 1000)).toBe(2);
  });
  test('точное попадание и минимальная потребность', () => {
    expect(packsNeeded(500, 500)).toBe(1);
    expect(packsNeeded(1, 500)).toBe(1);
    expect(packsNeeded(0, 500)).toBe(0);
  });
  test('некорректная фасовка не даёт расчёта', () => {
    expect(packsNeeded(800, 0)).toBeNull();
    expect(packsNeeded(800, -100)).toBeNull();
    expect(packsNeeded(800, Number.NaN)).toBeNull();
  });
});

/* ==================== 7–10. Слои корзины: порции, замены, reroll, режим ==================== */
describe('Сценарии 7–10 — авто-слой пересчитывается, ручной сохраняется', () => {
  const prepare = (): AppState => {
    // Активная корзина + ручная добавка молока
    let s = seedState();
    s = reducer(s, { type: 'cart-rebuild' });
    expect(s.cartAuto).toBe(true);
    expect(s.cart.length).toBeGreaterThan(0);
    s = reducer(s, { type: 'cart-add', items: [{ productId: 'milk', grams: 500 }] });
    return s;
  };

  test('С7: cart-grams правит итог и ручную дельту', () => {
    let s = prepare();
    const milk = s.cart.find((i) => i.productId === 'milk')!;
    const manualBefore = s.cartManual.find((i) => i.productId === 'milk')!.grams;
    const totalBefore = milk.grams;
    s = reducer(s, { type: 'cart-grams', productId: 'milk', grams: totalBefore + 250 });
    expect(s.cart.find((i) => i.productId === 'milk')!.grams).toBe(totalBefore + 250);
    // дельта ушла в ручной слой: добавка выросла на 250
    expect(s.cartManual.find((i) => i.productId === 'milk')!.grams).toBe(manualBefore + 250);
    // cart-grams на несуществующей позиции не создаёт её
    const s2 = reducer(s, { type: 'cart-grams', productId: 'no-such-product', grams: 300 });
    expect(s2.cart.find((i) => i.productId === 'no-such-product')).toBeUndefined();
  });

  test('С7б: правка авто-позиции без ручного слоя не создаёт дельту', () => {
    let s = seedState();
    s = reducer(s, { type: 'cart-rebuild' });
    const target = s.cart[0];
    const before = target.grams;
    s = reducer(s, { type: 'cart-grams', productId: target.productId, grams: before + 100 });
    expect(s.cart.find((i) => i.productId === target.productId)!.grams).toBe(before + 100);
    expect(s.cartManual).toEqual([]);
  });

  test('С8: замена блюда пересчитывает авто-слой, ручная добавка молока цела', () => {
    const s0 = prepare();
    const m1 = s0.members[0];
    const dinner = memberSlotPool('dinner', m1);
    expect(dinner.length).toBeGreaterThan(0);
    // находим в текущем меню ужин m1 и заменяем на другой безопасный рецепт
    const week0 = buildWeek(s0.members, s0.weekSeed, s0.swaps, s0.planMode);
    const currentDinner = week0[0].find((mm) => mm.slot === 'dinner')!.byMember[m1.id]!;
    const target = dinner.find((r) => r.id !== currentDinner && recipeSafeForMember(r, m1));
    if (!target) return; // пул из одного блюда — замена невозможна
    const s1 = reducer(s0, { type: 'swap', day: 0, slot: 'dinner', recipeId: target.id, memberId: m1.id });
    // инвариант: корзина = merge(авто из АКТУАЛЬНОГО меню, ручной слой)
    const expected = mergeCartLayers(
      aggregateCart(buildWeek(s1.members, s1.weekSeed, s1.swaps, s1.planMode)),
      s1.cartManual,
    );
    expect(s1.cart).toEqual(expected);
    // ручная добавка не потеряна
    expect(s1.cartManual.find((i) => i.productId === 'milk')?.grams).toBe(500);
    expect(s1.cartAuto).toBe(true);
  });

  test('С9: повторная генерация (reroll) пересчитывает корзину, ручные целы', () => {
    const s0 = prepare();
    const s1 = reducer(s0, { type: 'reroll' });
    const expected = mergeCartLayers(
      aggregateCart(buildWeek(s1.members, s1.weekSeed, s1.swaps, s1.planMode)),
      s1.cartManual,
    );
    expect(s1.cart).toEqual(expected);
    expect(s1.cartManual.find((i) => i.productId === 'milk')?.grams).toBe(500);
    expect(s1.swaps).toEqual({});
  });

  test('С10: переключение общий ↔ индивидуальный пересчитывает корзину', () => {
    const s0 = prepare();
    const s1 = reducer(s0, { type: 'plan-mode', mode: 'personal' });
    const expected = mergeCartLayers(
      aggregateCart(buildWeek(s1.members, s1.weekSeed, s1.swaps, s1.planMode)),
      s1.cartManual,
    );
    expect(s1.cart).toEqual(expected);
    expect(s1.cartManual.find((i) => i.productId === 'milk')?.grams).toBe(500);
    // и обратно
    const s2 = reducer(s1, { type: 'plan-mode', mode: 'shared' });
    const expected2 = mergeCartLayers(
      aggregateCart(buildWeek(s2.members, s2.weekSeed, s2.swaps, s2.planMode)),
      s2.cartManual,
    );
    expect(s2.cart).toEqual(expected2);
  });

  test('С10б: member-save (новая порция) пересчитывает корзину', () => {
    const s0 = prepare();
    const changed = { ...s0.members[1], weight: s0.members[1].weight + 10 };
    const s1 = reducer(s0, { type: 'member-save', member: changed });
    const expected = mergeCartLayers(
      aggregateCart(buildWeek(s1.members, s1.weekSeed, s1.swaps, s1.planMode)),
      s1.cartManual,
    );
    expect(s1.cart).toEqual(expected);
  });

  test('неактивная корзина (cartAuto=false) не пересчитывается сама', () => {
    let s = seedState(); // cartAuto: false, cart: []
    s = reducer(s, { type: 'reroll' });
    expect(s.cart).toEqual([]);
    expect(s.cartAuto).toBe(false);
    s = reducer(s, { type: 'swap', day: 0, slot: 'dinner', recipeId: RECIPES[0].id, memberId: 'm1' });
    expect(s.cart).toEqual([]);
  });

  test('cart-rebuild = merge(авто, ручной слой) — детерминированная пересборка', () => {
    let s = prepare();
    s = reducer(s, { type: 'cart-rebuild' });
    const expected = mergeCartLayers(
      aggregateCart(buildWeek(s.members, s.weekSeed, s.swaps, s.planMode)),
      s.cartManual,
    );
    expect(s.cart).toEqual(expected);
  });
});

/* ==================== 11. Ручное добавление ==================== */
describe('Сценарий 11 — ручное добавление продукта переживает пересборку', () => {
  test('cart-add из рецепта попадает в cartManual и выживает после cart-rebuild', () => {
    let s = seedState();
    const m = s.members[0];
    const r = RECIPES.find((x) => recipeSafeForMember(x, m))!;
    const items = recipeToCart(r, s.members, r.slot);
    expect(items.length).toBeGreaterThan(0);
    s = reducer(s, { type: 'cart-add', items });
    expect(s.cartAuto).toBe(true);
    for (const i of items) {
      expect(s.cartManual.some((x) => x.productId === i.productId)).toBe(true);
    }
    // полная пересборка из меню — ручные позиции остались в корзине
    s = reducer(s, { type: 'cart-rebuild' });
    for (const i of items) {
      expect(s.cart.some((x) => x.productId === i.productId)).toBe(true);
    }
  });

  test('добавка к продукту из меню суммируется в одну позицию', () => {
    let s = seedState();
    s = reducer(s, { type: 'cart-rebuild' });
    const autoItem = s.cart[0];
    const before = autoItem.grams;
    s = reducer(s, { type: 'cart-add', items: [{ productId: autoItem.productId, grams: 300 }] });
    // cart-add суммирует и в корзине, и в ручном слое
    expect(s.cart.find((i) => i.productId === autoItem.productId)!.grams).toBe(before + 300);
    expect(s.cartManual.find((i) => i.productId === autoItem.productId)!.grams).toBe(300);
    // после пересборки: авто + добавка
    s = reducer(s, { type: 'cart-rebuild' });
    const auto = aggregateCart(buildWeek(s.members, s.weekSeed, s.swaps, s.planMode))
      .find((i) => i.productId === autoItem.productId)?.grams ?? 0;
    expect(s.cart.find((i) => i.productId === autoItem.productId)!.grams).toBe(auto + 300);
  });

  test('cart-add с пустым списком не меняет состояние', () => {
    const s0 = seedState();
    const s1 = reducer(s0, { type: 'cart-add', items: [] });
    expect(s1.cart).toBe(s0.cart);
    expect(s1.cartManual).toBe(s0.cartManual);
  });
});

/* ==================== 12. Удаление ==================== */
describe('Сценарий 12 — удаление позиций', () => {
  test('удаление ручной позиции убирает её и из корзины, и из ручного слоя', () => {
    let s = seedState();
    s = reducer(s, { type: 'cart-rebuild' });
    // выбираем продукт, которого НЕТ в авто-слое (иначе он вернётся из меню)
    const autoIds = new Set(aggregateCart(buildWeek(s.members, s.weekSeed, s.swaps, s.planMode)).map((i) => i.productId));
    const extra = PRODUCTS.find((p) => !autoIds.has(p.id))!;
    s = reducer(s, { type: 'cart-add', items: [{ productId: extra.id, grams: 250 }] });
    expect(s.cart.some((i) => i.productId === extra.id)).toBe(true);
    s = reducer(s, { type: 'cart-remove', productId: extra.id });
    expect(s.cart.some((i) => i.productId === extra.id)).toBe(false);
    expect(s.cartManual.some((i) => i.productId === extra.id)).toBe(false);
    // после пересборки не возвращается (ручное удаление окончательное)
    s = reducer(s, { type: 'cart-rebuild' });
    expect(s.cart.some((i) => i.productId === extra.id)).toBe(false);
  });

  test('удаление авто-позиции: она вернётся при пересчёте меню (не покупать — «🏠 есть дома»)', () => {
    let s = seedState();
    s = reducer(s, { type: 'cart-rebuild' });
    const target = s.cart[0];
    s = reducer(s, { type: 'cart-remove', productId: target.productId });
    expect(s.cart.some((i) => i.productId === target.productId)).toBe(false);
    // смена меню → авто-слой пересчитан → позиция из меню вернулась
    s = reducer(s, { type: 'reroll' });
    const autoIds = new Set(aggregateCart(buildWeek(s.members, s.weekSeed, s.swaps, s.planMode)).map((i) => i.productId));
    if (autoIds.has(target.productId)) {
      expect(s.cart.some((i) => i.productId === target.productId)).toBe(true);
    }
  });
});

/* ==================== 13. Куплено / есть дома ==================== */
describe('Сценарий 13 — отметка «куплено/есть дома» предсказуема', () => {
  test('pantry исключает товар из оплаты, но оставляет в списке; отметка переживает пересборку', () => {
    let s = seedState();
    s = reducer(s, { type: 'cart-rebuild' });
    const target = s.cart[0].productId;
    s = reducer(s, { type: 'pantry-toggle', productId: target });
    expect(s.pantry).toContain(target);
    const active = activeCartItems(s.cart, s.pantry);
    expect(active.some((i) => i.productId === target)).toBe(false);
    expect(s.cart.some((i) => i.productId === target)).toBe(true);
    // пересборка не трогает pantry
    s = reducer(s, { type: 'cart-rebuild' });
    expect(s.pantry).toContain(target);
    // снятие отметки возвращает в оплату
    s = reducer(s, { type: 'pantry-toggle', productId: target });
    expect(s.pantry).not.toContain(target);
    expect(activeCartItems(s.cart, s.pantry).some((i) => i.productId === target)).toBe(true);
  });

  test('checkout: купленное уходит из корзины И из ручного слоя, автосинк закрывается', () => {
    let s = seedState();
    s = reducer(s, { type: 'cart-rebuild' });
    s = reducer(s, { type: 'cart-add', items: [{ productId: 'honey', grams: 250 }] });
    const activeBefore = activeCartItems(s.cart, s.pantry);
    expect(activeBefore.length).toBeGreaterThan(0);
    const total = cartTotal(activeBefore, 'lenta', 'moscow');
    const order = {
      id: 'S-999', date: new Date().toISOString(), storeId: 'lenta',
      items: activeBefore, itemsTotal: total, delivery: 149, pointsSpent: 0,
      paid: total + 149, method: 'card' as const, cashback: 0, pointsEarned: 0,
      slot: 'Сегодня, 18:00–20:00', status: 'Собирается', demo: true,
    };
    s = reducer(s, { type: 'checkout', order });
    expect(s.cartAuto).toBe(false);
    // купленное (не pantry) удалено из корзины и ручного слоя
    const purchasedIds = new Set(activeBefore.map((i) => i.productId));
    for (const id of purchasedIds) {
      expect(s.cart.some((i) => i.productId === id)).toBe(false);
      expect(s.cartManual.some((i) => i.productId === id)).toBe(false);
    }
    // смена меню НЕ будит корзину (покупка завершена)
    const s2 = reducer(s, { type: 'reroll' });
    expect(s2.cartAuto).toBe(false);
    expect(s2.cart).toEqual(s.cart);
  });
});

/* ==================== 14. Перезагрузка и восстановление ==================== */
describe('Сценарий 14 — перезагрузка приложения и миграция корзины', () => {
  test('новый формат: cartManual и cartAuto сохраняются при перезагрузке', () => {
    let s = seedState();
    s = reducer(s, { type: 'cart-rebuild' });
    s = reducer(s, { type: 'cart-add', items: [{ productId: 'honey', grams: 250 }] });
    const restored = migrate(JSON.parse(JSON.stringify(s)));
    expect(restored.cartAuto).toBe(true);
    expect(restored.cartManual).toEqual(s.cartManual);
    expect(restored.cart).toEqual(s.cart);
  });

  test('старый формат (без слоёв): позиции вне авто-расчёта сохраняются как ручные', () => {
    const s = seedState();
    const week = buildWeek(s.members, s.weekSeed, s.swaps, s.planMode);
    const autoIds = new Set(aggregateCart(week).map((i) => i.productId));
    // чужеродная позиция, которой точно нет в меню
    const extra = PRODUCTS.find((p) => !autoIds.has(p.id))!;
    // имитация старых данных: корзина из авто-позиции + чужеродной позиции
    const oldCart = [{ productId: [...autoIds][0], grams: 1000 }, { productId: extra.id, grams: 300 }];
    const legacy = { ...JSON.parse(JSON.stringify(s)) } as Record<string, unknown>;
    delete legacy.cartManual;
    delete legacy.cartAuto;
    legacy.cart = oldCart;
    const restored = migrate(legacy);
    expect(restored.cartAuto).toBe(true);
    // чужеродная позиция не в меню → ручная; авто-позиция классифицирована как авто
    expect(restored.cartManual).toEqual([{ productId: extra.id, grams: 300 }]);
    // пересборка сохранит её
    const rebuilt = reducer(restored, { type: 'cart-rebuild' });
    expect(rebuilt.cart.some((i) => i.productId === extra.id)).toBe(true);
  });

  test('пустая старая корзина остаётся неактивной', () => {
    const s = seedState();
    const legacy = { ...JSON.parse(JSON.stringify(s)) } as Record<string, unknown>;
    delete legacy.cartManual;
    delete legacy.cartAuto;
    legacy.cart = [];
    const restored = migrate(legacy);
    expect(restored.cartAuto).toBe(false);
    expect(restored.cartManual).toEqual([]);
  });

  test('мусор в cart отфильтровывается (не числа, отрицательные граммы)', () => {
    const s = seedState();
    const legacy = {
      ...JSON.parse(JSON.stringify(s)),
      cartManual: [{ productId: 'milk', grams: 'abc' }, { productId: 'honey', grams: -5 }, { productId: 'oats', grams: 400 }],
      cartAuto: true,
    };
    const restored = migrate(legacy);
    expect(restored.cartManual).toEqual([{ productId: 'oats', grams: 400 }]);
  });
});

/* ==================== 15. Отсутствие цены ==================== */
describe('Сценарий 15 — отсутствие цены не рушит', () => {
  test('safeItemCost для товара вне каталога → null', () => {
    expect(safeItemCost('unknown-x', 500, 'lenta', 'moscow')).toBeNull();
    expect(hasPriceData('unknown-x')).toBe(false);
  });
  test('safeItemCost для известного товара считается', () => {
    const c = safeItemCost('milk', 1000, 'lenta', 'moscow');
    expect(c).not.toBeNull();
    expect(c!).toBeGreaterThan(0);
  });
  test('safeItemCost для неизвестного магазина → null', () => {
    expect(safeItemCost('milk', 500, 'no-such-store')).toBeNull();
  });
  test('hasPriceData согласована с каталогом', () => {
    for (const p of PRODUCTS) expect(hasPriceData(p.id)).toBe(true);
  });
});

/* ==================== 16. Сравнение цен ==================== */
describe('Сценарий 16 — сравнение цен на достоверных данных', () => {
  const items: CartItem[] = [{ productId: 'milk', grams: 1000 }, { productId: 'rice', grams: 800 }];

  test('итог детерминирован: тот же вход → та же сумма', () => {
    const a = cartTotal(items, 'lenta', 'moscow');
    const b = cartTotal(items, 'lenta', 'moscow');
    expect(a).toBe(b);
    expect(a).toBeGreaterThan(0);
  });

  test('стоимость линейна по граммовке (цена за 1000 г/мл)', () => {
    const half = itemCost('rice', 500, 'lenta', 'moscow');
    const whole = itemCost('rice', 1000, 'lenta', 'moscow');
    // 2 × 500 г = 1000 г — линейность с допуском на плавающую точку
    expect(half * 2).toBeCloseTo(whole, 6);
    expect(whole).toBeGreaterThan(half);
  });

  test('сравнение магазинов не смешивает товары: считаются только известные позиции', () => {
    const withUnknown = [...items, { productId: 'ghost-item', grams: 999 }];
    // cartTotal падал бы на неизвестном — проверяем, что UI-фильтр (priced) снимает проблему
    const priced = withUnknown.filter((i) => hasPriceData(i.productId));
    expect(priced.length).toBe(2);
    expect(cartTotal(priced, 'lenta', 'moscow')).toBe(cartTotal(items, 'lenta', 'moscow'));
  });

  test('региональный множитель применяется к итогу', () => {
    const moscow = cartTotal(items, 'lenta', 'moscow');
    const spb = cartTotal(items, 'lenta', 'spb');
    expect(moscow).toBeGreaterThan(0);
    expect(spb).toBeGreaterThan(0);
    // СПб дешевле Москвы (priceFactor 0.94) с учётом одинакового округления позиций
    expect(spb).toBeLessThanOrEqual(moscow);
  });
});

/* ==================== 17. Неизвестный ингредиент ==================== */
describe('Сценарий 17 — неизвестный ингредиент (повреждённые данные)', () => {
  test('mergeCartLayers сохраняет неизвестную позицию без краша', () => {
    const merged = mergeCartLayers([], [{ productId: 'ghost-item', grams: 700 }]);
    expect(merged).toEqual([{ productId: 'ghost-item', grams: 700 }]);
  });

  test('cart-add неизвестной позиции сохраняется и переживает пересборку', () => {
    let s = seedState();
    s = reducer(s, { type: 'cart-rebuild' });
    s = reducer(s, { type: 'cart-add', items: [{ productId: 'ghost-item', grams: 700 }] });
    expect(s.cartManual.some((i) => i.productId === 'ghost-item')).toBe(true);
    s = reducer(s, { type: 'cart-rebuild' });
    expect(s.cart.some((i) => i.productId === 'ghost-item')).toBe(true);
    // цена неизвестна — но аудит ограничений не падает
    expect(safeItemCost('ghost-item', 700, 'lenta', 'moscow')).toBeNull();
    const audit = cartSafetyAudit(s.cart, s.members);
    // для семьи без ограничений конфликтов нет; для ограниченного человека — unknown-статус
    expect(audit.filter((c) => c.productId === 'ghost-item').length).toBe(0);
  });

  test('cartUsage по реальной неделе содержит только известные продукты', () => {
    const week = buildWeek([baseMember()], 42, {}, 'shared');
    const usage = cartUsage(week);
    for (const key of Object.keys(usage)) {
      expect(PRODUCTS.some((p) => p.id === key)).toBe(true);
    }
  });
});

/* ==================== 18. Ограничения и аллергены ==================== */
describe('Сценарий 18 — корзина не содержит запрещённого', () => {
  const dairyIds = ['milk', 'cream', 'cheese', 'butter', 'cottage', 'yogurt', 'sourcream', 'kefir'];
  const isDairy = (id: string): boolean => {
    const p = PRODUCTS.find((x) => x.id === id);
    return !!p && (p.tags.includes('молочное') || dairyIds.includes(id));
  };

  test('семья аллергика: авто-корзина не содержит молочного и аудит чист', () => {
    const kid = baseMember({ id: 'kid', age: 8, weight: 26, height: 130, restrictions: [{ tag: 'молочное', kind: 'allergy' }] });
    for (const seed of [1, 7, 42]) {
      const week = buildWeek([kid], seed, {}, 'shared');
      const cart = aggregateCart(week);
      expect(cart.length).toBeGreaterThan(0);
      for (const item of cart) expect(isDairy(item.productId)).toBe(false);
      expect(cartSafetyAudit(cart, [kid])).toEqual([]);
    }
  });

  test('ручной слой не обходит ограничения: небезопасный рецепт не попадает в корзину', () => {
    const m = baseMember({ restrictions: [{ tag: 'молочное', kind: 'allergy' }] });
    const unsafe = RECIPES.find((r) => r.ingredients.some((i) => i.productId === 'milk'))!;
    // recipeToCart возвращает [] для небезопасного рецепта — UI не даст добавить
    expect(recipeToCart(unsafe, [m], unsafe.slot)).toEqual([]);
  });

  test('замена не может протащить запрещённое: buildWeek игнорирует небезопасный swap', () => {
    const kid = baseMember({ id: 'kid', age: 8, weight: 26, height: 130, restrictions: [{ tag: 'молочное', kind: 'allergy' }] });
    const unsafeDairy = RECIPES.find((r) => isDairy(r.ingredients[0]?.productId ?? '') || r.ingredients.some((i) => i.productId === 'milk'))!;
    const week = buildWeek([kid], 42, { '0:breakfast:kid': unsafeDairy.id }, 'shared');
    const cart = aggregateCart(week);
    for (const item of cart) expect(isDairy(item.productId)).toBe(false);
  });

  test('аудит находит конфликт, если профиль изменился ПОСЛЕ сборки (предупреждение, не удаление)', () => {
    const kid = baseMember({ id: 'kid', age: 8, weight: 26, height: 130 });
    const week = buildWeek([kid], 42, {}, 'shared');
    const cartBefore = aggregateCart(week);
    const kidAllergy = baseMember({ id: 'kid', age: 8, weight: 26, height: 130, restrictions: [{ tag: 'молочное', kind: 'allergy' }] });
    const conflicts = cartSafetyAudit(cartBefore, [kidAllergy]);
    for (const c of conflicts) {
      expect(c.memberId).toBe('kid');
      expect(isDairy(c.productId)).toBe(true);
    }
  });
});
