import { test, expect, describe } from 'bun:test';
import type { Member } from '../lib/types';
import {
  normalizeTag, resolveRestrictionTag, isKnownRestrictionTag, synonymTargets,
} from '../lib/tagMatch';
import {
  recipeAllergenStatus, blockedFor, softHitFor, buildWeek, hardConflictForProduct,
  soupPoolForFamily, hotPoolForFamily,
} from '../lib/nutrition';
import { PRODUCTS, ALLERGEN_CATALOG, DISLIKE_TAGS, DERIVED_ALLERGENS } from '../data/products';
import { ALL_RECIPES, RECIPES } from '../data/recipes';

const baseMember = (over: Partial<Member> = {}): Member => ({
  id: 't', name: 'T', emoji: '🧑', avatarMode: 'illustration', role: 'other',
  sex: 'm', age: 30, weight: 70, height: 175, activity: 1.6, goal: 'keep',
  restrictions: [], allergies: [], dislikes: [],
  ...over,
});

/* ==================== 1. Известный продукт ==================== */

describe('resolveRestrictionTag — известный продукт', () => {
  test('тег из каталога аллергенов распознаётся', () => {
    const r = resolveRestrictionTag('орехи');
    expect(r.matched).toBe(true);
    expect(r.tag).toBe('орехи');
  });
  test('тег из быстрых dislike-тегов распознаётся', () => {
    expect(resolveRestrictionTag('грибы')).toEqual({ tag: 'грибы', matched: true });
    expect(resolveRestrictionTag('брокколи')).toEqual({ tag: 'брокколи', matched: true });
  });
  test('название продукта сопоставляется со справочником (шоколад → id chocolate)', () => {
    const r = resolveRestrictionTag('шоколад');
    expect(r.matched).toBe(true);
    expect(r.tag).toBe('chocolate');
    // Тег-идентификатор продукта реально блокирует рецепты с этим продуктом
    const choco = ALL_RECIPES.find((x) => x.ingredients.some((i) => i.productId === 'chocolate'));
    if (choco) {
      const m = baseMember({ restrictions: [{ tag: r.tag, kind: 'allergy' }] });
      expect(blockedFor(choco, m)).toBeDefined();
      // и конфликт корзины тоже работает по id-тегу
      const p = PRODUCTS.find((x) => x.id === 'chocolate')!;
      expect(hardConflictForProduct(p, m)).toBeDefined();
    }
  });
});

/* ==================== 2. Известный синоним продукта ==================== */

describe('resolveRestrictionTag — синонимы, подтверждённые каталогом', () => {
  test('молоко → молочное', () => {
    expect(resolveRestrictionTag('молоко')).toEqual({ tag: 'молочное', matched: true });
  });
  test('яйцо → яйца', () => {
    expect(resolveRestrictionTag('яйцо')).toEqual({ tag: 'яйца', matched: true });
  });
  test('креветки → ракообразные (категория аллерген-каталога)', () => {
    expect(resolveRestrictionTag('креветки')).toEqual({ tag: 'ракообразные', matched: true });
  });
  test('мука/пшеница → глютен', () => {
    expect(resolveRestrictionTag('мука')).toEqual({ tag: 'глютен', matched: true });
    expect(resolveRestrictionTag('пшеница')).toEqual({ tag: 'глютен', matched: true });
  });
  test('разговорное «молочка» → молочное', () => {
    expect(resolveRestrictionTag('молочка')).toEqual({ tag: 'молочное', matched: true });
  });
  test('КАЖДАЯ цель синонима существует в справочнике (тег/id продукта/каталог/производные)', () => {
    const known = new Set<string>([
      ...PRODUCTS.flatMap((p) => p.tags),
      ...PRODUCTS.map((p) => p.id),
      ...(PRODUCTS.flatMap((p) => p.mayContain ?? [])),
      ...ALLERGEN_CATALOG.map((a) => a.tag),
      ...DISLIKE_TAGS,
      ...Object.keys(DERIVED_ALLERGENS),
    ]);
    for (const target of synonymTargets()) {
      expect(known.has(target)).toBe(true);
    }
  });
});

/* ==================== 3. Регистр, пробелы, ё ==================== */

describe('normalizeTag / resolveRestrictionTag — регистр и пробелы', () => {
  test('регистр не влияет', () => {
    expect(normalizeTag('  ОРЕХИ  ')).toBe('орехи');
    expect(resolveRestrictionTag('  ОРЕХИ  ')).toEqual({ tag: 'орехи', matched: true });
    expect(resolveRestrictionTag('Мёд')).toEqual({ tag: 'мёд', matched: true });
  });
  test('ё/е приводятся к справочнику', () => {
    expect(normalizeTag('свёкла')).toBe('свекла'); // ё→е
    // канонический тег 'свёкла' находится через нормализацию обеих сторон
    expect(resolveRestrictionTag('свекла')).toEqual({ tag: 'свёкла', matched: true });
    expect(resolveRestrictionTag('Свёкла')).toEqual({ tag: 'свёкла', matched: true });
  });
  test('двойные пробелы схлопываются', () => {
    expect(normalizeTag('молочные    продукты')).toBe('молочные продукты');
    expect(resolveRestrictionTag('молочные   продукты').matched).toBe(true);
  });
});

/* ==================== 4. Неизвестный пользовательский продукт ==================== */

describe('resolveRestrictionTag — неизвестный продукт', () => {
  test('нераспознанный ввод сохраняется как введён, matched=false', () => {
    const r = resolveRestrictionTag('манго');
    expect(r.matched).toBe(false);
    expect(r.tag).toBe('манго');
  });
  test('нераспознанный тег не считается известным справочнику', () => {
    expect(isKnownRestrictionTag('манго')).toBe(false);
    expect(isKnownRestrictionTag('личчи')).toBe(false);
  });
  test('P0.1: «фундук» — точный синоним «орехи» (легаси-совместимость, бывший unknown)', () => {
    // В P0 «фундук» был вне справочника и давал 'unknown' (выметал меню жёстким
    // ограничением). В P0.1 он подтверждён точным синонимом канона «орехи»:
    // название прямо присутствует в подсказке каталога аллергенов.
    expect(resolveRestrictionTag('фундук')).toEqual({ tag: 'орехи', matched: true });
    expect(isKnownRestrictionTag('фундук')).toBe(true);
    // неизвестные произвольные теги по-прежнему unknown — защита не ослаблена
    expect(isKnownRestrictionTag('манго')).toBe(false);
    expect(isKnownRestrictionTag('личчи')).toBe(false);
  });
});

/* ==================== 5. Строгое ограничение с неизвестным продуктом ==================== */

describe('P0: строгое ограничение с неизвестным продуктом — не verified-free', () => {
  test('статус любого рецепта по неизвестному тегу — unknown (НЕ verified-free)', () => {
    const clean = RECIPES[0];
    expect(recipeAllergenStatus(clean, 'манго')).toBe('unknown');
    expect(recipeAllergenStatus(clean, 'личчи')).toBe('unknown');
    // P0.1: «фундук» больше не unknown — он канонизируется в «орехи» и даёт
    // честный статус по проверенному составу (см. legacy-restrictions-compat.test.ts)
    expect(recipeAllergenStatus(clean, 'фундук')).not.toBe('unknown');
  });
  test('жёсткое ограничение с неизвестным тегом блокирует ВСЕ рецепты (состав не проверен)', () => {
    const m = baseMember({ restrictions: [{ tag: 'манго', kind: 'allergy' }] });
    for (const r of RECIPES.slice(0, 20)) {
      expect(blockedFor(r, m)).toBeDefined();
    }
  });
  test('у такого человека недельное меню пустое с честной причиной — никакого тихого fallback', () => {
    const m = baseMember({ id: 'a', restrictions: [{ tag: 'манго', kind: 'allergy' }] });
    const week = buildWeek([m], 1, {});
    for (const day of week) {
      for (const meal of day) {
        expect(meal.byMember['a']).toBeNull();
        expect(meal.empty).toBe(true);
        expect(meal.emptyReason).toContain('Нет безопасных рецептов');
      }
    }
  });
  test('другой участник семьи без ограничений при этом продолжает получать блюда', () => {
    const allergic = baseMember({ id: 'a', restrictions: [{ tag: 'манго', kind: 'allergy' }] });
    const healthy = baseMember({ id: 'b' });
    const week = buildWeek([allergic, healthy], 3, {});
    const filled = week.flat().filter((meal) => meal.byMember['b']);
    expect(filled.length).toBeGreaterThan(0);
    // а у аллергика — по-прежнему ничего
    expect(week.flat().every((meal) => meal.byMember['a'] === null)).toBe(true);
  });
  test('конфликт корзины для неизвестного тега показывается с пометкой о справочнике', () => {
    const m = baseMember({ restrictions: [{ tag: 'манго', kind: 'allergy' }] });
    const apple = PRODUCTS.find((p) => p.id === 'apple')!;
    const reason = hardConflictForProduct(apple, m);
    expect(reason).toBeDefined();
    expect(reason).toContain('нет в справочнике');
  });
  test('мягкое ограничение с неизвестным тегом ничего не блокирует (это предпочтение, а не безопасность)', () => {
    const m = baseMember({ restrictions: [{ tag: 'манго', kind: 'hate' }] });
    const clean = RECIPES[0];
    expect(softHitFor(clean, m)).toBeUndefined();
    expect(blockedFor(clean, m)).toBeUndefined();
  });
  test('случайное совпадение подстроки не считается совпадением тега', () => {
    // «манго» не должно резолвиться в «мандарины»/«мёд» и т.п.
    expect(resolveRestrictionTag('манго').matched).toBe(false);
  });
});

/* ==================== 6. Рецепт с подтверждённым конфликтом ==================== */

describe('подтверждённый конфликт: распознанное ограничение блокирует рецепт', () => {
  test('аллергия на молочное → oat-banana содержит → заблокирован', () => {
    const m = baseMember({ restrictions: [{ tag: 'молочное', kind: 'allergy' }] });
    const oat = ALL_RECIPES.find((r) => r.id === 'oat-banana')!;
    expect(recipeAllergenStatus(oat, 'молочное')).toBe('contains');
    expect(blockedFor(oat, m)).toBeDefined();
  });
  test('разрешённый ввод «молоко» превращается в тег «молочное» и блокирует так же', () => {
    const { tag } = resolveRestrictionTag('Молоко'); // регистр + синоним
    const m = baseMember({ restrictions: [{ tag, kind: 'intolerance' }] });
    const oat = ALL_RECIPES.find((r) => r.id === 'oat-banana')!;
    expect(blockedFor(oat, m)).toBeDefined();
  });
  test('пользователь, добавивший «креветки», получает рабочее ограничение и непустое меню', () => {
    // ракообразных в демо-каталоге нет: распознанный тег даёт verified-free,
    // меню продолжает генерироваться (в отличие от нераспознанного тега)
    const { tag, matched } = resolveRestrictionTag('креветки');
    expect(matched).toBe(true);
    const m = baseMember({ id: 'a', restrictions: [{ tag, kind: 'allergy' }] });
    const week = buildWeek([m], 5, {});
    const filled = week.flat().filter((meal) => meal.byMember['a']);
    expect(filled.length).toBeGreaterThan(0);
    for (const r of soupPoolForFamily([m])) expect(blockedFor(r, m)).toBeUndefined();
    for (const r of hotPoolForFamily([m])) expect(blockedFor(r, m)).toBeUndefined();
  });
});

/* ==================== 7. Рецепт без конфликтов при полностью проверенном составе ==================== */

describe('verified-free остаётся только при полностью проверенном составе', () => {
  test('чистый рецепт + известный тег → verified-free и не блокируется', () => {
    const m = baseMember({ restrictions: [{ tag: 'молочное', kind: 'allergy' }] });
    const veg = RECIPES.find((r) => recipeAllergenStatus(r, 'молочное') === 'verified-free')!;
    expect(blockedFor(veg, m)).toBeUndefined();
  });
  test('если состав ингредиента неизвестен — статус опускается до unknown даже для известного тега', () => {
    const rice = PRODUCTS.find((p) => p.id === 'rice')!;
    const orig = rice.compositionKnown;
    rice.compositionKnown = false;
    const riceRecipe = RECIPES.find((r) => r.ingredients.some((i) => i.productId === 'rice'))!;
    expect(recipeAllergenStatus(riceRecipe, 'соя')).toBe('unknown');
    rice.compositionKnown = orig;
  });
  test('неизвестный тег НЕ пропускает рецепт, даже если все ингредиенты известны', () => {
    // Ключевой P0-сценарий: известный состав не даёт права отвечать за неизвестный тег
    const clean = RECIPES.find((r) => recipeAllergenStatus(r, 'соя') === 'verified-free')!;
    expect(recipeAllergenStatus(clean, 'манго')).toBe('unknown');
  });
});
