import {
  PRODUCTS, ALLERGEN_CATALOG, DERIVED_ALLERGENS, DISLIKE_TAGS, ALLERGY_TAGS, KNOWN_CATEGORY_TAGS,
} from '../data/products';

/**
 * Сопоставление пользовательских названий ограничений со справочником СЫТО (P0).
 *
 * Пользователь вводит название произвольным текстом («Молоко», «  ОРЕХИ  », «креветки»).
 * Без сопоставления такой тег не совпадает ни с одним тегом продуктов или рецепта,
 * и система ошибочно считает каждое блюдо «verified-free» — то есть безопасным,
 * хотя состав по этому аллергену просто НЕ ПРОВЕРЕН (25 из 62 продуктов демо-каталога
 * вообще не имеют тегов). Поэтому:
 *
 *  1. Ввод нормализуется (регистр, пробелы, ё→е) и сопоставляется со словарём:
 *     теги продуктов → синонимы, подтверждённые каталогом → названия продуктов.
 *  2. Нераспознанные теги сохраняются как есть (совместимость со старыми данными),
 *     но помечаются «не в справочнике» — пользователь видит явное состояние.
 *  3. Отсутствие совпадения НЕ считается доказательством безопасности:
 *     recipeAllergenStatus и hardConflictForProduct возвращают 'unknown'
 *     для нераспознанных тегов, а жёсткие ограничения блокируют 'unknown'.
 */

/** Нормализация: нижний регистр, ё→е, схлопывание пробелов, трим. */
export function normalizeTag(raw: string): string {
  return raw.toLowerCase().replace(/ё/g, 'е').replace(/\s+/g, ' ').trim();
}

/**
 * Однокоренные формы: «бананы»→«банан», «яблоки»→«яблок», «яйца»→«яйц».
 * Суффиксы ы/и/о/а/й — множественное число и средний род. Суффикс «е» НЕ трогаем:
 * иначе «печенье» стеммится в «печень» и ложьно совпадает с другим продуктом.
 */
function stemVariants(s: string): string[] {
  const out: string[] = [s];
  const stripped = s.replace(/(ы|и|о|а|й)$/, '');
  if (stripped.length >= 4 && stripped !== s) out.push(stripped);
  return out;
}

/**
 * Синонимы и разговорные названия → канонический тег справочника.
 * Каждое соответствие подтверждается каталогом: цель синонима обязана быть
 * тегом продуктов, аллерген-каталога, DISLIKE_TAGS или ключом DERIVED_ALLERGENS
 * (проверяется тестом catalog-integrity / restrictions-matching).
 */
const TAG_SYNONYMS: Record<string, string> = {
  // яйца
  'яйцо': 'яйца',
  'куриное яйцо': 'яйца',
  'куриные яйца': 'яйца',
  // молочное
  'молоко': 'молочное',
  'молочка': 'молочное',
  'молочные продукты': 'молочное',
  // творог
  'творожок': 'творог',
  // глютен
  'пшеница': 'глютен',
  'мука': 'глютен',
  'хлеб': 'глютен',
  'клейковина': 'глютен',
  // орехи
  'орех': 'орехи',
  'грецкий орех': 'орехи',
  'грецкие орехи': 'орехи',
  // фундук — ТОЧНОЕ название разновидности орехов: прямо назван в подсказке
  // каталога аллергенов («Орехи: Фундук, грецкий, миндаль и др.»). Не широкое
  // обобщение, а подтверждённый справочником синоним (P0.1 легаси-совместимость).
  'фундук': 'орехи',
  'лесной орех': 'орехи',
  'миндаль': 'орехи',
  'кешью': 'орехи',
  'фисташки': 'орехи',
  // цитрус
  'лимон': 'цитрус',
  'апельсин': 'цитрус',
  'мандарины': 'цитрус',
  'цитрусовые': 'цитрус',
  // ракообразные / моллюски
  'креветки': 'ракообразные',
  'крабы': 'ракообразные',
  'мидии': 'моллюски',
  'устрицы': 'моллюски',
  'кальмары': 'моллюски',
  // соя
  'соевый соус': 'соя',
  'тофу': 'соя',
  // формы множественного числа тегов-предпочтений
  'кабачки': 'кабачок',
  'гриб': 'грибы',
  'шампиньоны': 'грибы',
  'вешенки': 'грибы',
  // бобовые (продукты каталога помечены тегом «бобовые»)
  'фасоль': 'бобовые',
  'горох': 'бобовые',
  'чечевица': 'бобовые',
  'нут': 'бобовые',
  // прочие
  'лук репчатый': 'лук',
};

/* Замечание о легаси-тегах вне словаря (например, «кинза»):
 * они сохраняются и отображаются, но статус блюд по ним — 'unknown'
 * (жёсткие ограничения блокируют). Это P0-мандат: отсутствие совпадения —
 * НЕ доказательство отсутствия аллергена.
 *
 * P0.1 исключение: «свинина»/«баранина» — известные категории без товаров
 * в демо-каталоге (KNOWN_CATEGORY_TAGS). Все 62 состава проверены, этих мяс
 * в них нет → честный статус блюд 'verified-free', а не 'unknown': старое
 * сохранённое ограничение «свинина (религиозное)» больше не выметает меню.
 * При появлении реального товара с этим тегом блокировка возобновится. */

/** Слой 1: теги справочника (теги/id продуктов, каталог аллергенов, производные, dislikes). */
let TAG_VOCAB: Map<string, string> | null = null;

function tagVocab(): Map<string, string> {
  if (TAG_VOCAB) return TAG_VOCAB;
  const map = new Map<string, string>();
  const add = (tag: string) => {
    const n = normalizeTag(tag);
    if (n && !map.has(n)) map.set(n, tag);
    // однокоренные формы тегов: «кабачки» найдут «кабачок», «яйцо» найдёт «яйца»
    for (const v of stemVariants(n)) if (!map.has(v)) map.set(v, tag);
  };
  for (const p of PRODUCTS) {
    p.tags.forEach(add);
    p.mayContain?.forEach(add);
    add(p.id); // id продукта тоже участвует в recipeTagSetFor — ограничение по конкретному продукту
  }
  Object.keys(DERIVED_ALLERGENS).forEach(add);
  ALLERGEN_CATALOG.forEach((a) => add(a.tag));
  DISLIKE_TAGS.forEach(add);
  ALLERGY_TAGS.forEach(add);
  KNOWN_CATEGORY_TAGS.forEach(add); // P0.1: известные категории без товаров в демо-каталоге
  TAG_VOCAB = map;
  return map;
}

/**
 * Слой 2 (проверяется ПОСЛЕ тегов и синонимов): названия продуктов → id.
 * Слово из названия добавляется только если оно однозначно (не встречается
 * в других названиях): «масло» есть в двух продуктах — не добавляем.
 */
let NAME_VOCAB: Map<string, string> | null = null;

function productNameKeys(p: { name: string }): string[] {
  const base = p.name.split('(')[0].replace(/[\d,.\s%-]+$/, '').trim();
  const n = normalizeTag(base);
  const keys = n ? stemVariants(n) : [];
  const first = n.split(' ')[0];
  if (first && first !== n) keys.push(...stemVariants(first));
  return keys;
}

function nameVocab(): Map<string, string> {
  if (NAME_VOCAB) return NAME_VOCAB;
  const map = new Map<string, string>();
  // считаем частоты слов, чтобы пропускать неоднозначные («масло» оливковое и сливочное)
  const freq = new Map<string, number>();
  for (const p of PRODUCTS) for (const k of productNameKeys(p)) freq.set(k, (freq.get(k) ?? 0) + 1);
  for (const p of PRODUCTS) {
    for (const k of productNameKeys(p)) {
      if (freq.get(k) === 1 && !map.has(k)) map.set(k, p.id);
    }
  }
  NAME_VOCAB = map;
  return map;
}

export interface ResolvedTag {
  /** Тег для сохранения: канонический тег справочника, id продукта или исходный текст. */
  tag: string;
  /** true — совпадение со справочником подтверждено. */
  matched: boolean;
}

/**
 * Резолв пользовательского ввода в тег справочника.
 * Порядок: точный тег/id → синоним → однокоренная форма тега → название
 * продукта (точное → однокоренное). Теги и синонимы приоритетнее имён:
 * «молоко» — синоним категории «молочное», а не только продукта milk.
 * Без совпадения возвращает исходный текст с matched: false — решение
 * о сохранении за UI.
 */
export function resolveRestrictionTag(raw: string): ResolvedTag {
  const n = normalizeTag(raw);
  if (!n) return { tag: raw, matched: false };
  const tags = tagVocab();
  const direct = tags.get(n);
  if (direct) return { tag: direct, matched: true };
  const syn = TAG_SYNONYMS[n];
  if (syn) return { tag: syn, matched: true };
  // однокоренные формы тегов: «яблоко» найдёт «яйц» ← от тега «яйца»
  for (const v of stemVariants(n)) {
    const hit = tags.get(v);
    if (hit) return { tag: hit, matched: true };
  }
  // названия продуктов (после тегов и синонимов)
  const names = nameVocab();
  const byName = names.get(n);
  if (byName) return { tag: byName, matched: true };
  for (const v of stemVariants(n)) {
    const hit = names.get(v);
    if (hit) return { tag: hit, matched: true };
  }
  return { tag: raw.trim(), matched: false };
}

/**
 * Известен ли тег справочнику (тег/id продукта/каталог аллергенов/синоним).
 * Теги вне словаря НЕ позволяют проверить состав — статус таких блюд 'unknown'.
 */
export function isKnownRestrictionTag(tag: string): boolean {
  const n = normalizeTag(tag);
  if (!n) return false;
  return tagVocab().has(n) || !!TAG_SYNONYMS[n];
}

/**
 * P0.1: канонический тег ограничения. Синоним/однокоренная форма/название
 * продукта → канон справочника («фундук» → «орехи»); нераспознанный текст
 * возвращается как есть — статус по нему по-прежнему 'unknown' (защита P0).
 * Используется во всех проверках аллергенов, чтобы сохранённый старыми
 * версиями тег давал тот же результат, что и его канонический эквивалент.
 */
export function canonicalRestrictionTag(tag: string): string {
  const r = resolveRestrictionTag(tag);
  return r.matched ? r.tag : tag;
}

/** Все канонические цели синонимов (для теста целостности словаря). */
export function synonymTargets(): string[] {
  return [...new Set(Object.values(TAG_SYNONYMS))];
}
