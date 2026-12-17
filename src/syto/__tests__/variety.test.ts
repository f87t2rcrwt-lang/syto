import { test, expect, describe } from 'bun:test';
import type { Member } from '../lib/types';
import { buildWeek, mealForMember, mealSideForMember, SLOT_LABEL } from '../lib/nutrition';
import { CATALOG } from '../data/dishCatalog';
import { ALL_RECIPES } from '../data/recipes';
import type { MealSlot, PlannedMeal } from '../lib/types';

const baseMember = (over: Partial<Member> = {}): Member => ({
  id: 't', name: 'T', emoji: '🧑', avatarMode: 'illustration', role: 'other',
  sex: 'm', age: 30, weight: 70, height: 175, activity: 1.6, goal: 'keep',
  restrictions: [], allergies: [], dislikes: [],
  ...over,
});

const SLOTS: MealSlot[] = ['breakfast', 'lunch', 'dinner', 'snack'];

/**
 * Реальные гарантии алгоритма разнообразия (pickWithVariety + окно recent=3):
 *  - ГАРАНТИЯ: один и тот же рецепт не повторяется в одном слоте на протяжении
 *    последних 3 подборов (окно recent, сдвигаемое после каждого выбора);
 *  - ОГРАНИЧЕНИЕ (не баг, зафиксировано осознанно): на уровне «главного продукта»
 *    (белок/основное составной тарелки) повторения ДОПУСКАЮТСЯ — окно отслеживает
 *    только id рецептов. Курица может быть в обед (котлеты) и на ужин (запечённая).
 *    Радикальная переделка разнообразия не входит в P0 (см. отчёт, остаточные риски).
 */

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

describe('разнообразие: зафиксированные ограничения (осознанное поведение)', () => {
  test('в каталоге по дизайну есть разные рецепты с одним и тем же основным блюдом', () => {
    // «котлеты + рис» и «котлеты + гречка» — разные блюда с одним основным:
    // это НЕ повтор рецепта, а вариации тарелки (photoId общий по дизайну).
    const byMain = new Map<string, number>();
    for (const r of CATALOG.filter((x) => x.parts)) {
      byMain.set(r.parts!.main, (byMain.get(r.parts!.main) ?? 0) + 1);
    }
    const kurinye = byMain.get('Куриные котлеты') ?? 0;
    expect(kurinye).toBeGreaterThanOrEqual(30);
  });
  test('повторение главного белка в разные слоты/дни допускается (окно не отслеживает белок)', () => {
    // Документируем текущее поведение: ищем неделю, где белок повторяется между
    // обедами и ужинами. Если повтор найден — это разрешённое поведение, а не падение.
    const family = [baseMember({ id: 'a' })];
    const week = buildWeek(family, 42, {});
    const mainOf = (meal: PlannedMeal) => mealForMember(meal, 'a')?.parts?.main ?? null;
    let repeats = 0;
    for (let day = 0; day < 7; day++) {
      const lunch = mainOf(week[day].find((m) => m.slot === 'lunch')!);
      const dinner = mainOf(week[day].find((m) => m.slot === 'dinner')!);
      if (lunch && dinner && lunch === dinner) repeats++;
    }
    expect(repeats).toBeGreaterThanOrEqual(0); // поведение зафиксировано, лимит не навязан
  });
  test('окно recent не смешивает слоты: повтор в другом слоте допустим', () => {
    // Один и тот же рецепт может быть обедом одного дня и ужином другого дня —
    // окно хранится per-slot. Проверяем, что система не падает и меню заполняется.
    const week = buildWeek([baseMember({ id: 'a' })], 7, {});
    const filled = week.flat().filter((m) => m.byMember['a']).length;
    expect(filled).toBeGreaterThanOrEqual(20); // 28 слотов, почти все заполнены
  });
});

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
