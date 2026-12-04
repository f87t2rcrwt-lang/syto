import { STORES, priceFor, regionById } from './products';

/**
 * ==================== ПРИВЯЗКА ДАННЫХ ПРОДУКТОВЫХ СЕТЕЙ ====================
 *
 * Единая точка получения офферов сетей (Пятёрочка, Магнит, Перекрёсток,
 * Лента, ВкусВилл, фермерский рынок) для позиции корзины.
 *
 * Модель оффера — как у агрегаторов (Едадил): { сеть, цена, старая цена,
 * скидка %, промо-метка, наличие, программа лояльности }.
 *
 * v1 (сейчас): демо-фид. Цены детерминированы по (продукт + сеть + номер
 * недели): внутри недели фид стабилен, в четверг (как промо-каталоги сетей)
 * обновляется. Это имитирует еженедельный промо-фид партнёра.
 *
 * v2 (когда появятся партнёрские фиды): подключается новый провайдер
 * (Едадил-агрегатор / B2B API сети / ОФД-чеки) — UI не меняется, т.к.
 * экран читает только chainOffersFor()/bestOffer().
 */

export type OfferAvailability = 'in_stock' | 'low' | 'out';

export interface ChainOffer {
  chainId: string;
  /** Цена позиции в этой сети (₽, для граммовки позиции корзины). */
  price: number;
  /** Цена до скидки (если действует промо). */
  oldPrice?: number;
  discountPct?: number;
  /** Промо-метка сети: «Жёлтый ценник», «Цена недели», «По карте»… */
  promo?: string;
  availability: OfferAvailability;
  /** Программа лояльности сети (может дать ещё выгоду). */
  loyalty?: string;
}

export interface ChainMeta {
  id: string;
  name: string;
  emoji: string;
  color: string;          // фирменная плашка сети (как ценник)
  loyalty?: string;       // «X5 Клуб», «Магнит Пэй»…
  /** Справедливая пометка источника данных. */
  demo: boolean;
}

/** Метаданные сетей + фирменные цвета ценников (для бейджей в UI). */
export const CHAINS: ChainMeta[] = [
  { id: 'pyater', name: 'Пятёрочка', emoji: '⭐', color: '#FF3B30', loyalty: 'X5 Клуб', demo: true },
  { id: 'magnit', name: 'Магнит', emoji: '🧲', color: '#00A94F', loyalty: 'Магнит Пэй', demo: true },
  { id: 'lenta', name: 'Лента', emoji: '🛒', color: '#2B6CB0', loyalty: 'Лента+', demo: true },
  { id: 'perek', name: 'Перекрёсток', emoji: '✳️', color: '#00A96C', loyalty: 'Клуб Перекрёстка', demo: true },
  { id: 'vill', name: 'ВкусВилл', emoji: '🌿', color: '#24BD3C', loyalty: 'ВкусВилл-клуб', demo: true },
  { id: 'market', name: 'Фермерский рынок', emoji: '🧺', color: '#FF961B', demo: true },
];

export function chainById(id: string): ChainMeta | undefined {
  return CHAINS.find((c) => c.id === id);
}

/* ---------- Детерминированный генератор (канонический FNV-1a, как в products.ts) ---------- */

function hash(s: string): number {
  let h = 2166136261;
  for (let i = 0; i < s.length; i++) {
    h ^= s.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return (h >>> 0) / 4294967296;
}

/** ISO-номер недели — «фид» меняется раз в неделю (четверг — день промо у сетей). */
export function weekNumber(now: Date = new Date()): number {
  const d = new Date(Date.UTC(now.getFullYear(), now.getMonth(), now.getDate()));
  const day = d.getUTCDay() || 7;
  d.setUTCDate(d.getUTCDate() + 4 - day);
  const yearStart = new Date(Date.UTC(d.getUTCFullYear(), 0, 1));
  return Math.ceil(((d.getTime() - yearStart.getTime()) / 86400000 + 1) / 7);
}

const PROMO_LABELS = ['Жёлтый ценник', 'Цена недели', 'По карте клуба', 'Суперцена', '−% на фреш'];

/** Офферы всех сетей по позиции корзины. Детерминировано внутри недели. */
export function chainOffersFor(
  productId: string,
  grams: number,
  regionId?: string,
  now: Date = new Date(),
): ChainOffer[] {
  const regionFactor = regionId ? (regionById(regionId)?.priceFactor ?? 1) : 1;
  const week = weekNumber(now);
  const offers: ChainOffer[] = STORES.map((s) => {
    const base = Math.round((priceFor(productId, s.id) * regionFactor * grams) / 1000);
    const h = hash(productId + ':' + s.id + ':' + week);
    // Промо: у ~32% связок «товар+сеть» действует скидка 10–35%
    const hasPromo = h < 0.32;
    const discountPct = hasPromo ? 10 + Math.round(hash(productId + s.id + 'd' + week) * 25) : undefined;
    const price = hasPromo ? Math.round(base * (1 - discountPct! / 100)) : base;
    const oldPrice = hasPromo ? base : undefined;
    const promo = hasPromo
      ? PROMO_LABELS[Math.floor(hash(productId + s.id + 'p' + week) * PROMO_LABELS.length)]
      : undefined;
    // Наличие: 94% в наличии, 4% «мало», 2% «нет» (каждую неделю пересобирается)
    const ah = hash(productId + s.id + 'a' + week);
    const availability: OfferAvailability = ah < 0.02 ? 'out' : ah < 0.06 ? 'low' : 'in_stock';
    const meta = CHAINS.find((c) => c.id === s.id);
    return {
      chainId: s.id,
      price,
      oldPrice,
      discountPct,
      promo,
      availability,
      loyalty: meta?.loyalty,
    };
  });
  return offers.sort((a, b) => a.price - b.price);
}

/** Лучший доступный оффер (не «нет в наличии»). */
export function bestOffer(offers: ChainOffer[]): ChainOffer | undefined {
  return offers.find((o) => o.availability !== 'out');
}

export interface ChainTotalsRow {
  chainId: string;
  /** Сумма корзины в этой сети (₽) — недоступные позиции считаются по цене сети, помечаются отдельно. */
  total: number;
  /** Сколько позиций «нет в наличии» в этой сети. */
  outCount: number;
  /** Суммарная скидка недели vs цены без промо (₽). */
  promoSaving: number;
}

/** Итоги по корзине в каждой сети: где дешевле, где промо-экономия больше. */
export function chainTotals(
  items: { productId: string; grams: number }[],
  regionId?: string,
  now: Date = new Date(),
): ChainTotalsRow[] {
  const rows = new Map<string, ChainTotalsRow>();
  for (const it of items) {
    for (const o of chainOffersFor(it.productId, it.grams, regionId, now)) {
      const row = rows.get(o.chainId) ?? { chainId: o.chainId, total: 0, outCount: 0, promoSaving: 0 };
      row.total += o.price;
      if (o.availability === 'out') row.outCount += 1;
      if (o.oldPrice) row.promoSaving += o.oldPrice - o.price;
      rows.set(o.chainId, row);
    }
  }
  return [...rows.values()].sort((a, b) => a.total - b.total);
}

/** Публичная метка источника данных — честно показываем в UI. */
export const OFFERS_META = {
  source: 'demo-weekly-feed' as const,
  sourceLabel: 'демо-фид · обновляется еженедельно',
  note: 'Реальные API сетей не подключены (цены сетей закрыты). Архитектура готова: агрегатор/фид партнёра подставляется без изменения UI.',
};
