import type { Member } from './types';

/**
 * ЦЕНТРАЛИЗОВАННЫЙ РЕЕСТР НАУЧНЫХ МЕТОДИК И ИСТОЧНИКОВ (ТЗ п.21).
 *
 * Все формулы и коэффициенты энергетики/БЖУ живут здесь и в nutrition.ts,
 * который ссылается на записи реестра по id. Обновление методики —
 * управляемая правка одной записи, а не поиск коэффициентов по проекту.
 *
 * ПРИНЦИП ТРЁХ КЛАССОВ ЗНАЧЕНИЙ (ТЗ п.1):
 *  А. «Расчётный ориентир»  — оценка по опубликованной методике.
 *  Б. «Референсные значения» — популяционные ориентиры (PRI/RI/AI).
 *  В. «Индивидуальная медицинская рекомендация» — НЕ формируется приложением.
 *
 * Приложение НЕ является медицинским изделием и не заменяет специалиста.
 */

/* ==================== Реестр методик ==================== */

export interface MethodologyEntry {
  id: string;
  name: string;
  organization: string;
  /** Цитата первоисточника (журнал/отчёт/том/страницы). */
  primarySource: string;
  year: number;
  /** Дата сверки коэффициентов в проекте (ISO). */
  verifiedAt: string;
  /** Что сверено и как (если сверка возможна). */
  verificationNote: string;
  ageRange: string;
  requires: string[];
  formula: string;
  units: string;
  limitations: string;
  /** Документированная внешняя экспертная проверка. 'none' = не проводилась. */
  expertReview: 'documented' | 'none';
}

const VERIFIED_ON = '2026-12-02';

export const METHODOLOGY_REGISTRY: MethodologyEntry[] = [
  {
    id: 'schofield-1985',
    name: 'Уравнения Schofield для оценки основного обмена (BMR) детей 3–18 лет',
    organization: 'FAO/WHO/UNU Expert Consultation (Schofield W.N., 1985)',
    primarySource:
      'Schofield W.N. Predicting basal metabolic rate, new standards and review of previous work. Human Nutrition: Clinical Nutrition. 1985;39C(Suppl 1):5–41. Воспроизведено: WHO/FAO/UNU TRS 724 (1985); FAO/WHO/UNU «Human energy requirements» (Rome, 2001).',
    year: 1985,
    verifiedAt: VERIFIED_ON,
    verificationNote:
      'Коэффициенты сверены с независимой публикацией таблицы (Wikipedia «Schofield equation», ссылки 1–2 на первоисточники): мальчики 3–10: 22.706W+504.3 (SEE 67) — совпадает; мальчики 10–18: 17.686W+658.2 (SEE 105) — в проекте был 658.5, исправлено на 658.2; девочки 3–10: 20.315W+485.9 (SEE 70) — совпадает; девочки 10–18: 13.384W+692.6 (SEE 111) — совпадает.',
    ageRange: '3–18 лет',
    requires: ['возраст', 'пол', 'вес (кг)'],
    formula:
      'BMR(ккал/сут): мальчики 3–10: 22.706·W + 504.3; мальчики 10–18: 17.686·W + 658.2; девочки 3–10: 20.315·W + 485.9; девочки 10–18: 13.384·W + 692.6. Конвенция на границе 10 лет: при возрасте ≤10 включительно применяется младшая формула (с 11 лет — старшая); диапазоны 3–10 и 10–18 перекрываются в первоисточнике, проект фиксирует детерминированный выбор.',
    units: 'ккал/сут; W — кг',
    limitations:
      'SEE 67–111 ккал/сут — уравнения оценочные. Получены на популяции 1980-х; для детей с избыточным/недостаточным весом точность ниже. Не применимы к детям младше 3 лет. Не являются индивидуальным назначением.',
    expertReview: 'none',
  },
  {
    id: 'fao-who-unu-toddler',
    name: 'Грубый ориентир энергопотребности детей 1–2 лет ≈80 ккал/кг/сут',
    organization: 'FAO/WHO/UNU Expert Consultation',
    primarySource:
      'FAO/WHO/UNU «Human energy requirements» (Rome, 2001/2004): усреднённые потребности 1–3 лет ≈80–82 ккал/кг/сут (расчёт от BMR×PAL и breast-milk-based оценок).',
    year: 2001,
    verifiedAt: VERIFIED_ON,
    verificationNote:
      'Онлайн-сверка первоисточника в среде аудита невозможна (fao.org за Cloudflare). Значение помечено как требующее контрольной сверки; в UI снабжено предупреждением.',
    ageRange: '1–2 года',
    requires: ['вес (кг)'],
    formula: 'TEE ≈ 80 × W (ккал/сут)',
    units: 'ккал/сут; W — кг',
    limitations:
      'Сильно усреднённая оценка с широким индивидуальным разбросом. Питание детей 1–2 лет (переход от грудного молока/смеси) требует индивидуального контроля педиатра. В приложении статус «Требуется подтверждение специалиста».',
    expertReview: 'none',
  },
  {
    id: 'mifflin-1990',
    name: 'Уравнение Mifflin–St Jeor для оценки BMR взрослых',
    organization: 'Mifflin MD, St Jeor ST, Hill LA, Scott BJ, Daugherty SA, Koh YO (1990)',
    primarySource:
      'Am J Clin Nutr. 1990;51(2):241–247. PMID 2305711. Библиография независимо сверена (Wikipedia «Basal metabolic rate»).',
    year: 1990,
    verifiedAt: VERIFIED_ON,
    verificationNote:
      'Библиографическая запись подтверждена независимым источником. Формула: мужчины 10·W + 6.25·H − 5·возраст + 5; женщины 10·W + 6.25·H − 5·возраст − 161.',
    ageRange: '19–78 лет (валидация), проект: ≥18',
    requires: ['возраст', 'пол', 'вес (кг)', 'рост (см)'],
    formula:
      'BMR(ккал/сут): муж: 10·W + 6.25·H − 5·age + 5; жен: 10·W + 6.25·H − 5·age − 161.',
    units: 'ккал/сут; W — кг; H — см',
    limitations:
      'Ошибка предсказания ±10%. Валидирована на 498 здоровых взрослых в США. Не валидирована для беременных, лактирующих, пожилых >78 и клинических пациентов. EFSA 2013 использует Schofield для взрослых; расхождение оценок обычно в пределах ±10%.',
    expertReview: 'none',
  },
  {
    id: 'efsa-2013-pal',
    name: 'PAL-якоря физической активности (1.4 / 1.6 / 1.8)',
    organization: 'EFSA Panel on Dietetic Products, Nutrition and Allergies (NDA)',
    primarySource: 'EFSA Journal 2013;11(1):3005 — Scientific Opinion on Dietary Reference Values for energy.',
    year: 2013,
    verifiedAt: VERIFIED_ON,
    verificationNote:
      'Онлайн-сверка в среде аудита невозможна (Wiley за Cloudflare). Используются широко цитируемые PAL-категории EFSA: 1.4 (малоподвижный), 1.6 (умеренный, default EFSA), 1.8 (высокий); диапазон детей 1.4–1.9. Помечено для контрольной сверки.',
    ageRange: '≥1 год (проект: якоря 1.4–1.8)',
    requires: ['субъективная оценка активности'],
    formula: 'TEE = BMR × PAL',
    units: 'безразмерный коэффициент',
    limitations:
      'PAL — популяционные категории; индивидуальные различия ±15% и более. Выбор пользователем субъективен. Приложение показывает использованный PAL явно (не подставляет скрытые коэффициенты). Старые значения 1.2/1.375/1.55/1.725 (классические TDEE-множители) при чтении данных приводятся к ближайшему якорю.',
    expertReview: 'none',
  },
  {
    id: 'efsa-2012-protein',
    name: 'Референсные значения белка (PRI) для детей и взрослых',
    organization: 'EFSA Panel on Dietetic Products, Nutrition and Allergies (NDA)',
    primarySource: 'EFSA Journal 2012;10(2):2557 — Scientific Opinion on Dietary Reference Values for protein.',
    year: 2012,
    verifiedAt: VERIFIED_ON,
    verificationNote:
      'Онлайн-сверка в среде аудита невозможна (Wiley за Cloudflare). PRI по опубликованному резюме: 7–11 мес 1.14 г/кг (не поддерживается в приложении), 1–3 года 0.97 г/кг, 3–18 лет 0.85 г/кг, взрослые 0.83 г/кг. Помечено для контрольной сверки.',
    ageRange: '1–18 лет (дети); ≥18 (взрослые)',
    requires: ['возраст', 'вес (кг)'],
    formula:
      'Дети: 1–2 года: 0.97 г/кг/сут; 3–17 лет: 0.85 г/кг/сут (PRI). Взрослые: PRI 0.83 г/кг/сут (минимум для ~97.5% популяции); проект использует повышенные целевые значения по целям (см. adult-protein-goals).',
    units: 'г белка на кг массы тела в сутки',
    limitations:
      'PRI — популяционное референсное значение, НЕ индивидуальное назначение. При заболеваниях почек, метаболических нарушениях — нормы определяет врач. Верхний безопасный уровень для здоровых взрослых ~2 г/кг/сут (кратковременно).',
    expertReview: 'none',
  },
  {
    id: 'adult-protein-goals',
    name: 'Целевой белок взрослых по целям (поддержка/дефицит/набор)',
    organization: 'Синтез позиционных документов и систематических обзоров',
    primarySource:
      'Дефицит калорий (сохранение тощей массы): систематические обзоры интервенций с повышенным белком (Wycherley TP et al. Am J Clin Nutr. 2014; AJCN 100(2):539–550 и др.), диапазон 1.6–2.0 г/кг. Набор массы: Morton RW et al. Br J Sports Med. 2018;52(6):376–384 (плато эффекта ≈1.6 г/кг).',
    year: 2018,
    verifiedAt: VERIFIED_ON,
    verificationNote:
      'Библиографии обзоров общеизвестны; точная сверка страниц не проводилась. Диапазон согласован с EFSA PRI как нижней границей (0.83).',
    ageRange: '≥18 лет',
    requires: ['цель', 'вес (кг)'],
    formula: 'поддержка: 1.6 г/кг; постепенное снижение: 1.8 г/кг; постепенный набор: 1.6 г/кг.',
    units: 'г/кг/сут',
    limitations:
      'Не применимо при заболеваниях почек и метаболических нарушениях без врача. 1.6 г/кг «поддержки» — верхняя половина безопасного диапазона 1.2–1.6 для активных взрослых (перекрывает потребности здоровых; существенно выше PRI 0.83).',
    expertReview: 'none',
  },
  {
    id: 'efsa-2013-fat',
    name: 'Референсный диапазон общего жира (% энергии)',
    organization: 'EFSA Panel on Dietetic Products, Nutrition and Allergies (NDA)',
    primarySource: 'EFSA Journal 2013;11(1):3005 — DRV for energy (reference intake range for fat).',
    year: 2013,
    verifiedAt: VERIFIED_ON,
    verificationNote:
      'Онлайн-сверка невозможна в среде аудита. Диапазоны по опубликованному резюме: ~1 год ≈40%E; 2–17 лет 25–35%E; взрослые 20–35%E. Помечено для контрольной сверки.',
    ageRange: '≥1 год',
    requires: ['возраст', 'общие ккал'],
    formula:
      'Жиры = ккал × жир%/9. Проект: 1–2 года — 40%E (верх диапазона 30–40%E, WHO/FAO для toddlers); 3–17 лет — 30%E (середина RI 25–35); ≥18 — 30%E (внутри RI 20–35, согласовано с WHO «<30%E»).',
    units: '% общей энергии; граммы = ккал×%/9',
    limitations:
      'Диапазон, а не точка: RI — интервал приемлемого потребления. Использование середины 30%E — проектное соглашение, не медицинская норма. Отдельно нормируются насыщенные (<10%E, WHO).',
    expertReview: 'none',
  },
  {
    id: 'who-2015-free-sugars',
    name: 'Свободные сахара — ограничение <10%E (сильная рекомендация), условно <5%E',
    organization: 'WHO Guideline',
    primarySource: 'WHO Guideline: Sugars intake for adults and children. Geneva: WHO; 2015 (ISBN 9789241549028).',
    year: 2015,
    verifiedAt: VERIFIED_ON,
    verificationNote: 'Документ широко цитируется; цифровое значение <10%E/<5%E общеизвестно.',
    ageRange: 'все возрасты ≥2 лет; детям до 2 лет — минимизация',
    requires: ['—'],
    formula: 'показывается как популяционный ориентир, не рассчитывается индивидуально.',
    units: '% общей энергии',
    limitations: 'Популяционная рекомендация; не является индивидуальным назначением.',
    expertReview: 'none',
  },
  {
    id: 'who-satfat-2018',
    name: 'Насыщенные жиры — ограничение <10%E',
    organization: 'WHO (World Health Organization)',
    primarySource: 'WHO «Healthy diet» (fact sheet, 2018/2020 revision); согласуется с EFSA 2013 (без верхнего RI, но с рекомендацией минимизации).',
    year: 2018,
    verifiedAt: VERIFIED_ON,
    verificationNote: 'Значение общеизвестно; сверка страниц не проводилась.',
    ageRange: '≥2 лет',
    requires: ['—'],
    formula: 'показывается как популяционный ориентир.',
    units: '% общей энергии',
    limitations: 'Популяционная рекомендация.',
    expertReview: 'none',
  },
  {
    id: 'efsa-2010-fibre',
    name: 'Пищевые волокна — достаточное потребление',
    organization: 'EFSA Panel on Dietetic Products, Nutrition and Allergies (NDA)',
    primarySource: 'EFSA Journal 2010;8(3):1462 — DRV for carbohydrates and dietary fibre.',
    year: 2010,
    verifiedAt: VERIFIED_ON,
    verificationNote:
      'Онлайн-сверка невозможна. По опубликованному резюме: взрослые 25 г/сут; дети ≥1 год: 2 г/МДж. Помечено для контрольной сверки.',
    ageRange: '≥1 год',
    requires: ['общие ккал (для перевода в МДж)'],
    formula: 'взрослые: 25 г/сут; дети: 2 г/МДж (МДж = ккал / 239).',
    units: 'г/сут; МДж',
    limitations: 'AI — достаточное потребление (нижняя граница адекватности).',
    expertReview: 'none',
  },
  {
    id: 'nice-ph53',
    name: 'Осторожное управление весом взрослых (постепенное снижение, без экстрим-режимов)',
    organization: 'NICE (National Institute for Health and Care Excellence, UK)',
    primarySource: 'NICE Public Health Guideline PH53 «Weight management: lifestyle services for overweight or obese adults» (2014, обновления до 2016).',
    year: 2014,
    verifiedAt: VERIFIED_ON,
    verificationNote:
      'Ключевой принцип PH53: постепенное снижение (ориентир 0.5–1 кг/нед при клинических программах), отказ от радикальных ограничений как самостоятельного режима.',
    ageRange: '≥18 лет',
    requires: ['цель', 'BMR'],
    formula:
      'Целевое потребление при цели «снижение» = TEE × 0.85 (умеренный дефицит ~15%, безопасный самостоятельный режим; не является Low-Calorie/Very-Low-Calorie диетой, которые требуют медицинского сопровождения).',
    units: 'коэффициент к TEE',
    limitations:
      'Не для беременных/лактирующих, лиц с РПП, диабетом, заболеваниями почек/ЖКТ — этим категориям приложение показывает статус «Требуется подтверждение специалиста». Не является диагностикой ожирения (ИМТ не вычисляется и не интерпретируется).',
    expertReview: 'none',
  },
  {
    id: 'who-growth-2006-2007',
    name: 'Стандарты роста ВОЗ 0–5 лет (2006) и Reference 5–19 лет (2007) — НЕ РЕАЛИЗОВАНЫ',
    organization: 'WHO Multicentre Growth Reference Study / WHO',
    primarySource:
      'WHO Child Growth Standards (2006); WHO Growth Reference data for 5–19 years (2007). z-оценки (WFA, HFA, WFH, BMI-for-age) требуют LMS-таблиц.',
    year: 2007,
    verifiedAt: VERIFIED_ON,
    verificationNote:
      'Реализация z-оценок требует LMS-таблиц; в проекте НЕ реализована. Приложение хранит измерения веса/роста и показывает динамику БЕЗ медицинской интерпретации. Взрослые категории ИМТ к детям не применяются; диагностика нарушений роста не выполняется.',
    ageRange: '0–19 лет (стандарты); в проекте — только хранение измерений',
    requires: ['—'],
    formula: 'не реализовано',
    units: '—',
    limitations:
      'Без LMS-таблиц любая интерпретация была бы ненадёжной. Поэтому приложение сознательно не показывает «норма/не норма» по росту/весу ребёнка.',
    expertReview: 'none',
  },
];

export function methodologyById(id: string): MethodologyEntry | undefined {
  return METHODOLOGY_REGISTRY.find((e) => e.id === id);
}

/* ==================== Возрастная архитектура (ТЗ п.3) ==================== */

export type AgeGroupId =
  | 'infant'      // 0 — расчёт заблокирован
  | 'toddler'     // 1–2
  | 'preschool'   // 3–4
  | 'child'       // 5–9
  | 'early-teen'  // 10–13
  | 'teen'        // 14–17
  | 'adult';      // 18+

export interface AgeGroup {
  id: AgeGroupId;
  label: string;          // человеческая метка (для UI)
  min: number;            // включительно
  max: number;            // включительно
  methodId: string;       // запись реестра (или 'none')
  calcAllowed: boolean;
  /** Что допустимо показывать и когда нужен специалист. */
  note: string;
}

/**
 * Диапазоны НЕ пересекаются и НЕ имеют пробелов: 0; 1–2; 3–4; 5–9; 10–13; 14–17; 18–120.
 * «Технические» названия (2–5, 5–10, 10–14, 14–18 из ТЗ) сопоставлены так, чтобы
 * границы были детерминированы: возраст N принадлежит ровно одной группе.
 */
export const AGE_GROUPS: AgeGroup[] = [
  {
    id: 'infant', label: 'Младенец (до 1 года)', min: 0, max: 0,
    methodId: 'none', calcAllowed: false,
    note: 'Методики приложения не применимы: питание до года (грудное молоко/смесь/прикорм) рассчитывает педиатр. Автоматический расчёт энергетики для этого возраста заблокирован.',
  },
  {
    id: 'toddler', label: '1–2 года', min: 1, max: 2,
    methodId: 'fao-who-unu-toddler', calcAllowed: true,
    note: 'Только грубый ориентир ≈80 ккал/кг (FAO/WHO/UNU). Показывается со статусом «Требуется подтверждение специалиста».',
  },
  {
    id: 'preschool', label: '3–4 года', min: 3, max: 4,
    methodId: 'schofield-1985', calcAllowed: true,
    note: 'Schofield (младшая формула группы 3–10) × PAL. Расчётный ориентир.',
  },
  {
    id: 'child', label: '5–10 лет', min: 5, max: 9,
    methodId: 'schofield-1985', calcAllowed: true,
    note: 'Schofield (младшая формула) × PAL. Расчётный ориентир.',
  },
  {
    id: 'early-teen', label: '10–14 лет', min: 10, max: 13,
    methodId: 'schofield-1985', calcAllowed: true,
    note: 'Граница формул Schofield: в 10 лет включительно — младшая формула; с 11 лет — старшая (конвенция проекта, т.к. диапазоны первоисточника 3–10 и 10–18 перекрываются).',
  },
  {
    id: 'teen', label: '14–18 лет', min: 14, max: 17,
    methodId: 'schofield-1985', calcAllowed: true,
    note: 'Schofield (старшая формула) × PAL. Расчётный ориентир. Цели похудения/набора не назначаются.',
  },
  {
    id: 'adult', label: '18+ лет', min: 18, max: 120,
    methodId: 'mifflin-1990', calcAllowed: true,
    note: 'Mifflin–St Jeor × PAL; цели доступны (умеренные коэффициенты). Для беременных/лактирующих/с заболеваниями — статус «Требуется подтверждение специалиста».',
  },
];

export function ageGroupOf(age: number): AgeGroup {
  const a = Number.isFinite(age) ? Math.floor(age) : 0;
  return AGE_GROUPS.find((g) => a >= g.min && a <= g.max) ?? AGE_GROUPS[0];
}

/* ==================== PAL-якоря (EFSA 2013) ==================== */

export const PAL_ANCHORS = [1.4, 1.6, 1.8] as const;

/** Любое введённое значение активности приводится к ближайшему EFSA-якорю (устраняет ложную точность). */
export function activityAnchor(v: number): number {
  const n = Number.isFinite(v) ? v : 1.6;
  if (n <= 1.5) return 1.4;
  if (n <= 1.7) return 1.6;
  return 1.8;
}

/* ==================== Статусы достоверности (ТЗ п.8) ==================== */

export type ReliabilityStatus =
  | 'estimate'         // «Расчётный ориентир»
  | 'insufficient'     // «Недостаточно данных»
  | 'not-applicable'   // «Методика не применима к этому возрасту»
  | 'needs-specialist'; // «Требуется подтверждение специалиста»

export const RELIABILITY_LABELS: Record<ReliabilityStatus, string> = {
  estimate: 'Расчётный ориентир',
  insufficient: 'Недостаточно данных',
  'not-applicable': 'Методика не применима к этому возрасту',
  'needs-specialist': 'Требуется подтверждение специалиста',
};

export interface ReliabilityInfo {
  status: ReliabilityStatus;
  label: string;
  explanation: string;
  /** Подробности для взрослого пользователя: методика, источник, ограничения. */
  details: string[];
}

const SPECIAL_STATE_TEXT: Record<string, string> = {
  pregnancy:
    'Общая методика не учитывает беременность (дополнительная энергия по триместрам — FAO/WHO/UNU 2004 / EFSA 2013 — в приложении НЕ реализована). Индивидуальные нормы определите с врачом.',
  lactation:
    'Общая методика не учитывает лактацию (дополнительно ≈500 ккал/сут по FAO/WHO/UNU 2004 — в приложении НЕ реализовано). Индивидуальные нормы определите с врачом.',
  'chronic-disease':
    'При хронических заболеваниях (почки, ЖКТ, диабет и др.) индивидуальные нормы отличаются от популяционных. Приложение не формирует лечебные диеты — рацион согласуйте со специалистом.',
};

/** Статус достоверности расчёта для конкретного человека. Читает RAW-значения (до safeNum). */
export function kcalReliability(m: Member): ReliabilityInfo {
  const rawAge = Number((m as any)?.age);
  const rawW = Number((m as any)?.weight);
  const rawH = Number((m as any)?.height);
  const child = Number.isFinite(rawAge) && rawAge < 18;

  // 1. Младенцы: методика не применима
  if (!Number.isFinite(rawAge) || rawAge < 1) {
    const g = ageGroupOf(0);
    return {
      status: 'not-applicable', label: RELIABILITY_LABELS['not-applicable'],
      explanation: g.note, details: ['Реестр: возрастная группа «Младенец» — расчёт заблокирован.'],
    };
  }
  // 2. Недостаточно данных (вес/рост невалидны в исходных данных)
  if (!Number.isFinite(rawW) || !Number.isFinite(rawH)) {
    return {
      status: 'insufficient', label: RELIABILITY_LABELS.insufficient,
      explanation: 'Вес или рост не заданы/некорректны. Откройте «Данные» и введите реальные значения — показывать вычисленную цифру на неполных данных было бы недостоверным.',
      details: ['Проверьте вес (кг) и рост (см) в профиле.'],
    };
  }
  // 3. Особые состояния взрослого → специалист
  if (!child && m.specialState && m.specialState !== 'none') {
    return {
      status: 'needs-specialist', label: RELIABILITY_LABELS['needs-specialist'],
      explanation: SPECIAL_STATE_TEXT[m.specialState] ?? SPECIAL_STATE_TEXT['chronic-disease'],
      details: [
        'Показанное число — расчёт по общей методике для здорового взрослого, а не индивидуальная норма.',
        `Методика: ${kcalMethodShort(m)}`,
      ],
    };
  }
  // 4. Дети 1–2 лет → специалист
  if (rawAge < 3) {
    return {
      status: 'needs-specialist', label: RELIABILITY_LABELS['needs-specialist'],
      explanation:
        'Для 1–2 лет показан только грубый ориентир ≈80 ккал/кг (FAO/WHO/UNU). Питание этого возраста зависит от характера вскармливания и требует контроля педиатра.',
      details: [
        'Реестр: fao-who-unu-toddler (FAO/WHO/UNU 2001/2004).',
        'Ограничения: широкая неопределённость; не является индивидуальным назначением.',
      ],
    };
  }
  // 5. Обычные дети и взрослые → расчётный ориентир
  const group = ageGroupOf(rawAge);
  const det: string[] = [
    `Возрастная группа: ${group.label}. ${group.note}`,
    `Методика: ${kcalMethodShort(m)}`,
  ];
  if (child) {
    det.push('Ограничения: уравнения Schofield имеют SEE 67–111 ккал/сут; результат — популяционная оценка, не индивидуальное назначение.');
    det.push('Цели похудения/набора детям не назначаются (безопасность, см. NICE/педиатрические принципы).');
    det.push('Рост и вес хранятся без медицинской интерпретации: стандарты ВОЗ 0–5 (2006) и 5–19 (2007) в приложении не реализованы — оценку развития даёт педиатр.');
  } else {
    det.push('Ограничения: Mifflin–St Jeor ±10%; PAL — субъективная категория (индивидуальный разброс ±15%).');
    det.push('Это расчётный ориентир потребления (BMR × PAL, при цели — умеренный коэффициент), а не основной обмен и не медицинское назначение.');
  }
  return { status: 'estimate', label: RELIABILITY_LABELS.estimate, explanation: 'Оценка по опубликованной методике с доступными параметрами.', details: det };
}

/** Короткое имя методики (для UI-строк). Полные данные — в реестре. */
export function kcalMethodShort(m: Member): string {
  const rawAge = Number((m as any)?.age);
  const pal = activityAnchor(Number((m as any)?.activity));
  if (!Number.isFinite(rawAge) || rawAge < 1) return '—';
  if (rawAge < 3) return 'FAO/WHO/UNU ≈80 ккал/кг';
  if (rawAge < 18) {
    const junior = rawAge <= 10;
    return `Schofield ${junior ? '(3–10)' : '(10–18)'} × PAL ${pal} (EFSA 2013)`;
  }
  return `Mifflin–St Jeor × PAL ${pal} (EFSA 2013)`;
}

/* ==================== Популяционные ориентиры (класс Б) ==================== */

/** Ориентиры для отображения взрослым: клетчатка, свободные сахара, насыщенные жиры. */
export function populationMacroGuides(m: Member, kcal: number) {
  const rawAge = Number((m as any)?.age);
  const child = Number.isFinite(rawAge) && rawAge < 18;
  const mj = Math.max(1, kcal) / 239;
  const fibre = child ? Math.round(2 * mj) : 25; // EFSA 2010: дети 2 г/МДж; взрослые 25 г
  return {
    fibre,
    freeSugarsPctE: 10,  // WHO 2015 (сильная рекомендация)
    satFatPctE: 10,      // WHO 2018
    rawAge,
    child,
  };
}
