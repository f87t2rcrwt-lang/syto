import { useMemo, useRef, useState } from 'react';
import { Sheet, Chip, MacroBar, useToast } from '../components/ui';
import DishPhoto from '../components/DishPhoto';
import DishVisual from '../components/DishVisual';
import Avatar from '../components/Avatar';
import ProdGlyph from '../components/ProdGlyph';
import Tilt from '../components/Tilt';
import StepScene, { sceneFor } from '../components/StepScene';
import StepTimer, { parseDuration } from '../components/StepTimer';
import CookMode from '../components/CookMode';
import { kcalFor, pfcFor } from '../lib/dishArt';
import { useStore } from '../state/store';
import { ALL_RECIPES, recipeById } from '../data/recipes';
import { DISH_PHOTOS, photoForRecipe } from '../data/dishPhotos';
import {
  PRODUCTS, ALLERGEN_CATALOG, ALLERGEN_SOURCE_LABELS,
  DEMO_ALLERGEN_SOURCE, DEMO_ALLERGEN_CHECKED_AT,
} from '../data/products';
import {
  memberKcal, recipeToCart, recipeSafeForFamily, recipeAllergenStatus, SLOT_LABEL, SLOT_SHARE,
  blockedFor, softHitFor, buildWeek, cookDeduction, portionGrams, mealForMember, mealSideForMember,
  eatenKey,
} from '../lib/nutrition';
import { resizeImageFile } from '../lib/photoResize';
import type { MealSlot, Member, Recipe } from '../lib/types';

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
/** Сколько карточек рендерим за раз: в каталоге 1000+ блюд, рисуем порциями. */
const PAGE = 48;

export default function Recipes({ query, onQuery }: { query: string; onQuery: (v: string) => void }) {
  const { state } = useStore();
  const [filter, setFilter] = useState('все');
  const [slot, setSlot] = useState<MealSlot | 'all'>('all');
  const [openId, setOpenId] = useState<string | null>(null);
  const [shown, setShown] = useState(PAGE);

  const list = useMemo(
    () =>
      ALL_RECIPES.filter(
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
        <p>{ALL_RECIPES.length.toLocaleString('ru-RU')} блюд · граммовки и калории считаются из продуктов</p>
      </div>
      <div className="search">
        <span>🔎</span>
        <input value={query} onChange={(e) => { onQuery(e.target.value); setShown(PAGE); }} placeholder="Найти блюдо…" />
      </div>
      {/* Плитки-категории приёмов пищи — как «Приготовить сегодня» на Food.ru */}
      <div className="cat-tiles" role="group" aria-label="Приёмы пищи">
        {SLOT_TILES.map((s) => (
          <button
            key={s.v}
            className={'cat-tile' + (slot === s.v ? ' cat-tile-on' : '')}
            onClick={() => { setSlot(slot === s.v ? 'all' : s.v); setShown(PAGE); }}
            aria-label={`Показать рецепты: ${s.label}`}
          >
            {s.photo && <img className="cat-tile-img" src={s.photo} alt="" loading="lazy" decoding="async" />}
            <i className="cat-tile-label">{s.label}</i>
          </button>
        ))}
      </div>
      <div className="chips chips-scroll">
        {SLOT_FILTERS.map((s) => (
          <Chip key={s.v} active={slot === s.v} onClick={() => { setSlot(s.v); setShown(PAGE); }}>{s.label}</Chip>
        ))}
      </div>
      <div className="chips chips-scroll">
        {FILTERS.map((f) => (
          <Chip key={f} active={filter === f} onClick={() => { setFilter(f); setShown(PAGE); }}>{f}</Chip>
        ))}
      </div>
      <div className="section-head recipe-count">
        <h2>Найдено: {list.length.toLocaleString('ru-RU')}</h2>
        <span className="hint">нажми на карточку — покажем всё о блюде</span>
      </div>
      <div className="recipe-grid">
        {list.slice(0, shown).map((r) => {
          // Кому можно: учитываем и жёсткие блоки, и «не ест» (мягкие)
          const hardBlocked = state.members.filter((m) => blockedFor(r, m));
          const softBlocked = state.members.filter((m) => !blockedFor(r, m) && softHitFor(r, m));
          const fitLine = hardBlocked.length > 0
            ? `⛔ Нельзя: ${hardBlocked.map((m) => m.name).join(', ')}`
            : softBlocked.length > 0
              ? `⚠️ Не всем: ${softBlocked.map((m) => m.name).join(', ')}`
              : '✅ Можно всей семье';
          const fitTone = hardBlocked.length > 0 ? ' fit-hard' : softBlocked.length > 0 ? ' fit-warn' : ' fit-ok';
          // Живое фото блюда — крупный прямоугольник, как в ленте Food.ru; у КАЖДОГО блюда
          // каталога есть снимок (авторский или категорийный). Настоящий <img>: лениво,
          // с размерами — браузер не прыгает, а в DevTools видно, откуда картинка.
          const photo = photoForRecipe(r.id, 400, r.photoCat, r.slot, r.photoId);
          return (
            <Tilt key={r.id}>
              <button className="recipe-card" onClick={() => setOpenId(r.id)}>
                <div
                  className={'recipe-thumb' + (photo ? ' photo-thumb' : '')}
                  style={photo ? undefined : { background: `radial-gradient(120% 95% at 50% 0%, #ffffff 0%, #e8b28a2e 120%)` }}
                >
                  {photo ? (
                    <img className="recipe-photo" src={photo} alt={r.title} loading="lazy" decoding="async" width={320} height={150} draggable={false} />
                  ) : (
                    <DishVisual recipe={r} size={150} />
                  )}
                  {/* Плашки на фото — белая категория слева, тёмное время справа */}
                  <i className="recipe-slot-chip">{SLOT_LABEL[r.slot]}</i>
                  <i className="recipe-time-chip">⏱ {r.time} мин</i>
                </div>
                <b>{r.title}</b>
                <div className="recipe-meta">
                  <span>{r.kcal100} ккал/100 г</span>
                  {r.parts?.side && <span>· с гарниром</span>}
                </div>
                <div className="recipe-nutri">
                  <span className="n-p">Б {r.p100}</span>
                  <span className="n-f">Ж {r.f100}</span>
                  <span className="n-c">У {r.c100}</span>
                  <span className="n-steps">👣 {r.steps.length} шагов</span>
                </div>
                <div className="recipe-tags">
                  {r.tags.filter((t) => t !== 'горячее').slice(0, 2).map((t) => <i key={t} className="tag">{t}</i>)}
                </div>
                <i className={'recipe-fit' + fitTone}>{fitLine}</i>
              </button>
            </Tilt>
          );
        })}
        {list.length === 0 && <p className="hint">Ничего не нашлось — попробуйте другой запрос.</p>}
      </div>
      {list.length > shown && (
        <button className="btn btn-ghost btn-block recipe-more" onClick={() => setShown((n) => n + PAGE)}>
          Показать ещё {Math.min(PAGE, list.length - shown)} · показано {shown} из {list.length.toLocaleString('ru-RU')}
        </button>
      )}
      <RecipeSheet recipeId={openId} onClose={() => setOpenId(null)} onNavigate={setOpenId} />
    </div>
  );
}

/**
 * Аллергенная сводка рецепта (ТЗ п.13–14, п.19): статусы по 16 категориям каталога,
 * источник сведений и дата проверки, честная оговорка о перекрёстном загрязнении.
 * Главное — вверху крупно и коротко; полные объяснения — в раскрытии.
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

export function RecipeSheet({ recipeId, onClose, onNavigate }: {
  recipeId: string | null;
  onClose: () => void;
  /** Открыть другое блюдо из шита (например, «+ дополнение» из пары меню) */
  onNavigate?: (id: string) => void;
}) {
  const r = recipeId ? recipeById(recipeId) : undefined;
  if (!recipeId || !r) return null;
  // key по id сбрасывает слайдер порции и раскрытые ингредиенты при открытии другого блюда
  return <RecipeDetail key={r.id} recipe={r} onClose={onClose} onNavigate={onNavigate} />;
}

/**
 * Карточка блюда: «кликнул — понял всё». Большое фото, четкий расчёт калорий,
 * ПОЛЗУНОК ПОРЦИИ (граммы → ккал и БЖУ пересчитываются сразу), порции под каждого
 * члена семьи, ингредиенты с подробностями по нажатию, шаги и режим готовки.
 */
function RecipeDetail({ recipe: r, onClose, onNavigate }: {
  recipe: Recipe;
  onClose: () => void;
  onNavigate?: (id: string) => void;
}) {
  const { state, dispatch } = useStore();
  const toast = useToast();
  const [cookOpen, setCookOpen] = useState(false);
  const photoRef = useRef<HTMLInputElement>(null);
  const dayIndex = (new Date().getDay() + 6) % 7;

  // Хуки до раннего возврата: неделя нужна для списания «приготовили» и для «моей порции»
  const week = useMemo(
    () => buildWeek(state.members, state.weekSeed, state.swaps, state.planMode),
    [state.members, state.weekSeed, state.swaps, state.planMode],
  );

  // Для кого считаем порцию по умолчанию: первый член семьи
  const [forMemberId, setForMemberId] = useState<string | null>(state.members[0]?.id ?? null);
  const member: Member | undefined = state.members.find((m) => m.id === forMemberId) ?? state.members[0];

  /** Пара из меню: с чем это блюдо подаётся на неделе (основное ↔ дополнение).
   *  Расчёт дешёвый (7 дней × 4 слота × семья), поэтому без useMemo —
   *  React Compiler требует сохранять мемоизацию консистентно. */
  const pairing = (() => {
    for (const meals of week) {
      for (const meal of meals) {
        for (const m of state.members) {
          const main = mealForMember(meal, m.id);
          const side = mealSideForMember(meal, m.id);
          if (main?.id === r.id && side) return { other: side, asMain: true };
          if (side?.id === r.id && main) return { other: main, asMain: false };
        }
      }
    }
    return null;
  })();

  /** Порция человека по плану: если блюдо стоит у него в сегодняшнем меню — берём оттуда, иначе считаем по норме слота. */
  const plannedPortion = (m: Member): number => {
    const meal = week[dayIndex]?.find((mm) => mm.slot === r.slot);
    if (meal) {
      const mine = mealForMember(meal, m.id);
      const side = meal.side?.byMember[m.id];
      if (mine?.id === r.id) return meal.gramsByMember[m.id] ?? 0;
      if (side === r.id && meal.side) return meal.side.gramsByMember[m.id] ?? 0;
    }
    return portionGrams(m, r.slot, r);
  };

  const [grams, setGrams] = useState<number>(() => (member ? plannedPortion(member) : 250));
  const [scaleMode, setScaleMode] = useState<'portion' | 'family'>('portion');
  const [openIng, setOpenIng] = useState<string | null>(null);

  const done = state.doneSteps[r.id] ?? [];
  const progress = done.length / r.steps.length;
  const familyPhoto = state.familyDishPhotos[r.id];
  const photo = photoForRecipe(r.id, 640, r.photoCat, r.slot, r.photoId);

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
    let items = cookDeduction(r.id, week, dayIndex, r.slot);
    let fallback = false;
    if (items.length === 0) {
      items = r.ingredients.map((i) => ({ productId: i.productId, grams: Math.ceil(i.grams / 50) * 50 }));
      fallback = true;
    }
    dispatch({ type: 'cart-cooked', items });
    toast(fallback
      ? 'Списана базовая порция — продукты вычтены из корзины 🧾'
      : 'Приготовили! Продукты вычтены из корзины ✓');
  };

  // ---- Расчёт для слайдера: ккал/БЖУ строго из граммов порции (grams × на 100 г / 100)
  const k = grams / 100;
  const kcal = Math.round(r.kcal100 * k);
  const pG = Math.round(r.p100 * k), fG = Math.round(r.f100 * k), cG = Math.round(r.c100 * k);
  const dayTarget = member ? memberKcal(member) : 0;
  const dayPct = dayTarget > 0 ? Math.round((kcal / dayTarget) * 100) : 0;
  const slotTarget = member ? Math.round(memberKcal(member) * SLOT_SHARE[r.slot]) : 0;

  // Порции под каждого члена семьи (по норме слота)
  const portions = state.members.map((m) => {
    const g = plannedPortion(m);
    const kc = Math.round((g * r.kcal100) / 100);
    return { m, grams: g, kcal: kc, dayPct: Math.round((kc / memberKcal(m)) * 100) };
  });
  const familyGrams = portions.reduce((s, x) => s + x.grams, 0);
  const scale = (scaleMode === 'family' ? Math.max(familyGrams, 1) : grams) / r.baseGrams;

  const blocked = state.members.filter((m) => blockedFor(r, m));

  const addCart = () => {
    if (!recipeSafeForFamily(r, state.members)) {
      toast('⚠️ Рецепт нарушает аллергии/ограничения семьи — нельзя добавить в корзину');
      return;
    }
    dispatch({ type: 'cart-add', items: recipeToCart(r, state.members, r.slot) });
    toast('Ингредиенты добавлены в корзину 🧺');
  };

  const pickMember = (m: Member) => {
    setForMemberId(m.id);
    setGrams(plannedPortion(m));
  };

  return (
    <Sheet open onClose={onClose} tall>
      <div className="recipe-detail">
        {/* HERO: большое фото блюда — настоящий <img>, загружается сразу (это главный экран) */}
        <div className="rd-hero">
          {photo ? (
            <img className="rd-photo" src={photo} alt={`Фото: ${r.title}`} decoding="async" width={640} height={640} />
          ) : (
            <div className="rd-photo rd-photo-art"><DishVisual recipe={r} size={260} /></div>
          )}
          <span className="rd-chip rd-chip-slot">{SLOT_LABEL[r.slot]}</span>
          <span className="rd-chip rd-chip-time">⏱ {r.time} мин</span>
          {familyPhoto && (
            <button className="rd-family" onClick={() => photoRef.current?.click()} title="Заменить наше фото">
              <img src={familyPhoto} alt={`Наше фото: ${r.title}`} /> <i>📸 наше фото</i>
            </button>
          )}
        </div>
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

        <div className="rd-head">
          <h3>{r.title}</h3>
          {r.parts?.side && (
            <p className="rd-parts">
              <span>Основное: <b>{r.parts.main}</b></span>
              <span>Гарнир: <b>{r.parts.side}</b></span>
              {r.parts.salad && <span>Салат: <b>{r.parts.salad}</b></span>}
            </p>
          )}
          {/* Пара из меню: рецепт дополнения/основного открывается тем же тапом */}
          {pairing && (
            <button
              className="rd-pair"
              onClick={() => onNavigate?.(pairing.other.id)}
              title={`Открыть рецепт: ${pairing.other.title}`}
            >
              <span>{pairing.asMain ? 'Подаём с' : 'Подаём к'}: <b>{pairing.other.title}</b></span>
              <i>рецепт ›</i>
            </button>
          )}
          <p className="hint">На 100 г: {r.kcal100} ккал · Б {r.p100} · Ж {r.f100} · У {r.c100} · 👣 {r.steps.length} шагов</p>
        </div>

        {/* ПОРЦИЯ: слайдер граммов + пересчёт ккал/БЖУ на лету */}
        <section className="rd-portion" aria-label="Расчёт порции">
          <div className="rd-portion-head">
            <b>Порция</b>
            <output className="rd-grams" htmlFor="portion-range">{grams} г</output>
          </div>
          <input
            id="portion-range"
            className="rd-range"
            type="range"
            min={30}
            max={Math.max(600, grams)}
            step={10}
            value={grams}
            onChange={(e) => setGrams(Number(e.target.value))}
            aria-label="Размер порции в граммах"
            aria-valuetext={`${grams} грамм, ${kcal} ккал`}
          />
          <div className="rd-presets" role="group" aria-label="Быстрый выбор порции">
            {[150, 250, 350, 500].map((g) => (
              <button key={g} className={'rd-preset' + (grams === g ? ' on' : '')} onClick={() => setGrams(g)}>{g} г</button>
            ))}
          </div>
          <div className="rd-kcal-row">
            <div className="rd-kcal"><b>{kcal.toLocaleString('ru-RU')}</b><span>ккал</span></div>
            <div className="rd-macros">
              <span className="n-p">Б <b>{pG}</b></span>
              <span className="n-f">Ж <b>{fG}</b></span>
              <span className="n-c">У <b>{cG}</b></span>
            </div>
          </div>
          <MacroBar p={pG} f={fG} c={cG} />
          {member && (
            <p className="hint">
              Это <b>{dayPct}%</b> дневной нормы {member.name} ({dayTarget.toLocaleString('ru-RU')} ккал) и{' '}
              <b>{slotTarget > 0 ? Math.round((kcal / slotTarget) * 100) : 0}%</b> нормы приёма «{SLOT_LABEL[r.slot]}».
            </p>
          )}
          {/* Для кого считаем: тап по человеку ставит слайдер на ЕГО порцию */}
          <div className="rd-members" role="group" aria-label="Порция для кого">
            {state.members.map((m) => (
              <button
                key={m.id}
                className={'rd-member' + (m.id === member?.id ? ' on' : '')}
                onClick={() => pickMember(m)}
                title={`Порция для ${m.name}: ${plannedPortion(m)} г`}
              >
                <Avatar member={m} size={22} />
                <span>{m.name}</span>
                <i>{plannedPortion(m)} г</i>
              </button>
            ))}
          </div>
        </section>

        {/* Кому можно */}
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

        {/* Порции на всю семью */}
        <div className="portions">
          <b className="portions-title">Порции на семью</b>
          {portions.map(({ m, grams: g, kcal: kc, dayPct: pct }) => (
            <div key={m.id} className="portion">
              <span>{m.emoji}</span>
              <b>{m.name}</b>
              <span>{g} г · {kc} ккал · ≈{pct}% дня</span>
            </div>
          ))}
        </div>

        {/* ИНГРЕДИЕНТЫ: каждая строка раскрывается — ккал, БЖУ, цена, сколько в этой порции */}
        <div className="section-head">
          <h2>Ингредиенты</h2>
          <div className="rd-scale" role="group" aria-label="Ингредиенты на кого считать">
            <button className={'rd-scale-btn' + (scaleMode === 'portion' ? ' on' : '')} onClick={() => setScaleMode('portion')}>На порцию</button>
            <button className={'rd-scale-btn' + (scaleMode === 'family' ? ' on' : '')} onClick={() => setScaleMode('family')}>На семью</button>
          </div>
        </div>
        <p className="hint">
          {scaleMode === 'family'
            ? `На семью: ${familyGrams} г готового блюда.`
            : `На порцию ${grams} г. Нажми на ингредиент — покажем калории, БЖУ и цену.`}
        </p>
        {!recipeSafeForFamily(r, state.members) && (
          <div className="recipe-unsafe-warn">
            <b>⚠️ Рецепт небезопасен для семьи</b>
            <p className="hint">У кого-то из семьи аллергия или запрет на ингредиенты этого блюда ({blocked.map((m) => m.name).join(', ')}). В корзину не попадёт.</p>
          </div>
        )}
        <ul className="ingredients">
          {r.ingredients.map((i) => {
            const prod = PRODUCTS.find((x) => x.id === i.productId);
            const g = Math.round(i.grams * scale);
            const [pp, ff, cc] = pfcFor(i.productId);
            const open = openIng === i.productId;
            return (
              <li key={i.productId} className={open ? 'ing-open' : ''}>
                <button
                  className="ing-row"
                  onClick={() => setOpenIng(open ? null : i.productId)}
                  aria-expanded={open}
                  title="Подробнее об ингредиенте"
                >
                  <span className="ing-name"><ProdGlyph id={i.productId} emoji={prod?.emoji ?? '🥄'} size={16} /> {prod?.name ?? i.productId}</span>
                  <span className="ing-amount"><b>{g}</b> {prod?.unit ?? 'г'} · {Math.round((g * kcalFor(i.productId)) / 100)} ккал <i className="ing-chev">{open ? '▾' : '▸'}</i></span>
                </button>
                {open && (
                  <div className="ing-info">
                    <div><span>На 100 г</span><b>{kcalFor(i.productId)} ккал · Б {pp} · Ж {ff} · У {cc}</b></div>
                    <div><span>В этой порции</span><b>{g} {prod?.unit ?? 'г'} · {Math.round((g * kcalFor(i.productId)) / 100)} ккал</b></div>
                    <div><span>Доля калорий блюда</span><b>{kcal > 0 ? Math.round(((g * kcalFor(i.productId)) / 100 / kcal) * 100) : 0}%</b></div>
                    {prod && <div><span>Цена</span><b>≈ {Math.round((prod.basePrice * g) / 1000)} ₽ за {g} {prod.unit}</b></div>}
                    {prod && prod.tags.length > 0 && <div><span>Отметки</span><b>{prod.tags.join(', ')}</b></div>}
                  </div>
                )}
              </li>
            );
          })}
        </ul>
        <button className="btn btn-green btn-block" onClick={addCart}>🧺 Добавить всё в корзину</button>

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
      </div>
      {cookOpen && (
        <CookMode recipe={r} onClose={() => setCookOpen(false)} onCooked={handleCooked} />
      )}
    </Sheet>
  );
}
