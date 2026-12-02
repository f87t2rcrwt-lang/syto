import { test, expect, describe } from 'bun:test';
import type { Member } from '../lib/types';
import {
  memberKcal, memberMacros, isChild, childCategory, kcalMethod,
  ageFromBirthDate,
} from '../lib/nutrition';

const baseMember = (over: Partial<Member> = {}): Member => ({
  id: 't', name: 'T', emoji: '🧑', avatarMode: 'illustration', role: 'other',
  sex: 'm', age: 30, weight: 70, height: 175, activity: 1.375, goal: 'keep',
  restrictions: [], allergies: [], dislikes: [],
  ...over,
});

describe('isChild — граница 18', () => {
  test('17 — ребёнок, 18 — взрослый', () => {
    expect(isChild(baseMember({ age: 17 }))).toBe(true);
    expect(isChild(baseMember({ age: 18 }))).toBe(false);
    expect(isChild(baseMember({ age: 1 }))).toBe(true);
    expect(isChild(baseMember({ age: 99 }))).toBe(false);
  });
});

describe('childCategory', () => {
  test('категории по возрасту', () => {
    expect(childCategory(0)).toBe('Малыш');
    expect(childCategory(2)).toBe('Малыш');
    expect(childCategory(3)).toBe('Дошкольник');
    expect(childCategory(6)).toBe('Дошкольник');
    expect(childCategory(7)).toBe('Школьник 6–12');
    expect(childCategory(12)).toBe('Школьник 6–12');
    expect(childCategory(13)).toBe('Подросток');
    expect(childCategory(17)).toBe('Подросток');
  });
});

describe('memberKcal — дети <3 (ВОЗ ~80 ккал/кг)', () => {
  test('возраст 2, вес 12 → 12*80=960 ккал', () => {
    const m = baseMember({ age: 2, sex: 'm', weight: 12, height: 85, activity: 1.375 });
    expect(memberKcal(m)).toBe(960);
  });
  test('возраст 1, вес 10 → 800 ккал', () => {
    const m = baseMember({ age: 1, sex: 'f', weight: 10, height: 75, activity: 1.2 });
    expect(memberKcal(m)).toBe(800);
  });
});

describe('memberKcal — дети 3-10 (Schofield мальчики)', () => {
  // Schofield: BMR = 22.706 * W + 504.3, PAL clamp 1.4-1.75
  test('мальчик 8, 26 кг, активность 1.55 → PAL 1.625', () => {
    const m = baseMember({ age: 8, sex: 'm', weight: 26, height: 130, activity: 1.55 });
    const bmr = 22.706 * 26 + 504.3; // 1094.056
    const expected = Math.round((bmr * 1.625) / 10) * 10;
    expect(memberKcal(m)).toBe(expected);
  });
  test('мальчик 5, 18 кг, активность 1.2 → PAL 1.4 (минимум)', () => {
    const m = baseMember({ age: 5, sex: 'm', weight: 18, height: 110, activity: 1.2 });
    const bmr = 22.706 * 18 + 504.3; // 913.008
    const expected = Math.round((bmr * 1.4) / 10) * 10;
    expect(memberKcal(m)).toBe(expected);
  });
});

describe('memberKcal — дети 3-10 (Schofield девочки)', () => {
  // Schofield: BMR = 20.315 * W + 485.9, PAL clamp
  test('девочка 7, 22 кг, активность 1.375 → PAL 1.5', () => {
    const m = baseMember({ age: 7, sex: 'f', weight: 22, height: 122, activity: 1.375 });
    const bmr = 20.315 * 22 + 485.9; // 932.83
    const expected = Math.round((bmr * 1.5) / 10) * 10;
    expect(memberKcal(m)).toBe(expected);
  });
});

describe('memberKcal — дети 10-18 (Schofield старшая группа)', () => {
  // Мальчики 10-18: BMR = 17.686 * W + 658.5
  test('мальчик 14, 50 кг, активность 1.55 → PAL 1.625', () => {
    const m = baseMember({ age: 14, sex: 'm', weight: 50, height: 165, activity: 1.55 });
    const bmr = 17.686 * 50 + 658.5; // 1542.8
    const expected = Math.round((bmr * 1.625) / 10) * 10;
    expect(memberKcal(m)).toBe(expected);
  });
  // Девочки 10-18: BMR = 13.384 * W + 692.6
  test('девочка 16, 55 кг, активность 1.55 → PAL 1.625', () => {
    const m = baseMember({ age: 16, sex: 'f', weight: 55, height: 162, activity: 1.55 });
    const bmr = 13.384 * 55 + 692.6; // 1428.72
    const expected = Math.round((bmr * 1.625) / 10) * 10;
    expect(memberKcal(m)).toBe(expected);
  });
});

describe('memberKcal — взрослые (Mifflin-St Jeor)', () => {
  // Муж: 10*W + 6.25*H - 5*A + 5
  test('мужчина 30, 80 кг, 180 см, keep, активность 1.55', () => {
    const m = baseMember({ age: 30, sex: 'm', weight: 80, height: 180, activity: 1.55, goal: 'keep' });
    const bmr = 10 * 80 + 6.25 * 180 - 5 * 30 + 5; // 1780
    const expected = Math.round((bmr * 1.55 * 1) / 10) * 10; // 2759
    expect(memberKcal(m)).toBe(expected);
  });
  // Жен: 10*W + 6.25*H - 5*A - 161
  test('женщина 32, 62 кг, 168 см, keep, активность 1.375', () => {
    const m = baseMember({ age: 32, sex: 'f', weight: 62, height: 168, activity: 1.375, goal: 'keep' });
    const bmr = 10 * 62 + 6.25 * 168 - 5 * 32 - 161; // 1409
    const expected = Math.round((bmr * 1.375 * 1) / 10) * 10; // 1937
    expect(memberKcal(m)).toBe(expected);
  });
  test('цель lose: множитель 0.85', () => {
    const mKeep = baseMember({ age: 30, sex: 'm', weight: 80, height: 180, activity: 1.55, goal: 'keep' });
    const mLose = baseMember({ age: 30, sex: 'm', weight: 80, height: 180, activity: 1.55, goal: 'lose' });
    expect(memberKcal(mLose)).toBeLessThan(memberKcal(mKeep));
    expect(Math.round(memberKcal(mLose) / memberKcal(mKeep) * 100)).toBe(85);
  });
  test('цель gain: множитель 1.12', () => {
    const mKeep = baseMember({ age: 30, sex: 'm', weight: 80, height: 180, activity: 1.55, goal: 'keep' });
    const mGain = baseMember({ age: 30, sex: 'm', weight: 80, height: 180, activity: 1.55, goal: 'gain' });
    expect(memberKcal(mGain)).toBeGreaterThan(memberKcal(mKeep));
  });
});

describe('memberKcal — детям НЕ назначается похудение/набор', () => {
  test('ребёнок с goal=lose всё равно получает keep-расчёт', () => {
    const mLose = baseMember({ age: 10, sex: 'm', weight: 30, height: 140, activity: 1.55, goal: 'lose' });
    const mKeep = baseMember({ age: 10, sex: 'm', weight: 30, height: 140, activity: 1.55, goal: 'keep' });
    expect(memberKcal(mLose)).toBe(memberKcal(mKeep));
  });
  test('подросток 17 с goal=gain не получает надбавку', () => {
    const mGain = baseMember({ age: 17, sex: 'm', weight: 60, height: 175, activity: 1.55, goal: 'gain' });
    const mKeep = baseMember({ age: 17, sex: 'm', weight: 60, height: 175, activity: 1.55, goal: 'keep' });
    expect(memberKcal(mGain)).toBe(memberKcal(mKeep));
  });
});

describe('memberKcal — защита от NaN/Infinity', () => {
  test('NaN weight → безопасный fallback', () => {
    const m = baseMember({ weight: NaN });
    expect(Number.isFinite(memberKcal(m))).toBe(true);
    expect(memberKcal(m)).toBeGreaterThan(0);
  });
  test('Infinity weight → clamped', () => {
    const m = baseMember({ weight: Infinity });
    expect(Number.isFinite(memberKcal(m))).toBe(true);
  });
  test('отрицательный age → clamped к 1', () => {
    const m = baseMember({ age: -5 });
    expect(Number.isFinite(memberKcal(m))).toBe(true);
    expect(memberKcal(m)).toBeGreaterThan(0);
  });
  test('age=0 → обрабатывается как <3 (возможно малыш)', () => {
    const m = baseMember({ age: 0, weight: 7 });
    expect(Number.isFinite(memberKcal(m))).toBe(true);
    expect(memberKcal(m)).toBeGreaterThan(0);
  });
  test('height=undefined (NaN) → безопасный fallback', () => {
    const m = baseMember({ age: 30, height: NaN });
    expect(Number.isFinite(memberKcal(m))).toBe(true);
  });
});

describe('memberMacros — БЖУ', () => {
  test('взрослый белок: 1.6 г/кг (keep)', () => {
    const m = baseMember({ age: 30, weight: 80, goal: 'keep' });
    const mac = memberMacros(m);
    expect(mac.p).toBeGreaterThanOrEqual(80 * 1.5); // минимум по нормам
    expect(mac.p).toBeLessThanOrEqual(80 * 2);
  });
  test('взрослый белок lose: 1.8 г/кг', () => {
    const m = baseMember({ age: 30, weight: 80, goal: 'lose' });
    expect(memberMacros(m).p).toBe(Math.round(80 * 1.8));
  });
  test('ребёнок 8: белок 0.95 г/кг (DRI)', () => {
    const m = baseMember({ age: 8, weight: 26 });
    expect(memberMacros(m).p).toBe(Math.round(26 * 0.95));
  });
  test('ребёнок 2 (малыш): белок 1.05 г/кг', () => {
    const m = baseMember({ age: 2, weight: 12 });
    expect(memberMacros(m).p).toBe(Math.round(12 * 1.05));
  });
  test('подросток 14-17: белок 0.85 г/кг', () => {
    const m = baseMember({ age: 16, weight: 55 });
    expect(memberMacros(m).p).toBe(Math.round(55 * 0.85));
  });
  test('жиры ребёнок: 1.0 г/кг, взрослый: 0.9 г/кг', () => {
    const child = memberMacros(baseMember({ age: 8, weight: 26 }));
    const adult = memberMacros(baseMember({ age: 30, weight: 80 }));
    expect(child.f).toBe(Math.round(26 * 1.0));
    expect(adult.f).toBe(Math.round(80 * 0.9));
  });
  test('углеводы — остаток калорий, неотрицательные', () => {
    const mac = memberMacros(baseMember({ age: 30, weight: 80, height: 180 }));
    expect(mac.c).toBeGreaterThanOrEqual(0);
  });
});

describe('kcalMethod — прозрачность метода', () => {
  test('до 3: ВОЗ ~80 ккал/кг', () => {
    expect(kcalMethod(baseMember({ age: 2 }))).toContain('ВОЗ');
  });
  test('3-17: Schofield', () => {
    expect(kcalMethod(baseMember({ age: 8 }))).toContain('Schofield');
    expect(kcalMethod(baseMember({ age: 16 }))).toContain('Schofield');
  });
  test('18+: Mifflin', () => {
    expect(kcalMethod(baseMember({ age: 30 }))).toContain('Mifflin');
  });
});

describe('ageFromBirthDate', () => {
  test('дата рождения в прошлом → корректный возраст', () => {
    const now = new Date('2024-06-15');
    // родился 2015-03-10 → 9 полных лет
    expect(ageFromBirthDate('2015-03-10', now)).toBe(9);
  });
  test('день рождения в этом году ещё не наступил → на 1 меньше', () => {
    const now = new Date('2024-06-15');
    // родился 2010-12-25 → 13 лет (14 исполнится в декабре)
    expect(ageFromBirthDate('2010-12-25', now)).toBe(13);
  });
  test('день рождения сегодня → возраст не уменьшается', () => {
    const now = new Date('2024-06-15');
    expect(ageFromBirthDate('2010-06-15', now)).toBe(14);
  });
  test('день рождения вчера → уже исполнилось', () => {
    const now = new Date('2024-06-15');
    expect(ageFromBirthDate('2010-06-14', now)).toBe(14);
  });
  test('день рождения завтра → ещё не исполнилось', () => {
    const now = new Date('2024-06-15');
    expect(ageFromBirthDate('2010-06-16', now)).toBe(13);
  });
  test('пустая строка → NaN', () => {
    expect(Number.isNaN(ageFromBirthDate(undefined))).toBe(true);
    expect(Number.isNaN(ageFromBirthDate(''))).toBe(true);
  });
  test('некорректный формат → NaN', () => {
    expect(Number.isNaN(ageFromBirthDate('not-a-date'))).toBe(true);
    expect(Number.isNaN(ageFromBirthDate('2010-13-01'))).toBe(true); // месяц 13
    expect(Number.isNaN(ageFromBirthDate('2010-02-31'))).toBe(true); // 31 февраля
  });
  test('будущая дата → NaN (возраст отрицательный)', () => {
    const now = new Date('2024-06-15');
    expect(Number.isNaN(ageFromBirthDate('2030-01-01', now))).toBe(true);
  });
  test('слишком старая дата → NaN (>130 лет)', () => {
    const now = new Date('2024-06-15');
    expect(Number.isNaN(ageFromBirthDate('1850-01-01', now))).toBe(true);
  });
});

describe('Граничные тесты возраста', () => {
  test('переход 17→18: переключение методики Schofield→Mifflin', () => {
    const k17 = memberKcal(baseMember({ age: 17, sex: 'm', weight: 65, height: 175, activity: 1.55 }));
    const k18 = memberKcal(baseMember({ age: 18, sex: 'm', weight: 65, height: 175, activity: 1.55 }));
    expect(k17).toBeGreaterThan(0);
    expect(k18).toBeGreaterThan(0);
    // Значения не обязаны совпадать (разные формулы), но должны быть разумными (1000-4500 ккал)
    expect(k17).toBeGreaterThan(1000);
    expect(k17).toBeLessThan(4500);
    expect(k18).toBeGreaterThan(1000);
    expect(k18).toBeLessThan(4500);
  });
  test('переход 9→10 в Schofield мальчики: та же формула', () => {
    const k9 = memberKcal(baseMember({ age: 9, sex: 'm', weight: 30, height: 140, activity: 1.55 }));
    const k10 = memberKcal(baseMember({ age: 10, sex: 'm', weight: 30, height: 140, activity: 1.55 }));
    expect(k9).toBe(k10); // обе попали в 3-10 группу
  });
  test('переход 2→3: с ~80 ккал/кг на Schofield', () => {
    const k2 = memberKcal(baseMember({ age: 2, sex: 'm', weight: 14, height: 90, activity: 1.375 }));
    const k3 = memberKcal(baseMember({ age: 3, sex: 'm', weight: 14, height: 90, activity: 1.375 }));
    expect(k2).toBe(14 * 80);
    expect(k3).toBeGreaterThan(0);
    expect(k3).not.toBe(k2); // разные методики
  });
});
