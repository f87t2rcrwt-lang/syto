import type { Recipe } from './types';
import { PRODUCTS } from '../data/products';

export const COLORS: Record<string, string> = {
  chicken: '#e8b28a', turkey: '#e0a878', beef: '#a05c3b',
  salmon: '#f08c5a', cod: '#9db4c0', pollock: '#9db4c0', mackerel: '#8aa3b0',
  tomato: '#e2574c', carrot: '#ef8f3c', potato: '#e6c079', beet: '#a34a6b',
  cabbage: '#bcd9a0', pumpkin: '#f0a04b', zucchini: '#7fae6a', broccoli: '#4c8f5d',
  pepper: '#e2a13c', cucumber: '#79b06a', onion: '#d9b38c', mushrooms: '#b0876a',
  spinach: '#3f7d4e', herbs: '#3f7d4e', pickles: '#7a9a4e', chili: '#d0342c',
  lentil: '#c9a24b', chickpea: '#c9a24b', peas: '#c9a24b',
  oats: '#d9b98c', rice: '#f0e6d2', buckwheat: '#b0876a', barley: '#d9b98c',
  semolina: '#f0e6d2', corngrits: '#f2c14e', bulgur: '#d9b98c', couscous: '#f0e6d2',
  flour: '#f5efe0', pasta: '#e8c98c', bread: '#d9a86b', lavash: '#e8c98c',
  milk: '#f3ead6', cream: '#f3ead6', kefir: '#f3ead6', yogurt: '#f3ead6',
  sourcream: '#f7f1e3', cottage: '#f7f1e3', cheese: '#f2c14e', butter: '#f2d06b',
  apple: '#d9776b', banana: '#f2d06b', berries: '#7b5ea7', lemon: '#f2d06b',
  eggs: '#f2d06b', honey: '#d99a3c', walnut: '#a97c50', oil: '#c9c25a',
  sugar: '#ffffff', chocolate: '#6b4a3a', tpaste: '#c0392b', garlic: '#e8dcc8',
};

// БЖУ на 100 г продукта (в том виде, в котором он в ингредиентах): [белки, жиры, углеводы].
// ЕДИНСТВЕННЫЙ источник правды о калориях: ккал = 4·Б + 9·Ж + 4·У (классический баланс энергий).
// Благодаря этому калорийность любого блюда всегда сходится с его БЖУ до целой ккалории —
// «калории забиваются неправильно» больше не случается: всё считается из одного справочника.
export const PFC: Record<string, [number, number, number]> = {
  oats: [13, 6.5, 62], milk: [2.8, 2.5, 4.7], eggs: [12.7, 11.5, 0.7],
  chicken: [23, 8, 0], turkey: [23, 2.5, 0], beef: [19, 12, 0],
  salmon: [20, 13, 0], cod: [17.5, 0.5, 0], pollock: [15.9, 0.9, 0], mackerel: [18, 13, 0],
  rice: [6.7, 0.7, 78], buckwheat: [12, 2.5, 60], pasta: [12, 1.5, 70], potato: [2, 0.4, 16],
  broccoli: [2.5, 0.3, 5], carrot: [1, 0.1, 9], onion: [1.4, 0.2, 8], tomato: [0.8, 0.1, 3.4],
  cucumber: [0.7, 0.1, 2.8], pepper: [1.3, 0.1, 5.3], zucchini: [0.6, 0.3, 4.6], mushrooms: [2.5, 0.2, 2.6],
  spinach: [2.2, 0.3, 2.9], apple: [0.3, 0.3, 11.8], banana: [1.5, 0.1, 21], berries: [0.7, 0.3, 13],
  cottage: [17, 5, 1.8], yogurt: [10, 0.4, 3.6], cheese: [25, 33, 0], honey: [0.3, 0, 75], walnut: [15, 63.5, 7],
  oil: [0, 98, 0], butter: [0.5, 79.5, 0.8], bread: [9, 3, 46], chocolate: [5, 35, 52],
  lentil: [24, 1.2, 61], chickpea: [19, 5.5, 60], cream: [3, 10, 4], chili: [2, 0.2, 7.5],
  beet: [1.5, 0.1, 8.8], cabbage: [1.8, 0.1, 4.3], pumpkin: [1, 0.1, 5], garlic: [6.5, 0.5, 30],
  herbs: [2.5, 0.3, 5.7], lemon: [0.6, 0.2, 6.3], sourcream: [2.6, 15.2, 3.2], kefir: [2.8, 2.5, 4],
  flour: [10, 1.2, 76], sugar: [0, 0, 99.8], semolina: [10, 1, 73], barley: [9, 1, 70],
  peas: [20.5, 2, 62], pickles: [0.4, 0.1, 2], corngrits: [8.3, 1.2, 71], bulgur: [12.3, 1.3, 68.5],
  couscous: [12.7, 0.6, 79.5], lavash: [9, 1, 56], tpaste: [4.5, 1.5, 13],
};

export const KCAL_ENERGY = { p: 4, f: 9, c: 4 } as const;

/** ккал на 100 г продукта — всегда производная от БЖУ (4·Б + 9·Ж + 4·У). */
export const KCAL: Record<string, number> = Object.fromEntries(
  Object.entries(PFC).map(([id, [p, f, c]]) => [id, Math.round(p * 4 + f * 9 + c * 4)]),
);
export function pfcFor(id: string): [number, number, number] {
  return PFC[id] ?? [0, 11, 0]; // неизвестный продукт: нейтральные 99 ккал из жиров
}
export function kcalFor(id: string): number {
  const [p, f, c] = pfcFor(id);
  return Math.round(p * 4 + f * 9 + c * 4);
}

export interface DishNutrition { kcal100: number; p100: number; f100: number; c100: number; totalGrams: number }

/**
 * Пищевая ценность набора ингредиентов → на 100 г готового блюда.
 * baseGrams — фактический выход блюда (для супов больше суммы ингредиентов за счёт воды);
 * если не задан — считаем, что выход равен сумме сырых ингредиентов.
 * Гарантия: kcal100 = 4·p100 + 9·f100 + 4·c100 (с точностью округления ±1).
 */
export function nutritionFromIngredients(
  ingredients: { productId: string; grams: number }[],
  baseGrams?: number,
): DishNutrition {
  let p = 0, f = 0, c = 0, raw = 0;
  for (const ing of ingredients) {
    const [pp, ff, cc] = pfcFor(ing.productId);
    const k = ing.grams / 100;
    p += pp * k; f += ff * k; c += cc * k; raw += ing.grams;
  }
  const out = Math.max(1, Math.round(baseGrams && baseGrams > 0 ? baseGrams : raw));
  // БЖУ на 100 г — целые числа (как на этикетке), ккал — строго из округлённых БЖУ.
  const p100 = Math.round((p / out) * 100), f100 = Math.round((f / out) * 100), c100 = Math.round((c / out) * 100);
  return { kcal100: p100 * 4 + f100 * 9 + c100 * 4, p100, f100, c100, totalGrams: out };
}

export function colorFor(id: string): string {
  if (COLORS[id]) return COLORS[id];
  let h = 0;
  for (let i = 0; i < id.length; i++) h = (h * 31 + id.charCodeAt(i)) >>> 0;
  const pal = ['#e8b28a', '#bcd9a0', '#f2c14e', '#d9b98c', '#e2574c'];
  return pal[h % pal.length];
}

export function hash(s: string): number {
  let h = 2166136261;
  for (let i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 16777619); }
  return (h >>> 0) / 4294967296;
}

export function mulberry(seed: number) {
  let a = seed >>> 0;
  return () => {
    a |= 0; a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export function mix(a: string, b: string, t: number): string {
  const pa = parseInt(a.slice(1), 16), pb = parseInt(b.slice(1), 16);
  const ch = (sh: number) => Math.round(((pa >> sh) & 255) * (1 - t) + ((pb >> sh) & 255) * t);
  return `#${((ch(16) << 16) | (ch(8) << 8) | ch(0)).toString(16).padStart(6, '0')}`;
}

export const HOT_ARCHETYPES: Archetype[] = ['soup', 'porridge', 'patty', 'bake', 'fish', 'meat', 'grain', 'pasta', 'egg', 'veg'];

export function paletteFor(r: Recipe): string[] {
  return r.ingredients.map((i) => colorFor(i.productId));
}
export function emojisFor(r: Recipe): string[] {
  return r.ingredients.map((i) => PRODUCTS.find((p) => p.id === i.productId)?.emoji ?? '🥘');
}

export type Archetype =
  | 'soup' | 'porridge' | 'patty' | 'bake' | 'pancake' | 'salad' | 'glass'
  | 'fish' | 'meat' | 'grain' | 'pasta' | 'egg' | 'wrap' | 'dessert' | 'veg';

export function archetypeFor(r: Recipe): Archetype {
  const t = r.title.toLowerCase();
  if (/суп|борщ|щи|уха|рассольник|бульон/.test(t)) return 'soup';
  if (/смузи|кефирный/.test(t)) return 'glass';
  if (/каша|овсянка|манная|рисовая|кукурузная/.test(t)) return 'porridge';
  if (/блины|оладьи|овсяноблин|гренки/.test(t)) return 'pancake';
  if (/мороженое|чипсы|фруктовый салат|яблоко, запеч|запечённая тыква|творог со/.test(t)) return 'dessert';
  if (/котлет|тефтел|фрикадель|ленивые вареники|сырники/.test(t)) return 'patty';
  if (/запеканка|фарширован|голубцы|запечённые кабачки|картофельная/.test(t)) return 'bake';
  if (/салат|рагу|палочки|хумус|боул|кускус с/.test(t)) return 'salad';
  if (/лосось|скумбрия|минтай|треска|рыбные|уха/.test(t)) return 'fish';
  if (/омлет|яйцо|тосты/.test(t)) return 'egg';
  if (/шаурма|лаваш/.test(t)) return 'wrap';
  if (/паста|болоньезе/.test(t)) return 'pasta';
  if (/говядин|бефстроганов|азу|индейка|курица, запеч|тушёная капуста/.test(t)) return 'meat';
  if (/плов|гречка|перловка|булгур|рис|гречневая/.test(t)) return 'grain';
  if (/тыквенный|овощное/.test(t)) return 'veg';
  return 'grain';
}
