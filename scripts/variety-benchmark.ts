/**
 * P1.1 — бенчмарк разнообразия и скорости генерации недельного меню.
 *
 * Запускается на ЛЮБОЙ версии генератора (до/после изменения алгоритма) —
 * признаки извлекаются из ВЫХОДА buildWeek, а не из внутренних структур,
 * поэтому метрики старого и нового алгоритма измеряются одинаковым кодом.
 *
 * Запуск: bun run scripts/variety-benchmark.ts [--json]
 */
import { buildWeek } from '../src/syto/lib/nutrition';
import { pfcFor } from '../src/syto/lib/dishArt';
import { ALL_RECIPES } from '../src/syto/data/recipes';
import type { Member, MealSlot, PlannedMeal, Recipe } from '../src/syto/lib/types';

/* ==================== Признаки рецепта (справочник → категории) ==================== */

/** Белковые категории — по фактическому содержанию белка (PFC dishArt), не по названиям блюд. */
const PROTEIN_CATEGORY: Record<string, string> = {
  chicken: 'курица',
  turkey: 'индейка',
  beef: 'говядина',
  salmon: 'рыба', cod: 'рыба', mackerel: 'рыба', pollock: 'рыба',
  eggs: 'яйца',
  lentil: 'бобовые', chickpea: 'бобовые', peas: 'бобовые',
  cottage: 'творог',
  milk: 'молочное', yogurt: 'молочное', cheese: 'молочное',
  cream: 'молочное', sourcream: 'молочное', kefir: 'молочное', butter: 'молочное',
  mushrooms: 'грибы',
};

/** Углеводные гарниры. */
const SIDE_CARB: Record<string, string> = {
  potato: 'картофель',
  rice: 'рис',
  buckwheat: 'гречка',
  pasta: 'макароны',
  bulgur: 'другие крупы', couscous: 'другие крупы', barley: 'другие крупы',
  corngrits: 'другие крупы', semolina: 'другие крупы', oats: 'другие крупы',
  peas: 'бобовые',
};

/** Овощные гарниры (включая салаты-дополнения). */
const SIDE_VEG: Record<string, string> = {
  broccoli: 'овощи', cabbage: 'овощи', zucchini: 'овощи', pepper: 'овощи',
  pumpkin: 'овощи', carrot: 'овощи', tomato: 'овощи', cucumber: 'овощи',
  beet: 'овощи', mushrooms: 'овощи', spinach: 'овощи', pickles: 'овощи',
};

/** Ключевые овощи (не ароматические: лук/чеснок/зелень исключены). */
const KEY_VEG = new Set([
  'broccoli', 'tomato', 'cucumber', 'pepper', 'zucchini', 'cabbage',
  'beet', 'pumpkin', 'mushrooms', 'spinach', 'carrot', 'pickles',
]);

export function isSoupRecipe(r: Recipe): boolean {
  return r.tags?.includes('суп') ?? false;
}

/** Идентичность основного блюда: у составной тарелки photoId = ID основной части (инвариант каталога). */
export function mainKeyOf(r: Recipe): string {
  return r.parts ? (r.photoId ?? r.id) : r.id;
}

/** Основной белок: продукт-носитель белка с максимумом (белок_на_100г × граммы). */
export function proteinOf(r: Recipe): string | null {
  let best: string | null = null;
  let bestScore = 0;
  for (const ing of r.ingredients) {
    const cat = PROTEIN_CATEGORY[ing.productId];
    if (!cat) continue;
    const score = pfcFor(ing.productId)[0] * ing.grams;
    if (score > bestScore) {
      bestScore = score;
      best = cat;
    }
  }
  return best;
}

/** Категория гарнира: углевод с максимумом граммов (≥100 г), иначе овощи (≥120 г). Супы без гарнира. */
export function sideOf(r: Recipe): string | null {
  if (isSoupRecipe(r)) return null;
  let carbCat: string | null = null;
  let carbG = 0;
  let vegG = 0;
  for (const ing of r.ingredients) {
    const g = ing.grams;
    const carb = SIDE_CARB[ing.productId];
    if (carb && g >= 100 && g > carbG) {
      carbG = g;
      carbCat = carb;
    }
    if (SIDE_VEG[ing.productId] && g > vegG) vegG = g;
  }
  if (carbCat) return carbCat;
  return vegG >= 120 ? 'овощи' : null;
}

/** Ключевые овощи блюда (граммовка ≥ 60 г). */
export function vegOf(r: Recipe): string[] {
  const out: string[] = [];
  for (const ing of r.ingredients) {
    if (KEY_VEG.has(ing.productId) && ing.grams >= 60) out.push(ing.productId);
  }
  return out;
}

/** Тип блюда для чередования (уровень 5). */
export function dishTypeOf(r: Recipe): string {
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

/* ==================== Метрики разнообразия недели ==================== */

export interface GroupStats {
  /** Размещений основных блюд в группе. */
  totalMains: number;
  /** Уникальных рецептов (ID) среди основных. */
  uniqueRecipes: number;
  /** Уникальных ОСНОВНЫХ блюд (одно основное — много ID). */
  uniqueMains: number;
  /** Сколько размещений повторили основное блюдо, уже встречавшееся в группе. */
  mainRepeatCount: number;
  /** Сколько размещений повторили белковую категорию, уже встречавшуюся. */
  proteinRepeatCount: number;
  /** Сколько размещений повторили категорию гарнира, уже встречавшуюся. */
  sideRepeatCount: number;
  /** Уникальных ключевых овощей за неделю. */
  uniqueVeg: number;
  /** Размещений, все овощи которых уже встречались ранее в группе. */
  vegFullRepeatCount: number;
  /** Максимум повторов одной белковой категории (мини-макс по категориям). */
  maxProteinRepeats: number;
  /** Максимум повторов одной категории гарнира. */
  maxSideRepeats: number;
  /** Максимум повторов одного типа блюда в одном слоте за неделю. */
  maxSameTypePerSlot: number;
  /** Максимальное число дней ПОДРЯД с одним и тем же основным блюдом. */
  maxConsecutiveSameMain: number;
}

export function emptyGroupStats(): GroupStats {
  return {
    totalMains: 0, uniqueRecipes: 0, uniqueMains: 0, mainRepeatCount: 0,
    proteinRepeatCount: 0, sideRepeatCount: 0, uniqueVeg: 0,
    vegFullRepeatCount: 0, maxProteinRepeats: 0, maxSideRepeats: 0,
    maxSameTypePerSlot: 0, maxConsecutiveSameMain: 0,
  };
}

interface Placement {
  main: string;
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
    arr.push({
      main: mainKeyOf(r), protein: proteinOf(r), side: sideOf(r),
      veg: vegOf(r), type: dishTypeOf(r), slot, day, isMainDish,
    });
  };
  for (let day = 0; day < week.length; day++) {
    for (const meal of week[day]) {
      const sideRecipeIds = new Set(Object.values(meal.side?.byMember ?? {}).filter((x): x is string => !!x));
      if (meal.shared) {
        const firstId = memberIds.map((id) => meal.byMember[id]).find(Boolean);
        if (firstId) {
          const r = ALL_RECIPES.find((x) => x.id === firstId)!;
          add('family', r, meal.slot, day, true);
          for (const sid of sideRecipeIds) {
            const sr = ALL_RECIPES.find((x) => x.id === sid)!;
            add('family', sr, meal.slot, day, false);
          }
        }
        continue;
      }
      for (const id of memberIds) {
        const rid = meal.byMember[id];
        if (rid) {
          const r = ALL_RECIPES.find((x) => x.id === rid)!;
          add(id, r, meal.slot, day, true);
          const sid = meal.side?.byMember[id];
          if (sid) {
            const sr = ALL_RECIPES.find((x) => x.id === sid)!;
            add(id, sr, meal.slot, day, false);
          }
        }
      }
    }
  }
  return groups;
}

function statsFor(placements: Placement[]): GroupStats {
  const s = emptyGroupStats();
  const seenMain = new Set<string>();
  const seenProtein = new Set<string>();
  const seenSide = new Set<string>();
  const seenVeg = new Set<string>();
  const proteinCounts = new Map<string, number>();
  const sideCounts = new Map<string, number>();
  const typePerSlot = new Map<string, number>();
  const vegSeenCounts = new Map<string, number>();

  // максимумы по дням: основное блюдо, совпадающее с предыдущим днём того же слота
  let consecutive = 0;
  let prevKey: string | null = null;
  let prevDay = -1;
  let prevSlot: MealSlot | null = null;

  for (const p of placements) {
    if (p.isMainDish) s.totalMains++;

    // повтор основного (только основные блюда)
    if (p.isMainDish) {
      if (seenMain.has(p.main)) s.mainRepeatCount++;
      seenMain.add(p.main);
      if (p.protein) {
        if (seenProtein.has(p.protein)) s.proteinRepeatCount++;
        seenProtein.add(p.protein);
        proteinCounts.set(p.protein, (proteinCounts.get(p.protein) ?? 0) + 1);
      }
    }
    // гарнир: и у основного (составная тарелка), и у отдельного дополнения
    if (p.side) {
      if (seenSide.has(p.side)) s.sideRepeatCount++;
      seenSide.add(p.side);
      sideCounts.set(p.side, (sideCounts.get(p.side) ?? 0) + 1);
    }
    // овощи: сколько раз каждый овощ уже встречался в группе до этого размещения
    for (const v of p.veg) {
      if (!seenVeg.has(v)) {
        seenVeg.add(v);
        vegSeenCounts.set(v, 0);
      } else {
        vegSeenCounts.set(v, (vegSeenCounts.get(v) ?? 0) + 1);
      }
    }
    if (p.veg.length > 0 && p.veg.every((v) => (vegSeenCounts.get(v) ?? 0) > 0)) s.vegFullRepeatCount++;

    // тип блюда в слоте
    const tk = `${p.slot}:${p.type}`;
    typePerSlot.set(tk, (typePerSlot.get(tk) ?? 0) + 1);

    // дни подряд с тем же основным (только основные)
    if (p.isMainDish) {
      if (prevKey === p.main && p.day === prevDay + 1 && p.slot === prevSlot) {
        consecutive++;
        s.maxConsecutiveSameMain = Math.max(s.maxConsecutiveSameMain, consecutive);
      } else {
        consecutive = 0;
      }
      prevKey = p.main;
      prevDay = p.day;
      prevSlot = p.slot;
    }
  }

  s.uniqueRecipes = seenMain.size; // уникальные mainKey = уникальные основные рецепта-тарелки
  s.uniqueMains = seenMain.size;
  s.uniqueVeg = seenVeg.size;
  for (const [, c] of proteinCounts) s.maxProteinRepeats = Math.max(s.maxProteinRepeats, c);
  for (const [, c] of sideCounts) s.maxSideRepeats = Math.max(s.maxSideRepeats, c);
  for (const [, c] of typePerSlot) s.maxSameTypePerSlot = Math.max(s.maxSameTypePerSlot, c);
  return s;
}

/* ==================== Сценарии ==================== */

const baseMember = (over: Partial<Member> & { id: string; name: string; sex: 'm' | 'f'; age: number }): Member => ({
  emoji: '🧑', avatarMode: 'illustration', role: 'other', weight: 70, height: 175,
  activity: 1.6, goal: 'keep', restrictions: [], allergies: [], dislikes: [],
  ...over,
});

const FAMILY: Member[] = [
  baseMember({ id: 'father', name: 'Папа', sex: 'm', age: 34, weight: 82, height: 180, role: 'father', emoji: '👨' }),
  baseMember({ id: 'mother', name: 'Мама', sex: 'f', age: 32, weight: 62, height: 166, role: 'mother', emoji: '👩' }),
  baseMember({ id: 'son', name: 'Сын', sex: 'm', age: 8, weight: 26, height: 128, role: 'son', emoji: '👦' }),
  baseMember({ id: 'daughter', name: 'Дочь', sex: 'f', age: 5, weight: 18, height: 110, role: 'daughter', emoji: '👧' }),
];

const RESTRICTED: Member[] = [
  baseMember({ id: 'father', name: 'Папа', sex: 'm', age: 34, weight: 82, height: 180, role: 'father', emoji: '👨',
    restrictions: [{ tag: 'грибы', kind: 'never' }], allergies: [], dislikes: ['грибы'] }),
  baseMember({ id: 'mother', name: 'Мама', sex: 'f', age: 32, weight: 62, height: 166, role: 'mother', emoji: '👩',
    restrictions: [{ tag: 'орехи', kind: 'allergy' }], allergies: ['орехи'], dislikes: [] }),
  baseMember({ id: 'son', name: 'Сын', sex: 'm', age: 8, weight: 26, height: 128, role: 'son', emoji: '👦',
    restrictions: [{ tag: 'молочное', kind: 'intolerance' }], allergies: [], dislikes: [] }),
  baseMember({ id: 'daughter', name: 'Дочь', sex: 'f', age: 5, weight: 18, height: 110, role: 'daughter', emoji: '👧',
    restrictions: [{ tag: 'рыба', kind: 'allergy' }], allergies: ['рыба'], dislikes: [] }),
];

const SEEDS = [1, 42, 1337, 2026, 777777];

function median(xs: number[]): number {
  const arr = [...xs].sort((a, b) => a - b);
  return arr[Math.floor(arr.length / 2)] ?? 0;
}

function runScenario(name: string, members: Member[], mode: 'shared' | 'personal', reps = 15) {
  const rows: Record<string, unknown>[] = [];
  for (const seed of SEEDS) {
    // определённость: два прогона одного seed → байт-в-байт
    const a = JSON.stringify(buildWeek(members, seed, {}, mode));
    const b = JSON.stringify(buildWeek(members, seed, {}, mode));
    const deterministic = a === b;

    // время: 2 прогрева (JIT) + медиана повторов
    for (let w = 0; w < 2; w++) buildWeek(members, seed, {}, mode);
    const times: number[] = [];
    let week: PlannedMeal[][] = [];
    for (let i = 0; i < reps; i++) {
      const t0 = performance.now();
      week = buildWeek(members, seed, {}, mode);
      times.push(performance.now() - t0);
    }

    const ids = members.map((m) => m.id);
    const groups = collectPlacements(week, ids);
    const groupStats: Record<string, GroupStats> = {};
    for (const [g, placements] of groups) groupStats[g] = statsFor(placements);

    // агрегат по всем группам
    const agg = emptyGroupStats();
    for (const gs of Object.values(groupStats)) {
      agg.totalMains += gs.totalMains;
      agg.mainRepeatCount += gs.mainRepeatCount;
      agg.proteinRepeatCount += gs.proteinRepeatCount;
      agg.sideRepeatCount += gs.sideRepeatCount;
      agg.vegFullRepeatCount += gs.vegFullRepeatCount;
      agg.maxConsecutiveSameMain = Math.max(agg.maxConsecutiveSameMain, gs.maxConsecutiveSameMain);
      agg.maxProteinRepeats = Math.max(agg.maxProteinRepeats, gs.maxProteinRepeats);
      agg.maxSideRepeats = Math.max(agg.maxSideRepeats, gs.maxSideRepeats);
      agg.maxSameTypePerSlot = Math.max(agg.maxSameTypePerSlot, gs.maxSameTypePerSlot);
      agg.uniqueVeg = Math.max(agg.uniqueVeg, gs.uniqueVeg);
      agg.uniqueMains = Math.max(agg.uniqueMains, gs.uniqueMains);
      agg.uniqueRecipes = Math.max(agg.uniqueRecipes, gs.uniqueRecipes);
    }

    rows.push({
      seed,
      deterministic,
      medianMs: Math.round(median(times) * 100) / 100,
      emptySlots: week.flat().filter((m) => Object.values(m.byMember).every((v) => !v)).length,
      groupStats,
      aggregate: agg,
    });
  }
  return { scenario: name, mode, members: members.length, rows };
}

const result = {
  catalogSize: ALL_RECIPES.length,
  scenarios: [
    runScenario('семья-4-общая', FAMILY, 'shared'),
    runScenario('семья-4-личная', FAMILY, 'personal'),
    runScenario('семья-4-ограничения', RESTRICTED, 'shared'),
    runScenario('один-человек', [FAMILY[0]], 'shared'),
  ],
};

if (process.argv.includes('--json')) {
  console.log(JSON.stringify(result, null, 2));
} else {
  for (const sc of result.scenarios) {
    console.log(`\n=== ${sc.scenario} (mode=${sc.mode}, members=${sc.members}) ===`);
    for (const r of sc.rows as Record<string, any>[]) {
      const agg = r.aggregate as GroupStats;
      console.log(
        `seed=${r.seed} det=${r.deterministic} ${r.medianMs}ms (медиана 15 прогонов) ` +
        `пустых=${r.emptySlots} размещений=${agg.totalMains} уник.основных=${agg.uniqueMains} ` +
        `повт.основного=${agg.mainRepeatCount} повт.белка=${agg.proteinRepeatCount} ` +
        `повт.гарнира=${agg.sideRepeatCount} овощей_уник=${agg.uniqueVeg} ` +
        `макс_белок=${agg.maxProteinRepeats} макс_гарнир=${agg.maxSideRepeats} ` +
        `макс_тип_в_слоте=${agg.maxSameTypePerSlot} дней_подряд_основное=${agg.maxConsecutiveSameMain}`,
      );
    }
  }
}
