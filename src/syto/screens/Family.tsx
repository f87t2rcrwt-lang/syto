import { useState, useRef } from 'react';
import { Sheet, Chip, Segmented, Field, useToast } from '../components/ui';
import { useStore } from '../state/store';
import type { Member, Goal, FamilyRole } from '../lib/types';
import { memberMacros, childCategory, isChild } from '../lib/nutrition';
import { DISLIKE_TAGS, ALLERGY_TAGS } from '../data/products';
import { MacroBar } from '../components/ui';
import Avatar, { roleLabel } from '../components/Avatar';

const EMOJIS = ['👩', '👨', '👧', '👦', '👵', '👴', '🧑', '👶'];
const ACTIVITIES = [
  { v: 1.2, label: 'Малоподвижный' },
  { v: 1.375, label: 'Лёгкая активность' },
  { v: 1.55, label: 'Тренировки 3–5 р/нед' },
  { v: 1.725, label: 'Высокая активность' },
];

const ROLES: FamilyRole[] = [
  'father', 'mother', 'son', 'daughter',
  'brother', 'sister', 'grandfather', 'grandmother', 'other',
];

function blank(): Member {
  return {
    id: 'm' + Date.now(), name: '', emoji: '🧑', role: 'other', sex: 'f', age: 30,
    weight: 65, height: 170, activity: 1.375, goal: 'keep', dislikes: [], allergies: [],
  };
}

export function FamilySheet({ open, onClose }: { open: boolean; onClose: () => void }) {
  const { state, dispatch } = useStore();
  const toast = useToast();
  const [editing, setEditing] = useState<Member | null>(null);
  const fileRef = useRef<HTMLInputElement>(null);

  const save = () => {
    if (!editing) return;
    if (!editing.name.trim()) { toast('Введите имя'); return; }
    if (editing.age < 1 || editing.age > 100) { toast('Возраст от 1 до 100'); return; }
    if (editing.weight < 10 || editing.weight > 250) { toast('Вес от 10 до 250 кг'); return; }
    if (editing.height < 70 || editing.height > 230) { toast('Рост от 70 до 230 см'); return; }
    // Дети: цель принудительно 'keep' — safety guard
    const safe: Member = isChild(editing) ? { ...editing, goal: 'keep' } : editing;
    dispatch({ type: 'member-save', member: { ...safe, name: safe.name.trim() } });
    toast('Профиль сохранён ✓');
    setEditing(null);
  };

  const toggleTag = (list: 'dislikes' | 'allergies', tag: string) => {
    if (!editing) return;
    const cur = editing[list];
    setEditing({ ...editing, [list]: cur.includes(tag) ? cur.filter((t) => t !== tag) : [...cur, tag] });
  };

  const onPhoto = (e: React.ChangeEvent<HTMLInputElement>) => {
    if (!editing) return;
    const f = e.target.files?.[0];
    if (!f) return;
    if (f.size > 1.5 * 1024 * 1024) { toast('Фото до 1.5 МБ'); return; }
    const reader = new FileReader();
    reader.onload = () => {
      setEditing({ ...editing, photo: reader.result as string });
    };
    reader.readAsDataURL(f);
  };

  if (editing) {
    const child = isChild(editing);
    const macros = memberMacros(editing);
    return (
      <Sheet open={open} onClose={() => setEditing(null)} title={editing.name || 'Новый член семьи'} tall>
        <div className="form">
          {/* Аватар + загрузка фото */}
          <div className="avatar-row">
            <Avatar member={editing} size={72} />
            <div className="avatar-actions">
              <input ref={fileRef} type="file" accept="image/*" onChange={onPhoto} hidden />
              <button className="btn btn-ghost btn-sm" onClick={() => fileRef.current?.click()}>
                📷 Загрузить фото
              </button>
              {editing.photo && (
                <button
                  className="btn btn-ghost btn-sm"
                  onClick={() => setEditing({ ...editing, photo: undefined })}
                >
                  ✕ Убрать фото
                </button>
              )}
            </div>
          </div>

          {/* Родственная роль */}
          <Field label="Кем приходится семье" hint="Помогает мгновенно понять, кто есть кто в карточках">
            <div className="chips">
              {ROLES.map((r) => (
                <Chip key={r} active={editing.role === r} onClick={() => setEditing({ ...editing, role: r })}>
                  {roleLabel(r)}
                </Chip>
              ))}
            </div>
          </Field>

          {/* Эмодзи как запасной аватар, если нет фото */}
          <Field label="Запасной эмодзи-аватар" hint="Используется, пока нет фотографии">
            <div className="emoji-row">
              {EMOJIS.map((e) => (
                <button key={e} className={'emoji-pick' + (editing.emoji === e ? ' on' : '')} onClick={() => setEditing({ ...editing, emoji: e })}>{e}</button>
              ))}
            </div>
          </Field>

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
            <Field label="Возраст" hint={child ? `Категория: ${childCategory(editing.age)}` : undefined}>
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
            <Field label="Цель" hint="Индивидуальная цель взрослого">
              <Segmented<Goal>
                options={[{ value: 'lose', label: 'Снизить вес' }, { value: 'keep', label: 'Держать' }, { value: 'gain', label: 'Набрать' }]}
                value={editing.goal}
                onChange={(goal) => setEditing({ ...editing, goal })}
              />
            </Field>
          )}
          {child && (
            <div className="child-safety-note">
              <b>Ребёнок: безопасный режим</b>
              <p className="hint">Нормы считаются по возрастной методике (Schofield + PAL), цель всегда «здоровый рост». Похудение/набор веса для детей не назначается — это требует консультации педиатра.</p>
            </div>
          )}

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
          <Field label="Аллергии" hint="Строго исключаются из рациона — без обходных путей">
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
      <p className="hint">Одно блюдо на всех — порции и калории у каждого свои. Меню автоматически исключает то, что кто-то не ест или на что у него аллергия.</p>
      <div className="family-list">
        {state.members.map((m) => {
          const macros = memberMacros(m);
          const child = isChild(m);
          return (
            <button key={m.id} className="family-card" onClick={() => setEditing({ ...m })}>
              <Avatar member={m} size={56} />
              <div className="family-info">
                <b>{m.name} · {roleLabel(m.role)}</b>
                <span>
                  {m.age} {ageWord(m.age)}{child && ` · ${childCategory(m.age)}`} · {macros.kcal.toLocaleString('ru-RU')} ккал · {m.weight} кг
                </span>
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

function ageWord(age: number): string {
  const d = age % 10, h = age % 100;
  if (h >= 11 && h <= 14) return 'лет';
  if (d === 1) return 'год';
  if (d >= 2 && d <= 4) return 'года';
  return 'лет';
}
