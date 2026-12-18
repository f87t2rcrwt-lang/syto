import { NextResponse, type NextRequest } from 'next/server';
import { PRODUCTS } from '@/syto/data/products';
import { chainOffersFor, OFFERS_META, weekNumber } from '@/syto/data/chains';

/**
 * ПРИВЯЗКА ДАННЫХ ПРОДУКТОВЫХ СЕТЕЙ — публичный эндпоинт офферов.
 *
 * GET /api/market/offers?region=moscow&ids=milk,eggs&grams=1000,550
 *
 * ids/grams — списки через запятую (граммовки выравниваются по ids;
 *   для id без граммовки считается базовая 1000 г/мл).
 * Без ids — офферы по всему каталогу (используется для витрины «скидки недели»).
 *
 * Источник: демо-еженедельный фид (детерминированный) — см. data/chains.ts.
 * Когда появится партнёрский фид/агрегатор (Едадил-модель), заменяется
 * провайдер данных, форма ответа сохраняется — UI не меняется.
 */

const CACHE = new Map<string, { body: unknown; at: number }>();
const TTL_MS = 5 * 60 * 1000;
const MAX_IDS = 120;

function parseList(raw: string | null): string[] {
  if (!raw) return [];
  return raw.split(',').map((s) => s.trim()).filter(Boolean);
}

export async function GET(req: NextRequest) {
  const sp = req.nextUrl.searchParams;
  const region = sp.get('region')?.trim() || 'moscow';
  const ids = parseList(sp.get('ids')).slice(0, MAX_IDS);
  const gramsRaw = parseList(sp.get('grams')).map((g) => {
    const n = Number(g);
    return Number.isFinite(n) && n > 0 ? n : 1000;
  });

  // P1.2: неизвестные productId (повреждённые данные корзины) не должны ронять
  // эндпоинт — для них возвращается пустой список офферов
  const knownIds = new Set(PRODUCTS.map((p) => p.id));
  const resolved: { productId: string; grams: number }[] = (ids.length ? ids : PRODUCTS.map((p) => p.id))
    .filter((id) => knownIds.has(id))
    .map((id, i) => ({ productId: id, grams: gramsRaw[i] ?? 1000 }));

  const week = weekNumber();
  const cacheKey = `${region}|${week}|${resolved.map((r) => `${r.productId}:${r.grams}`).join(',')}`;
  const cached = CACHE.get(cacheKey);
  if (cached && Date.now() - cached.at < TTL_MS) {
    return NextResponse.json(cached.body);
  }

  const offers: Record<string, unknown[]> = {};
  for (const { productId, grams } of resolved) {
    offers[productId] = chainOffersFor(productId, grams, region);
  }

  const body = {
    meta: OFFERS_META,
    region,
    week,
    generatedAt: new Date().toISOString(),
    offers,
  };

  // Ограниченный кэш (локальная память, без внешних зависимостей)
  if (CACHE.size > 200) CACHE.clear();
  CACHE.set(cacheKey, { body, at: Date.now() });
  return NextResponse.json(body);
}
