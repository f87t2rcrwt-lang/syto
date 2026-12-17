import { test, expect, describe } from 'bun:test';
import type { Member, Recipe } from '../lib/types';
import {
  solvePortions, portionGrams, gramsRange, memberKcal, SLOT_SHARE,
} from '../lib/nutrition';
import { RECIPES, ALL_RECIPES } from '../data/recipes';

const baseMember = (over: Partial<Member> = {}): Member => ({
  id: 't', name: 'T', emoji: '🧑', avatarMode: 'illustration', role: 'other',
  sex: 'm', age: 30, weight: 70, height: 175, activity: 1.6, goal: 'keep',
  restrictions: [], allergies: [], dislikes: [],
  ...over,
});

const synthetic = (over: Partial<Recipe> = {}): Recipe => ({
  id: 'fake', title: 'Fake', emoji: 'x', slot: 'lunch', time: 10,
  kcal100: 150, p100: 10, f100: 5, c100: 15, baseGrams: 400,
  tags: [], ingredients: [{ productId: 'rice', grams: 300 }],
  steps: ['x'],
  ...over,
});

/* ==================== Фактическая калорийность ==================== */

describe('solvePortions — фактическая калорийность возвращается всегда', () => {
  test('без дополнения: mainKcal + deltaKcal согласованы с граммовкой', () => {
    const m = baseMember();
    const r = RECIPES.find((x) => x.kcal100 > 0)!;
    const s = solvePortions(m, 'lunch', r, null);
    const target = memberKcal(m) * SLOT_SHARE.lunch;
    expect(s.mainG).toBe(portionGrams(m, 'lunch', r));
    expect(s.mainKcal).toBe(Math.round((s.mainG * r.kcal100) / 100));
    expect(s.sideKcal).toBe(0);
    expect(s.targetKcal).toBe(Math.round(target));
    expect(s.deltaKcal).toBe(Math.round((s.mainG * r.kcal100) / 100 - target));
  });
  test('с дополнением: сумма фактов и отклонение согласованы', () => {
    const m = baseMember();
    const soup = ALL_RECIPES.find((r) => r.tags.includes('суп'))!;
    const hot = ALL_RECIPES.find((r) => r.slot === 'lunch' && r.tags.includes('горячее'))!;
    const s = solvePortions(m, 'lunch', soup, hot);
    const target = memberKcal(m) * SLOT_SHARE.lunch;
    expect(s.mainKcal).toBe(Math.round((s.mainG * soup.kcal100) / 100));
    expect(s.sideKcal).toBe(Math.round((s.sideG * hot.kcal100) / 100));
    expect(s.deltaKcal).toBe(s.mainKcal + s.sideKcal - Math.round(target));
  });
});

/* ==================== Минимальная граммовка превышает бюджет ==================== */

describe('solvePortions — дополнение не выходит за расчётный бюджет (P0)', () => {
  test('минимальная граммовка основного съедает бюджет → дополнение не подаётся (sideG = 0)', () => {
    // Ребёнок с маленькой нормой слота: идеальная порция калорийного основного
    // зажимается ВВЕРХ до минимума диапазона и уже превышает цель слота.
    const child = baseMember({ id: 'kid', age: 4, weight: 16, height: 100, appetite: 0.8 });
    const target = memberKcal(child) * SLOT_SHARE.lunch * 0.8;
    const fattyMain = synthetic({ kcal100: Math.ceil((target * 100) / 120) + 10 }); // 120 г (min) уже > бюджета
    const side = synthetic({ id: 'side', kcal100: 90 });
    const s = solvePortions(child, 'lunch', fattyMain, side);
    expect(s.mainG).toBe(120); // зажато вверх до минимума
    expect(s.mainKcal).toBeGreaterThan(target); // бюджет уже превышен
    expect(s.sideG).toBe(0); // РАНЬШЕ: side добирался вверх до минимума и усугублял перебор
    expect(s.sideKcal).toBe(0);
    expect(s.deltaKcal).toBeGreaterThan(0);
  });
  test('остаток бюджета меньше минимальной порции дополнения → дополнение не подаётся', () => {
    const m = baseMember();
    const target = memberKcal(m) * SLOT_SHARE.lunch;
    // Основное зажато вверх до 120 г (минимум) и калорийно так, что после него
    // остаётся меньше минимума дополнения (80 г × 90 ккал/100 = 72 ккал).
    const main = synthetic({ kcal100: Math.ceil((target - 72) / 1.2) + 10 });
    const side = synthetic({ id: 'side', kcal100: 90 });
    const s = solvePortions(m, 'lunch', main, side);
    expect(s.mainG).toBe(120); // идеал ниже минимума → зажат вверх
    expect(s.mainKcal).toBeGreaterThan(target - 72); // остаток < 72 ккал
    expect(s.sideG).toBe(0);
    expect(s.mainKcal + s.sideKcal).toBeLessThanOrEqual(Math.ceil(target) + 2);
  });
  test('свойство по всему каталогу: дополнение не выходит за остаток бюджета, калорийность согласована', () => {
    const members = [
      baseMember({ id: 'a' }),
      baseMember({ id: 'kid', age: 6, weight: 20, height: 115 }),
      baseMember({ id: 'big', age: 35, weight: 95, height: 190, appetite: 1.2 }),
    ];
    let checked = 0;
    for (const m of members) {
      const appetite = Math.max(0.8, Math.min(1.2, Number(m.appetite ?? 1))); // как appetiteOf
      const target = memberKcal(m) * SLOT_SHARE.lunch * appetite;
      for (const main of ALL_RECIPES.filter((r) => r.slot === 'lunch' && r.tags.includes('горячее')).slice(0, 60)) {
        for (const side of ALL_RECIPES.filter((r) => r.slot === 'lunch' && (r.tags.includes('гарнир') || r.tags.includes('салат'))).slice(0, 30)) {
          const s = solvePortions(m, 'lunch', main, side);
          checked++;
          // граммы — источник истины: калорийность дополнения (без округления отображения)
          // строго в пределах остатка после основного
          const mainKcalExact = (s.mainG * main.kcal100) / 100;
          const sideKcalExact = (s.sideG * side.kcal100) / 100;
          expect(sideKcalExact).toBeLessThanOrEqual(target - mainKcalExact + 0.001);
          // суммарный перебор допускается только от округления граммовки основного (< 2 ккал)
          expect(mainKcalExact + sideKcalExact).toBeLessThanOrEqual(target + 2);
        }
      }
    }
    expect(checked).toBeGreaterThan(1000);
  });
});

/* ==================== Максимальная граммовка не достигает цели ==================== */

describe('solvePortions — невозможность достичь цели возвращается как отклонение', () => {
  test('низкокалорийное блюдо на максимуме граммовки → deltaKcal отрицательный (недобор честно показан)', () => {
    const big = baseMember({ id: 'big', age: 35, weight: 110, height: 195, activity: 1.8, appetite: 1.2 });
    const target = memberKcal(big) * SLOT_SHARE.lunch * 1.2;
    const light = synthetic({ kcal100: 35 }); // идеальная порция далеко за максимумом
    const lightSide = synthetic({ id: 'side', kcal100: 30 });
    const s = solvePortions(big, 'lunch', light, lightSide);
    const [, mainHi] = gramsRange(light, 'lunch');
    expect(s.mainG).toBe(mainHi); // зажато вниз до максимума
    expect(s.mainKcal + s.sideKcal).toBeLessThan(target); // цель недостижима
    expect(s.deltaKcal).toBeLessThan(0); // информация об отклонении присутствует
  });
  test('в обычных случаях дополнение заполняет бюджет без перебора', () => {
    const m = baseMember();
    const target = memberKcal(m) * SLOT_SHARE.lunch;
    const soup = ALL_RECIPES.find((r) => r.tags.includes('суп'))!;
    const hot = ALL_RECIPES.find((r) => r.slot === 'lunch' && r.tags.includes('горячее'))!;
    const s = solvePortions(m, 'lunch', soup, hot);
    expect(s.mainG).toBeGreaterThanOrEqual(250);
    expect(s.sideG).toBeGreaterThan(0);
    expect(s.mainKcal + s.sideKcal).toBeLessThanOrEqual(target + 1);
  });
});

/* ==================== Границы и обратная совместимость ==================== */

describe('solvePortions — совместимость и границы', () => {
  test('mainG всегда внутри gramsRange (когда подано)', () => {
    const m = baseMember();
    for (const main of ALL_RECIPES.filter((r) => r.slot === 'lunch').slice(0, 40)) {
      const side = ALL_RECIPES.find((r) => r.slot === 'lunch' && r.tags.includes('гарнир'))!;
      const s = solvePortions(m, 'lunch', main, side);
      const [lo, hi] = gramsRange(main, 'lunch');
      if (s.mainG > 0) {
        expect(s.mainG).toBeGreaterThanOrEqual(lo);
        expect(s.mainG).toBeLessThanOrEqual(hi);
      }
    }
  });
  test('sideG либо 0, либо внутри реалистичного диапазона дополнения', () => {
    const m = baseMember();
    const soup = ALL_RECIPES.find((r) => r.tags.includes('суп'))!;
    const hot = ALL_RECIPES.find((r) => r.slot === 'lunch' && r.tags.includes('горячее'))!;
    for (const mm of [baseMember({ id: 'x' }), baseMember({ id: 'kid', age: 4, weight: 16, height: 100, appetite: 0.8 })]) {
      const s = solvePortions(mm, 'lunch', soup, hot);
      if (s.sideG > 0) {
        expect(s.sideG).toBeGreaterThanOrEqual(150);
        expect(s.sideG).toBeLessThanOrEqual(450);
      }
    }
  });
  test('kcal100 = 0 у основного → порции не взрываются', () => {
    const m = baseMember();
    const zero = synthetic({ kcal100: 0 });
    const s = solvePortions(m, 'lunch', zero, synthetic({ id: 'side', kcal100: 100 }));
    expect(Number.isFinite(s.mainG)).toBe(true);
    expect(Number.isFinite(s.sideG)).toBe(true);
  });
});
