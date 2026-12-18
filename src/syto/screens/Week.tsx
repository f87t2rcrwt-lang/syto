import { useEffect, useMemo, useState, useSyncExternalStore } from 'react';
import { useToast } from '../components/ui';
import DishPhoto from '../components/DishPhoto';
import Avatar from '../components/Avatar';
import KcalDelta from '../components/KcalDelta';
import { SwapSheet, type SwapTarget } from '../components/SwapSheet';
import ArchiveSheet from '../components/ArchiveSheet';
import { useStore } from '../state/store';
import {
  buildWeek, memberKcal, mealKcalForMember,
  SLOT_LABEL, DAYS, mealForMember, mealSideForMember, mealTotalGramsForMember, mealSharedSide,
} from '../lib/nutrition';
import { shareWeekUrl, readWeekFromUrl, clearWeekFromUrl } from '../lib/weekShare';
import { RecipeSheet } from './Recipes';
import type { Member, PlanMode } from '../lib/types';

/** Крупный и понятный переключатель режима плана (можно нажать в 2 года). */
function ModeSwitch({ mode, onPick }: { mode: PlanMode; onPick: (m: PlanMode) => void }) {
  const opts: { v: PlanMode; icon: string; label: string; sub: string }[] = [
    { v: 'shared', icon: '🍲', label: 'Одно на всех', sub: 'готовить проще' },
    { v: 'personal', icon: '🎨', label: 'Каждому своё', sub: 'личное меню' },
  ];
  return (
    <div className="mode-switch">
      {opts.map((o) => (
        <button
          key={o.v}
          className={'mode-card' + (mode === o.v ? ' on' : '')}
          onClick={() => onPick(o.v)}
          aria-pressed={mode === o.v}
        >
          <span className="mode-icon">{o.icon}</span>
          <b>{o.label}</b>
          <span>{o.sub}</span>
        </button>
      ))}
    </div>
  );
}

/** Реакция на широкий экран: медиа-запрос через useSyncExternalStore (без эффекта и каскадов). */
const wideMQ = '(min-width: 1024px)';
function subscribeWide(cb: () => void): () => void {
  const mq = window.matchMedia(wideMQ);
  mq.addEventListener('change', cb);
  return () => mq.removeEventListener('change', cb);
}
function useWideScreen(): boolean {
  return useSyncExternalStore(
    subscribeWide,
    () => window.matchMedia(wideMQ).matches,
    () => false,
  );
}

const ALL_DAYS = [0, 1, 2, 3, 4, 5, 6];

export default function Week({ go }: { go: (tab: string) => void }) {
  const { state, dispatch } = useStore();
  const toast = useToast();
  const [swap, setSwap] = useState<SwapTarget | null>(null);
  const [recipeId, setRecipeId] = useState<string | null>(null);
  const [archiveOpen, setArchiveOpen] = useState(false);
  // null = вся семья; иначе id участника (чей план показываем)
  const [viewMemberId, setViewMemberId] = useState<string | null>(null);

  const todayIdx = (new Date().getDay() + 6) % 7;
  const wide = useWideScreen();
  // На широком экране информация должна быть видна в КАЖДОЙ карточке дня:
  // раскрыты все 7 дней. На узком — классический аккордеон, открыт только сегодня.
  // Начальное состояние сразу по режиму экрана; смена режима — корректировка
  // состояния прямо в рендере (документированный паттерн React).
  const [openDays, setOpenDays] = useState<Set<number>>(() => new Set(wide ? ALL_DAYS : [todayIdx]));
  const [prevWide, setPrevWide] = useState(wide);
  if (prevWide !== wide) {
    setPrevWide(wide);
    setOpenDays(wide ? new Set(ALL_DAYS) : new Set([todayIdx]));
  }
  const toggleDay = (day: number) => {
    setOpenDays((prev) => {
      const next = new Set(prev);
      if (next.has(day)) next.delete(day);
      else next.add(day);
      return next;
    });
  };

  const week = useMemo(
    () => buildWeek(state.members, state.weekSeed, state.swaps, state.planMode),
    [state.members, state.weekSeed, state.swaps, state.planMode],
  );

  // Если в URL есть ?week=... — применяем неделю из ссылки (один раз за визит)
  useEffect(() => {
    const shared = readWeekFromUrl();
    if (!shared) return;
    clearWeekFromUrl();
    if (shared.seed === state.weekSeed && shared.mode === state.planMode) return;
    dispatch({ type: 'week-load', seed: shared.seed, swaps: shared.swaps, planMode: shared.mode });
    toast('Применена неделя из ссылки ✓');
  }, []);

  const viewMember: Member | null = state.members.find((m) => m.id === viewMemberId) ?? null;

  const weekCart = () => {
    // P1.2: пересборка сохраняет ручные позиции пользователя; далее корзина
    // сама пересчитывается при каждом изменении меню (cartAuto)
    dispatch({ type: 'cart-rebuild' });
    toast('Корзина на неделю собрана — будет обновляться из меню 🧺');
    go('market');
  };

  const pickMode = (m: PlanMode) => {
    dispatch({ type: 'plan-mode', mode: m });
    toast(m === 'personal' ? 'У каждого своё меню 🎨' : 'Одно меню на всех 🍲');
  };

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
          <span>приёмов готово</span>
        </div>
      </div>

      {/* Режим плана: общее меню или личное для каждого (аллергены учитываются всегда) */}
      <div className="section" style={{ paddingTop: 0 }}>
        <ModeSwitch mode={state.planMode} onPick={pickMode} />
        <p className="hint">
          {state.planMode === 'personal'
            ? 'У каждого своё меню. Аллергии и «что не ест» по-прежнему исключены у каждого.'
            : 'Одно блюдо на всех, если это безопасно. Кому-то своё блюдо можно дать кнопкой ⇄ под его именем.'}
        </p>
      </div>

      {/* Переключатель: семья / конкретный человек (чей план смотреть) */}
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
          <b>⚠️ На {emptyCount} {emptyCount === 1 ? 'приём' : emptyCount < 5 ? 'приёма' : 'приёмов'} не нашлось безопасного блюда</b>
          <p>Проверьте аллергии и «что не ест» в профилях семьи.</p>
        </div>
      )}
      {state.planMode === 'shared' && individualCount > 0 && (
        <div className="week-info">
          ℹ️ {individualCount} приёмов с личными блюдами — кому-то своё меню вместо общего.
        </div>
      )}

      <div className="week-actions">
        <button className="btn btn-ghost" onClick={() => { dispatch({ type: 'reroll' }); toast('Меню пересобрано 🎲'); }}>
          🎲 Другое меню
        </button>
        <button className="btn btn-green" onClick={weekCart}>🧺 Корзина на неделю</button>
        <button
          className="btn btn-ghost"
          onClick={() => {
            const id = 'w' + Date.now();
            dispatch({
              type: 'favweek-save',
              week: {
                id,
                name: `Неделя · ${new Date().toLocaleDateString('ru-RU', { day: 'numeric', month: 'short' })}`,
                seed: state.weekSeed,
                swaps: state.swaps,
                planMode: state.planMode,
                savedAt: new Date().toISOString(),
              },
            });
            toast('Неделька сохранена в любимые ♡ — повторим её в любой момент');
          }}
        >
          ♡ Сохранить как любимую
        </button>
        {/* Сохранить неделю в архив (история: план vs съедено) — теперь с фото недели */}
        <button className="btn btn-ghost" onClick={() => setArchiveOpen(true)}>
          📸 В архив
        </button>
      </div>

      {/* Шеринг недели ссылкой — виральная петля «покажи меню подруге» */}
      <div className="share-card">
        <div className="share-card-head">
          <span className="share-card-emoji" aria-hidden>🔗</span>
          <div className="share-card-title">
            <b>Показать меню подруге</b>
            <span>ссылка откроет эту же неделю — ей останется нажать «Начать»</span>
          </div>
        </div>
        <div className="share-card-actions">
          {/* Одна кнопка «Поделиться…»: система сама предложит копирование,
              если нативного шеринга нет — отдельная кнопка «Копировать» не нужна */}
          <button
            className="btn btn-green"
            onClick={async () => {
              const url = shareWeekUrl({ seed: state.weekSeed, swaps: state.swaps, mode: state.planMode });
              const text = `СЫТО — наша неделька. Открой ссылку и увидишь то же меню: ${url}`;
              try {
                if (navigator.share) await navigator.share({ title: 'СЫТО · неделя', text, url });
                else {
                  try { await navigator.clipboard.writeText(url); toast('Ссылка на неделю скопирована ✓'); }
                  catch { toast('Скопируйте ссылку из адресной строки'); }
                }
              } catch { /* отмена */ }
            }}
          >📤 Поделиться…</button>
        </div>
        <p className="hint">Ссылка кодирует меню недели (seed, замены, режим). Работает даже для тех, у кого ещё нет СЫТО: откроется приветствие, неделя применится сама.</p>
      </div>

      {state.favWeeks.length > 0 && (
        <section className="section favweeks">
          <div className="section-head"><h2>Любимые недели</h2><span className="hint">нажмите «Повторить»</span></div>
          {state.favWeeks.map((w) => (
            <div key={w.id} className="favweek-row">
              <div className="favweek-info">
                <b>♡ {w.name}</b>
                <span>
                  {new Date(w.savedAt).toLocaleDateString('ru-RU')} · {w.planMode === 'personal' ? 'каждому своё' : 'одно на всех'}
                </span>
              </div>
              <div className="favweek-actions">
                <button
                  className={'btn btn-sm ' + (w.seed === state.weekSeed && w.planMode === state.planMode ? 'btn-ghost' : 'btn-green')}
                  onClick={() => {
                    dispatch({ type: 'favweek-apply', id: w.id });
                    toast(`Повторяем «${w.name}» — меню той же недели 🗓`);
                    window.scrollTo({ top: 0 });
                  }}
                >
                  Повторить
                </button>
                <button className="icon-btn" onClick={() => { dispatch({ type: 'favweek-remove', id: w.id }); toast('Удалено из любимых'); }} aria-label="Удалить">✕</button>
              </div>
            </div>
          ))}
          <p className="hint">Сохраняется seed + замены + режим. Если профили семьи изменились, СЫТО сама подберёт безопасные блюда под каждого.</p>
        </section>
      )}

      <div className="week-list">
        {week.map((meals, day) => {
          const kcal = viewMember
            ? meals.reduce((s, mm) => s + mealKcalForMember(mm, viewMember.id), 0)
            : meals.reduce(
                (s, mm) => s + state.members.reduce((x, m) => x + mealKcalForMember(mm, m.id), 0), 0,
              );
          const dayEmpty = meals.filter((mm) => (viewMember ? !mm.byMember[viewMember.id] : mm.empty)).length;
          const open = openDays.has(day);
          return (
            <div key={day} className={'day-card' + (open ? ' day-open' : '') + (day === todayIdx ? ' day-today' : '')}>
              <button className="day-head" onClick={() => toggleDay(day)} aria-expanded={open}>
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
                      // Личный план человека: его блюдо + замена только ему
                      const r = mealForMember(meal, viewMember.id);
                      return (
                        <div key={meal.slot} className={'day-meal' + (!r ? ' day-meal-empty' : '')}>
                          {r ? (
                            <>
                              <button className="day-meal-main" onClick={() => setRecipeId(r.id)}>
                                <span className="day-meal-thumb"><DishPhoto recipe={r} size={44} /></span>
                                <div>
                                  <span className="meal-slot">{SLOT_LABEL[meal.slot]}</span>
                                  <b>{r.title}</b>
                                  <div className="day-meal-meta">
                                    <span>{mealTotalGramsForMember(meal, viewMember.id)} г</span>
                                    <span>{mealKcalForMember(meal, viewMember.id)} ккал</span>
                                    <KcalDelta meal={meal} memberId={viewMember.id} />
                                  </div>
                                </div>
                              </button>
                              {/* «+ блюдо» — тоже полноценный рецепт: открывается тем же тапом */}
                              {(() => {
                                const sd = mealSideForMember(meal, viewMember.id);
                                return sd ? (
                                  <button className="day-meal-side" onClick={() => setRecipeId(sd.id)} title={`Рецепт дополнения: ${sd.title}`}>
                                    <span className="meal-side">+ {sd.title}</span>
                                    <i className="plan-side-go">рецепт ›</i>
                                  </button>
                                ) : null;
                              })()}
                              <button className="swap-btn" onClick={() => setSwap({ day, slot: meal.slot, scope: viewMember.id })} title="Заменить блюдо себе">⇄</button>
                            </>
                          ) : (
                            <div className="day-meal-empty-card">
                              <span className="meal-slot">{SLOT_LABEL[meal.slot]}</span>
                              <b>⚠️ Нет безопасного блюда</b>
                              <button className="btn btn-ghost btn-sm" onClick={() => setSwap({ day, slot: meal.slot, scope: viewMember.id })}>
                                Выбрать вручную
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
                              <span className="day-meal-thumb"><DishPhoto recipe={sharedR} size={44} /></span>
                              <div>
                                <span className="meal-slot">{SLOT_LABEL[meal.slot]} · на всех</span>
                                <b>{sharedR.title}</b>
                                <div className="day-meal-meta">
                                  {state.members.map((m) => (
                                    <span key={m.id} title={`${mealKcalForMember(meal, m.id)} ккал`}>{m.emoji} {mealTotalGramsForMember(meal, m.id)} г · {mealKcalForMember(meal, m.id)} ккал <KcalDelta meal={meal} memberId={m.id} /></span>
                                  ))}
                                </div>
                              </div>
                            </button>
                            {/* «+ блюдо» на всех — тоже полноценный рецепт */}
                            {(() => {
                              const sd = mealSharedSide(meal);
                              return sd ? (
                                <button className="day-meal-side" onClick={() => setRecipeId(sd.id)} title={`Рецепт дополнения: ${sd.title}`}>
                                  <span className="meal-side">+ {sd.title}</span>
                                  <i className="plan-side-go">рецепт ›</i>
                                </button>
                              ) : null;
                            })()}
                            <button className="swap-btn" onClick={() => setSwap({ day, slot: meal.slot, scope: null })} title="Заменить блюдо на всех">⇄</button>
                            {/* Личное блюдо поверх общего: по кнопке на человеке */}
                            <div className="day-meal-personal">
                              {state.members.map((m) => {
                                const own = mealForMember(meal, m.id);
                                const isOwn = own && own.id !== sharedR.id;
                                return (
                                  <button
                                    key={m.id}
                                    className={'personal-chip' + (isOwn ? ' own' : '')}
                                    onClick={() => setSwap({ day, slot: meal.slot, scope: m.id })}
                                    title={isOwn ? `У ${m.name} своё блюдо · нажми, чтобы поменять` : `Дать ${m.name} отдельное блюдо`}
                                  >
                                    <Avatar member={m} size={16} />
                                    <span>{m.name}</span>
                                    <i>{isOwn ? ' своё ⇄' : '⇄'}</i>
                                  </button>
                                );
                              })}
                            </div>
                          </>
                        ) : (
                          <div className="day-meal-individual">
                            <span className="meal-slot">{SLOT_LABEL[meal.slot]} · у каждого своё</span>
                            {state.members.map((m) => {
                              const r = mealForMember(meal, m.id);
                              return (
                                <div key={m.id} className="individual-row">
                                  <button className="individual-person" onClick={() => setViewMemberId(m.id)}>
                                    <Avatar member={m} size={22} />
                                    <b>{r ? r.title : '⚠️ нет безопасного блюда'}</b>
                                    <span className="hint">{r ? `${mealTotalGramsForMember(meal, m.id)} г · ${mealKcalForMember(meal, m.id)} ккал` : ''}</span>
                                    {r && <KcalDelta meal={meal} memberId={m.id} />}
                                  </button>
                                  {r && (
                                    <button className="swap-btn" onClick={() => setSwap({ day, slot: meal.slot, scope: m.id })} title={`Заменить для ${m.name}`}>⇄</button>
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

      <SwapSheet target={swap} onClose={() => setSwap(null)} />
      <RecipeSheet recipeId={recipeId} onClose={() => setRecipeId(null)} onNavigate={setRecipeId} />
      <ArchiveSheet open={archiveOpen} onClose={() => setArchiveOpen(false)} />
    </div>
  );
}
