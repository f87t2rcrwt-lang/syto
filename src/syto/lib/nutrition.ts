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

/** Является ли член семьи ребёнком/подростком (для безопасной логики питания). */
export function isChild(m: Member): boolean {
  return m.age < 18;
}

/**
 * Суточная потребность в калориях.
 *
 * Взрослые (≥18): Mifflin–St Jeor с коэффициентом активности и множителем цели.
 *   - муж: 10·W + 6.25·H − 5·A + 5
 *   - жен: 10·W + 6.25·H − 5·A − 161
 *
 * Дети и подростки (<18): Schofield (клинически признанная методика,
 * рекомендованная ВОЗ и EFSA для педиатрической практики), с PAL.
 *   - мальчики 3–10:  BMR = 22.706·W + 504.3
 *   - мальчики 10–18: BMR = 17.686·W + 658.5
 *   - девочки 3–10:   BMR = 20.315·W + 485.9
 *   - девочки 10–18:  BMR = 13.384·W + 692.6
 * Где W — вес кг, BMR в ккал/день.
 *
 * Для детей цель всегда «поддержание» — никакие взрослые множители
 * похудения/набора не применяются (безопасность детского питания).
 * Если в профиле ребёнка сохранена 'lose'/'gain', логика её игнорирует.
 *
 * Дети <3 лет: ориентировочные нормы ВОЗ (~80 ккал/кг), без множителя цели.
 */
export function memberKcal(m: Member): number {
  // ---- Дети и подростки ----
  if (m.age < 3) {
    // ВОЗ: ~80 ккал/кг для 1–3 лет, без цели и без дефицита
    return Math.round(m.weight * 80);
  }
  if (isChild(m)) {
    const w = m.weight;
    let bmr: number;
    if (m.sex === 'm') {
      bmr = m.age <= 10 ? 22.706 * w + 504.3 : 17.686 * w + 658.5;
    } else {
      bmr = m.age <= 10 ? 20.315 * w + 485.9 : 13.384 * w + 692.6;
    }
    // PAL для детей: мапим общую активность в безопасный диапазон 1.4–1.75
    const pal = clampPal(m.activity);
    return Math.round((bmr * pal) / 10) * 10;
  }

  // ---- Взрослые: Mifflin–St Jeor ----
  const bmr =
    m.sex === 'm'
      ? 10 * m.weight + 6.25 * m.height - 5 * m.age + 5
      : 10 * m.weight + 6.25 * m.height - 5 * m.age - 161;
  // Дети не достигают этой ветки — множители цели безопасны только здесь
  const goalFactor = m.goal === 'lose' ? 0.85 : m.goal === 'gain' ? 1.12 : 1;
  return Math.round((bmr * m.activity * goalFactor) / 10) * 10;
}

/** Маппим произвольный коэффициент активности в детский безопасный PAL 1.4–1.75. */
const clampPal = (a: number): number => {
  if (a <= 1.2) return 1.4; // малоподвижный → лёгкий
  if (a <= 1.375) return 1.5; // лёгкая → лёгкий+
  if (a <= 1.55) return 1.625; // средняя → умеренный
  return 1.75; // высокая → активный
};

/** Текстовое описание возрастной категории ребёнка. */
export function childCategory(age: number): string {
  if (age < 3) return 'Малыш';
  if (age < 7) return 'Дошкольник';
  if (age < 13) return 'Школьник 6–12';
  return 'Подросток';
}

/**
 * БЖУ для взрослого и ребёнка.
 *
 * Белок (г/день):
 *   - взрослые: 1.6 г/кг (поддержание), 1.8 г/кг (снижение), 1.5 г/кг (набор)
 *   - дети: DRI 0.85–1.05 г/кг в зависимости от возраста (без цели)
 *
 * Жиры — 0.9 г/кг для взрослых, для детей ~1.0 г/кг (нужно для развития).
 * Углеводы — остаток от калорий.
 */
export function memberMacros(m: Member) {
  const kcal = memberKcal(m);
  let p: number;
  if (isChild(m)) {
    // DRI нормы белка для детей, без цели
    if (m.age < 3) p = 1.05 * m.weight;
    else if (m.age < 9) p = 0.95 * m.weight;
    else if (m.age < 14) p = 0.95 * m.weight;
    else p = 0.85 * m.weight;
  } else {
    p = m.goal === 'lose' ? 1.8 * m.weight : m.goal === 'gain' ? 1.5 * m.weight : 1.6 * m.weight;
  }
  p = Math.round(p);
  const f = Math.round((isChild(m) ? 1.0 : 0.9) * m.weight);
  const c = Math.max(0, Math.round((kcal - p * 4 - f * 9) / 4));
  return { kcal, p, f, c };
}

export function familyKcal(members: Member[]): number {
  return members.reduce((s, m) => s + memberKcal(m), 0);
}

/**
 * Безопасен ли рецепт для всех членов семьи (по аллергиям и dislikes).
 * Проверка на уровне ингредиентов, не по названию.
 */
export function recipeBlocked(r: Recipe, members: Member[]): boolean {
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

/** Список рецептов слота, безопасных для всех членов семьи. */
export function availableRecipes(slot: MealSlot, members: Member[]): Recipe[] {
  return RECIPES.filter((r) => r.slot === slot && !recipeBlocked(r, members));
}

/** Безопасен ли конкретный рецепт (используется при добавлении в корзину). */
export function recipeSafeForFamily(r: Recipe, members: Member[]): boolean {
  return !recipeBlocked(r, members);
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

/**
 * Генерация недельного меню с защитой аллергенов.
 *
 * Главное правило безопасности: если для слота нет ни одного безопасного рецепта,
 * слот остаётся ПУСТЫМ (recipeId = null) — мы НЕ подставляем случайное блюдо.
 * Пользователь видит понятное объяснение, что меню не удалось безопасно сформировать.
 */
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

      // Если swap задан, но не входит в безопасный пул — игнорируем swap (безопасность > пользовательский выбор)
      let recipe: Recipe | undefined;
      if (swapId) {
        recipe = pool.find((r) => r.id === swapId);
        // если swap-рецепт заблокирован аллергиями — не используем его
      }
      if (!recipe) {
        recipe = pickWithVariety(pool, used[slot], rand);
      }

      const gramsByMember: Record<string, number> = {};
      if (recipe) {
        for (const m of members) {
          const slotKcal = memberKcal(m) * SLOT_SHARE[slot];
          gramsByMember[m.id] = Math.round((slotKcal / recipe.kcal100) * 100);
        }
        used[slot].push(recipe.id);
        if (used[slot].length > 3) used[slot].shift();
        meals.push({ recipeId: recipe.id, slot, gramsByMember });
      } else {
        // НЕТ БЕЗОПАСНОГО РЕЦЕПТА — оставляем слот пустым, не подбираем замену
        const reason = pool.length === 0
          ? 'Нет безопасных рецептов для текущих ограничений семьи'
          : 'Не удалось подобрать блюдо без повторов';
        meals.push({ recipeId: null, slot, gramsByMember, empty: true, emptyReason: reason });
      }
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
  if (!meal.recipeId) return 0;
  const r = RECIPES.find((x) => x.id === meal.recipeId);
  if (!r) return 0;
  return Math.round(((meal.gramsByMember[memberId] ?? 0) * r.kcal100) / 100);
}

/** Безопасно получить рецепт по id — возвращает null, если слот пуст или id невалиден. */
export function recipeByIdSafe(id: string | null): Recipe | null {
  if (!id) return null;
  return RECIPES.find((x) => x.id === id) ?? null;
}

/**
 * Агрегация корзины из недели. Пустые слоты (нет безопасного рецепта) пропускаем.
 * Аллергенная безопасность сохраняется: в корзину попадают только ингредиенты
 * безопасных рецептов, никаких обходных путей.
 */
export function aggregateCart(week: PlannedMeal[][]): CartItem[] {
  const acc: Record<string, number> = {};
  for (const day of week) {
    for (const meal of day) {
      if (!meal.recipeId) continue; // пустой слот — пропускаем
      const r = RECIPES.find((x) => x.id === meal.recipeId);
      if (!r) continue;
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

/**
 * Корзина по конкретному рецепту. Проверяет безопасность: если рецепт
 * нарушает ограничения семьи — возвращает пустой массив (не добавляем опасные продукты).
 */
export function recipeToCart(r: Recipe, members: Member[], slot: MealSlot): CartItem[] {
  if (!recipeSafeForFamily(r, members)) return [];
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
