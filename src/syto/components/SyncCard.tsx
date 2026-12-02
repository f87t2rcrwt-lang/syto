import { useState } from 'react';
import { useStore } from '../state/store';
import { useToast } from './ui';
import { generateFamilyCode, isFamilyCodeValid, pullFamily, pushFamily } from '../lib/familySync';

/**
 * Синхронизация семьи между устройствами: код SYTO-XXXX.
 * Прототип: один снапшот состояния на код — «Сохранить в облако» с текущего
 * устройства, «Загрузить» на другом. Данные хранятся в SQLite на бэкенде.
 */
export default function SyncCard() {
  const { state, dispatch } = useStore();
  const toast = useToast();
  const [code, setCode] = useState('');
  const [busy, setBusy] = useState(false);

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
