import type { Member } from '../lib/types';

/**
 * Аватар члена семьи.
 * Если есть загруженное фото — показываем его.
 * Если нет — рисуем иллюстрированный SVG-аватар по родственной роли и полу,
 * с различимыми цветами. Это не «иконка», а персонаж — человек или ребёнок.
 */

const PALETTE = [
  { bg: '#e8b28a', hair: '#3a2a1a', body: '#2f7a4d' }, // мать/дочь
  { bg: '#f0c9a0', hair: '#2a1a0a', body: '#1e4d33' }, // отец/сын
  { bg: '#d9b98c', hair: '#7a5a3a', body: '#5d8a4c' }, // бабушка
  { bg: '#c9a47a', hair: '#5a3a2a', body: '#8a6547' }, // дедушка
];

function roleColor(role: Member['role'], sex: Member['sex']) {
  if (role === 'grandmother') return PALETTE[2];
  if (role === 'grandfather') return PALETTE[3];
  // отец/брат/сын — мужская палитра, мать/сестра/дочь — женская
  return sex === 'm' ? PALETTE[1] : PALETTE[0];
}

const ROLE_LABELS: Record<Member['role'], string> = {
  father: 'Папа',
  mother: 'Мама',
  son: 'Сын',
  daughter: 'Дочь',
  brother: 'Брат',
  sister: 'Сестра',
  grandfather: 'Дедушка',
  grandmother: 'Бабушка',
  other: 'Родственник',
};

export function roleLabel(role: Member['role']): string {
  return ROLE_LABELS[role] ?? 'Родственник';
}

/**
 * SVG-аватар персонажа по умолчанию.
 * Рисует голову/плечи/волосы, distinguishes взрослых и детей (дети — круглее, меньше плечи).
 */
function IllustratedAvatar({ member, size }: { member: Member; size: number }) {
  const c = roleColor(member.role, member.sex);
  const isChild = member.age < 18;
  const isElder = member.role === 'grandfather' || member.role === 'grandmother';
  // лицо — по полу/возрасту
  const hairTop = isElder ? 36 : member.sex === 'm' && !isChild ? 32 : 24; // высота волос
  const shoulderW = isChild ? 60 : 76;
  return (
    <svg viewBox="0 0 100 100" width={size} height={size} aria-hidden="true" className="avatar-svg">
      {/* фон-кружок */}
      <circle cx="50" cy="50" r="49" fill={c.bg} opacity="0.35" />
      <circle cx="50" cy="50" r="49" fill="none" stroke={c.bg} strokeWidth="2" />
      {/* плечи/туловище */}
      <path
        d={`M${50 - shoulderW / 2} 100 q${shoulderW / 2} -22 ${shoulderW / 2} -22 q${shoulderW / 2} 0 ${shoulderW / 2} 22 z`}
        fill={c.body}
      />
      {/* шея */}
      <rect x="44" y="58" width="12" height="12" rx="4" fill={c.bg} />
      {/* голова */}
      <circle cx="50" cy="42" r={isChild ? 18 : 16} fill={c.bg} stroke="rgba(0,0,0,.12)" strokeWidth="0.8" />
      {/* волосы */}
      {member.sex === 'f' ? (
        // длинные волосы для женских ролей
        <path
          d={`M32 42 q-2 -${hairTop} 18 -${hairTop + 4} q18 0 18 ${hairTop + 4} q2 12 -4 16 q-4 -10 -14 -10 q-10 0 -14 10 q-6 -4 -4 -16 z`}
          fill={c.hair}
        />
      ) : member.sex === 'm' && !isElder ? (
        // короткие волосы для мужчин
        <path d={`M33 38 q0 -${hairTop} 17 -${hairTop} q17 0 17 ${hairTop} q-2 4 -17 4 q-15 0 -17 -4 z`} fill={c.hair} />
      ) : isElder ? (
        // лысина с боковыми волосами для дедушки/бабушки
        <path d={`M34 40 q-2 -8 16 -10 q18 2 16 10 q-2 4 -16 4 q-14 0 -16 -4 z`} fill={c.hair} opacity="0.85" />
      ) : (
        // нейтральные короткие
        <path d={`M33 38 q0 -${hairTop} 17 -${hairTop} q17 0 17 ${hairTop} q-2 4 -17 4 q-15 0 -17 -4 z`} fill={c.hair} />
      )}
      {/* глаза */}
      <circle cx="44" cy="42" r="1.6" fill="#1c1b18" />
      <circle cx="56" cy="42" r="1.6" fill="#1c1b18" />
      {/* улыбка */}
      <path d="M44 48 q6 4 12 0" stroke="#1c1b18" strokeWidth="1.2" fill="none" strokeLinecap="round" />
      {/* декоративный элемент для детей */}
      {isChild && <circle cx="50" cy="32" r="2" fill="#e8b84b" />}
    </svg>
  );
}

export default function Avatar({ member, size = 48 }: { member: Member; size?: number }) {
  if (member.photo) {
    return (
      <span className="avatar avatar-photo" style={{ width: size, height: size }}>
        <img src={member.photo} alt={member.name} width={size} height={size} />
      </span>
    );
  }
  return (
    <span className="avatar" style={{ width: size, height: size }}>
      <IllustratedAvatar member={member} size={size} />
    </span>
  );
}
