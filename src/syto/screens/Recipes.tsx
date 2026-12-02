import { useMemo, useState } from 'react';
import { Sheet, Chip, MacroBar, useToast } from '../components/ui';
import DishVisual from '../components/DishVisual';
import ProdGlyph from '../components/ProdGlyph';
import Tilt from '../components/Tilt';
import StepScene, { sceneFor } from '../components/StepScene';
import StepTimer, { parseDuration } from '../components/StepTimer';
import { kcalFor, colorFor } from '../lib/dishArt';
import { useStore } from '../state/store';
import { RECIPES, recipeById } from '../data/recipes';
import {
  PRODUCTS, ALLERGEN_CATALOG, ALLERGEN_STATUS_LABELS, ALLERGEN_SOURCE_LABELS,
  DEMO_ALLERGEN_SOURCE, DEMO_ALLERGEN_CHECKED_AT,
} from '../data/products';
import { memberKcal, recipeToCart, recipeSafeForFamily, recipeAllergenStatus, SLOT_LABEL, SLOT_SHARE, fmtRub } from '../lib/nutrition';
import type { MealSlot, Recipe } from '../lib/types';

const FILTERS = ['все', 'фитнес', 'детское', 'быстро', 'вегетарианское'];
const SLOT_FILTERS: { v: MealSlot | 'all'; label: string }[] = [
  { v: 'all', label: 'Всё' },
  { v: 'breakfast', label: 'Завтраки' },
  { v: 'lunch', label: 'Обеды' },
  { v: 'dinner', label: 'Ужины' },
  { v: 'snack', label: 'Перекусы' },
];

export default function Recipes() {
  const [q, setQ] = useState('');
  const [filter, setFilter] = useState('все');
  const [slot, setSlot] = useState<MealSlot | 'all'>('all');
  const [openId, setOpenId] = useState<string | null>(null);

  const list = useMemo(
    () =>
      RECIPES.filter(
        (r) =>
          (slot === 'all' || r.slot === slot) &&
          (filter === 'все' || r.tags.includes(filter)) &&
          (q.trim() === '' || r.title.toLowerCase().includes(q.trim().toLowerCase())),
      ),
    [q, filter, slot],
  );

  return (
    <div className="screen">
      <div className="page-head">
        <h1>Рецепты</h1>
        <p>Пошаговые, с граммовками под вашу семью</p>
      </div>
      <div className="search">
        <span>🔎</span>
        <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Найти блюдо…" />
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
        {list.map((r) => (
          <Tilt key={r.id}>
          <button className="recipe-card" onClick={() => setOpenId(r.id)}>
            <div
              className="recipe-thumb"
              style={{ background: `radial-gradient(120% 95% at 50% 0%, #ffffff 0%, ${colorFor(r.ingredients[0]?.productId ?? 'rice')}2e 120%)` }}
            >
              <DishVisual recipe={r} size={150} />
            </div>
            <b>{r.title}</b>
            <div className="recipe-meta">
              <span>⏱ {r.time} мин</span>
              <span>{r.kcal100} ккал/100 г</span>
            </div>
            <div className="recipe-tags">
              {r.tags.slice(0, 2).map((t) => <i key={t} className="tag">{t}</i>)}
            </div>
          </button>
          </Tilt>
        ))}
        {list.length === 0 && <p className="hint">Ничего не нашлось — попробуйте другой запрос.</p>}
      </div>
      <RecipeSheet recipeId={openId} onClose={() => setOpenId(null)} />
    </div>
  );
}

/**
 * Аллергенная сводка рецепта (ТЗ п.13–14, п.19): статусы по 16 категориям каталога,
 * источник сведений и дата проверки, честная оговорка о перекрёстном загрязнении.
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
      <b>Аллергенная сводка</b>
      {contains.length > 0 ? (
        <p><span className="tag tag-warn">⚠ Содержит</span> {contains.join(', ')} — подтверждено в составе ингредиентов</p>
      ) : (
        <p><span className="tag">В проверенном составе этого каталога аллергены не обнаружены (НЕ абсолютная гарантия)</span></p>
      )}
      {may.length > 0 && <p>⚠ Может содержать следы: {may.join(', ')} — {ALLERGEN_STATUS_LABELS['may-contain']}</p>}
      {unknown.length > 0 && <p>⚠ Состав не подтверждён: {unknown.join(', ')} — {ALLERGEN_STATUS_LABELS.unknown}</p>}
      <p className="hint">
        Источник сведений: {ALLERGEN_SOURCE_LABELS[DEMO_ALLERGEN_SOURCE]} (проверено {DEMO_ALLERGEN_CHECKED_AT}), НЕ этикетка производителя.
        {' '}Информация о перекрёстном загрязнении отсутствует — это не доказательство безопасности.
        {' '}Всегда проверяйте состав на упаковке: приложение не гарантирует отсутствие аллергенов и не заменяет консультацию врача.
      </p>
    </div>
  );
}

export function RecipeSheet({ recipeId, onClose }: { recipeId: string | null; onClose: () => void }) {
  const { state, dispatch } = useStore();
  const toast = useToast();
  if (!recipeId) return null;
  const r = recipeById(recipeId);
  const done = state.doneSteps[r.id] ?? [];
  const progress = done.length / r.steps.length;

  const portions = state.members.map((m) => {
    const grams = Math.round(((memberKcal(m) * SLOT_SHARE[r.slot]) / r.kcal100) * 100);
    return { m, grams, kcal: Math.round((grams * r.kcal100) / 100) };
  });
  const familyGrams = portions.reduce((s, p) => s + p.grams, 0);
  const scale = familyGrams / r.baseGrams;
  const gramsByProduct = Object.fromEntries(
    r.ingredients.map((i) => [i.productId, Math.round(i.grams * scale)]),
  );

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
        <DishVisual recipe={r} grams={gramsByProduct} progress={progress} interactive size={260} />
        <div className="recipe-hero">
          <div>
            <h3>{r.title}</h3>
            <div className="recipe-meta">
              <span>⏱ {r.time} мин</span>
              <span>{SLOT_LABEL[r.slot]}</span>
              <span>{r.kcal100} ккал/100 г</span>
            </div>
          </div>
        </div>
        <MacroBar p={r.p100} f={r.f100} c={r.c100} />
        <p className="hint">БЖУ на 100 г · порции ниже рассчитаны под нормы каждого</p>

        <AllergenSummary recipe={r} />

        <div className="portions">
          {portions.map(({ m, grams, kcal }) => (
            <div key={m.id} className="portion">
              <span>{m.emoji}</span>
              <b>{m.name}</b>
              <span>{grams} г · {kcal} ккал</span>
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
            <p className="hint">Кто-то из семьи имеет аллергию или dislike на ингредиенты этого блюда. Добавление в корзину заблокировано.</p>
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
          <h2>Приготовление</h2>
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
        <button className="btn btn-dark btn-block" onClick={addCart}>
          🧺 Докупить ингредиенты · от {fmtRub(99)} доставка
        </button>
      </div>
    </Sheet>
  );
}
