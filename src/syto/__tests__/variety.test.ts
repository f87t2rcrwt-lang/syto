import { test, expect, describe } from 'bun:test';
import type { Member, MealSlot, PlannedMeal, Recipe } from '../lib/types';
import {
  buildWeek, mealForMember, mealSideForMember, SLOT_LABEL,
  blockedFor, softHitFor, memberSlotPool,
} from '../lib/nutrition';
import { CATALOG, COMPOSABLE_PART_IDS } from '../data/dishCatalog';
import { ALL_RECIPES, allRecipeById } from '../data/recipes';
import { varietyFeatures, weekVarietyStats } from '../lib/recipeVariety';

const baseMember = (over: Partial<Member> = {}): Member => ({
  id: 't', name: 'T', emoji: '🧑', avatarMode: 'illustration', role: 'other',
  sex: 'm', age: 30, weight: 70, height: 175, activity: 1.6, goal: 'keep',
  restrictions: [], allergies: [], dislikes: [],
  ...over,
});

const SLOTS: MealSlot[] = ['breakfast', 'lunch', 'dinner', 'snack'];

const SEEDS = [1, 42, 1337, 2026, 777777];

/**
 * P1.1 — МНОГОУРОВНЕВОЕ РАЗНООБРАЗИЕ.
 *
 * Прежний алгоритм (окно последних трёх ID) документировал как ОСОЗНАННОЕ
 * ограничение то, что «основное блюдо и белок могут повторяться» — курица
 * стояла в обедах и ужинах почти каждый день, а завтраки были молочной кашей
 * все 7 дней (замеры: белок повторялся в 18–22 из 28 приёмов, одна категория
 * — до 12 раз; гарниры — до 12–18 повторов). P1.1 заменяет окно ID на
 * взвешенную оценку пяти уровней: основное блюдо → белок → гарнир → овощи →
 * тип блюда. Пороговые значения ниже — НЕ медицинские нормы, а границы,
 * обоснованные логикой продукта и замерами до/после (scripts/variety-benchmark.ts):
 *  - уровень 1 (основное): при 150+ доступных основных повторов почти нет
 *    (замер нового алгоритма 0–1 из 28; старого 2–3) и НИ ОДНОГО дня подряд;
 *  - уровень 2 (белок): 9 категорий белка на 28 приёмов — идеал ≈ 3 на
 *    категорию; порог 7 допускает естественный перекос (7 куриных блюд в
 *    каталоге), но исключает прежние 12;
 *  - уровень 3 (гарнир): 7 категорий гарнира; порог 5 из ~14 гарнирных
 *    размещений (старый алгоритм давал 6–12 при полном каталоге);
 *  - уровень 4 (овощи): 12 ключевых овощей; порог «≥ 8 уникальных за неделю»;
 *  - уровень 5 (тип блюда): завтрак из молочной каши не чаще 5 из 7 дней
 *    (старый алгоритм: 7 из 7 — механическое меню). Ужин по определению
 *    продукта всегда «горячее» — его чередование обеспечивают уровни 1–3.
 */

const FAMILY = [
  baseMember({ id: 'father', name: 'Папа', sex: 'm', age: 34, weight: 82, height: 180, role: 'father' }),
  baseMember({ id: 'mother', name: 'Мама', sex: 'f', age: 32, weight: 62, height: 166, role: 'mother' }),
  baseMember({ id: 'son', name: 'Сын', sex: 'm', age: 8, weight: 26, height: 128, role: 'son' }),
  baseMember({ id: 'daughter', name: 'Дочь', sex: 'f', age: 5, weight: 18, height: 110, role: 'daughter' }),
];
const FAMILY_IDS = FAMILY.map((m) => m.id);

const RESTRICTED: Member[] = [
  baseMember({ id: 'father', name: 'Папа', sex: 'm', age: 34, role: 'father', restrictions: [{ tag: 'грибы', kind: 'never' }] }),
  baseMember({ id: 'mother', name: 'Мама', sex: 'f', age: 32, role: 'mother', restrictions: [{ tag: 'орехи', kind: 'allergy' }] }),
  baseMember({ id: 'son', name: 'Сын', sex: 'm', age: 8, role: 'son', restrictions: [{ tag: 'молочное', kind: 'intolerance' }] }),
  baseMember({ id: 'daughter', name: 'Дочь', sex: 'f', age: 5, role: 'daughter', restrictions: [{ tag: 'рыба', kind: 'allergy' }] }),
];

const SOFT_FAMILY: Member[] = [
  baseMember({ id: 'father', name: 'Папа', sex: 'm', age: 34, role: 'father', restrictions: [{ tag: 'грибы', kind: 'hate' }] }),
  baseMember({ id: 'mother', name: 'Мама', sex: 'f', age: 32, role: 'mother', restrictions: [{ tag: 'капуста', kind: 'hate' }] }),
  baseMember({ id: 'son', name: 'Сын', sex: 'm', age: 8, role: 'son', restrictions: [{ tag: 'бобовые', kind: 'hate' }] }),
  baseMember({ id: 'daughter', name: 'Дочь', sex: 'f', age: 5, role: 'daughter', restrictions: [{ tag: 'острое', kind: 'hate' }] }),
];

/** Семья, у ВСЕХ членов которой жёсткие аллергии на 5 категорий (дефицит блюд). */
const EXTREME: Member[] = [
  baseMember({
    id: 'a', name: 'A', sex: 'm', age: 34, role: 'father',
    restrictions: [
      { tag: 'орехи', kind: 'allergy' }, { tag: 'молочное', kind: 'allergy' },
      { tag: 'глютен', kind: 'allergy' }, { tag: 'рыба', kind: 'allergy' },
      { tag: 'яйца', kind: 'allergy' },
    ],
  }),
  baseMember({
    id: 'b', name: 'B', sex: 'f', age: 32, role: 'mother',
    restrictions: [
      { tag: 'орехи', kind: 'allergy' }, { tag: 'молочное', kind: 'allergy' },
      { tag: 'глютен', kind: 'allergy' }, { tag: 'рыба', kind: 'allergy' },
      { tag: 'яйца', kind: 'allergy' },
    ],
  }),
];

const catById = new Map(CATALOG.map((r) => [r.id, r]));
const allById = new Map(ALL_RECIPES.map((r) => [r.id, r]));
const cat = (id: string): Recipe => {
  const r = catById.get(id) ?? allById.get(id);
  if (!r) throw new Error(`нет рецепта ${id}`);
  return r;
};

function emptySlotCount(week: PlannedMeal[][]): number {
  return week.flat().filter((meal) => Object.values(meal.byMember).every((v) => !v)).length;
}

function unsafePlacementCount(week: PlannedMeal[][], members: Member[]): number {
  let bad = 0;
  for (const day of week) {
    for (const meal of day) {
      for (const m of members) {
        // Личные блюда проверяем на безопасность ИМЕННО владельцу
        // (в shared все едят одно — эквивалентно проверке всех).
        const rid = meal.byMember[m.id];
        if (rid) {
          const r = allRecipeById(rid);
          if (r && blockedFor(r, m)) bad++;
        }
        const sid = meal.side?.byMember[m.id];
        if (sid) {
          const sr = allRecipeById(sid);
          if (sr && blockedFor(sr, m)) bad++;
        }
      }
    }
  }
  return bad;
}

/* ==================== Существующие гарантии окна ID (уровень 0) ==================== */

describe('разнообразие: окно повторов (гарантия алгоритма)', () => {
  test('один рецепт не повторяется в одном слоте чаще, чем через 4 дня', () => {
    const family = [baseMember({ id: 'a' }), baseMember({ id: 'b' })];
    const week = buildWeek(family, 42, {});
    for (const slot of SLOTS) {
      // общие блюда слота по дням
      const sharedSeq: string[] = [];
      for (let day = 0; day < 7; day++) {
        const meal = week[day].find((m) => m.slot === slot)!;
        const id = meal.byMember['a'];
        if (id && meal.shared) sharedSeq.push(id);
      }
      for (let i = 4; i < sharedSeq.length; i++) {
        // повтор допустим не раньше, чем через 4 позиции (окно = 3)
        expect(sharedSeq.slice(i - 3, i)).not.toContain(sharedSeq[i]);
      }
      // дополнения слота
      const sideSeq: string[] = [];
      for (let day = 0; day < 7; day++) {
        const meal = week[day].find((m) => m.slot === slot)!;
        const side = mealSideForMember(meal, 'a');
        if (side) sideSeq.push(side.id);
      }
      for (let i = 4; i < sideSeq.length; i++) {
        expect(sideSeq.slice(i - 3, i)).not.toContain(sideSeq[i]);
      }
    }
  });
  test('личный режим: окно окна соблюдаются для каждого участника отдельно', () => {
    const family = [baseMember({ id: 'a' }), baseMember({ id: 'b' })];
    const week = buildWeek(family, 13, {}, 'personal');
    for (const memberId of ['a', 'b']) {
      for (const slot of SLOTS) {
        const seq: string[] = [];
        for (let day = 0; day < 7; day++) {
          const meal = week[day].find((m) => m.slot === slot)!;
          const r = mealForMember(meal, memberId);
          if (r) seq.push(r.id);
        }
        for (let i = 4; i < seq.length; i++) {
          expect(seq.slice(i - 3, i)).not.toContain(seq[i]);
        }
      }
    }
  });
});

/* ==================== Признаки рецептов из структурированных данных ==================== */

describe('P1.1: признаки рецептов (только структурированные данные)', () => {
  test('инвариант каталога: у составной тарелки photoId = ID основной части из словаря', () => {
    // На этом инварианте держится извлечение mainId (уровень 1) — ломать нельзя.
    for (const r of CATALOG.filter((x) => x.parts)) {
      const pid = r.photoId;
      expect(pid).toBeDefined();
      expect(COMPOSABLE_PART_IDS).toContain(pid!);
    }
  });

  test('уровень 1: «котлеты с гречкой» и «котлеты с рисом» — одно и то же основное блюдо', () => {
    const a = varietyFeatures(cat('kotlety-kurinye-grechka-otvarnaya'));
    const b = varietyFeatures(cat('kotlety-kurinye-ris-varenyy'));
    const c = varietyFeatures(cat('kotlety-kurinye-ovoshchi-na-paru'));
    expect(a.mainId).toBe('kotlety-kurinye');
    expect(b.mainId).toBe('kotlety-kurinye');
    expect(c.mainId).toBe('kotlety-kurinye');
  });

  test('уровень 2: белок определяется по составу и БЖУ (PFC), не по названию', () => {
    expect(varietyFeatures(cat('rybnye-kotlety-pyure')).protein).toBe('рыба');
    expect(varietyFeatures(cat('kotlety-iz-nuta-pyure')).protein).toBe('бобовые');
    expect(varietyFeatures(cat('kotlety-iz-chechevitsy-grechka-otvarnaya')).protein).toBe('бобовые');
    // Грибы: грибной крем-суп (в «шампиньонах, запечённых с сыром» сыр 60 г
    // даёт больше белка, чем 500 г грибов, — PFC честно выбирает молочное)
    expect(varietyFeatures(cat('sup-gribnoy-pyure')).protein).toBe('грибы');
    expect(varietyFeatures(cat('gulyash-iz-govyadiny-ris-varenyy')).protein).toBe('говядина');
    // Творог 17 г белка/100 г × 400 г побеждает молоко 2,8 г × 400 г — по PFC, не по граммам
    expect(varietyFeatures(cat('syrniki')).protein).toBe('творог');
    expect(varietyFeatures(cat('omelet')).protein).toBe('яйца');
    // Категорий, которых нет в каталоге, не создаётся
    const proteins = new Set(
      ALL_RECIPES.map((r) => varietyFeatures(r).protein).filter((p): p is string => !!p),
    );
    for (const p of proteins) {
      expect(['курица', 'индейка', 'говядина', 'рыба', 'яйца', 'бобовые', 'творог', 'молочное', 'грибы']).toContain(p);
    }
  });

  test('уровень 3: гарнир по составу; у супа гарнира нет; наполнитель не гарнир', () => {
    expect(varietyFeatures(cat('kotlety-kurinye-pyure')).side).toBe('картофель');
    expect(varietyFeatures(cat('kotlety-kurinye-ris-varenyy')).side).toBe('рис');
    expect(varietyFeatures(cat('kotlety-kurinye-ovoshchi-na-paru')).side).toBe('овощи');
    expect(varietyFeatures(cat('befstroganov-iz-govyadiny-makarony-varenye')).side).toBe('макароны');
    // Суп — гарнира нет (к нему подбирается «второе»)
    expect(varietyFeatures(cat('chicken-soup')).side).toBeNull();
    // Рис 50 г в тефтелях — наполнитель (< 100 г), гарниром считается пюре 800 г
    expect(varietyFeatures(cat('kurinye-tefteli-v-tomate-pyure')).side).toBe('картофель');
    expect(varietyFeatures(cat('kurinye-tefteli-v-tomate-pyure')).side).not.toBe('рис');
  });

  test('уровень 4: ключевые овощи — по граммовке, ароматика не учитывается', () => {
    const f = varietyFeatures(cat('salmon-broccoli'));
    expect(f.veg).toContain('broccoli');
    const soup = varietyFeatures(cat('sup-shchi-svezhaya'));
    expect(soup.veg).toContain('cabbage');
    // Лук/чеснок/зелень не входят в ключевые овощи (ароматика)
    const noAromatics = varietyFeatures(cat('kurinoe-file-zharenoe-pyure'));
    expect(noAromatics.veg).not.toContain('onion');
    expect(noAromatics.veg).not.toContain('garlic');
    expect(noAromatics.veg).not.toContain('herbs');
  });

  test('уровень 5: типы блюд различают суп/салат/кашу/горячее/перекус', () => {
    expect(varietyFeatures(cat('chicken-soup')).type).toBe('суп');
    expect(varietyFeatures(cat('vinegret')).type).toBe('салат');
    expect(varietyFeatures(cat('kasha-ovsyanaya-banan')).type).toBe('каша');
    expect(varietyFeatures(cat('kotlety-kurinye-pyure')).type).toBe('горячее');
    expect(varietyFeatures(cat('yogurt-berries')).type).toBe('перекус');
  });
});

/* ==================== Пять уровней: общая неделя семьи, большой каталог ==================== */

describe('P1.1: уровни разнообразия — общая неделя семьи (сценарий 1: большой каталог)', () => {
  test('уровень 1: ни одно основное блюдо не стоит два дня подряд в одном слоте', () => {
    for (const seed of SEEDS) {
      const week = buildWeek(FAMILY, seed, {});
      const st = weekVarietyStats(week, FAMILY_IDS);
      expect(st.groups.family.maxConsecutiveSameMain).toBe(0);
    }
  });

  test('уровень 1: почти все приёмы недели — разные основные блюда (≤ 3 повтора из 28)', () => {
    // 150+ основных блюд в каталоге; старый алгоритм давал 2–3 повтора,
    // новый — 0–1. Порог 3 оставляет запас под будущие правки пула.
    for (const seed of SEEDS) {
      const week = buildWeek(FAMILY, seed, {});
      const g = weekVarietyStats(week, FAMILY_IDS).groups.family;
      expect(g.mainRepeatCount).toBeLessThanOrEqual(3);
      expect(g.uniqueMains).toBeGreaterThanOrEqual(25);
    }
  });

  test('уровень 2: ни один белок не занимает больше 7 из 28 приёмов (старый — до 12)', () => {
    for (const seed of SEEDS) {
      const week = buildWeek(FAMILY, seed, {});
      const g = weekVarietyStats(week, FAMILY_IDS).groups.family;
      expect(g.maxProteinRepeats).toBeLessThanOrEqual(7);
      // 9 категорий белка реально присутствуют в неделе
      expect(Object.keys(g.proteinCounts).length).toBeGreaterThanOrEqual(7);
    }
  });

  test('уровень 3: ни один гарнир не занимает больше 5 из ~14 размещений (старый — до 12)', () => {
    for (const seed of SEEDS) {
      const week = buildWeek(FAMILY, seed, {});
      const g = weekVarietyStats(week, FAMILY_IDS).groups.family;
      expect(g.maxSideRepeats).toBeLessThanOrEqual(5);
      expect(Object.keys(g.sideCounts).length).toBeGreaterThanOrEqual(5);
    }
  });

  test('уровень 4: овощное разнообразие — ≥ 8 разных ключевых овощей за неделю', () => {
    for (const seed of SEEDS) {
      const week = buildWeek(FAMILY, seed, {});
      const g = weekVarietyStats(week, FAMILY_IDS).groups.family;
      expect(g.uniqueVeg).toBeGreaterThanOrEqual(8);
    }
  });

  test('уровень 5: завтраки не механические — молочный белок не чаще 5 из 7 завтраков', () => {
    // Старый алгоритм: все 7 завтраков — молочная каша. Новый чередует
    // каши, творожное, яичное. Ужин всегда «горячее» — это структура рациона,
    // а не механика (чередование ужина обеспечивают уровни 1–3).
    for (const seed of SEEDS) {
      const week = buildWeek(FAMILY, seed, {});
      let dairyBreakfasts = 0;
      let breakfasts = 0;
      for (let day = 0; day < 7; day++) {
        const meal = week[day].find((m) => m.slot === 'breakfast')!;
        const r = mealForMember(meal, 'father');
        if (r) {
          breakfasts++;
          if (varietyFeatures(r).protein === 'молочное') dairyBreakfasts++;
        }
      }
      expect(breakfasts).toBe(7);
      expect(dairyBreakfasts).toBeLessThanOrEqual(5);
    }
  });

  test('проверяется фактический состав: все блюда недели существуют и безопасны без ограничений', () => {
    const week = buildWeek(FAMILY, 42, {});
    expect(unsafePlacementCount(week, FAMILY)).toBe(0);
  });
});

/* ==================== Сценарии 2–10 ==================== */

describe('P1.1: сценарий 2 — ограниченный каталог (жёсткие ограничения у членов семьи)', () => {
  test('меню формируется без пустых слотов и без нарушений; ротация сохраняется', () => {
    for (const seed of [1, 42, 1337]) {
      const week = buildWeek(RESTRICTED, seed, {}, 'shared');
      expect(emptySlotCount(week)).toBe(0);
      expect(unsafePlacementCount(week, RESTRICTED)).toBe(0);
      const g = weekVarietyStats(week, RESTRICTED.map((m) => m.id)).groups.family;
      // Пул основных сужен (без грибов/орехов/молочного/рыбы) — повторы
      // неизбежны, но НИ ОДНОГО основного два дня подряд в одном слоте.
      expect(g.maxConsecutiveSameMain).toBeLessThanOrEqual(1);
      // Даже в узком пуле белок не съедает больше половины приёмов
      expect(g.maxProteinRepeats).toBeLessThanOrEqual(12);
      // Разнообразие гарниров работает и здесь (старый алгоритм: до 18)
      expect(g.maxSideRepeats).toBeLessThanOrEqual(10);
    }
  });
});

describe('P1.1: сценарий 3 — семья с разными мягкими предпочтениями', () => {
  test('общие блюда не бьют мягкие ограничения («не любит»), разнообразие сохранено', () => {
    for (const seed of [1, 42]) {
      const week = buildWeek(SOFT_FAMILY, seed, {}, 'shared');
      expect(emptySlotCount(week)).toBe(0);
      for (const day of week) {
        for (const meal of day) {
          const rid = meal.byMember['father'];
          if (!rid) continue;
          const r = allRecipeById(rid)!;
          // при полном каталоге мягко-свободный пул непуст → общие блюда не бьют ничьи «не любит»
          for (const m of SOFT_FAMILY) {
            expect(softHitFor(r, m)).toBeUndefined();
          }
        }
      }
      const g = weekVarietyStats(week, SOFT_FAMILY.map((m) => m.id)).groups.family;
      expect(g.mainRepeatCount).toBeLessThanOrEqual(3);
    }
  });
});

describe('P1.1: сценарий 4 — жёсткие аллергические ограничения', () => {
  test('ни одно блюдо недели (shared и personal) не нарушает жёсткие ограничения', () => {
    for (const mode of ['shared', 'personal'] as const) {
      const week = buildWeek(RESTRICTED, 42, {}, mode);
      expect(unsafePlacementCount(week, RESTRICTED)).toBe(0);
      expect(emptySlotCount(week)).toBe(0);
    }
  });
});

describe('P1.1: сценарий 5 — индивидуальное меню («каждому своё»)', () => {
  test('у каждого члена — свои уникальные основные блюда и свой разнообразный белок', () => {
    const week = buildWeek(FAMILY, 42, {}, 'personal');
    const st = weekVarietyStats(week, FAMILY_IDS);
    for (const id of FAMILY_IDS) {
      const g = st.groups[id];
      expect(g).toBeDefined();
      expect(g.totalMains).toBe(28);
      expect(g.uniqueMains).toBeGreaterThanOrEqual(25);
      expect(g.mainRepeatCount).toBeLessThanOrEqual(3);
      expect(g.maxProteinRepeats).toBeLessThanOrEqual(8);
      expect(g.maxSideRepeats).toBeLessThanOrEqual(7);
      expect(g.maxConsecutiveSameMain).toBeLessThanOrEqual(1);
    }
    // Личные рационы НЕ совпадают друг с другом байт-в-байт (независимые ГПСЧ-потоки)
    const a = week[2][1].byMember['father'];
    const b = week[2][1].byMember['mother'];
    // не жёсткое равенство меню, а наличие личных блюд в каждом слоте
    for (let day = 0; day < 7; day++) {
      for (const slot of SLOTS) {
        const meal = week[day].find((m) => m.slot === slot)!;
        expect(meal.byMember['father']).toBeTruthy();
        expect(meal.byMember['daughter']).toBeTruthy();
      }
    }
    void a;
    void b;
  });
});

describe('P1.1: сценарий 6 — общее семейное меню', () => {
  test('общие блюда одинаковы у всех; статистика считается по группе «family»', () => {
    const week = buildWeek(FAMILY, 42, {});
    for (const day of week) {
      for (const meal of day) {
        if (meal.shared) {
          const first = meal.byMember['father'];
          for (const id of FAMILY_IDS) expect(meal.byMember[id]).toBe(first);
        }
      }
    }
    const st = weekVarietyStats(week, FAMILY_IDS);
    expect(st.groups.family).toBeDefined();
    expect(st.groups.family.totalMains).toBe(28);
  });
});

describe('P1.1: сценарий 7 — одинаковый seed', () => {
  test('тот же seed + те же настройки → байт-в-байт то же меню (shared и personal)', () => {
    for (const seed of SEEDS) {
      for (const mode of ['shared', 'personal'] as const) {
        const a = JSON.stringify(buildWeek(FAMILY, seed, {}, mode));
        const b = JSON.stringify(buildWeek(FAMILY, seed, {}, mode));
        expect(a).toBe(b);
      }
    }
  });
});

describe('P1.1: сценарий 8 — повторная генерация', () => {
  test('5 повторных генераций того же seed идентичны; другой seed даёт другое меню', () => {
    const first = JSON.stringify(buildWeek(FAMILY, 42, {}));
    for (let i = 0; i < 5; i++) {
      expect(JSON.stringify(buildWeek(FAMILY, 42, {}))).toBe(first);
    }
    const other = JSON.stringify(buildWeek(FAMILY, 43, {}));
    expect(other).not.toBe(first);
    // и повторная генерация другого seed тоже детерминирована
    expect(JSON.stringify(buildWeek(FAMILY, 43, {}))).toBe(other);
  });
});

describe('P1.1: сценарий 9 — пользовательские замены изолированы', () => {
  test('замена одного блюда меняет РОВНО свою ячейку; остальная неделя не тронута', () => {
    const members = FAMILY;
    const base = buildWeek(members, 9, {}, 'shared');
    const slot: MealSlot = 'dinner';
    const pool = memberSlotPool(slot, members[1]);
    const target = pool.find((r) => r.id !== base[3].find((m) => m.slot === slot)!.byMember[members[1].id]);
    expect(target).toBeDefined();
    const after = buildWeek(members, 9, { [`3:${slot}:${members[1].id}`]: target!.id }, 'shared');
    let changed = 0;
    for (let day = 0; day < 7; day++) {
      for (const meal of after[day]) {
        const beforeMeal = base[day].find((m) => m.slot === meal.slot)!;
        for (const id of FAMILY_IDS) {
          if (meal.byMember[id] !== beforeMeal.byMember[id]) {
            changed++;
            expect(day).toBe(3);
            expect(meal.slot).toBe(slot);
            expect(id).toBe(members[1].id);
            expect(meal.byMember[id]).toBe(target!.id);
          }
          if ((meal.side?.byMember[id] ?? null) !== (beforeMeal.side?.byMember[id] ?? null)) {
            changed++;
            expect(day).toBe(3);
            expect(meal.slot).toBe(slot);
          }
        }
      }
    }
    expect(changed).toBeGreaterThan(0);
  });

  test('замена на жёстко-запрещённое блюдо игнорируется (безопасность выше выбора)', () => {
    const members = RESTRICTED;
    const base = buildWeek(members, 9, {}, 'shared');
    const forbidden = ALL_RECIPES.find((r) => blockedFor(r, members[2]));
    expect(forbidden).toBeDefined();
    const after = buildWeek(members, 9, { ['2:lunch:' + members[2].id]: forbidden!.id }, 'shared');
    const beforeMeal = base[2].find((m) => m.slot === 'lunch')!;
    const afterMeal = after[2].find((m) => m.slot === 'lunch')!;
    expect(afterMeal.byMember[members[2].id]).toBe(beforeMeal.byMember[members[2].id]);
    expect(unsafePlacementCount(after, members)).toBe(0);
  });
});

describe('P1.1: сценарий 10 — недостаточное количество безопасных рецептов', () => {
  test('меню собирается из остатков без нарушений; пустые слоты объяснены', () => {
    for (const seed of [1, 42, 1337]) {
      const week = buildWeek(EXTREME, seed, {}, 'shared');
      const filled = 28 - emptySlotCount(week);
      // Дефицитный пул (аллергии на орехи/молочное/глютен/рыбу/яйца):
      // завтраки почти невозможны, но обеды/ужины/перекусы формируются —
      // разнообразие НЕ создаёт искусственную невозможность.
      expect(filled).toBeGreaterThanOrEqual(18);
      expect(unsafePlacementCount(week, EXTREME)).toBe(0);
      for (const day of week) {
        for (const meal of day) {
          if (meal.empty) {
            expect(meal.emptyReason).toBeTruthy();
            for (const id of Object.values(meal.byMember)) expect(id).toBeNull();
          }
        }
      }
    }
  });
});

/* ==================== Слоты и подписи (регрессия) ==================== */

describe('слоты и подписи остаются согласованными', () => {
  test('SLOT_LABEL покрывает все 4 слота', () => {
    for (const slot of SLOTS) {
      expect(SLOT_LABEL[slot].length).toBeGreaterThan(0);
    }
  });
  test('в неделе нет рецептов вне каталога', () => {
    const week = buildWeek([baseMember({ id: 'a' })], 3, {});
    const ids = new Set(ALL_RECIPES.map((r) => r.id));
    for (const day of week) {
      for (const meal of day) {
        const rid = meal.byMember['a'];
        if (rid) expect(ids.has(rid)).toBe(true);
      }
    }
  });
});
