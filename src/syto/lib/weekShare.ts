/**
 * Шеринг недели ссылкой: кодируем seed/swaps/planMode в base64 для URL.
 * Виральная петля «покажи меню подруге»: подруга открывает ссылку,
 * видит ту же неделю, может её применить или сохранить в любимые.
 *
 * Формат: { v: 1, seed, swaps, mode } — компактный JSON без пробелов,
 * затем base64url. В URL: /?week=eyJ2IjoxLCJzZWVkIjo3fQ
 */

import type { PlanMode } from './types';

const VERSION = 1;

export interface WeekSharePayload {
  v: number;
  seed: number;
  swaps: Record<string, string>;
  mode: PlanMode;
}

/** Кодирует неделю в строку для URL (base64url, без padding). */
export function encodeWeekShare(payload: Omit<WeekSharePayload, 'v'>): string {
  const obj: WeekSharePayload = { v: VERSION, ...payload };
  const json = JSON.stringify(obj);
  // btoa работает в браузере с латиницей; наши ключи ascii —没问题
  const b64 = btoa(unescape(encodeURIComponent(json)));
  // base64url: + → -, / → _, без = в конце
  return b64.replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}

/** Декодирует неделю из URL-параметра. Возвращает null при любой ошибке. */
export function decodeWeekShare(encoded: string): WeekSharePayload | null {
  try {
    // base64url → base64
    let b64 = encoded.replace(/-/g, '+').replace(/_/g, '/');
    // восстановим padding
    while (b64.length % 4) b64 += '=';
    const json = decodeURIComponent(escape(atob(b64)));
    const obj = JSON.parse(json);
    if (!obj || typeof obj !== 'object') return null;
    if (obj.v !== VERSION) return null;
    if (!Number.isFinite(Number(obj.seed))) return null;
    if (!obj.swaps || typeof obj.swaps !== 'object') return null;
    const mode: PlanMode = obj.mode === 'personal' ? 'personal' : 'shared';
    return {
      v: VERSION,
      seed: Number(obj.seed),
      swaps: obj.swaps as Record<string, string>,
      mode,
    };
  } catch {
    return null;
  }
}

/** Текущий URL с параметром ?week=... или без. */
export function shareWeekUrl(payload: Omit<WeekSharePayload, 'v'>): string {
  const encoded = encodeWeekShare(payload);
  // location.href с заменой/добавлением параметра
  if (typeof window === 'undefined') return `/?week=${encoded}`;
  const url = new URL(window.location.href);
  url.searchParams.set('week', encoded);
  return url.toString();
}

/** Прочитать параметр ?week= из текущего URL (если есть). */
export function readWeekFromUrl(): WeekSharePayload | null {
  if (typeof window === 'undefined') return null;
  const url = new URL(window.location.href);
  const v = url.searchParams.get('week');
  if (!v) return null;
  return decodeWeekShare(v);
}

/** Удалить параметр ?week из URL (после применения, чтобы не было «залипания»). */
export function clearWeekFromUrl(): void {
  if (typeof window === 'undefined') return;
  const url = new URL(window.location.href);
  url.searchParams.delete('week');
  window.history.replaceState({}, '', url.toString());
}
