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

// ккал на 100 г продукта (в том виде, в котором он в ингредиентах)
export const KCAL: Record<string, number> = {
  oats: 370, milk: 52, eggs: 157, chicken: 165, turkey: 115, beef: 187,
  salmon: 208, cod: 82, rice: 344, buckwheat: 310, pasta: 350, potato: 77,
  broccoli: 34, carrot: 41, onion: 40, tomato: 18, cucumber: 15, pepper: 27,
  zucchini: 24, mushrooms: 22, spinach: 23, apple: 52, banana: 89, berries: 57,
  cottage: 121, yogurt: 60, cheese: 400, honey: 304, walnut: 654, oil: 884,
  butter: 717, bread: 250, chocolate: 546, lentil: 352, chickpea: 364, cream: 118,
  chili: 40, beet: 43, cabbage: 25, pumpkin: 26, garlic: 149, herbs: 36, lemon: 29,
  sourcream: 162, kefir: 50, flour: 364, sugar: 387, semolina: 333, barley: 324,
  peas: 341, pickles: 11, mackerel: 191, pollock: 72, corngrits: 328, bulgur: 342,
  couscous: 376, lavash: 277, tpaste: 82,
};
export function kcalFor(id: string): number {
  return KCAL[id] ?? 100;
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
