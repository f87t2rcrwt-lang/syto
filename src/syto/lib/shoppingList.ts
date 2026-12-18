/**
 * Экспорт корзины в текстовый список покупок — для похода в магазин
 * без доставки (заметка/печать/мессенджер). Товары «есть дома» — отдельным
 * блоком (не покупаем).
 *
 * P1.2: если передано использование продуктов (cartUsage), каждая строка
 * показывает, в скольких блюдах недели нужен продукт и в какие дни.
 */
import type { CartItem } from './types';
import { PRODUCTS } from '../data/products';
import { DAYS } from './nutrition';
import type { ProductUsage } from './shoppingCart';

export interface ShoppingListInput {
  storeName: string;
  regionName: string;
  slot: string;
  items: CartItem[];
  pantry: string[];
  /** Итог к оплате по покупаемым товарам (₽). */
  total: number;
  /** P1.2: использование продуктов в блюдах недели (опционально — для подсказок). */
  usage?: Record<string, ProductUsage>;
}

function dishWord(n: number): string {
  if (n % 10 === 1 && n % 100 !== 11) return 'блюде';
  return 'блюдах';
}

function fmtLine(item: CartItem, usage?: Record<string, ProductUsage>): string {
  const p = PRODUCTS.find((x) => x.id === item.productId);
  const name = p?.name ?? item.productId;
  const unit = p?.unit ?? 'г';
  const u = usage?.[item.productId];
  const usagePart = u
    ? ` (в ${u.dishes} ${dishWord(u.dishes)}${u.days.length ? `: ${u.days.map((d) => DAYS[d]).join(', ')}` : ''})`
    : '';
  return `• ${name} — ${item.grams} ${unit}${usagePart}`;
}

export function buildShoppingListText(input: ShoppingListInput): string {
  const pantrySet = new Set(input.pantry);
  const buy = input.items.filter((i) => !pantrySet.has(i.productId));
  const home = input.items.filter((i) => pantrySet.has(i.productId));
  const date = new Date().toLocaleDateString('ru-RU', { day: 'numeric', month: 'long' });

  const lines: string[] = [
    'СЫТО — список покупок',
    `${date} · ${input.storeName} · ${input.regionName} · ${input.slot}`,
    '',
  ];

  if (buy.length > 0) {
    lines.push('КУПИТЬ:');
    for (const i of buy) lines.push(fmtLine(i, input.usage));
    lines.push('', `Итого: ${input.total.toLocaleString('ru-RU')} ₽`);
  } else {
    lines.push('Всё уже есть дома — покупки не нужны 🎉');
  }

  if (home.length > 0) {
    lines.push('', 'ЕСТЬ ДОМА (не покупаем):');
    for (const i of home) lines.push(fmtLine(i, input.usage));
  }

  lines.push('', 'Список собран из меню недели — учтены порции каждого члена семьи.');
  return lines.join('\n');
}

/** Скачать текст как файл (мобильные браузеры: заметка/поделиться через загрузку). */
export function downloadTextFile(filename: string, text: string): void {
  const blob = new Blob([text], { type: 'text/plain;charset=utf-8' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  a.remove();
  URL.revokeObjectURL(url);
}
