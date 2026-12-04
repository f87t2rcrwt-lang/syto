import type {
  Member, MealSlot, PlannedMeal, Recipe, CartItem,
  Restriction, AllergenStatus, Product, ExtraFood, PlanMode,
  FridgeItem,
} from './types';
import { isHardRestriction } from './types';
import { RECIPES } from '../data/recipes';
import {
  PRODUCTS, DERIVED_ALLERGENS, allergenPresenceFor,
} from '../data/products';
import { activityAnchor } from './science';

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
    age: safeNum(m.age, 1, 120, 30),
    weight: safeNum(m.weight, 3, 300, 60),
    height: safeNum(m.height, 50, 250, 165),
    activity: safeNum(m.activity, 1.2, 1.9, 1.6),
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

/* ==================== Ограничения и аллергенные статусы ==================== */

/** Все теги ограничений данного типа (для UI и обратной совместимости). */
export function restrictionTags(m: Member, hard: boolean): string[] {
  return (m.restrictions ?? [])
    .filter((r) => (hard ? isHardRestriction(r.kind) : !isHardRestriction(r.kind)))
    .map((r) => r.tag);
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

/**
 * ЕДИНЫЙ механизм аллергенного статуса рецепта по конкретному аллергену (ТЗ п.13–15).
 * Приоритет: содержит (прямой/производный) → может содержать (mayContain ингредиента)
 * → состав неизвестен (неизвестный ингредиент) → не обнаружен в проверенном составе.
 * 'verified-free' НЕ означает абсолютную безопасность.
 */
export function recipeAllergenStatus(r: Recipe, tag: string): AllergenStatus {
  const tagSet = recipeTagSetFor(r);
  if (tagSet.has(tag)) return 'contains';
  const derived = DERIVED_ALLERGENS[tag] ?? [];
  if (derived.some((pid) => tagSet.has(pid))) return 'contains';
  let anyUnknown = false;
  let anyMay = false;
  for (const ing of r.ingredients) {
    const p = PRODUCTS.find((x) => x.id === ing.productId);
    if (!p) { anyUnknown = true; continue; }
    const st = allergenPresenceFor(p, tag);
    if (st === 'contains') return 'contains';
    if (st === 'may-contain') anyMay = true;
    if (st === 'unknown') anyUnknown = true;
  }
  if (anyMay) return 'may-contain';
  return anyUnknown ? 'unknown' : 'verified-free';
}

/** Причина блокировки: restriction, бьющий в рецепт (жёсткие/все виды — см. параметр). */
function hitsRestriction(member: Member, r: Recipe, kinds: 'hard' | 'soft' | 'all'): Restriction | undefined {
  const list = (member.restrictions ?? []).filter((x) =>
    kinds === 'all' ? true : kinds === 'hard' ? isHardRestriction(x.kind) : !isHardRestriction(x.kind),
  );
  for (const res of list) {
    const st = recipeAllergenStatus(r, res.tag);
    if (kinds === 'hard') {
      // Жёсткие ограничения: блокирует ЛЮБОЕ присутствие кроме 'verified-free'
      // (contains/may-contain/unknown — не считаем безопасным, ТЗ п.13/17).
      if (st !== 'verified-free') return res;
    } else {
      // Мягкие: избегаем только подтверждённого присутствия.
      if (st === 'contains') return res;
    }
  }
  return undefined;
}

/** Рецепт блокирован жёсткими ограничениями человека? Возвращает причину или undefined. */
export function blockedFor(r: Recipe, member: Member): Restriction | undefined {
  return hitsRestriction(member, r, 'hard');
}

/** Есть ли мягкое (нежёсткое) ограничение на рецепт. */
function softBlockedFor(r: Recipe, member: Member): boolean {
  return hitsRestriction(member, r, 'soft') !== undefined;
}

/**
 * Мягкое ограничение, бьющее в рецепт («не любит» и т.п.) — публичная версия для UI.
 * Не блокирует блюдо, но помечает «не всем подходит».
 */
export function softHitFor(r: Recipe, member: Member): Restriction | undefined {
  return hitsRestriction(member, r, 'soft');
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

/**
 * Семейный пул для ручного выбора «Всем» (SwapSheet): приоритет блюдам, которые
 * не бьют мягкие ограничения никого (не любит / образ жизни). Если таких нет —
 * просто жёстко-безопасные (та же логика, что в автоплане).
 */
export function familySlotPoolPreferSoft(slot: MealSlot, members: Member[]): Recipe[] {
  const base = familySlotPool(slot, members);
  const softFree = base.filter((r) => members.every((m) => !softBlockedFor(r, m)));
  return softFree.length ? softFree : base;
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

/**
 * Конфликт отдельного ПРОДУКТА с жёсткими ограничениями человека (для корзины/дневника).
 * Возвращает человекочитаемую строку причины или undefined.
 */
export function hardConflictForProduct(p: Product | undefined, m: Member): string | undefined {
  const kindLabel: Record<string, string> = {
    allergy: 'аллергия', intolerance: 'непереносимость',
    never: 'принципиально не ест', religious: 'религ./этика',
  };
  for (const res of m.restrictions ?? []) {
    if (!isHardRestriction(res.kind)) continue;
    const st = p ? allergenPresenceFor(p, res.tag) : 'unknown';
    if (st !== 'verified-free') {
      const extra =
        st === 'may-contain' ? ' (возможные следы)' :
        st === 'unknown' ? ' (состав не подтверждён)' : '';
      return `${kindLabel[res.kind] ?? 'ограничение'}: ${res.tag}${extra}`;
    }
  }
  return undefined;
}

export interface CartConflict {
  productId: string;
  productName: string;
  memberId: string;
  memberName: string;
  reason: string;
}

/**
 * ПОВТОРНАЯ проверка корзины против АКТУАЛЬНЫХ ограничений всех участников (ТЗ п.18).
 * Профиль или состав могли измениться после наполнения корзины — нельзя полагаться
 * на проверку, выполненную в момент добавления. Запускается при каждом рендере Маркета.
 */
export function cartSafetyAudit(items: { productId: string; grams: number }[], members: Member[]): CartConflict[] {
  const out: CartConflict[] = [];
  for (const item of items) {
    const p = PRODUCTS.find((x) => x.id === item.productId);
    const name = p?.name ?? item.productId;
    for (const m of members) {
      const reason = hardConflictForProduct(p, m);
      if (reason) {
        out.push({
          productId: item.productId, productName: name,
          memberId: m.id, memberName: m.name, reason,
        });
      }
    }
  }
  return out;
}

/* ==================== Энергетика (реестр: science.ts) ==================== */

/**
 * Основной обмен (BMR). Это НЕ суточная норма и НЕ ориентир потребления!
 * Возвращает null, когда формулы BMR к возрасту не применимы (дети <3 лет:
 * расчёт ведётся напрямую от ккал/кг, см. memberKcal).
 *
 * Дети 3–17: Schofield (FAO/WHO/UNU 1985; мальчики 10–18: 17.686·W + 658.2 —
 *   коэффициент сверён с публикацией, см. реестр 'schofield-1985').
 * Взрослые ≥18: Mifflin–St Jeor (1990, ±10%).
 */
export function memberBmr(m: Member): number | null {
  const s = safeMember(m);
  if (s.age < 3) return null; // BMR-формулы к возрасту <3 не применимы
  if (isChild(s)) {
    const w = s.weight;
    let bmr: number;
    if (s.sex === 'm') {
      bmr = s.age <= 10 ? 22.706 * w + 504.3 : 17.686 * w + 658.2;
    } else {
      bmr = s.age <= 10 ? 20.315 * w + 485.9 : 13.384 * w + 692.6;
    }
    return Number.isFinite(bmr) ? bmr : null;
  }
  const bmr =
    s.sex === 'm'
      ? 10 * s.weight + 6.25 * s.height - 5 * s.age + 5
      : 10 * s.weight + 6.25 * s.height - 5 * s.age - 161;
  return Number.isFinite(bmr) && bmr > 0 ? bmr : null;
}

/**
 * ОРИЕНТИР ПОТРЕБЛЕНИЯ (TEE с поправкой на цель у взрослых). Это расчётная оценка,
 * а не медицинская норма — см. статус достоверности (kcalReliability в science.ts).
 *
 * Дети <3: FAO/WHO/UNU ≈80 ккал/кг (грубый ориентир).
 * Дети 3–17: Schofield × PAL (якоря 1.4/1.6/1.8, EFSA 2013); множители целей к детям НЕ применяются.
 * Взрослые: Mifflin × PAL; цель «снижение» = умеренный дефицит ×0.85 (NICE PH53, постепенный подход);
 *   «набор» = ×1.12 (постепенный профицит).
 */
export function memberKcal(m: Member): number {
  const s = safeMember(m);
  if (s.age < 3) {
    return Math.round(s.weight * 80);
  }
  const pal = activityAnchor(s.activity);
  if (isChild(s)) {
    const bmr = memberBmr(s);
    if (bmr === null) return 1200;
    const v = Math.round((bmr * pal) / 10) * 10;
    return Number.isFinite(v) && v > 0 ? v : 1200;
  }
  const bmr = memberBmr(s) ?? (10 * s.weight + 6.25 * s.height - 5 * s.age);
  const goalFactor = s.goal === 'lose' ? 0.85 : s.goal === 'gain' ? 1.12 : 1;
  const v = Math.round((bmr * pal * goalFactor) / 10) * 10;
  return Number.isFinite(v) && v > 0 ? v : 1200;
}

/** Возрастная категория ребёнка (для UI). */
export function childCategory(age: number): string {
  if (age < 3) return 'Малыш (1–2)';
  if (age < 7) return 'Дошкольник';
  if (age < 13) return 'Школьник 6–12';
  return 'Подросток';
}

/** Используемый метод расчёта — короткая строка (полные данные: science.ts → kcalReliability). */
export function kcalMethod(m: Member): string {
  const rawAge = Number((m as any)?.age);
  const pal = activityAnchor(Number((m as any)?.activity));
  if (!Number.isFinite(rawAge) || rawAge < 1) return 'методика не применима';
  if (rawAge < 3) return 'FAO/WHO/UNU ≈80 ккал/кг (грубый ориентир)';
  if (isChild(m)) return `Schofield (FAO/WHO/UNU 1985) × PAL ${pal} (EFSA 2013)`;
  return `Mifflin–St Jeor (1990) × PAL ${pal} (EFSA 2013)`;
}

/**
 * БЖУ — расчётный ориентир (класс А), построенный на референсных значениях (класс Б).
 *
 * Белок: дети по EFSA 2012 PRI — 1–2 года: 0.97 г/кг; 3–17 лет: 0.85 г/кг.
 *        Взрослые по целям (см. реестр 'adult-protein-goals'):
 *        снижение 1.8 г/кг (сохранение тощей массы в дефиците), поддержка/набор 1.6 г/кг.
 * Жиры:  доля энергии (EFSA 2013 RI): 1–2 года ≈40%E; 3–17 лет 30%E (середина RI 25–35);
 *        взрослые 30%E (внутри RI 20–35, согласовано с WHO <30%E).
 * Углеводы: остаток калорий (классический баланс энергий).
 * Результат — приблизительный популяционный ориентир, НЕ индивидуальное назначение.
 */
export function memberMacros(m: Member) {
  const kcal = memberKcal(m);
  const s = safeMember(m);
  let pPerKg: number;
  if (isChild(s)) {
    pPerKg = s.age < 3 ? 0.97 : 0.85; // EFSA 2012 PRI
  } else {
    pPerKg = s.goal === 'lose' ? 1.8 : 1.6; // см. реестр 'adult-protein-goals'
  }
  const p = Math.max(0, Math.round(pPerKg * s.weight));
  const fatPctE = isChild(s) ? (s.age < 3 ? 0.4 : 0.3) : 0.3;
  const f = Math.max(0, Math.round((kcal * fatPctE) / 9));
  const c = Math.max(0, Math.round((kcal - p * 4 - f * 9) / 4));
  return { kcal, p, f, c };
}

export function familyKcal(members: Member[]): number {
  return members.reduce((s, m) => s + memberKcal(m), 0);
}

/* ==================== Планирование недели ==================== */

function mulberry(seed: number) {
  // Канонический mulberry32 (FINAL AUDIT D1.2: был урезан один шаг смешивания
  // и вызов Math.imul с одним аргументом — TS2554; в рантайме второй аргумент
  // становился 0, что нейтрализовало шаг). Детерминированность сохранена.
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
 * Генерация недельного меню — ДВУХФАЗНАЯ СХЕМА (исправление жалобы пользователя
 * «меняешь блюдо одному — меняется меню у всех»).
 *
 * Фаза A (buildBaseWeek): строится базовая неделя БЕЗ замен. Все потоки ГПСЧ
 *   потребляются детерминированно и всегда одинаково. Ранее замена коротко
 *   замыкала выбор (pickWithVariety пропускался), из-за чего последовательность
 *   случайных чисел СДВИГАЛАСЬ и все последующие приёмы недели «перетасовывались»
 *   — у одного человека в личном режиме и у всей семьи при общей замене.
 *
 * Фаза B (applySwapsToWeek): замены накладываются поверх базовой недели как
 *   чистые переопределения ячеек. Итоговая гарантия: любая замена меняет РОВНО
 *   свою ячейку (день/слот/человек), все остальные ячейки недели байт-в-байт
 *   совпадают с базовой неделей.
 *
 * Режим mode='shared' (по умолчанию): базовая неделя старается давать одно блюдо
 *   на всех из семейно-безопасного пула; если общего безопасного нет — каждому
 *   личное из его пула; человеку без безопасных вариантов — null (пустой слот).
 *   Неизвестный состав не считается безопасным (ТЗ п.17).
 *
 * Режим mode='personal' («каждому своё»): каждому сразу личное блюдо из ЕГО пула.
 *
 * Безопасность замен (валидация в фазе B):
 *  - `day:slot:memberId` — рецепт обязан быть в жёстко-безопасном пуле этого
 *    человека, иначе замена игнорируется (безопасность выше выбора);
 *  - `day:slot` (семейная, только в режиме 'shared') — рецепт обязан быть в
 *    семейном жёстко-безопасном пуле; действует на тех, у кого нет личной замены.
 */
export function buildWeek(
  members: Member[],
  seed: number,
  swaps: Record<string, string>,
  mode: PlanMode = 'shared',
): PlannedMeal[][] {
  const base = buildBaseWeek(members, seed, mode);
  return applySwapsToWeek(base, members, swaps, mode);
}

/** Фаза A: детерминированная базовая неделя БЕЗ замен (все ГПСЧ-потоки стабильны). */
function buildBaseWeek(members: Member[], seed: number, mode: PlanMode): PlannedMeal[][] {
  const rand = mulberry(seed * 7919 + 13);

  // Личный ГПСЧ на каждого человека: блюда разных людей независимы.
  const memberRandCache = new Map<string, () => number>();
  const memberRand = (m: Member): (() => number) => {
    let r = memberRandCache.get(m.id);
    if (!r) {
      let h = 0;
      for (const ch of m.id) h = (h * 31 + ch.charCodeAt(0)) | 0;
      r = mulberry((seed * 7919 + 13 + h) | 0);
      memberRandCache.set(m.id, r);
    }
    return r;
  };

  const usedShared: Record<MealSlot, string[]> = { breakfast: [], lunch: [], dinner: [], snack: [] };
  const usedByMember: Record<string, Record<MealSlot, string[]>> = {};
  for (const m of members) {
    usedByMember[m.id] = { breakfast: [], lunch: [], dinner: [], snack: [] };
  }

  /** Личное блюдо участника в слоте: разнообразный выбор из его пула → null. */
  const personalFor = (m: Member, slot: MealSlot): Recipe | undefined => {
    const pool = memberSlotPool(slot, m);
    const recent = usedByMember[m.id][slot];
    return pickWithVariety(pool, recent, memberRand(m));
  };

  const week: PlannedMeal[][] = [];
  for (let day = 0; day < 7; day++) {
    const meals: PlannedMeal[] = [];
    for (const slot of SLOTS) {
      // --- Пытаемся общее блюдо (только в режиме 'shared') ---
      const sharedPoolBase = mode === 'shared' ? familySlotPool(slot, members) : [];
      const sharedPoolSoft = sharedPoolBase.filter((r) => members.every((m) => !softBlockedFor(r, m)));
      const sharedPool = sharedPoolSoft.length ? sharedPoolSoft : sharedPoolBase;

      const sharedRecipe = pickWithVariety(sharedPool, usedShared[slot], rand);

      if (sharedRecipe) {
        const byMember: Record<string, string | null> = {};
        const gramsByMember: Record<string, number> = {};
        for (const m of members) {
          byMember[m.id] = sharedRecipe.id;
          gramsByMember[m.id] = portionGrams(m, slot, sharedRecipe);
        }
        usedShared[slot].push(sharedRecipe.id);
        if (usedShared[slot].length > 3) usedShared[slot].shift();
        meals.push({ slot, byMember, gramsByMember, shared: true });
        continue;
      }

      // --- Общего безопасного нет (или режим 'personal'): индивидуальные блюда ---
      const byMember: Record<string, string | null> = {};
      const gramsByMember: Record<string, number> = {};
      let anyDish = false;
      for (const m of members) {
        const personal = personalFor(m, slot);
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
          ? (mode === 'personal'
            ? 'Личный рацион: у каждого своё блюдо'
            : 'Общего безопасного блюда нет — подобраны индивидуальные')
          : 'Нет безопасных рецептов для текущих ограничений',
      });
    }
    week.push(meals);
  }
  return week;
}

/** Пересчитывает производные флаги слота после замен. */
function recomputeMealFlags(meal: PlannedMeal, members: Member[]): void {
  const anyDish = members.some((m) => !!meal.byMember[m.id]);
  meal.empty = !anyDish;
  const firstId = members[0]?.id;
  meal.shared =
    !!firstId && members.every((m) => meal.byMember[m.id] && meal.byMember[m.id] === meal.byMember[firstId]);
}

/** Фаза B: накладывает замены поверх базовой недели как чистые переопределения. */
function applySwapsToWeek(
  base: PlannedMeal[][],
  members: Member[],
  swaps: Record<string, string>,
  mode: PlanMode,
): PlannedMeal[][] {
  const entries = Object.entries(swaps ?? {});
  if (entries.length === 0) return base;

  // Клонируем все слоты: базовая неделя остаётся нетронутой
  const week: PlannedMeal[][] = base.map((day) => day.map((meal) => ({ ...meal })));
  const mealAt = (day: number, slot: string): PlannedMeal | undefined => {
    if (!Number.isInteger(day) || day < 0 || day > 6) return undefined;
    return week[day]?.find((m) => m.slot === slot);
  };

  // 1) Семейные замены `day:slot` (легаси-ключ и «Всем» в shared-режиме)
  for (const [key, recipeId] of entries) {
    const parts = key.split(':');
    if (parts.length !== 2) continue;
    if (mode !== 'shared') continue; // в личном режиме общих блюд нет по определению
    const day = Number(parts[0]);
    const meal = mealAt(day, parts[1]);
    if (!meal) continue;
    const r = familySlotPool(meal.slot, members).find((x) => x.id === recipeId);
    if (!r) continue; // безопасность выше выбора
    for (const m of members) {
      if (swaps[`${day}:${meal.slot}:${m.id}`]) continue; // личная замена сильнее семейной
      meal.byMember[m.id] = r.id;
      meal.gramsByMember[m.id] = portionGrams(m, meal.slot, r);
    }
    recomputeMealFlags(meal, members);
  }

  // 2) Личные замены `day:slot:memberId`
  for (const [key, recipeId] of entries) {
    const parts = key.split(':');
    if (parts.length !== 3) continue;
    const day = Number(parts[0]);
    const meal = mealAt(day, parts[1]);
    const m = members.find((x) => x.id === parts[2]);
    if (!meal || !m) continue;
    const r = memberSlotPool(meal.slot, m).find((x) => x.id === recipeId);
    if (!r) continue; // безопасность выше выбора
    meal.byMember[m.id] = r.id;
    meal.gramsByMember[m.id] = portionGrams(m, meal.slot, r);
    recomputeMealFlags(meal, members);
  }

  return week;
}

/** Порция человека (г) под его норму и конкретный рецепт. */
export function portionGrams(m: Member, slot: MealSlot, recipe: Recipe): number {
  const slotKcal = memberKcal(m) * SLOT_SHARE[slot];
  if (!recipe.kcal100) return 0;
  // Тонкая настройка аппетита ±20% (0.8–1.2). Дефолт 1.
  const appetite = Number.isFinite(Number(m.appetite)) ? Math.max(0.8, Math.min(1.2, Number(m.appetite))) : 1;
  return Math.max(0, Math.round((slotKcal / recipe.kcal100) * 100 * appetite));
}

/**
 * Товары «есть дома» с реальным количеством (холодильник) — вычитаются из корзины.
 * Возвращает массив с пересчётом: если в холодильнике 200 г молока, а в корзине 1000 г —
 * вернётся 800 г к покупке; если в холодильнике ≥ корзины — 0 (всё есть).
 */
export function applyFridgeToCart(cart: CartItem[], fridge: FridgeItem[]): CartItem[] {
  const map = new Map(fridge.map((f) => [f.productId, f.grams]));
  return cart
    .map((i) => {
      const have = map.get(i.productId) ?? 0;
      if (have <= 0) return i;
      const need = Math.max(0, i.grams - have);
      return { productId: i.productId, grams: need };
    })
    .filter((i) => i.grams > 0);
}

/** Сколько продуктов есть дома (для показа «из них N дома») по корзине. */
export function fridgeAvailableForCart(cart: CartItem[], fridge: FridgeItem[]): { productId: string; available: number }[] {
  const map = new Map(fridge.map((f) => [f.productId, f.grams]));
  return cart
    .map((i) => ({ productId: i.productId, available: Math.min(i.grams, map.get(i.productId) ?? 0) }))
    .filter((x) => x.available > 0);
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
export function eatenGrams(meal: PlannedMeal, memberId: string, rec?: { status: string; grams?: number }): number | undefined {
  const planned = meal.gramsByMember[memberId] ?? 0;
  if (!rec) return undefined; // не отмечено — считаем «план», не съеденное
  if (rec.status === 'skipped') return 0;
  if (rec.status === 'full') return planned;
  return Math.max(0, Math.min(planned, rec.grams ?? planned)); // partial
}

/** Ккал фактически съеденного в слоте. */
export function eatenKcalForMember(meal: PlannedMeal, memberId: string, rec?: { status: string; grams?: number }): number {
  const g = eatenGrams(meal, memberId, rec);
  if (g === undefined) return 0;
  const r = mealForMember(meal, memberId);
  if (!r) return 0;
  return Math.round((g * r.kcal100) / 100);
}

export function eatenMacrosForMember(meal: PlannedMeal, memberId: string, rec?: { status: string; grams?: number }) {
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
export function extraKcalForMember(extra: { kcal100: number; grams: number }[]): number {
  return Math.round(extra.reduce((s, e) => s + (e.kcal100 * e.grams) / 100, 0));
}

/** Сводка дня человека: план / съедено (включая доп. еду) / остаток до ориентира. */
export function dayIntakeForMember(
  week: PlannedMeal[][],
  day: number,
  m: Member,
  eaten: Record<string, { status: string; grams?: number }>,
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
 * Аллергенная безопасность гарантирована построением week (only safe recipes),
 * НО при рендере корзины выполняется повторный аудит (cartSafetyAudit — ТЗ п.18):
 * профиль или состав могли измениться после добавления.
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

/**
 * РАЗБИВКА корзины по людям: productId -> memberId -> граммы.
 * Одна семейная корзина собирается «в целом», но каждый продукт в ней
 * посчитан из ЛИЧНОГО меню каждого участника (его блюда, его порции).
 * Сумма по людям (с округлением вверх до 50 г на продукт) совпадает с aggregateCart.
 */
export function cartPerMember(week: PlannedMeal[][]): Record<string, Record<string, number>> {
  const acc: Record<string, Record<string, number>> = {};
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
          (acc[ing.productId] ??= {});
          acc[ing.productId][memberId] = (acc[ing.productId][memberId] ?? 0) + ing.grams * scale;
        }
      }
    }
  }
  // округление вверх до 50 г на человека (как упаковка), чтобы сумма была честной
  for (const byM of Object.values(acc)) {
    for (const [mid, g] of Object.entries(byM)) {
      byM[mid] = Math.ceil(g / 50) * 50;
    }
  }
  return acc;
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

/* ==================== Индивидуальные ориентиры: диапазон и «как считаем» ==================== */

/**
 * Индивидуальный ДИАПАЗОН дневного ориентира вместо одной цифры.
 * Ширина ±10% — честная ошибка методик (Mifflin ±10%, SEE Schofield 67–111 ккал ≈ ±10%).
 * Конкуренты (YAZIO/Lifesum) показывают именно диапазон — одна цифра выглядит
 * точнее, чем она есть, и подрывает доверие.
 */
export function kcalRange(m: Member): [number, number] {
  const kcal = memberKcal(m);
  const lo = Math.max(0, Math.round(kcal * 0.9 / 10) * 10);
  const hi = Math.round(kcal * 1.1 / 10) * 10;
  return [lo, hi];
}

/** Человеческая подпись уровня активности (PAL-якорь EFSA) — как в онбординге YAZIO. */
export function activityHuman(v: number): string {
  const pal = activityAnchor(v);
  if (pal === 1.4) return 'сидячий день';
  if (pal === 1.6) return 'обычная активность';
  return 'много движения';
}

export interface MemberFactor {
  icon: string;
  label: string;   // «Возраст»
  value: string;   // «6 лет»
  effect: string;  // простым словам, как этот параметр влияет на ориентир
}

/**
 * Из ЧЕГО сложился личный ориентир человека — видимая индивидуальность.
 * Каждый фактор — с человеческим объяснением (паттерн YAZIO «How our calculator works»):
 * ни одного скрытого коэффициента, всё можно проверить руками.
 */
export function memberFactors(m: Member): MemberFactor[] {
  const s = safeMember(m);
  const rawAge = Number((m as any)?.age);
  const child = Number.isFinite(rawAge) && rawAge < 18;
  const factors: MemberFactor[] = [];

  factors.push({
    icon: '🎂',
    label: 'Возраст',
    value: `${Math.floor(s.age)} ${pluralYears(Math.floor(s.age))}`,
    effect: child
      ? 'организм растёт — норма считается по возрастной группе, без «снижения веса»'
      : 'с возрастом обмен замедляется — формула вычитает это',
  });
  factors.push({
    icon: s.sex === 'm' ? '👦' : '👧',
    label: 'Пол',
    value: s.sex === 'm' ? 'мужской' : 'женский',
    effect: 'мышечная масса у мужчин в среднем выше — обмен быстрее',
  });
  factors.push({
    icon: '⚖️',
    label: 'Вес',
    value: `${s.weight} кг`,
    effect: 'тело тратит энергию на каждый килограмм — это основа расчёта',
  });
  factors.push({
    icon: '📏',
    label: 'Рост',
    value: `${s.height} см`,
    effect: 'чем выше человек, тем больше поверхность тела и расход энергии',
  });
  factors.push({
    icon: '🏃',
    label: 'Активность',
    value: `${activityHuman(s.activity)} (×${activityAnchor(s.activity)})`,
    effect: 'самая сильная «ручка»: день без движения и день с тренировкой отличаются на 25%',
  });
  if (!child && s.specialState && s.specialState !== 'none') {
    factors.push({
      icon: '🩺',
      label: 'Особое состояние',
      value: SPECIAL_STATE_LABEL[s.specialState] ?? s.specialState,
      effect: 'общая методика этого не учитывает — финальную норму даёт врач',
    });
  }
  factors.push({
    icon: child ? '🌱' : '🎯',
    label: 'Цель',
    value: child
      ? 'растёт — без лимитов'
      : s.goal === 'lose' ? 'постепенное снижение (−15%)' : s.goal === 'gain' ? 'постепенный набор (+12%)' : 'поддержка',
    effect: child
      ? 'детям цели снижения/набора не назначаются — безопасность (NICE, педиатрия)'
      : 'уместный шаг, не голодание: −15% или +12% к базовой норме',
  });
  factors.push({
    icon: '🍽️',
    label: 'Аппетит',
    value: s.appetite && s.appetite !== 1
      ? s.appetite > 1 ? `ест больше (+${Math.round((s.appetite - 1) * 100)}%)` : `ест меньше (−${Math.round((1 - s.appetite) * 100)}%)`
      : 'средний',
    effect: 'личная «ручка» порций: меняет граммовки блюд, не сам ориентир',
  });
  return factors;
}

const SPECIAL_STATE_LABEL: Record<string, string> = {
  pregnancy: 'беременность',
  lactation: 'кормление грудью',
  'chronic-disease': 'хроническое заболевание',
};

function pluralYears(n: number): string {
  const m10 = n % 10, m100 = n % 100;
  if (m10 === 1 && m100 !== 11) return 'год';
  if (m10 >= 2 && m10 <= 4 && (m100 < 12 || m100 > 14)) return 'года';
  return 'лет';
}

/* ==================== «Есть дома» и «приготовили» ==================== */

/** Товары, которые действительно нужно купить (без отмеченных «есть дома»). */
export function activeCartItems(items: CartItem[], pantry: string[]): CartItem[] {
  const set = new Set(pantry);
  return items.filter((i) => !set.has(i.productId));
}

/**
 * Сколько продуктов списать из корзины, когда блюдо приготовлено.
 * Считается по запланированным порциям всех, кто ест это блюдо в слоте.
 * Если блюдо не запланировано — возвращает [] (списывать нечего).
 */
export function cookDeduction(
  recipeId: string,
  week: PlannedMeal[][],
  day: number,
  slot: string,
): CartItem[] {
  const meal = week[day]?.find((m) => m.slot === slot);
  if (!meal) return [];
  let totalGrams = 0;
  for (const [memberId, id] of Object.entries(meal.byMember)) {
    if (id !== recipeId) continue;
    totalGrams += meal.gramsByMember[memberId] ?? 0;
  }
  if (totalGrams <= 0) return [];
  const r = RECIPES.find((x) => x.id === recipeId);
  if (!r || !r.baseGrams) return [];
  const scale = totalGrams / r.baseGrams;
  return r.ingredients.map((i) => ({
    productId: i.productId,
    grams: Math.ceil((i.grams * scale) / 50) * 50,
  }));
}
