/**
 * Синхронизация семьи между устройствами: вход по коду SYTO-XXXX,
 * push/pull снапшота состояния через /api/syto/sync (Prisma/SQLite на бэкенде).
 * Прототип: один снапшот на код семьи; последний push побеждает.
 */

const CODE_RE = /^SYTO-\d{4,6}$/;

export function isFamilyCodeValid(code: string): boolean {
  return CODE_RE.test(code.trim().toUpperCase());
}

/** Генерирует новый код семьи: SYTO-XXXX (1000–9999). */
export function generateFamilyCode(): string {
  return `SYTO-${1000 + Math.floor(Math.random() * 9000)}`;
}

export interface PullResult {
  exists: boolean;
  snapshot?: unknown;
  updatedAt?: string;
}

/** Загрузить снапшот семьи с сервера. */
export async function pullFamily(code: string): Promise<PullResult> {
  const res = await fetch(`/api/syto/sync?code=${encodeURIComponent(code.trim())}`);
  if (!res.ok) return { exists: false };
  const data = await res.json();
  return {
    exists: !!data.exists,
    snapshot: data.snapshot,
    updatedAt: data.updatedAt,
  };
}

/** Сохранить снапшот семьи на сервер. */
export async function pushFamily(code: string, snapshot: unknown): Promise<{ ok: boolean; updatedAt?: string; error?: string }> {
  try {
    const res = await fetch('/api/syto/sync', {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ code: code.trim(), snapshot }),
    });
    const data = await res.json().catch(() => ({}));
    if (!res.ok) return { ok: false, error: data.error ?? 'Ошибка сервера' };
    return { ok: true, updatedAt: data.updatedAt };
  } catch {
    return { ok: false, error: 'Нет связи с сервером' };
  }
}

/** Проверить, существует ли код семьи (для входа по коду с экрана приветствия). */
export async function peekFamily(code: string): Promise<boolean> {
  const r = await pullFamily(code);
  return r.exists;
}
