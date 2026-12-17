/**
 * P1.1 — МНОГОУРОВНЕВОЕ РАЗНООБРАЗИЕ НЕДЕЛЬНОГО МЕНЮ.
 *
 * Прежний pickWithVariety (nutrition.ts) предотвращал только повтор последних
 * трёх ID рецептов. Но «куриные котлеты с гречкой» и «куриные котлеты с рисом» —
 * разные ID при практически одном блюде; окно ID не мешало неделе, где курица
 * стоит в обедах и ужинах 5 дней подряд, а на завтрак все 7 дней — молочная каша.
 *
 * Новый модуль добавляет к окну ID взвешенную оценку кандидатов по ПЯТИ уровням:
 *   1. Основное блюдо (у составной тарелки — ID основной части, не всей тарелки).
 *   2. Основной белковый продукт (курица/индейка/говядина/рыба/яйца/бобовые/творог/
 *      молочное/грибы — только категории, реально присутствующие в справочнике).
 *   3. Гарнир (крупы, картофель, макароны, бобовые, овощные гарниры).
 *   4. Ключевые овощи (не ароматика: лук/чеснок/зелень исключены).
 *   5. Тип блюда (суп/горячее/салат/каша/завтрак/перекус/десерт/напиток) —
 *      чередование вместо механически одинаковых дней.
 *
 * Идентификация ингредиентов — ТОЛЬКО по структурированным данным:
 * ingredients[].productId → справочник продуктов + БЖУ (dishArt.PFC).
 * Названия блюд нигде не используются (кроме типов по явным тегам каталога).
 *
 * Безопасность выше разнообразия: модуль НИЧЕГО не знает об ограничениях —
 * пулы безопасности формируются в nutrition.ts, оценка выбирает только из
 * уже жёстко-безопасных кандидатов. При малом пуле штрафы одинаково
 * распределяются по всем и выбор остаётся возможным (безопасный fallback).
 *
 * Детерминированность: один вызов rand() на выбор; веса — ЦЕЛЫЕ степени двойки
 * (без Math.exp — транцендентные функции могут отличаться между движками JS,
 * а целочисленная арифметика байт-в-байт одинакова везде). Тот же seed + те же
 * настройки → то же меню.
 *
 * Производительность: признаки каждого рецепта считаются ОДИН раз и кэшируются
 * по объекту рецепта (WeakMap); в горячем цикле выборки категории закодированы
 * малыми целыми, овощи — битмаской (12 бит) с таблицей popcount — ноль строковых
 * операций на кандидата (каталог 1888 рецептов, пулы до ~850 кандидатов,
 * ~120 выборок за неделю — суммарно единицы миллисекунд).
 */
import type { MealSlot, PlannedMeal, Recipe } from './types';
import { pfcFor } from './dishArt';
import { allRecipeById } from '../data/recipes';

/* ==================== Категории (справочник → факт каталога) ==================== */

/**
 * Белковые категории. Состав ЗАДАН фактическим каталогом продуктов:
 * «свинина»/«баранина» отсутствуют в каталоге и потому категорий не создают
 * (совместимость ограничений — отдельная система, не эта).
 */
const PROTEINS = ['курица', 'индейка', 'говядина', 'рыба', 'яйца', 'бобовые', 'творог', 'молочное', 'грибы'] as const;

/** Продукт → индекс белковой категории. */
const PROTEIN_IDX: Record<string, number> = {
  chicken: 0, turkey: 1, beef: 2,
  salmon: 3, cod: 3, mackerel: 3, pollock: 3,
  eggs: 4,
  lentil: 5, chickpea: 5, peas: 5,
  cottage: 6,
  milk: 7, yogurt: 7, cheese: 7, cream: 7, sourcream: 7, kefir: 7, butter: 7,
  mushrooms: 8,
};

/** Категории гарниров (крупы/картофель/макароны/бобовые/овощные — по каталогу). */
const SIDES = ['картофель', 'рис', 'гречка', 'макароны', 'другие крупы', 'бобовые', 'овощи'] as const;

/** Углеводный гарнир: продукт → индекс категории. */
const SIDE_CARB_IDX: Record<string, number> = {
  potato: 0, rice: 1, buckwheat: 2, pasta: 3,
  bulgur: 4, couscous: 4, barley: 4, corngrits: 4, semolina: 4, oats: 4,
  peas: 5,
};
/** Овощные гарниры и салаты-дополнения → категория «овощи» (индекс 6). */
const SIDE_VEG_SET = new Set([
  'broccoli', 'cabbage', 'zucchini', 'pepper', 'pumpkin', 'carrot',
  'tomato', 'cucumber', 'beet', 'mushrooms', 'spinach', 'pickles',
]);
const SIDE_VEG_IDX = 6;

/** Типы блюд для чередования (уровень 5). */
const TYPES = ['суп', 'салат', 'каша', 'десерт', 'напиток', 'горячее', 'завтрак', 'перекус', 'прочее'] as const;

/**
 * Ключевые овощи разнообразия (порядок = биты маски). Лук/чеснок/зелень —
 * ароматика, присутствует почти во всём и разнообразие не характеризует.
 */
const VEGS = ['broccoli', 'tomato', 'cucumber', 'pepper', 'zucchini', 'cabbage', 'beet', 'pumpkin', 'mushrooms', 'spinach', 'carrot', 'pickles'] as const;
const KEY_VEG = new Set<string>(VEGS);

/** Суп — самостоятельное блюдо (к нему планер подбирает «второе»). */
function isSoup(r: Recipe): boolean {
  return r.tags?.includes('суп') ?? false;
}

/* ==================== Целочисленные утилиты производительности ==================== */

/** Реестр ID основных блюд → малый целый индекс (динамический, растёт один раз). */
const MAIN_IDX = new Map<string, number>();
function mainIdxOf(id: string): number {
  let i = MAIN_IDX.get(id);
  if (i === undefined) {
    i = MAIN_IDX.size;
    MAIN_IDX.set(id, i);
  }
  return i;
}

/** Таблица popcount для битмасок овощей (12 бит → 4096 значений). */
const POPCOUNT = new Uint8Array(4096);
for (let i = 1; i < 4096; i++) POPCOUNT[i] = POPCOUNT[i >> 1] + (i & 1);

const SLOT_ORDER: MealSlot[] = ['breakfast', 'lunch', 'dinner', 'snack'];
function slotIdx(slot: MealSlot): number {
  return SLOT_ORDER.indexOf(slot);
}

/* ==================== Признаки рецепта ==================== */

export interface RecipeVarietyFeatures {
  /** Идентичность ОСНОВНОГО блюда: у составной тарелки — ID основной части
   *  (документированный инвариант каталога: photoId составного = ID основного),
   *  у самостоятельного рецепта — собственный ID. */
  mainId: string;
  /** Основной белок: носитель с максимумом (белок_на_100г × граммы) из PFC. */
  protein: string | null;
  /** Категория гарнира (углевод ≥100 г; иначе овощи ≥120 г; у супов null). */
  side: string | null;
  /** Ключевые овощи (≥60 г). */
  veg: string[];
  /** Тип блюда для чередования (уровень 5). */
  type: string;
}

/** Творог — белковый носитель завтраков/перекусов: сортится отдельно от «молочного». */
function proteinOf(r: Recipe): string | null {
  let best: string | null = null;
  let bestScore = 0;
  for (const ing of r.ingredients) {
    const idx = PROTEIN_IDX[ing.productId];
    if (idx === undefined) continue;
    const score = pfcFor(ing.productId)[0] * ing.grams;
    if (score > bestScore) {
      bestScore = score;
      best = PROTEINS[idx];
    }
  }
  return best;
}

function sideOf(r: Recipe): string | null {
  if (isSoup(r)) return null;
  let carbIdx = -1;
  let carbG = 0;
  let vegG = 0;
  for (const ing of r.ingredients) {
    const g = ing.grams;
    const carb = SIDE_CARB_IDX[ing.productId];
    if (carb !== undefined && g >= 100 && g > carbG) {
      carbG = g;
      carbIdx = carb;
    }
    if (SIDE_VEG_SET.has(ing.productId) && g > vegG) vegG = g;
  }
  if (carbIdx >= 0) return SIDES[carbIdx];
  return vegG >= 120 ? SIDES[SIDE_VEG_IDX] : null;
}

function vegOf(r: Recipe): string[] {
  const out: string[] = [];
  for (const ing of r.ingredients) {
    if (KEY_VEG.has(ing.productId) && ing.grams >= 60) out.push(ing.productId);
  }
  return out;
}

function dishTypeOf(r: Recipe): string {
  const t = r.tags ?? [];
  if (t.includes('суп')) return 'суп';
  if (t.includes('салат')) return 'салат';
  if (t.includes('каша')) return 'каша';
  if (t.includes('десерт')) return 'десерт';
  if (t.includes('напиток')) return 'напиток';
  if (t.includes('горячее')) return 'горячее';
  if (r.slot === 'breakfast') return 'завтрак';
  if (r.slot === 'snack') return 'перекус';
  return 'прочее';
}

const FEATURE_CACHE = new WeakMap<Recipe, RecipeVarietyFeatures>();

/** Признаки рецепта (кэшируются по объекту — тяжёлая часть выполняется один раз). */
export function varietyFeatures(r: Recipe): RecipeVarietyFeatures {
  let f = FEATURE_CACHE.get(r);
  if (f) return f;
  f = {
    mainId: r.parts ? (r.photoId ?? r.id) : r.id,
    protein: proteinOf(r),
    side: sideOf(r),
    veg: vegOf(r),
    type: dishTypeOf(r),
  };
  FEATURE_CACHE.set(r, f);
  return f;
}

/** Целочисленный образ признаков для горячего цикла (без строковых операций). */
interface FeatureInts {
  mainIdx: number;
  proteinIdx: number; // -1 — белка нет
  sideIdx: number;    // -1 — гарнира нет
  typeIdx: number;
  vegMask: number;    // биты VEGS
}

const FEATURE_INTS_CACHE = new WeakMap<RecipeVarietyFeatures, FeatureInts>();

function featureInts(f: RecipeVarietyFeatures): FeatureInts {
  let ints = FEATURE_INTS_CACHE.get(f);
  if (!ints) {
    ints = {
      mainIdx: mainIdxOf(f.mainId),
      proteinIdx: f.protein ? (PROTEINS as readonly string[]).indexOf(f.protein) : -1,
      sideIdx: f.side ? (SIDES as readonly string[]).indexOf(f.side) : -1,
      typeIdx: (TYPES as readonly string[]).indexOf(f.type),
      vegMask: f.veg.reduce((m, v) => m | (1 << (VEGS as readonly string[]).indexOf(v)), 0),
    };
    FEATURE_INTS_CACHE.set(f, ints);
  }
  return ints;
}

/* ==================== История недели «столовой» ==================== */

/** Запись о размещённом блюде: основное или дополнение (гарнир/салат/второе). */
export interface VarietyHistoryEntry {
  day: number;
  slot: MealSlot;
  /** 'main' — основное блюдо приёма (в т.ч. «второе» к супу), 'side' — лёгкое дополнение (салат). */
  kind: 'main' | 'side';
  f: RecipeVarietyFeatures;
}

/** Фиксирует размещение блюда в истории группы (семьи или одного человека). */
export function recordPlacement(
  history: VarietyHistoryEntry[],
  day: number,
  slot: MealSlot,
  kind: 'main' | 'side',
  recipe: Recipe,
): void {
  history.push({ day, slot, kind, f: varietyFeatures(recipe) });
}

/* ==================== Агрегаты истории (строятся ОДИН раз на выбор) ==================== */

interface HistoryAggregates {
  /** Число размещений и последний день/слот — по целым индексам категорий. */
  mainCount: Int16Array;
  mainLastDay: Int8Array;
  proteinCount: Int16Array;
  proteinLastDay: Int8Array;
  sideCount: Int16Array;
  sideLastDay: Int8Array;
  sideLastSlot: Int8Array;
  /** Битмаска овощей за последние VEG_RECENT_DAYS дней. */
  vegRecentMask: number;
  /** Типы блюд ЭТОГО слота за неделю (только основные), по индексам TYPES. */
  typeCount: Int16Array;
}

/** Массивы агрегатов с запасом: реестр mainIdx может дорасти на новых рецептах. */
const IDX_HEADROOM = 64;

function buildAggregates(history: readonly VarietyHistoryEntry[], day: number, slot: MealSlot): HistoryAggregates {
  const nMain = MAIN_IDX.size + IDX_HEADROOM;
  const nProt = PROTEINS.length;
  const nSide = SIDES.length;
  const nType = TYPES.length;
  const agg: HistoryAggregates = {
    mainCount: new Int16Array(nMain),
    mainLastDay: new Int8Array(nMain),
    proteinCount: new Int16Array(nProt),
    proteinLastDay: new Int8Array(nProt),
    sideCount: new Int16Array(nSide),
    sideLastDay: new Int8Array(nSide),
    sideLastSlot: new Int8Array(nSide),
    vegRecentMask: 0,
    typeCount: new Int16Array(nType),
  };
  const vegFrom = day - VEG_RECENT_DAYS;
  const sIdx = slotIdx(slot);
  for (const e of history) {
    const ints = featureInts(e.f);
    if (e.kind === 'main') {
      agg.mainCount[ints.mainIdx]++;
      agg.mainLastDay[ints.mainIdx] = e.day;
      if (ints.proteinIdx >= 0) {
        agg.proteinCount[ints.proteinIdx]++;
        agg.proteinLastDay[ints.proteinIdx] = e.day;
      }
      if (e.slot === slot) agg.typeCount[ints.typeIdx]++;
    }
    if (ints.sideIdx >= 0) {
      agg.sideCount[ints.sideIdx]++;
      agg.sideLastDay[ints.sideIdx] = e.day;
      agg.sideLastSlot[ints.sideIdx] = slotIdx(e.slot);
    }
    if (e.day >= vegFrom) agg.vegRecentMask |= ints.vegMask;
  }
  void sIdx;
  return agg;
}

/* ==================== Веса оценки (обоснование в доктестах variety.test.ts) ==================== */

/** Уровень 1: повтор основного блюда — доминирующий штраф (приоритет над белком). */
const MAIN_REPEAT_WEIGHT = 45;
const MAIN_REPEAT_MAX_OCCURRENCES = 2;
/** Уровень 2: повтор белковой категории — заметный, но слабее основного. */
const PROTEIN_REPEAT_WEIGHT = 9;
const PROTEIN_REPEAT_MAX_OCCURRENCES = 3;
/** Уровень 3: повтор категории гарнира. */
const SIDE_REPEAT_WEIGHT = 12;
const SIDE_REPEAT_MAX_OCCURRENCES = 3;
/** Тот же гарнир ВЧЕРА в том же слоте — «несколько дней подряд» (дополнительный штраф). */
const SIDE_ADJACENT_DAY_BONUS = 8;
/** Уровень 4: доля овощей кандидата, уже встречавшихся за последние 3 дня. */
const VEG_REPEAT_WEIGHT = 14;
const VEG_RECENT_DAYS = 3;
/** Уровень 5: повтор типа блюда в том же слоте (чередование вместо механики). */
const TYPE_REPEAT_WEIGHT = 4;
const TYPE_REPEAT_MAX_OCCURRENCES = 3;
/** Затухание важности по давности: 1.0 (сегодня/тот же день) → 0.1 (6 дней назад). */
const RECENCY_DECAY = 0.15;
/** Квантование и потолок весов выборки: вес = 2^(MAX_LEVEL − floor(штраф/QUANT)). */
const SOFTMAX_QUANT = 6;
const SOFTMAX_MAX_LEVEL = 20;

function recency(ageDays: number): number {
  return Math.max(0.1, 1 - RECENCY_DECAY * Math.max(0, ageDays));
}

function scoreOfPacked(
  mainIdx: number,
  proteinIdx: number,
  sideIdx: number,
  typeIdx: number,
  vegMask: number,
  agg: HistoryAggregates,
  day: number,
  kind: 'main' | 'side',
  slotIdxCur: number,
): number {
  let s = 0;
  if (kind === 'main') {
    // Уровень 1: основное блюдо
    const c = agg.mainCount[mainIdx];
    if (c) s += MAIN_REPEAT_WEIGHT * recency(day - agg.mainLastDay[mainIdx]) * Math.min(c, MAIN_REPEAT_MAX_OCCURRENCES);
    // Уровень 2: белковый продукт
    if (proteinIdx >= 0) {
      const pc = agg.proteinCount[proteinIdx];
      if (pc) s += PROTEIN_REPEAT_WEIGHT * Math.min(pc, PROTEIN_REPEAT_MAX_OCCURRENCES) * recency(day - agg.proteinLastDay[proteinIdx]);
    }
  }
  if (sideIdx >= 0) {
    // Уровень 3: гарнир (и у основных тарелок, и у дополнений)
    const sc = agg.sideCount[sideIdx];
    if (sc) {
      s += SIDE_REPEAT_WEIGHT * Math.min(sc, SIDE_REPEAT_MAX_OCCURRENCES) * recency(day - agg.sideLastDay[sideIdx]);
      if (agg.sideLastSlot[sideIdx] === slotIdxCur && day - agg.sideLastDay[sideIdx] === 1) s += SIDE_ADJACENT_DAY_BONUS;
    }
  }
  if (vegMask) {
    // Уровень 4: овощи — доля «уже виденных за 3 дня», не запрет
    const covered = POPCOUNT[vegMask & agg.vegRecentMask];
    if (covered) s += (VEG_REPEAT_WEIGHT * covered) / POPCOUNT[vegMask];
  }
  if (kind === 'main') {
    // Уровень 5: тип блюда в этом слоте за неделю
    const tc = agg.typeCount[typeIdx];
    if (tc) s += TYPE_REPEAT_WEIGHT * Math.min(tc, TYPE_REPEAT_MAX_OCCURRENCES);
  }
  return s;
}

/* ==================== Выбор кандидата ==================== */

export interface VarietyPickContext {
  /** История размещений этой «столовой» (семьи или человека) на текущую неделю. */
  history: readonly VarietyHistoryEntry[];
  /** День недели 0–6. */
  day: number;
  /** Слот приёма пищи. */
  slot: MealSlot;
  /** Окно последних ID того же слота (уровень 0 — прежняя гарантия pickWithVariety). */
  recentIds: readonly string[];
  /** Что подбираем: основное блюдо или дополнение. */
  kind: 'main' | 'side';
}

/**
 * Переиспользуемые буферы горячего цикла (pickVariety синхронен и нереентерабелен —
 * rand() не вызывает pickVariety; экономит ~1,5 МБ аллокаций на неделю).
 */
let scratchScores: Float64Array | null = null;
let scratchWeights: Float64Array | null = null;
let scratchInts: Int32Array | null = null;
function scratchOf(n: number): { scores: Float64Array; weights: Float64Array } {
  if (!scratchScores || !scratchWeights || scratchScores.length < n) {
    const cap = Math.max(n, 2048);
    scratchScores = new Float64Array(cap);
    scratchWeights = new Float64Array(cap);
  }
  if (!scratchInts || scratchInts.length < n * 5) {
    scratchInts = new Int32Array(Math.max(n * 5, 10240));
  }
  return { scores: scratchScores, weights: scratchWeights };
}

/**
 * Разнообразный выбор из пула (уже жёстко-безопасного):
 *  1) окно ID — предпочитаем не повторять последние ID слота (fallback на весь пул);
 *  2) штрафы пяти уровней разнообразия;
 *  3) взвешенная выборка: вес кандидата — целая степень двойки по величине
 *     отставания штрафа от лучшего (минимального); при равных счётах —
 *     равномерный выбор, как в прежнем алгоритме. Глубоко оштрафованные
 *     кандидаты сохраняют вес 1 — безопасный fallback при малом пуле.
 * Один вызов rand() на выбор; пустой пул → undefined.
 */
export function pickVariety(pool: Recipe[], ctx: VarietyPickContext, rand: () => number): Recipe | undefined {
  if (!pool.length) return undefined;
  const n = pool.length;
  const recent = ctx.recentIds;
  // Окно ID: есть свежие? (без аллокации — прямой подсчёт, окно ≤ 3 ID)
  let freshCount = 0;
  if (recent.length) {
    for (let i = 0; i < n; i++) {
      if (!recent.includes(pool[i].id)) freshCount++;
    }
  }
  const preferFresh = freshCount > 0 && freshCount < n;
  // Проход 1: разрешаем признаки ВСЕХ кандидатов и упаковываем целые в скратч —
  // реестр mainIdx заполняется до построения агрегатов (массивы не переполнятся).
  const { scores, weights } = scratchOf(n);
  const ints = scratchInts!;
  for (let i = 0; i < n; i++) {
    const fi = featureInts(varietyFeatures(pool[i]));
    const o = i * 5;
    ints[o] = fi.mainIdx;
    ints[o + 1] = fi.proteinIdx;
    ints[o + 2] = fi.sideIdx;
    ints[o + 3] = fi.typeIdx;
    ints[o + 4] = fi.vegMask;
  }
  const agg = buildAggregates(ctx.history, ctx.day, ctx.slot);
  const sIdxCur = slotIdx(ctx.slot);
  const { day, kind } = ctx;

  // Штрафы: 0 у лучшего, больше у повторов. best = МИНИМУМ штрафа.
  let best = Infinity;
  for (let i = 0; i < n; i++) {
    const o = i * 5;
    const s = scoreOfPacked(ints[o], ints[o + 1], ints[o + 2], ints[o + 3], ints[o + 4], agg, day, kind, sIdxCur);
    scores[i] = s;
    if (s < best) best = s;
  }
  // Веса: кандидаты в окне ID (когда есть свежие) получают вес 0 — они
  // исключаются из выборки без построения отдельного массива «свежих».
  let total = 0;
  for (let i = 0; i < n; i++) {
    let w: number;
    if (preferFresh && recent.includes(pool[i].id)) {
      w = 0;
    } else {
      // Вес убывает со штрафом: уровень = floor(штраф/QUANT), вес = 2^(MAX−уровень).
      // Целые степени двойки — байт-в-байт одинаковы во всех движках (без Math.exp).
      const level = Math.min(SOFTMAX_MAX_LEVEL, Math.max(0, Math.floor((scores[i] - best) / SOFTMAX_QUANT)));
      w = 1 << (SOFTMAX_MAX_LEVEL - level);
    }
    weights[i] = w;
    total += w;
  }
  if (!total) {
    // Все кандидаты в окне ID — прежний fallback: равномерно по всему пулу.
    for (let i = 0; i < n; i++) weights[i] = 1;
    total = n;
  }
  let r = rand() * total;
  for (let i = 0; i < n; i++) {
    r -= weights[i];
    if (r < 0) return pool[i];
  }
  return pool[n - 1];
}

/* ==================== Метрики разнообразия недели ==================== */

export interface GroupVarietyStats {
  /** Размещений основных блюд в группе. */
  totalMains: number;
  /** Уникальных рецептов (ID) среди основных. */
  uniqueRecipes: number;
  /** Уникальных ОСНОВНЫХ блюд (одно основное — много тарелок-вариаций). */
  uniqueMains: number;
  /** Сколько размещений повторили основное блюдо, уже встречавшееся в группе. */
  mainRepeatCount: number;
  /** Сколько размещений основных повторили белковую категорию, уже встречавшуюся. */
  proteinRepeatCount: number;
  /** Сколько размещений повторили категорию гарнира, уже встречавшуюся. */
  sideRepeatCount: number;
  /** Уникальных ключевых овощей за неделю. */
  uniqueVeg: number;
  /** Размещений, у которых ВСЕ ключевые овощи уже встречались ранее. */
  vegFullRepeatCount: number;
  /** Частоты белковых категорий (для точных проверок чередования). */
  proteinCounts: Record<string, number>;
  /** Частоты категорий гарнира. */
  sideCounts: Record<string, number>;
  /** Максимум повторов одной белковой категории. */
  maxProteinRepeats: number;
  /** Максимум повторов одной категории гарнира. */
  maxSideRepeats: number;
  /** Максимум повторов одного типа блюда в одном слоте за неделю. */
  maxSameTypePerSlot: number;
  /** Максимум дней ПОДРЯД с одним основным блюдом в одном слоте. */
  maxConsecutiveSameMain: number;
}

interface Placement {
  mainId: string;
  recipeId: string;
  protein: string | null;
  side: string | null;
  veg: string[];
  type: string;
  slot: MealSlot;
  day: number;
  isMainDish: boolean;
}

function collectPlacements(week: PlannedMeal[][], memberIds: string[]): Map<string, Placement[]> {
  const groups = new Map<string, Placement[]>();
  const add = (group: string, r: Recipe, slot: MealSlot, day: number, isMainDish: boolean) => {
    let arr = groups.get(group);
    if (!arr) {
      arr = [];
      groups.set(group, arr);
    }
    const f = varietyFeatures(r);
    arr.push({
      mainId: f.mainId, recipeId: r.id, protein: f.protein, side: f.side,
      veg: f.veg, type: f.type, slot, day, isMainDish,
    });
  };
  for (let day = 0; day < week.length; day++) {
    for (const meal of week[day]) {
      if (meal.shared) {
        const firstId = memberIds.map((id) => meal.byMember[id]).find(Boolean);
        if (firstId) {
          const r = allRecipeById(firstId);
          if (r) add('family', r, meal.slot, day, true);
          const sideIds = new Set(Object.values(meal.side?.byMember ?? {}).filter((x): x is string => !!x));
          for (const sid of sideIds) {
            const sr = allRecipeById(sid);
            if (sr) add('family', sr, meal.slot, day, false);
          }
        }
        continue;
      }
      for (const id of memberIds) {
        const rid = meal.byMember[id];
        if (!rid) continue;
        const r = allRecipeById(rid);
        if (r) add(id, r, meal.slot, day, true);
        const sid = meal.side?.byMember[id];
        if (sid) {
          const sr = allRecipeById(sid);
          if (sr) add(id, sr, meal.slot, day, false);
        }
      }
    }
  }
  return groups;
}

function statsFor(placements: Placement[]): GroupVarietyStats {
  const s: GroupVarietyStats = {
    totalMains: 0, uniqueRecipes: 0, uniqueMains: 0, mainRepeatCount: 0,
    proteinRepeatCount: 0, sideRepeatCount: 0, uniqueVeg: 0, vegFullRepeatCount: 0,
    proteinCounts: {}, sideCounts: {}, maxProteinRepeats: 0, maxSideRepeats: 0,
    maxSameTypePerSlot: 0, maxConsecutiveSameMain: 0,
  };
  const seenRecipe = new Set<string>();
  const seenMain = new Set<string>();
  const seenProtein = new Set<string>();
  const seenSide = new Set<string>();
  const seenVeg = new Set<string>();
  const vegSeenBefore = new Map<string, number>();
  const typePerSlot = new Map<string, number>();
  let consecutive = 0;
  let prevMainId: string | null = null;
  let prevDay = -1;
  let prevSlot: MealSlot | null = null;

  for (const p of placements) {
    if (p.isMainDish) {
      s.totalMains++;
      if (seenMain.has(p.mainId)) s.mainRepeatCount++;
      seenMain.add(p.mainId);
      seenRecipe.add(p.recipeId);
      if (p.protein) {
        if (seenProtein.has(p.protein)) s.proteinRepeatCount++;
        seenProtein.add(p.protein);
        s.proteinCounts[p.protein] = (s.proteinCounts[p.protein] ?? 0) + 1;
      }
      const tk = `${p.slot}:${p.type}`;
      typePerSlot.set(tk, (typePerSlot.get(tk) ?? 0) + 1);
      if (prevMainId === p.mainId && p.day === prevDay + 1 && p.slot === prevSlot) {
        consecutive++;
        s.maxConsecutiveSameMain = Math.max(s.maxConsecutiveSameMain, consecutive);
      } else {
        consecutive = 0;
      }
      prevMainId = p.mainId;
      prevDay = p.day;
      prevSlot = p.slot;
    }
    if (p.side) {
      if (seenSide.has(p.side)) s.sideRepeatCount++;
      seenSide.add(p.side);
      s.sideCounts[p.side] = (s.sideCounts[p.side] ?? 0) + 1;
    }
    for (const v of p.veg) {
      if (seenVeg.has(v)) vegSeenBefore.set(v, (vegSeenBefore.get(v) ?? 0) + 1);
      else seenVeg.add(v);
    }
    if (p.veg.length > 0 && p.veg.every((v) => (vegSeenBefore.get(v) ?? 0) > 0)) s.vegFullRepeatCount++;
  }

  s.uniqueRecipes = seenRecipe.size;
  s.uniqueMains = seenMain.size;
  s.uniqueVeg = seenVeg.size;
  for (const c of Object.values(s.proteinCounts)) s.maxProteinRepeats = Math.max(s.maxProteinRepeats, c);
  for (const c of Object.values(s.sideCounts)) s.maxSideRepeats = Math.max(s.maxSideRepeats, c);
  for (const c of typePerSlot.values()) s.maxSameTypePerSlot = Math.max(s.maxSameTypePerSlot, c);
  return s;
}

export interface WeekVarietyStats {
  /** Статистика по «столовым»: 'family' для общих блюд, memberId — личные. */
  groups: Record<string, GroupVarietyStats>;
  /** Агрегат по всем группам (суммы складываются, максимумы берутся). */
  aggregate: GroupVarietyStats;
}

/**
 * Метрики разнообразия готовой недели: повторения основных блюд, белковых
 * продуктов, гарниров, овощей, уникальные рецепты и частоты ингредиентов.
 * Используется автотестами P1.1 (пороговые значения — по логике продукта).
 */
export function weekVarietyStats(week: PlannedMeal[][], memberIds: string[]): WeekVarietyStats {
  const groups = collectPlacements(week, memberIds);
  const out: Record<string, GroupVarietyStats> = {};
  const aggregate = statsFor([]);
  for (const [g, placements] of groups) {
    const gs = statsFor(placements);
    out[g] = gs;
    aggregate.totalMains += gs.totalMains;
    aggregate.mainRepeatCount += gs.mainRepeatCount;
    aggregate.proteinRepeatCount += gs.proteinRepeatCount;
    aggregate.sideRepeatCount += gs.sideRepeatCount;
    aggregate.vegFullRepeatCount += gs.vegFullRepeatCount;
    aggregate.maxConsecutiveSameMain = Math.max(aggregate.maxConsecutiveSameMain, gs.maxConsecutiveSameMain);
    aggregate.maxProteinRepeats = Math.max(aggregate.maxProteinRepeats, gs.maxProteinRepeats);
    aggregate.maxSideRepeats = Math.max(aggregate.maxSideRepeats, gs.maxSideRepeats);
    aggregate.maxSameTypePerSlot = Math.max(aggregate.maxSameTypePerSlot, gs.maxSameTypePerSlot);
    aggregate.uniqueVeg = Math.max(aggregate.uniqueVeg, gs.uniqueVeg);
    aggregate.uniqueMains = Math.max(aggregate.uniqueMains, gs.uniqueMains);
    aggregate.uniqueRecipes = Math.max(aggregate.uniqueRecipes, gs.uniqueRecipes);
    for (const [k, v] of Object.entries(gs.proteinCounts)) aggregate.proteinCounts[k] = (aggregate.proteinCounts[k] ?? 0) + v;
    for (const [k, v] of Object.entries(gs.sideCounts)) aggregate.sideCounts[k] = (aggregate.sideCounts[k] ?? 0) + v;
  }
  return { groups: out, aggregate };
}
