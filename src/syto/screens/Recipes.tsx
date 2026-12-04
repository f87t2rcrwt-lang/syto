import { useMemo, useRef, useState } from 'react';
import { Sheet, Chip, MacroBar, useToast } from '../components/ui';
import DishVisual from '../components/DishVisual';
import ProdGlyph from '../components/ProdGlyph';
import Tilt from '../components/Tilt';
import StepScene, { sceneFor } from '../components/StepScene';
import StepTimer, { parseDuration } from '../components/StepTimer';
import CookMode from '../components/CookMode';
import { kcalFor, colorFor } from '../lib/dishArt';
import { useStore } from '../state/store';
import { RECIPES, recipeById } from '../data/recipes';
import { DISH_PHOTOS } from '../data/dishPhotos';
import {
  PRODUCTS, ALLERGEN_CATALOG, ALLERGEN_SOURCE_LABELS,
  DEMO_ALLERGEN_SOURCE, DEMO_ALLERGEN_CHECKED_AT,
} from '../data/products';
import {
  memberKcal, recipeToCart, recipeSafeForFamily, recipeAllergenStatus, SLOT_LABEL, SLOT_SHARE,
  blockedFor, softHitFor, buildWeek, cookDeduction,
} from '../lib/nutrition';
import { resizeImageFile } from '../lib/photoResize';
import type { MealSlot, Recipe } from '../lib/types';

const FILTERS = ['все', 'фитнес', 'детское', 'быстро', 'вегетарианское'];
const SLOT_FILTERS: { v: MealSlot | 'all'; label: string }[] = [
  { v: 'all', label: 'Всё' },
  { v: 'breakfast', label: 'Завтраки' },
  { v: 'lunch', label: 'Обеды' },
  { v: 'dinner', label: 'Ужины' },
  { v: 'snack', label: 'Перекусы' },
];
/* Плитки-категории как на главной Food.ru: живое фото + тёмный скрим + белая подпись */
const SLOT_TILES: { v: MealSlot; label: string; photo: string }[] = [
  { v: 'breakfast', label: 'Завтраки', photo: DISH_PHOTOS['syrniki'] ?? '' },
  { v: 'lunch', label: 'Обеды', photo: DISH_PHOTOS['shchi'] ?? '' },
  { v: 'dinner', label: 'Ужины', photo: DISH_PHOTOS['baked-chicken-veg'] ?? '' },
  { v: 'snack', label: 'Перекусы', photo: DISH_PHOTOS['baked-apple'] ?? '' },
];

export default function Recipes({ query, onQuery }: { query: string; onQuery: (v: string) => void }) {
  const { state } = useStore();
  const [filter, setFilter] = useState('все');
  const [slot, setSlot] = useState<MealSlot | 'all'>('all');
  const [openId, setOpenId] = useState<string | null>(null);

  const list = useMemo(
    () =>
      RECIPES.filter(
        (r) =>
          (slot === 'all' || r.slot === slot) &&
          (filter === 'все' || r.tags.includes(filter)) &&
          (query.trim() === '' || r.title.toLowerCase().includes(query.trim().toLowerCase())),
      ),
    [query, filter, slot],
  );

  return (
    <div className="screen">
      <div className="page-head">
        <h1>Рецепты</h1>
        <p>Пошаговые, с граммовками под вашу семью</p>
      </div>
      <div className="search">
        <span>🔎</span>
        <input value={query} onChange={(e) => onQuery(e.target.value)} placeholder="Найти блюдо…" />
      </div>
      {/* Плитки-категории приёмов пищи — как «Приготовить сегодня» на Food.ru */}
      <div className="cat-tiles" role="group" aria-label="Приёмы пищи">
        {SLOT_TILES.map((s) => (
          <button
            key={s.v}
            className={'cat-tile' + (slot === s.v ? ' cat-tile-on' : '')}
            onClick={() => setSlot(slot === s.v ? 'all' : s.v)}
            aria-label={`Показать рецепты: ${s.label}`}
          >
            {s.photo && <span className="cat-tile-img" style={{ backgroundImage: `url(${s.photo})` }} aria-hidden="true" />}
            <i className="cat-tile-label">{s.label}</i>
          </button>
        ))}
      </div>
      <div className="chips chips-scroll">
        {SLOT_FILTERS.map((s) => (
          <Chip key={s.v} active={slot === s.v} onClick={() => setSlot(s.v)}>{s.label}</Chip>
        ))}
      </div>
      <div className="chips chips-scroll">
        {FILTERS.map((f) => (
          <Chip key={f} active={filter === f} onClick={() => setFilter(f)}>{f}</Chip>
        ))}
      </div>
      <div className="recipe-grid">
        {list.map((r) => {
          // Кому можно: учитываем и жёсткие блоки, и «не ест» (мягкие)
          const hardBlocked = state.members.filter((m) => blockedFor(r, m));
          const softBlocked = state.members.filter((m) => !blockedFor(r, m) && softHitFor(r, m));
          const fitLine = hardBlocked.length > 0
            ? `⛔ Нельзя: ${hardBlocked.map((m) => m.name).join(', ')}`
            : softBlocked.length > 0
              ? `⚠️ Не всем: ${softBlocked.map((m) => m.name).join(', ')}`
              : '✅ Можно всей семье';
          const fitTone = hardBlocked.length > 0 ? ' fit-hard' : softBlocked.length > 0 ? ' fit-warn' : ' fit-ok';
          // Живое фото блюда (если есть) — крупный прямоугольник, как в ленте Food.ru;
          // без фото — иллюстрация-тарелка на тёплом градиенте
          const photo = DISH_PHOTOS[r.id];
          return (
            <Tilt key={r.id}>
            <button className="recipe-card" onClick={() => setOpenId(r.id)}>
              <div
                className={'recipe-thumb' + (photo ? ' photo-thumb' : '')}
                style={photo ? undefined : { background: `radial-gradient(120% 95% at 50% 0%, #ffffff 0%, ${colorFor(r.ingredients[0]?.productId ?? 'rice')}2e 120%)` }}
              >
                {photo ? (
                  <img className="recipe-photo" src={photo} alt={r.title} loading="lazy" draggable={false} />
                ) : (
                  <DishVisual recipe={r} size={150} />
                )}
                {/* Плашки на фото — как в ленте рецептов Food.ru: белая категория слева, тёмное время справа */}
                <i className="recipe-slot-chip">{SLOT_LABEL[r.slot]}</i>
                <i className="recipe-time-chip">⏱ {r.time} мин</i>
              </div>
              <b>{r.title}</b>
              <div className="recipe-meta">
                <span>{r.kcal100} ккал/100 г</span>
              </div>
              <div className="recipe-nutri">
                <span className="n-p">Б {r.p100}</span>
                <span className="n-f">Ж {r.f100}</span>
                <span className="n-c">У {r.c100}</span>
                <span className="n-steps">👣 {r.steps.length} шагов</span>
              </div>
              <div className="recipe-tags">
                {r.tags.slice(0, 2).map((t) => <i key={t} className="tag">{t}</i>)}
              </div>
              <i className={'recipe-fit' + fitTone}>{fitLine}</i>
            </button>
            </Tilt>
          );
        })}
        {list.length === 0 && <p className="hint">Ничего не нашлось — попробуйте другой запрос.</p>}
      </div>
      <RecipeSheet recipeId={openId} onClose={() => setOpenId(null)} />
    </div>
  );
}

/**
 * Аллергенная сводка рецепта (ТЗ п.13–14, п.19): статусы по 16 категориям каталога,
 * источник сведений и дата проверки, честная оговорка о перекрёстном загрязнении.
 * Главное — вверху крупно и коротко; полные объяснения — в раскрытии (не теряется честность,
 * но блюдо не «утопает» в юридическом тексте).
 */
export function AllergenSummary({ recipe }: { recipe: Recipe }) {
  const contains: string[] = [];
  const may: string[] = [];
  const unknown: string[] = [];
  for (const a of ALLERGEN_CATALOG) {
    const st = recipeAllergenStatus(recipe, a.tag);
    if (st === 'contains') contains.push(a.label);
    else if (st === 'may-contain') may.push(a.label);
    else if (st === 'unknown') unknown.push(a.label);
  }
  return (
    <div className="allergen-summary">
      <b>Аллергены</b>
      {contains.length > 0 ? (
        <p><span className="tag tag-warn">⚠ Содержит</span> <b>{contains.join(', ')}</b></p>
      ) : (
        <p><span className="tag tag-ok">✓ Не найдены</span> в проверенном составе этого каталога (НЕ абсолютная гарантия)</p>
      )}
      {may.length > 0 && <p>⚠ Следы: {may.join(', ')}</p>}
      {unknown.length > 0 && <p>⚠ Состав не подтверждён: {unknown.join(', ')}</p>}
      <details className="allergen-details">
        <summary>Откуда данные и почему важно проверять упаковку</summary>
        <p className="hint">
          Источник сведений: {ALLERGEN_SOURCE_LABELS[DEMO_ALLERGEN_SOURCE]} (проверено {DEMO_ALLERGEN_CHECKED_AT}) — НЕ этикетка производителя.
          {' '}Информации о перекрёстном загрязнении нет — это не доказательство безопасности.
          {' '}Всегда проверяйте состав на упаковке: приложение не гарантирует отсутствие аллергенов и не заменяет консультацию врача.
        </p>
      </details>
    </div>
  );
}

export function RecipeSheet({ recipeId, onClose }: { recipeId: string | null; onClose: () => void }) {
  const { state, dispatch } = useStore();
  const toast = useToast();
  const [cookOpen, setCookOpen] = useState(false);
  const photoRef = useRef<HTMLInputElement>(null);

  // Хуки до раннего возврата (правила React): неделя нужна для списания «приготовили»
  const week = useMemo(
    () => buildWeek(state.members, state.weekSeed, state.swaps, state.planMode),
    [state.members, state.weekSeed, state.swaps, state.planMode],
  );

  if (!recipeId) return null;
  const r = recipeById(recipeId);
  const done = state.doneSteps[r.id] ?? [];
  const progress = done.length / r.steps.length;
  const familyPhoto = state.familyDishPhotos[r.id];

  const onFamilyPhoto = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const f = e.target.files?.[0];
    if (!f) return;
    if (f.size > 8 * 1024 * 1024) { toast('Фото до 8 МБ — сожмите его'); return; }
    try {
      const small = await resizeImageFile(f);
      dispatch({ type: 'dishphoto-set', recipeId: r.id, photo: small });
      toast('Наше фото сохранено 📸');
    } catch {
      toast('Не удалось обработать фото');
    }
    if (photoRef.current) photoRef.current.value = '';
  };

  const handleCooked = () => {
    const dayIndex = (new Date().getDay() + 6) % 7;
    let items = cookDeduction(r.id, week, dayIndex, r.slot);
    let fallback = false;
    if (items.length === 0) {
      // Блюдо не запланировано на сегодня — списываем одну базовую порцию рецепта
      items = r.ingredients.map((i) => ({ productId: i.productId, grams: Math.ceil(i.grams / 50) * 50 }));
      fallback = true;
    }
    dispatch({ type: 'cart-cooked', items });
    toast(fallback
      ? 'Списана базовая порция — продукты вычтены из корзины 🧾'
      : 'Приготовили! Продукты вычтены из корзины ✓');
  };

  const portions = state.members.map((m) => {
    const grams = Math.round(((memberKcal(m) * SLOT_SHARE[r.slot]) / r.kcal100) * 100);
    const kcal = Math.round((grams * r.kcal100) / 100);
    return { m, grams, kcal, dayPct: Math.round((kcal / memberKcal(m)) * 100) };
  });
  const familyGrams = portions.reduce((s, p) => s + p.grams, 0);
  const scale = familyGrams / r.baseGrams;
  const gramsByProduct = Object.fromEntries(
    r.ingredients.map((i) => [i.productId, Math.round(i.grams * scale)]),
  );
  const blocked = state.members.filter((m) => blockedFor(r, m));

  const addCart = () => {
    if (!recipeSafeForFamily(r, state.members)) {
      toast('⚠️ Рецепт нарушает аллергии/ограничения семьи — нельзя добавить в корзину');
      return;
    }
    dispatch({ type: 'cart-add', items: recipeToCart(r, state.members, r.slot) });
    toast('Ингредиенты добавлены в корзину 🧺');
  };

  return (
    <Sheet open onClose={onClose} tall>
      <div className="recipe-detail">
        {familyPhoto ? (
          <div className="family-photo">
            <img src={familyPhoto} alt={`Наше фото: ${r.title}`} />
            <span className="family-photo-tag">📸 наше фото</span>
          </div>
        ) : null}
        <DishVisual recipe={r} grams={gramsByProduct} progress={progress} interactive size={260} />
        <div className="family-photo-actions">
          <input ref={photoRef} type="file" accept="image/*" onChange={onFamilyPhoto} hidden />
          <button className="btn btn-ghost btn-sm" onClick={() => photoRef.current?.click()}>
            {familyPhoto ? '📷 Заменить наше фото' : '📸 Добавить наше фото'}
          </button>
          {familyPhoto && (
            <button
              className="btn btn-ghost btn-sm"
              onClick={() => { dispatch({ type: 'dishphoto-remove', recipeId: r.id }); toast('Фото удалено'); }}
            >Удалить</button>
          )}
        </div>
        <p className="hint">Фото хранится только у вас (и в облачной синхронизации семьи) — покажите, как получилось!</p>
        <div className="recipe-hero">
          <div>
            <h3>{r.title}</h3>
            <div className="recipe-meta">
              <span>⏱ {r.time} мин</span>
              <span>{SLOT_LABEL[r.slot]}</span>
              <span>{r.kcal100} ккал/100 г</span>
              <span>👣 {r.steps.length} шагов</span>
            </div>
          </div>
        </div>
        <MacroBar p={r.p100} f={r.f100} c={r.c100} />
        <p className="hint">Белки, жиры и углеводы на 100 г. Порции ниже — под норму каждого члена семьи.</p>

        {/* Кому можно: по одному человеку видно, кто должен избегать блюда */}
        <div className="recipe-fit-list">
          <b>Кому можно это блюдо</b>
          {state.members.map((m) => {
            const hard = blockedFor(r, m);
            const soft = hard ? undefined : softHitFor(r, m);
            return (
              <div key={m.id} className="recipe-fit-row">
                <span>{m.emoji}</span>
                <b>{m.name}</b>
                {hard
                  ? <span className="tag tag-warn">нельзя: {hard.tag}</span>
                  : soft
                    ? <span className="tag tag-soft">не ест: {soft.tag}</span>
                    : <span className="tag tag-ok">✓ можно</span>}
              </div>
            );
          })}
        </div>

        <AllergenSummary recipe={r} />

        <div className="portions">
          {portions.map(({ m, grams, kcal, dayPct }) => (
            <div key={m.id} className="portion">
              <span>{m.emoji}</span>
              <b>{m.name}</b>
              <span>{grams} г · {kcal} ккал · ≈{dayPct}% дня</span>
            </div>
          ))}
        </div>

        <div className="section-head">
          <h2>Ингредиенты на семью</h2>
          <button className="btn btn-green btn-sm" onClick={addCart}>＋ В корзину</button>
        </div>
        {!recipeSafeForFamily(r, state.members) && (
          <div className="recipe-unsafe-warn">
            <b>⚠️ Рецепт небезопасен для семьи</b>
            <p className="hint">У кого-то из семьи аллергия или запрет на ингредиенты этого блюда ({blocked.map((m) => m.name).join(', ')}). В корзину не попадёт.</p>
          </div>
        )}
        <ul className="ingredients">
          {r.ingredients.map((i) => {
            const p = PRODUCTS.find((x) => x.id === i.productId)!;
            const g = Math.round(i.grams * scale);
            return (
              <li key={i.productId}>
                <span><ProdGlyph id={p.id} emoji={p.emoji} size={15} /> {p.name}</span>
                <b>{g} {p.unit} · {Math.round((g * kcalFor(i.productId)) / 100)} ккал</b>
              </li>
            );
          })}
        </ul>

        <div className="section-head">
          <h2>Как готовить</h2>
          <span className="hint">{done.length}/{r.steps.length}</span>
        </div>
        <div className="steps-progress"><i style={{ width: `${progress * 100}%` }} /></div>
        <ol className="steps">
          {r.steps.map((step, i) => (
            <li key={i} className={'step-card' + (done.includes(i) ? ' step-done' : '')}>
              <div className="step-head">
                <button
                  className="step-num"
                  onClick={() => dispatch({ type: 'step-toggle', recipeId: r.id, step: i })}
                  aria-label={done.includes(i) ? 'Снять отметку' : 'Отметить выполненным'}
                >
                  {done.includes(i) ? '✓' : i + 1}
                </button>
                <span className="step-text">{step}</span>
              </div>
              <StepScene kind={sceneFor(step)} text={step} recipe={r} />
              <StepTimer seconds={parseDuration(step)} />
            </li>
          ))}
        </ol>
        {progress === 1 && <div className="done-banner">Готово! Приятного аппетита 🎉</div>}
        <button className="btn btn-green btn-block" onClick={() => setCookOpen(true)}>
          👨‍🍳 Режим готовки · крупный шрифт и таймер
        </button>
        <button className="btn btn-ghost btn-block" onClick={handleCooked}>
          🍽 Приготовили — вычесть продукты из корзины
        </button>
        <button className="btn btn-dark btn-block" onClick={addCart}>
          🧺 Добавить всё в корзину
        </button>
      </div>
      {cookOpen && (
        <CookMode recipe={r} onClose={() => setCookOpen(false)} onCooked={handleCooked} />
      )}
    </Sheet>
  );
}
