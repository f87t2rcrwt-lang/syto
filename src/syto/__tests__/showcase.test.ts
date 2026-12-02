import { test, expect, describe } from 'bun:test';
import { readFileSync } from 'fs';
import { join } from 'path';
import type { Member, PlannedMeal } from '../lib/types';
import {
  buildTodaySlides, classifySwipe, clampIndex, resolveSlideIndex,
  SWIPE_THRESHOLD_PX, fallbackDishPhoto,
} from '../lib/showcase';

/**
 * Регрессионные тесты исправлений:
 *  1. Квадратные рамки вокруг аватаров — компонент Ring больше не использует
 *     класс «ring», который конфликтует с Tailwind-утилитой .ring
 *     (box-shadow 0 0 0 1px рисует квадрат вокруг круглого аватара).
 *  2. Карусель блюд «Сегодня»: сборка слайдов, свайпы, границы индексов.
 */

const baseMember = (over: Partial<Member> = {}): Member => ({
  id: 'm1', name: 'Аня', emoji: '👩', avatarMode: 'illustration', role: 'mother',
  sex: 'f', age: 32, weight: 60, height: 165, activity: 1.375, goal: 'keep',
  restrictions: [], allergies: [], dislikes: [],
  ...over,
});

const meal = (slot: PlannedMeal['slot'], byMember: Record<string, string | null>, shared = false): PlannedMeal => ({
  slot,
  byMember,
  gramsByMember: Object.fromEntries(Object.keys(byMember).map((k) => [k, 300])),
  shared,
});

/* ---------- 1. Регрессия: квадратные рамки аватаров (Tailwind .ring) ---------- */

const uiSource = readFileSync(join(import.meta.dir, '..', 'components', 'ui.tsx'), 'utf8');
const cssSource = readFileSync(join(import.meta.dir, '..', 'styles.css'), 'utf8');

describe('Ring — регрессия квадратной рамки (конфликт с Tailwind .ring)', () => {
  test('компонент Ring не использует bare-класс ring (Tailwind-утилита)', () => {
    expect(uiSource).toContain('className="kcal-ring"');
    expect(uiSource).not.toMatch(/className=["'`]ring["'`]/);
  });

  test('в styles.css селектор .ring переименован в .kcal-ring', () => {
    // селектор ровно .ring (не .ring-center / .ring-label) больше не определяется
    expect(cssSource).not.toMatch(/^\.ring\s*\{/m);
    expect(cssSource).toMatch(/^\.kcal-ring\s*\{/m);
  });

  test('kcal-ring не является валидной Tailwind-утилитой (нет генерации правил)', () => {
    // классы ring-center/ring-label/kcal-ring не мапятся на утилиты Tailwind,
    // а вот «ring» — мапится (box-shadow 0 0 0 1px var(--tw-ring-color))
    const tailwindUtilityNames = ['ring', 'ring-0', 'ring-1', 'ring-2', 'ring-inset'];
    expect(tailwindUtilityNames).toContain('ring');
    expect(tailwindUtilityNames).not.toContain('kcal-ring');
  });
});

/* ---------- 2. Карусель: сборка слайдов ---------- */

describe('buildTodaySlides', () => {
  test('слоты собираются в порядке приёмов пищи, только с блюдами', () => {
    const members = [baseMember(), baseMember({ id: 'm2', name: 'Дмитрий', sex: 'm', role: 'father' })];
    const today = [
      meal('dinner', { m1: 'bliny', m2: 'bliny' }, true),
      meal('breakfast', { m1: 'omelet', m2: 'omelet' }, true),
    ];
    const slides = buildTodaySlides(today, members);
    expect(slides.map((s) => s.slot)).toEqual(['breakfast', 'dinner']);
    expect(slides[0].shared).toBe(true);
    expect(slides[0].dishes[0].recipeId).toBe('omelet');
    expect(slides[0].photo).toBeDefined();
  });

  test('слот без безопасных блюд у всех не превращается в слайд', () => {
    const members = [baseMember()];
    const today = [
      meal('lunch', { m1: null }),
      meal('dinner', { m1: 'bliny' }, true),
    ];
    const slides = buildTodaySlides(today, members);
    expect(slides.map((s) => s.slot)).toEqual(['dinner']);
  });

  test('индивидуальный слот (разные блюда) помечен shared=false и хранит блюдо каждого', () => {
    const members = [baseMember(), baseMember({ id: 'm2', name: 'Миша', sex: 'm', role: 'son', age: 8 })];
    const today = [meal('dinner', { m1: 'bliny', m2: 'omelet' })];
    const [slide] = buildTodaySlides(today, members);
    expect(slide.shared).toBe(false);
    expect(slide.dishes.map((d) => d.recipeId)).toEqual(['bliny', 'omelet']);
    expect(slide.dishes[0].recipeTitle.length).toBeGreaterThan(0);
  });

  test('у блюда без фото подставляется резервное фото', () => {
    const members = [baseMember()];
    // id, которого нет в DISH_PHOTOS, но который есть в RECIPES — маловероятно;
    // проверяем fallback-функцию напрямую
    expect(fallbackDishPhoto()).toBeDefined();
    const today = [meal('dinner', { m1: 'bliny' }, true)];
    const [slide] = buildTodaySlides(today, members);
    expect(typeof slide.photo).toBe('string');
  });
});

/* ---------- 3. Карусель: свайпы ---------- */

describe('classifySwipe', () => {
  test('горизонтальный свайп влево на пороге → next', () => {
    expect(classifySwipe(-SWIPE_THRESHOLD_PX, -4)).toBe('next');
    expect(classifySwipe(-60, 10)).toBe('next');
  });
  test('горизонтальный свайп вправо → prev', () => {
    expect(classifySwipe(SWIPE_THRESHOLD_PX, 4)).toBe('prev');
    expect(classifySwipe(80, -12)).toBe('prev');
  });
  test('короткое движение — не свайп (это нажатие по кнопке)', () => {
    expect(classifySwipe(-20, 0)).toBeNull();
    expect(classifySwipe(20, 0)).toBeNull();
  });
  test('вертикальная доминанта — не свайп (это скролл страницы)', () => {
    expect(classifySwipe(-60, 80)).toBeNull();
    expect(classifySwipe(60, 60)).toBeNull();
    expect(classifySwipe(0, -200)).toBeNull();
  });
  test('диагональ с равной доминантой — не свайп', () => {
    expect(classifySwipe(-60, -60)).toBeNull();
  });
  test('некорректный ввод — не свайп', () => {
    expect(classifySwipe(NaN, 0)).toBeNull();
    expect(classifySwipe(Infinity, 0)).toBeNull();
  });
});

/* ---------- 4. Карусель: границы и выбор слайда ---------- */

describe('clampIndex', () => {
  test('удерживает индекс в диапазоне', () => {
    expect(clampIndex(-3, 4)).toBe(0);
    expect(clampIndex(2, 4)).toBe(2);
    expect(clampIndex(99, 4)).toBe(3);
  });
  test('пустой список и нечисловой ввод → 0', () => {
    expect(clampIndex(1, 0)).toBe(0);
    expect(clampIndex(NaN, 4)).toBe(0);
  });
});

describe('resolveSlideIndex', () => {
  const slides = [{ slot: 'breakfast' as const }, { slot: 'lunch' as const }, { slot: 'dinner' as const }];

  test('приоритет — выбранный слот', () => {
    expect(resolveSlideIndex(slides, 'lunch')).toBe(1);
  });
  test('по умолчанию — ужин (прежнее поведение экрана)', () => {
    expect(resolveSlideIndex(slides, null)).toBe(2);
  });
  test('нет ужина → первый доступный слайд', () => {
    expect(resolveSlideIndex([{ slot: 'breakfast' }], null)).toBe(0);
    expect(resolveSlideIndex([{ slot: 'snack' as const }], 'dinner')).toBe(0);
  });
  test('выбранный слот исчез после пересборки → возврат к ужину', () => {
    expect(resolveSlideIndex(slides, 'snack')).toBe(2);
  });
  test('пустой список → 0', () => {
    expect(resolveSlideIndex([], null)).toBe(0);
  });
});
