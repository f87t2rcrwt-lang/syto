import { useState } from 'react';
import { Sheet, Chip, Segmented, Field, useToast } from '../components/ui';
import { useStore } from '../state/store';
import type { Member, Goal } from '../lib/types';
import { memberMacros } from '../lib/nutrition';
import { DISLIKE_TAGS, ALLERGY_TAGS } from '../data/products';
import { MacroBar } from '../components/ui';

const EMOJIS = ['👩', '👨', '👧', '👦', '👵', '👴', '🧑', '👶'];
const ACTIVITIES = [
  { v: 1.2, label: 'Малоподвижный' },
  { v: 1.375, label: 'Лёгкая активность' },
  { v: 1.55, label: 'Тренировки 3–5 р/нед' },
  { v: 1.725, label: 'Высокая активность' },
];

function blank(): Member {
  return {
    id: 'm' + Date.now(), name: '', emoji: '🧑', sex: 'f', age: 30,
    weight: 65, height: 170, activity: 1.375, goal: 'keep', dislikes: [], allergies: [],
  };
}

export function FamilySheet({ open, onClose }: { open: boolean; onClose: () => void }) {
  const { state, dispatch } = useStore();
  const toast = useToast();
  const [editing, setEditing] = useState<Member | null>(null);

  const save = () => {
    if (!editing) return;
    if (!editing.name.trim()) { toast('Введите имя'); return; }
    if (editing.age < 1 || editing.age > 100) { toast('Возраст от 1 до 100'); return; }
    if (editing.weight < 10 || editing.weight > 250) { toast('Вес от 10 до 250 кг'); return; }
    if (editing.height < 70 || editing.height > 230) { toast('Рост от 70 до 230 см'); return; }
    dispatch({ type: 'member-save', member: { ...editing, name: editing.name.trim() } });
    toast('Профиль сохранён ✓');
    setEditing(null);
  };

  const toggleTag = (list: 'dislikes' | 'allergies', tag: string) => {
    if (!editing) return;
    const cur = editing[list];
    setEditing({ ...editing, [list]: cur.includes(tag) ? cur.filter((t) => t !== tag) : [...cur, tag] });
  };

  if (editing) {
    const child = editing.age < 18;
    const macros = memberMacros(editing);
    return (
      <Sheet open={open} onClose={() => setEditing(null)} title={editing.name || 'Новый член семьи'} tall>
        <div className="form">
          <div className="emoji-row">
            {EMOJIS.map((e) => (
              <button key={e} className={'emoji-pick' + (editing.emoji === e ? ' on' : '')} onClick={() => setEditing({ ...editing, emoji: e })}>{e}</button>
            ))}
          </div>
          <Field label="Имя">
            <input value={editing.name} onChange={(e) => setEditing({ ...editing, name: e.target.value })} placeholder="Например, Аня" />
          </Field>
          <div className="grid-2">
            <Field label="Пол">
              <Segmented
                options={[{ value: 'f', label: 'Ж' }, { value: 'm', label: 'М' }]}
                value={editing.sex}
                onChange={(sex) => setEditing({ ...editing, sex })}
              />
            </Field>
            <Field label="Возраст">
              <input type="number" inputMode="numeric" value={editing.age} onChange={(e) => setEditing({ ...editing, age: +e.target.value })} />
            </Field>
          </div>
          <div className="grid-2">
            <Field label="Вес, кг">
              <input type="number" inputMode="decimal" value={editing.weight} onChange={(e) => setEditing({ ...editing, weight: +e.target.value })} />
            </Field>
            <Field label="Рост, см">
              <input type="number" inputMode="numeric" value={editing.height} onChange={(e) => setEditing({ ...editing, height: +e.target.value })} />
            </Field>
          </div>
          <Field label="Активность">
            <select value={editing.activity} onChange={(e) => setEditing({ ...editing, activity: +e.target.value })}>
              {ACTIVITIES.map((a) => <option key={a.v} value={a.v}>{a.label}</option>)}
            </select>
          </Field>
          {!child && (
            <Field label="Цель">
              <Segmented<Goal>
                options={[{ value: 'lose', label: 'Снизить вес' }, { value: 'keep', label: 'Держать' }, { value: 'gain', label: 'Набрать' }]}
                value={editing.goal}
                onChange={(goal) => setEditing({ ...editing, goal })}
              />
            </Field>
          )}
          {child && <p className="hint">Для детей нормы считаются по возрастным таблицам ВОЗ, цель всегда — здоровый рост.</p>}

          <div className="kcal-preview">
            <b>{macros.kcal.toLocaleString('ru-RU')} ккал/день</b>
            <MacroBar p={macros.p} f={macros.f} c={macros.c} />
          </div>

          <Field label="Не ест" hint="Блюда с этими продуктами исчезнут из общего меню">
            <div className="chips">
              {DISLIKE_TAGS.map((t) => (
                <Chip key={t} active={editing.dislikes.includes(t)} onClick={() => toggleTag('dislikes', t)}>{t}</Chip>
              ))}
            </div>
          </Field>
          <Field label="Аллергии" hint="Строго исключаются из рациона">
            <div className="chips">
              {ALLERGY_TAGS.map((t) => (
                <Chip key={t} tone="warn" active={editing.allergies.includes(t)} onClick={() => toggleTag('allergies', t)}>{t}</Chip>
              ))}
            </div>
          </Field>

          <div className="btn-row">
            <button className="btn btn-green btn-block" onClick={save}>Сохранить</button>
            {state.members.some((m) => m.id === editing.id) && state.members.length > 1 && (
              <button
                className="btn btn-ghost btn-danger"
                onClick={() => { dispatch({ type: 'member-remove', id: editing.id }); setEditing(null); toast('Профиль удалён'); }}
              >
                Удалить
              </button>
            )}
          </div>
        </div>
      </Sheet>
    );
  }

  return (
    <Sheet open={open} onClose={onClose} title="Моя семья" tall>
      <p className="hint">Одно блюдо на всех — порции и калории у каждого свои. Меню автоматически исключает то, что кто-то не ест.</p>
      <div className="family-list">
        {state.members.map((m) => {
          const macros = memberMacros(m);
          return (
            <button key={m.id} className="family-card" onClick={() => setEditing({ ...m })}>
              <span className="family-emoji">{m.emoji}</span>
              <div className="family-info">
                <b>{m.name} · {m.age} {ageWord(m.age)}</b>
                <span>{macros.kcal.toLocaleString('ru-RU')} ккал · {m.weight} кг · {goalLabel(m)}</span>
                {(m.dislikes.length > 0 || m.allergies.length > 0) && (
                  <span className="family-tags">
                    {m.allergies.map((t) => <i key={t} className="tag tag-warn">⚠ {t}</i>)}
                    {m.dislikes.map((t) => <i key={t} className="tag">не ест {t}</i>)}
                  </span>
                )}
              </div>
              <span className="meal-arrow">✎</span>
            </button>
          );
        })}
      </div>
      <button className="btn btn-dark btn-block" onClick={() => setEditing(blank())}>＋ Добавить члена семьи</button>
    </Sheet>
  );
}

function goalLabel(m: Member): string {
  if (m.age < 18) return 'рост';
  return m.goal === 'lose' ? 'снижение веса' : m.goal === 'gain' ? 'набор массы' : 'поддержание';
}

function ageWord(age: number): string {
  const d = age % 10, h = age % 100;
  if (h >= 11 && h <= 14) return 'лет';
  if (d === 1) return 'год';
  if (d >= 2 && d <= 4) return 'года';
  return 'лет';
}
