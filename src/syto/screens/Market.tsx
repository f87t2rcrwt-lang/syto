import { useMemo, useState } from 'react';
import { Sheet, Segmented, Empty, useToast } from '../components/ui';
import Tilt from '../components/Tilt';
import ProdGlyph from '../components/ProdGlyph';
import { useStore } from '../state/store';
import { PRODUCTS, STORES, cartTotal, deliveryFor, itemCost, POINTS_RATE, POINTS_SPEND_CAP, REGIONS, regionById, storesInRegion } from '../data/products';
import { fmtRub, cartSafetyAudit } from '../lib/nutrition';
import type { Order } from '../lib/types';

export default function Market({ go }: { go: (tab: string) => void }) {
  const { state, dispatch } = useStore();
  const toast = useToast();
  const [slot, setSlot] = useState<string | null>(null);
  const [checkoutOpen, setCheckoutOpen] = useState(false);
  const [method, setMethod] = useState<'sbp' | 'card' | 'balance'>('sbp');
  const [usePoints, setUsePoints] = useState(false);
  const [success, setSuccess] = useState<Order | null>(null);

  const cart = state.cart;
  const region = useMemo(() => regionById(state.regionId) ?? REGIONS[0], [state.regionId]);
  const regionStores = useMemo(() => storesInRegion(region.id), [region.id]);
  const store = useMemo(
    () => regionStores.find((s) => s.id === state.storeId) ?? regionStores[0] ?? STORES[0],
    [regionStores, state.storeId],
  );

  const comparison = useMemo(() => {
    const rows = regionStores.map((s) => {
      const items = cartTotal(cart, s.id, region.id);
      const delivery = deliveryFor(cart, s.id, region.id);
      return { s, items, delivery, total: items + delivery, cashback: Math.round(((items + delivery) * s.cashback) / 100) };
    });
    const min = Math.min(...rows.map((r) => r.total));
    const max = Math.max(...rows.map((r) => r.total));
    return { rows, min, max };
  }, [cart, region.id, regionStores]);

  // ПОВТОРНАЯ аллергенная проверка корзины против АКТУАЛЬНЫХ профилей (ТЗ п.18):
  // профиль или состав могли измениться после добавления товаров.
  const cartConflicts = useMemo(() => cartSafetyAudit(cart, state.members), [cart, state.members]);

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
      </div>
    );
  }

  const sel = comparison.rows.find((r) => r.s.id === store.id)!;
  const pointsCap = Math.floor(sel.total * POINTS_SPEND_CAP);
  const pointsSpent = usePoints ? Math.min(state.points, pointsCap) : 0;
  const paid = sel.total - pointsSpent;
  const cashback = Math.round((paid * store.cashback) / 100);
  const pointsEarned = Math.round(paid * POINTS_RATE);

  const confirm = () => {
    const order: Order = {
      id: 'S-' + (1043 + state.orders.length),
      date: new Date().toISOString(),
      storeId: store.id,
      items: cart,
      itemsTotal: sel.items,
      delivery: sel.delivery,
      pointsSpent,
      paid,
      method,
      cashback,
      pointsEarned,
      slot: slot ?? store.slots[0],
      status: 'Собирается',
      demo: true, // демо-заказ: реальная оплата не проводится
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
        <div className="section-head"><h2>Регион</h2><span className="hint">цены и доступные магазины зависят от региона</span></div>
        <div className="chips">
          {REGIONS.map((r) => (
            <button
              key={r.id}
              className={'chip' + (r.id === region.id ? ' chip-on' : '')}
              onClick={() => dispatch({ type: 'region-set', id: r.id })}
            >
              {r.name}
            </button>
          ))}
        </div>
      </section>

      <section className="section">
        <div className="section-head">
          <h2>Корзина · {cart.length} позиций</h2>
          <button className="link" onClick={() => { dispatch({ type: 'cart-clear' }); toast('Корзина очищена'); }}>Очистить</button>
        </div>
        {cartConflicts.length > 0 && (
          <div className="reliability reliability-specialist cart-conflict">
            <b>⚠ {cartConflicts.length} позиция(и) корзины противоречат ограничениям участников</b>
            {cartConflicts.map((c, i) => (
              <p key={i} className="hint">{c.productName} — {c.memberName}: {c.reason}</p>
            ))}
            <p className="hint">Товары семейной корзины могут быть нужны одному человеку и запрещены другому. Состав — демо-каталог; перед покупкой проверьте этикетку. Приложение не гарантирует отсутствие аллергенов.</p>
          </div>
        )}
        <ul className="cart-list">
          {cart.map((i) => {
            const p = PRODUCTS.find((x) => x.id === i.productId)!;
            return (
              <li key={i.productId} className="cart-item">
                <span className="cart-emoji"><ProdGlyph id={p.id} emoji={p.emoji} size={22} /></span>
                <div className="cart-info">
                  <b>{p.name}</b>
                  <span>{fmtRub(Math.round(itemCost(i.productId, i.grams, store.id, region.id)))} в {store.name}</span>
                </div>
                <div className="stepper">
                  <button onClick={() => dispatch({ type: 'cart-grams', productId: i.productId, grams: i.grams - 50 })}>−</button>
                  <span>{i.grams} {p.unit}</span>
                  <button onClick={() => dispatch({ type: 'cart-grams', productId: i.productId, grams: i.grams + 50 })}>＋</button>
                </div>
                <button className="icon-btn" onClick={() => dispatch({ type: 'cart-remove', productId: i.productId })} aria-label="Убрать">✕</button>
              </li>
            );
          })}
        </ul>
      </section>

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
          <p className="hint">Экономия до {fmtRub(comparison.max - comparison.min)} на одной корзине. <span className="demo-mark">Цены демо — рассчитываются по формуле, реальные API партнёров не подключены.</span></p>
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
          <b>{fmtRub(sel.total)}</b>
          <span>с доставкой · кэшбэк +{fmtRub(sel.cashback)}</span>
        </div>
        <button className="btn btn-dark" onClick={() => setCheckoutOpen(true)}>Оформить</button>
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
    </div>
  );
}
