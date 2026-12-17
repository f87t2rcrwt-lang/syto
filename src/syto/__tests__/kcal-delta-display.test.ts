import { test, expect, describe } from 'bun:test';
import type { Member, PlannedMeal } from '../lib/types';
import {
  buildWeek, mealKcalForMember, mealKcalTargetForMember, mealKcalDeltaForMember,
  kcalDeltaVisible, mealSideForMember, mealForMember, memberKcal, memberSlotPool,
  familySlotPool, SLOT_SHARE,
} from '../lib/nutrition';

/**
 * P0.1 — отклонение калорийности порции доезжает до UI.
 *
 * solvePortions всегда возвращал факт (mainKcal/sideKcal/targetKcal/deltaKcal),
 * но buildWeek выбрасывал его: UI показывал калорийность порции без цели,
 * и недостижимая цель выглядела как обычный приём пищи. Теперь PlannedMeal
 * несёт kcalTargetByMember/kcalDeltaByMember, а Week/Today показывают бейдж
 * заметного отклонения (≥ 50 ккал и ≥ 10% цели).
 */

const baseMember = (over: Partial<Member> = {}): Member => ({
  id: 't', name: 'T', emoji: '🧑', avatarMode: 'illustration', role: 'other',
  sex: 'm', age: 30, weight: 70, height: 175, activity: 1.6, goal: 'keep',
  restrictions: [], allergies: [], dislikes: [],
  ...over,
});

describe('P0.1: buildWeek переносит цель и отклонение в PlannedMeal', () => {
  test('каждому человеку с блюдом известны target и delta, delta согласована с фактом', () => {
    const family = [baseMember({ id: 'a' }), baseMember({ id: 'kid', age: 6, weight: 20, height: 115 })];
    const week = buildWeek(family, 42, {});
    let withDish = 0;
    for (const day of week) {
      for (const meal of day) {
        for (const m of family) {
          if (!meal.byMember[m.id]) continue;
          withDish++;
          const target = mealKcalTargetForMember(meal, m.id);
          const delta = mealKcalDeltaForMember(meal, m.id);
          expect(target).toBeDefined();
          expect(delta).toBeDefined();
          // согласованность: факт − цель = delta (±1 от округления факта)
          const fact = mealKcalForMember(meal, m.id);
          expect(Math.abs((fact - (target as number)) - (delta as number))).toBeLessThanOrEqual(1);
        }
      }
    }
    expect(withDish).toBeGreaterThan(40); // неделя семьи: 28 слотов × 2 человека, почти все с блюдами
  });

  test('target совпадает с нормой слота × аппетит', () => {
    const big = baseMember({ id: 'big', weight: 95, height: 190, appetite: 1.2 });
    const week = buildWeek([big], 7, {});
    const expected = Math.round(memberKcal(big) * SLOT_SHARE.lunch * 1.2);
    for (const day of week) {
      const meal = day.find((m) => m.slot === 'lunch')!;
      if (!meal.byMember['big']) continue;
      expect(mealKcalTargetForMember(meal, 'big')).toBe(expected);
      break;
    }
  });

  test('недостижимая цель видна в PlannedMeal: лёгкое блюдо на максимуме граммовки → delta < 0', () => {
    const big = baseMember({ id: 'big', age: 35, weight: 110, height: 195, activity: 1.8, appetite: 1.2 });
    // самое низкокалорийное блюдо из его завтракного пула: даже максимум граммовки
    // не дотягивает до цели крупного человека
    const pool = memberSlotPool('breakfast', big);
    const lightest = [...pool].sort((x, y) => x.kcal100 - y.kcal100)[0];
    expect(lightest).toBeDefined();
    const swapped = buildWeek([big], 3, { '0:breakfast:big': lightest.id });
    const meal = swapped[0].find((m) => m.slot === 'breakfast')!;
    expect(meal.byMember['big']).toBe(lightest.id);
    const target = mealKcalTargetForMember(meal, 'big')!;
    const delta = mealKcalDeltaForMember(meal, 'big')!;
    expect(mealKcalForMember(meal, 'big')).toBeLessThan(target); // цель недостижима
    expect(delta).toBeLessThan(0); // недобор честно передан в UI
    expect(Math.abs(mealKcalForMember(meal, 'big') - target - delta)).toBeLessThanOrEqual(1);
  });

  test('замена обновляет цель и отклонение (личная и семейная)', () => {
    const family = [baseMember({ id: 'a' }), baseMember({ id: 'b' })];
    // личная замена: блюдо берём из ЛИЧНОГО ужинного пула, иначе замена невалидна
    const dinnerPool = memberSlotPool('dinner', family[0]);
    const dinnerId = dinnerPool[0].id;
    const personalWeek = buildWeek(family, 9, { ['1:dinner:a']: dinnerId });
    const mealA = personalWeek[1].find((m) => m.slot === 'dinner')!;
    expect(mealA.byMember['a']).toBe(dinnerId);
    expect(mealA.kcalDeltaByMember?.['a']).toBeDefined();
    // семейная замена: блюдо из семейного обеденного пула; у b нет личной —
    // её цель/отклонение пересчитаны под новое блюдо
    const lunchId = familySlotPool('lunch', family)[0].id;
    const famWeek = buildWeek(family, 9, { ['2:lunch']: lunchId });
    const mealF = famWeek[2].find((m) => m.slot === 'lunch')!;
    expect(mealF.byMember['a']).toBe(lunchId);
    expect(mealF.byMember['b']).toBe(lunchId);
    const targetB = mealF.kcalTargetByMember?.['b'];
    const deltaB = mealF.kcalDeltaByMember?.['b'];
    expect(targetB).toBeDefined();
    expect(Number.isFinite(deltaB as number)).toBe(true);
    expect(Math.abs(mealKcalForMember(mealF, 'b') - (targetB as number) - (deltaB as number))).toBeLessThanOrEqual(1);
  });
});

describe('P0.1: отображение отклонения — порог и обратная совместимость', () => {
  test('kcalDeltaVisible: показываем только заметное отклонение (≥50 ккал и ≥10% цели)', () => {
    const m = baseMember({ id: 'v' });
    const meal: PlannedMeal = buildWeek([m], 5, {})[0][0];
    // синтетика поверх реального слота: большое отклонение → видно
    const bigDelta = { ...meal, kcalTargetByMember: { v: 500 }, kcalDeltaByMember: { v: -170 } };
    expect(kcalDeltaVisible(bigDelta, 'v')).toBe(true);
    // мелкое отклонение → не видно
    const smallDelta = { ...meal, kcalTargetByMember: { v: 500 }, kcalDeltaByMember: { v: -20 } };
    expect(kcalDeltaVisible(smallDelta, 'v')).toBe(false);
    // порог 50 ккал: 45 ккал при цели 600 (7.5% < 10%) → не видно
    const smallOver = { ...meal, kcalTargetByMember: { v: 600 }, kcalDeltaByMember: { v: 45 } };
    expect(kcalDeltaVisible(smallOver, 'v')).toBe(false);
    // 50-ккал порог пройден, 10%-порог тоже: 55 ккал при цели 300 (18%) → видно
    const midDelta = { ...meal, kcalTargetByMember: { v: 300 }, kcalDeltaByMember: { v: 55 } };
    expect(kcalDeltaVisible(midDelta, 'v')).toBe(true);
    // +10% цели → видно
    const overDelta = { ...meal, kcalTargetByMember: { v: 600 }, kcalDeltaByMember: { v: 70 } };
    expect(kcalDeltaVisible(overDelta, 'v')).toBe(true);
  });

  test('старые недели без новых полей не ломают хелперы (undefined, бейдж скрыт)', () => {
    const m = baseMember({ id: 'old' });
    const meal: PlannedMeal = buildWeek([m], 5, {})[0][0];
    const legacy = { ...meal, kcalTargetByMember: undefined, kcalDeltaByMember: undefined };
    expect(mealKcalTargetForMember(legacy, 'old')).toBeUndefined();
    expect(mealKcalDeltaForMember(legacy, 'old')).toBeUndefined();
    expect(kcalDeltaVisible(legacy, 'old')).toBe(false);
  });

  test('нулевое дополнение не показывается как блюдо (sideG = 0 → side null)', () => {
    // Требование P0.1: нулевая порция дополнения не выглядит полноценным блюдом.
    const fake = {
      slot: 'lunch', shared: true,
      byMember: { kid: 'omelet' }, gramsByMember: { kid: 200 },
      side: { byMember: { kid: 'grechka-otvarnaya' }, gramsByMember: { kid: 0 } },
      kcalTargetByMember: { kid: 400 }, kcalDeltaByMember: { kid: 0 },
    } as unknown as PlannedMeal;
    expect(mealSideForMember(fake, 'kid')).toBeNull();
    // в калориях человека нулевое дополнение не участвует
    const omelet = mealForMember(fake, 'kid');
    expect(omelet).not.toBeNull();
    expect(mealKcalForMember(fake, 'kid')).toBe(Math.round((200 * (omelet as { kcal100: number }).kcal100) / 100));
  });
});
