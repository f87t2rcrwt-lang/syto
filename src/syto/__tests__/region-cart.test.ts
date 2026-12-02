import { test, expect, describe } from 'bun:test';
import type { Member } from '../lib/types';
import {
  buildWeek, aggregateCart, cartPerMember, mealForMember, memberSlotPool,
} from '../lib/nutrition';
import {
  REGIONS, regionById, regionNameById, storesInRegion, searchCities,
  normalizeCity, customRegionId, customRegionName, CUSTOM_REGION_PREFIX,
} from '../data/products';
import { migrate, seedState, reducer } from '../state/store';

const baseMember = (over: Partial<Member> = {}): Member => ({
  id: 't', name: 'T', emoji: '🧑', avatarMode: 'illustration', role: 'other',
  sex: 'm', age: 30, weight: 70, height: 175, activity: 1.375, goal: 'keep',
  restrictions: [], allergies: [], dislikes: [],
  ...over,
});

const family = (): Member[] => [
  baseMember({ id: 'anya', name: 'Аня', weight: 60 }),
  baseMember({ id: 'dima', name: 'Дмитрий', weight: 84 }),
  baseMember({ id: 'misha', name: 'Миша', age: 8, weight: 26 }),
];

/* ==================== cartPerMember: корзина по людям ==================== */
describe('cartPerMember — одна корзина, продукты по людям', () => {
  test('каждый продукт разбит по участникам, сумма людей = общий грамм продукта', () => {
    const members = family();
    const week = buildWeek(members, 7, {}, 'shared');
    const cart = aggregateCart(week);
    const per = cartPerMember(week);
    expect(cart.length).toBeGreaterThan(5);
    for (const item of cart) {
      const byM = per[item.productId];
      expect(byM).toBeDefined();
      const sum = Object.values(byM).reduce((s, g) => s + g, 0);
      // разбивка согласована с общей корзиной (округление до 50 г может дать небольшую дельту)
      expect(Math.abs(sum - item.grams)).toBeLessThanOrEqual(150);
      // ключи разбивки — только реальные участники
      for (const mid of Object.keys(byM)) {
        expect(members.some((m) => m.id === mid)).toBe(true);
      }
    }
  });

  test('личная замена меняет разбивку только этого человека, чужие граммы не трогает', () => {
    const members = family();
    const slot = 'dinner';
    const target = memberSlotPool(slot, members[0])[0]; // блюдо Ани
    const swaps = { [`2:${slot}:anya`]: target.id };
    const before = buildWeek(members, 7, {}, 'shared');
    const after = buildWeek(members, 7, swaps, 'shared');
    const perBefore = cartPerMember(before);
    const perAfter = cartPerMember(after);
    // общий грамм мог измениться; главное: у ДРУГИХ участников разбивка за неделю по продукту не обнулилась
    // проверяем инвариант: у dima и misha в целом по корзине граммы остались той же величины
    const sumFor = (per: Record<string, Record<string, number>>, mid: string) =>
      Object.values(per).reduce((s, byM) => s + (byM[mid] ?? 0), 0);
    expect(sumFor(perAfter, 'dima')).toBe(sumFor(perBefore, 'dima'));
    expect(sumFor(perAfter, 'misha')).toBe(sumFor(perBefore, 'misha'));
    // а у Ани сумма изменилась (другое блюдо — другой состав)
    expect(sumFor(perAfter, 'anya')).not.toBe(sumFor(perBefore, 'anya'));
  });

  test('личный режим: корзина реально собирается из ЛИЧНЫХ блюд (не общих)', () => {
    const members = family();
    const week = buildWeek(members, 7, {}, 'personal');
    const per = cartPerMember(week);
    // у каждого из трёх есть ненулевые граммы в корзине
    for (const m of members) {
      const total = Object.values(per).reduce((s, byM) => s + (byM[m.id] ?? 0), 0);
      expect(total).toBeGreaterThan(0);
    }
  });
});

/* ==================== Города: поиск и пользовательские регионы ==================== */
describe('города — поиск, поддержка и кастомные регионы', () => {
  test('поддерживаемые города мапятся на встроенные REGIONS id', () => {
    for (const r of REGIONS) {
      const rows = searchCities(r.name);
      expect(rows[0].name).toBe(r.name);
      expect(rows[0].supported).toBe(true);
      expect(rows[0].id).toBe(r.id);
    }
  });

  test('поиск без запроса показывает каталог, поддерживаемые первыми', () => {
    const rows = searchCities('');
    expect(rows.length).toBeGreaterThan(10);
    expect(rows.slice(0, REGIONS.length).every((r) => r.supported)).toBe(true);
  });

  test('поиск по подстроке и нормализация ё→е / регистр', () => {
    const rows = searchCities('твер');
    expect(rows[0].name).toBe('Тверь');
    // «Челябинск» через «челя»
    expect(searchCities('челя').some((r) => r.name === 'Челябинск')).toBe(true);
    // ё→е: «Орёл» находится по «орел»
    expect(searchCities(normalizeCity('орел')).some((r) => r.name === 'Орёл')).toBe(true);
  });

  test('custom-регион резолвится regionById со всеми магазинами', () => {
    const id = customRegionId('Тверь');
    expect(customRegionName(id)).toBe('Тверь');
    const region = regionById(id);
    expect(region).toBeDefined();
    expect(region!.name).toBe('Тверь');
    const stores = storesInRegion(id);
    expect(stores.length).toBeGreaterThan(0);
    expect(regionNameById(id)).toBe('Тверь');
  });

  test('region-set на кастомный город в reducer: регион сменён, магазин валиден', () => {
    const s0 = seedState();
    expect(s0.regionId).toBe(REGIONS[0].id);
    const id = customRegionId('Сочи');
    const s1 = reducer(s0, { type: 'region-set', id });
    expect(s1.regionId).toBe(id);
    const stores = storesInRegion(s1.regionId);
    expect(stores.length).toBeGreaterThan(0);
    expect(stores.some((st) => st.id === s1.storeId)).toBe(true);
  });

  test('migrate сохраняет кастомный регион из localStorage и чинит мусорный', () => {
    const good = migrate({ regionId: customRegionId('Тверь') });
    expect(good.regionId).toBe(customRegionId('Тверь'));
    const bad = migrate({ regionId: 'nonsense-region' });
    expect(REGIONS.some((r) => r.id === bad.regionId) || bad.regionId.startsWith(CUSTOM_REGION_PREFIX)).toBe(true);
  });
});
