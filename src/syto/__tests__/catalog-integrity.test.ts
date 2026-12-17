import { test, expect, describe } from 'bun:test';
import { existsSync } from 'node:fs';
import { join } from 'node:path';
import { ALL_RECIPES } from '../data/recipes';
import { CATALOG } from '../data/dishCatalog';
import { PART_PHOTOS, PART_PHOTOS_FALLBACK } from '../data/dishPhotos';
import { PRODUCTS } from '../data/products';
import { buildWeek, memberSlotPool, familySlotPool, blockedFor } from '../lib/nutrition';
import type { Member, Recipe } from '../lib/types';

const ROOT = join(import.meta.dir, '..', '..', '..'); // src/syto/__tests__ → корень проекта
const INDIVIDUAL_DIR = join(ROOT, 'public', 'dishes', 'individual');
const THUMBS_DIR = join(INDIVIDUAL_DIR, 'thumbs');
const DISHES_DIR = join(ROOT, 'public', 'dishes');
const DISHES_THUMBS_DIR = join(DISHES_DIR, 'thumbs');

const baseMember = (over: Partial<Member> = {}): Member => ({
  id: 't', name: 'T', emoji: '🧑', avatarMode: 'illustration', role: 'other',
  sex: 'm', age: 30, weight: 70, height: 175, activity: 1.6, goal: 'keep',
  restrictions: [], allergies: [], dislikes: [],
  ...over,
});

const SLOTS = ['breakfast', 'lunch', 'dinner', 'snack'] as const;

/* ==================== Целостность каталога ==================== */

describe('целостность каталога — идентификаторы и состав', () => {
  test('все id рецептов уникальны', () => {
    const ids = ALL_RECIPES.map((r) => r.id);
    expect(new Set(ids).size).toBe(ids.length);
  });
  test('каталог содержит 1820 сгенерированных блюд (все составные комбинации, P0.1) + 68 авторских', () => {
    expect(CATALOG.length).toBe(1820);
    expect(ALL_RECIPES.length).toBe(1888);
  });
  test('каждый ingredient.productId существует в справочнике продуктов', () => {
    const productIds = new Set(PRODUCTS.map((p) => p.id));
    for (const r of ALL_RECIPES) {
      for (const ing of r.ingredients) {
        expect(productIds.has(ing.productId)).toBe(true);
      }
    }
  });
  test('граммовки положительные, БЖУ корректные, состав и шаги не пустые', () => {
    for (const r of ALL_RECIPES) {
      expect(r.title.length).toBeGreaterThan(0);
      expect(r.kcal100).toBeGreaterThan(0);
      expect(r.baseGrams).toBeGreaterThan(0);
      expect(r.ingredients.length).toBeGreaterThan(0);
      expect(r.steps.length).toBeGreaterThan(0);
      for (const ing of r.ingredients) {
        expect(ing.grams).toBeGreaterThan(0);
      }
      expect(SLOTS).toContain(r.slot as (typeof SLOTS)[number]);
    }
  });
  test('составные тарелки объявляют части и ссылаются на фото основного блюда', () => {
    for (const r of CATALOG.filter((x) => x.parts)) {
      expect(r.parts!.main.length).toBeGreaterThan(0);
      expect(r.photoId).toBeTruthy();
      expect(r.tags).toContain('горячее');
      // слоты распределены по чётности индекса — нет перекоса в один слот
      expect(['lunch', 'dinner']).toContain(r.slot);
    }
  });
});

/* ==================== Равномерность комбинаций (P0: был последовательный slice) ==================== */

describe('распределение составных тарелок равномерно по основным блюдам', () => {
  test('каждое основное блюдо участвует в полных тарелках (гарнир+салат)', () => {
    const fullByMain = new Map<string, number>();
    for (const r of CATALOG.filter((x) => x.parts?.side && x.parts?.salad)) {
      fullByMain.set(r.parts!.main, (fullByMain.get(r.parts!.main) ?? 0) + 1);
    }
    expect(fullByMain.size).toBe(22); // все основные блюда представлены
    const counts = [...fullByMain.values()];
    // P0.1: генерируются ВСЕ 22×16×3 комбинации — распределение идеально (48 у каждого).
    // Стабильность ID прежних рецептов важнее компактности каталога (обрезка slice в 1569794
    // удаляла 181 ID и ломала сохранённые замены — см. id-stability.test.ts).
    expect(Math.min(...counts)).toBe(48);
    expect(Math.max(...counts)).toBe(48);
  });
  test('вариации на основное блюдо распределены без перекоса (по 73 у каждого)', () => {
    const byMain = new Map<string, number>();
    for (const r of CATALOG.filter((x) => x.parts)) {
      byMain.set(r.parts!.main, (byMain.get(r.parts!.main) ?? 0) + 1);
    }
    const counts = [...byMain.values()];
    expect(Math.min(...counts)).toBe(73); // 16 гарниров + 9 салатов + 48 полных тарелок
    expect(Math.max(...counts)).toBe(73);
  });
});

/* ==================== Фотографии ==================== */

describe('целостность фотографий блюд', () => {
  test('карта PART_PHOTOS покрывает все photoId каталога, файлы существуют на диске', () => {
    const photoIds = new Set(ALL_RECIPES.map((r) => r.photoId).filter(Boolean) as string[]);
    expect(photoIds.size).toBeGreaterThan(200);
    for (const id of photoIds) {
      expect(PART_PHOTOS[id]).toBeDefined();
      expect(existsSync(join(INDIVIDUAL_DIR, `${id}.jpg`))).toBe(true);
      expect(existsSync(join(THUMBS_DIR, `${id}.jpg`))).toBe(true);
    }
  });
  test('записи PART_PHOTOS указывают на существующие файлы', () => {
    for (const [id, entry] of Object.entries(PART_PHOTOS)) {
      expect(entry.med).toBe(`/dishes/individual/${id}.jpg`);
      expect(entry.thumb).toBe(`/dishes/individual/thumbs/${id}.jpg`);
      expect(existsSync(join(ROOT, 'public', entry.med.slice(1)))).toBe(true);
      expect(existsSync(join(ROOT, 'public', entry.thumb.slice(1)))).toBe(true);
    }
  });
  test('запасные маппинги PART_PHOTOS_FALLBACK указывают на существующие авторские фото', () => {
    for (const [, entry] of Object.entries(PART_PHOTOS_FALLBACK)) {
      expect(existsSync(join(ROOT, 'public', entry.med.slice(1)))).toBe(true);
      expect(existsSync(join(ROOT, 'public', entry.thumb.slice(1)))).toBe(true);
    }
  });
});

/* ==================== Детерминизм генератора ==================== */

describe('детерминированная генерация (seed)', () => {
  const family = [
    baseMember({ id: 'a' }),
    baseMember({ id: 'kid', age: 8, weight: 26, height: 130 }),
    baseMember({ id: 'b', restrictions: [{ tag: 'грибы', kind: 'hate' }] }),
  ];
  test('один и тот же seed → побайтово одинаковая неделя', () => {
    const w1 = buildWeek(family, 42, {});
    const w2 = buildWeek(family, 42, {});
    expect(JSON.stringify(w1)).toBe(JSON.stringify(w2));
  });
  test('замены не сдвигают базовую неделю: замена меняет ровно свою ячейку', () => {
    const base = buildWeek(family, 42, {});
    const pool = memberSlotPool('breakfast', family[2]);
    const swapped = buildWeek(family, 42, { '3:dinner:b': pool[0].id });
    for (let day = 0; day < 7; day++) {
      for (const mealBase of base[day]) {
        const mealSwap = swapped[day].find((m) => m.slot === mealBase.slot)!;
        const isTargetCell = day === 3 && mealBase.slot === 'dinner';
        if (!isTargetCell) {
          expect(mealSwap.byMember['b']).toBe(mealBase.byMember['b']);
        }
        expect(mealSwap.byMember['a']).toBe(mealBase.byMember['a']);
        expect(mealSwap.byMember['kid']).toBe(mealBase.byMember['kid']);
      }
    }
  });
  test('жёсткая аллергия исключает рецепты из всех пулов (безопасность > выбора)', () => {
    const allergic = baseMember({ id: 'a', restrictions: [{ tag: 'молочное', kind: 'allergy' }] });
    const healthy = baseMember({ id: 'b' });
    const members = [allergic, healthy];
    const isSafe = (r: Recipe, m: Member) => !blockedFor(r, m);
    for (const slot of SLOTS) {
      for (const r of familySlotPool(slot, members)) {
        expect(isSafe(r, allergic)).toBe(true);
        expect(isSafe(r, healthy)).toBe(true);
      }
    }
    const week = buildWeek(members, 9, {});
    for (const day of week) {
      for (const meal of day) {
        for (const id of ['a', 'b']) {
          const rid = meal.byMember[id];
          if (!rid) continue;
          const sideId = meal.side?.byMember[id];
          const main = ALL_RECIPES.find((r) => r.id === rid)!;
          expect(isSafe(main, allergic)).toBe(true);
          if (sideId) {
            const side = ALL_RECIPES.find((r) => r.id === sideId)!;
            expect(isSafe(side, allergic)).toBe(true);
          }
        }
      }
    }
  });
});
