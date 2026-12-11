import type { Member, MealSlot, PlannedMeal } from './types';
import { mealForMember, SLOTS } from './nutrition';
import { DISH_PHOTOS, photoForRecipe } from '../data/dishPhotos';

/* ============================================================
   Карусель блюд на экране «Сегодня» — чистая логика (без React).
   Вынесено отдельно, чтобы покрыть свайп-навигацию юнит-тестами:
   порог жеста, направление, границы индексов, сборка слайдов.
   ============================================================ */

/** Порог горизонтального жеста, после которого он считается свайпом, px. */
export const SWIPE_THRESHOLD_PX = 40;

export interface ShowcaseSlide {
  slot: MealSlot;
  /** Приёмы пищи, у которых нашлось безопасное блюдо хотя бы одному участнику. */
  dishes: { memberId: string; memberName: string; recipeId: string; recipeTitle: string }[];
  /** У всех одно блюдо (общий слот). */
  shared: boolean;
  /** Фото блюда слайда (может отсутствовать — тогда показывается заглушка). */
  photo?: string;
}

/** Резервное фото, если у блюда нет своей фотографии. */
export function fallbackDishPhoto(): string | undefined {
  return Object.values(DISH_PHOTOS)[0];
}

/**
 * Собирает слайды карусели «Сегодня» из плана дня:
 * только слоты с безопасными блюдами, в каноничном порядке приёмов пищи
 * (завтрак → обед → ужин → перекус), независимо от порядка входного массива.
 * Никаких фиктивных блюд не создаётся (пустой слот — пустой слот).
 */
export function buildTodaySlides(today: PlannedMeal[], members: Member[]): ShowcaseSlide[] {
  const out: ShowcaseSlide[] = [];
  for (const slot of SLOTS) {
    const meal = today.find((m) => m.slot === slot);
    if (!meal) continue;
    const dishes: ShowcaseSlide['dishes'] = [];
    for (const m of members) {
      const r = mealForMember(meal, m.id);
      if (r) dishes.push({ memberId: m.id, memberName: m.name, recipeId: r.id, recipeTitle: r.title });
    }
    if (dishes.length === 0) continue;
    out.push({
      slot: meal.slot,
      dishes,
      shared: meal.shared,
      photo: photoForRecipe(dishes[0].recipeId, 640, mealForMember(meal, members[0]?.id ?? dishes[0].memberId)?.photoCat, meal.slot, mealForMember(meal, members[0]?.id ?? dishes[0].memberId)?.photoId),
    });
  }
  return out;
}

/**
 * Классификация жеста по смещению пальца:
 *  - горизонтальная доминанта и порог пройден → свайп;
 *  - иначе null (вертикаль — это скролл страницы, короткое движение — нажатие).
 * dx < 0 (влево) → 'next', dx > 0 (вправо) → 'prev'.
 */
export function classifySwipe(
  dx: number,
  dy: number,
  threshold: number = SWIPE_THRESHOLD_PX,
): 'next' | 'prev' | null {
  if (!Number.isFinite(dx) || !Number.isFinite(dy)) return null;
  const adx = Math.abs(dx);
  const ady = Math.abs(dy);
  if (adx < threshold) return null;
  // вертикальная доминанта или равенство — не отрываем жест у скролла страницы
  if (adx <= ady) return null;
  return dx < 0 ? 'next' : 'prev';
}

/** Ограничение индекса диапазоном слайдов. */
export function clampIndex(index: number, length: number): number {
  if (!Number.isFinite(index) || length <= 0) return 0;
  return Math.max(0, Math.min(length - 1, Math.trunc(index)));
}

/**
 * Индекс активного слайда: сохраняем выбранный слот, при его отсутствии
 * возвращаемся к слоту fallback (ужин — прежнее поведение экрана), иначе первый.
 */
export function resolveSlideIndex(
  slides: { slot: MealSlot }[],
  preferred: MealSlot | null,
  fallback: MealSlot = 'dinner',
): number {
  if (slides.length === 0) return 0;
  const wanted = preferred ?? fallback;
  const i = slides.findIndex((s) => s.slot === wanted);
  if (i >= 0) return i;
  const j = slides.findIndex((s) => s.slot === fallback);
  return j >= 0 ? j : 0;
}
