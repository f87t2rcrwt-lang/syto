import { test, expect, describe } from 'bun:test';
import { generateFamilyCode, isFamilyCodeValid } from '../lib/familySync';
import { buildShoppingListText } from '../lib/shoppingList';

describe('familySync — код семьи', () => {
  test('генератор выдаёт валидный код SYTO-XXXX', () => {
    for (let i = 0; i < 30; i++) {
      const code = generateFamilyCode();
      expect(code).toMatch(/^SYTO-\d{4,6}$/);
      expect(isFamilyCodeValid(code)).toBe(true);
    }
  });

  test('валидация кодов: регистр и мусор', () => {
    expect(isFamilyCodeValid('SYTO-1234')).toBe(true);
    expect(isFamilyCodeValid(' syto-1234 ')).toBe(true);
    expect(isFamilyCodeValid('SYTO-123')).toBe(false);
    expect(isFamilyCodeValid('SYTO-')).toBe(false);
    expect(isFamilyCodeValid('')).toBe(false);
    expect(isFamilyCodeValid('ABC-1234')).toBe(false);
    expect(isFamilyCodeValid('SYTO-12345678')).toBe(false);
  });
});

describe('shoppingList — офлайн-список', () => {
  const items = [
    { productId: 'milk', grams: 2000 },
    { productId: 'oats', grams: 500 },
    { productId: 'banana', grams: 1000 },
  ];

  test('содержит «КУПИТЬ», итог и блок «есть дома»', () => {
    const text = buildShoppingListText({
      storeName: 'Лента', regionName: 'Москва', slot: 'Сегодня, 19:00–21:00',
      items, pantry: ['banana'], total: 990,
    });
    expect(text).toContain('СЫТО — список покупок');
    expect(text).toContain('Лента');
    expect(text).toContain('КУПИТЬ:');
    expect(text).toContain('Молоко 2,5% — 2000 мл');
    expect(text).toContain('Итого: 990 ₽');
    expect(text).toContain('ЕСТЬ ДОМА (не покупаем):');
    expect(text).toContain('Бананы — 1000 г');
  });

  test('всё дома — покупки не нужны', () => {
    const text = buildShoppingListText({
      storeName: 'Лента', regionName: 'Москва', slot: 'x',
      items, pantry: ['milk', 'oats', 'banana'], total: 0,
    });
    expect(text).toContain('покупки не нужны');
    expect(text).not.toContain('КУПИТЬ:');
  });

  test('без pantry — всё в «КУПИТЬ»', () => {
    const text = buildShoppingListText({
      storeName: 'Лента', regionName: 'Казань', slot: 'x', items, pantry: [], total: 1234,
    });
    expect(text).toContain('Итого: ' + (1234).toLocaleString('ru-RU') + ' ₽');
    expect((text.match(/• /g) ?? []).length).toBe(3);
  });
});
