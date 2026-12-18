import { useEffect, useMemo, useState } from 'react';
import { Sheet, Segmented, Empty, useToast } from '../components/ui';
import Tilt from '../components/Tilt';
import ProdGlyph from '../components/ProdGlyph';
import Avatar from '../components/Avatar';
import FridgeCard from '../components/FridgeCard';
import { useStore } from '../state/store';
import {
  PRODUCTS, STORES, cartTotal, deliveryFor, itemCost, POINTS_RATE, POINTS_SPEND_CAP,
  REGIONS, regionById, storesInRegion, searchCities,
  type CitySearchRow,
} from '../data/products';
import {
  chainOffersFor, chainTotals, bestOffer, chainById, OFFERS_META,
  type ChainOffer,
} from '../data/chains';
import {
  fmtRub, cartSafetyAudit, buildWeek, cartPerMember, activeCartItems,
  applyFridgeToCart, fridgeAvailableForCart, DAYS,
} from '../lib/nutrition';
import { cartUsage, packsNeeded, safeItemCost, hasPriceData } from '../lib/shoppingCart';
import { buildShoppingListText, downloadTextFile } from '../lib/shoppingList';
import type { Order, DeliveryStep } from '../lib/types';

/* ==================== Выбор города: красивый поиск ==================== */

function RegionSheet({
  open, currentId, onClose, onPick,
}: {
  open: boolean;
  currentId: string;
  onClose: () => void;
  onPick: (row: CitySearchRow) => void;
}) {
  const [query, setQuery] = useState('');
  const rows = useMemo(() => searchCities(query), [query]);
  const qNorm = query.trim();
  // «Добавить город» показываем только когда ни один известный город
  // не начинается с запроса (иначе «казан» породит дубль рядом с «Казанью»)
  const canAddCustom =
    qNorm.length >= 2 &&
    !rows.some((r) => r.name.toLowerCase().startsWith(qNorm.toLowerCase()));
  // Пользовательский город в дружелюбном виде: id хранит имя с заглавной буквы,
  // поэтому карточка региона и тосты показывают «Можайск», а не «можайск»
  const customName = qNorm.charAt(0).toUpperCase() + qNorm.slice(1);

  return (
    <Sheet open={open} onClose={onClose} title="Ваш город" tall>
      <div className="city-search">
        <span className="city-search-icon">🔍</span>
        <input
          type="search"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          placeholder="Начните писать: Сочи, Казань…"
          aria-label="Поиск города"
          autoFocus
        />
        {query && (
          <button className="city-search-clear" onClick={() => setQuery('')} aria-label="Очистить поиск">✕</button>
        )}
      </div>

      {!qNorm && (
        <p className="hint" style={{ margin: '10px 0 6px' }}>
          Города с 🛍 — магазины уже подключены. Любой другой город можно добавить — корзина посчитается по универсальным ценам.
        </p>
      )}

      <div className="city-list">
        {rows.map((row) => (
          <button
            key={row.id}
            className={'city-row' + (row.id === currentId ? ' city-current' : '')}
            onClick={() => onPick(row)}
          >
            <span className="city-dot" aria-hidden>📍</span>
            <span className="city-name">{row.name}</span>
            {row.supported && <i className="city-badge">🛍 магазины</i>}
            {row.id === currentId && <span className="city-check" aria-label="Текущий город">✓</span>}
          </button>
        ))}
        {rows.length === 0 && !canAddCustom && (
          <p className="hint" style={{ padding: '14px 4px' }}>Ничего не нашлось. Напишите название полностью — и добавьте город вручную.</p>
        )}
        {canAddCustom && (
          <button
            className="city-row city-add"
            onClick={() => onPick({ name: customName, supported: false, id: 'custom:' + customName })}
          >
            <span className="city-dot" aria-hidden>➕</span>
            <span className="city-name">Добавить «{customName}»</span>
            <i className="city-badge city-badge-soft">универсальные цены</i>
          </button>
        )}
      </div>
    </Sheet>
  );
}

/* ==================== Маркет ==================== */

export default function Market({ go }: { go: (tab: string) => void }) {
  const { state, dispatch } = useStore();
  const toast = useToast();
  const [slot, setSlot] = useState<string | null>(null);
  const [checkoutOpen, setCheckoutOpen] = useState(false);
  const [regionOpen, setRegionOpen] = useState(false);
  const [method, setMethod] = useState<'sbp' | 'card' | 'balance'>('sbp');
  const [usePoints, setUsePoints] = useState(false);
  const [success, setSuccess] = useState<Order | null>(null);
  // Офферы сетей: грузим с сервера (/api/market/offers) — привязка данных магазинов;
  // пока грузится или при ошибке — тот же фид считается локально (детерминированный)
  const [apiOffers, setApiOffers] = useState<Record<string, ChainOffer[]> | null>(null);
  const [priceForId, setPriceForId] = useState<string | null>(null);

  const cart = state.cart;
  const region = useMemo(() => regionById(state.regionId) ?? REGIONS[0], [state.regionId]);
  const regionStores = useMemo(() => storesInRegion(region.id), [region.id]);
  const store = useMemo(
    () => regionStores.find((s) => s.id === state.storeId) ?? regionStores[0] ?? STORES[0],
    [regionStores, state.storeId],
  );

  // «Есть дома»: эти товары остаются в списке (чек-лист остатков), но не покупаются
  // + Холодильник: реальные остатки вычитаются из активной корзины по граммовкам
  const activeAfterPantry = useMemo(() => activeCartItems(cart, state.pantry), [cart, state.pantry]);
  const active = useMemo(() => applyFridgeToCart(activeAfterPantry, state.fridge), [activeAfterPantry, state.fridge]);
  // Какие продукты в корзине есть в холодильнике (для подсветки в карточках)
  const fridgeAvailable = useMemo(() => fridgeAvailableForCart(cart, state.fridge), [cart, state.fridge]);
  const [exportOpen, setExportOpen] = useState(false);

  // Неделя и РАЗБИВКА корзины по людям: одна корзина «в целом»,
  // но каждый продукт посчитан из личного меню каждого участника
  const week = useMemo(
    () => buildWeek(state.members, state.weekSeed, state.swaps, state.planMode),
    [state.members, state.weekSeed, state.swaps, state.planMode],
  );
  const perMember = useMemo(() => cartPerMember(week), [week]);

  // P1.2: повторное использование продуктов — «молоко в 4 блюдах · Пн, Вт, Чт, Сб»
  const usage = useMemo(() => cartUsage(week), [week]);
  // P1.2: ручные добавки поверх меню (productId -> добавка г/мл)
  const manualById = useMemo(
    () => new Map(state.cartManual.map((i) => [i.productId, i.grams])),
    [state.cartManual],
  );
  // P1.2: товары без цены (нет в каталоге) не рушат итоги — участвуют только позиционные подсказки
  const priced = useMemo(() => active.filter((i) => hasPriceData(i.productId)), [active]);
  const unpriced = useMemo(() => active.filter((i) => !hasPriceData(i.productId)), [active]);

  const comparison = useMemo(() => {
    const rows = regionStores.map((s) => {
      const items = cartTotal(priced, s.id, region.id);
      const delivery = deliveryFor(priced, s.id, region.id);
      return { s, items, delivery, total: items + delivery, cashback: Math.round(((items + delivery) * s.cashback) / 100) };
    });
    const min = Math.min(...rows.map((r) => r.total));
    const max = Math.max(...rows.map((r) => r.total));
    return { rows, min, max };
  }, [priced, region.id, regionStores]);

  /* --- ПРИВЯЗКА ДАННЫХ СЕТЕЙ: офферы по каждой позиции корзины --- */
  const offersSignature = priced.map((i) => `${i.productId}:${i.grams}`).join(',');
  useEffect(() => {
    if (priced.length === 0) return;
    const ctrl = new AbortController();
    const ids = priced.map((i) => i.productId).join(',');
    const grams = priced.map((i) => i.grams).join(',');
    fetch(`/api/market/offers?region=${encodeURIComponent(region.id)}&ids=${ids}&grams=${grams}`, { signal: ctrl.signal })
      .then((r) => (r.ok ? r.json() : Promise.reject(new Error('bad status'))))
      .then((d) => setApiOffers(d.offers ?? null))
      .catch(() => { /* фолбэк — локальный детерминированный фид */ });
    return () => ctrl.abort();
  }, [offersSignature, region.id]);

  const offersFor = (productId: string, grams: number): ChainOffer[] =>
    apiOffers?.[productId] ?? chainOffersFor(productId, grams, region.id);

  // Итоги по сетям: где дешевле вся корзина + сколько из этого промо-скидки
  const chainRows = useMemo(
    () => chainTotals(priced, region.id),
    [priced, region.id],
  );
  const bestChain = chainRows[0];
  const selChain = comparison.rows.find((r) => r.s.id === store.id);
  const chainSaving = bestChain && selChain ? Math.max(0, selChain.items - bestChain.total) : 0;
  // «Скидки недели»: позиции с самым крупным промо (Едадил-паттерн «жёлтый ценник»)
  const weekPromos = useMemo(() => {
    const rows: { productId: string; name: string; emoji: string; chainId: string; price: number; oldPrice: number; discountPct: number; promo?: string }[] = [];
    for (const i of priced) {
      const p = PRODUCTS.find((x) => x.id === i.productId);
      if (!p) continue;
      const offers = apiOffers?.[i.productId] ?? chainOffersFor(i.productId, i.grams, region.id);
      const o = bestOffer(offers);
      if (o?.oldPrice && o.discountPct && o.discountPct >= 15) {
        rows.push({ productId: i.productId, name: p.name, emoji: p.emoji, chainId: o.chainId, price: o.price, oldPrice: o.oldPrice, discountPct: o.discountPct, promo: o.promo });
      }
    }
    return rows.sort((a, b) => b.discountPct - a.discountPct).slice(0, 4);
  }, [priced, apiOffers, region.id]);
  const offersProduct = priceForId
    ? cart.find((i) => i.productId === priceForId)
    : null;

  // ПОВТОРНАЯ аллергенная проверка корзины против АКТУАЛЬНЫХ профилей (ТЗ п.18):
  // профиль или состав могли измениться после добавления товаров.
  const cartConflicts = useMemo(() => cartSafetyAudit(active, state.members), [active, state.members]);

  const listText = useMemo(
    () => buildShoppingListText({
      storeName: store.name,
      regionName: region.name,
      slot: slot ?? store.slots[0],
      items: cart,
      pantry: state.pantry,
      total: cartTotal(priced, store.id, region.id),
      usage,
    }),
    [cart, state.pantry, store, region, priced, slot, usage],
  );

  const pickCity = (row: CitySearchRow) => {
    dispatch({ type: 'region-set', id: row.id });
    setRegionOpen(false);
    toast(row.id === state.regionId ? `Вы уже в городе «${row.name}»` : `Город: ${row.name} 📍`);
  };

  const resyncCart = () => {
    // P1.2: пересборка сохраняет ручные позиции пользователя (cartManual)
    dispatch({ type: 'cart-rebuild' });
    toast('Корзина пересобрана из меню — ручные позиции сохранены 🧺');
  };

  if (cart.length === 0 && !success) {
    return (
      <div className="screen">
        <div className="page-head"><h1>Маркет</h1><p>Одна корзина — цены всех магазинов</p></div>
        <Empty
          emoji="🧺"
          title="Корзина пуста"
          sub="Соберите её из недельного меню или добавьте ингредиенты любого рецепта."
          action={<button className="btn btn-green" onClick={() => go('week')}>Собрать из меню</button>}
        />
        {/* Холодильник доступен даже с пустой корзиной — остатки всегда под рукой */}
        <section className="section">
          <div className="section-head"><h2>Холодильник</h2><span className="hint">что есть дома</span></div>
          <FridgeCard />
        </section>
      </div>
    );
  }

  const allHome = active.length === 0;

  const sel = comparison.rows.find((r) => r.s.id === store.id)!;
  const pointsCap = Math.floor(sel.total * POINTS_SPEND_CAP);
  const pointsSpent = usePoints ? Math.min(state.points, pointsCap) : 0;
  const paid = sel.total - pointsSpent;
  const cashback = Math.round((paid * store.cashback) / 100);
  const pointsEarned = Math.round(paid * POINTS_RATE);

  const priceHint =
    region.priceFactor >= 1
      ? 'базовые цены'
      : `цены ≈${Math.round((1 - region.priceFactor) * 100)}% ниже Москвы`;

  const confirm = () => {
    const orderDate = new Date().toISOString();
    // Этапы доставки: «Заказ принят» → «Собирается» → «Курьер в пути» → «Доставлен»
    // В демо: первый шаг — сразу сделан, остальные «ожидаем».
    const slotStr = slot ?? store.slots[0];
    const deliverySteps: DeliveryStep[] = [
      { id: 'placed', label: 'Заказ принят', emoji: '📝', at: orderDate, done: true },
      { id: 'prep', label: 'Собирается', emoji: '📦', done: false },
      { id: 'courier', label: 'Курьер в пути', emoji: '🛵', done: false },
      { id: 'delivered', label: `Доставлен · ${slotStr}`, emoji: '✅', done: false },
    ];
    const order: Order = {
      id: 'S-' + (1043 + state.orders.length),
      date: orderDate,
      storeId: store.id,
      items: active, // покупаем только то, чего нет дома и нет в холодильнике
      itemsTotal: sel.items,
      delivery: sel.delivery,
      pointsSpent,
      paid,
      method,
      cashback,
      pointsEarned,
      slot: slotStr,
      status: 'Собирается',
      demo: true, // демо-заказ: реальная оплата не проводится
      deliverySteps,
    };
    dispatch({ type: 'checkout', order });
    setCheckoutOpen(false);
    setSuccess(order);
  };

  if (success) {
    const s = STORES.find((x) => x.id === success.storeId)!;
    return (
      <div className="screen">
        <div className="success">
          <div className="success-emoji">🎉</div>
          <h1>Заказ {success.id} принят</h1>
          <p>{s.emoji} {s.name} · доставка {success.slot}</p>
          <div className="success-grid">
            <div><b>{fmtRub(success.paid)}</b><span>оплачено</span></div>
            <div><b className="green">+{fmtRub(success.cashback)}</b><span>кэшбэк в баланс</span></div>
            <div><b className="green">+{success.pointsEarned}</b><span>баллов</span></div>
          </div>
          {/* Этапы доставки на странице успеха */}
          {success.deliverySteps && success.deliverySteps.length > 0 && (
            <div className="delivery-steps" style={{ marginTop: 14, background: 'var(--card)' }}>
              {success.deliverySteps.map((st) => (
                <div key={st.id} className={'delivery-step' + (st.done ? ' done' : '')}>
                  <span className="delivery-step-icon">{st.done ? '✓' : st.emoji}</span>
                  <div className="delivery-step-info">
                    <b>{st.label}</b>
                    <span>{st.at ? new Date(st.at).toLocaleString('ru-RU', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' }) : 'ожидается'}</span>
                  </div>
                </div>
              ))}
            </div>
          )}
          <p className="hint">Статус заказа — в кабинете. Чек придёт от магазина через ОФД.</p>
          <div className="btn-row">
            <button className="btn btn-dark btn-block" onClick={() => { setSuccess(null); go('cabinet'); }}>К заказам</button>
            <button className="btn btn-ghost btn-block" onClick={() => setSuccess(null)}>Новая корзина</button>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="screen">
      <div className="page-head"><h1>Маркет</h1><p>Сравните цены и выберите магазин</p></div>

      <section className="section region-section">
        <div className="section-head"><h2>Регион</h2><span className="hint">цены и магазины зависят от города</span></div>
        <button className="region-card" onClick={() => setRegionOpen(true)} aria-label={`Изменить город, сейчас ${region.name}`}>
          <span className="region-emoji" aria-hidden>📍</span>
          <span className="region-info">
            <b>{region.name}</b>
            <span>{regionStores.length} магазинов · {priceHint}</span>
          </span>
          <span className="region-change">Изменить</span>
        </button>
      </section>

      {/* Холодильник: что есть дома — вычитается из корзины (рядом с корзиной, где ему место) */}
      <section className="section">
        <div className="section-head"><h2>Холодильник</h2><span className="hint">вычитается из корзины</span></div>
        <FridgeCard />
      </section>

      <section className="section">
        <div className="section-head">
          <h2>Корзина · {cart.length} позиций</h2>
          <span className="hint">
            <button className="link" onClick={resyncCart}>Пересобрать</button> · <button className="link" onClick={() => setExportOpen(true)}>⬇️ Экспорт</button>
          </span>
        </div>
        <p className="hint" style={{ marginTop: -6, marginBottom: 10 }}>
          Корзина автоматически пересчитывается из меню недели: замены блюд, «Другое меню» и порции каждого
          обновляют количество. Ручные добавления (✍️) сохраняются при пересчёте. Одна корзина на всю семью:
          под карточкой видно, кому и сколько. Граммовки из холодильника вычитаются; кнопка «🏠 есть дома» исключает товар из оплаты.
        </p>
        {allHome && (
          <div className="week-info">
            🏠 Вся корзина уже дома — покупки не нужны. Отметьте «есть дома» обратно, если что-то всё-таки нужно купить.
          </div>
        )}
        {cartConflicts.length > 0 && (
          <div className="reliability reliability-specialist cart-conflict">
            <b>⚠ {cartConflicts.length} позиция(и) корзины противоречат ограничениям участников</b>
            {cartConflicts.map((c, i) => (
              <p key={i} className="hint">{c.productName} — {c.memberName}: {c.reason}</p>
            ))}
            <p className="hint">Товары семейной корзины могут быть нужны одному человеку и запрещены другому. Состав — демо-каталог; перед покупкой проверьте этикетку. Приложение не гарантирует отсутствие аллергенов.</p>
          </div>
        )}
        {unpriced.length > 0 && (
          <div className="reliability reliability-specialist cart-conflict">
            <b>⚠ {unpriced.length} позиция(и) без цены</b>
            {unpriced.map((i) => (
              <p key={i.productId} className="hint">{i.productId}: нет в каталоге цен — количество показано, но в итогах и сравнении магазинов позиция не участвует.</p>
            ))}
            <p className="hint">Оформление заказа недоступно, пока в корзине есть позиции без достоверных цен. Удалите их кнопкой ✕.</p>
          </div>
        )}
        {state.pantry.length > 0 && (
          <button className="link" style={{ fontSize: 13 }} onClick={() => dispatch({ type: 'pantry-clear' })}>
            Снять отметки «есть дома» ({state.pantry.length})
          </button>
        )}
        <ul className="cart-list">
          {cart.map((i) => {
            // P1.2: неизвестный товар (повреждённые данные) не рушит Маркет —
            // показываем с пометкой «цена неизвестна»
            const p = PRODUCTS.find((x) => x.id === i.productId);
            const breakdown = perMember[i.productId];
            const who = breakdown
              ? state.members.filter((m) => breakdown[m.id] > 0)
              : [];
            const atHome = state.pantry.includes(i.productId);
            const fridgeHave = fridgeAvailable.find((x) => x.productId === i.productId)?.available ?? 0;
            const fridgeLeft = Math.max(0, i.grams - fridgeHave);
            const unit = p?.unit ?? 'г';
            // P1.2: использование в блюдах недели и ручная добавка
            const usageInfo = usage[i.productId];
            const manualExtra = manualById.get(i.productId);
            // Привязка данных сетей: лучший оффер для этой позиции (только для известных товаров)
            const offers = p ? offersFor(i.productId, Math.max(fridgeLeft, i.grams)) : [];
            const best = p ? bestOffer(offers) : undefined;
            const bestChainMeta = best ? chainById(best.chainId) : null;
            const inStoreCost = p ? Math.round(itemCost(i.productId, fridgeLeft, store.id, region.id)) : null;
            const cheaperElsewhere = !!best && !!bestChainMeta && inStoreCost !== null && best.price < inStoreCost;
            // P1.2: упаковки — только при наличии достоверных данных о фасовке
            const packs = p ? packsNeeded(fridgeLeft, p.packGrams) : null;
            return (
              <li key={i.productId} className={'cart-item' + (atHome ? ' cart-item-home' : '')}>
                <span className="cart-emoji"><ProdGlyph id={i.productId} emoji={p?.emoji ?? '❓'} size={22} /></span>
                <div className="cart-info">
                  <b>{p?.name ?? 'Товар без каталога'}</b>
                  <span>
                    {atHome
                      ? '🏠 есть дома — не покупаем'
                      : fridgeLeft === 0
                        ? '🧊 всё есть в холодильнике — не покупаем'
                        : inStoreCost === null
                          ? '⚠️ нет в каталоге цен — итог не учитывает эту позицию'
                          : cheaperElsewhere
                            ? <>от <b>{fmtRub(best!.price)}</b> в {bestChainMeta!.emoji} {bestChainMeta!.name}{best!.discountPct ? <i className="badge-disc">−{best!.discountPct}%</i> : null}</>
                            : `${fmtRub(inStoreCost)} в ${store.name}`}
                  </span>
                  {!atHome && fridgeLeft > 0 && p && (
                    <button className="prices-link" onClick={() => setPriceForId(i.productId)}>
                      все цены сетей ›
                    </button>
                  )}
                  {fridgeHave > 0 && !atHome && (
                    <span className="cart-fridge-line">
                      🧊 {fridgeHave} {unit} в холодильнике → купить {fridgeLeft} {unit}
                    </span>
                  )}
                  {usageInfo && (
                    <span className="cart-usage">
                      🧮 в {usageInfo.dishes} {usageInfo.dishes === 1 ? 'блюде' : usageInfo.dishes < 5 ? 'блюдах' : 'блюдах'} недели
                      {' · '}{usageInfo.days.map((d) => DAYS[d]).join(', ')}
                    </span>
                  )}
                  {packs !== null && packs > 0 && p?.packGrams ? (
                    <span className="cart-pack">📦 ≈{packs} уп. × {p.packGrams} {unit} (нужно {fridgeLeft} {unit})</span>
                  ) : null}
                  {who.length > 0 && (
                    <span className="cart-who">
                      {who.map((m) => (
                        <span key={m.id} className="cart-who-chip">
                          <Avatar member={m} size={16} />
                          {m.name.split(' ')[0]} {Math.round(breakdown[m.id])} {unit}
                        </span>
                      ))}
                    </span>
                  )}
                  {!breakdown && <span className="cart-who"><span className="cart-who-chip cart-who-manual">✍️ добавлено вручную</span></span>}
                  {breakdown && !!manualExtra && manualExtra > 0 && (
                    <span className="cart-who">
                      <span className="cart-who-chip cart-who-manual">✍️ +{manualExtra} {unit} вручную</span>
                    </span>
                  )}
                </div>
                <div className="stepper">
                  <button onClick={() => dispatch({ type: 'cart-grams', productId: i.productId, grams: i.grams - 50 })}>−</button>
                  <span>{i.grams} {unit}</span>
                  <button onClick={() => dispatch({ type: 'cart-grams', productId: i.productId, grams: i.grams + 50 })}>＋</button>
                </div>
                <button
                  className={'pantry-toggle' + (atHome ? ' on' : '')}
                  onClick={() => dispatch({ type: 'pantry-toggle', productId: i.productId })}
                  aria-pressed={atHome}
                  title={atHome ? 'Уже не нужно — есть дома' : 'Есть дома? Тогда не покупаем'}
                >🏠</button>
                <button className="icon-btn" onClick={() => dispatch({ type: 'cart-remove', productId: i.productId })} aria-label="Убрать">✕</button>
              </li>
            );
          })}
        </ul>
      </section>

      {/* ПРИВЯЗКА ДАННЫХ СЕТЕЙ: скидки недели и «где дешевле вся корзина» */}
      {(weekPromos.length > 0 || chainSaving > 0) && (
        <section className="section">
          <div className="section-head">
            <h2>Скидки недели · сети</h2>
            <span className="hint">фид обновляется каждую неделю</span>
          </div>
          {chainSaving > 0 && bestChain && (
            <div className="savings-banner">
              <span className="savings-emoji" aria-hidden>💰</span>
              <p>
                Вся корзина в <b>{chainById(bestChain.chainId)?.name}</b> стоит <b>{fmtRub(bestChain.total)}</b> —
                это на <b>{fmtRub(chainSaving)}</b> дешевле выбранного магазина.
              </p>
            </div>
          )}
          {weekPromos.length > 0 && (
            <ul className="promo-list">
              {weekPromos.map((w) => (
                <li key={w.productId} className="promo-row">
                  <span className="promo-emoji" aria-hidden>{w.emoji}</span>
                  <div className="promo-info">
                    <b>{w.name}</b>
                    <span>{chainById(w.chainId)?.emoji} {chainById(w.chainId)?.name}{w.promo ? ` · ${w.promo}` : ''}</span>
                  </div>
                  <div className="promo-price">
                    <b>{fmtRub(w.price)}</b>
                    <s>{fmtRub(w.oldPrice)}</s>
                    <i className="badge-disc">−{w.discountPct}%</i>
                  </div>
                </li>
              ))}
            </ul>
          )}
          <p className="hint">
            <span className="demo-mark">{OFFERS_META.sourceLabel}.</span> {OFFERS_META.note}
          </p>
        </section>
      )}

      <section className="section">
        <div className="section-head"><h2>Где выгоднее</h2></div>
        <div className="store-list">
          {comparison.rows.map(({ s, items, delivery, total, cashback }) => {
            const best = total === comparison.min;
            const active = s.id === store.id;
            return (
              <Tilt key={s.id} max={5}>
              <button
                className={'store-card' + (active ? ' store-active' : '')}
                onClick={() => { dispatch({ type: 'store-set', id: s.id }); setSlot(null); }}
              >
                <div className="store-top">
                  <span className="store-emoji">{s.emoji}</span>
                  <div className="store-name">
                    <b>{s.name} {best && <i className="badge-best">выгоднее всего</i>}</b>
                    <span>{s.kind} · {s.eta} · кэшбэк {s.cashback}%</span>
                  </div>
                  <div className="store-total">
                    <b>{fmtRub(total)}</b>
                    {!best && <span className="store-diff">+{fmtRub(total - comparison.min)}</span>}
                  </div>
                </div>
                <div className="store-sub">
                  <span>Продукты {fmtRub(items)}</span>
                  <span>Доставка {delivery === 0 ? 'бесплатно' : fmtRub(delivery)}</span>
                  <span className="green">кэшбэк +{fmtRub(cashback)}</span>
                </div>
              </button>
              </Tilt>
            );
          })}
        </div>
        {comparison.max > comparison.min && (
          <p className="hint">Экономия до {fmtRub(comparison.max - comparison.min)} на одной корзине. <span className="demo-mark">Цены — еженедельный фид сетей (демо); реальные API партнёров не подключены.</span></p>
        )}
      </section>

      <section className="section">
        <div className="section-head"><h2>Доставка · {store.name}</h2></div>
        <div className="chips">
          {store.slots.map((s) => (
            <button key={s} className={'chip' + ((slot ?? store.slots[0]) === s ? ' chip-on' : '')} onClick={() => setSlot(s)}>{s}</button>
          ))}
        </div>
      </section>

      <div className="checkout-bar">
        <div>
          {allHome ? (
            <>
              <b>0 ₽</b>
              <span>всё есть дома</span>
            </>
          ) : (
            <>
              <b>{fmtRub(sel.total)}</b>
              <span>с доставкой · кэшбэк +{fmtRub(sel.cashback)}</span>
            </>
          )}
        </div>
        <button
          className="btn btn-dark"
          disabled={allHome || unpriced.length > 0}
          title={unpriced.length > 0 ? 'В корзине есть позиции без цены — оформите их после удаления или уточнения' : undefined}
          onClick={() => setCheckoutOpen(true)}
        >Оформить</button>
      </div>

      <Sheet open={checkoutOpen} onClose={() => setCheckoutOpen(false)} title={`Оплата · ${store.name}`}>
        <div className="summary">
          <div><span>Продукты</span><b>{fmtRub(sel.items)}</b></div>
          <div><span>Доставка · {slot ?? store.slots[0]}</span><b>{sel.delivery === 0 ? 'бесплатно' : fmtRub(sel.delivery)}</b></div>
          {usePoints && pointsSpent > 0 && <div className="green"><span>Баллы ({pointsSpent} × 1 ₽)</span><b>−{fmtRub(pointsSpent)}</b></div>}
          <div className="summary-total"><span>К оплате</span><b>{fmtRub(paid)}</b></div>
        </div>
        {state.points > 0 && (
          <button className={'points-toggle' + (usePoints ? ' on' : '')} onClick={() => setUsePoints(!usePoints)}>
            <span>⭐ Списать баллы (до 30% заказа)</span>
            <b>{usePoints ? 'вкл' : `${state.points} доступно`}</b>
          </button>
        )}
        <Segmented
          options={[
            { value: 'sbp', label: 'СБП' },
            { value: 'card', label: 'Карта' },
            { value: 'balance', label: `Баланс ${fmtRub(state.balance)}` },
          ]}
          value={method}
          onChange={setMethod}
        />
        {method === 'balance' && state.balance < paid && (
          <p className="hint warn">Не хватает {fmtRub(paid - state.balance)} — пополните баланс в кабинете или выберите СБП.</p>
        )}
        <div className="earn-line">
          После оплаты: <b className="green">+{fmtRub(cashback)}</b> кэшбэк и <b className="green">+{pointsEarned}</b> баллов
        </div>
        <button
          className="btn btn-green btn-block"
          disabled={method === 'balance' && state.balance < paid}
          onClick={confirm}
        >
          {method === 'sbp' ? 'Оплатить через СБП' : method === 'card' ? 'Оплатить картой' : 'Оплатить с баланса'} · {fmtRub(paid)}
        </button>
        <p className="hint">Демо-оплата: деньги не списываются. В продакшн здесь ЮKassa/СБП и фискальный чек ОФД.</p>
      </Sheet>

      <Sheet open={exportOpen} onClose={() => setExportOpen(false)} title="Список покупок офлайн">
        <p className="hint">Для похода в магазин без доставки: скопируйте текст в заметки или скачайте файл.</p>
        <textarea
          className="export-textarea"
          readOnly
          value={listText}
          rows={12}
          onFocus={(e) => e.currentTarget.select()}
        />
        <div className="btn-row">
          <button
            className="btn btn-green btn-block"
            onClick={async () => {
              try { await navigator.clipboard.writeText(listText); toast('Список скопирован ✓'); }
              catch { toast('Скопируйте текст вручную'); }
            }}
          >📋 Копировать</button>
          <button
            className="btn btn-dark btn-block"
            onClick={() => {
              downloadTextFile(`syto-list-${new Date().toISOString().slice(0, 10)}.txt`, listText);
              toast('Файл списка сохранён ✓');
            }}
          >⬇️ Скачать .txt</button>
        </div>
      </Sheet>

      <RegionSheet
        open={regionOpen}
        currentId={region.id}
        onClose={() => setRegionOpen(false)}
        onPick={pickCity}
      />

      {/* «Все цены сетей» по одной позиции (Едадил-паттерн: старая цена, −%, наличие) */}
      <Sheet
        open={!!offersProduct}
        onClose={() => setPriceForId(null)}
        title={`Цены · ${offersProduct ? PRODUCTS.find((p) => p.id === offersProduct.productId)?.name ?? '' : ''}`}
        tall
      >
        {offersProduct && (() => {
          const p = PRODUCTS.find((x) => x.id === offersProduct.productId)!;
          const sorted = [...offersFor(offersProduct.productId, offersProduct.grams)].sort((a, b) => a.price - b.price);
          const bestId = sorted.find((o) => o.availability !== 'out')?.chainId;
          return (
            <>
              <p className="hint" style={{ marginTop: 0 }}>
                Позиция {offersProduct.grams} {p.unit} · город «{region.name}» · сравнение всех сетей
              </p>
              <ul className="offer-list">
                {sorted.map((o) => {
                  const c = chainById(o.chainId);
                  const isBest = o.chainId === bestId;
                  return (
                    <li key={o.chainId} className={'offer-row' + (isBest ? ' offer-best' : '')}>
                      <span className="chain-emoji" style={{ background: (c?.color ?? '#888') + '22' }} aria-hidden>{c?.emoji}</span>
                      <div className="offer-chain">
                        <b>{c?.name} {isBest && <i className="badge-best">дешевле всего</i>}</b>
                        <span>
                          {o.loyalty ? `${o.loyalty} · ` : ''}
                          {o.availability === 'out' ? 'нет в наличии' : o.availability === 'low' ? 'мало — успей взять' : 'есть в наличии'}
                        </span>
                      </div>
                      <div className="offer-price">
                        {o.oldPrice && <s>{fmtRub(o.oldPrice)}</s>}
                        <b className={o.availability === 'out' ? 'muted' : ''}>{fmtRub(o.price)}</b>
                        {o.discountPct ? <i className="badge-disc">−{o.discountPct}%</i> : null}
                        {o.promo && <i className="promo-tag">{o.promo}</i>}
                      </div>
                    </li>
                  );
                })}
              </ul>
              <p className="hint">Цены — на граммовку позиции корзины, с учётом региона. Перед покупкой проверяйте этикетку и цену в магазине.</p>
            </>
          );
        })()}
      </Sheet>
    </div>
  );
}
