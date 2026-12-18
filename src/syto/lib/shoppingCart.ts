/**
 * ==================== P1.2: интеллектуальная недельная корзина ====================
 *
 * Слои корзины и вспомогательные расчёты поверх aggregateCart (nutrition.ts):
 *
 *  - mergeCartLayers — автоматический слой (из меню) + ручной слой (пользователь);
 *  - cartUsage       — использование продуктов: в скольких блюдах недели и в какие дни;
 *  - packsNeeded     — расчёт упаковок ПРИ наличии достоверных данных о фасовке
 *                      (в каталоге таких данных пока нет — возвращается null,
 *                      количество показывается в базовых единицах);
 *  - safeItemCost    — цена позиции без краша на неизвестном товаре
 *                      (null = цены нет, позиция не участвует в итогах).
 *
 * Модуль НЕ дублирует агрегацию: обход порций недели — forEachPortion из nutrition.ts
 * (та же точка истины, что и у aggregateCart/cartPerMember).
 */
import type { CartItem, MealSlot, PlannedMeal, Recipe } from './types';
import { PRODUCTS, STORES, itemCost } from '../data/products';
import { forEachPortion } from './nutrition';

/* ==================== Слои корзины ==================== */

/**
 * Сливает автоматический слой корзины (пересчитан из меню) с ручным слоем
 * пользователя. Позиции суммируются по productId: ручная добавка к продукту,
 * который нужен и по меню, честно увеличивает общее количество в одной строке
 * корзины. Разные продукты НИКОГДА не объединяются (ключ — productId каталога,
 * а не похожее название).
 *
 * Инвариант редьюсера: cartManual хранит ДОБАВКУ поверх авто-слоя, поэтому
 * cart = mergeCartLayers(auto, cartManual) всегда воспроизводится заново.
 */
export function mergeCartLayers(auto: CartItem[], manual: CartItem[]): CartItem[] {
  const acc = new Map<string, number>();
  for (const i of auto) acc.set(i.productId, (acc.get(i.productId) ?? 0) + i.grams);
  for (const i of manual) acc.set(i.productId, (acc.get(i.productId) ?? 0) + i.grams);
  return [...acc]
    .map(([productId, grams]) => ({ productId, grams }))
    .filter((i) => i.grams > 0)
    .sort((a, b) => b.grams - a.grams);
}

/* ==================== Использование продуктов в меню ==================== */

export interface ProductUsage {
  /** Сколько блюд недели (уникальных комбинаций день+слот+рецепт) используют продукт. */
  dishes: number;
  /** Дни недели (0–6), в которые продукт нужен. */
  days: number[];
  /** Суммарная потребность недели в базовых единицах (г/мл) БЕЗ округления до 50. */
  grams: number;
}

/**
 * Повторное использование продуктов в разных блюдах недели: «молоко — в 4 блюдах,
 * Пн, Вт, Чт, Сб». Одно блюдо на всю семью считается ОДНИМ блюдом готовки,
 * независимо от числа едоков (порции всех суммируются в grams).
 */
export function cartUsage(week: PlannedMeal[][]): Record<string, ProductUsage> {
  const dishKeys = new Map<string, Set<string>>();
  const daySets = new Map<string, Set<number>>();
  const gramTotals = new Map<string, number>();

  forEachPortion(week, (_memberId, recipe: Recipe, grams: number, day: number, _slot: MealSlot) => {
    if (grams <= 0 || !recipe.baseGrams) return;
    const scale = grams / recipe.baseGrams;
    for (const ing of recipe.ingredients) {
      let keys = dishKeys.get(ing.productId);
      if (!keys) {
        keys = new Set();
        dishKeys.set(ing.productId, keys);
      }
      keys.add(`${day}:${recipe.slot}:${recipe.id}`);
      let ds = daySets.get(ing.productId);
      if (!ds) {
        ds = new Set();
        daySets.set(ing.productId, ds);
      }
      ds.add(day);
      gramTotals.set(ing.productId, (gramTotals.get(ing.productId) ?? 0) + ing.grams * scale);
    }
  });

  const out: Record<string, ProductUsage> = {};
  for (const [productId, keys] of dishKeys) {
    out[productId] = {
      dishes: keys.size,
      days: [...(daySets.get(productId) ?? [])].sort((a, b) => a - b),
      grams: Math.round(gramTotals.get(productId) ?? 0),
    };
  }
  return out;
}

/* ==================== Упаковки ==================== */

/**
 * Количество упаковок: округление вверх (потребность / размер упаковки).
 * Возвращает null, если достоверных данных о фасовке НЕТ — вызывающий код
 * обязан показать потребность в базовых единицах, а не выдумывать упаковки.
 */
export function packsNeeded(grams: number, packGrams?: number): number | null {
  if (!packGrams || packGrams <= 0) return null;
  if (!Number.isFinite(grams) || grams <= 0) return 0;
  return Math.ceil(grams / packGrams);
}

/* ==================== Безопасные цены ==================== */

/**
 * Стоимость позиции в магазине. Возвращает null, если товара нет в каталоге
 * цен или магазин неизвестен — краш недопустим: позиция без цены остаётся
 * в корзине с пометкой, но НЕ участвует в итогах и сравнении магазинов.
 */
export function safeItemCost(productId: string, grams: number, storeId: string, regionId?: string): number | null {
  if (!PRODUCTS.some((p) => p.id === productId)) return null;
  if (!STORES.some((s) => s.id === storeId)) return null;
  return itemCost(productId, grams, storeId, regionId);
}

/** Есть ли у товара ценовые данные (для фильтрации итогов и предупреждений UI). */
export function hasPriceData(productId: string): boolean {
  return PRODUCTS.some((p) => p.id === productId);
}
