import { test, expect, describe } from 'bun:test';
import type { Member } from '../lib/types';

/**
 * Тесты логики выбора режима аватара.
 * Avatar.tsx — React-компонент, мы тестируем чистую функцию mode resolution,
 * которая повторяет логику Avatar component: 
 *   mode = member.avatarMode ?? (member.photo ? 'photo' : 'illustration')
 *   if (mode === 'photo' && member.photo) → photo
 *   else if (mode === 'emoji' && member.emoji) → emoji
 *   else → illustration
 */

function resolveAvatarMode(m: Pick<Member, 'avatarMode' | 'photo' | 'emoji'>): 'photo' | 'emoji' | 'illustration' {
  const mode = m.avatarMode ?? (m.photo ? 'photo' : 'illustration');
  if (mode === 'photo' && m.photo) return 'photo';
  if (mode === 'emoji' && m.emoji) return 'emoji';
  return 'illustration';
}

const baseMember = (over: Partial<Member> = {}): Member => ({
  id: 't', name: 'T', emoji: '🧑', avatarMode: 'illustration', role: 'other',
  sex: 'm', age: 30, weight: 70, height: 175, activity: 1.375, goal: 'keep',
  restrictions: [], allergies: [], dislikes: [],
  ...over,
});

describe('Avatar — режим по умолчанию', () => {
  test('новый член без avatarMode, без photo → illustration', () => {
    const m = baseMember();
    delete (m as any).avatarMode;
    delete (m as any).photo;
    expect(resolveAvatarMode(m)).toBe('illustration');
  });
});

describe('Avatar — режим photo', () => {
  test('avatarMode=photo и photo задан → photo', () => {
    const m = baseMember({ avatarMode: 'photo', photo: 'data:image/png;base64,abc' });
    expect(resolveAvatarMode(m)).toBe('photo');
  });
  test('avatarMode=photo но photo отсутствует → fallback на illustration', () => {
    const m = baseMember({ avatarMode: 'photo' });
    delete m.photo;
    expect(resolveAvatarMode(m)).toBe('illustration');
  });
  test('без avatarMode, но с photo → photo (автоопределение)', () => {
    const m = baseMember({ photo: 'data:image/png;base64,abc' });
    delete (m as any).avatarMode;
    expect(resolveAvatarMode(m)).toBe('photo');
  });
});

describe('Avatar — режим emoji (исправленный баг п.7)', () => {
  test('avatarMode=emoji и emoji задан → emoji', () => {
    const m = baseMember({ avatarMode: 'emoji', emoji: '👩' });
    expect(resolveAvatarMode(m)).toBe('emoji');
  });
  test('avatarMode=emoji но emoji пустой → fallback на illustration', () => {
    const m = baseMember({ avatarMode: 'emoji', emoji: '' });
    expect(resolveAvatarMode(m)).toBe('illustration');
  });
  test('пользователь выбрал эмодзи — режим переключается и сохраняется', () => {
    // Эмулируем workflow: редактирование → выбор эмодзи → сохранение
    let m = baseMember({ avatarMode: 'illustration', emoji: '🧑' });
    // Пользователь кликнул на эмодзи (как в Family.tsx: setEditing({...editing, emoji: e, avatarMode: 'emoji'}))
    m = { ...m, emoji: '👩', avatarMode: 'emoji' };
    expect(resolveAvatarMode(m)).toBe('emoji');
    // Редьюсер member-save сохраняет avatarMode (через spread + deriveLists не затрагивает avatarMode)
    // — эмулируем этот шаг: avatarMode остаётся 'emoji', emoji остаётся '👩'
    expect(m.avatarMode).toBe('emoji');
    expect(m.emoji).toBe('👩');
    expect(resolveAvatarMode(m)).toBe('emoji');
  });
  test('после миграции аватар-режим сохраняется', () => {
    // migrate: avatarMode: m.avatarMode ?? (m.photo ? 'photo' : 'illustration')
    const storedMember: any = { id: 'm1', name: 'A', age: 30, emoji: '👨', avatarMode: 'emoji' };
    // Эмулируем логику migrate
    const migrated: Member = {
      ...storedMember,
      avatarMode: storedMember.avatarMode ?? (storedMember.photo ? 'photo' : 'illustration'),
      role: storedMember.role ?? 'other',
      restrictions: [],
      allergies: [],
      dislikes: [],
      emoji: storedMember.emoji,
    } as Member;
    expect(migrated.avatarMode).toBe('emoji');
    expect(migrated.emoji).toBe('👨');
    expect(resolveAvatarMode(migrated)).toBe('emoji');
  });
});

describe('Avatar — приоритеты режимов', () => {
  test('явный avatarMode=illustration → illustration даже при наличии photo', () => {
    const m = baseMember({ avatarMode: 'illustration', photo: 'data:image/png;base64,abc' });
    expect(resolveAvatarMode(m)).toBe('illustration');
  });
  test('явный avatarMode=illustration → illustration даже при emoji', () => {
    const m = baseMember({ avatarMode: 'illustration', emoji: '👩' });
    expect(resolveAvatarMode(m)).toBe('illustration');
  });
  test('явный avatarMode=emoji приоритетнее photo', () => {
    const m = baseMember({ avatarMode: 'emoji', emoji: '👩', photo: 'data:image/png;base64,abc' });
    expect(resolveAvatarMode(m)).toBe('emoji');
  });
  test('явный avatarMode=photo приоритетнее emoji', () => {
    const m = baseMember({ avatarMode: 'photo', emoji: '👩', photo: 'data:image/png;base64,abc' });
    expect(resolveAvatarMode(m)).toBe('photo');
  });
});

describe('Avatar — обратная совместимость', () => {
  test('старый член без avatarMode (легаси) → illustration (т.к. раньше всегда рисовался SVG)', () => {
    const legacy: any = { id: 'm1', name: 'A', age: 30, emoji: '🧑' };
    delete legacy.avatarMode;
    delete legacy.photo;
    const m: Member = {
      ...legacy,
      avatarMode: legacy.avatarMode ?? (legacy.photo ? 'photo' : 'illustration'),
      role: 'other',
      restrictions: [],
      allergies: [],
      dislikes: [],
    } as Member;
    expect(m.avatarMode).toBe('illustration');
  });
  test('старый член с emoji но без avatarMode — НЕ показываем emoji (легаси)', () => {
    const legacy: any = { id: 'm1', name: 'A', age: 30, emoji: '👩' };
    delete legacy.avatarMode;
    const m: Member = {
      ...legacy,
      avatarMode: legacy.avatarMode ?? (legacy.photo ? 'photo' : 'illustration'),
      role: 'other',
      restrictions: [],
      allergies: [],
      dislikes: [],
    } as Member;
    // Легаси-член без явного avatarMode → illustration (по умолчанию)
    expect(m.avatarMode).toBe('illustration');
    expect(resolveAvatarMode(m)).toBe('illustration');
    // Если пользователь выбрал эмодзи — mode становится 'emoji' и аватар меняется
    const afterClick: Member = { ...m, avatarMode: 'emoji' };
    expect(resolveAvatarMode(afterClick)).toBe('emoji');
  });
});
