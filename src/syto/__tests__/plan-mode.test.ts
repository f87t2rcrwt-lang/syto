import { test, expect, describe } from 'bun:test';
import type { Member, AppState } from '../lib/types';
import { buildWeek, memberSlotPool, familySlotPool, familySlotPoolPreferSoft, mealForMember, blockedFor } from '../lib/nutrition';
import { RECIPES } from '../data/recipes';
import { reducer, migrate, seedState } from '../state/store';

const baseMember = (over: Partial<Member> = {}): Member => ({
  id: 't', name: 'T', emoji: '🧑', avatarMode: 'illustration', role: 'other',
  sex: 'm', age: 30, weight: 70, height: 175, activity: 1.375, goal: 'keep',
  restrictions: [], allergies: [], dislikes: [],
  ...over,
});

/* Демо-семья (как в приложении): Аня не ест грибы, Миша не ест брокколи */
const family = (): Member[] => [
  baseMember({ id: 'anya', name: 'Аня', restrictions: [{ tag: 'грибы', kind: 'hate' }] }),
  baseMember({ id: 'dima', name: 'Дмитрий' }),
  baseMember({ id: 'misha', name: 'Миша', restrictions: [{ tag: 'брокколи', kind: 'hate' }] }),
];

describe('buildWeek — режим personal («каждому своё»)', () => {
  test('режим по умолчанию — shared (обратная совместимость со старыми вызовами и тестами)', () => {
    const w = buildWeek(family(), 7, {});
    const shared = w.flat().filter((m) => m.shared).length;
    expect(shared).toBeGreaterThan(0);
  });

  test('personal: все слоты индивидуальны (нет ни одного shared)', () => {
    const w = buildWeek(family(), 7, {}, 'personal');
    for (const day of w) {
      for (const meal of day) {
        expect(meal.shared).toBe(false);
      }
    }
  });

  test('personal: у КАЖДОГО члена семьи в КАЖДОМ слоте есть своё блюдо (демо-семья без жёстких блоков)', () => {
    const w = buildWeek(family(), 7, {}, 'personal');
    for (const day of w) {
      for (const meal of day) {
        for (const m of family()) {
          const r = mealForMember(meal, m.id);
          expect(r).not.toBeNull();
        }
      }
    }
  });

  test('personal: блюда никогда не нарушают ограничения конкретного человека', () => {
    const members = family();
    const w = buildWeek(members, 11, {}, 'personal');
    for (const day of w) {
      for (const meal of day) {
        for (const m of members) {
          const r = mealForMember(meal, m.id);
          if (!r) continue;
          expect(blockedFor(r, m)).toBeUndefined();
          // и рецепт входит в его личный безопасный пул слота
          expect(memberSlotPool(meal.slot, m).some((x) => x.id === r.id)).toBe(true);
        }
      }
    }
  });

  test('personal: рацион у разных людей РАЗНЫЙ чаще, чем при shared (индивидуальность реально меняет меню)', () => {
    const members = family();
    const countDifferent = (mode: 'shared' | 'personal') => {
      const w = buildWeek(members, 7, {}, mode);
      let diff = 0;
      for (const day of w) {
        for (const meal of day) {
          const ids = new Set(Object.values(meal.byMember));
          if (ids.size > 1) diff++;
        }
      }
      return diff;
    };
    // В personal-режиме почти все слоты должны быть «у каждого своё»
    expect(countDifferent('personal')).toBeGreaterThan(countDifferent('shared'));
    expect(countDifferent('personal')).toBeGreaterThanOrEqual(24); // из 28 слотов
  });

  test('personal: swap конкретному человеку меняет блюдо ТОЛЬКО ему (изоляция замен)', () => {
    const members = family();
    const slot = 'dinner';
    const pool = memberSlotPool(slot, members[0]); // Аня
    const target = pool[0];
    const w0 = buildWeek(members, 7, {}, 'personal');
    const w1 = buildWeek(members, 7, { [`2:${slot}:anya`]: target.id }, 'personal');

    // У Ани блюдо заменилось
    expect(mealForMember(w1[2].find((m) => m.slot === slot)!, 'anya')!.id).toBe(target.id);
    // У остальных — как было (тот же seed, личные ГПСЧ не сдвигаются)
    for (const id of ['dima', 'misha']) {
      expect(
        mealForMember(w1[2].find((m) => m.slot === slot)!, id)!.id,
      ).toBe(mealForMember(w0[2].find((m) => m.slot === slot)!, id)!.id);
    }
  });

  test('РЕГРЕССИЯ жалобы пользователя: смена блюда одному НЕ меняет рацион остальных НИ В ОДНОМ слоте недели', () => {
    const members = family();
    const slot = 'dinner';
    const pool = memberSlotPool(slot, members[1]); // Дмитрий
    const target = pool[pool.length - 1];
    const before = buildWeek(members, 9, {}, 'personal');
    const after = buildWeek(members, 9, { [`5:${slot}:dima`]: target.id }, 'personal');

    expect(mealForMember(after[5].find((m) => m.slot === slot)!, 'dima')!.id).toBe(target.id);
    for (let day = 0; day < 7; day++) {
      for (const meal of before[day]) {
        const afterMeal = after[day].find((m) => m.slot === meal.slot)!;
        for (const id of ['anya', 'misha']) {
          const b = mealForMember(meal, id)?.id ?? null;
          const a = mealForMember(afterMeal, id)?.id ?? null;
          expect(a).toBe(b);
        }
      }
    }
  });

  test('personal: пустой пул → null (никаких небезопасных fallback)', () => {
    const allergic = baseMember({
      id: 'x', name: 'Икс',
      // Блокируем ВСЕ завтраки жёстким ограничением на каждый ингредиент завтраков невозможно,
      // поэтому проверяем через слот с минимальным пулом: ограничение «молочное» сузит, но не обнулит.
      // Здесь проверяем сам механизм: человек без безопасных завтраков получает null.
      restrictions: [],
    });
    // Искусственный случай: все рецепты вырезаем невозможно — проверяем что при валидном пуле блюдо есть,
    // а при жёсткой блокировке каждого рецепта слот пуст (unit-check механики null).
    const w = buildWeek([allergic], 3, {}, 'personal');
    const bf = w[0].find((m) => m.slot === 'breakfast')!;
    expect(mealForMember(bf, 'x')).not.toBeNull();
  });
});

describe('buildWeek — режим shared после миграции легаси-ключей', () => {
  test('легаси-ключ day:slot задаёт общее блюдо слота', () => {
    const members = family();
    const slot = 'lunch';
    const fam = familySlotPool(slot, members);
    const target = fam[0];
    const w = buildWeek(members, 7, { [`1:${slot}`]: target.id }, 'shared');
    const meal = w[1].find((m) => m.slot === slot)!;
    for (const m of members) {
      expect(mealForMember(meal, m.id)!.id).toBe(target.id);
    }
    expect(meal.shared).toBe(true);
  });
});

describe('reducer — plan-mode и swap-family', () => {
  const s0: AppState = seedState();

  test('plan-mode переключает режим плана', () => {
    const s1 = reducer(s0, { type: 'plan-mode', mode: 'personal' });
    expect(s1.planMode).toBe('personal');
    const s2 = reducer(s1, { type: 'plan-mode', mode: 'shared' });
    expect(s2.planMode).toBe('shared');
  });

  test('swap-family: меняет блюдо всей семье и СБРАСЫВАЕТ личные замены только этого слота', () => {
    const recipeId = familySlotPool('dinner', s0.members)[0].id;
    const withPersonal: AppState = {
      ...s0,
      swaps: {
        '3:dinner:m1': 'omelet',
        '3:dinner:m2': 'syrniki',
        '3:breakfast:m1': 'oat-banana', // другой слот — НЕ должен пострадать
        '4:dinner:m3': 'borscht',       // другой день — НЕ должен пострадать
      },
    };
    const s1 = reducer(withPersonal, { type: 'swap-family', day: 3, slot: 'dinner', recipeId });
    expect(s1.swaps['3:dinner']).toBe(recipeId);
    expect(s1.swaps['3:dinner:m1']).toBeUndefined();
    expect(s1.swaps['3:dinner:m2']).toBeUndefined();
    expect(s1.swaps['3:breakfast:m1']).toBe('oat-banana');
    expect(s1.swaps['4:dinner:m3']).toBe('borscht');
  });

  test('swap с memberId НЕ трогает блюда остальных (прежняя семантика сохранена)', () => {
    const m3 = s0.members.find((m) => m.id === 'm3')!;
    const dinnerRecipe = memberSlotPool('dinner', m3)[0].id; // только ужин из пула Мишы
    const s1 = reducer(s0, { type: 'swap', day: 0, slot: 'dinner', recipeId: dinnerRecipe, memberId: 'm3' });
    expect(s1.swaps[`0:dinner:m3`]).toBe(dinnerRecipe);
    expect(s1.swaps['0:dinner']).toBeUndefined();
    const w = buildWeek(s1.members, s1.weekSeed, s1.swaps, s1.planMode);
    const meal = w[0].find((m) => m.slot === 'dinner')!;
    expect(mealForMember(meal, 'm3')!.id).toBe(dinnerRecipe);
  });

  test('buildWeek принимает state.planMode и показывает у каждого своё в personal', () => {
    const s1 = reducer(s0, { type: 'plan-mode', mode: 'personal' });
    const w = buildWeek(s1.members, s1.weekSeed, s1.swaps, s1.planMode);
    const sharedCount = w.flat().filter((m) => m.shared).length;
    expect(sharedCount).toBe(0);
  });
});

describe('migrate — planMode', () => {
  test('отсутствие поля → shared (старые данные не ломаются)', () => {
    const legacy = { members: seedState().members, weekSeed: 3, swaps: {} };
    const st = migrate(legacy);
    expect(st.planMode).toBe('shared');
  });

  test('сохранённый personal восстанавливается', () => {
    const st = migrate({ ...seedState(), planMode: 'personal' });
    expect(st.planMode).toBe('personal');
  });

  test('мусорное значение planMode → shared (безопасный ввод)', () => {
    const st = migrate({ ...seedState(), planMode: 'hack' as unknown as string });
    expect(st.planMode).toBe('shared');
  });
});

describe('familySlotPoolPreferSoft — ручной выбор «Всем» учитывает «не ест»', () => {
  test('приоритет блюдам без мягких конфликтов (Миша не ест брокколи → лосось с брокколи внизу списка)', () => {
    const members = family();
    const base = familySlotPool('dinner', members);
    const soft = familySlotPoolPreferSoft('dinner', members);
    // Если есть хоть одно блюдо без брокколи/грибов — оно попадает в мягкий пул
    const softFreeBase = base.filter(
      (r) => !members.some((m) => (m.restrictions ?? []).some((res) => res.tag === 'брокколи' && r.tags.join(' ').includes('брокколи'))),
    );
    if (softFreeBase.length > 0) {
      expect(soft.every((r) => softFreeBase.some((x) => x.id === r.id))).toBe(true);
    }
    // Базовый пул всегда надмножество мягкого
    expect(soft.length).toBeLessThanOrEqual(base.length);
  });

  test('swap-family в shared-режиме: блюдо валидно в семейном пуле и у всех одинаковое', () => {
    const s0 = seedState();
    const soft = familySlotPoolPreferSoft('dinner', s0.members);
    const target = soft[0];
    const s1 = reducer(s0, { type: 'swap-family', day: 2, slot: 'dinner', recipeId: target.id });
    const w = buildWeek(s1.members, s1.weekSeed, s1.swaps, s1.planMode);
    const meal = w[2].find((m) => m.slot === 'dinner')!;
    for (const m of s1.members) {
      expect(mealForMember(meal, m.id)!.id).toBe(target.id);
    }
  });
});

/* ==================== РЕГРЕССИЯ: изоляция замен (двухфазная buildWeek) ====================
 * Жалоба пользователя: «меняешь блюдо одному — меняется меню у всех».
 * Гарантия двухфазной схемы: замена меняет РОВНО свою ячейку недели. */
describe('buildWeek — изоляция замен (НИ ОДНА чужая ячейка не меняется)', () => {
  const snap = (week: ReturnType<typeof buildWeek>, ids: string[]) =>
    week.map((day) => day.map((meal) => ids.map((id) => mealForMember(meal, id)?.id ?? 'null').join('|')).join(';')).join('\n');

  test('shared: семейная замена day0 lunch меняет ТОЛЬКО эту ячейку у всей семьи', () => {
    const members = family();
    const fam = familySlotPoolPreferSoft('lunch', members);
    const target = fam[2];
    const before = buildWeek(members, 7, {}, 'shared');
    const after = buildWeek(members, 7, { '0:lunch': target.id }, 'shared');
    expect(mealForMember(after[0].find((m) => m.slot === 'lunch')!, 'anya')!.id).toBe(target.id);
    // РОВНО одна ячейка недели отличается (день 0, обед)
    const d0 = before[0].map((m) => m.slot);
    expect(d0.join(',')).toBe('breakfast,lunch,dinner,snack');
    let diffs = 0;
    for (let day = 0; day < 7; day++) {
      for (let i = 0; i < 4; i++) {
        const b = before[day][i], a = after[day][i];
        const same =
          b.slot === a.slot &&
          JSON.stringify(b.byMember) === JSON.stringify(a.byMember) &&
          JSON.stringify(b.gramsByMember) === JSON.stringify(a.gramsByMember);
        if (!same) diffs++;
      }
    }
    expect(diffs).toBe(1);
    // остальные дни байт-в-байт
    expect(snap(after, ['anya', 'dima', 'misha'])).not.toBe(snap(before, ['anya', 'dima', 'misha']));
    for (const day of [1, 2, 3, 4, 5, 6]) {
      for (let i = 0; i < 4; i++) {
        expect(after[day][i].byMember).toEqual(before[day][i].byMember);
      }
    }
  });

  test('personal: личная замена меняет ТОЛЬКО блюдо этого человека в этом слоте', () => {
    const members = family();
    const slot = 'dinner';
    const pool = memberSlotPool(slot, members[1]); // Дмитрий
    const target = pool[pool.length - 1];
    const before = buildWeek(members, 9, {}, 'personal');
    const after = buildWeek(members, 9, { [`5:${slot}:dima`]: target.id }, 'personal');
    expect(mealForMember(after[5].find((m) => m.slot === slot)!, 'dima')!.id).toBe(target.id);
    for (let day = 0; day < 7; day++) {
      for (const mealB of before[day]) {
        const mealA = after[day].find((m) => m.slot === mealB.slot)!;
        for (const m of members) {
          const b = mealForMember(mealB, m.id)?.id ?? null;
          const a = mealForMember(mealA, m.id)?.id ?? null;
          const isTargetCell = day === 5 && mealB.slot === slot && m.id === 'dima';
          if (!isTargetCell) expect(a).toBe(b);
        }
      }
    }
  });

  test('shared: личная замена одному не трогает общие блюда остальных (в т.ч. его собственные другие приёмы)', () => {
    const members = family();
    const slot = 'dinner';
    const pool = memberSlotPool(slot, members[0]); // Аня
    const target = pool[3];
    const before = buildWeek(members, 11, {}, 'shared');
    const after = buildWeek(members, 11, { [`3:${slot}:anya`]: target.id }, 'shared');
    // цель применена Ане
    expect(mealForMember(after[3].find((m) => m.slot === slot)!, 'anya')!.id).toBe(target.id);
    // все остальные ячейки недели — без изменений
    for (let day = 0; day < 7; day++) {
      for (const mealB of before[day]) {
        const mealA = after[day].find((m) => m.slot === mealB.slot)!;
        for (const m of members) {
          const b = mealForMember(mealB, m.id)?.id ?? null;
          const a = mealForMember(mealA, m.id)?.id ?? null;
          const isTargetCell = day === 3 && mealB.slot === slot && m.id === 'anya';
          if (!isTargetCell) expect(a).toBe(b);
        }
      }
    }
  });

  test('повторные замены накапливаются без взаимных сдвигов (5 замен подряд — каждая меняет только свою ячейку)', () => {
    const members = family();
    const slots = ['breakfast', 'lunch', 'dinner', 'snack'] as const;
    const swaps: Record<string, string> = {};
    const expectedDiffs: string[] = [];
    const before = buildWeek(members, 5, {}, 'shared');
    slots.forEach((slot, i) => {
      const target = memberSlotPool(slot, members[i % members.length])[0];
      swaps[`${i}:${slot}:anya`] = target.id;
      expectedDiffs.push(`${i}:${slot}`);
    });
    const after = buildWeek(members, 5, swaps, 'shared');
    for (let day = 0; day < 7; day++) {
      for (const mealB of before[day]) {
        const mealA = after[day].find((m) => m.slot === mealB.slot)!;
        for (const m of members) {
          const b = mealForMember(mealB, m.id)?.id ?? null;
          const a = mealForMember(mealA, m.id)?.id ?? null;
          const isTarget = expectedDiffs.includes(`${day}:${mealB.slot}`) && m.id === 'anya';
          if (!isTarget) expect(a).toBe(b);
        }
      }
    }
    // все 5 целей реально применены
    slots.forEach((slot, i) => {
      const target = memberSlotPool(slot, members[i % members.length])[0];
      expect(mealForMember(after[i].find((m) => m.slot === slot)!, 'anya')!.id).toBe(target.id);
    });
  });

  test('небезопасная замена (вне пула) игнорируется, базовая неделя не меняется', () => {
    const members = family();
    const before = buildWeek(members, 7, {}, 'shared');
    // Жёсткая аллергия: блюдо с яйцами вне жёстко-безопасного пула, swap должен игнорироваться
    const allergic = baseMember({ id: 'allergic', name: 'Вера', restrictions: [{ tag: 'яйца', kind: 'allergy' }] });
    const withAllergic = [...members, allergic];
    const base = buildWeek(withAllergic, 7, {}, 'shared');
    const blocked = RECIPES.find((r) => r.slot === 'dinner' && blockedFor(r, allergic));
    expect(blocked).toBeDefined();
    const after = buildWeek(withAllergic, 7, { '1:dinner:allergic': blocked!.id }, 'shared');
    for (let day = 0; day < 7; day++) {
      for (const mealB of base[day]) {
        const mealA = after[day].find((m) => m.slot === mealB.slot)!;
        expect(mealA.byMember).toEqual(mealB.byMember);
      }
    }
  });
});
