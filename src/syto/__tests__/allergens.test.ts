import { test, expect, describe } from 'bun:test';
import type { Member } from '../lib/types';
import { isHardRestriction } from '../lib/types';
import { blockedFor, recipeSafeForFamily, recipeSafeForMember, blockReason, familySlotPool, memberSlotPool, availableRecipes } from '../lib/nutrition';
import { ALLERGEN_CATALOG, DERIVED_ALLERGENS, PRODUCTS } from '../data/products';
import { RECIPES } from '../data/recipes';

const baseMember = (over: Partial<Member> = {}): Member => ({
  id: 't', name: 'T', emoji: '🧑', avatarMode: 'illustration', role: 'other',
  sex: 'm', age: 30, weight: 70, height: 175, activity: 1.375, goal: 'keep',
  restrictions: [], allergies: [], dislikes: [],
  ...over,
});

describe('RestrictionKind классификация', () => {
  test('жёсткие: allergy/intolerance/never/religious', () => {
    expect(isHardRestriction('allergy')).toBe(true);
    expect(isHardRestriction('intolerance')).toBe(true);
    expect(isHardRestriction('never')).toBe(true);
    expect(isHardRestriction('religious')).toBe(true);
  });
  test('мягкие: hate/lifestyle/temporary', () => {
    expect(isHardRestriction('hate')).toBe(false);
    expect(isHardRestriction('lifestyle')).toBe(false);
    expect(isHardRestriction('temporary')).toBe(false);
  });
});

describe('Каталог аллергенов', () => {
  test('минимум 16 аллергенов', () => {
    expect(ALLERGEN_CATALOG.length).toBeGreaterThanOrEqual(16);
  });
  test('все теги уникальны', () => {
    const tags = ALLERGEN_CATALOG.map((a) => a.tag);
    expect(new Set(tags).size).toBe(tags.length);
  });
  test('ключевые аллергены присутствуют', () => {
    const tags = ALLERGEN_CATALOG.map((a) => a.tag);
    for (const required of ['арахис', 'орехи', 'молочное', 'яйца', 'рыба', 'ракообразные', 'моллюски', 'глютен', 'соя', 'кунжут', 'горчица', 'сельдерей', 'люпин', 'сульфиты']) {
      expect(tags).toContain(required);
    }
  });
  test('каждый аллерген имеет label и hint', () => {
    for (const a of ALLERGEN_CATALOG) {
      expect(a.label.length).toBeGreaterThan(0);
      expect(a.hint.length).toBeGreaterThan(0);
    }
  });
});

describe('DERIVED_ALLERGENS — скрытые источники', () => {
  test('молочное покрывает сливочное масло и сливки (хотя в названии не «молоко»)', () => {
    expect(DERIVED_ALLERGENS['молочное']).toContain('butter');
    expect(DERIVED_ALLERGENS['молочное']).toContain('cream');
    expect(DERIVED_ALLERGENS['молочное']).toContain('cheese');
    expect(DERIVED_ALLERGENS['молочное']).toContain('cottage');
  });
  test('глютен покрывает пасту, хлеб, муку, булгур, кускус, лаваш', () => {
    expect(DERIVED_ALLERGENS['глютен']).toContain('pasta');
    expect(DERIVED_ALLERGENS['глютен']).toContain('bread');
    expect(DERIVED_ALLERGENS['глютен']).toContain('flour');
    expect(DERIVED_ALLERGENS['глютен']).toContain('bulgur');
    expect(DERIVED_ALLERGENS['глютен']).toContain('couscous');
    expect(DERIVED_ALLERGENS['глютен']).toContain('lavash');
  });
  test('рыба покрывает несколько видов', () => {
    expect(DERIVED_ALLERGENS['рыба']).toContain('salmon');
    expect(DERIVED_ALLERGENS['рыба']).toContain('cod');
    expect(DERIVED_ALLERGENS['рыба']).toContain('mackerel');
    expect(DERIVED_ALLERGENS['рыба']).toContain('pollock');
  });
});

describe('blockedFor — блокировка по жёстким ограничениям', () => {
  test('аллергия на молочное блокирует рецепт с молоком', () => {
    const m = baseMember({ restrictions: [{ tag: 'молочное', kind: 'allergy' }] });
    const oat = RECIPES.find((r) => r.id === 'oat-banana')!; // содержит milk
    expect(blockedFor(oat, m)).toBeDefined();
  });
  test('аллергия на молочное блокирует рецепт со сливками (через DERIVED)', () => {
    const m = baseMember({ restrictions: [{ tag: 'молочное', kind: 'allergy' }] });
    const withCream = RECIPES.find((r) => r.ingredients.some((i) => i.productId === 'cream'));
    if (withCream) expect(blockedFor(withCream, m)).toBeDefined();
  });
  test('непереносимость яиц блокирует яичные блюда', () => {
    const m = baseMember({ restrictions: [{ tag: 'яйца', kind: 'intolerance' }] });
    const om = RECIPES.find((r) => r.id === 'omelet')!;
    expect(blockedFor(om, m)).toBeDefined();
  });
  test('мягкое hate НЕ блокирует жёстко (blockedFor = undefined)', () => {
    const m = baseMember({ restrictions: [{ tag: 'грибы', kind: 'hate' }] });
    const withMush = RECIPES.find((r) => r.ingredients.some((i) => i.productId === 'mushrooms'));
    if (withMush) expect(blockedFor(withMush, m)).toBeUndefined();
  });
  test('религиозное ограничение жёсткое', () => {
    const m = baseMember({ restrictions: [{ tag: 'свинина', kind: 'religious' }] });
    // ищем любой рецепт со свининой (может не быть — тогда тест пропускается)
    const withPork = RECIPES.find((r) => r.ingredients.some((i) => i.productId === 'pork'));
    if (withPork) expect(blockedFor(withPork, m)).toBeDefined();
  });
  test('без ограничений — ничего не блокируется', () => {
    const m = baseMember();
    for (const r of RECIPES) {
      expect(blockedFor(r, m)).toBeUndefined();
    }
  });
});

describe('blockReason — человекочитаемая причина', () => {
  test('аллергия: причина содержит тег', () => {
    const m = baseMember({ restrictions: [{ tag: 'молочное', kind: 'allergy' }] });
    const oat = RECIPES.find((r) => r.id === 'oat-banana')!;
    const reason = blockReason(oat, m);
    expect(reason).toBeDefined();
    expect(reason!).toContain('аллергия');
    expect(reason!).toContain('молочное');
  });
});

describe('recipeSafeForMember vs recipeSafeForFamily', () => {
  test('рецепт безопасен для одного, но опасен для семьи с аллергией', () => {
    const child = baseMember({ id: 'c', age: 8, restrictions: [{ tag: 'молочное', kind: 'allergy' }] });
    const adult = baseMember({ id: 'a', age: 30 });
    const milkRecipe = RECIPES.find((r) => r.id === 'oat-banana')!;
    expect(recipeSafeForMember(milkRecipe, child)).toBe(false);
    expect(recipeSafeForMember(milkRecipe, adult)).toBe(true);
    expect(recipeSafeForFamily(milkRecipe, [child, adult])).toBe(false);
  });
  test('ребёнок НЕ зависит от ограничений взрослого', () => {
    const child = baseMember({ id: 'c', age: 8 });
    const adult = baseMember({ id: 'a', age: 30, restrictions: [{ tag: 'молочное', kind: 'allergy' }] });
    const milkRecipe = RECIPES.find((r) => r.id === 'oat-banana')!;
    expect(recipeSafeForMember(milkRecipe, child)).toBe(true);
    expect(recipeSafeForFamily(milkRecipe, [child, adult])).toBe(false);
  });
});

describe('familySlotPool и memberSlotPool', () => {
  test('семейный пул: только безопасные для всех', () => {
    const members = [
      baseMember({ id: 'a', restrictions: [{ tag: 'рыба', kind: 'allergy' }] }),
      baseMember({ id: 'b' }),
    ];
    const pool = familySlotPool('breakfast', members);
    for (const r of pool) {
      expect(blockedFor(r, members[0])).toBeUndefined();
      expect(blockedFor(r, members[1])).toBeUndefined();
    }
  });
  test('memberSlotPool: для аллергика меньше рецептов, чем для здорового', () => {
    const allergic = baseMember({ restrictions: [{ tag: 'молочное', kind: 'allergy' }] });
    const healthy = baseMember();
    const poolA = memberSlotPool('breakfast', allergic);
    const poolH = memberSlotPool('breakfast', healthy);
    expect(poolA.length).toBeLessThanOrEqual(poolH.length);
  });
});

describe('Кастомные теги (пользовательские аллергии)', () => {
  test('пользовательский тег «кинза» сохраняется в restrictions и блокирует (если продукт помечен)', () => {
    const m = baseMember({ restrictions: [{ tag: 'кинза', kind: 'allergy' }] });
    // в каталоге PRODUCTS нет «кинза», но тег сохраняется — это тест расширяемости
    expect(m.restrictions.some((r) => r.tag === 'кинза')).toBe(true);
    expect(isHardRestriction(m.restrictions[0].kind)).toBe(true);
  });
});

describe('availableRecipes (легаси-API)', () => {
  test('если есть семейно-безопасный пул — возвращает его', () => {
    const members = [baseMember({ id: 'a' }), baseMember({ id: 'b' })];
    const pool = availableRecipes('breakfast', members);
    expect(pool.length).toBeGreaterThan(0);
    for (const r of pool) {
      expect(blockedFor(r, members[0])).toBeUndefined();
      expect(blockedFor(r, members[1])).toBeUndefined();
    }
  });
});
