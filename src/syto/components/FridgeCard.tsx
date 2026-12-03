import { useState } from 'react';
import { useStore } from '../state/store';
import { useToast } from './ui';
import { PRODUCTS } from '../data/products';
import ProdGlyph from './ProdGlyph';
import type { FridgeItem } from '../lib/types';

/**
 * Карточка «В холодильнике»: список продуктов с количеством и сроком годности.
 * Скоропорт (молочное/мясо/рыба/яйца) — предупреждение за 2 дня до истечения срока.
 * Корзина вычитает имеющиеся граммы (см. lib/nutrition.ts applyFridgeToCart).
 */
const FRESH_TAGS = ['молочное', 'мясо', 'рыба', 'яйца', 'овощи', 'фрукты'];

function daysLeft(iso: string | undefined): number | null {
  if (!iso) return null;
  const d = new Date(iso + 'T00:00:00');
  if (isNaN(d.getTime())) return null;
  const now = new Date();
  now.setHours(0, 0, 0, 0);
  return Math.round((d.getTime() - now.getTime()) / 864e5);
}

function expiryClass(days: number | null, isFresh: boolean): string {
  if (days === null) return 'fridge-fresh-none';
  if (days < 0) return 'fridge-fresh-expired';
  if (days <= 1) return 'fridge-fresh-soon';
  if (days <= 3 && isFresh) return 'fridge-fresh-soon';
  return 'fridge-fresh-ok';
}

export default function FridgeCard() {
  const { state, dispatch } = useStore();
  const toast = useToast();
  const [addId, setAddId] = useState<string>('milk');
  const [addGrams, setAddGrams] = useState<number>(500);
  const [addDate, setAddDate] = useState<string>('');

  const add = () => {
    const p = PRODUCTS.find((x) => x.id === addId);
    if (!p) return;
    if (addGrams < 50) { toast('Минимум 50 г'); return; }
    const item: FridgeItem = {
      productId: addId,
      grams: addGrams,
      addedAt: new Date().toISOString(),
      expiresAt: addDate || undefined,
    };
    dispatch({ type: 'fridge-set', item });
    toast(`Добавлено: ${p.name} ${addGrams} г${addDate ? ` · срок ${addDate}` : ''}`);
  };

  const clearAll = () => {
    if (!confirm('Очистить весь холодильник? Список «есть дома» останется.')) return;
    dispatch({ type: 'fridge-clear' });
    toast('Холодильник очищен');
  };

  return (
    <div className="fridge-card">
      <div className="fridge-head">
        <span className="fridge-emoji">🧊</span>
        <div>
          <b>Что в холодильнике</b>
          <span>реальные остатки с граммовкой и сроками — вычитаются из корзины</span>
        </div>
      </div>

      {/* Добавление нового продукта */}
      <div className="fridge-add">
        <select value={addId} onChange={(e) => setAddId(e.target.value)} aria-label="Продукт">
          {PRODUCTS.map((p) => <option key={p.id} value={p.id}>{p.emoji} {p.name}</option>)}
        </select>
        <input
          type="number"
          inputMode="numeric"
          value={addGrams}
          min={50}
          step={50}
          onChange={(e) => setAddGrams(Math.max(50, +e.target.value))}
          aria-label="Граммы"
          style={{ width: 80 }}
        />
        <input
          type="date"
          value={addDate}
          min={new Date().toISOString().slice(0, 10)}
          onChange={(e) => setAddDate(e.target.value)}
          aria-label="Срок годности"
          style={{ flex: 1, minWidth: 120 }}
        />
        <button className="btn btn-green btn-sm" onClick={add}>＋</button>
      </div>

      {/* Список содержимого */}
      {state.fridge.length === 0 ? (
        <p className="hint">Холодильник пуст. Добавьте остатки — корзина автоматически вычтет то, что уже есть дома.</p>
      ) : (
        <ul className="fridge-list">
          {state.fridge.map((f) => {
            const p = PRODUCTS.find((x) => x.id === f.productId);
            if (!p) return null;
            const isFresh = FRESH_TAGS.some((t) => p.tags.includes(t)) || !!p.fresh;
            const days = daysLeft(f.expiresAt);
            return (
              <li key={f.productId} className={'fridge-item' + (days !== null && days < 0 ? ' fridge-item-expired' : '')}>
                <span className="fridge-glyph"><ProdGlyph id={p.id} emoji={p.emoji} size={20} /></span>
                <div className="fridge-info">
                  <b>{p.name}</b>
                  <span className={'fridge-fresh ' + expiryClass(days, isFresh)}>
                    {days === null
                      ? 'срок не указан'
                      : days < 0
                        ? `просрочено ${Math.abs(days)} дн.`
                        : days === 0
                          ? 'срок сегодня!'
                          : `срок ${f.expiresAt} · ${days} дн.`}
                    {isFresh && days !== null && days >= 0 && ' · 🌡️ скоропорт'}
                  </span>
                </div>
                <div className="stepper">
                  <button onClick={() => dispatch({ type: 'fridge-grams', productId: f.productId, grams: f.grams - 50 })}>−</button>
                  <span>{f.grams} {p.unit}</span>
                  <button onClick={() => dispatch({ type: 'fridge-grams', productId: f.productId, grams: f.grams + 50 })}>＋</button>
                </div>
                <button className="icon-btn" onClick={() => dispatch({ type: 'fridge-remove', productId: f.productId })} aria-label="Убрать">✕</button>
              </li>
            );
          })}
        </ul>
      )}

      {state.fridge.length > 0 && (
        <button className="link" onClick={clearAll} style={{ marginTop: 8 }}>
          Очистить холодильник
        </button>
      )}
      <p className="hint">
        Когда приготовите, СЫТО вычтет продукты из холодильника автоматически (петля «план → готовка → корзина»).
      </p>
    </div>
  );
}
