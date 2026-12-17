import { test, expect, describe } from 'bun:test';
import type { Member } from '../lib/types';
import {
  softHitFor, blockedFor, buildWeek, mealSideForMember, mealForMember,
  soupPoolForFamily, soupPoolFor, hotPoolForFamily, hotPoolFor,
  saladSidePoolForFamily, saladSidePoolFor, familySlotPool, memberSlotPool,
} from '../lib/nutrition';
import { ALL_RECIPES } from '../data/recipes';

const baseMember = (over: Partial<Member> = {}): Member => ({
  id: 't', name: 'T', emoji: '🧑', avatarMode: 'illustration', role: 'other',
  sex: 'm', age: 30, weight: 70, height: 175, activity: 1.6, goal: 'keep',
  restrictions: [], allergies: [], dislikes: [],
  ...over,
});

const hates = (tag: string, id = 't') => baseMember({ id, restrictions: [{ tag, kind: 'hate' }] });

/** Пул содержит мягко-свободные рецепты? */
const hasSoftFree = (pool: ReturnType<typeof soupPoolForFamily>, m: Member) =>
  pool.some((r) => !softHitFor(r, m));

/* ==================== Супы ==================== */

describe('мягкие ограничения — супы (семейный пул)', () => {
  test('супы с «грибами» исключены, пока есть мягко-свободные альтернативы', () => {
    const m = hates('грибы');
    const pool = soupPoolForFamily([m]);
    expect(pool.length).toBeGreaterThan(0);
    // мягко-свободные супы существуют → пул НЕ должен содержать грибы
    const softFreeCount = ALL_RECIPES.filter((r) =>
      r.tags.includes('суп') && !blockedFor(r, m) && !softHitFor(r, m)).length;
    expect(softFreeCount).toBeGreaterThan(0);
    expect(hasSoftFree(pool, m)).toBe(true);
    for (const r of pool) expect(softHitFor(r, m)).toBeUndefined();
  });
  test('личный пул супов согласован с семейным (тот же приоритет мягких)', () => {
    const m = hates('грибы');
    for (const r of soupPoolFor(m)) expect(softHitFor(r, m)).toBeUndefined();
  });
  test('если ВСЕ супы мягко-конфликтны — fallback на жёстко-безопасные (не пустой пул)', () => {
    // hate на тег «суп» бьёт в каждый суп (тег рецепта) → мягко-свободных нет
    const m = hates('суп');
    const pool = soupPoolForFamily([m]);
    expect(pool.length).toBeGreaterThan(0);
    for (const r of pool) expect(blockedFor(r, m)).toBeUndefined();
  });
  test('жёсткие ограничения не обходятся fallback: аллергик получает только безопасные супы', () => {
    const m = baseMember({
      id: 't', restrictions: [
        { tag: 'молочное', kind: 'allergy' }, // жёсткое
        { tag: 'суп', kind: 'hate' },         // мягкое на всё → гарантированный fallback
      ],
    });
    for (const r of soupPoolForFamily([m])) {
      expect(blockedFor(r, m)).toBeUndefined(); // молочное НЕ просочилось
    }
  });
});

/* ==================== Горячие блюда ==================== */

describe('мягкие ограничения — горячие блюда (семейный пул)', () => {
  test('hotPoolForFamily приоритизирует мягко-свободные (раньше soft игнорировался в семейном пуле)', () => {
    const m = hates('грибы');
    const pool = hotPoolForFamily([m], 'dinner');
    expect(pool.length).toBeGreaterThan(0);
    const softFreeCount = ALL_RECIPES.filter((r) =>
      r.slot === 'dinner' && r.tags.includes('горячее') && !blockedFor(r, m) && !softHitFor(r, m)).length;
    if (softFreeCount > 0) {
      for (const r of pool) expect(softHitFor(r, m)).toBeUndefined();
    }
  });
  test('hotPoolFor (личный) — согласован', () => {
    const m = hates('грибы');
    const softFreeCount = ALL_RECIPES.filter((r) =>
      r.slot === 'dinner' && r.tags.includes('горячее') && !blockedFor(r, m) && !softHitFor(r, m)).length;
    const pool = hotPoolFor(m, 'dinner');
    if (softFreeCount > 0) {
      for (const r of pool) expect(softHitFor(r, m)).toBeUndefined();
    }
  });
  test('жёсткие ограничения имеют приоритет: аллергия не обходится через мягкий fallback', () => {
    const m = baseMember({
      id: 't', restrictions: [
        { tag: 'глютен', kind: 'allergy' },
        { tag: 'суп', kind: 'hate' },
      ],
    });
    for (const r of hotPoolForFamily([m], 'lunch')) {
      expect(blockedFor(r, m)).toBeUndefined();
    }
  });
});

/* ==================== Салаты и гарниры ==================== */

describe('мягкие ограничения — салаты/гарниры (семейный пул)', () => {
  test('saladSidePoolForFamily исключает мягкие конфликты, пока есть альтернативы', () => {
    const m = hates('капуста');
    const pool = saladSidePoolForFamily([m]);
    const softFreeCount = ALL_RECIPES.filter((r) =>
      r.tags.includes('салат') && r.kcal100 <= 160 && !blockedFor(r, m) && !softHitFor(r, m)).length;
    expect(softFreeCount).toBeGreaterThan(0);
    for (const r of pool) expect(softHitFor(r, m)).toBeUndefined();
  });
  test('saladSidePoolFor (личный) — согласован', () => {
    const m = hates('капуста');
    for (const r of saladSidePoolFor(m)) expect(softHitFor(r, m)).toBeUndefined();
  });
});

/* ==================== Завтраки/перекусы (familySlotPool) ==================== */

describe('мягкие ограничения — завтраки и перекусы', () => {
  test('memberSlotPool приоритизирует мягко-свободные', () => {
    const m = hates('брокколи');
    const pool = memberSlotPool('breakfast', m);
    const softFreeCount = ALL_RECIPES.filter((r) =>
      r.slot === 'breakfast' && !r.tags.includes('напиток') && !blockedFor(r, m) && !softHitFor(r, m)).length;
    expect(softFreeCount).toBeGreaterThan(0);
    for (const r of pool) expect(softHitFor(r, m)).toBeUndefined();
  });
  test('familySlotPool (жёсткий базовый) — основа для мягкой фильтрации в buildBaseWeek', () => {
    const m = hates('брокколи');
    const pool = familySlotPool('breakfast', [m]);
    expect(pool.length).toBeGreaterThan(0);
    for (const r of pool) expect(blockedFor(r, m)).toBeUndefined();
  });
});

/* ==================== Интеграция: buildWeek ==================== */

describe('мягкие ограничения в готовой неделе (общий режим)', () => {
  test('ни одно общее блюдо (основное и дополнение) не бьёт мягкие ограничения, пока есть альтернативы', () => {
    const misha = hates('грибы', 'misha');
    const anna = baseMember({ id: 'anna' });
    const week = buildWeek([misha, anna], 42, {});
    let checked = 0;
    for (const day of week) {
      for (const meal of day) {
        const main = mealForMember(meal, 'misha');
        if (main && meal.shared) {
          expect(softHitFor(main, misha)).toBeUndefined();
          checked++;
        }
        const side = mealSideForMember(meal, 'misha');
        if (side && meal.shared) {
          expect(softHitFor(side, misha)).toBeUndefined();
          checked++;
        }
      }
    }
    expect(checked).toBeGreaterThan(20); // неделя реально заполнена общими блюдами
  });
  test('жёсткая аллергия одного участника не просачивается в общие блюда', () => {
    const kid = baseMember({ id: 'kid', age: 8, weight: 26, height: 130, restrictions: [{ tag: 'молочное', kind: 'allergy' }] });
    const dad = baseMember({ id: 'dad' });
    const week = buildWeek([kid, dad], 7, {});
    for (const day of week) {
      for (const meal of day) {
        for (const id of [kid.id, dad.id]) {
          const main = mealForMember(meal, id);
          if (main) expect(blockedFor(main, id === 'kid' ? kid : dad)).toBeUndefined();
          const side = mealSideForMember(meal, id);
          if (side) expect(blockedFor(side, id === 'kid' ? kid : dad)).toBeUndefined();
        }
      }
    }
  });
  test('замена одного человека не меняет ячейки остальных (двухфазная схема сохранена)', () => {
    const a = baseMember({ id: 'a' });
    const b = baseMember({ id: 'b' });
    const base = buildWeek([a, b], 11, {});
    const pool = memberSlotPool('breakfast', b);
    const target = pool[0];
    const swapped = buildWeek([a, b], 11, { '0:breakfast:b': target.id });
    for (let day = 0; day < 7; day++) {
      for (const mealBase of base[day]) {
        const mealSwapped = swapped[day].find((m) => m.slot === mealBase.slot)!;
        if (day === 0 && mealBase.slot === 'breakfast') {
          expect(mealSwapped.byMember['b']).toBe(target.id); // замена применилась
        } else {
          expect(mealSwapped.byMember['b']).toBe(mealBase.byMember['b']); // остальные ячейки b не тронуты
        }
        expect(mealSwapped.byMember['a']).toBe(mealBase.byMember['a']); // ячейки a не тронуты вообще
      }
    }
  });
});
