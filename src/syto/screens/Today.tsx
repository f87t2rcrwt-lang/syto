import { useMemo, useRef, useState } from 'react';
import Shader from '../components/Shader';
import Tilt from '../components/Tilt';
import DishPhoto from '../components/DishPhoto';
import Avatar from '../components/Avatar';
import KcalDelta from '../components/KcalDelta';
import TargetsSheet from '../components/TargetsSheet';
import { Ring, useToast } from '../components/ui';
import { useStore } from '../state/store';
import {
  buildWeek, memberMacros, mealKcalForMember,
  SLOT_LABEL, DAYS, mealForMember, eatenKey, eatenKcalForMember, kcalRange,
  mealSideForMember, mealTotalGramsForMember,
} from '../lib/nutrition';
import { kcalReliability } from '../lib/science';
import {
  buildTodaySlides, classifySwipe, clampIndex, resolveSlideIndex,
  fallbackDishPhoto, SWIPE_THRESHOLD_PX, type ShowcaseSlide,
} from '../lib/showcase';
import type { MealSlot, Member } from '../lib/types';
import { RecipeSheet } from './Recipes';
import { FamilySheet } from './Family';
import { SwapSheet, type SwapTarget } from '../components/SwapSheet';

export default function Today({ go }: { go: (tab: string) => void }) {
  const { state, dispatch } = useStore();
  const toast = useToast();
  const [recipeId, setRecipeId] = useState<string | null>(null);
  const [familyOpen, setFamilyOpen] = useState(false);
  const [profileId, setProfileId] = useState<string | null>(null);
  const [swap, setSwap] = useState<SwapTarget | null>(null);
  // «Как считаем?» — персональный разбор ориентира конкретного человека.
  // Храним ID и берём свежего member из стейта: после смены активности/аппетита
  // внутри шита ориентир должен пересчитаться на глазах.
  const [targetsForId, setTargetsForId] = useState<string | null>(null);
  const targetsMember = state.members.find((m) => m.id === targetsForId) ?? null;

  const dayIndex = (new Date().getDay() + 6) % 7;
  const week = useMemo(
    () => buildWeek(state.members, state.weekSeed, state.swaps, state.planMode),
    [state.members, state.weekSeed, state.swaps, state.planMode],
  );
  const today = week[dayIndex];
  const hour = new Date().getHours();
  const greet = hour < 5 ? 'Доброй ночи' : hour < 12 ? 'Доброе утро' : hour < 18 ? 'Добрый день' : 'Добрый вечер';
  const dateStr = new Date().toLocaleDateString('ru-RU', { weekday: 'long', day: 'numeric', month: 'long' });

  const planKcal = today.reduce(
    (s, meal) => s + state.members.reduce((x, m) => x + mealKcalForMember(meal, m.id), 0),
    0,
  );

  // Прогресс дня: сколько приёмов уже отмечено «съедено» у всех членов семьи.
  // Это то самое «живое» число, которое делает hero информативным, а не пустым.
  const totalMeals = today.reduce((s, meal) => s + (meal.empty ? 0 : state.members.length), 0);
  const doneMeals = today.reduce(
    (s, meal) => s + state.members.filter((m) => state.eaten[eatenKey(dayIndex, meal.slot, m.id)]?.status === 'full').length,
    0,
  );
  const donePct = totalMeals > 0 ? Math.round((doneMeals / totalMeals) * 100) : 0;

  const buildCart = () => {
    // P1.2: пересборка сохраняет ручные позиции; далее корзина обновляется сама
    dispatch({ type: 'cart-rebuild' });
    toast('Корзина на неделю собрана — будет обновляться из меню 🧺');
    go('market');
  };

  const openProfile = (id: string) => setProfileId(id);

  /* --- Карусель блюд на сегодня: слайды, свайпы, стрелки, точки --- */
  const slides = useMemo(
    () => buildTodaySlides(today, state.members),
    [today, state.members],
  );
  const [activeSlot, setActiveSlot] = useState<MealSlot | null>(null);
  const activeIdx = resolveSlideIndex(slides, activeSlot);
  const goSlide = (i: number) => {
    const s = slides[clampIndex(i, slides.length)];
    if (s) setActiveSlot(s.slot);
  };

  // Жест: один свайп = один переход. Вертикальное движение не перехватываем —
  // это скролл страницы (touch-action: pan-y в CSS), после свайпа гасим случайный
  // click по кнопке под пальцем (например, «Готовить»).
  const dragRef = useRef<{ x: number; y: number; pointerId: number; swiped: boolean } | null>(null);
  const suppressClickRef = useRef(false);
  const onShowcasePointerDown = (e: React.PointerEvent) => {
    if (slides.length < 2) return;
    if (e.pointerType === 'mouse' && e.button !== 0) return;
    dragRef.current = { x: e.clientX, y: e.clientY, pointerId: e.pointerId, swiped: false };
  };
  const onShowcasePointerMove = (e: React.PointerEvent) => {
    const d = dragRef.current;
    if (!d || e.pointerId !== d.pointerId || d.swiped) return;
    const gesture = classifySwipe(e.clientX - d.x, e.clientY - d.y, SWIPE_THRESHOLD_PX);
    if (gesture) {
      d.swiped = true;
      goSlide(activeIdx + (gesture === 'next' ? 1 : -1));
    }
  };
  const endShowcaseDrag = () => {
    const d = dragRef.current;
    dragRef.current = null;
    if (d?.swiped) {
      suppressClickRef.current = true;
      window.setTimeout(() => { suppressClickRef.current = false; }, 450);
    }
  };
  const onShowcaseClickCapture = (e: React.MouseEvent) => {
    if (suppressClickRef.current) {
      e.preventDefault();
      e.stopPropagation();
    }
  };

  const slideCap = (s: ShowcaseSlide) =>
    s.shared ? (
      <div className="showcase-cap-row">
        <b>{s.dishes[0].recipeTitle}</b>
        <button
          className="btn btn-green btn-sm"
          onClick={() => setRecipeId(s.dishes[0].recipeId)}
        >Готовить →</button>
      </div>
    ) : (
      <>
        <b>У каждого своё блюдо</b>
        <div className="dinner-individual">
          {s.dishes.slice(0, 3).map((d) => {
            const m = state.members.find((x) => x.id === d.memberId);
            return m ? (
              <button key={d.memberId} className="dinner-person" onClick={() => openProfile(m.id)}>
                <Avatar member={m} size={22} />
                <span>{d.recipeTitle}</span>
              </button>
            ) : null;
          })}
          {s.dishes.length > 3 && <span className="hint">и ещё {s.dishes.length - 3}</span>}
        </div>
      </>
    );

  // Эмодзи-метки приёмов пищи для мини-строки в hero (крупный визуальный якорь:
  // ребёнок тапает «Обед» — открывается обед)
  const slotEmoji: Record<MealSlot, string> = { breakfast: '🌅', lunch: '🍲', dinner: '🌙', snack: '🍎' };
  const showcaseRef = useRef<HTMLElement>(null);
  // Тап по мини-карточке в hero: переключаем слайд и подводим карусель к экрану
  const pickHeroMeal = (slot: MealSlot) => {
    setActiveSlot(slot);
    requestAnimationFrame(() => {
      showcaseRef.current?.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
    });
  };

  // «Готовить →» из hero: открываем блюдо активного приёма пищи
  const cookNow = () => {
    const s = slides[activeIdx];
    if (!s || s.dishes.length === 0) return;
    setRecipeId(s.dishes[0].recipeId);
  };

  // Наше фото блюда: если семья загрузила фото — показываем его вместо стокового
  const photoFor = (s: ShowcaseSlide): string | undefined => {
    const id = s.dishes[0]?.recipeId;
    return (id && state.familyDishPhotos[id]) || s.photo;
  };

  return (
    <div className="screen">
      <section className="hero">
        <Shader seed={2} />
        <div className="hero-inner">
          <div className="hero-top">
            <span className="hero-greet">{greet} · {dateStr}</span>
            <button className="hero-family" onClick={() => { setProfileId(null); setFamilyOpen(true); }} title="Вся семья">
              {state.members.map((m) => (
                <span key={m.id} className="hero-family-avatar"><Avatar member={m} size={28} /></span>
              ))}
              <i>＋</i>
            </button>
          </div>
          <h1 className="hero-title">Что готовим<br /><em>сегодня?</em></h1>
          <p className="hero-sub">
            План на сегодня для {state.members.length} человек · ≈{planKcal.toLocaleString('ru-RU')} ккал на всех
          </p>
          {/* Мини-карточки приёмов пищи: hero перестаёт быть пустым — сразу видно
              весь день одним взглядом, тап открывает блюдо в карусели ниже */}
          {slides.length > 0 && (
            <div className="hero-meals">
              {slides.map((s) => (
                <button
                  key={s.slot}
                  className={'hero-meal' + (s.slot === slides[activeIdx].slot ? ' on' : '')}
                  onClick={() => pickHeroMeal(s.slot)}
                  aria-label={`${SLOT_LABEL[s.slot]}: ${s.dishes[0]?.recipeTitle ?? ''}`}
                >
                  <i aria-hidden>{slotEmoji[s.slot]}</i>
                  <span>
                    <b>{SLOT_LABEL[s.slot]}</b>
                    <small>{s.dishes[0]?.recipeTitle ?? '—'}</small>
                  </span>
                </button>
              ))}
            </div>
          )}
          {/* Прогресс дня: отмечено съеденным — видно, что план живёт, а не висит статично */}
          {totalMeals > 0 && (
            <div className="hero-progress" aria-label={`Отмечено ${doneMeals} из ${totalMeals} приёмов`}>
              <div className="hero-progress-bar"><i style={{ width: `${donePct}%` }} /></div>
              <span>Отмечено {doneMeals} из {totalMeals} приёмов · {donePct}%</span>
            </div>
          )}
          <div className="hero-cta-row">
            <button className="btn btn-green hero-cta" onClick={cookNow}>
              Готовить →
            </button>
            <button className="btn btn-dark hero-cta" onClick={buildCart}>
              🧺 Корзина на неделю
            </button>
          </div>
        </div>
      </section>

      <section
        ref={showcaseRef}
        className="showcase"
        onPointerDown={onShowcasePointerDown}
        onPointerMove={onShowcasePointerMove}
        onPointerUp={endShowcaseDrag}
        onPointerCancel={endShowcaseDrag}
        onPointerLeave={endShowcaseDrag}
        onClickCapture={onShowcaseClickCapture}
        role="region"
        aria-roledescription="карусель"
        aria-label="Блюда на сегодня"
      >
        {slides.length === 0 ? (
          <>
            <Tilt max={4}>
              <img className="showcase-photo" src={fallbackDishPhoto()} alt="Блюдо" draggable={false} />
            </Tilt>
            <div className="showcase-cap">
              <span className="meal-slot">Сегодня</span>
              <div className="showcase-cap-row">
                <b>Не удалось подобрать безопасное блюдо</b>
              </div>
              <p className="hint">Проверьте аллергии в профилях семьи.</p>
            </div>
          </>
        ) : (
          <>
            {/* Фотографии едут в треке; подпись вынесена ОТДЕЛЬНЫМ слоем над тёмным
                скримом (внутри трека её бы «утопил» stacking context от transform) */}
            <div className="showcase-track" style={{ transform: `translateX(-${activeIdx * 100}%)` }}>
              {slides.map((s, i) => {
                const photo = photoFor(s);
                return (
                  <div
                    className="showcase-slide"
                    key={s.slot}
                    aria-hidden={i !== activeIdx}
                  >
                    {photo && (
                      <Tilt max={4}>
                        {/* активный слайд — eager (LCP), остальные лениво: не грузим 4 фото сразу */}
                        <img
                          className="showcase-photo"
                          src={photo}
                          alt={SLOT_LABEL[s.slot]}
                          draggable={false}
                          loading={i === activeIdx ? 'eager' : 'lazy'}
                          decoding="async"
                        />
                      </Tilt>
                    )}
                  </div>
                );
              })}
            </div>
            <div className="showcase-cap">
              <span className="meal-slot">{SLOT_LABEL[slides[activeIdx].slot]} · сегодня</span>
              {slideCap(slides[activeIdx])}
            </div>
            {slides.length > 1 && (
              <>
                <button
                  type="button"
                  className="showcase-arrow prev"
                  aria-label="Предыдущий приём пищи"
                  disabled={activeIdx === 0}
                  onClick={() => goSlide(activeIdx - 1)}
                >‹</button>
                <button
                  type="button"
                  className="showcase-arrow next"
                  aria-label="Следующий приём пищи"
                  disabled={activeIdx === slides.length - 1}
                  onClick={() => goSlide(activeIdx + 1)}
                >›</button>
                <div className="showcase-dots" role="tablist" aria-label="Приёмы пищи">
                  {slides.map((s, i) => (
                    <button
                      key={s.slot}
                      type="button"
                      role="tab"
                      aria-selected={i === activeIdx}
                      aria-label={`${SLOT_LABEL[s.slot]} · слайд ${i + 1} из ${slides.length}`}
                      className={i === activeIdx ? 'on' : ''}
                      onClick={() => goSlide(i)}
                    />
                  ))}
                </div>
              </>
            )}
          </>
        )}
      </section>

      {/* Чипсы приёмов пищи (как категории у Food.ru): ребёнок тапает «Обед» — видит обед */}
      {slides.length > 1 && (
        <div className="meal-chips" role="tablist" aria-label="Приёмы пищи">
          {slides.map((s, i) => (
            <button
              key={s.slot}
              role="tab"
              aria-selected={i === activeIdx}
              className={'meal-chip' + (i === activeIdx ? ' on' : '')}
              onClick={() => goSlide(i)}
            >
              {SLOT_LABEL[s.slot]}
            </button>
          ))}
        </div>
      )}

      <section className="section">
        <div className="section-head">
          <h2>Ориентиры на сегодня</h2>
          <span className="hint">у каждого свой</span>
        </div>
        <div className="target-cards">
          {state.members.map((m) => {
            const macros = memberMacros(m);
            const range = kcalRange(m);
            const rel = kcalReliability(m);
            const eaten = today.reduce(
              (s, meal) => s + eatenKcalForMember(meal, m.id, state.eaten[eatenKey(dayIndex, meal.slot, m.id)]),
              0,
            );
            return (
              <button key={m.id} className="target-card" onClick={() => setTargetsForId(m.id)} title={`Как считаем ориентир: ${m.name}`}>
                <Ring value={eaten} max={macros.kcal} size={56} stroke={6} label={<Avatar member={m} size={36} />} />
                <div className="target-info">
                  <b>{m.name} {rel.status === 'needs-specialist' && <span aria-hidden>🩺</span>}</b>
                  <span className="target-range">{range[0].toLocaleString('ru-RU')}–{range[1].toLocaleString('ru-RU')} ккал/день</span>
                  <span className="target-fact">
                    сегодня {eaten.toLocaleString('ru-RU')} ккал · Б {macros.p} · Ж {macros.f} · У {macros.c}
                  </span>
                </div>
                <span className="target-how" aria-hidden>как считаем ›</span>
              </button>
            );
          })}
        </div>
        <p className="hint">
          Ориентир у каждого свой: возраст, вес, активность, цель. Нажми на человека —
          покажем, из чего он сложился, и дадим ручки настройки под него.
        </p>
      </section>

      <section className="section">
        <div className="section-head">
          <h2>Меню · {DAYS[dayIndex]}</h2>
          <button className="link" onClick={() => go('week')}>Вся неделя →</button>
        </div>
        <div className="meal-list">
          {today.map((meal) => {
            const sharedR = meal.shared ? mealForMember(meal, state.members[0].id) : null;
            return (
              <Tilt key={meal.slot}>
                {sharedR ? (
                  <div className="meal-card-wrap">
                    <button className="meal-card" onClick={() => setRecipeId(sharedR.id)}>
                      <div className="meal-thumb"><DishPhoto recipe={sharedR} size={64} /></div>
                      <div className="meal-info">
                        <span className="meal-slot">{SLOT_LABEL[meal.slot]} · на всех</span>
                        <b>{sharedR.title}</b>
                        <div className="meal-meta">
                          <span>⏱ {sharedR.time} мин</span>
                          {state.members.map((m) => (
                            <span key={m.id} className="meal-kcal" title={`${mealTotalGramsForMember(meal, m.id)} г`}>
                              {m.emoji} {mealKcalForMember(meal, m.id)} ккал · {mealTotalGramsForMember(meal, m.id)} г <KcalDelta meal={meal} memberId={m.id} />
                            </span>
                          ))}
                        </div>
                      </div>
                      <span className="meal-arrow">→</span>
                    </button>
                    {/* «+ блюдо» — тоже полноценный рецепт: открывается тем же тапом */}
                    {(() => {
                      const side = mealSideForMember(meal, state.members[0].id);
                      return side ? (
                        <button className="meal-side-btn" onClick={() => setRecipeId(side.id)} title={`Рецепт дополнения: ${side.title}`}>
                          <span className="meal-side">+ {side.title}</span>
                          <i className="plan-side-go">рецепт ›</i>
                        </button>
                      ) : null;
                    })()}
                    <button
                      className="meal-swap-mini"
                      onClick={() => setSwap({ day: dayIndex, slot: meal.slot, scope: null })}
                      title="Заменить блюдо"
                      aria-label={`Заменить блюдо · ${SLOT_LABEL[meal.slot]}`}
                    >⇄</button>
                  </div>
                ) : (
                  <div className="meal-card meal-individual-card">
                    <div className="meal-info" style={{ width: '100%' }}>
                      <span className="meal-slot">{SLOT_LABEL[meal.slot]} · у каждого своё</span>
                      {state.members.map((m) => {
                        const r = mealForMember(meal, m.id);
                        const rec = state.eaten[eatenKey(dayIndex, meal.slot, m.id)];
                        return (
                          <div key={m.id} className="individual-row">
                            <button className="individual-person" onClick={() => openProfile(m.id)}>
                              <Avatar member={m} size={26} />
                              <b>{r ? r.title : '⚠️ нет безопасного блюда'}</b>
                              <span className="hint">{r ? `${mealKcalForMember(meal, m.id)} ккал` : ''}</span>
                            </button>
                            {r && (
                              <>
                                <button
                                  className={'eaten-btn' + (rec?.status === 'full' ? ' on' : '')}
                                  onClick={() => dispatch({
                                    type: 'eaten-set',
                                    day: dayIndex,
                                    slot: meal.slot,
                                    memberId: m.id,
                                    record: rec?.status === 'full' ? null : { status: 'full' },
                                  })}
                                  title="Отметить съеденным"
                                >✓</button>
                                <button
                                  className="swap-btn"
                                  onClick={() => setSwap({ day: dayIndex, slot: meal.slot, scope: m.id })}
                                  title={`Заменить блюдо для ${m.name}`}
                                  aria-label={`Заменить блюдо для ${m.name}`}
                                >⇄</button>
                              </>
                            )}
                          </div>
                        );
                      })}
                    </div>
                  </div>
                )}
              </Tilt>
            );
          })}
        </div>
        <p className="hint">Кнопка ⇄ меняет блюдо. Сначала выбери кому — всей семье или одному человеку.</p>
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

      <RecipeSheet recipeId={recipeId} onClose={() => setRecipeId(null)} onNavigate={setRecipeId} />
      <SwapSheet target={swap} onClose={() => setSwap(null)} />
      <FamilySheet open={familyOpen || !!profileId} onClose={() => { setFamilyOpen(false); setProfileId(null); }} initialMemberId={profileId} />
      <TargetsSheet member={targetsMember} onClose={() => setTargetsForId(null)} />
    </div>
  );
}
