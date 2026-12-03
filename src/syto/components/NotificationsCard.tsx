import { useEffect, useState } from 'react';
import { useStore } from '../state/store';
import { useToast } from './ui';

/**
 * Карточка уведомлений (PWA push):
 * - «Пора готовить ужин» — за N минут до слота
 * - «Доставка приедет в 19:00» — напоминание о слоте
 *
 * Запрашивает разрешение Notification API и регистрирует service worker.
 * Push в прототипе — локальные уведомления (без push-сервера):
 *   1. cook reminder — по расписанию на выбранное время
 *   2. delivery reminder — по слоту ближайшего активного заказа
 *
 * Полноценный push-сервер с Web Push API — следующий шаг прототипа.
 */

export default function NotificationsCard() {
  const { state, dispatch } = useStore();
  const toast = useToast();
  const [permission, setPermission] = useState<NotificationPermission>(
    () => (typeof Notification !== 'undefined' ? Notification.permission : 'default')
  );
  const [swReady, setSwReady] = useState<boolean>(false);

  useEffect(() => {
    if (typeof navigator !== 'undefined' && 'serviceWorker' in navigator) {
      navigator.serviceWorker.register('/sw.js').then(() => {
        setSwReady(true);
      }).catch(() => {
        /* service worker не зарегистрировался — fallback на обычные уведомления */
      });
    }
  }, []);

  const requestPermission = async () => {
    if (typeof Notification === 'undefined') {
      toast('Браузер не поддерживает уведомления');
      return;
    }
    const p = await Notification.requestPermission();
    setPermission(p);
    if (p === 'granted') {
      dispatch({ type: 'notifications-set', settings: { enabled: true } });
      toast('Уведомления разрешены ✓ — настроим напоминания');
      // Демо: сразу показываем тестовое уведомление
      try {
        new Notification('СЫТО · напоминания включены', {
          body: 'Будем сообщать «пора готовить ужин» и «доставка приедет в 19:00».',
          icon: '/logo.svg',
        });
      } catch { /* SW нет — обычное уведомление */ }
    } else {
      toast(p === 'denied' ? 'Разрешение запрещено — уведомления не покажутся' : 'Разрешение не выбрано');
    }
  };

  const toggle = (key: 'cookReminder' | 'deliveryReminder') => {
    dispatch({ type: 'notifications-set', settings: { [key]: !state.notifications[key] } });
  };

  const setCookTime = (time: string) => {
    dispatch({ type: 'notifications-set', settings: { cookTime: time } });
  };

  // Демо: показать тестовое «пора готовить»
  const testCook = () => {
    if (permission !== 'granted') {
      toast('Сначала разрешите уведомления');
      return;
    }
    try {
      new Notification('СЫТО · пора готовить ужин 🍳', {
        body: 'Сейчас 18:00 — время начать готовить ужин по плану недели.',
        icon: '/logo.svg',
      });
      toast('Тестовое уведомление отправлено ✓');
    } catch {
      toast('Не удалось показать уведомление');
    }
  };

  // Демо: показать тестовое «доставка приедет»
  const testDelivery = () => {
    if (permission !== 'granted') {
      toast('Сначала разрешите уведомления');
      return;
    }
    const order = state.orders.find((o) => o.status !== 'Доставлен');
    const slot = order?.slot ?? '19:00–21:00';
    try {
      new Notification('СЫТО · доставка 🛵', {
        body: `Доставка заказа ${order?.id ?? 'S-1042'} приедет в слот ${slot}.`,
        icon: '/logo.svg',
      });
      toast('Тестовое уведомление отправлено ✓');
    } catch {
      toast('Не удалось показать уведомление');
    }
  };

  return (
    <div className="notif-card">
      <div className="notif-head">
        <span className="notif-emoji">🔔</span>
        <div>
          <b>Напоминания</b>
          <span>«пора готовить ужин» и «доставка приедет в 19:00»</span>
        </div>
      </div>

      {permission !== 'granted' ? (
        <>
          <p className="hint">Разрешите уведомления, чтобы СЫТО напоминал о готовке и доставке.</p>
          <button className="btn btn-green btn-block" onClick={requestPermission}>
            🔔 Разрешить уведомления
          </button>
        </>
      ) : (
        <>
          <div className="notif-perm">
            <span className="notif-perm-state ok">✓ Разрешено</span>
            {swReady && <span className="notif-perm-state soft">service worker активен</span>}
          </div>

          <div className="notif-row">
            <div>
              <b>🍳 Напомнить «пора готовить»</b>
              <span>каждый день в указанное время — к ужину</span>
            </div>
            <button
              className={'switch' + (state.notifications.cookReminder ? ' on' : '')}
              onClick={() => toggle('cookReminder')}
              aria-pressed={state.notifications.cookReminder}
            ><span /></button>
          </div>
          {state.notifications.cookReminder && (
            <div className="notif-time">
              <label>Время напоминания:</label>
              <input
                type="time"
                value={state.notifications.cookTime ?? '18:00'}
                onChange={(e) => setCookTime(e.target.value)}
              />
            </div>
          )}

          <div className="notif-row">
            <div>
              <b>🛵 Напомнить о доставке</b>
              <span>когда активный заказ — за час до слота</span>
            </div>
            <button
              className={'switch' + (state.notifications.deliveryReminder ? ' on' : '')}
              onClick={() => toggle('deliveryReminder')}
              aria-pressed={state.notifications.deliveryReminder}
            ><span /></button>
          </div>

          <div className="notif-tests">
            <button className="btn btn-ghost btn-sm" onClick={testCook}>Тест: «пора готовить»</button>
            <button className="btn btn-ghost btn-sm" onClick={testDelivery}>Тест: «доставка»</button>
          </div>
          <p className="hint">
            Демо: уведомления локальные. В продакшн — Web Push API с подпиской и push-сервером (VAPID-ключи).
          </p>
        </>
      )}
    </div>
  );
}
