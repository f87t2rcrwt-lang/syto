import { useMemo, useState } from 'react';
import { Sheet, useToast } from '../components/ui';
import DishVisual from '../components/DishVisual';
import { useStore } from '../state/store';
import { buildWeek, availableRecipes, mealKcalForMember, aggregateCart, SLOT_LABEL, DAYS, recipeByIdSafe, memberKcal } from '../lib/nutrition';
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

  // Подсчёт пустых слотов по всей неделе — индикатор качества меню
  const emptyCount = week.flat().filter((m) => m.empty).length;
  const filledCount = week.flat().length - emptyCount;
  const todayIdx = (new Date().getDay() + 6) % 7;
  const familyTarget = state.members.reduce((s, m) => s + memberKcal(m), 0);

  return (
    <div className="screen">
      <div className="page-head week-head">
        <div>
          <h1>Неделя</h1>
          <p>План на 7 дней · {familyTarget.toLocaleString('ru-RU')} ккал/день на семью</p>
        </div>
        <div className="week-fill-badge">
          <b>{filledCount}/{week.flat().length}</b>
          <span>слотов заполнено</span>
        </div>
      </div>

      {emptyCount > 0 && (
        <div className="week-warn">
          <b>⚠️ {emptyCount} {emptyCount === 1 ? 'слот пуст' : emptyCount < 5 ? 'слота пусты' : 'слотов пусты'}</b>
          <p>Не для всех приёмов пищи нашлись безопасные блюда. Смягчите аллергии/ограничения в профилях семьи.</p>
        </div>
      )}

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
          const dayEmpty = meals.filter((m) => m.empty).length;
          const open = openDay === day;
          return (
            <div key={day} className={'day-card' + (open ? ' day-open' : '') + (day === todayIdx ? ' day-today' : '')}>
              <button className="day-head" onClick={() => setOpenDay(open ? -1 : day)}>
                <div className="day-head-left">
                  <b>{DAYS[day]}</b>
                  {day === todayIdx && <i className="today-dot">сегодня</i>}
                  {dayEmpty > 0 && <i className="day-warn-pill">⚠️ {dayEmpty}</i>}
                </div>
                <span className="day-emojis">{meals.map((m) => recipeByIdSafe(m.recipeId)?.emoji ?? '⃠')}</span>
                <span className="day-kcal">{kcal.toLocaleString('ru-RU')} ккал</span>
                <span className="day-chevron">{open ? '−' : '+'}</span>
              </button>
              {open && (
                <div className="day-meals">
                  {meals.map((meal) => {
                    const r = recipeByIdSafe(meal.recipeId);
                    return (
                      <div key={meal.slot} className={'day-meal' + (meal.empty ? ' day-meal-empty' : '')}>
                        {r ? (
                          <>
                            <button className="day-meal-main" onClick={() => setRecipeId(r.id)}>
                              <span className="day-meal-thumb"><DishVisual recipe={r} size={44} /></span>
                              <div>
                                <span className="meal-slot">{SLOT_LABEL[meal.slot]}</span>
                                <b>{r.title}</b>
                                <div className="day-meal-meta">
                                  {state.members.map((m) => (
                                    <span key={m.id}>{m.emoji} {meal.gramsByMember[m.id]} г</span>
                                  ))}
                                </div>
                              </div>
                            </button>
                            <button className="swap-btn" onClick={() => setSwap({ day, slot: meal.slot })} title="Заменить блюдо">⇄</button>
                          </>
                        ) : (
                          <div className="day-meal-empty-card">
                            <span className="meal-slot">{SLOT_LABEL[meal.slot]}</span>
                            <b>⚠️ Нет безопасного блюда</b>
                            <span className="hint">{meal.emptyReason ?? 'Смягчите ограничения'}</span>
                            <button className="btn btn-ghost btn-sm" onClick={() => setSwap({ day, slot: meal.slot })}>
                              Подобрать вручную
                            </button>
                          </div>
                        )}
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
        <p className="hint">Показаны только блюда, безопасные для всей семьи (с учётом аллергий).</p>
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
          {swapPool.length === 0 && (
            <div className="swap-empty">
              <b>Нет подходящих блюд</b>
              <p className="hint">Смягчите аллергии или dislikes в профилях семьи, либо добавьте рецепт в этот слот.</p>
              <p className="hint">Лучше оставить слот пустым, чем предложить потенциально опасную еду.</p>
            </div>
          )}
        </div>
      </Sheet>
      <RecipeSheet recipeId={recipeId} onClose={() => setRecipeId(null)} />
    </div>
  );
}
