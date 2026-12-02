import { test, expect, describe } from 'bun:test';
import { migrate } from '../state/store';
import { REGIONS } from '../data/products';
import type { AppState, Member } from '../lib/types';

describe('migrate — базовое поведение', () => {
  test('null → seedState с демо-семьёй', () => {
    const s = migrate(null);
    expect(s.members.length).toBeGreaterThan(0);
    expect(s.members.length).toBe(3); // демо-семья
    expect(s.regionId).toBeTruthy();
    expect(s.eaten).toEqual({});
    expect(s.extraFoods).toEqual([]);
  });
  test('пустой объект → seedState', () => {
    const s = migrate({});
    expect(s.members.length).toBe(3);
  });
  test('повреждённый объект → seedState', () => {
    const s = migrate('not-an-object');
    expect(s.members.length).toBe(3);
  });
});

describe('migrate — v1 → v2 (легаси allergies/dislikes → restrictions)', () => {
  test('старый член семьи с allergies=["молочное"] получает restriction allergy', () => {
    const v1 = {
      members: [
        { id: 'm1', name: 'A', age: 30, allergies: ['молочное'], dislikes: ['грибы'] },
      ],
    };
    const s = migrate(v1);
    const m = s.members[0];
    expect(m.restrictions.length).toBe(2);
    expect(m.restrictions.some((r) => r.tag === 'молочное' && r.kind === 'allergy')).toBe(true);
    expect(m.restrictions.some((r) => r.tag === 'грибы' && r.kind === 'hate')).toBe(true);
  });
  test('производные массивы allergies/dislikes синхронны с restrictions', () => {
    const v1 = {
      members: [
        { id: 'm1', name: 'A', age: 30, allergies: ['молочное'], dislikes: ['грибы'] },
      ],
    };
    const s = migrate(v1);
    const m = s.members[0];
    expect(m.allergies).toEqual(['молочное']);
    expect(m.dislikes).toEqual(['грибы']);
  });
});

describe('migrate — идемпотентность', () => {
  test('двойная миграция не дублирует restrictions', () => {
    const v1 = {
      members: [
        { id: 'm1', name: 'A', age: 30, allergies: ['молочное'], dislikes: ['грибы'] },
      ],
    };
    const s1 = migrate(v1);
    const s2 = migrate(s1);
    const m2 = s2.members[0];
    expect(m2.restrictions.length).toBe(2);
    expect(m2.allergies).toEqual(['молочное']);
    expect(m2.dislikes).toEqual(['грибы']);
  });
  test('новый формат (с restrictions) не пересоздаётся из старых массивов', () => {
    const v2 = {
      members: [
        {
          id: 'm1', name: 'A', age: 30,
          restrictions: [{ tag: 'рыба', kind: 'intolerance' }],
          allergies: ['молочное'], // должно игнорироваться — restrictions уже есть
          dislikes: ['грибы'],
        },
      ],
    };
    const s = migrate(v2);
    const m = s.members[0];
    expect(m.restrictions.length).toBe(1);
    expect(m.restrictions[0]).toEqual({ tag: 'рыба', kind: 'intolerance' });
    expect(m.allergies).toEqual(['рыба']); // выведено из restrictions
    expect(m.dislikes).toEqual([]); // пусто, т.к. hate-ограничений нет
  });
});

describe('migrate — легаси swaps (day:slot → day:slot:memberId)', () => {
  test('легаси-ключ 0:breakfast применяется всем участникам', () => {
    const v1 = {
      members: [
        { id: 'm1', name: 'A', age: 30 },
        { id: 'm2', name: 'B', age: 30 },
      ],
      swaps: { '0:breakfast': 'oat-banana' },
    };
    const s = migrate(v1);
    expect(s.swaps['0:breakfast:m1']).toBe('oat-banana');
    expect(s.swaps['0:breakfast:m2']).toBe('oat-banana');
  });
  test('новый формат 0:breakfast:m1 сохраняется как есть', () => {
    const v2 = {
      members: [{ id: 'm1', name: 'A', age: 30 }],
      swaps: { '0:breakfast:m1': 'omelet' },
    };
    const s = migrate(v2);
    expect(s.swaps['0:breakfast:m1']).toBe('omelet');
  });
});

describe('migrate — безопасные дефолты', () => {
  test('нет eaten → пустой объект', () => {
    const s = migrate({ members: [{ id: 'm1', name: 'A', age: 30 }] });
    expect(s.eaten).toEqual({});
  });
  test('нет extraFoods → пустой массив', () => {
    const s = migrate({ members: [{ id: 'm1', name: 'A', age: 30 }] });
    expect(s.extraFoods).toEqual([]);
  });
  test('eaten сохраняется если есть', () => {
    const eaten = { '0:breakfast:m1': { status: 'full' } };
    const s = migrate({ members: [{ id: 'm1', name: 'A', age: 30 }], eaten });
    expect(s.eaten['0:breakfast:m1']).toEqual({ status: 'full' });
  });
  test('extraFoods сохраняются если есть', () => {
    const extra = [{ id: 'x1', memberId: 'm1', day: 0, name: 'Банан', grams: 100, kcal100: 89 }];
    const s = migrate({ members: [{ id: 'm1', name: 'A', age: 30 }], extraFoods: extra });
    expect(s.extraFoods.length).toBe(1);
    expect(s.extraFoods[0].name).toBe('Банан');
  });
});

describe('migrate — регионы и магазины', () => {
  test('невалидный regionId → откат к демо-региону', () => {
    const s = migrate({ members: [{ id: 'm1', name: 'A', age: 30 }], regionId: 'mars' });
    expect(REGIONS.find((r) => r.id === s.regionId)).toBeDefined();
  });
  test('storeId не из региона → откат к первому магазину региона', () => {
    const s = migrate({
      members: [{ id: 'm1', name: 'A', age: 30 }],
      regionId: 'kzn', // Казань — нет perek, vill
      storeId: 'perek',
    });
    expect(s.storeId).not.toBe('perek');
    expect(s.storeId).toBeTruthy();
  });
  test('валидные region+store сохраняются', () => {
    const s = migrate({
      members: [{ id: 'm1', name: 'A', age: 30 }],
      regionId: 'moscow',
      storeId: 'lenta',
    });
    expect(s.regionId).toBe('moscow');
    expect(s.storeId).toBe('lenta');
  });
});

describe('migrate — orders/txs демо-флаг', () => {
  test('ордера без demo флага получают demo:true', () => {
    const s = migrate({
      members: [{ id: 'm1', name: 'A', age: 30 }],
      orders: [{ id: 'S-1', date: '2024-01-01', storeId: 'lenta', items: [], itemsTotal: 1000, delivery: 0, pointsSpent: 0, paid: 1000, method: 'sbp', cashback: 40, pointsEarned: 20, slot: '19:00', status: 'Доставлен' }],
    });
    expect(s.orders[0].demo).toBe(true);
  });
  test('ордер с demo:false сохраняет свой флаг', () => {
    const s = migrate({
      members: [{ id: 'm1', name: 'A', age: 30 }],
      orders: [{ id: 'S-1', date: '2024-01-01', storeId: 'lenta', items: [], itemsTotal: 1000, delivery: 0, pointsSpent: 0, paid: 1000, method: 'sbp', cashback: 40, pointsEarned: 20, slot: '19:00', status: 'Доставлен', demo: false }],
    });
    expect(s.orders[0].demo).toBe(false);
  });
});

describe('migrate — avatarMode и photo', () => {
  test('член без avatarMode с photo → avatarMode=photo', () => {
    const s = migrate({
      members: [{ id: 'm1', name: 'A', age: 30, photo: 'data:image/png;base64,xxx' }],
    });
    expect(s.members[0].avatarMode).toBe('photo');
  });
  test('член без avatarMode без photo → avatarMode=illustration', () => {
    const s = migrate({
      members: [{ id: 'm1', name: 'A', age: 30 }],
    });
    expect(s.members[0].avatarMode).toBe('illustration');
  });
  test('член с явным avatarMode=emoji сохраняет его', () => {
    const s = migrate({
      members: [{ id: 'm1', name: 'A', age: 30, emoji: '👩', avatarMode: 'emoji' }],
    });
    expect(s.members[0].avatarMode).toBe('emoji');
    expect(s.members[0].emoji).toBe('👩');
  });
});

describe('migrate — birthDate сохраняется', () => {
  test('новый формат с birthDate проходит миграцию без потерь', () => {
    const s = migrate({
      members: [{ id: 'm1', name: 'A', age: 8, birthDate: '2016-05-10' }],
    });
    expect(s.members[0].birthDate).toBe('2016-05-10');
    expect(s.members[0].age).toBe(8);
  });
});

describe('migrate — пустой список участников', () => {
  test('пустые members → откат к демо-семье (не крашимся)', () => {
    const s = migrate({ members: [] });
    expect(s.members.length).toBe(3); // демо
    expect(s.members[0].name).toBeTruthy();
  });
});

describe('migrate — specialState и measurements (новые поля)', () => {
  test('валидный specialState сохраняется', () => {
    const s = migrate({
      members: [{ id: 'm1', name: 'A', age: 28, specialState: 'pregnancy' }],
    });
    expect(s.members[0].specialState).toBe('pregnancy');
  });
  test('невалидный specialState отбрасывается (безопасный дефолт undefined)', () => {
    const s = migrate({
      members: [{ id: 'm1', name: 'A', age: 28, specialState: 'hacked-value' }],
    });
    expect(s.members[0].specialState).toBeUndefined();
  });
  test('measurements фильтруются от мусора и обрезаются до 50', () => {
    const good = { date: '2026-01-01', weight: 70, height: 175 };
    const bad1 = { date: 123, weight: 70, height: 175 };
    const bad2 = { date: '2026-01-02', weight: 'abc', height: 175 };
    const many = Array.from({ length: 60 }, (_, i) => ({ date: '2026-01-03', weight: 70 + i, height: 175 }));
    const s = migrate({
      members: [{ id: 'm1', name: 'A', age: 30, measurements: [good, bad1, bad2, ...many] }],
    });
    const meas = s.members[0].measurements!;
    expect(meas.length).toBe(50);
    expect(meas.every((x) => typeof x.date === 'string' && Number.isFinite(Number(x.weight)))).toBe(true);
  });
  test('measurements не переданы → undefined (не падаем)', () => {
    const s = migrate({ members: [{ id: 'm1', name: 'A', age: 30 }] });
    expect(s.members[0].measurements).toBeUndefined();
  });
  test('идемпотентность: повторная миграция measurements не теряет и не дублирует', () => {
    const v = { members: [{ id: 'm1', name: 'A', age: 30, measurements: [{ date: '2026-01-01', weight: 70, height: 175 }] }] };
    const s1 = migrate(v);
    const s2 = migrate(s1);
    expect(s2.members[0].measurements?.length).toBe(1);
  });
});
