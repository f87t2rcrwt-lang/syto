import type { Member, MealSlot, PlannedMeal, Recipe, CartItem } from './types';
import { RECIPES } from '../data/recipes';
import { PRODUCTS } from '../data/products';

export const SLOTS: MealSlot[] = ['breakfast', 'lunch', 'dinner', 'snack'];
export const SLOT_LABEL: Record<MealSlot, string> = {
  breakfast: 'Завтрак',
  lunch: 'Обед',
  dinner: 'Ужин',
  snack: 'Перекус',
};
export const SLOT_SHARE: Record<MealSlot, number> = {
  breakfast: 0.27,
  lunch: 0.34,
  dinner: 0.29,
  snack: 0.1,
};
export const DAYS = ['Пн', 'Вт', 'Ср', 'Чт', 'Пт', 'Сб', 'Вс'];

export function memberKcal(m: Member): number {
  if (m.age < 18) {
    // Ориентировочные нормы ВОЗ для детей и подростков
    const table: [number, number, number][] = [
      [3, 1200, 1250],
      [6, 1500, 1600],
      [10, 1800, 2000],
      [14, 2100, 2450],
      [17, 2300, 2800],
    ];
    const row = table.find(([max]) => m.age <= max) ?? table[table.length - 1];
    return m.sex === 'm' ? row[2] : row[1];
  }
  const bmr =
    m.sex === 'm'
      ? 10 * m.weight + 6.25 * m.height - 5 * m.age + 5
      : 10 * m.weight + 6.25 * m.height - 5 * m.age - 161;
  const goalFactor = m.goal === 'lose' ? 0.85 : m.goal === 'gain' ? 1.12 : 1;
  return Math.round((bmr * m.activity * goalFactor) / 10) * 10;
}

export function memberMacros(m: Member) {
  const kcal = memberKcal(m);
  const p = Math.round(m.weight * (m.goal === 'lose' ? 1.8 : 1.6));
  const f = Math.round(m.weight * 0.9);
  const c = Math.max(0, Math.round((kcal - p * 4 - f * 9) / 4));
  return { kcal, p, f, c };
}

export function familyKcal(members: Member[]): number {
  return members.reduce((s, m) => s + memberKcal(m), 0);
}

function recipeBlocked(r: Recipe, members: Member[]): boolean {
  const tags = new Set<string>(r.tags);
  for (const ing of r.ingredients) {
    const p = PRODUCTS.find((x) => x.id === ing.productId);
    p?.tags.forEach((t) => tags.add(t));
  }
  return members.some(
    (m) =>
      m.allergies.some((a) => tags.has(a)) ||
      m.dislikes.some((d) => tags.has(d)),
  );
}

export function availableRecipes(slot: MealSlot, members: Member[]): Recipe[] {
  return RECIPES.filter((r) => r.slot === slot && !recipeBlocked(r, members));
}

function mulberry(seed: number) {
  let a = seed >>> 0;
  return () => {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export function buildWeek(
  members: Member[],
  seed: number,
  swaps: Record<string, string>,
): PlannedMeal[][] {
  const rand = mulberry(seed * 7919 + 13);
  const used: Record<MealSlot, string[]> = {
    breakfast: [],
    lunch: [],
    dinner: [],
    snack: [],
  };
  const week: PlannedMeal[][] = [];
  for (let day = 0; day < 7; day++) {
    const meals: PlannedMeal[] = [];
    for (const slot of SLOTS) {
      const swapId = swaps[`${day}:${slot}`];
      const pool = availableRecipes(slot, members);
      let recipe =
        pool.find((r) => r.id === swapId) ??
        pickWithVariety(pool, used[slot], rand);
      if (!recipe) recipe = RECIPES.find((r) => r.slot === slot)!;
      used[slot].push(recipe.id);
      if (used[slot].length > 3) used[slot].shift();
      const gramsByMember: Record<string, number> = {};
      for (const m of members) {
        const slotKcal = memberKcal(m) * SLOT_SHARE[slot];
        gramsByMember[m.id] = Math.round((slotKcal / recipe.kcal100) * 100);
      }
      meals.push({ recipeId: recipe.id, slot, gramsByMember });
    }
    week.push(meals);
  }
  return week;
}

function pickWithVariety(pool: Recipe[], recent: string[], rand: () => number): Recipe | undefined {
  if (!pool.length) return undefined;
  const fresh = pool.filter((r) => !recent.includes(r.id));
  const from = fresh.length ? fresh : pool;
  return from[Math.floor(rand() * from.length)];
}

export function mealFamilyGrams(meal: PlannedMeal): number {
  return Object.values(meal.gramsByMember).reduce((s, g) => s + g, 0);
}

export function mealKcalForMember(meal: PlannedMeal, memberId: string): number {
  const r = RECIPES.find((x) => x.id === meal.recipeId)!;
  return Math.round(((meal.gramsByMember[memberId] ?? 0) * r.kcal100) / 100);
}

export function aggregateCart(week: PlannedMeal[][]): CartItem[] {
  const acc: Record<string, number> = {};
  for (const day of week) {
    for (const meal of day) {
      const r = RECIPES.find((x) => x.id === meal.recipeId)!;
      const scale = mealFamilyGrams(meal) / r.baseGrams;
      for (const ing of r.ingredients) {
        acc[ing.productId] = (acc[ing.productId] ?? 0) + ing.grams * scale;
      }
    }
  }
  return Object.entries(acc)
    .map(([productId, grams]) => ({ productId, grams: Math.ceil(grams / 50) * 50 }))
    .sort((a, b) => b.grams - a.grams);
}

export function recipeToCart(r: Recipe, members: Member[], slot: MealSlot): CartItem[] {
  const totalKcal = members.reduce((s, m) => s + memberKcal(m) * SLOT_SHARE[slot], 0);
  const grams = (totalKcal / r.kcal100) * 100;
  const scale = grams / r.baseGrams;
  return r.ingredients.map((i) => ({
    productId: i.productId,
    grams: Math.ceil((i.grams * scale) / 50) * 50,
  }));
}

export function fmtRub(n: number): string {
  return n.toLocaleString('ru-RU', { maximumFractionDigits: 0 }) + ' ₽';
}
