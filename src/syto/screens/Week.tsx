import { useMemo, useState } from 'react';
import { Sheet, useToast } from '../components/ui';
import DishVisual from '../components/DishVisual';
import { useStore } from '../state/store';
import { buildWeek, availableRecipes, mealKcalForMember, aggregateCart, SLOT_LABEL, DAYS } from '../lib/nutrition';
import { recipeById } from '../data/recipes';
import { RecipeSheet } from './Recipes';

export default function Week({ go }: { go: (tab: string) => void }) {
  const { state, dispatch } = useStore();
  const toast = useToast();
  const [openDay, setOpenDay] = useState<number>((new Date().getDay() + 6) % 7);
  const [swap, setSwap] = useState<{ day: number; slot: string } | null>(null);
  const [recipeId, setRecipeId] = useState<string | null>(null);

  const week = useMemo(
    () => buildWeek(state.members, state.weekSeed, state.swaps),
    [state.members, state.weekSeed, state.swaps],
  );

  const weekCart = () => {
    dispatch({ type: 'cart-set', items: aggregateCart(week) });
    toast('Корзина на неделю собрана 🧺');
    go('market');
  };

  const swapPool = swap ? availableRecipes(swap.slot as any, state.members) : [];

  return (
    <div className="screen">
      <div className="page-head">
        <h1>Неделя</h1>
        <p>Разнообразное меню без повторов подряд</p>
      </div>
      <div className="week-actions">
        <button className="btn btn-ghost" onClick={() => { dispatch({ type: 'reroll' }); toast('Меню пересобрано 🎲'); }}>
          🎲 Пересобрать
        </button>
        <button className="btn btn-green" onClick={weekCart}>🧺 Корзина на неделю</button>
      </div>

      <div className="week-list">
        {week.map((meals, day) => {
          const kcal = meals.reduce(
            (s, meal) => s + state.members.reduce((x, m) => x + mealKcalForMember(meal, m.id), 0), 0,
          );
          const open = openDay === day;
          return (
            <div key={day} className={'day-card' + (open ? ' day-open' : '')}>
              <button className="day-head" onClick={() => setOpenDay(open ? -1 : day)}>
                <b>{DAYS[day]}{day === (new Date().getDay() + 6) % 7 && <i className="today-dot">сегодня</i>}</b>
                <span>{meals.map((m) => recipeById(m.recipeId).emoji).join(' ')}</span>
                <span className="day-kcal">{kcal.toLocaleString('ru-RU')} ккал</span>
                <span className="day-chevron">{open ? '−' : '+'}</span>
              </button>
              {open && (
                <div className="day-meals">
                  {meals.map((meal) => {
                    const r = recipeById(meal.recipeId);
                    return (
                      <div key={meal.slot} className="day-meal">
                        <button className="day-meal-main" onClick={() => setRecipeId(r.id)}>
                          <span className="day-meal-thumb"><DishVisual recipe={r} size={44} /></span>
                          <div>
                            <span className="meal-slot">{SLOT_LABEL[meal.slot]}</span>
                            <b>{r.title}</b>
                          </div>
                        </button>
                        <button className="swap-btn" onClick={() => setSwap({ day, slot: meal.slot })} title="Заменить блюдо">⇄</button>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          );
        })}
      </div>

      <Sheet open={!!swap} onClose={() => setSwap(null)} title="Заменить блюдо">
        <p className="hint">Показаны только блюда, которые подходят всей семье.</p>
        <div className="swap-list">
          {swapPool.map((r) => (
            <button
              key={r.id}
              className="swap-item"
              onClick={() => {
                if (swap) dispatch({ type: 'swap', day: swap.day, slot: swap.slot, recipeId: r.id });
                setSwap(null);
                toast('Блюдо заменено ✓');
              }}
            >
              <span className="swap-thumb"><DishVisual recipe={r} size={48} /></span>
              <div>
                <b>{r.title}</b>
                <span>⏱ {r.time} мин · {r.kcal100} ккал/100 г</span>
              </div>
            </button>
          ))}
          {swapPool.length === 0 && <p className="hint">Нет подходящих блюд — смягчите ограничения в профилях семьи.</p>}
        </div>
      </Sheet>
      <RecipeSheet recipeId={recipeId} onClose={() => setRecipeId(null)} />
    </div>
  );
}
