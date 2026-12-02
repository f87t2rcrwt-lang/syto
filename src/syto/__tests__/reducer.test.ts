import { test, expect, describe } from 'bun:test';
import { reducer, seedState, type Action } from '../state/store';
import type { AppState, Member } from '../lib/types';

const demoState = (): AppState => seedState();

const adultEdit = (over: Partial<Member> = {}): Member => ({
  id: 'm1', name: 'Аня', emoji: '👩', avatarMode: 'illustration', role: 'mother', sex: 'f',
  age: 32, weight: 62, height: 168, activity: 1.4, goal: 'lose',
  restrictions: [], allergies: [], dislikes: [],
  ...over,
});

describe('reducer member-save — запрет детского похудения (ТЗ детей п.7)', () => {
  test('ребёнку с goal=lose принудительно ставится keep', () => {
    const child = adultEdit({ id: 'kid', name: 'Миша', age: 8, weight: 26, height: 130, goal: 'lose' });
    const next = reducer(demoState(), { type: 'member-save', member: child });
    const saved = next.members.find((m) => m.id === 'kid')!;
    expect(saved.goal).toBe('keep');
  });
  test('ребёнку с goal=gain принудительно keep', () => {
    const child = adultEdit({ id: 'kid', age: 14, weight: 45, height: 158, goal: 'gain' });
    const next = reducer(demoState(), { type: 'member-save', member: child });
    expect(next.members.find((m) => m.id === 'kid')!.goal).toBe('keep');
  });
  test('взрослому цель сохраняется как выбрана', () => {
    const next = reducer(demoState(), { type: 'member-save', member: adultEdit({ goal: 'lose' }) });
    expect(next.members.find((m) => m.id === 'm1')!.goal).toBe('lose');
  });
});

describe('reducer member-save — history измерений (без интерпретации)', () => {
  test('первое сохранение нового члена создаёт базовую запись измерений', () => {
    const fresh = adultEdit({ id: 'new-member', weight: 70, height: 175 });
    const next = reducer(demoState(), { type: 'member-save', member: fresh });
    const saved = next.members.find((m) => m.id === 'new-member')!;
    expect(saved.measurements?.length).toBe(1);
    expect(saved.measurements![0].weight).toBe(70);
    expect(saved.measurements![0].height).toBe(175);
    expect(saved.measurements![0].date).toMatch(/^\d{4}-\d{2}-\d{2}$/);
  });
  test('изменение веса добавляет новую запись', () => {
    const s0 = demoState();
    const before = s0.members.find((m) => m.id === 'm1')!;
    const next = reducer(s0, { type: 'member-save', member: { ...before, weight: 63 } });
    const saved = next.members.find((m) => m.id === 'm1')!;
    expect(saved.measurements?.length).toBe((before.measurements?.length ?? 0) + 1);
    expect(saved.measurements?.at(-1)?.weight).toBe(63);
  });
  test('повторное сохранение БЕЗ изменения веса/роста НЕ дублирует записи', () => {
    const s0 = demoState();
    const before = s0.members.find((m) => m.id === 'm1')!;
    const s1 = reducer(s0, { type: 'member-save', member: { ...before, weight: 63 } });
    const countAfterChange = s1.members.find((m) => m.id === 'm1')!.measurements?.length ?? 0;
    const s2 = reducer(s1, { type: 'member-save', member: { ...before, weight: 63 } });
    const countAfterSame = s2.members.find((m) => m.id === 'm1')!.measurements?.length ?? 0;
    expect(countAfterSame).toBe(countAfterChange);
  });
  test('история ограничена 50 записями', () => {
    let s = demoState();
    const m0 = s.members.find((m) => m.id === 'm1')!;
    for (let i = 0; i < 55; i++) {
      s = reducer(s, { type: 'member-save', member: { ...m0, weight: 60 + i } });
    }
    expect((s.members.find((m) => m.id === 'm1')!.measurements?.length ?? 0)).toBe(50);
  });
});

describe('reducer member-save — чужие замены сохраняются (ТЗ аллергенов п.16.8)', () => {
  test('сохранение одного участника НЕ сбрасывает swaps других', () => {
    const s0 = demoState();
    const swaps = { '0:breakfast:m2': 'omelet', '1:dinner:m3': 'soup-veg' };
    const s1: AppState = { ...s0, swaps };
    const before = s1.members.find((m) => m.id === 'm1')!;
    const s2 = reducer(s1, { type: 'member-save', member: { ...before, weight: 61 } });
    expect(s2.swaps).toEqual(swaps); // сохранились замены m2 и m3
  });
});

describe('reducer member-save — restrictions как источник истины', () => {
  test('restrictions синхронизируют allergies/dislikes', () => {
    const m = adultEdit({
      restrictions: [
        { tag: 'молочное', kind: 'intolerance' },
        { tag: 'грибы', kind: 'hate' },
        { tag: 'свинина', kind: 'religious' },
      ],
    });
    const next = reducer(demoState(), { type: 'member-save', member: m });
    const saved = next.members.find((x) => x.id === 'm1')!;
    expect(saved.allergies.sort()).toEqual(['молочное', 'свинина']);
    expect(saved.dislikes).toEqual(['грибы']);
  });
});

describe('reducer eaten-set / extra — учёт факта', () => {
  test('eaten-set добавляет и удаляет запись', () => {
    const s0 = demoState();
    const s1 = reducer(s0, { type: 'eaten-set', day: 0, slot: 'breakfast', memberId: 'm1', record: { status: 'full' } });
    expect(s1.eaten['0:breakfast:m1']).toEqual({ status: 'full' });
    const s2 = reducer(s1, { type: 'eaten-set', day: 0, slot: 'breakfast', memberId: 'm1', record: { status: 'partial', grams: 100 } });
    expect(s2.eaten['0:breakfast:m1']).toEqual({ status: 'partial', grams: 100 });
    const s3 = reducer(s2, { type: 'eaten-set', day: 0, slot: 'breakfast', memberId: 'm1', record: null });
    expect(s3.eaten['0:breakfast:m1']).toBeUndefined();
  });
  test('данные одного члена не переносятся на другого (изоляция ключей)', () => {
    const s0 = demoState();
    const s1 = reducer(s0, { type: 'eaten-set', day: 0, slot: 'lunch', memberId: 'm2', record: { status: 'skipped' } });
    expect(s1.eaten['0:lunch:m2']).toBeDefined();
    expect(s1.eaten['0:lunch:m1']).toBeUndefined();
    expect(s1.eaten['0:lunch:m3']).toBeUndefined();
  });
  test('extra-add привязан к memberId и day', () => {
    const s0 = demoState();
    const s1 = reducer(s0, {
      type: 'extra-add',
      food: { id: 'x1', memberId: 'm3', day: 2, name: 'Банан', grams: 100, kcal100: 89, productId: 'banana' },
    });
    expect(s1.extraFoods.length).toBe(1);
    expect(s1.extraFoods[0].memberId).toBe('m3');
    expect(s1.extraFoods[0].day).toBe(2);
  });
});

describe('reducer cart — базовые инварианты', () => {
  test('cart-add с пустым списком не меняет состояние', () => {
    const s0 = demoState();
    const s1 = reducer(s0, { type: 'cart-add', items: [] });
    expect(s1.cart).toBe(s0.cart);
  });
  test('cart-add суммирует одинаковые продукты', () => {
    const s0 = demoState();
    const s1 = reducer(s0, { type: 'cart-add', items: [{ productId: 'rice', grams: 500 }] });
    const s2 = reducer(s1, { type: 'cart-add', items: [{ productId: 'rice', grams: 300 }] });
    expect(s2.cart.find((i) => i.productId === 'rice')!.grams).toBe(800);
  });
  test('cart-grams не опускается ниже 50', () => {
    const s0: AppState = { ...demoState(), cart: [{ productId: 'rice', grams: 100 }] };
    const s1 = reducer(s0, { type: 'cart-grams', productId: 'rice', grams: 10 });
    expect(s1.cart[0].grams).toBe(50);
  });
});

describe('reducer reroll — пересборка сбрасывает только swaps (замены аннулируются намеренно)', () => {
  test('reroll увеличивает seed и очищает swaps', () => {
    const s0: AppState = { ...demoState(), weekSeed: 7, swaps: { '0:breakfast:m1': 'omelet' } };
    const s1 = reducer(s0, { type: 'reroll' });
    expect(s1.weekSeed).toBe(8);
    expect(s1.swaps).toEqual({});
  });
});
