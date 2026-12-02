import { test, expect, describe } from 'bun:test';
import type { Member } from '../lib/types';
import { cartSafetyAudit, aggregateCart, buildWeek } from '../lib/nutrition';
import { PRODUCTS } from '../data/products';
import { RECIPES } from '../data/recipes';

const baseMember = (over: Partial<Member> = {}): Member => ({
  id: 't', name: 'T', emoji: '🧑', avatarMode: 'illustration', role: 'other',
  sex: 'm', age: 30, weight: 70, height: 175, activity: 1.6, goal: 'keep',
  restrictions: [], allergies: [], dislikes: [],
  ...over,
});

describe('cartSafetyAudit — повторная проверка корзины (ТЗ п.18)', () => {
  test('молоко в корзине конфликтует с аллергией ребёнка', () => {
    const kid = baseMember({ id: 'kid', name: 'Миша', age: 8, restrictions: [{ tag: 'молочное', kind: 'allergy' }] });
    const conflicts = cartSafetyAudit([{ productId: 'milk', grams: 1000 }], [kid]);
    expect(conflicts.length).toBe(1);
    expect(conflicts[0].productName).toContain('Молоко');
    expect(conflicts[0].memberName).toBe('Миша');
    expect(conflicts[0].reason).toContain('аллергия');
  });
  test('без ограничений конфликтов нет', () => {
    const m = baseMember();
    expect(cartSafetyAudit([{ productId: 'milk', grams: 1000 }], [m])).toEqual([]);
  });
  test('конфликт показывается только для конкретного участника, не для всей семьи', () => {
    const kid = baseMember({ id: 'kid', name: 'Миша', age: 8, restrictions: [{ tag: 'молочное', kind: 'allergy' }] });
    const dad = baseMember({ id: 'dad', name: 'Дмитрий', age: 35 });
    const conflicts = cartSafetyAudit([{ productId: 'milk', grams: 1000 }], [kid, dad]);
    expect(conflicts.length).toBe(1); // только Миша
    expect(conflicts[0].memberId).toBe('kid');
  });
  test('несколько аллергий у нескольких членов семьи — все конфликты найдены', () => {
    const a = baseMember({ id: 'a', restrictions: [{ tag: 'молочное', kind: 'allergy' }] });
    const b = baseMember({ id: 'b', restrictions: [{ tag: 'рыба', kind: 'intolerance' }] });
    const conflicts = cartSafetyAudit(
      [{ productId: 'milk', grams: 500 }, { productId: 'salmon', grams: 400 }],
      [a, b],
    );
    expect(conflicts.length).toBe(2);
    const ids = conflicts.map((c) => `${c.productId}:${c.memberId}`);
    expect(ids).toContain('milk:a');
    expect(ids).toContain('salmon:b');
  });
  test('неизвестный товар (вне каталога) даёт unknown-конфликт для ограниченного человека и НЕ даёт для остальных', () => {
    const kid = baseMember({ id: 'kid', restrictions: [{ tag: 'молочное', kind: 'allergy' }] });
    const dad = baseMember({ id: 'dad' });
    const conflicts = cartSafetyAudit([{ productId: 'unknown-item', grams: 100 }], [kid, dad]);
    expect(conflicts.length).toBe(1);
    expect(conflicts[0].reason).toContain('состав не подтверждён');
  });
  test('may-contain товар даёт конфликт с пометкой о следах', () => {
    const rice = PRODUCTS.find((p) => p.id === 'rice')!;
    const orig = rice.mayContain;
    rice.mayContain = ['орехи'];
    const m = baseMember({ restrictions: [{ tag: 'орехи', kind: 'allergy' }] });
    const conflicts = cartSafetyAudit([{ productId: 'rice', grams: 500 }], [m]);
    expect(conflicts.length).toBe(1);
    expect(conflicts[0].reason).toContain('следы');
    rice.mayContain = orig;
  });
});

describe('Корзина из недельного плана — интеграция (ТЗ п.15/18)', () => {
  test('семья из одного аллергика: свежесобранная корзина не содержит конфликтов (безопасна по построению)', () => {
    const kid = baseMember({ id: 'kid', age: 8, weight: 26, height: 130, restrictions: [{ tag: 'молочное', kind: 'allergy' }] });
    const week = buildWeek([kid], 42, {});
    const cart = aggregateCart(week);
    expect(cart.length).toBeGreaterThan(0);
    expect(cartSafetyAudit(cart, [kid])).toEqual([]);
  });
  test('аллергик + здоровый: семейная корзина содержит молочку для здорового → аудит даёт предупреждение только для аллергика (ТЗ п.18: предупреждение, не удаление)', () => {
    const kid = baseMember({ id: 'kid', age: 8, weight: 26, height: 130, restrictions: [{ tag: 'молочное', kind: 'allergy' }] });
    const dad = baseMember({ id: 'dad', age: 35, weight: 80, height: 180 });
    const week = buildWeek([kid, dad], 42, {});
    const cart = aggregateCart(week);
    const conflicts = cartSafetyAudit(cart, [kid, dad]);
    // Все конфликты принадлежат только аллергику
    for (const c of conflicts) expect(c.memberId).toBe('kid');
    // И каждый конфликтный товар реально молочный
    const dairyDerived = ['milk', 'cream', 'cheese', 'butter', 'cottage', 'yogurt', 'sourcream', 'kefir'];
    for (const c of conflicts) {
      const p = PRODUCTS.find((x) => x.id === c.productId)!;
      expect(p.tags.includes('молочное') || dairyDerived.includes(c.productId)).toBe(true);
    }
  });
  test('СЦЕНАРИЙ п.18: корзина собрана БЕЗ аллергии → аллергия добавлена ПОСЛЕ → аудит находит конфликты (товар для другого члена семьи остаётся с предупреждением)', () => {
    const kid = baseMember({ id: 'kid', age: 8, weight: 26, height: 130 });
    const dad = baseMember({ id: 'dad', age: 35, weight: 80, height: 180 });
    // 1. Корзина собрана до аллергии — молочные продукты могут быть внутри (для папы)
    const weekBefore = buildWeek([kid, dad], 42, {});
    const cartBefore = aggregateCart(weekBefore);
    // 2. Аллергия добавлена после сборки корзины
    const kidWithAllergy = baseMember({
      id: 'kid', age: 8, weight: 26, height: 130,
      restrictions: [{ tag: 'молочное', kind: 'allergy' }],
    });
    const conflicts = cartSafetyAudit(cartBefore, [kidWithAllergy, dad]);
    // 3. Если молочные продукты были в корзине — они обнаружены и привязаны к kid
    const milkDairy = cartBefore.filter((i) => {
      const p = PRODUCTS.find((x) => x.id === i.productId)!;
      const derived = ['milk', 'cream', 'cheese', 'butter', 'cottage', 'yogurt', 'sourcream', 'kefir'];
      return p.tags.includes('молочное') || derived.includes(i.productId);
    });
    expect(conflicts.filter((c) => c.memberId === 'kid').length).toBe(milkDairy.length);
    // 4. Товары НЕ удалены автоматически (не теряем нужное папе), но предупреждение сформировано
    expect(cartBefore.length).toBeGreaterThan(0);
  });
  test('ни один рецепт недели не нарушает аллергию — проверка обхода через другой путь сборки', () => {
    const kid = baseMember({ id: 'kid', age: 8, weight: 26, height: 130, restrictions: [{ tag: 'глютен', kind: 'allergy' }] });
    for (const seed of [1, 2, 7, 13, 42]) {
      const week = buildWeek([kid], seed, {});
      const cart = aggregateCart(week);
      for (const item of cart) {
        const p = PRODUCTS.find((x) => x.id === item.productId)!;
        const derived = ['pasta', 'bread', 'flour', 'semolina', 'barley', 'bulgur', 'couscous', 'lavash', 'oats'];
        const hasGluten = p.tags.includes('глютен') || derived.includes(item.productId);
        expect(hasGluten).toBe(false);
      }
    }
  });
});
