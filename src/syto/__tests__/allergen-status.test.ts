import { test, expect, describe } from 'bun:test';
import type { Member, Product, Recipe } from '../lib/types';
import {
  blockedFor, recipeSafeForMember, recipeSafeForFamily, recipeAllergenStatus,
  memberSlotPool, familySlotPool, buildWeek, hardConflictForProduct, blockReason,
} from '../lib/nutrition';
import {
  allergenPresenceFor, EU14_ALLERGEN_TAGS, ALLERGEN_CATALOG, ALLERGEN_STATUS_LABELS,
  DEMO_ALLERGEN_SOURCE, DEMO_ALLERGEN_CHECKED_AT, crossContaminationInfo, PRODUCTS,
} from '../data/products';
import { RECIPES, ALL_RECIPES } from '../data/recipes';

const baseMember = (over: Partial<Member> = {}): Member => ({
  id: 't', name: 'T', emoji: '🧑', avatarMode: 'illustration', role: 'other',
  sex: 'm', age: 30, weight: 70, height: 175, activity: 1.6, goal: 'keep',
  restrictions: [], allergies: [], dislikes: [],
  ...over,
});

/* ==================== 14 категорий ЕС (ТЗ п.11) ==================== */

describe('EU-14 категории аллергенов', () => {
  test('все 14 обязательных категорий ЕС поддержаны каталогом', () => {
    expect(EU14_ALLERGEN_TAGS.length).toBe(14);
    for (const cat of EU14_ALLERGEN_TAGS) {
      expect(ALLERGEN_CATALOG.some((a) => a.tag === cat.tag)).toBe(true);
    }
  });
  test('категории соответствуют Регламенту (ЕС) 1169/2011 Annex II', () => {
    const tags = EU14_ALLERGEN_TAGS.map((c) => c.tag);
    expect(tags).toEqual([
      'глютен', 'ракообразные', 'яйца', 'рыба', 'арахис', 'соя', 'молочное',
      'орехи', 'сельдерей', 'горчица', 'кунжут', 'сульфиты', 'люпин', 'моллюски',
    ]);
  });
});

/* ==================== 4 статуса совместимости (ТЗ п.13) ==================== */

describe('allergenPresenceFor — статусы содержимого', () => {
  test('прямой состав: молоко содержит молочное', () => {
    const milk = PRODUCTS.find((p) => p.id === 'milk')!;
    expect(allergenPresenceFor(milk, 'молочное')).toBe('contains');
  });
  test('производный состав: сливочное масло содержит молочное (прямой тег) и овсянка содержит глютен (ТОЛЬКО через производную карту)', () => {
    const butter = PRODUCTS.find((p) => p.id === 'butter')!;
    expect(allergenPresenceFor(butter, 'молочное')).toBe('contains');
    // Овсяные хлопья НЕ имеют прямого тега «глютен» — обнаружение работает через DERIVED_ALLERGENS
    const oats = PRODUCTS.find((p) => p.id === 'oats')!;
    expect(oats.tags.includes('глютен')).toBe(false);
    expect(allergenPresenceFor(oats, 'глютен')).toBe('contains');
  });
  test('may-contain: предупреждение производителя распознаётся', () => {
    const fakeOats: Product = { id: 'x-oats', name: 'X', emoji: 'x', unit: 'г', basePrice: 1, tags: [], compositionKnown: true, mayContain: ['глютен'] };
    expect(allergenPresenceFor(fakeOats, 'глютен')).toBe('may-contain');
  });
  test('unknown: неизвестный состав НЕ считается безопасным', () => {
    const fake: Product = { id: 'x-unknown', name: 'X', emoji: 'x', unit: 'г', basePrice: 1, tags: [], compositionKnown: false };
    expect(allergenPresenceFor(fake, 'молочное')).toBe('unknown');
  });
  test('verified-free: чистый продукт с известным составом', () => {
    const apple = PRODUCTS.find((p) => p.id === 'apple')!;
    expect(allergenPresenceFor(apple, 'молочное')).toBe('verified-free');
  });
  test('приоритет: contains > may-contain > unknown', () => {
    const p1: Product = { id: 'p1', name: 'X', emoji: 'x', unit: 'г', basePrice: 1, tags: ['молочное'], compositionKnown: false, mayContain: ['глютен'] };
    expect(allergenPresenceFor(p1, 'молочное')).toBe('contains');
    expect(allergenPresenceFor(p1, 'глютен')).toBe('may-contain');
    expect(allergenPresenceFor(p1, 'рыба')).toBe('unknown');
  });
});

describe('Источники сведений (ТЗ п.19)', () => {
  test('все демо-продукты имеют источник demo и дату проверки', () => {
    for (const p of PRODUCTS) {
      expect(p.allergenSource).toBe(DEMO_ALLERGEN_SOURCE);
      expect(p.allergenCheckedAt).toBe(DEMO_ALLERGEN_CHECKED_AT);
      expect(p.compositionKnown).toBe(true);
    }
  });
  test('перекрёстное загрязнение: отсутствие данных показывается как отсутствие, не как безопасность', () => {
    const apple = PRODUCTS.find((p) => p.id === 'apple')!;
    expect(crossContaminationInfo(apple)).toContain('Информация о перекрёстном загрязнении отсутствует');
    expect(crossContaminationInfo(apple)).toContain('не доказывает отсутствие риска');
  });
  test('may-contain формирует предупреждение о следах', () => {
    const fake: Product = { id: 'x', name: 'X', emoji: 'x', unit: 'г', basePrice: 1, tags: [], compositionKnown: true, mayContain: ['орехи'], allergenSource: 'label' };
    expect(crossContaminationInfo(fake)).toContain('Возможные следы: орехи');
    expect(crossContaminationInfo(fake)).toContain('этикетка производителя');
  });
  test('никакой статус не использует формулировку «100% безопасно»', () => {
    for (const key of Object.keys(ALLERGEN_STATUS_LABELS)) {
      expect(ALLERGEN_STATUS_LABELS[key as keyof typeof ALLERGEN_STATUS_LABELS]).not.toContain('100%');
      expect(ALLERGEN_STATUS_LABELS[key as keyof typeof ALLERGEN_STATUS_LABELS]).not.toContain('безопасно');
    }
  });
});

/* ==================== Статус рецепта по аллергену ==================== */

describe('recipeAllergenStatus — единый механизм для рецептов', () => {
  const oat = ALL_RECIPES.find((r) => r.id === 'oat-banana')!; // молоко + мёд + глютен(oats)
  test('oat-banana содержит молочное, глютен, мёд', () => {
    expect(recipeAllergenStatus(oat, 'молочное')).toBe('contains');
    expect(recipeAllergenStatus(oat, 'глютен')).toBe('contains');
    expect(recipeAllergenStatus(oat, 'мёд')).toBe('contains');
  });
  test('оатс-глютен через производную карту (oats → глютен)', () => {
    expect(recipeAllergenStatus(oat, 'глютен')).toBe('contains');
  });
  test('рецепт без аллергена — verified-free', () => {
    const veg = RECIPES.find((r) => !r.ingredients.some((i) => ['milk', 'eggs', 'fish', 'salmon', 'walnut', 'honey', 'cream', 'cheese', 'butter', 'cottage', 'yogurt', 'sourcream', 'kefir', 'bread', 'pasta', 'flour', 'semolina', 'barley', 'bulgur', 'couscous', 'lavash', 'oats', 'lemon'].includes(i.productId)))!;
    expect(recipeAllergenStatus(veg, 'молочное')).toBe('verified-free');
  });
  test('may-contain ингредиента поднимает статус рецепта до may-contain', () => {
    // Временная инъекция для проверки механизма (модуль читает PRODUCTS по ссылке)
    const rice = PRODUCTS.find((p) => p.id === 'rice')!;
    const originalMay = rice.mayContain;
    rice.mayContain = ['орехи'];
    const riceRecipe: Recipe = RECIPES.find((r) => r.ingredients.some((i) => i.productId === 'rice'))!;
    expect(recipeAllergenStatus(riceRecipe, 'орехи')).toBe('may-contain');
    rice.mayContain = originalMay; // восстановить
    expect(recipeAllergenStatus(riceRecipe, 'орехи')).toBe('verified-free');
  });
  test('неизвестный состав ингредиента → рецепт unknown', () => {
    const rice = PRODUCTS.find((p) => p.id === 'rice')!;
    const origKnown = rice.compositionKnown;
    rice.compositionKnown = false;
    const riceRecipe: Recipe = RECIPES.find((r) => r.ingredients.some((i) => i.productId === 'rice'))!;
    expect(recipeAllergenStatus(riceRecipe, 'соя')).toBe('unknown');
    rice.compositionKnown = origKnown;
  });
});

/* ==================== Правила блокировки (ТЗ п.13/17) ==================== */

describe('blockedFor — строгие правила для жёстких ограничений', () => {
  test('contains блокирует аллергия', () => {
    const m = baseMember({ restrictions: [{ tag: 'молочное', kind: 'allergy' }] });
    const oat = ALL_RECIPES.find((r) => r.id === 'oat-banana')!;
    expect(blockedFor(oat, m)).toBeDefined();
    expect(blockReason(oat, m)).toContain('аллергия');
  });
  test('may-contain блокирует аллергию (нельзя считать безопасным)', () => {
    const rice = PRODUCTS.find((p) => p.id === 'rice')!;
    const origMay = rice.mayContain;
    rice.mayContain = ['орехи'];
    const m = baseMember({ restrictions: [{ tag: 'орехи', kind: 'allergy' }] });
    const riceRecipe: Recipe = RECIPES.find((r) => r.ingredients.some((i) => i.productId === 'rice'))!;
    expect(blockedFor(riceRecipe, m)).toBeDefined();
    rice.mayContain = origMay;
  });
  test('unknown блокирует аллергию (неизвестный состав не безопасен)', () => {
    const rice = PRODUCTS.find((p) => p.id === 'rice')!;
    const origKnown = rice.compositionKnown;
    rice.compositionKnown = false;
    const m = baseMember({ restrictions: [{ tag: 'соя', kind: 'intolerance' }] });
    const riceRecipe: Recipe = RECIPES.find((r) => r.ingredients.some((i) => i.productId === 'rice'))!;
    expect(blockedFor(riceRecipe, m)).toBeDefined();
    rice.compositionKnown = origKnown;
  });
  test('verified-free НЕ блокирует', () => {
    const m = baseMember({ restrictions: [{ tag: 'молочное', kind: 'allergy' }] });
    const veg = RECIPES.filter((r) => recipeAllergenStatus(r, 'молочное') === 'verified-free')[0];
    expect(blockedFor(veg, m)).toBeUndefined();
  });
  test('мягкое hate блокируется только на contains (may-contain/unknown не мешают вкусовым предпочтениям)', () => {
    const rice = PRODUCTS.find((p) => p.id === 'rice')!;
    const origMay = rice.mayContain;
    rice.mayContain = ['грибы'];
    const m = baseMember({ restrictions: [{ tag: 'грибы', kind: 'hate' }] });
    const riceRecipe: Recipe = RECIPES.find((r) => r.ingredients.some((i) => i.productId === 'rice'))!;
    expect(blockedFor(riceRecipe, m)).toBeUndefined();
    rice.mayContain = origMay;
  });
  test('все 14 категорий ЕС: аллергия на категорию без продуктов в демо-каталоге ничего не блокирует (честно), но и не подставляет fallback', () => {
    // Категории без продуктов в демо-каталоге: ракообразные, моллюски, арахис, соя, кунжут, горчица, сельдерей, люпин, сульфиты
    for (const tag of ['ракообразные', 'моллюски', 'арахис', 'соя', 'кунжут', 'горчица', 'сельдерей', 'люпин', 'сульфиты']) {
      const m = baseMember({ restrictions: [{ tag, kind: 'allergy' }] });
      // Меню генерируется полностью (все слоты заполнены), но все блюда verified-free по этому аллергену
      const week = buildWeek([m], 1, {});
      expect(week.length).toBe(7);
      for (const day of week) for (const meal of day) {
        const rid = meal.byMember[m.id];
        if (rid) {
          const r = ALL_RECIPES.find((x) => x.id === rid)!;
          expect(recipeAllergenStatus(r, tag)).toBe('verified-free');
        }
      }
    }
  });
});

/* ==================== Изменение аллергии после создания меню (ТЗ п.16) ==================== */

describe('Изменение аллергии после создания меню — повторная проверка', () => {
  test('добавление аллергии у ребёнка мгновенно блокирует его блюда, НЕ трогая блюда взрослых (swaps сохраняются)', () => {
    const child = baseMember({ id: 'kid', age: 8, weight: 26, height: 130 });
    const adult = baseMember({ id: 'dad', age: 35, weight: 80, height: 180 });
    // 1. До аллергии: у ребёнка есть личная замена на завтрак
    const seed = 7;
    const before = buildWeek([child, adult], seed, {});
    const kidPoolBefore = memberSlotPool('breakfast', child);
    const safeKidRecipe = kidPoolBefore[0]; // заведомо безопасный для ребёнка сейчас
    const swapsBefore = { [`0:breakfast:kid`]: safeKidRecipe.id };
    const wBefore = buildWeek([child, adult], seed, swapsBefore);
    expect(wBefore[0].find((m) => m.slot === 'breakfast')!.byMember['kid']).toBe(safeKidRecipe.id);

    // 2. Родитель добавил аллергию на молоко (новые данные члена семьи, swaps НЕ сброшены)
    const childWithAllergy = baseMember({
      id: 'kid', age: 8, weight: 26, height: 130,
      restrictions: [{ tag: 'молочное', kind: 'allergy' }],
    });
    const wAfter = buildWeek([childWithAllergy, adult], seed, swapsBefore);
    const kidBreakfastId = wAfter[0].find((m) => m.slot === 'breakfast')!.byMember['kid'];
    // 3. Либо замена стала небезопасной и игнорирована (подобрано другое), либо она была безопасна — НО молоко исключено
    if (kidBreakfastId) {
      const r = ALL_RECIPES.find((x) => x.id === kidBreakfastId)!;
      expect(recipeAllergenStatus(r, 'молочное')).not.toBe('contains');
      expect(recipeAllergenStatus(r, 'молочное')).not.toBe('may-contain');
      expect(recipeAllergenStatus(r, 'молочное')).not.toBe('unknown');
    }
    // 4. Блюда взрослого НЕ исчезли без необходимости
    const dadBreakfastId = wAfter[0].find((m) => m.slot === 'breakfast')!.byMember['dad'];
    expect(dadBreakfastId).toBeTruthy();
    const dadRecipe = ALL_RECIPES.find((x) => x.id === dadBreakfastId)!;
    expect(recipeSafeForMember(dadRecipe, adult)).toBe(true);
  });
  test('если у ребёнка нет безопасных завтраков — слот пуст, без fallback', () => {
    // Ограничение на все продуктовые теги завтраков
    const breakfastProducts = new Set<string>();
    for (const r of RECIPES.filter((x) => x.slot === 'breakfast')) {
      for (const i of r.ingredients) breakfastProducts.add(i.productId);
    }
    const restrictions = [...breakfastProducts].map((t) => ({ tag: t, kind: 'allergy' as const }));
    const m = baseMember({ id: 'a', restrictions });
    const w = buildWeek([m], 1, {});
    const breakfasts = w.map((d) => d.find((x) => x.slot === 'breakfast')!);
    const empties = breakfasts.filter((x) => x.byMember['a'] === null);
    expect(empties.length).toBe(7); // ВСЕ 7 дней пустые — ни одного случайного блюда
  });
});

/* ==================== Семейная vs индивидуальная безопасность ==================== */

describe('Индивидуальная безопасность внутри семьи', () => {
  test('блюдо безопасное для папы может быть заблокировано ребёнку — и остаётся доступно папе', () => {
    const dad = baseMember({ id: 'dad', age: 35 });
    const kid = baseMember({ id: 'kid', age: 8, weight: 26, height: 130, restrictions: [{ tag: 'молочное', kind: 'allergy' }] });
    const milkRecipe = ALL_RECIPES.find((r) => r.id === 'oat-banana')!; // молочное
    expect(recipeSafeForMember(milkRecipe, dad)).toBe(true);
    expect(recipeSafeForMember(milkRecipe, kid)).toBe(false);
    expect(recipeSafeForFamily(milkRecipe, [dad, kid])).toBe(false);
  });
});

/* ==================== hardConflictForProduct (для корзины/дневника) ==================== */

describe('hardConflictForProduct', () => {
  test('молоко конфликтует с аллергией на молочное', () => {
    const m = baseMember({ restrictions: [{ tag: 'молочное', kind: 'allergy' }] });
    const milk = PRODUCTS.find((p) => p.id === 'milk')!;
    expect(hardConflictForProduct(milk, m)).toContain('аллергия');
    expect(hardConflictForProduct(milk, m)).toContain('молочное');
  });
  test('без ограничений конфликта нет', () => {
    const milk = PRODUCTS.find((p) => p.id === 'milk')!;
    expect(hardConflictForProduct(milk, baseMember())).toBeUndefined();
  });
  test('неизвестный продукт (вне каталога) → конфликт unknown для ограниченного человека', () => {
    const m = baseMember({ restrictions: [{ tag: 'молочное', kind: 'allergy' }] });
    const reason = hardConflictForProduct(undefined, m);
    expect(reason).toContain('состав не подтверждён');
  });
  test('мягкие dislike НЕ создают конфликт корзины (корзина — вопрос безопасности)', () => {
    const m = baseMember({ restrictions: [{ tag: 'грибы', kind: 'hate' }] });
    const mush = PRODUCTS.find((p) => p.id === 'mushrooms')!;
    expect(hardConflictForProduct(mush, m)).toBeUndefined();
  });
});

/* ==================== Пользовательские аллергены (ТЗ п.11) ==================== */

describe('Индивидуальные аллергены и конкретные продукты', () => {
  test('пользовательский тег сохраняется и блокирует продукты с этим тегом', () => {
    const m = baseMember({ restrictions: [{ tag: 'кинза', kind: 'allergy' }] });
    // Если появится продукт с тегом «кинза» — механизм заблокирует без переписывания логики
    const fake: Product = { id: 'cilantro', name: 'Кинза', emoji: '🌿', unit: 'г', basePrice: 1, tags: ['кинза'], compositionKnown: true };
    expect(allergenPresenceFor(fake, 'кинза')).toBe('contains');
    expect(hardConflictForProduct(fake, m)).toBeDefined();
  });
  test('конкретный орех вне справочника: жёсткое ограничение НЕ считается проверенно-свободным (P0)', () => {
    // ТЗ п.11: пользователь может ограничить отдельный продукт, а не всю категорию.
    // P0-мандат: «фундук» не совпадает ни с одним тегом/продуктом справочника —
    // отсутствие совпадения НЕ доказывает отсутствие аллергена, поэтому статус
    // 'unknown', а не 'verified-free': конфликт корзины показывается честно.
    const m = baseMember({ restrictions: [{ tag: 'фундук', kind: 'allergy' }] });
    const walnut = PRODUCTS.find((p) => p.id === 'walnut')!;
    // грецкий орех не помечен «фундук» — но и не «проверенно свободен»: unknown
    const reason = hardConflictForProduct(walnut, m);
    expect(reason).toBeDefined();
    expect(reason).toContain('фундук');
    expect(reason).toContain('нет в справочнике');
    // но если продукт пометить этим тегом — становится прямым contains:
    const original = walnut.tags;
    walnut.tags = [...original, 'фундук'];
    expect(hardConflictForProduct(walnut, m)).toContain('фундук');
    walnut.tags = original;
  });
});
