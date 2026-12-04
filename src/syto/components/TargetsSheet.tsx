import { useMemo } from 'react';
import { Sheet, Segmented, useToast } from './ui';
import { useStore } from '../state/store';
import {
  kcalRange, memberFactors, memberMacros, kcalMethod,
  buildWeek, eatenMacrosForMember, eatenKey, dayIntakeForMember,
} from '../lib/nutrition';
import { kcalReliability, activityAnchor } from '../lib/science';
import type { Member } from '../lib/types';

/**
 * ==================== «КАК СЧИТАЕМ?» — индивидуальный ориентир ====================
 *
 * Паттерн конкурентов (YAZIO «How our calculator works», Lifesum sliders):
 *  - показываем ДИАПАЗОН, а не одну цифру;
 *  - каждый фактор ориентира — с человеческим объяснением (индивидуальность видна);
 *  - живые «ручки»: активность и аппетит меняются прямо здесь — ориентир пересчитывается;
 *  - статус честности (расчётный ориентир / нужен специалист) всегда при числе.
 */

const STATUS_ICON: Record<string, string> = {
  estimate: '✓',
  insufficient: 'ℹ️',
  'not-applicable': 'ℹ️',
  'needs-specialist': '🩺',
};

function Bar({ label, value, max, color }: { label: string; value: number; max: number; color: string }) {
  const pct = Math.min(100, max > 0 ? (value / max) * 100 : 0);
  return (
    <div className="tmacro-row">
      <span className="tmacro-label">{label}</span>
      <div className="tmacro-track"><i style={{ width: `${pct}%`, background: color }} /></div>
      <span className="tmacro-num">{Math.round(value)} / {Math.round(max)} г</span>
    </div>
  );
}

export default function TargetsSheet({
  member, onClose,
}: {
  member: Member | null;
  onClose: () => void;
}) {
  const { state, dispatch } = useStore();
  const toast = useToast();
  const open = !!member;
  const dayIndex = (new Date().getDay() + 6) % 7;

  const week = useMemo(
    () => buildWeek(state.members, state.weekSeed, state.swaps, state.planMode),
    [state.members, state.weekSeed, state.swaps, state.planMode],
  );

  const info = useMemo(() => {
    if (!member) return null;
    const macros = memberMacros(member);
    const range = kcalRange(member);
    const rel = kcalReliability(member);
    // Факт дня: отмеченное «съедено» (макросы) + еда вне плана
    let p = 0, f = 0, c = 0;
    for (const meal of week[dayIndex] ?? []) {
      const rec = state.eaten[eatenKey(dayIndex, meal.slot, member.id)];
      if (!rec || rec.status === 'skipped') continue;
      const got = eatenMacrosForMember(meal, member.id, rec);
      p += got.p; f += got.f; c += got.c;
    }
    const intake = dayIntakeForMember(week, dayIndex, member, state.eaten, state.extraFoods);
    return { macros, range, rel, p, f, c, intake };
  }, [member, week, dayIndex, state.eaten, state.extraFoods]);

  if (!member || !info) return null;

  const { macros, range, rel } = info;
  const factors = memberFactors(member);
  const child = member.age < 18;

  const setActivity = (pal: string) => {
    const v = Number(pal);
    dispatch({ type: 'member-save', member: { ...member, activity: v } });
    toast(v === 1.4 ? 'Активность: сидячий день — ориентир пересчитан' : v === 1.6 ? 'Активность: обычная — ориентир пересчитан' : 'Активность: много движения — ориентир пересчитан');
  };

  const setAppetite = (v: number) => {
    dispatch({ type: 'member-save', member: { ...member, appetite: v } });
  };

  return (
    <Sheet open={open} onClose={onClose} title={`Ориентир · ${member.name}`} tall>
      {/* Диапазон + статус честности */}
      <div className="trange">
        <div className="trange-main">
          <b>{range[0].toLocaleString('ru-RU')}–{range[1].toLocaleString('ru-RU')}</b>
          <span>ккал на день — личный ориентир {member.name.split(' ')[0]}</span>
        </div>
        <div className={`reliability reliability-${rel.status}`}>
          <b>{STATUS_ICON[rel.status] ?? '✓'} {rel.label}</b>
          <p className="hint">{rel.explanation}</p>
        </div>
      </div>

      {/* БЖУ-полосы: факт сегодня против личного ориентира */}
      <div className="tmacros">
        <Bar label="Белки" value={info.p} max={macros.p} color="var(--green)" />
        <Bar label="Жиры" value={info.f} max={macros.f} color="var(--orange)" />
        <Bar label="Углеводы" value={info.c} max={macros.c} color="var(--blue)" />
        <p className="hint">
          Полосы — факт дня (отмеченное «съедено» + еда вне плана) против личного ориентира.
          {info.intake.extraKcal > 0 && ` Доп. еда: ${info.intake.extraKcal} ккал.`}
        </p>
      </div>

      {/* Факторы — индивидуальность на экране */}
      <div className="section-head" style={{ marginTop: 14 }}>
        <h2>Из чего сложился ориентир</h2>
      </div>
      <ul className="factor-list">
        {factors.map((f) => (
          <li key={f.label} className="factor-row">
            <span className="factor-icon" aria-hidden>{f.icon}</span>
            <div className="factor-body">
              <b>{f.label} · <span>{f.value}</span></b>
              <p>{f.effect}</p>
            </div>
          </li>
        ))}
      </ul>

      <p className="how-method hint">
        Методика: <b>{kcalMethod(member)}</b>. Сначала считаем базовый обмен
        (сколько тело тратит в покое), затем умножаем на активность. Полный
        реестр методик с первоисточниками — в Кабинете → «Наука и методики».
      </p>

      {/* Живые «ручки» индивидуальности */}
      <div className="section-head" style={{ marginTop: 14 }}>
        <h2>Настроить под человека</h2>
      </div>
      <div className="tune-block">
        <p className="hint" style={{ marginTop: 0 }}>
          Активность влияет сильнее всего. Поменяй — увидишь новый ориентир сразу.
        </p>
        <Segmented
          options={[
            { value: '1.4', label: '🪑 сидячий' },
            { value: '1.6', label: '🚶 обычный' },
            { value: '1.8', label: '⚽ активный' },
          ]}
          value={String(activityAnchor(member.activity))}
          onChange={setActivity}
        />
        <label className="appetite-line">
          <span>🍽️ Аппетит</span>
          <input
            type="range"
            min={0.8}
            max={1.2}
            step={0.05}
            value={member.appetite ?? 1}
            onChange={(e) => setAppetite(Number(e.target.value))}
            aria-label="Индивидуальный аппетит"
          />
          <b>{member.appetite && member.appetite !== 1
            ? member.appetite > 1 ? `+${Math.round((member.appetite - 1) * 100)}%`
              : `−${Math.round((1 - member.appetite) * 100)}%`
            : 'средний'}</b>
        </label>
        <p className="hint">
          Аппетит меняет порции блюд в меню, но не сам ориентир — так безопасно.
          {child && ' Детям цели снижения/набора не назначаются: организм растёт.'}
        </p>
      </div>
    </Sheet>
  );
}
