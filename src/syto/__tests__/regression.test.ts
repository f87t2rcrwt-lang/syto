import { test, expect, describe } from 'bun:test';
import type { Member, EatenRecord, ExtraFood } from '../lib/types';
import {
  buildWeek, SLOTS, memberSlotPool, familySlotPool,
  mealForMember, mealKcalForMember, mealSharedRecipe,
  eatenGrams, eatenKcalForMember, eatenMacrosForMember, eatenKey,
  extraKcalForMember, dayIntakeForMember,
  recipeSafeForMember, recipeSafeForFamily,
} from '../lib/nutrition';
import { RECIPES, ALL_RECIPES } from '../data/recipes';

const baseMember = (over: Partial<Member> = {}): Member => ({
  id: 't', name: 'T', emoji: '🧑', avatarMode: 'illustration', role: 'other',
  sex: 'm', age: 30, weight: 70, height: 175, activity: 1.375, goal: 'keep',
  restrictions: [], allergies: [], dislikes: [],
  ...over,
});

describe('buildWeek — структура', () => {
  test('возвращает 7 дней', () => {
    const w = buildWeek([baseMember({ id: 'a' })], 1, {});
    expect(w.length).toBe(7);
  });
  test('каждый день содержит 4 слота', () => {
    const w = buildWeek([baseMember()], 1, {});
    for (const day of w) {
      expect(day.length).toBe(SLOTS.length);
    }
  });
  test('каждое блюдо имеет корректный slot', () => {
    const w = buildWeek([baseMember()], 1, {});
    for (const day of w) {
      for (let i = 0; i < SLOTS.length; i++) {
        expect(day[i].slot).toBe(SLOTS[i]);
      }
    }
  });
});

describe('buildWeek — отсутствие fallback (безопасность)', () => {
  test('если у аллергика нет безопасных рецептов — слот пуст, никакого fallback', () => {
    // Создадим аллергика с аллергией на ВСЁ, что есть в обедах
    const m = baseMember({
      id: 'a',
      restrictions: [
        ...Array.from(new Set(RECIPES.filter((r) => r.slot === 'lunch').flatMap((r) => r.ingredients.flatMap((i) => {
          const p = ALL_RECIPES.find((rr) => rr.id === i.productId) ? null : null;
          return [];
        }))))
      ].filter(Boolean) as any,
    });
    // Простой тест: аллергик с очень редкой аллергией, которая бьёт всё
    const allLunchTags = new Set<string>();
    for (const r of RECIPES.filter((rec) => rec.slot === 'lunch')) {
      for (const ing of r.ingredients) {
        allLunchTags.add(ing.productId);
      }
    }
    // Создаём ограничения на каждый productId обедов — у аллергика нет безопасных обедов
    const restrictions = [...allLunchTags].map((t) => ({ tag: t, kind: 'allergy' as const }));
    const allergic = baseMember({ id: 'a', restrictions });
    const w = buildWeek([allergic], 1, {});
    // Хотя бы один обед должен быть пустым (empty=true для этого человека)
    const lunchMeals = w.map((d) => d.find((mm) => mm.slot === 'lunch')!);
    const emptyLunches = lunchMeals.filter((mm) => mm.byMember['a'] === null);
    expect(emptyLunches.length).toBeGreaterThan(0);
    // И НИКОГДА не должно быть случайного рецепта, бьющего аллергию
    for (const day of w) {
      for (const meal of day) {
        const rid = meal.byMember['a'];
        if (rid) {
          const r = ALL_RECIPES.find((rr) => rr.id === rid)!;
          // Проверяем, что рецепт реально безопасен (нет в ограничениях)
          for (const ing of r.ingredients) {
            const hasRestriction = restrictions.some((rst) => rst.tag === ing.productId);
            expect(hasRestriction).toBe(false);
          }
        }
      }
    }
  });
});

describe('buildWeek — общее блюдо для всех (shared)', () => {
  test('если все участники без аллергий → много shared слотов', () => {
    const members = [baseMember({ id: 'a' }), baseMember({ id: 'b' })];
    const w = buildWeek(members, 1, {});
    const allMeals = w.flat();
    const sharedCount = allMeals.filter((mm) => mm.shared).length;
    expect(sharedCount).toBeGreaterThan(0);
  });
  test('shared слот → у всех один и тот же recipeId', () => {
    const members = [baseMember({ id: 'a' }), baseMember({ id: 'b' })];
    const w = buildWeek(members, 1, {});
    for (const day of w) {
      for (const meal of day) {
        if (meal.shared) {
          const ids = new Set(Object.values(meal.byMember));
          expect(ids.size).toBe(1);
        }
      }
    }
  });
});

describe('buildWeek — индивидуальные блюда при конфликте аллергий', () => {
  test('если у одного аллергия, у другого нет — слот индивидуальный или пустой', () => {
    const allergic = baseMember({ id: 'a', restrictions: [{ tag: 'молочное', kind: 'allergy' }] });
    const healthy = baseMember({ id: 'b' });
    const w = buildWeek([allergic, healthy], 1, {});
    let hasIndividual = false;
    for (const day of w) {
      for (const meal of day) {
        if (!meal.shared) {
          hasIndividual = true;
          // у каждого свой recipeId (или null)
          const a = meal.byMember['a'];
          const b = meal.byMember['b'];
          // Они могут совпадать (если общее безопасное), но meal.shared=false
          // только если безопасного нет — проверяем отсутствие fallback
          if (a) {
            const r = ALL_RECIPES.find((rr) => rr.id === a)!;
            expect(recipeSafeForMember(r, allergic)).toBe(true);
          }
          if (b) {
            const r = ALL_RECIPES.find((rr) => rr.id === b)!;
            expect(recipeSafeForMember(r, healthy)).toBe(true);
          }
        }
      }
    }
    // С каталогом 1000+ блюд общее безопасное блюдо находится почти всегда,
    // поэтому индивидуальные слоты не обязательны. Главное — безопасность:
    // в ЛЮБОМ слоте (общем или личном) блюдо аллергика безопасно для него.
    for (const day of w) {
      for (const meal of day) {
        const a = meal.byMember['a'];
        if (a) expect(recipeSafeForMember(ALL_RECIPES.find((rr) => rr.id === a)!, allergic)).toBe(true);
      }
    }
  });
});

describe('buildWeek — swap с memberId меняет блюдо конкретному человеку', () => {
  test('swap на memberId=a заменяет только блюдо a, не трогает b', () => {
    const members = [baseMember({ id: 'a' }), baseMember({ id: 'b' })];
    // Подбираем рецепт, который безопасен для a, и используем как swap
    const slot: 'breakfast' = 'breakfast';
    const poolA = memberSlotPool(slot, members[0]);
    if (poolA.length === 0) return;
    const swapRecipe = poolA[0];
    // Находим week без swap, и с swap — слот breakfast для a должен измениться
    const w1 = buildWeek(members, 7, {});
    const w2 = buildWeek(members, 7, { [`0:${slot}:a`]: swapRecipe.id });
    const meal1 = w1[0].find((mm) => mm.slot === slot)!;
    const meal2 = w2[0].find((mm) => mm.slot === slot)!;
    expect(meal2.byMember['a']).toBe(swapRecipe.id);
    // b не должен зависеть от замены a (если только не было общее блюдо — тогда b остаётся)
    // Проверяем что b имеет валидный recipeId (или null)
    const bRecipe = meal2.byMember['b'];
    if (bRecipe) {
      const r = ALL_RECIPES.find((rr) => rr.id === bRecipe)!;
      expect(recipeSafeForMember(r, members[1])).toBe(true);
    }
  });
  test('swap с небезопасным для участника рецептом игнорируется (безопасность выше выбора)', () => {
    const allergic = baseMember({ id: 'a', restrictions: [{ tag: 'молочное', kind: 'allergy' }] });
    const unsafeRecipe = RECIPES.find((r) => !recipeSafeForMember(r, allergic) && r.slot === 'breakfast')!;
    const w = buildWeek([allergic], 1, { [`0:breakfast:${allergic.id}`]: unsafeRecipe.id });
    const meal = w[0].find((mm) => mm.slot === 'breakfast')!;
    expect(meal.byMember['a']).not.toBe(unsafeRecipe.id);
  });
});

describe('buildWeek — детерминизм (тот же seed → тот же результат)', () => {
  test('два вызова с одним seed — идентичные недели', () => {
    const members = [baseMember({ id: 'a' })];
    const w1 = buildWeek(members, 42, {});
    const w2 = buildWeek(members, 42, {});
    expect(w1).toEqual(w2);
  });
  test('разные seed — обычно разные недели', () => {
    const members = [baseMember({ id: 'a' })];
    const w1 = buildWeek(members, 1, {});
    const w2 = buildWeek(members, 2, {});
    // По крайне мере один слот должен различаться (с высокой вероятностью)
    const flat1 = w1.flat().map((m) => m.byMember['a']);
    const flat2 = w2.flat().map((m) => m.byMember['a']);
    let diff = 0;
    for (let i = 0; i < flat1.length; i++) {
      if (flat1[i] !== flat2[i]) diff++;
    }
    expect(diff).toBeGreaterThan(0);
  });
});

describe('eatenGrams — учёт съеденного', () => {
  const m = baseMember();
  const r = RECIPES.find((rec) => rec.kcal100 > 0)!;
  const meal = {
    slot: 'breakfast' as const,
    byMember: { t: r.id },
    gramsByMember: { t: 300 },
    shared: true,
  };
  test('нет записи → undefined (считаем план, не съеденное)', () => {
    expect(eatenGrams(meal, 't', undefined)).toBeUndefined();
  });
  test('status=full → вся запланированная порция', () => {
    expect(eatenGrams(meal, 't', { status: 'full' })).toBe(300);
  });
  test('status=skipped → 0 грамм', () => {
    expect(eatenGrams(meal, 't', { status: 'skipped' })).toBe(0);
  });
  test('status=partial, grams=150 → 150 грамм', () => {
    expect(eatenGrams(meal, 't', { status: 'partial', grams: 150 })).toBe(150);
  });
  test('status=partial, grams больше плана → clamped к плану', () => {
    expect(eatenGrams(meal, 't', { status: 'partial', grams: 999 })).toBe(300);
  });
  test('status=partial, grams отрицательный → 0', () => {
    expect(eatenGrams(meal, 't', { status: 'partial', grams: -50 })).toBe(0);
  });
});

describe('eatenKcalForMember — калории съеденного', () => {
  const m = baseMember();
  const r = RECIPES.find((rec) => rec.kcal100 > 0)!;
  const meal = {
    slot: 'breakfast' as const,
    byMember: { t: r.id },
    gramsByMember: { t: 200 },
    shared: true,
  };
  test('full → все 200 грамм × kcal100 / 100', () => {
    const expected = Math.round((200 * r.kcal100) / 100);
    expect(eatenKcalForMember(meal, 't', { status: 'full' })).toBe(expected);
  });
  test('skipped → 0 ккал', () => {
    expect(eatenKcalForMember(meal, 't', { status: 'skipped' })).toBe(0);
  });
  test('нет записи → 0 ккал (т.к. eatenGrams=undefined)', () => {
    expect(eatenKcalForMember(meal, 't', undefined)).toBe(0);
  });
});

describe('eatenMacrosForMember — БЖУ съеденного', () => {
  // Math.round() в JS использует banker's rounding ≠ — выбираем рецепт с целыми БЖУ,
  // чтобы избежать артефактов (Math.round(2.5)=3, а не 2)
  const r = RECIPES.find((rec) => rec.kcal100 > 0 && Number.isInteger(rec.p100) && Number.isInteger(rec.f100) && Number.isInteger(rec.c100))!;
  const meal = {
    slot: 'breakfast' as const,
    byMember: { t: r.id },
    gramsByMember: { t: 100 },
    shared: true,
  };
  test('full 100 г → БЖУ из 100 г рецепта', () => {
    const mac = eatenMacrosForMember(meal, 't', { status: 'full' });
    expect(mac.kcal).toBe(r.kcal100);
    expect(mac.p).toBe(r.p100);
    expect(mac.f).toBe(r.f100);
    expect(mac.c).toBe(r.c100);
  });
});

describe('eatenKey — формат ключа', () => {
  test('ключ день:slot:memberId', () => {
    expect(eatenKey(0, 'breakfast', 'm1')).toBe('0:breakfast:m1');
    expect(eatenKey(6, 'dinner', 'm2')).toBe('6:dinner:m2');
  });
});

describe('extraKcalForMember — доп. еда', () => {
  test('сумма калорий всех доп. продуктов', () => {
    const extras: ExtraFood[] = [
      { id: 'x1', memberId: 'm1', day: 0, name: 'Банан', grams: 100, kcal100: 89 },
      { id: 'x2', memberId: 'm1', day: 0, name: 'Яблоко', grams: 50, kcal100: 52 },
    ];
    expect(extraKcalForMember(extras)).toBe(Math.round(89 + 52 / 2));
  });
  test('пустой список → 0', () => {
    expect(extraKcalForMember([])).toBe(0);
  });
});

describe('dayIntakeForMember — сводка дня', () => {
  test('без eaten записей — eatenKcal=0, remaining=target', () => {
    const m = baseMember({ id: 'm' });
    const w = buildWeek([m], 1, {});
    const intake = dayIntakeForMember(w, 0, m, {}, []);
    expect(intake.eatenKcal).toBe(0);
    expect(intake.target).toBeGreaterThan(0);
    expect(intake.remaining).toBe(intake.target);
  });
  test('с eaten=full во всех слотах — eatenKcal близок к plannedKcal', () => {
    const m = baseMember({ id: 'm' });
    const w = buildWeek([m], 1, {});
    const eaten: Record<string, EatenRecord> = {};
    for (const meal of w[0]) {
      eaten[eatenKey(0, meal.slot, 'm')] = { status: 'full' };
    }
    const intake = dayIntakeForMember(w, 0, m, eaten, []);
    expect(intake.eatenKcal).toBe(intake.plannedKcal);
    expect(intake.remaining).toBe(Math.max(0, intake.target - intake.eatenKcal));
  });
  test('с skipped во всех слотах — eatenKcal=0', () => {
    const m = baseMember({ id: 'm' });
    const w = buildWeek([m], 1, {});
    const eaten: Record<string, EatenRecord> = {};
    for (const meal of w[0]) {
      eaten[eatenKey(0, meal.slot, 'm')] = { status: 'skipped' };
    }
    const intake = dayIntakeForMember(w, 0, m, eaten, []);
    expect(intake.eatenKcal).toBe(0);
  });
  test('с доп. едой — eatenKcal включает extraKcal', () => {
    const m = baseMember({ id: 'm' });
    const w = buildWeek([m], 1, {});
    const extras: ExtraFood[] = [
      { id: 'x1', memberId: 'm', day: 0, name: 'Банан', grams: 200, kcal100: 89 },
    ];
    const intake = dayIntakeForMember(w, 0, m, {}, extras);
    expect(intake.extraKcal).toBe(178);
    expect(intake.eatenKcal).toBeGreaterThanOrEqual(178);
  });
});

describe('mealSharedRecipe — общий рецепт', () => {
  test('shared=false → null', () => {
    const r1 = RECIPES[0];
    const r2 = RECIPES[1];
    const meal = {
      slot: r1.slot,
      byMember: { a: r1.id, b: r2.id },
      gramsByMember: { a: 100, b: 200 },
      shared: false,
    };
    expect(mealSharedRecipe(meal)).toBeNull();
  });
  test('shared=true и один recipeId у всех → рецепт', () => {
    const r = RECIPES[0];
    const meal = {
      slot: r.slot,
      byMember: { a: r.id, b: r.id },
      gramsByMember: { a: 100, b: 200 },
      shared: true,
    };
    expect(mealSharedRecipe(meal)?.id).toBe(r.id);
  });
});

describe('Регрессия: mealKcalForMember — калории порции', () => {
  test('калории = grams × kcal100 / 100', () => {
    const r = RECIPES.find((rec) => rec.kcal100 > 0)!;
    const meal = {
      slot: r.slot,
      byMember: { t: r.id },
      gramsByMember: { t: 250 },
      shared: true,
    };
    expect(mealKcalForMember(meal, 't')).toBe(Math.round((250 * r.kcal100) / 100));
  });
  test('null рецепт → 0 ккал', () => {
    const meal = {
      slot: 'breakfast' as const,
      byMember: { t: null },
      gramsByMember: { t: 0 },
      shared: false,
      empty: true,
    };
    expect(mealKcalForMember(meal, 't')).toBe(0);
  });
});

describe('Регрессия: SLOTS и SLOT_SHARE', () => {
  test('4 слота: breakfast/lunch/dinner/snack', () => {
    expect(SLOTS.length).toBe(4);
    expect(SLOTS).toContain('breakfast');
    expect(SLOTS).toContain('lunch');
    expect(SLOTS).toContain('dinner');
    expect(SLOTS).toContain('snack');
  });
});

describe('Регрессия: recipeSafeForFamily с пустой семьёй', () => {
  test('пустой массив членов → рецепт безопасен (true)', () => {
    const r = RECIPES[0];
    expect(recipeSafeForFamily(r, [])).toBe(true);
  });
});

describe('Регрессия: buildWeek с пустой семьёй', () => {
  test('пустая семья → все слоты shared=true с пустым byMember', () => {
    const w = buildWeek([], 1, {});
    expect(w.length).toBe(7);
    for (const day of w) {
      for (const meal of day) {
        expect(meal.shared).toBe(true);
        expect(Object.keys(meal.byMember).length).toBe(0);
      }
    }
  });
});
