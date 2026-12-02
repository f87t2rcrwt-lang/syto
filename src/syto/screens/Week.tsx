import { useMemo, useState } from 'react';
import { Sheet, useToast } from '../components/ui';
import DishVisual from '../components/DishVisual';
import Avatar from '../components/Avatar';
import { useStore } from '../state/store';
import {
  buildWeek, memberSlotPool, familySlotPool, mealKcalForMember, aggregateCart,
  SLOT_LABEL, DAYS, mealForMember, recipeSafeForMember, memberKcal,
} from '../lib/nutrition';
import { RecipeSheet } from './Recipes';
import type { Member } from '../lib/types';

export default function Week({ go }: { go: (tab: string) => void }) {
  const { state, dispatch } = useStore();
  const toast = useToast();
  const [openDay, setOpenDay] = useState<number>((new Date().getDay() + 6) % 7);
  const [swap, setSwap] = useState<{ day: number; slot: string; memberId: string | null } | null>(null);
  const [recipeId, setRecipeId] = useState<string | null>(null);
  // null = вся семья; иначе id участника
  const [viewMemberId, setViewMemberId] = useState<string | null>(null);

  const week = useMemo(
    () => buildWeek(state.members, state.weekSeed, state.swaps),
    [state.members, state.weekSeed, state.swaps],
  );

  const viewMember: Member | null = state.members.find((m) => m.id === viewMemberId) ?? null;

  const weekCart = () => {
    dispatch({ type: 'cart-set', items: aggregateCart(week) });
    toast('Корзина на неделю собрана 🧺');
    go('market');
  };

  const doSwap = (recipeIdToSet: string) => {
    if (!swap) return;
    const member = swap.memberId ? state.members.find((m) => m.id === swap.memberId) : null;
    if (member) {
      // безопасность: рецепт должен быть в жёстко-безопасном пуле этого человека
      const pool = memberSlotPool(swap.slot as any, member);
      if (!pool.find((r) => r.id === recipeIdToSet)) {
        toast('⚠️ Рецепт нарушает ограничения участника — замена отменена');
        setSwap(null);
        return;
      }
    } else {
      const pool = familySlotPool(swap.slot as any, state.members);
      if (!pool.find((r) => r.id === recipeIdToSet)) {
        toast('⚠️ Рецепт нарушает ограничения семьи — замена отменена');
        setSwap(null);
        return;
      }
    }
    dispatch({ type: 'swap', day: swap.day, slot: swap.slot, recipeId: recipeIdToSet, memberId: swap.memberId ?? undefined });
    setSwap(null);
    toast('Блюдо заменено ✓');
  };

  const swapPool = useMemo(() => {
    if (!swap) return [];
    if (swap.memberId) {
      const m = state.members.find((x) => x.id === swap.memberId);
      return m ? memberSlotPool(swap.slot as any, m) : [];
    }
    return familySlotPool(swap.slot as any, state.members);
  }, [swap, state.members]);

  const todayIdx = (new Date().getDay() + 6) % 7;
  const familyTarget = state.members.reduce((s, m) => s + memberKcal(m), 0);
  const allMeals = week.flat();
  const emptyCount = allMeals.filter((mm) => mm.empty).length;
  const filledCount = allMeals.length - emptyCount;
  const individualCount = allMeals.filter((mm) => !mm.shared && !mm.empty).length;

  return (
    <div className="screen">
      <div className="page-head week-head">
        <div>
          <h1>Неделя</h1>
          <p>{viewMember ? `Личный план: ${viewMember.name}` : `План на 7 дней · ${familyTarget.toLocaleString('ru-RU')} ккал/день на семью`}</p>
        </div>
        <div className="week-fill-badge">
          <b>{filledCount}/{allMeals.length}</b>
          <span>слотов заполнено</span>
        </div>
      </div>

      {/* Переключатель: семья / конкретный человек */}
      <div className="member-switch">
        <button className={'mswitch' + (viewMember === null ? ' on' : '')} onClick={() => setViewMemberId(null)}>
          👨‍👩‍👦 Вся семья
        </button>
        {state.members.map((m) => (
          <button
            key={m.id}
            className={'mswitch' + (viewMemberId === m.id ? ' on' : '')}
            onClick={() => setViewMemberId(m.id)}
          >
            <Avatar member={m} size={18} /> {m.name}
          </button>
        ))}
      </div>

      {emptyCount > 0 && (
        <div className="week-warn">
          <b>⚠️ {emptyCount} {emptyCount === 1 ? 'слот пуст' : emptyCount < 5 ? 'слота пусты' : 'слотов пусты'}</b>
          <p>Не для всех нашлись безопасные блюда. Смягчите аллергии/ограничения в профилях.</p>
        </div>
      )}
      {individualCount > 0 && (
        <div className="week-info">
          ℹ️ {individualCount} слотов с индивидуальными блюдами — у кого-то своё меню вместо общего.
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
          const kcal = viewMember
            ? meals.reduce((s, mm) => s + mealKcalForMember(mm, viewMember.id), 0)
            : meals.reduce(
                (s, mm) => s + state.members.reduce((x, m) => x + mealKcalForMember(mm, m.id), 0), 0,
              );
          const dayEmpty = meals.filter((mm) => (viewMember ? !mm.byMember[viewMember.id] : mm.empty)).length;
          const open = openDay === day;
          return (
            <div key={day} className={'day-card' + (open ? ' day-open' : '') + (day === todayIdx ? ' day-today' : '')}>
              <button className="day-head" onClick={() => setOpenDay(open ? -1 : day)}>
                <div className="day-head-left">
                  <b>{DAYS[day]}</b>
                  {day === todayIdx && <i className="today-dot">сегодня</i>}
                  {dayEmpty > 0 && <i className="day-warn-pill">⚠️ {dayEmpty}</i>}
                </div>
                <span className="day-emojis">
                  {viewMember
                    ? meals.map((mm) => mealForMember(mm, viewMember.id)?.emoji ?? '⃠').join(' ')
                    : meals.map((mm) => {
                        const shared = mm.shared ? mealForMember(mm, state.members[0]?.id ?? '') : null;
                        return shared ? shared.emoji : '👥';
                      }).join(' ')
                }
                </span>
                <span className="day-kcal">{kcal.toLocaleString('ru-RU')} ккал</span>
                <span className="day-chevron">{open ? '−' : '+'}</span>
              </button>
              {open && (
                <div className="day-meals">
                  {meals.map((meal) => {
                    if (viewMember) {
                      const r = mealForMember(meal, viewMember.id);
                      return (
                        <div key={meal.slot} className={'day-meal' + (!r ? ' day-meal-empty' : '')}>
                          {r ? (
                            <>
                              <button className="day-meal-main" onClick={() => setRecipeId(r.id)}>
                                <span className="day-meal-thumb"><DishVisual recipe={r} size={44} /></span>
                                <div>
                                  <span className="meal-slot">{SLOT_LABEL[meal.slot]}</span>
                                  <b>{r.title}</b>
                                  <div className="day-meal-meta">
                                    <span>{meal.gramsByMember[viewMember.id]} г</span>
                                    <span>{mealKcalForMember(meal, viewMember.id)} ккал</span>
                                  </div>
                                </div>
                              </button>
                              <button className="swap-btn" onClick={() => setSwap({ day, slot: meal.slot, memberId: viewMember.id })} title="Заменить блюдо себе">⇄</button>
                            </>
                          ) : (
                            <div className="day-meal-empty-card">
                              <span className="meal-slot">{SLOT_LABEL[meal.slot]}</span>
                              <b>⚠️ Нет безопасного блюда</b>
                              <button className="btn btn-ghost btn-sm" onClick={() => setSwap({ day, slot: meal.slot, memberId: viewMember.id })}>
                                Подобрать вручную
                              </button>
                            </div>
                          )}
                        </div>
                      );
                    }
                    // Вид «вся семья»
                    const sharedR = meal.shared ? mealForMember(meal, state.members[0]?.id ?? '') : null;
                    return (
                      <div key={meal.slot} className={'day-meal' + (meal.empty ? ' day-meal-empty' : '')}>
                        {sharedR ? (
                          <>
                            <button className="day-meal-main" onClick={() => setRecipeId(sharedR.id)}>
                              <span className="day-meal-thumb"><DishVisual recipe={sharedR} size={44} /></span>
                              <div>
                                <span className="meal-slot">{SLOT_LABEL[meal.slot]} · на всех</span>
                                <b>{sharedR.title}</b>
                                <div className="day-meal-meta">
                                  {state.members.map((m) => (
                                    <span key={m.id}>{m.emoji} {meal.gramsByMember[m.id]} г</span>
                                  ))}
                                </div>
                              </div>
                            </button>
                            <button className="swap-btn" onClick={() => setSwap({ day, slot: meal.slot, memberId: null })} title="Заменить блюдо на всех">⇄</button>
                          </>
                        ) : (
                          <div className="day-meal-individual">
                            <span className="meal-slot">{SLOT_LABEL[meal.slot]} · индивидуально</span>
                            {state.members.map((m) => {
                              const r = mealForMember(meal, m.id);
                              return (
                                <div key={m.id} className="individual-row">
                                  <button className="individual-person" onClick={() => setViewMemberId(m.id)}>
                                    <Avatar member={m} size={22} />
                                    <b>{r ? r.title : '⚠️ нет безопасного блюда'}</b>
                                    <span className="hint">{r ? `${meal.gramsByMember[m.id]} г` : ''}</span>
                                  </button>
                                  {r && (
                                    <button className="swap-btn" onClick={() => setSwap({ day, slot: meal.slot, memberId: m.id })} title={`Заменить ${m.name}`}>⇄</button>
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
              )}
            </div>
          );
        })}
      </div>

      <Sheet open={!!swap} onClose={() => setSwap(null)} title="Заменить блюдо">
        <p className="hint">
          {swap?.memberId
            ? 'Только безопасные для этого участника блюда. Остальным рацион не меняется.'
            : 'Только блюда, безопасные для всей семьи.'}
        </p>
        <div className="swap-list">
          {swapPool.map((r) => (
            <button key={r.id} className="swap-item" onClick={() => doSwap(r.id)}>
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
              <p className="hint">Смягчите аллергии/ограничения в профиле. Лучше оставить слот пустым, чем предложить потенциально опасную еду.</p>
            </div>
          )}
        </div>
      </Sheet>
      <RecipeSheet recipeId={recipeId} onClose={() => setRecipeId(null)} />
    </div>
  );
}
