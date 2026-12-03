import { test, expect, describe } from 'bun:test';
import { reducer, seedState } from '../state/store';
import type { FavWeek } from '../lib/types';

const fav = (id: string, seed = 42): FavWeek => ({
  id, name: `Неделя ${id}`, seed,
  swaps: { '1:dinner': 'borscht' },
  planMode: 'shared',
  savedAt: new Date().toISOString(),
});

describe('favweeks — любимые недели', () => {
  test('сохранение добавляет в начало и ограничивает историю 20', () => {
    let s = seedState();
    for (let i = 0; i < 25; i++) s = reducer(s, { type: 'favweek-save', week: fav(`w${i}`, 100 + i) });
    expect(s.favWeeks.length).toBe(20);
    expect(s.favWeeks[0].id).toBe('w24'); // свежие сверху
  });

  test('favweek-apply применяет seed, swaps и режим', () => {
    let s = seedState();
    s = reducer(s, { type: 'favweek-save', week: fav('wA', 999) });
    const before = s.weekSeed;
    const next = reducer(s, { type: 'favweek-apply', id: 'wA' });
    expect(next.weekSeed).toBe(999);
    expect(next.weekSeed).not.toBe(before);
    expect(next.swaps).toEqual({ '1:dinner': 'borscht' });
    expect(next.planMode).toBe('shared');
  });

  test('favweek-apply применяет личный режим', () => {
    let s = seedState();
    s = reducer(s, { type: 'favweek-save', week: { ...fav('wB', 5), planMode: 'personal' } });
    const next = reducer(s, { type: 'favweek-apply', id: 'wB' });
    expect(next.planMode).toBe('personal');
  });

  test('favweek-apply с неизвестным id — состояние не меняется', () => {
    const s = seedState();
    const next = reducer(s, { type: 'favweek-apply', id: 'nope' });
    expect(next).toBe(s);
  });

  test('favweek-remove удаляет только выбранную неделю', () => {
    let s = seedState();
    s = reducer(s, { type: 'favweek-save', week: fav('wA', 1) });
    s = reducer(s, { type: 'favweek-save', week: fav('wB', 2) });
    s = reducer(s, { type: 'favweek-remove', id: 'wA' });
    expect(s.favWeeks.map((w) => w.id)).toEqual(['wB']);
  });
});

/** Семейные фото блюд и код семьи. */
describe('dishphotos и familyCode', () => {
  test('dishphoto-set/remove управляют слотом фото', () => {
    let s = seedState();
    s = reducer(s, { type: 'dishphoto-set', recipeId: 'borscht', photo: 'data:image/jpeg;base64,xxx' });
    expect(s.familyDishPhotos['borscht']).toBe('data:image/jpeg;base64,xxx');
    s = reducer(s, { type: 'dishphoto-remove', recipeId: 'borscht' });
    expect('borscht' in s.familyDishPhotos).toBe(false);
  });

  test('family-code-set / unlink управляют синхронизацией', () => {
    let s = seedState();
    s = reducer(s, { type: 'family-code-set', code: 'SYTO-1234' });
    expect(s.familyCode).toBe('SYTO-1234');
    s = reducer(s, { type: 'cloud-synced', at: '2026-12-03T10:00:00.000Z' });
    expect(s.cloudSyncedAt).toBe('2026-12-03T10:00:00.000Z');
    s = reducer(s, { type: 'family-unlink' });
    expect(s.familyCode).toBeUndefined();
    expect(s.cloudSyncedAt).toBeUndefined();
  });

  test('cloud-merge принимает снапшот и не сбрасывает вход', () => {
    let s = seedState();
    s = reducer(s, { type: 'onboard' });
    const snapshot = {
      members: [{ id: 'm1', name: 'Тест', emoji: '🧑', avatarMode: 'illustration', role: 'other', sex: 'm', age: 30, weight: 70, height: 175, activity: 1.4, goal: 'keep', restrictions: [], allergies: [], dislikes: [] }],
      weekSeed: 123,
      swaps: {},
    };
    const next = reducer(s, { type: 'cloud-merge', snapshot });
    expect(next.onboarded).toBe(true);
    expect(next.weekSeed).toBe(123);
    expect(next.members[0].name).toBe('Тест');
  });

  test('миграция: pantry/favWeeks/familyDishPhotos получают безопасные дефолты', () => {
    // через cloud-merge тестируем migrate() со старым состоянием
    let s = seedState();
    const next = reducer(s, { type: 'cloud-merge', snapshot: { weekSeed: 3 } });
    expect(Array.isArray(next.pantry)).toBe(true);
    expect(next.pantry.length).toBe(0);
    expect(Array.isArray(next.favWeeks)).toBe(true);
    expect(next.familyDishPhotos).toEqual({});
  });
});
