import { test, expect, describe } from 'bun:test';
import type { Member } from '../lib/types';
import {
  memberKcal, memberMacros, memberBmr, isChild, childCategory, kcalMethod,
  ageFromBirthDate,
} from '../lib/nutrition';
import { AGE_GROUPS, ageGroupOf, PAL_ANCHORS, kcalReliability, METHODOLOGY_REGISTRY, methodologyById, populationMacroGuides, activityAnchor } from '../lib/science';

const baseMember = (over: Partial<Member> = {}): Member => ({
  id: 't', name: 'T', emoji: '🧑', avatarMode: 'illustration', role: 'other',
  sex: 'm', age: 30, weight: 70, height: 175, activity: 1.6, goal: 'keep',
  restrictions: [], allergies: [], dislikes: [],
  ...over,
});

/* ==================== Реестр методик (ТЗ п.21, п.2) ==================== */

describe('METHODOLOGY_REGISTRY — целостность реестра', () => {
  test('каждая запись имеет обязательные поля и разумный год', () => {
    for (const e of METHODOLOGY_REGISTRY) {
      expect(e.id.length).toBeGreaterThan(0);
      expect(e.name.length).toBeGreaterThan(5);
      expect(e.organization.length).toBeGreaterThan(3);
      expect(e.primarySource.length).toBeGreaterThan(10);
      expect(e.year).toBeGreaterThan(1950);
      expect(e.formula.length).toBeGreaterThan(3);
      expect(e.units.length).toBeGreaterThan(0);
      expect(e.limitations.length).toBeGreaterThan(20);
      expect(['documented', 'none']).toContain(e.expertReview);
    }
  });
  test('ни одна методика не заявляет документированной внешней медицинской проверки', () => {
    // ТЗ п.8/п.23: не показывать «экспертная проверка» без фактической проверки
    for (const e of METHODOLOGY_REGISTRY) expect(e.expertReview).toBe('none');
  });
  test('ключевые методики присутствуют', () => {
    for (const id of ['schofield-1985', 'fao-who-unu-toddler', 'mifflin-1990', 'efsa-2013-pal', 'efsa-2012-protein', 'efsa-2013-fat', 'nice-ph53', 'who-growth-2006-2007', 'efsa-2010-fibre', 'who-2015-free-sugars', 'who-satfat-2018', 'adult-protein-goals']) {
      expect(methodologyById(id)).toBeDefined();
    }
  });
  test('schofield: сверенные коэффициенты зафиксированы в записи', () => {
    const e = methodologyById('schofield-1985')!;
    expect(e.formula).toContain('22.706·W + 504.3');
    expect(e.formula).toContain('17.686·W + 658.2'); // 658.2 — сверено, не 658.5
    expect(e.formula).toContain('20.315·W + 485.9');
    expect(e.formula).toContain('13.384·W + 692.6');
  });
});

/* ==================== Возрастная архитектура (ТЗ п.3) ==================== */

describe('AGE_GROUPS — отсутствие пробелов и пересечений', () => {
  test('каждый возраст 0–120 принадлежит ровно одной группе', () => {
    for (let age = 0; age <= 120; age++) {
      const hits = AGE_GROUPS.filter((g) => age >= g.min && age <= g.max);
      expect(hits.length).toBe(1);
    }
  });
  test('группы не пересекаются попарно', () => {
    for (let i = 0; i < AGE_GROUPS.length; i++) {
      for (let j = i + 1; j < AGE_GROUPS.length; j++) {
        const a = AGE_GROUPS[i], b = AGE_GROUPS[j];
        const overlap = a.min <= b.max && b.min <= a.max;
        expect(overlap).toBe(false);
      }
    }
  });
  test('младенец: расчёт заблокирован', () => {
    const g = ageGroupOf(0);
    expect(g.id).toBe('infant');
    expect(g.calcAllowed).toBe(false);
  });
  test('границы групп детерминированы', () => {
    expect(ageGroupOf(0).id).toBe('infant');
    expect(ageGroupOf(1).id).toBe('toddler');
    expect(ageGroupOf(2).id).toBe('toddler');
    expect(ageGroupOf(3).id).toBe('preschool');
    expect(ageGroupOf(4).id).toBe('preschool');
    expect(ageGroupOf(5).id).toBe('child');
    expect(ageGroupOf(9).id).toBe('child');
    expect(ageGroupOf(10).id).toBe('early-teen');
    expect(ageGroupOf(13).id).toBe('early-teen');
    expect(ageGroupOf(14).id).toBe('teen');
    expect(ageGroupOf(17).id).toBe('teen');
    expect(ageGroupOf(18).id).toBe('adult');
    expect(ageGroupOf(120).id).toBe('adult');
  });
  test('граница формул Schofield: ≤10 младшая, ≥11 старшая (конвенция зафиксирована)', () => {
    const e = methodologyById('schofield-1985')!;
    expect(e.formula).toContain('Конвенция на границе 10 лет');
  });
});

/* ==================== PAL-якоря EFSA (ТЗ п.4) ==================== */

describe('activityAnchor — приведение к якорям EFSA 2013', () => {
  test('старые классические множители маппятся на якоря', () => {
    expect(activityAnchor(1.2)).toBe(1.4);
    expect(activityAnchor(1.375)).toBe(1.4);
    expect(activityAnchor(1.55)).toBe(1.6);
    expect(activityAnchor(1.725)).toBe(1.8);
    expect(activityAnchor(1.9)).toBe(1.8);
  });
  test('сами якоря стабильны', () => {
    expect(activityAnchor(1.4)).toBe(1.4);
    expect(activityAnchor(1.6)).toBe(1.6);
    expect(activityAnchor(1.8)).toBe(1.8);
  });
  test('NaN/Infinity → нейтральный дефолт 1.6 (без скрытых экзотических значений)', () => {
    expect(activityAnchor(NaN)).toBe(1.6);
    expect(activityAnchor(Infinity)).toBe(1.6); // не-конечное значение → средний якорь, а не экстремум
  });
  test('все якоря в детском диапазоне EFSA 1.4–1.9', () => {
    for (const a of PAL_ANCHORS) {
      expect(a).toBeGreaterThanOrEqual(1.4);
      expect(a).toBeLessThanOrEqual(1.9);
    }
  });
});

/* ==================== BMR vs Ориентир потребления (ТЗ взрослых п.1) ==================== */

describe('memberBmr vs memberKcal — строгая сепарация', () => {
  test('BMR взрослого < ориентира потребления (BMR × PAL ≥ 1.4)', () => {
    const m = baseMember({ age: 30, sex: 'm', weight: 80, height: 180, activity: 1.4 });
    const bmr = memberBmr(m)!;
    expect(bmr).toBe(10 * 80 + 6.25 * 180 - 5 * 30 + 5); // 1780
    expect(memberKcal(m)).toBeGreaterThan(bmr);
  });
  test('BMR ребёнка < ориентира потребления', () => {
    const m = baseMember({ age: 8, sex: 'm', weight: 26, height: 130, activity: 1.6 });
    const bmr = memberBmr(m)!;
    expect(bmr).toBeCloseTo(22.706 * 26 + 504.3, 5);
    expect(memberKcal(m)).toBeGreaterThan(bmr);
  });
  test('BMR для детей <3 не определён (null) — формулы не применимы', () => {
    expect(memberBmr(baseMember({ age: 2, weight: 12 }))).toBeNull();
    expect(memberBmr(baseMember({ age: 1, weight: 9 }))).toBeNull();
  });
  test('BMR не зависит от цели; ориентир зависит (только взрослые)', () => {
    const keep = baseMember({ age: 30, goal: 'keep' });
    const lose = baseMember({ age: 30, goal: 'lose' });
    expect(memberBmr(keep)).toBe(memberBmr(lose));
    expect(memberKcal(lose)).toBeLessThan(memberKcal(keep));
  });
});

/* ==================== Энергетика: дети <3 (ТЗ п.4) ==================== */

describe('memberKcal — дети 1–2 (FAO/WHO/UNU ≈80 ккал/кг)', () => {
  test('возраст 2, вес 12 → 960 ккал', () => {
    expect(memberKcal(baseMember({ age: 2, sex: 'm', weight: 12, height: 85, activity: 1.6 }))).toBe(960);
  });
  test('возраст 1, вес 10 → 800 ккал (PAL не влияет — формулы ОО не применимы)', () => {
    expect(memberKcal(baseMember({ age: 1, sex: 'f', weight: 10, height: 75, activity: 1.4 }))).toBe(800);
  });
});

/* ==================== Энергетика: Schofield с сверенными коэффициентами ==================== */

describe('memberKcal — Schofield (коэффициенты сверены с публикацией)', () => {
  test('мальчик 8 (группа 3–10): 22.706·26+504.3 × PAL 1.6 → 1750', () => {
    const m = baseMember({ age: 8, sex: 'm', weight: 26, height: 130, activity: 1.6 });
    const bmr = 22.706 * 26 + 504.3; // 1094.656
    expect(memberKcal(m)).toBe(Math.round((bmr * 1.6) / 10) * 10); // 1750
  });
  test('мальчик 14 (группа 10–18): 17.686·50+658.2 × PAL 1.6 → 2470 (исправленный коэффициент 658.2)', () => {
    const m = baseMember({ age: 14, sex: 'm', weight: 50, height: 165, activity: 1.6 });
    const bmr = 17.686 * 50 + 658.2; // 1542.5
    expect(memberBmr(m)).toBeCloseTo(bmr, 5);
    expect(memberKcal(m)).toBe(Math.round((bmr * 1.6) / 10) * 10); // 2470
  });
  test('девочка 7: 20.315·22+485.9 × PAL 1.4 → 1310', () => {
    const m = baseMember({ age: 7, sex: 'f', weight: 22, height: 122, activity: 1.4 });
    const bmr = 20.315 * 22 + 485.9; // 932.83
    expect(memberKcal(m)).toBe(Math.round((bmr * 1.4) / 10) * 10); // 1310
  });
  test('девочка 16: 13.384·55+692.6 × PAL 1.6 → 2290', () => {
    const m = baseMember({ age: 16, sex: 'f', weight: 55, height: 162, activity: 1.6 });
    const bmr = 13.384 * 55 + 692.6; // 1428.72
    expect(memberKcal(m)).toBe(Math.round((bmr * 1.6) / 10) * 10); // 2290
  });
  test('мальчик 5, активность 1.2 → PAL-якорь 1.4', () => {
    const m = baseMember({ age: 5, sex: 'm', weight: 18, height: 110, activity: 1.2 });
    const bmr = 22.706 * 18 + 504.3; // 913.008
    expect(memberKcal(m)).toBe(Math.round((bmr * 1.4) / 10) * 10); // 1280
  });
  test('граница 10 лет: младшая формула; 11 лет: старшая', () => {
    const m10 = baseMember({ age: 10, sex: 'm', weight: 32, height: 138, activity: 1.6 });
    const m11 = baseMember({ age: 11, sex: 'm', weight: 36, height: 145, activity: 1.6 });
    expect(memberBmr(m10)!).toBeCloseTo(22.706 * 32 + 504.3, 5);
    expect(memberBmr(m11)!).toBeCloseTo(17.686 * 36 + 658.2, 5);
  });
});

/* ==================== Энергетика: взрослые (Mifflin) ==================== */

describe('memberKcal — взрослые (Mifflin × PAL-якорь)', () => {
  test('мужчина 30, 80 кг, 180 см, PAL 1.6, keep → 2850', () => {
    const m = baseMember({ age: 30, sex: 'm', weight: 80, height: 180, activity: 1.6, goal: 'keep' });
    const bmr = 10 * 80 + 6.25 * 180 - 5 * 30 + 5; // 1780
    expect(memberKcal(m)).toBe(Math.round((bmr * 1.6) / 10) * 10); // 2850
  });
  test('женщина 32, 62 кг, 168 см, PAL 1.4, keep → 1970', () => {
    const m = baseMember({ age: 32, sex: 'f', weight: 62, height: 168, activity: 1.4, goal: 'keep' });
    const bmr = 10 * 62 + 6.25 * 168 - 5 * 32 - 161; // 1409
    expect(memberKcal(m)).toBe(Math.round((bmr * 1.4) / 10) * 10); // 1970
  });
  test('цель lose = умеренный дефицит ×0.85 (NICE: постепенный, не экстрим)', () => {
    const keep = baseMember({ age: 30, sex: 'm', weight: 80, height: 180, activity: 1.6, goal: 'keep' });
    const lose = baseMember({ age: 30, sex: 'm', weight: 80, height: 180, activity: 1.6, goal: 'lose' });
    expect(memberKcal(lose)).toBe(Math.round(memberKcal(keep) * 0.85 / 10) * 10);
  });
  test('цель gain = постепенный профицит ×1.12 (не «булкинг» ×1.5)', () => {
    const keep = baseMember({ age: 30, sex: 'm', weight: 80, height: 180, activity: 1.6, goal: 'keep' });
    const gain = baseMember({ age: 30, sex: 'm', weight: 80, height: 180, activity: 1.6, goal: 'gain' });
    expect(memberKcal(gain)).toBe(Math.round(memberKcal(keep) * 1.12 / 10) * 10);
    expect(memberKcal(gain) / memberKcal(keep)).toBeLessThan(1.2); // не агрессивный профицит
  });
});

/* ==================== Запрет детского похудения (ТЗ п.7) ==================== */

describe('memberKcal — детям НЕ назначается похудение/набор', () => {
  test('ребёнок с goal=lose получает keep-расчёт', () => {
    const mLose = baseMember({ age: 10, sex: 'm', weight: 30, height: 140, activity: 1.6, goal: 'lose' });
    const mKeep = baseMember({ age: 10, sex: 'm', weight: 30, height: 140, activity: 1.6, goal: 'keep' });
    expect(memberKcal(mLose)).toBe(memberKcal(mKeep));
  });
  test('подросток 17 с goal=gain не получает надбавку', () => {
    const mGain = baseMember({ age: 17, sex: 'm', weight: 60, height: 175, activity: 1.6, goal: 'gain' });
    const mKeep = baseMember({ age: 17, sex: 'm', weight: 60, height: 175, activity: 1.6, goal: 'keep' });
    expect(memberKcal(mGain)).toBe(memberKcal(mKeep));
  });
});

/* ==================== БЖУ (ТЗ п.5) ==================== */

describe('memberMacros — белок по EFSA 2012 PRI (дети)', () => {
  test('ребёнок 3–17: 0.85 г/кг (EFSA PRI)', () => {
    expect(memberMacros(baseMember({ age: 8, weight: 26 })).p).toBe(Math.round(0.85 * 26));
    expect(memberMacros(baseMember({ age: 14, weight: 50 })).p).toBe(Math.round(0.85 * 50));
    expect(memberMacros(baseMember({ age: 3, weight: 14 })).p).toBe(Math.round(0.85 * 14));
  });
  test('ребёнок 1–2: 0.97 г/кг (EFSA PRI для 1–3)', () => {
    expect(memberMacros(baseMember({ age: 2, weight: 12 })).p).toBe(Math.round(0.97 * 12));
    expect(memberMacros(baseMember({ age: 1, weight: 10 })).p).toBe(Math.round(0.97 * 10));
  });
});

describe('memberMacros — жиры по доле энергии (EFSA 2013 RI)', () => {
  test('дети 3–17: 30%E (середина RI 25–35)', () => {
    const m = baseMember({ age: 8, weight: 26, activity: 1.6 });
    const kcal = memberKcal(m); // 1750
    expect(memberMacros(m).f).toBe(Math.round(kcal * 0.3 / 9));
  });
  test('дети 1–2: 40%E', () => {
    const m = baseMember({ age: 2, weight: 12, activity: 1.6 });
    const kcal = 960;
    expect(memberMacros(m).f).toBe(Math.round(kcal * 0.4 / 9));
  });
  test('взрослые: 30%E (внутри RI 20–35)', () => {
    const m = baseMember({ age: 30, weight: 80, height: 180, activity: 1.6 });
    const kcal = memberKcal(m); // 2850
    expect(memberMacros(m).f).toBe(Math.round(kcal * 0.3 / 9));
  });
  test('доля энергии жиров находится в референсных диапазонах EFSA для всех возрастов', () => {
    for (const age of [1, 2, 3, 5, 8, 12, 16, 25, 45, 70]) {
      const m = baseMember({ age, weight: age < 18 ? Math.max(8, age * 3) : 70, activity: 1.6 });
      const mac = memberMacros(m);
      const fatKcal = mac.f * 9;
      const pct = fatKcal / mac.kcal;
      if (age < 3) expect(pct).toBeGreaterThanOrEqual(0.3); // 30–40%E
      else expect(pct).toBeGreaterThanOrEqual(0.25);        // RI 25–35%E / 20–35%E
      expect(pct).toBeLessThanOrEqual(0.41);
    }
  });
});

describe('memberMacros — взрослый белок по целям (реестр adult-protein-goals)', () => {
  test('lose: 1.8 г/кг; keep/gain: 1.6 г/кг', () => {
    expect(memberMacros(baseMember({ age: 30, weight: 80, goal: 'lose' })).p).toBe(144);
    expect(memberMacros(baseMember({ age: 30, weight: 80, goal: 'keep' })).p).toBe(128);
    expect(memberMacros(baseMember({ age: 30, weight: 80, goal: 'gain' })).p).toBe(128);
  });
  test('значения внутри безопасного диапазона (0.83 PRI … 2.0 верх)', () => {
    const m = baseMember({ age: 30, weight: 80, goal: 'lose' });
    const perKg = memberMacros(m).p / 80;
    expect(perKg).toBeGreaterThan(0.83);
    expect(perKg).toBeLessThanOrEqual(2.0);
  });
});

describe('populationMacroGuides — клетчатка/сахара/насыщенные (класс Б)', () => {
  test('взрослые: клетчатка 25 г (EFSA AI)', () => {
    expect(populationMacroGuides(baseMember({ age: 30 }), 2500).fibre).toBe(25);
  });
  test('дети: клетчатка 2 г/МДж (EFSA 2010)', () => {
    const g = populationMacroGuides(baseMember({ age: 8 }), 1750);
    expect(g.fibre).toBe(Math.round(2 * (1750 / 239)));
    expect(g.child).toBe(true);
  });
  test('сахара и насыщенные — популяционные пороги WHO', () => {
    const g = populationMacroGuides(baseMember({ age: 30 }), 2500);
    expect(g.freeSugarsPctE).toBe(10);
    expect(g.satFatPctE).toBe(10);
  });
});

/* ==================== Статусы достоверности (ТЗ п.8) ==================== */

describe('kcalReliability — статусы по сценариям', () => {
  test('младенец (age 0) → not-applicable, расчёт не показывается', () => {
    const rel = kcalReliability(baseMember({ age: 0, weight: 8, height: 70 }));
    expect(rel.status).toBe('not-applicable');
    expect(rel.label).toBe('Методика не применима к этому возрасту');
  });
  test('невалидный вес → insufficient (не подставляем скрытый дефолт)', () => {
    const rel = kcalReliability({ ...baseMember({ age: 8 }), weight: NaN });
    expect(rel.status).toBe('insufficient');
    const rel2 = kcalReliability({ ...baseMember({ age: 30 }), height: NaN });
    expect(rel2.status).toBe('insufficient');
  });
  test('ребёнок 1–2 → needs-specialist', () => {
    const rel = kcalReliability(baseMember({ age: 2, weight: 12, height: 85 }));
    expect(rel.status).toBe('needs-specialist');
    expect(rel.explanation).toContain('педиатра');
  });
  test('обычный ребёнок → estimate с ограничениями в details', () => {
    const rel = kcalReliability(baseMember({ age: 8, weight: 26, height: 130 }));
    expect(rel.status).toBe('estimate');
    expect(rel.label).toBe('Расчётный ориентир');
    expect(rel.details.join(' ')).toContain('Schofield');
    expect(rel.details.join(' ')).toContain('ВОЗ'); // про рост/вес без интерпретации
  });
  test('обычный взрослый → estimate; упоминает BMR ≠ ориентир', () => {
    const rel = kcalReliability(baseMember({ age: 30, weight: 70, height: 175 }));
    expect(rel.status).toBe('estimate');
    expect(rel.details.join(' ')).toContain('Mifflin');
    expect(rel.details.join(' ')).toContain('основной обмен');
  });
  test('беременность → needs-specialist с честным текстом (+энергия не реализована)', () => {
    const rel = kcalReliability(baseMember({ age: 28, specialState: 'pregnancy' }));
    expect(rel.status).toBe('needs-specialist');
    expect(rel.explanation).toContain('НЕ реализована');
  });
  test('лактация → needs-specialist', () => {
    const rel = kcalReliability(baseMember({ age: 28, specialState: 'lactation' }));
    expect(rel.status).toBe('needs-specialist');
  });
  test('хроническое заболевание → needs-specialist (лечебные диеты не формируем)', () => {
    const rel = kcalReliability(baseMember({ age: 45, specialState: 'chronic-disease' }));
    expect(rel.status).toBe('needs-specialist');
    expect(rel.explanation).toContain('лечебные диеты');
  });
  test('children specialState не влияет (дети всегда детские методики)', () => {
    const rel = kcalReliability(baseMember({ age: 8, weight: 26, height: 130, specialState: 'chronic-disease' } as any));
    expect(rel.status).toBe('estimate'); // у детей статус определяется возрастной методикой
  });
});

describe('kcalMethod — прозрачность метода (воспроизводимость)', () => {
  test('до 3: FAO/WHO/UNU', () => {
    expect(kcalMethod(baseMember({ age: 2 }))).toContain('FAO/WHO/UNU');
  });
  test('3–17: Schofield с указанием PAL', () => {
    expect(kcalMethod(baseMember({ age: 8, activity: 1.6 }))).toContain('Schofield');
    expect(kcalMethod(baseMember({ age: 8, activity: 1.6 }))).toContain('PAL 1.6');
    expect(kcalMethod(baseMember({ age: 16, activity: 1.6 }))).toContain('Schofield');
  });
  test('18+: Mifflin с указанием PAL', () => {
    expect(kcalMethod(baseMember({ age: 30, activity: 1.4 }))).toContain('Mifflin');
    expect(kcalMethod(baseMember({ age: 30, activity: 1.4 }))).toContain('PAL 1.4');
  });
});

/* ==================== Защита от NaN/Infinity/границ (ТЗ п.9) ==================== */

describe('memberKcal/memberMacros — защита данных', () => {
  test('NaN weight → конечный положительный результат', () => {
    const k = memberKcal(baseMember({ weight: NaN }));
    expect(Number.isFinite(k)).toBe(true);
    expect(k).toBeGreaterThan(0);
  });
  test('Infinity weight → конечный результат', () => {
    expect(Number.isFinite(memberKcal(baseMember({ weight: Infinity })))).toBe(true);
  });
  test('отрицательный возраст → без NaN и отрицательных', () => {
    const k = memberKcal(baseMember({ age: -5 }));
    expect(Number.isFinite(k)).toBe(true);
    expect(k).toBeGreaterThan(0);
  });
  test('height NaN → конечный результат', () => {
    expect(Number.isFinite(memberKcal(baseMember({ age: 30, height: NaN })))).toBe(true);
  });
  test('макросы неотрицательны при любых входных', () => {
    for (const w of [NaN, 0, -10, 300]) {
      const mac = memberMacros(baseMember({ age: 8, weight: w }));
      expect(mac.p).toBeGreaterThanOrEqual(0);
      expect(mac.f).toBeGreaterThanOrEqual(0);
      expect(mac.c).toBeGreaterThanOrEqual(0);
    }
  });
  test('углеводы — остаток, согласованность энергий (p·4+f·9+c·4 ≈ kcal)', () => {
    const m = baseMember({ age: 30, weight: 80, height: 180, activity: 1.6 });
    const mac = memberMacros(m);
    const total = mac.p * 4 + mac.f * 9 + mac.c * 4;
    expect(Math.abs(total - mac.kcal)).toBeLessThanOrEqual(30); // округления до граммов
  });
});

/* ==================== ageFromBirthDate (переход через день рождения) ==================== */

describe('ageFromBirthDate', () => {
  test('корректный возраст и переход через день рождения', () => {
    const now = new Date('2024-06-15');
    expect(ageFromBirthDate('2015-03-10', now)).toBe(9);
    expect(ageFromBirthDate('2010-12-25', now)).toBe(13);
    expect(ageFromBirthDate('2010-06-15', now)).toBe(14);
    expect(ageFromBirthDate('2010-06-14', now)).toBe(14);
    expect(ageFromBirthDate('2010-06-16', now)).toBe(13);
  });
  test('некорректные даты → NaN (включая 31 февраля и автокоррекцию Date)', () => {
    expect(Number.isNaN(ageFromBirthDate(''))).toBe(true);
    expect(Number.isNaN(ageFromBirthDate('not-a-date'))).toBe(true);
    expect(Number.isNaN(ageFromBirthDate('2010-13-01'))).toBe(true);
    expect(Number.isNaN(ageFromBirthDate('2010-02-31'))).toBe(true);
    expect(Number.isNaN(ageFromBirthDate('2030-01-01', new Date('2024-06-15')))).toBe(true);
    expect(Number.isNaN(ageFromBirthDate('1850-01-01', new Date('2024-06-15')))).toBe(true);
  });
});

/* ==================== isChild и категории ==================== */

describe('isChild / childCategory', () => {
  test('граница 18', () => {
    expect(isChild(baseMember({ age: 17 }))).toBe(true);
    expect(isChild(baseMember({ age: 18 }))).toBe(false);
  });
  test('категории', () => {
    expect(childCategory(1)).toBe('Малыш (1–2)');
    expect(childCategory(2)).toBe('Малыш (1–2)');
    expect(childCategory(3)).toBe('Дошкольник');
    expect(childCategory(6)).toBe('Дошкольник');
    expect(childCategory(7)).toBe('Школьник 6–12');
    expect(childCategory(12)).toBe('Школьник 6–12');
    expect(childCategory(13)).toBe('Подросток');
  });
});
