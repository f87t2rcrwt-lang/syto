import { useMemo, useState } from 'react';
import Shader from '../components/Shader';
import Tilt from '../components/Tilt';
import DishVisual from '../components/DishVisual';
import Avatar from '../components/Avatar';
import { DISH_PHOTOS } from '../data/dishPhotos';
import { Ring, useToast } from '../components/ui';
import { useStore } from '../state/store';
import { buildWeek, memberKcal, memberMacros, mealKcalForMember, aggregateCart, SLOT_LABEL, DAYS, recipeByIdSafe } from '../lib/nutrition';
import { RecipeSheet } from './Recipes';
import { FamilySheet } from './Family';

export default function Today({ go }: { go: (tab: string) => void }) {
  const { state, dispatch } = useStore();
  const toast = useToast();
  const [recipeId, setRecipeId] = useState<string | null>(null);
  const [familyOpen, setFamilyOpen] = useState(false);

  const dayIndex = (new Date().getDay() + 6) % 7;
  const week = useMemo(
    () => buildWeek(state.members, state.weekSeed, state.swaps),
    [state.members, state.weekSeed, state.swaps],
  );
  const today = week[dayIndex];
  const hour = new Date().getHours();
  const greet = hour < 5 ? 'Доброй ночи' : hour < 12 ? 'Доброе утро' : hour < 18 ? 'Добрый день' : 'Добрый вечер';
  const dateStr = new Date().toLocaleDateString('ru-RU', { weekday: 'long', day: 'numeric', month: 'long' });

  const familyTarget = state.members.reduce((s, m) => s + memberKcal(m), 0);
  const planKcal = today.reduce(
    (s, meal) => s + state.members.reduce((x, m) => x + mealKcalForMember(meal, m.id), 0),
    0,
  );

  const buildCart = () => {
    dispatch({ type: 'cart-set', items: aggregateCart(week) });
    toast('Корзина на неделю собрана 🧺');
    go('market');
  };

  const dinnerMeal = today.find((m) => m.slot === 'dinner')!;
  const dinner = recipeByIdSafe(dinnerMeal.recipeId);
  const heroPhoto = dinner ? (DISH_PHOTOS[dinner.id] ?? Object.values(DISH_PHOTOS)[0]) : Object.values(DISH_PHOTOS)[0];
  const emptyDinner = !dinner;

  return (
    <div className="screen">
      <section className="hero">
        <Shader seed={2} />
        <div className="hero-inner">
          <div className="hero-top">
            <span className="hero-greet">{greet} · {dateStr}</span>
            <button className="hero-family" onClick={() => setFamilyOpen(true)}>
              {state.members.map((m) => (
                <span key={m.id} className="hero-family-avatar"><Avatar member={m} size={28} /></span>
              ))}
              <i>＋</i>
            </button>
          </div>
          <h1 className="hero-title">Что приготовить?<br /><em>Уже решено.</em></h1>
          <p className="hero-sub">
            Рацион на сегодня для {state.members.length} человек · {planKcal.toLocaleString('ru-RU')} ккал на всех
          </p>
          <button className="btn btn-dark hero-cta" onClick={buildCart}>
            🧺 Собрать корзину на неделю
          </button>
        </div>
      </section>

      <section className="showcase">
        {heroPhoto && (
          <Tilt max={4}>
            <img className="showcase-photo" src={heroPhoto} alt={dinner?.title ?? 'Меню'} />
          </Tilt>
        )}
        <div className="showcase-cap">
          <span className="meal-slot">Ужин сегодня</span>
          {emptyDinner ? (
            <>
              <b>Не удалось подобрать безопасный ужин</b>
              <p className="hint">Измените аллергии/ограничения в профилях семьи или добавьте рецепты.</p>
            </>
          ) : (
            <>
              <b>{dinner!.title}</b>
              <button className="btn btn-green btn-sm" onClick={() => setRecipeId(dinner!.id)}>Готовить →</button>
            </>
          )}
        </div>
      </section>

      <section className="section">
        <div className="section-head">
          <h2>Нормы на сегодня</h2>
          <button className="link" onClick={() => setFamilyOpen(true)}>Семья →</button>
        </div>
        <div className="members-row">
          {state.members.map((m) => {
            const macros = memberMacros(m);
            const eaten = today.reduce((s, meal) => s + mealKcalForMember(meal, m.id), 0);
            return (
              <button key={m.id} className="member-pill" onClick={() => setFamilyOpen(true)}>
                <Ring value={eaten} max={macros.kcal} size={64} stroke={6} label={<Avatar member={m} size={40} />} />
                <b>{m.name}</b>
                <span>{eaten} / {macros.kcal}</span>
              </button>
            );
          })}
        </div>
        <p className="hint">Кольца — сколько ккал даёт сегодняшнее меню относительно нормы каждого.</p>
      </section>

      <section className="section">
        <div className="section-head">
          <h2>Меню · {DAYS[dayIndex]}</h2>
          <button className="link" onClick={() => go('week')}>Вся неделя →</button>
        </div>
        <div className="meal-list">
          {today.map((meal) => {
            const r = recipeByIdSafe(meal.recipeId);
            return (
              <Tilt key={meal.slot}>
                {r ? (
                  <button className="meal-card" onClick={() => setRecipeId(r.id)}>
                    <div className="meal-thumb"><DishVisual recipe={r} size={64} /></div>
                    <div className="meal-info">
                      <span className="meal-slot">{SLOT_LABEL[meal.slot]}</span>
                      <b>{r.title}</b>
                      <div className="meal-meta">
                        <span>⏱ {r.time} мин</span>
                        {state.members.map((m) => (
                          <span key={m.id} className="meal-kcal">{m.emoji} {mealKcalForMember(meal, m.id)}</span>
                        ))}
                      </div>
                    </div>
                    <span className="meal-arrow">→</span>
                  </button>
                ) : (
                  <div className="meal-card meal-empty">
                    <div className="meal-thumb meal-thumb-empty">⚠️</div>
                    <div className="meal-info">
                      <span className="meal-slot">{SLOT_LABEL[meal.slot]}</span>
                      <b>Нет безопасного блюда</b>
                      <span className="hint">{meal.emptyReason ?? 'Смягчите ограничения в профилях семьи'}</span>
                    </div>
                  </div>
                )}
              </Tilt>
            );
          })}
        </div>
      </section>

      <section className="section">
        <div className="viral-card">
          <div>
            <b>Готовить вместе — дешевле</b>
            <p>Пригласи близких: +300 баллов каждому, когда друг присоединится.</p>
          </div>
          <button
            className="btn btn-green"
            onClick={async () => {
              const code = `SYTO-${1000 + state.invited}`;
              const text = `Присоединяйся к нашему семейному меню в СЫТО 🍲 Рацион, калории и корзина из любимых магазинов — бесплатно. Код: ${code}`;
              try {
                if (navigator.share) await navigator.share({ text });
                else await navigator.clipboard.writeText(text);
              } catch { /* пользователь отменил шаринг */ }
              dispatch({ type: 'invite-create', code });
              toast('Приглашение отправлено · +300 ⭐, когда друг присоединится');
            }}
          >
            Пригласить
          </button>
        </div>
      </section>

      <RecipeSheet recipeId={recipeId} onClose={() => setRecipeId(null)} />
      <FamilySheet open={familyOpen} onClose={() => setFamilyOpen(false)} />
    </div>
  );
}
