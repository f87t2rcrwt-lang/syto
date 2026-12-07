import { useMemo, useState } from 'react';
import { Sheet, useToast } from './ui';
import DishPhoto from './DishPhoto';
import Avatar from './Avatar';
import { useStore } from '../state/store';
import {
  memberSlotPool, familySlotPoolPreferSoft, SLOT_LABEL,
  hotPoolFor, hotPoolForFamily, soupPoolFor, soupPoolForFamily, blockedFor,
} from '../lib/nutrition';
import type { MealSlot } from '../lib/types';

const PAGE = 40;
const isHotSlot = (slot: MealSlot) => slot === 'lunch' || slot === 'dinner';


/** Цель замены: день + слот + область (null = вся семья, иначе memberId). */
export interface SwapTarget {
  day: number;
  slot: MealSlot;
  /** null — менять блюдо всей семье; id участника — только ему. */
  scope: string | null;
}

/**
 * Единый диалог замены блюда (экраны «Сегодня» и «Неделя»).
 *
 * Порядок действий для пользователя (просто, как для ребёнка):
 *  1. Выбрать, КОМУ меняем: всей семье или конкретному человеку.
 *  2. Выбрать блюдо — список содержит ТОЛЬКО безопасные варианты:
 *     - для семьи: блюда без нарушения жёстких ограничений ЛЮБОГО члена;
 *     - для человека: блюда из его личного безопасного пула.
 * Рацион остальных при замене одному человеку не меняется.
 */
export function SwapSheet({ target, onClose }: { target: SwapTarget | null; onClose: () => void }) {
  const { state, dispatch } = useStore();
  const toast = useToast();
  const [scopeId, setScopeId] = useState<string | null>(target?.scope ?? null);

  // Сброс выбора области при открытии новой цели (паттерн «корректировка стейта при рендере»)
  const targetKey = target ? `${target.day}:${target.slot}:${target.scope ?? 'family'}` : 'closed';
  const [prevKey, setPrevKey] = useState(targetKey);
  if (targetKey !== prevKey) {
    setPrevKey(targetKey);
    setScopeId(target?.scope ?? null);
  }

  const member = scopeId ? state.members.find((m) => m.id === scopeId) ?? null : null;

  const pool = useMemo(() => {
    if (!target) return [];
    if (member) {
      if (!isHotSlot(target.slot)) return memberSlotPool(target.slot, member);
      const hot = hotPoolFor(member, target.slot);
      const soups = target.slot === 'lunch' ? soupPoolFor(member) : [];
      return [...hot, ...soups];
    }
    if (!isHotSlot(target.slot)) return familySlotPoolPreferSoft(target.slot, state.members);
    const hot = hotPoolForFamily(state.members, target.slot);
    const softFree = hot.filter((r) => state.members.every((m) => !blockedFor(r, m)));
    const soups = target.slot === 'lunch' ? soupPoolForFamily(state.members) : [];
    return [...(softFree.length ? softFree : hot), ...soups];
  }, [target, member, state.members]);
  // В каталоге 1000+ блюд: ищем по названию и показываем порциями, чтобы список не тормозил
  const [query, setQuery] = useState('');
  const [shown, setShown] = useState(PAGE);
  const visible = useMemo(() => {
    const q = query.trim().toLowerCase();
    return q ? pool.filter((r) => r.title.toLowerCase().includes(q)) : pool;
  }, [pool, query]);
  if (!target) return null;
  const { day, slot } = target;
  const inPool = (id: string) => pool.some((r) => r.id === id);

  const choose = (recipeId: string) => {
    if (member) {
      // Повторная проверка на момент клика: пул мог измениться
      const ok = isHotSlot(slot) ? inPool(recipeId) : memberSlotPool(slot, member).some((r) => r.id === recipeId);
      if (!ok) {
        toast('⚠️ Блюдо не подходит по ограничениям участника');
        return;
      }
      dispatch({ type: 'swap', day, slot, recipeId, memberId: member.id });
      toast(`${member.name}: блюдо заменено ✓`);
      onClose();
      return;
    }
    if (state.planMode === 'personal') {
      // Режим «каждому своё»: «Всем» = персонально каждому, кому это блюдо
      // безопасно; кому нельзя по ограничениям — у того остаётся своё блюдо.
      let applied = 0;
      for (const m of state.members) {
        const okFor = isHotSlot(slot)
          ? [...hotPoolFor(m, slot), ...(slot === 'lunch' ? soupPoolFor(m) : [])].some((r) => r.id === recipeId)
          : memberSlotPool(slot, m).some((r) => r.id === recipeId);
        if (okFor) {
          dispatch({ type: 'swap', day, slot, recipeId, memberId: m.id });
          applied++;
        }
      }
      toast(
        applied === state.members.length
          ? 'Блюдо заменено для всей семьи ✓'
          : `Блюдо дано ${applied} из ${state.members.length} — остальным нельзя по ограничениям`,
      );
      onClose();
      return;
    }
    const ok = isHotSlot(slot) ? inPool(recipeId) : familySlotPoolPreferSoft(slot, state.members).some((r) => r.id === recipeId);
    if (!ok) {
      toast('⚠️ Блюдо не подходит всей семье');
      return;
    }
    dispatch({ type: 'swap-family', day, slot, recipeId });
    toast('Блюдо заменено для всей семьи ✓');
    onClose();
  };

  return (
    <Sheet open onClose={onClose} title={`Заменить блюдо · ${SLOT_LABEL[slot]}`} tall>
      <div className="swap-scope">
        <b className="swap-scope-q">Кому меняем?</b>
        <div className="swap-scope-chips" role="radiogroup" aria-label="Кому меняем блюдо">
          <button
            type="button"
            role="radio"
            aria-checked={member === null}
            className={'swap-scope-chip' + (member === null ? ' on' : '')}
            onClick={() => setScopeId(null)}
          >
            👨‍👩‍👦 Всем
          </button>
          {state.members.map((m) => (
            <button
              key={m.id}
              type="button"
              role="radio"
              aria-checked={member?.id === m.id}
              className={'swap-scope-chip' + (member?.id === m.id ? ' on' : '')}
              onClick={() => setScopeId(m.id)}
            >
              <Avatar member={m} size={20} /> {m.name}
            </button>
          ))}
        </div>
        <p className="hint">
          {member
            ? `Только то, что ${member.name} может есть. У остальных блюда не изменятся.`
            : 'Только блюда, безопасные для всей семьи. У всех будет одно блюдо.'}
        </p>
      </div>

      <div className="search swap-search">
        <span>🔎</span>
        <input value={query} onChange={(e) => { setQuery(e.target.value); setShown(PAGE); }} placeholder="Найти блюдо среди ${pool.length}…" aria-label="Поиск блюда для замены" />
      </div>
      <div className="swap-list">
        {visible.slice(0, shown).map((r) => (
          <button key={r.id} className="swap-item" onClick={() => choose(r.id)}>
            <span className="swap-thumb"><DishPhoto recipe={r} size={48} /></span>
            <div>
              <b>{r.title}</b>
              <span>⏱ {r.time} мин · {r.kcal100} ккал/100 г{r.parts?.side ? ` · с гарниром` : ''}</span>
            </div>
            <span className="swap-pick">Выбрать</span>
          </button>
        ))}
        {visible.length > shown && (
          <button className="btn btn-ghost btn-block swap-more" onClick={() => setShown((n) => n + PAGE)}>
            Показать ещё {Math.min(PAGE, visible.length - shown)} · показано {shown} из {visible.length}
          </button>
        )}
        {visible.length === 0 && (
          <div className="swap-empty">
            <b>Подходящих блюд нет 😔</b>
            <p className="hint">
              Для текущих ограничений ничего безопасного не нашлось.
              Лучше оставить приём пустым, чем предложить опасную еду.
              Проверьте аллергии в профиле.
            </p>
          </div>
        )}
      </div>
    </Sheet>
  );
}
