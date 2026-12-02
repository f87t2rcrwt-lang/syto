import type {
  Member, MealSlot, PlannedMeal, Recipe, CartItem,
  Restriction, RestrictionKind, EatenRecord, ExtraFood,
} from './types';
import { isHardRestriction } from './types';
import { RECIPES } from '../data/recipes';
import { PRODUCTS, DERIVED_ALLERGENS } from '../data/products';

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

/* ==================== Безопасный ввод ==================== */

/** Приводит числовой параметр профиля к безопасному значению (NaN/Infinity/границы). */
function safeNum(v: number, min: number, max: number, fallback: number): number {
  const n = Number(v);
  if (!Number.isFinite(n)) return fallback;
  if (n < min) return min;
  if (n > max) return max;
  return n;
}

function safeMember(m: Member): Member {
  return {
    ...m,
    age: safeNum(m.age, 1, 100, 30),
    weight: safeNum(m.weight, 3, 300, 60),
    height: safeNum(m.height, 50, 250, 165),
    activity: safeNum(m.activity, 1.2, 1.9, 1.375),
  };
}

export function isChild(m: Member): boolean {
  return m.age < 18;
}

/**
 * Возраст из даты рождения (ISO YYYY-MM-DD). Честный расчёт по годам/месяцам/дням:
 * день рождения в этом году ещё не наступил → на 1 год младше.
 * Возвращает NaN при некорректной дате — вызывающий код должен обработать.
 * Используется ТОЛЬКО при сохранении профиля; во время расчётов всегда m.age.
 */
export function ageFromBirthDate(iso: string | undefined, now: Date = new Date()): number {
  if (!iso || typeof iso !== 'string') return NaN;
  const m = iso.match(/^(\d{4})-(\d{2})-(\d{2})/);
  if (!m) return NaN;
  const y = +m[1], mo = +m[2], d = +m[3];
  if (!Number.isFinite(y) || !Number.isFinite(mo) || !Number.isFinite(d)) return NaN;
  if (mo < 1 || mo > 12 || d < 1 || d > 31) return NaN;
  const birth = new Date(y, mo - 1, d);
  if (isNaN(birth.getTime())) return NaN;
  // Date автокорректирует неверные даты (например, 31 февраля → 3 марта).
  // Проверяем, что созданная дата совпадает с введённой — иначе считаем невалидной.
  if (birth.getFullYear() !== y || birth.getMonth() !== mo - 1 || birth.getDate() !== d) return NaN;
  let age = now.getFullYear() - birth.getFullYear();
  const monthDelta = now.getMonth() - birth.getMonth();
  if (monthDelta < 0 || (monthDelta === 0 && now.getDate() < birth.getDate())) age--;
  return age >= 0 && age <= 130 ? age : NaN;
}

/* ==================== Ограничения ==================== */

/** Все теги ограничений данного типа (для UI и обратной совместимости). */
export function restrictionTags(m: Member, hard: boolean): string[] {
  return (m.restrictions ?? [])
    .filter((r) => (hard ? isHardRestriction(r.kind) : !isHardRestriction(r.kind)))
    .map((r) => r.tag);
}

/**
 * Проверка: бьёт ли набор тегов рецепта в конкретное жёсткое ограничение человека.
 * Учитывает прямые теги продуктов и производные источники (скрытые аллергены).
 */
function hitsRestriction(member: Member, recipeTagSet: Set<string>): Restriction | undefined {
  const hard = (member.restrictions ?? []).filter((r) => isHardRestriction(r.kind));
  for (const r of hard) {
    if (recipeTagSet.has(r.tag)) return r;
    // Производные: тег аллергена покрывает перечисленные продукты (скрытые источники)
    const derived = DERIVED_ALLERGENS[r.tag];
    if (derived?.some((pid) => recipeTagSet.has(pid))) return r;
  }
  return undefined;
}

function recipeTagSetFor(r: Recipe): Set<string> {
  const tags = new Set<string>(r.tags);
  for (const ing of r.ingredients) {
    const p = PRODUCTS.find((x) => x.id === ing.productId);
    p?.tags.forEach((t) => tags.add(t));
    // сам id продукта тоже участвует (для производных карт)
    tags.add(ing.productId);
  }
  return tags;
}

/** Рецепт блокирован для человека? Возвращает причину (restriction) или undefined. */
export function blockedFor(r: Recipe, member: Member): Restriction | undefined {
  return hitsRestriction(member, recipeTagSetFor(r));
}

/** Есть ли мягкое (нежёсткое) ограничение на рецепт. */
function softBlockedFor(r: Recipe, member: Member): boolean {
  const tags = recipeTagSetFor(r);
  const soft = (member.restrictions ?? []).filter((r2) => !isHardRestriction(r2.kind));
  return soft.some((r2) => tags.has(r2.tag));
}

/**
 * Жёстко-безопасный пул слота для человека (без нарушения аллергий/непереносимостей/принципов).
 * Сначала отдаём то, что не бьёт и мягкие ограничения; если пусто — просто жёстко-безопасное.
 */
export function memberSlotPool(slot: MealSlot, member: Member): Recipe[] {
  const pool = RECIPES.filter((r) => r.slot === slot && !blockedFor(r, member));
  const softFree = pool.filter((r) => !softBlockedFor(r, member));
  return softFree.length ? softFree : pool;
}

/** Семейно-безопасный пул: рецепты, подходящие всем (жёстко). */
export function familySlotPool(slot: MealSlot, members: Member[]): Recipe[] {
  return RECIPES.filter((r) => r.slot === slot && members.every((m) => !blockedFor(r, m)));
}

/** Легаси-API: рецепты, безопасные для всех (с учётом старых dislikes как мягких). */
export function availableRecipes(slot: MealSlot, members: Member[]): Recipe[] {
  return RECIPES.filter(
    (r) => r.slot === slot && members.every((m) => !blockedFor(r, m) && !softBlockedFor(r, m)),
  ).length > 0
    ? RECIPES.filter((r) => r.slot === slot && members.every((m) => !blockedFor(r, m) && !softBlockedFor(r, m)))
    : familySlotPool(slot, members);
}

/** Безопасен ли рецепт для всей семьи (жёсткие ограничения). */
export function recipeSafeForFamily(r: Recipe, members: Member[]): boolean {
  return members.every((m) => !blockedFor(r, m));
}

/** Безопасен ли рецепт для конкретного человека (жёсткие ограничения). */
export function recipeSafeForMember(r: Recipe, member: Member): boolean {
  return !blockedFor(r, member);
}

/** Причина блокировки рецепта для человека — человекочитаемая строка. */
export function blockReason(r: Recipe, member: Member): string | undefined {
  const hit = blockedFor(r, member);
  if (!hit) return undefined;
  const kindLabel: Record<string, string> = {
    allergy: 'аллергия',
    intolerance: 'непереносимость',
    never: 'принципиально не ест',
    religious: 'религиозное/этическое ограничение',
    hate: 'не любит',
    lifestyle: 'пищевой образ жизни',
    temporary: 'временное ограничение',
  };
  return `${kindLabel[hit.kind] ?? 'ограничение'}: ${hit.tag}`;
}

/* ==================== Пищевые расчёты ==================== */

/**
 * Суточная потребность в калориях.
 *
 * Взрослые (≥18): Mifflin–St Jeor с коэффициентом активности и множителем цели.
 * Дети 3–17: Schofield (ВОЗ/EFSA) c PAL 1.4–1.75; цель всегда «поддержание» —
 *   взрослые множители похудения/набора к детям не применяются никогда.
 * Дети <3: ориентировочные нормы ВОЗ ~80 ккал/кг (значение приблизительное — см. UI).
 */
export function memberKcal(m: Member): number {
  const s = safeMember(m);
  if (s.age < 3) {
    return Math.round(s.weight * 80);
  }
  if (isChild(s)) {
    const w = s.weight;
    let bmr: number;
    if (s.sex === 'm') {
      bmr = s.age <= 10 ? 22.706 * w + 504.3 : 17.686 * w + 658.5;
    } else {
      bmr = s.age <= 10 ? 20.315 * w + 485.9 : 13.384 * w + 692.6;
    }
    const pal = clampPal(s.activity);
    return Math.round((bmr * pal) / 10) * 10;
  }
  const bmr =
    s.sex === 'm'
      ? 10 * s.weight + 6.25 * s.height - 5 * s.age + 5
      : 10 * s.weight + 6.25 * s.height - 5 * s.age - 161;
  const goalFactor = s.goal === 'lose' ? 0.85 : s.goal === 'gain' ? 1.12 : 1;
  const v = Math.round((bmr * s.activity * goalFactor) / 10) * 10;
  return Number.isFinite(v) && v > 0 ? v : 1200;
}

/** Маппим произвольный коэффициент активности в детский безопасный PAL 1.4–1.75. */
const clampPal = (a: number): number => {
  if (a <= 1.2) return 1.4;
  if (a <= 1.375) return 1.5;
  if (a <= 1.55) return 1.625;
  return 1.75;
};

/** Возрастная категория ребёнка (для UI). */
export function childCategory(age: number): string {
  if (age < 3) return 'Малыш';
  if (age < 7) return 'Дошкольник';
  if (age < 13) return 'Школьник 6–12';
  return 'Подросток';
}

/** Используемый метод расчёта — для прозрачности в UI. */
export function kcalMethod(m: Member): string {
  if (m.age < 3) return 'ВОЗ ~80 ккал/кг (ориентир, уточните у педиатра)';
  if (isChild(m)) return `Schofield + PAL ${clampPal(safeMember(m).activity)} (ВОЗ/EFSA)`;
  return 'Mifflin–St Jeor';
}

/**
 * БЖУ. Белок: взрослые 1.5–1.8 г/кг по цели; дети по DRI 0.85–1.05 г/кг (без цели).
 * Жиры: взрослые 0.9 г/кг, дети 1.0 г/кг. Углеводы — остаток калорий.
 */
export function memberMacros(m: Member) {
  const kcal = memberKcal(m);
  const s = safeMember(m);
  let p: number;
  if (isChild(s)) {
    if (s.age < 3) p = 1.05 * s.weight;
    else if (s.age < 14) p = 0.95 * s.weight;
    else p = 0.85 * s.weight;
  } else {
    p = s.goal === 'lose' ? 1.8 * s.weight : s.goal === 'gain' ? 1.5 * s.weight : 1.6 * s.weight;
  }
  p = Math.max(0, Math.round(p));
  const f = Math.max(0, Math.round((isChild(s) ? 1.0 : 0.9) * s.weight));
  const c = Math.max(0, Math.round((kcal - p * 4 - f * 9) / 4));
  return { kcal, p, f, c };
}

export function familyKcal(members: Member[]): number {
  return members.reduce((s, m) => s + memberKcal(m), 0);
}

/* ==================== Планирование недели ==================== */

function mulberry(seed: number) {
  let a = seed >>> 0;
  return () => {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 14)) >>> 0) / 4294967296;
    return t;
  };
}

/**
 * Генерация недельного меню.
 *
 * Стратегия на каждый день/слот:
 * 1. Если есть семейство-безопасный пул (подходит всем по жёстким ограничениям и
 *    не бьёт мягкие) — одно блюдо на всех (общий режим, удобно готовить).
 * 2. Если общего безопасного нет — каждому подбирается личное блюдо из его
 *    жёстко-безопасного пула (сначала без мягких конфликтов).
 * 3. Человеку без безопасных вариантов — null (пустой слот), никакого случайного fallback.
 *
 * Замены: ключ `day:slot:memberId` меняет блюдо конкретному человеку (если рецепт
 * входит в его жёстко-безопасный пул, иначе замена игнорируется — безопасность выше выбора).
 */
export function buildWeek(
  members: Member[],
  seed: number,
  swaps: Record<string, string>,
): PlannedMeal[][] {
  const rand = mulberry(seed * 7919 + 13);
  const usedShared: Record<MealSlot, string[]> = { breakfast: [], lunch: [], dinner: [], snack: [] };
  const usedByMember: Record<string, Record<MealSlot, string[]>> = {};
  for (const m of members) {
    usedByMember[m.id] = { breakfast: [], lunch: [], dinner: [], snack: [] };
  }

  const week: PlannedMeal[][] = [];
  for (let day = 0; day < 7; day++) {
    const meals: PlannedMeal[] = [];
    for (const slot of SLOTS) {
      // --- Пытаемся общее блюдо ---
      const sharedPoolBase = familySlotPool(slot, members);
      const sharedPoolSoft = sharedPoolBase.filter((r) => members.every((m) => !softBlockedFor(r, m)));
      const sharedPool = sharedPoolSoft.length ? sharedPoolSoft : sharedPoolBase;

      // Легаси-swap на весь слот: валиден, только если рецепт в семейном пуле
      const legacySwapId = swaps[`${day}:${slot}`];
      let sharedRecipe: Recipe | undefined;
      if (legacySwapId) {
        sharedRecipe = sharedPool.find((r) => r.id === legacySwapId);
      }
      if (!sharedRecipe) {
        sharedRecipe = pickWithVariety(sharedPool, usedShared[slot], rand);
      }

      if (sharedRecipe) {
        const byMember: Record<string, string | null> = {};
        const gramsByMember: Record<string, number> = {};
        for (const m of members) {
          // индивидуальная замена поверх общего блюда
          const personalSwapId = swaps[`${day}:${slot}:${m.id}`];
          let personal: Recipe | undefined = personalSwapId
            ? memberSlotPool(slot, m).find((r) => r.id === personalSwapId)
            : undefined;
          if (!personal) personal = sharedRecipe;
          byMember[m.id] = personal.id;
          gramsByMember[m.id] = portionGrams(m, slot, personal);
          if (personal.id === sharedRecipe.id) {
            usedShared[slot].push(personal.id);
            if (usedShared[slot].length > 3) usedShared[slot].shift();
          }
        }
        const allSame = members.every((m) => byMember[m.id] === sharedRecipe!.id);
        meals.push({
          slot,
          byMember,
          gramsByMember,
          shared: allSame,
        });
        continue;
      }

      // --- Общего безопасного нет: индивидуальные блюда ---
      const byMember: Record<string, string | null> = {};
      const gramsByMember: Record<string, number> = {};
      let anyDish = false;
      for (const m of members) {
        const personalSwapId = swaps[`${day}:${slot}:${m.id}`];
        let personal: Recipe | undefined = personalSwapId
          ? memberSlotPool(slot, m).find((r) => r.id === personalSwapId)
          : undefined;
        if (!personal) {
          const pool = memberSlotPool(slot, m);
          const recent = usedByMember[m.id][slot];
          personal = pickWithVariety(pool, recent, rand);
        }
        if (personal) {
          byMember[m.id] = personal.id;
          gramsByMember[m.id] = portionGrams(m, slot, personal);
          usedByMember[m.id][slot].push(personal.id);
          if (usedByMember[m.id][slot].length > 3) usedByMember[m.id][slot].shift();
          anyDish = true;
        } else {
          byMember[m.id] = null;
          gramsByMember[m.id] = 0;
        }
      }
      meals.push({
        slot,
        byMember,
        gramsByMember,
        shared: false,
        empty: !anyDish,
        emptyReason: anyDish
          ? 'Общего безопасного блюда нет — подобраны индивидуальные'
          : 'Нет безопасных рецептов для текущих ограничений',
      });
    }
    week.push(meals);
  }
  return week;
}

/** Порция человека (г) под его норму и конкретный рецепт. */
export function portionGrams(m: Member, slot: MealSlot, recipe: Recipe): number {
  const slotKcal = memberKcal(m) * SLOT_SHARE[slot];
  if (!recipe.kcal100) return 0;
  return Math.max(0, Math.round((slotKcal / recipe.kcal100) * 100));
}

function pickWithVariety(pool: Recipe[], recent: string[], rand: () => number): Recipe | undefined {
  if (!pool.length) return undefined;
  const fresh = pool.filter((r) => !recent.includes(r.id));
  const from = fresh.length ? fresh : pool;
  return from[Math.floor(rand() * from.length)];
}

/** Рецепт участника в слоте (или null). */
export function mealForMember(meal: PlannedMeal, memberId: string): Recipe | null {
  const id = meal.byMember[memberId];
  if (!id) return null;
  return RECIPES.find((r) => r.id === id) ?? null;
}

/** Общий рецепт слота (если у всех одно блюдо). */
export function mealSharedRecipe(meal: PlannedMeal): Recipe | null {
  const ids = new Set(Object.values(meal.byMember));
  if (ids.size !== 1) return null;
  const id = [...ids][0];
  return id ? RECIPES.find((r) => r.id === id) ?? null : null;
}

export function mealFamilyGrams(meal: PlannedMeal): number {
  return Object.values(meal.gramsByMember).reduce((s, g) => s + g, 0);
}

/** Калории порции конкретного человека в слоте (по ЕГО блюду). */
export function mealKcalForMember(meal: PlannedMeal, memberId: string): number {
  const r = mealForMember(meal, memberId);
  if (!r) return 0;
  return Math.round(((meal.gramsByMember[memberId] ?? 0) * r.kcal100) / 100);
}

/** Легаси-хелпер: безопасно получить рецепт по id. */
export function recipeByIdSafe(id: string | null): Recipe | null {
  if (!id) return null;
  return RECIPES.find((x) => x.id === id) ?? null;
}

/* ==================== Фактически съеденное ==================== */

export const eatenKey = (day: number, slot: MealSlot, memberId: string) => `${day}:${slot}:${memberId}`;

/** Граммы, которые человек фактически съел в слоте (0 — пропустил, undefined-статус — не отмечено). */
export function eatenGrams(meal: PlannedMeal, memberId: string, rec?: EatenRecord): number | undefined {
  const planned = meal.gramsByMember[memberId] ?? 0;
  if (!rec) return undefined; // не отмечено — считаем «план», не съеденное
  if (rec.status === 'skipped') return 0;
  if (rec.status === 'full') return planned;
  return Math.max(0, Math.min(planned, rec.grams ?? planned)); // partial
}

/** Ккал фактически съеденного в слоте. */
export function eatenKcalForMember(meal: PlannedMeal, memberId: string, rec?: EatenRecord): number {
  const g = eatenGrams(meal, memberId, rec);
  if (g === undefined) return 0;
  const r = mealForMember(meal, memberId);
  if (!r) return 0;
  return Math.round((g * r.kcal100) / 100);
}

export function eatenMacrosForMember(meal: PlannedMeal, memberId: string, rec?: EatenRecord) {
  const g = eatenGrams(meal, memberId, rec);
  const r = mealForMember(meal, memberId);
  if (g === undefined || !r) return { kcal: 0, p: 0, f: 0, c: 0 };
  const k = g / 100;
  return {
    kcal: Math.round(r.kcal100 * k),
    p: Math.round(r.p100 * k),
    f: Math.round(r.f100 * k),
    c: Math.round(r.c100 * k),
  };
}

/** Ккал дополнительных продуктов человека за день. */
export function extraKcalForMember(extra: ExtraFood[]): number {
  return Math.round(extra.reduce((s, e) => s + (e.kcal100 * e.grams) / 100, 0));
}

/** Сводка дня человека: план / съедено (включая доп. еду) / остаток до ориентира. */
export function dayIntakeForMember(
  week: PlannedMeal[][],
  day: number,
  m: Member,
  eaten: Record<string, EatenRecord>,
  extra: ExtraFood[],
) {
  const target = memberKcal(m);
  let plannedKcal = 0;
  let eatenKcal = 0;
  for (const meal of week[day] ?? []) {
    plannedKcal += mealKcalForMember(meal, m.id);
    eatenKcal += eatenKcalForMember(meal, m.id, eaten[eatenKey(day, meal.slot, m.id)]);
  }
  const extras = extra.filter((e) => e.memberId === m.id && e.day === day);
  const extraKcal = extraKcalForMember(extras);
  eatenKcal += extraKcal;
  return {
    target,
    plannedKcal,
    eatenKcal,
    extraKcal,
    remaining: Math.max(0, target - eatenKcal),
    extras,
  };
}

/* ==================== Корзина ==================== */

/**
 * Агрегация корзины из недели по ИНДИВИДУАЛЬНЫМ блюдам.
 * Ингредиенты одинаковых продуктов суммируются; пустые слоты пропускаются.
 * Аллергенная безопасность гарантирована построением week (only safe recipes).
 */
export function aggregateCart(week: PlannedMeal[][]): CartItem[] {
  const acc: Record<string, number> = {};
  for (const day of week) {
    for (const meal of day) {
      for (const [memberId, recipeId] of Object.entries(meal.byMember)) {
        if (!recipeId) continue;
        const r = RECIPES.find((x) => x.id === recipeId);
        if (!r) continue;
        const grams = meal.gramsByMember[memberId] ?? 0;
        if (grams <= 0 || !r.baseGrams) continue;
        const scale = grams / r.baseGrams;
        for (const ing of r.ingredients) {
          acc[ing.productId] = (acc[ing.productId] ?? 0) + ing.grams * scale;
        }
      }
    }
  }
  return Object.entries(acc)
    .map(([productId, grams]) => ({ productId, grams: Math.ceil(grams / 50) * 50 }))
    .sort((a, b) => b.grams - a.grams);
}

/** Корзина по рецепту на всю семью (добавление из общего каталога рецептов). */
export function recipeToCart(r: Recipe, members: Member[], slot: MealSlot): CartItem[] {
  if (!recipeSafeForFamily(r, members)) return [];
  const totalKcal = members.reduce((s, m) => s + memberKcal(m) * SLOT_SHARE[slot], 0);
  const grams = (totalKcal / r.kcal100) * 100;
  const scale = r.baseGrams ? grams / r.baseGrams : 0;
  return r.ingredients.map((i) => ({
    productId: i.productId,
    grams: Math.ceil((i.grams * scale) / 50) * 50,
  }));
}

/** Корзина по рецепту для КОНКРЕТНОГО человека (индивидуальная порция). */
export function recipeToCartForMember(r: Recipe, m: Member, slot: MealSlot): CartItem[] {
  if (!recipeSafeForMember(r, m)) return [];
  const grams = portionGrams(m, slot, r);
  const scale = r.baseGrams ? grams / r.baseGrams : 0;
  return r.ingredients.map((i) => ({
    productId: i.productId,
    grams: Math.ceil((i.grams * scale) / 50) * 50,
  }));
}

export function fmtRub(n: number): string {
  return n.toLocaleString('ru-RU', { maximumFractionDigits: 0 }) + ' ₽';
}
