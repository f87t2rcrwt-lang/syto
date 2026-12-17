import { test, expect, describe } from 'bun:test';
import type { Member, Product } from '../lib/types';
import { isHardRestriction } from '../lib/types';
import { resolveRestrictionTag, isKnownRestrictionTag, normalizeTag, canonicalRestrictionTag } from '../lib/tagMatch';
import { allergenPresenceFor, KNOWN_CATEGORY_TAGS } from '../data/products';
import {
  recipeAllergenStatus, blockedFor, familySlotPool, buildWeek, hardConflictForProduct,
} from '../lib/nutrition';
import { ALL_RECIPES } from '../data/recipes';
import { migrate as migrateState } from '../state/store';

/**
 * P0.1 — обратная совместимость старых пищевых ограничений.
 *
 * Старые версии приложения сохраняли теги ограничений свободным текстом
 * («фундук», «свинина») и легаси-массивы allergies/dislikes. После P0 тег вне
 * справочника даёт блюдам статус 'unknown', и жёсткое ограничение выметало
 * ВСЁ меню, хотя для подтверждённых значений справочник даёт честный ответ.
 *
 * Правила совместимости (без ослабления защиты):
 *  - «фундук» — точный синоним «орехи» (назван в подсказке каталога аллергенов);
 *  - «свинина»/«баранина» — известные категории: в проверенных составах
 *    демо-каталога их НЕТ → честный статус блюд 'verified-free' (не 'unknown');
 *  - действительно неизвестные теги (произвольный текст) по-прежнему 'unknown'
 *    и по-прежнему блокируют жёсткие ограничения — безопасность не ослаблена.
 */

const baseMember = (over: Partial<Member> = {}): Member => ({
  id: 't', name: 'T', emoji: '🧑', avatarMode: 'illustration', role: 'other',
  sex: 'm', age: 30, weight: 70, height: 175, activity: 1.6, goal: 'keep',
  restrictions: [], allergies: [], dislikes: [],
  ...over,
});

/* ==================== Слой 1: резолв старых значений ==================== */

describe('P0.1: старые значения ограничений резолвятся в справочник', () => {
  test('«фундук» и «лесной орех» — точные синонимы «орехи» (регистр/пробелы не важны)', () => {
    for (const raw of ['фундук', 'Фундук', '  ФУНДУК  ', 'лесной орех', 'Лесной Орех']) {
      const r = resolveRestrictionTag(raw);
      expect(r.matched).toBe(true);
      expect(r.tag).toBe('орехи');
    }
    expect(isKnownRestrictionTag('фундук')).toBe(true);
  });

  test('«свинина» и «баранина» — известные категории справочника', () => {
    expect(KNOWN_CATEGORY_TAGS).toEqual(['свинина', 'баранина']);
    for (const t of KNOWN_CATEGORY_TAGS) {
      const r = resolveRestrictionTag(t);
      expect(r.matched).toBe(true);
      expect(r.tag).toBe(t);
      expect(isKnownRestrictionTag(t)).toBe(true);
    }
  });

  test('уже канонические теги резолвятся в самих себя (идемпотентность миграции)', () => {
    for (const t of ['орехи', 'молочное', 'глютен', 'яйца', 'грибы', 'рыба']) {
      const r = resolveRestrictionTag(t);
      expect(r.matched).toBe(true);
      expect(r.tag).toBe(t);
    }
  });

  test('нормализация ё→е и пробелов не ломает резолв', () => {
    expect(normalizeTag('Грецкие  орехи')).toBe('грецкие орехи');
    expect(resolveRestrictionTag('грецкие орехи').tag).toBe('орехи');
  });
});

/* ==================== Слой 2: статусы и блокировки ==================== */

describe('P0.1: «свинина» (religious, легаси) не выметает меню и остаётся защитой', () => {
  const religious = baseMember({ id: 'r1', restrictions: [{ tag: 'свинина', kind: 'religious' }] });

  test('все блюда демо-каталога честно verified-free по свинине (составы проверены)', () => {
    let checked = 0;
    for (const r of ALL_RECIPES.slice(0, 300)) {
      expect(recipeAllergenStatus(r, 'свинина')).toBe('verified-free');
      expect(blockedFor(r, religious)).toBeUndefined();
      checked++;
    }
    expect(checked).toBe(300);
  });

  test('семейные пулы НЕ пустые: меню работает (раньше — «Нет безопасных рецептов»)', () => {
    for (const slot of ['breakfast', 'lunch', 'dinner', 'snack'] as const) {
      expect(familySlotPool(slot, [religious]).length).toBeGreaterThan(5);
    }
    const week = buildWeek([religious], 11, {});
    const filled = week.flat().filter((m) => m.byMember['r1']).length;
    expect(filled).toBeGreaterThanOrEqual(20); // 28 слотов недели заполняются
  });

  test('если в каталоге появится продукт с тегом «свинина» — блокировка возобновится', () => {
    const porkLike = {
      id: 'pork', name: 'Свиная шея', emoji: '🥩', unit: 'г', basePrice: 500,
      tags: ['свинина'], compositionKnown: true,
    } as unknown as Product;
    expect(allergenPresenceFor(porkLike, 'свинина')).toBe('contains');
    // товар с тегом-категорией блокируется в корзине жёстким ограничением (продукт-уровень)
    const reason = hardConflictForProduct(porkLike, religious);
    expect(reason).toBeDefined();
    expect(reason).toContain('свинина');
  });
});

describe('P0.1: «фундук» после резолва работает как полноценная аллергия на орехи', () => {
  test('жёсткая аллергия «фундук» блокирует блюда с орехами (через канон «орехи»)', () => {
    // ВАЖНО: даже БЕЗ миграции данных — recipeAllergenStatus/hardConflictForProduct
    // канонизируют синоним сами. Сохранённый «фундук» НЕ пропускает ореховые блюда.
    const hazel = baseMember({ id: 'h1', restrictions: [{ tag: 'фундук', kind: 'allergy' }] });
    expect(canonicalRestrictionTag('фундук')).toBe('орехи');
    const withWalnut = ALL_RECIPES.find((r) => r.ingredients.some((i) => i.productId === 'walnut'));
    if (withWalnut) {
      expect(recipeAllergenStatus(withWalnut, 'фундук')).toBe('contains');
      expect(blockedFor(withWalnut, hazel)).toBeDefined();
    }
    // и в пул не попадает
    for (const r of familySlotPool('snack', [hazel])) {
      expect(r.ingredients.some((i) => i.productId === 'walnut')).toBe(false);
    }
  });
});

describe('P0.1: действительно неизвестные теги по-прежнему блокируют (безопасность P0)', () => {
  test('произвольный текст-аллергия: статус unknown, жёсткое ограничение блокирует всё', () => {
    const weird = baseMember({ id: 'w1', restrictions: [{ tag: 'киноа-экстракт-7x', kind: 'allergy' }] });
    expect(isKnownRestrictionTag('киноа-экстракт-7x')).toBe(false);
    for (const r of ALL_RECIPES.slice(0, 120)) {
      expect(recipeAllergenStatus(r, 'киноа-экстракт-7x')).toBe('unknown');
      expect(blockedFor(r, weird)).toBeDefined();
    }
    expect(familySlotPool('lunch', [weird])).toEqual([]);
  });
});

/* ==================== Слой 3: миграция сохранённых настроек ==================== */

describe('P0.1: migrate() канонизирует легаси-теги и схлопывает дубли', () => {
  const legacyRaw = {
    onboarded: true,
    weekSeed: 5,
    members: [
      {
        id: 'm1', name: 'Старый профиль', emoji: '🧑', sex: 'f', age: 40, weight: 70, height: 170, activity: 1.4, goal: 'keep',
        // легаси-массивы: свободный текст, регистр/падежи
        allergies: ['фундук', '  Молоко '],
        dislikes: ['грибы', 'грибы'],
      },
      {
        id: 'm2', name: 'Религиозное', emoji: '🧔', sex: 'm', age: 45, weight: 80, height: 180, activity: 1.4, goal: 'keep',
        restrictions: [{ tag: 'свинина', kind: 'religious' }, { tag: 'свинина', kind: 'religious' }],
      },
    ],
    // легаси-ключи замен без memberId
    swaps: { '2:lunch': 'omelet', '3:dinner': 'omelet' },
  };

  test('аллергии/нелюбви из легаси-массивов канонизируются и дедуплицируются', () => {
    const st = migrateState(legacyRaw);
    const m1 = st.members.find((m) => m.id === 'm1')!;
    // «фундук» → «орехи», «  Молоко » → «молочное»; дубль «грибы» схлопнут
    expect(m1.restrictions).toEqual([
      { tag: 'орехи', kind: 'allergy' },
      { tag: 'молочное', kind: 'allergy' },
      { tag: 'грибы', kind: 'hate' },
    ]);
    expect(m1.allergies.sort()).toEqual(['молочное', 'орехи']);
    expect(m1.dislikes).toEqual(['грибы']);
  });

  test('ограничение «свинина religious» сохраняется как есть (известная категория)', () => {
    const st = migrateState(legacyRaw);
    const m2 = st.members.find((m) => m.id === 'm2')!;
    expect(m2.restrictions).toEqual([{ tag: 'свинина', kind: 'religious' }]);
    expect(m2.allergies).toEqual(['свинина']); // deriveLists: жёсткое → allergies
  });

  test('легаси-ключи swaps по-прежнему применяются каждому участнику', () => {
    const st = migrateState(legacyRaw);
    expect(st.swaps['2:lunch:m1']).toBe('omelet');
    expect(st.swaps['2:lunch:m2']).toBe('omelet');
    expect(st.swaps['3:dinner:m1']).toBe('omelet');
  });

  test('миграция идемпотентна: повторный прогон не меняет данные', () => {
    const once = migrateState(legacyRaw);
    const twice = migrateState(JSON.parse(JSON.stringify(once)));
    expect(JSON.stringify(twice.members.map((m) => [m.id, m.restrictions, m.allergies, m.dislikes])))
      .toBe(JSON.stringify(once.members.map((m) => [m.id, m.restrictions, m.allergies, m.dislikes])));
  });

  test('мусор в kind безопасно деградирует до мягкого hate (не до жёсткого блока)', () => {
    const st = migrateState({
      members: [{ id: 'm3', name: 'X', emoji: '🧑', sex: 'm', age: 30, weight: 70, height: 170, activity: 1.4, goal: 'keep', restrictions: [{ tag: 'грибы', kind: 'нечто-иное' }] }],
    });
    expect(st.members[0].restrictions[0].kind).toBe('hate');
    expect(isHardRestriction('hate')).toBe(false); // деградация именно к МЯГКОМУ виду
  });

  test('пустые/битые записи ограничений отбрасываются без ошибок', () => {
    const st = migrateState({
      members: [{ id: 'm4', name: 'X', emoji: '🧑', sex: 'm', age: 30, weight: 70, height: 170, activity: 1.4, goal: 'keep', restrictions: [null, { tag: '   ', kind: 'allergy' }, { tag: 'фундук', kind: 'allergy' }] as any[] }],
    });
    expect(st.members[0].restrictions).toEqual([{ tag: 'орехи', kind: 'allergy' }]);
  });

  test('демо-семья migrate() не искажает (грибы у Ани остаются грибами)', () => {
    const st = migrateState({});
    const anya = st.members.find((m) => m.id === 'm1')!;
    expect(anya.restrictions).toEqual([{ tag: 'грибы', kind: 'hate' }]);
  });
});
