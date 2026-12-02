import { useState, useRef } from 'react';
import { Sheet, Chip, Segmented, Field, useToast } from '../components/ui';
import { useStore } from '../state/store';
import type { Member, Goal, FamilyRole, RestrictionKind } from '../lib/types';
import {
  memberMacros, kcalMethod, childCategory, isChild,
  buildWeek, SLOT_LABEL, dayIntakeForMember, eatenKey, mealForMember, mealKcalForMember,
  ageFromBirthDate,
} from '../lib/nutrition';
import { PRODUCTS, SOFT_TAGS, ALLERGEN_CATALOG } from '../data/products';
import { KCAL } from '../lib/dishArt';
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

const HARD_KINDS: { v: RestrictionKind; label: string }[] = [
  { v: 'allergy', label: 'Аллергия' },
  { v: 'intolerance', label: 'Неперенос.' },
  { v: 'religious', label: 'Религ./этика' },
  { v: 'never', label: 'Не ест' },
];

function blank(): Member {
  return {
    id: 'm' + Date.now(), name: '', emoji: '🧑', avatarMode: 'illustration', role: 'other',
    sex: 'f', age: 30, weight: 65, height: 170, activity: 1.375, goal: 'keep',
    restrictions: [], allergies: [], dislikes: [],
  };
}

function emptyRestrictionLists(m: Member): Member {
  return { ...m, restrictions: m.restrictions ?? [], allergies: m.allergies ?? [], dislikes: m.dislikes ?? [], avatarMode: m.avatarMode ?? (m.photo ? 'photo' : 'illustration') };
}

export function FamilySheet({
  open, onClose, initialMemberId,
}: { open: boolean; onClose: () => void; initialMemberId?: string | null }) {
  const { state, dispatch } = useStore();
  const toast = useToast();
  const [editing, setEditing] = useState<Member | null>(null);
  const [viewingId, setViewingId] = useState<string | null>(null);
  const fileRef = useRef<HTMLInputElement>(null);
  const [openedOnce, setOpenedOnce] = useState(false);

  // Открытие конкретного профиля по внешней команде (навигация «клик по участнику»)
  if (open && !openedOnce) {
    setOpenedOnce(true);
    if (initialMemberId && state.members.some((m) => m.id === initialMemberId)) {
      setViewingId(initialMemberId);
    }
  }
  if (!open && openedOnce) {
    setOpenedOnce(false);
    setViewingId(null);
    setEditing(null);
  }

  const viewing = state.members.find((m) => m.id === viewingId) ?? null;

  const save = () => {
    if (!editing) return;
    if (!editing.name.trim()) { toast('Введите имя'); return; }
    let age = Math.round(Number(editing.age));
    // Если задана дата рождения — age пересчитывается из неё автоматически (точнее)
    if (editing.birthDate) {
      const fromBirth = ageFromBirthDate(editing.birthDate);
      if (!Number.isFinite(fromBirth) || fromBirth < 1 || fromBirth > 100) {
        toast('Проверьте дату рождения — возраст должен быть 1–100 лет');
        return;
      }
      age = fromBirth;
    } else {
      if (!Number.isFinite(age) || age < 1 || age > 100) { toast('Возраст от 1 до 100'); return; }
    }
    const weight = Number(editing.weight);
    if (!Number.isFinite(weight) || weight < 3 || weight > 300) { toast('Вес от 3 до 300 кг'); return; }
    const height = Number(editing.height);
    if (!Number.isFinite(height) || height < 50 || height > 250) { toast('Рост от 50 до 250 см'); return; }
    const safe: Member = age < 18 ? { ...editing, goal: 'keep', age } : { ...editing, age };
    dispatch({ type: 'member-save', member: { ...safe, name: safe.name.trim(), age, weight, height } });
    toast('Профиль сохранён ✓');
    setEditing(null);
    setViewingId(safe.id);
  };

  const toggleHard = (tag: string) => {
    if (!editing) return;
    const list = editing.restrictions ?? [];
    const has = list.find((r) => r.tag === tag && r.kind !== 'hate' && r.kind !== 'lifestyle' && r.kind !== 'temporary');
    setEditing({
      ...editing,
      restrictions: has
        ? list.filter((r) => r !== has)
        : [...list, { tag, kind: 'allergy' }],
    });
  };

  const toggleSoft = (tag: string) => {
    if (!editing) return;
    const list = editing.restrictions ?? [];
    const has = list.find((r) => r.tag === tag && (r.kind === 'hate' || r.kind === 'lifestyle' || r.kind === 'temporary'));
    setEditing({
      ...editing,
      restrictions: has ? list.filter((r) => r !== has) : [...list, { tag, kind: 'hate' }],
    });
  };

  const setKind = (tag: string, kind: RestrictionKind) => {
    if (!editing) return;
    setEditing({
      ...editing,
      restrictions: (editing.restrictions ?? []).map((r) => (r.tag === tag ? { ...r, kind } : r)),
    });
  };

  const onPhoto = (e: React.ChangeEvent<HTMLInputElement>) => {
    if (!editing) return;
    const f = e.target.files?.[0];
    if (!f) return;
    if (f.size > 1.5 * 1024 * 1024) { toast('Фото до 1.5 МБ'); return; }
    const reader = new FileReader();
    reader.onload = () => {
      setEditing({ ...editing, photo: reader.result as string, avatarMode: 'photo' });
    };
    reader.readAsDataURL(f);
  };

  /* ================== РЕДАКТИРОВАНИЕ ================== */
  if (editing) {
    const child = isChild(editing);
    const macros = memberMacros(editing);
    const hardList = (editing.restrictions ?? []).filter((r) => r.kind !== 'hate' && r.kind !== 'lifestyle' && r.kind !== 'temporary');
    const softList = (editing.restrictions ?? []).filter((r) => r.kind === 'hate' || r.kind === 'lifestyle' || r.kind === 'temporary');
    const hardTags = new Set(hardList.map((r) => r.tag));
    const softTags = new Set(softList.map((r) => r.tag));

    return (
      <Sheet open={open} onClose={() => { setEditing(null); setViewingId(viewingId); }} title={editing.name || 'Новый член семьи'} tall>
        <div className="form">
          {/* Аватар: фото / эмодзи / иллюстрация */}
          <div className="avatar-row">
            <Avatar member={editing} size={72} />
            <div className="avatar-actions">
              <input ref={fileRef} type="file" accept="image/*" onChange={onPhoto} hidden />
              <button className="btn btn-ghost btn-sm" onClick={() => fileRef.current?.click()}>
                📷 Загрузить фото
              </button>
              <div className="seg-mini">
                <button
                  className={editing.avatarMode === 'illustration' ? 'seg-mini-on' : ''}
                  onClick={() => setEditing({ ...editing, avatarMode: 'illustration' })}
                >Рисунок</button>
                <button
                  className={editing.avatarMode === 'emoji' ? 'seg-mini-on' : ''}
                  onClick={() => setEditing({ ...editing, avatarMode: 'emoji' })}
                >Эмодзи</button>
                {editing.photo && (
                  <button
                    className={editing.avatarMode === 'photo' ? 'seg-mini-on' : ''}
                    onClick={() => setEditing({ ...editing, avatarMode: 'photo' })}
                  >Фото</button>
                )}
              </div>
            </div>
          </div>

          <Field label="Эмодзи-аватар" hint="Используется в режиме «Эмодзи»; выбор сразу применяется к превью">
            <div className="emoji-row">
              {EMOJIS.map((e) => (
                <button
                  key={e}
                  className={'emoji-pick' + (editing.emoji === e && editing.avatarMode === 'emoji' ? ' on' : '')}
                  onClick={() => setEditing({ ...editing, emoji: e, avatarMode: 'emoji' })}
                >{e}</button>
              ))}
            </div>
          </Field>

          <Field label="Кем приходится семье" hint="Помогает мгновенно понять, кто есть кто в карточках">
            <div className="chips">
              {ROLES.map((r) => (
                <Chip key={r} active={editing.role === r} onClick={() => setEditing({ ...editing, role: r })}>
                  {roleLabel(r)}
                </Chip>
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
            <Field
              label="Возраст"
              hint={child ? `Категория: ${childCategory(editing.age)}${editing.birthDate ? ' · по дате рождения' : ''}` : (editing.birthDate ? 'Обновится из даты рождения' : undefined)}
            >
              <input
                type="number"
                inputMode="numeric"
                value={editing.age}
                disabled={!!editing.birthDate}
                onChange={(e) => setEditing({ ...editing, age: +e.target.value })}
              />
            </Field>
          </div>
          <Field label="Дата рождения" hint="Необязательно. Если указать — возраст пересчитается автоматически (точнее). Без даты просто введите возраст.">
            <input
              type="date"
              value={editing.birthDate ?? ''}
              max={new Date().toISOString().slice(0, 10)}
              min="1925-01-01"
              onChange={(e) => {
                const v = e.target.value || undefined;
                setEditing({ ...editing, birthDate: v, age: v ? (ageFromBirthDate(v) || editing.age) : editing.age });
              }}
            />
          </Field>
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
              <p className="hint">Нормы считаются по возрастной методике ({kcalMethod(editing)}). Похудение и наборы веса детям не назначаются — при вопросах веса обратитесь к педиатру.</p>
            </div>
          )}

          <div className="kcal-preview">
            <b>{macros.kcal.toLocaleString('ru-RU')} ккал/день</b>
            <MacroBar p={macros.p} f={macros.f} c={macros.c} />
            <span className="hint">Метод расчёта: {kcalMethod(editing)}</span>
          </div>

          {/* ===== Жёсткие ограничения ===== */}
          <Field label="Строго исключить" hint="Аллергии, непереносимости, религиозное — блюда с этим никогда не попадут в рацион этого человека">
            <div className="chips">
              {ALLERGEN_CATALOG.map((a) => (
                <Chip key={a.tag} tone="warn" active={hardTags.has(a.tag)} onClick={() => toggleHard(a.tag)}>{a.label}</Chip>
              ))}
            </div>
            {hardList.length > 0 && (
              <div className="restriction-list">
                {hardList.map((r) => (
                  <div key={r.tag} className="restriction-row">
                    <b>{ALLERGEN_CATALOG.find((a) => a.tag === r.tag)?.label ?? r.tag}</b>
                    <div className="restriction-kinds">
                      {HARD_KINDS.map((k) => (
                        <button
                          key={k.v}
                          className={r.kind === k.v ? 'seg-mini-on' : ''}
                          onClick={() => setKind(r.tag, k.v)}
                        >{k.label}</button>
                      ))}
                    </div>
                    <button className="icon-btn" onClick={() => toggleHard(r.tag)} aria-label="Убрать">✕</button>
                  </div>
                ))}
              </div>
            )}
          </Field>
          <Field label="Своя причина (например, редкий продукт)">
            <input
              placeholder="Например: кинза"
              onKeyDown={(e) => {
                const el = e.currentTarget;
                if (e.key === 'Enter' && el.value.trim()) {
                  toggleHard(el.value.trim());
                  el.value = '';
                }
              }}
            />
          </Field>

          {/* ===== Мягкие ограничения ===== */}
          <Field label="Не любит / старается избегать" hint="Автоподбор старается не предлагать такое, но вручную выбрать можно">
            <div className="chips">
              {SOFT_TAGS.map((t) => (
                <Chip key={t} active={softTags.has(t)} onClick={() => toggleSoft(t)}>{t}</Chip>
              ))}
            </div>
          </Field>

          <div className="btn-row">
            <button className="btn btn-green btn-block" onClick={save}>Сохранить</button>
            {state.members.some((m) => m.id === editing.id) && state.members.length > 1 && (
              <button
                className="btn btn-ghost btn-danger"
                onClick={() => {
                  if (confirm(`Удалить профиль «${editing.name}»? Блюдо этого человека исчезнет из планов, история съеденного очистится.`)) {
                    dispatch({ type: 'member-remove', id: editing.id });
                    setEditing(null);
                    setViewingId(null);
                    toast('Профиль удалён');
                  }
                }}
              >
                Удалить
              </button>
            )}
          </div>
        </div>
      </Sheet>
    );
  }

  /* ================== ПРОФИЛЬ УЧАСТНИКА ================== */
  if (viewing) {
    return (
      <MemberProfile
        member={viewing}
        onEdit={() => setEditing({ ...emptyRestrictionLists(viewing) })}
        onClose={onClose}
        onBack={() => setViewingId(null)}
      />
    );
  }

  /* ================== ОБЩИЙ СПИСОК СЕМЬИ ================== */
  return (
    <Sheet open={open} onClose={onClose} title="Моя семья" tall>
      <p className="hint">Нажмите на человека, чтобы открыть его личный профиль: меню, съеденное и ограничения.</p>
      <div className="family-list">
        {state.members.map((m) => {
          const macros = memberMacros(m);
          const child = isChild(m);
          const hard = (m.restrictions ?? []).filter((r) => r.kind !== 'hate' && r.kind !== 'lifestyle' && r.kind !== 'temporary');
          const soft = (m.restrictions ?? []).filter((r) => r.kind === 'hate' || r.kind === 'lifestyle' || r.kind === 'temporary');
          return (
            <button key={m.id} className="family-card" onClick={() => setViewingId(m.id)}>
              <Avatar member={m} size={56} />
              <div className="family-info">
                <b>{m.name} · {roleLabel(m.role)}</b>
                <span>
                  {m.age} {ageWord(m.age)}{child && ` · ${childCategory(m.age)}`} · {macros.kcal.toLocaleString('ru-RU')} ккал · {m.weight} кг
                </span>
                {(hard.length > 0 || soft.length > 0) && (
                  <span className="family-tags">
                    {hard.map((r) => <i key={r.tag + r.kind} className="tag tag-warn">⚠ {r.tag}</i>)}
                    {soft.map((r) => <i key={r.tag} className="tag">не ест {r.tag}</i>)}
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

/* ================== ПРОФИЛЬ: план, съеденное, ограничения ================== */

function MemberProfile({
  member, onEdit, onClose, onBack,
}: { member: Member; onEdit: () => void; onClose: () => void; onBack: () => void }) {
  const { state, dispatch } = useStore();
  const toast = useToast();
  const dayIdx = (new Date().getDay() + 6) % 7;
  const week = buildWeek(state.members, state.weekSeed, state.swaps);
  const macros = memberMacros(member);
  const child = isChild(member);
  const [extraProduct, setExtraProduct] = useState<string>('banana');
  const [extraGrams, setExtraGrams] = useState(100);

  const intake = dayIntakeForMember(week, dayIdx, member, state.eaten, state.extraFoods);

  const birthDateStr = member.birthDate
    ? new Date(member.birthDate).toLocaleDateString('ru-RU', { day: 'numeric', month: 'long', year: 'numeric' })
    : null;

  const setEaten = (slot: string, status: 'full' | 'partial' | 'skipped' | null, grams?: number) => {
    dispatch({
      type: 'eaten-set',
      day: dayIdx,
      slot,
      memberId: member.id,
      record: status === null ? null : status === 'partial' ? { status: 'partial', grams: grams ?? 0 } : { status },
    });
  };

  const addExtra = () => {
    const p = PRODUCTS.find((x) => x.id === extraProduct);
    if (!p) return;
    dispatch({
      type: 'extra-add',
      food: {
        id: 'x' + Date.now(),
        memberId: member.id,
        day: dayIdx,
        name: p.name,
        grams: extraGrams,
        kcal100: KCAL[p.id] ?? 100,
        productId: p.id,
      },
    });
    toast(`Добавлено: ${p.name} ${extraGrams} г`);
  };

  return (
    <Sheet open onClose={onClose} title={`${member.name} · профиль`} tall>
      <div className="member-profile">
        <div className="profile-head">
          <Avatar member={member} size={64} />
          <div>
            <b>{member.name}</b>
            <span>{roleLabel(member.role)} · {member.age} {ageWord(member.age)}{child && ` · ${childCategory(member.age)}`}</span>
            {birthDateStr && <span className="hint">Дата рождения: {birthDateStr}</span>}
            <span className="hint">Норма: {macros.kcal.toLocaleString('ru-RU')} ккал · {kcalMethod(member)}</span>
          </div>
          <button className="btn btn-ghost btn-sm" onClick={onEdit}>✎ Данные</button>
        </div>

        {/* Съедено сегодня */}
        <div className="intake-card">
          <div className="intake-row">
            <div><span>Съедено</span><b>{intake.eatenKcal.toLocaleString('ru-RU')}</b></div>
            <div><span>из нормы</span><b>{intake.target.toLocaleString('ru-RU')}</b></div>
            <div className="green"><span>Осталось</span><b>{intake.remaining.toLocaleString('ru-RU')}</b></div>
          </div>
          <MacroBar
            p={Math.round((intake.eatenKcal / Math.max(1, intake.target)) * macros.p)}
            f={Math.round((intake.eatenKcal / Math.max(1, intake.target)) * macros.f)}
            c={Math.round((intake.eatenKcal / Math.max(1, intake.target)) * macros.c)}
          />
          <p className="hint">Заполняется, когда отмечаете блюда съеденными ниже. Пропущенные и частичные учитываются точно.</p>
        </div>

        {/* Рацион на сегодня */}
        <div className="section-head"><h2>Рацион на сегодня</h2></div>
        <div className="plan-list">
          {(week[dayIdx] ?? []).map((meal) => {
            const r = mealForMember(meal, member.id);
            const rec = state.eaten[eatenKey(dayIdx, meal.slot, member.id)];
            const planned = meal.gramsByMember[member.id] ?? 0;
            const kcal = r ? mealKcalForMember(meal, member.id) : 0;
            return (
              <div key={meal.slot} className={'plan-row' + (rec ? ' eaten-' + rec.status : '')}>
                <div className="plan-row-info">
                  <span className="meal-slot">{SLOT_LABEL[meal.slot]}</span>
                  {r ? <b>{r.title}</b> : <b className="danger">Нет безопасного блюда</b>}
                  <span className="hint">{r ? `${planned} г · ${kcal} ккал` : 'Смягчите ограничения в данных'}</span>
                </div>
                {r && (
                  <div className="eaten-controls">
                    <button
                      className={'eaten-btn' + (rec?.status === 'full' ? ' on' : '')}
                      onClick={() => setEaten(meal.slot, rec?.status === 'full' ? null : 'full')}
                      title="Съел всё"
                    >✓ Съел</button>
                    <button
                      className={'eaten-btn' + (rec?.status === 'skipped' ? ' skip-on' : '')}
                      onClick={() => setEaten(meal.slot, rec?.status === 'skipped' ? null : 'skipped')}
                      title="Пропустил"
                    >✕ Пропустил</button>
                    {rec?.status === 'partial' && (
                      <span className="partial-grams">
                        <input
                          type="number"
                          inputMode="numeric"
                          value={rec.grams ?? planned}
                          min={0}
                          max={planned}
                          onChange={(e) => setEaten(meal.slot, 'partial', Math.max(0, Math.min(planned, +e.target.value)))}
                        /> г
                      </span>
                    )}
                    <button
                      className={'eaten-btn' + (rec?.status === 'partial' ? ' part-on' : '')}
                      onClick={() => setEaten(meal.slot, rec?.status === 'partial' ? null : 'partial', planned)}
                      title="Съел частично"
                    >½ Частично</button>
                  </div>
                )}
              </div>
            );
          })}
        </div>

        {/* Дополнительная еда */}
        <div className="section-head"><h2>Еда вне плана</h2></div>
        <div className="extra-add">
          <select value={extraProduct} onChange={(e) => setExtraProduct(e.target.value)}>
            {PRODUCTS.map((p) => <option key={p.id} value={p.id}>{p.emoji} {p.name}</option>)}
          </select>
          <input
            type="number"
            inputMode="numeric"
            value={extraGrams}
            min={10}
            step={10}
            onChange={(e) => setExtraGrams(Math.max(10, +e.target.value))}
          />
          <span className="hint">г · ≈ {Math.round((KCAL[extraProduct] ?? 100) * extraGrams / 100)} ккал</span>
          <button className="btn btn-ghost btn-sm" onClick={addExtra}>＋ Добавить</button>
        </div>
        {intake.extras.length > 0 && (
          <ul className="extra-list">
            {intake.extras.map((e) => (
              <li key={e.id}>
                <span>{e.name} · {e.grams} г</span>
                <div>
                  <b>{Math.round((e.kcal100 * e.grams) / 100)} ккал</b>
                  <button className="icon-btn" onClick={() => dispatch({ type: 'extra-remove', id: e.id })} aria-label="Убрать">✕</button>
                </div>
              </li>
            ))}
          </ul>
        )}

        {/* Ограничения */}
        <div className="section-head"><h2>Ограничения питания</h2></div>
        {(() => {
          const hard = (member.restrictions ?? []).filter((r) => r.kind !== 'hate' && r.kind !== 'lifestyle' && r.kind !== 'temporary');
          const soft = (member.restrictions ?? []).filter((r) => r.kind === 'hate' || r.kind === 'lifestyle' || r.kind === 'temporary');
          const kindLabel: Record<string, string> = {
            allergy: 'аллергия', intolerance: 'непереносимость', never: 'не ест', religious: 'религ./этика',
            hate: 'не любит', lifestyle: 'образ жизни', temporary: 'временно',
          };
          return (
            <div className="restrict-summary">
              {hard.length === 0 && soft.length === 0 && <p className="hint">Ограничений нет — подходят любые блюда.</p>}
              {hard.map((r) => <i key={r.tag + r.kind} className="tag tag-warn">⚠ {r.tag} ({kindLabel[r.kind]})</i>)}
              {soft.map((r) => <i key={r.tag + r.kind} className="tag">{r.tag} ({kindLabel[r.kind]})</i>)}
              <p className="hint">Меняется в разделе «✎ Данные».</p>
            </div>
          );
        })()}

        <div className="btn-row">
          <button className="btn btn-ghost btn-block" onClick={onBack}>← Назад к семье</button>
          <button className="btn btn-dark btn-block" onClick={onClose}>Закрыть</button>
        </div>
      </div>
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
