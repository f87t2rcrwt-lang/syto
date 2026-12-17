import { test, expect, describe } from 'bun:test';
import { CATALOG, COMPOSABLE_PART_IDS } from '../data/dishCatalog';
import { ALL_RECIPES } from '../data/recipes';
import snapshot from './fixtures/catalog-snapshot-v4.json';

/**
 * P0.1 — СТАБИЛЬНОСТЬ ID РЕЦЕПТОВ.
 *
 * Сохранённые меню, пользовательские замены, любимые недели и архив недель
 * ссылаются на рецепты по ID. Уникальность ID не равна стабильности: если под
 * прежним ID оказывается ДРУГОЙ рецепт (или ID исчезает), пользовательские
 * данные молочно ломаются. Коммит 1569794 удалил 181 ID полных тарелок и
 * сменил слот ещё у 27 — этот набор тестов гарантирует, что такого не
 * повторится: снапшот версии 65b0758 (выпуск до P0) должен полностью
 * присутствовать в каталоге с идентичной семантикой.
 *
 * Фикстура catalog-snapshot-v4.json — снапшот ВСЕХ 1000 рецептов каталога
 * на коммите 65b0758 (id, slot, title, kcal100, baseGrams, состав).
 */
interface SnapshotRow {
  id: string;
  slot: string;
  title: string;
  kcal100: number;
  baseGrams: number;
  ing: string; // «productId:граммы,productId:граммы»
}

const SNAP = snapshot as SnapshotRow[];
const byId = new Map(CATALOG.map((r) => [r.id, r]));

describe('P0.1: стабильность ID — снапшот v4 полностью совместим', () => {
  test('фикстура целостна: 1000 уникальных ID (выпуск до коммита 1569794)', () => {
    expect(SNAP.length).toBe(1000);
    expect(new Set(SNAP.map((r) => r.id)).size).toBe(1000);
  });

  test('каждый прежний ID существует в каталоге', () => {
    const missing = SNAP.filter((s) => !byId.has(s.id)).map((s) => s.id);
    expect(missing).toEqual([]);
  });

  test('семантика прежних ID не изменилась: слот, название, калорийность, выход, состав', () => {
    const changed: { id: string; field: string; old: unknown; current: unknown }[] = [];
    for (const s of SNAP) {
      const r = byId.get(s.id);
      if (!r) continue;
      const ing = r.ingredients.map((i) => `${i.productId}:${i.grams}`).join(',');
      if (r.slot !== s.slot) changed.push({ id: s.id, field: 'slot', old: s.slot, current: r.slot });
      if (r.title !== s.title) changed.push({ id: s.id, field: 'title', old: s.title, current: r.title });
      if (r.kcal100 !== s.kcal100) changed.push({ id: s.id, field: 'kcal100', old: s.kcal100, current: r.kcal100 });
      if (r.baseGrams !== s.baseGrams) changed.push({ id: s.id, field: 'baseGrams', old: s.baseGrams, current: r.baseGrams });
      if (ing !== s.ing) changed.push({ id: s.id, field: 'ingredients', old: s.ing, current: ing });
    }
    expect(changed).toEqual([]);
  });

  test('все новые ID стабильны и не конфликтуют с прежними (уникальность всего каталога)', () => {
    const ids = ALL_RECIPES.map((r) => r.id);
    expect(new Set(ids).size).toBe(ids.length);
  });

  test('все составные ID (и прежние, и новые) декодируются в словарь частей', () => {
    // Составной ID — конкатенация ID частей через «-» (content-addressed, поэтому
    // стабильный), при этом сами ID частей тоже содержат дефисы → проверяем
    // разбиением (word-break) по словарю COMPOSABLE_PART_IDS.
    const partIds = new Set(COMPOSABLE_PART_IDS);
    const decodable = (id: string): boolean => {
      // Части соединяются дефисом, поэтому токен продолжения — «-» + partId.
      const dp = new Array(id.length + 1).fill(false);
      dp[0] = true;
      for (let i = 0; i < id.length; i++) {
        if (!dp[i]) continue;
        for (const pid of partIds) {
          if (id.startsWith(pid, i)) dp[i + pid.length] = true; // первая часть
          if (id.startsWith(`-${pid}`, i)) dp[i + pid.length + 1] = true; // последующие
        }
      }
      return dp[id.length];
    };
    const composedAll = CATALOG.filter((r) => r.parts);
    expect(composedAll.length).toBe(352 + 198 + 1056); // main×side + main×salad + полные тарелки
    for (const r of composedAll) {
      expect(decodable(r.id)).toBe(true);
    }
  });

  test('сохранённая замена на прежний ID по-прежнему применяется к тому же блюду', () => {
    // Реальный сценарий совместимости: в localStorage лежит
    // swaps['2:lunch:m1'] = 'kotlety-kurinye-pyure-salat-kapusta-morkov'
    // (ID, удалённый версией 1569794). Рецепт обязан существовать и быть
    // той же тарелкой «Куриные котлеты + пюре + салат из капусты и моркови».
    const legacyId = 'kotlety-kurinye-pyure-salat-kapusta-morkov';
    const r = byId.get(legacyId);
    expect(r).toBeDefined();
    expect(r!.parts?.main).toBe('Куриные котлеты');
    expect(r!.parts?.side).toContain('пюре');
    expect(r!.slot).toBe('dinner'); // слот как в снапшоте v4 (равенство всех слотов проверено по фикстуре выше)
  });
});
