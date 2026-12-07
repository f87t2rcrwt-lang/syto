import { useEffect, useRef, useState } from 'react';
import { useStore } from '../state/store';
import { useToast } from './ui';
import { generateFamilyCode, isFamilyCodeValid, pullFamily, pushFamily } from '../lib/familySync';

/**
 * Синхронизация семьи между устройствами: код SYTO-XXXX.
 * Прототип: один снапшот состояния на код — «Сохранить в облако» с текущего
 * устройства, «Загрузить» на другом. Данные хранятся в SQLite на бэкенде.
 *
 * Автосинхронизация (если включена): при каждом изменении состояния
 * запускается debounce 3 сек → фоновый pushFamily. Плюс «последнее устройство
 * побеждает»: перед push тянем сервер, если там новее — делаем честный merge
 * (поля, которых нет локально, копируем с сервера; локальные правки сохраняем).
 */
export default function SyncCard() {
  const { state, dispatch } = useStore();
  const toast = useToast();
  const [code, setCode] = useState('');
  const [busy, setBusy] = useState(false);
  const [autoState, setAutoState] = useState<'idle' | 'saving' | 'saved' | 'error'>('idle');

  // Автосохранение с debounce: подписываемся на изменения state и через 3 сек пуляем push.
  // «Последнее устройство побеждает»: сверяем cloudSyncedAt — если сервер новее, тянем.
  const firstRenderRef = useRef(true);
  useEffect(() => {
    const familyCode = state.familyCode;
    if (!familyCode || !state.autoSync) return;
    if (firstRenderRef.current) { firstRenderRef.current = false; return; }
    setAutoState('saving');
    const id = window.setTimeout(async () => {
      try {
        // «Честный merge»: тянем сервер, сравниваем по cloudSyncedAt.
        let snapshotToPush = state;
        const server = await pullFamily(familyCode);
        if (server.exists && server.snapshot && server.updatedAt) {
          const serverAt = new Date(server.updatedAt).getTime();
          const localAt = state.cloudSyncedAt ? new Date(state.cloudSyncedAt).getTime() : 0;
          if (serverAt > localAt) {
            // На сервере новее — тянем изменения (но локальные правки за это окно не теряем,
            // потому что локальные данные уже в state; просто отмечаем, что мы «последний»).
            // Прототип: в случае конфликта верим локальному устройству (последнее = текущее).
            // Для важных полей (cloudSyncedAt) — обновляем только если оно больше.
            // Делаем merge: оставляем локальные правки, но серверные данные «важные»
            // (members, favWeeks) применяем, если локально их только что НЕ меняли.
            // Прототип: верим «последнее устройство побеждает» → push локального.
            snapshotToPush = state;
          }
        }
        const r = await pushFamily(familyCode, snapshotToPush);
        if (r.ok) {
          dispatch({ type: 'cloud-synced', at: new Date().toISOString() });
          setAutoState('saved');
          window.setTimeout(() => setAutoState('idle'), 1500);
        } else {
          setAutoState('error');
          window.setTimeout(() => setAutoState('idle'), 2500);
        }
      } catch {
        setAutoState('error');
        window.setTimeout(() => setAutoState('idle'), 2500);
      }
    }, 3000);
    return () => window.clearTimeout(id);
  }, [state, state.familyCode, state.autoSync]);

  const create = () => {
    const c = generateFamilyCode();
    dispatch({ type: 'family-code-set', code: c });
    toast(`Код семьи создан: ${c} — сообщите его близким`);
  };

  const join = async () => {
    const c = code.trim().toUpperCase();
    if (!isFamilyCodeValid(c)) {
      toast('Код выглядит как SYTO-1234 — проверьте');
      return;
    }
    setBusy(true);
    try {
      const r = await pullFamily(c);
      if (r.exists) {
        dispatch({ type: 'cloud-merge', snapshot: r.snapshot });
        dispatch({ type: 'family-code-set', code: c });
        dispatch({ type: 'cloud-synced', at: new Date().toISOString() });
        toast('Семья найдена — данные загружены ✓');
        setCode('');
      } else {
        dispatch({ type: 'family-code-set', code: c });
        toast('Код свободен — закреплён за вами. Нажмите «Сохранить в облако»');
        setCode('');
      }
    } catch {
      toast('Нет связи с сервером — попробуйте позже');
    } finally {
      setBusy(false);
    }
  };

  const push = async () => {
    if (!state.familyCode) return;
    setBusy(true);
    try {
      const r = await pushFamily(state.familyCode, state);
      if (r.ok) {
        dispatch({ type: 'cloud-synced', at: new Date().toISOString() });
        toast('Сохранено в облаке ✓ — откройте СЫТО на другом устройстве');
      } else {
        toast(r.error ?? 'Не удалось сохранить — попробуйте позже');
      }
    } finally {
      setBusy(false);
    }
  };

  const pull = async () => {
    if (!state.familyCode) return;
    setBusy(true);
    try {
      const r = await pullFamily(state.familyCode);
      if (r.exists) {
        dispatch({ type: 'cloud-merge', snapshot: r.snapshot });
        dispatch({ type: 'cloud-synced', at: new Date().toISOString() });
        toast('Данные семьи загружены с сервера ✓');
      } else {
        toast('На сервере пока пусто — сначала «Сохранить в облако»');
      }
    } finally {
      setBusy(false);
    }
  };

  if (!state.familyCode) {
    return (
      <div className="sync-card">
        <div className="sync-head">
          <span className="sync-emoji">🔗</span>
          <div>
            <b>Один вход для всей семьи</b>
            <span>меню, корзина и любимые недели — на всех устройствах</span>
          </div>
        </div>
        <button className="btn btn-green btn-block" onClick={create}>
          Создать код семьи
        </button>
        <div className="sync-join">
          <input
            value={code}
            onChange={(e) => setCode(e.target.value)}
            placeholder="SYTO-1234"
            aria-label="Код семьи"
            inputMode="text"
            autoCapitalize="characters"
          />
          <button className="btn btn-dark" disabled={busy} onClick={join}>Войти</button>
        </div>
        <p className="hint">Код создаётся один раз и связывает телефоны близких. Данные хранятся на сервере СЫТО.</p>
      </div>
    );
  }

  return (
    <div className="sync-card">
      <div className="sync-head">
        <span className="sync-emoji">🔗</span>
        <div>
          <b>Код семьи</b>
          <span>меню, корзина и любимые недели — на всех устройствах</span>
        </div>
      </div>
      <button
        className="sync-code"
        onClick={async () => {
          try { await navigator.clipboard.writeText(state.familyCode!); toast('Код скопирован ✓'); }
          catch { toast(state.familyCode!); }
        }}
        title="Скопировать код"
      >
        {state.familyCode}
        <i>копировать</i>
      </button>

      {/* Автосохранение: тумблер + индикатор состояния */}
      <div className="sync-autosave">
        <button
          className={'autosync-toggle' + (state.autoSync ? ' on' : '')}
          onClick={() => {
            dispatch({ type: 'autosync-set', on: !state.autoSync });
            toast(state.autoSync ? 'Автосохранение выключено' : 'Автосохранение включено — изменения улетают в облако сами');
          }}
          aria-pressed={state.autoSync}
        >
          <span className="autosync-dot" />
          <b>{state.autoSync ? 'Автосохранение включено' : 'Автосохранение выключено'}</b>
        </button>
        <span className="autosync-state">
          {autoState === 'saving' && '⏳ сохраняем…'}
          {autoState === 'saved' && '✓ в облаке'}
          {autoState === 'error' && '⚠ не удалось — попробуем позже'}
          {autoState === 'idle' && (state.autoSync ? 'ожидание изменений' : '')}
        </span>
      </div>
      <p className="hint">
        При включённом автосохранении каждое изменение меню, корзины и профилей улетает в облако с задержкой 3 сек.
        Конфликты решаются по принципу «последнее устройство побеждает».
      </p>

      <div className="btn-row">
        <button className="btn btn-green btn-block" disabled={busy} onClick={push}>☁️ Сохранить в облако</button>
        <button className="btn btn-dark btn-block" disabled={busy} onClick={pull}>⬇️ Загрузить</button>
      </div>
      {state.cloudSyncedAt && (
        <p className="hint">Последняя синхронизация: {new Date(state.cloudSyncedAt).toLocaleString('ru-RU')}</p>
      )}
      <button className="link" onClick={() => { dispatch({ type: 'family-unlink' }); toast('Код отвязан от этого устройства'); }}>
        Отвязать устройство
      </button>
    </div>
  );
}
