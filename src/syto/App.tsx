"use client";
import { useState } from 'react';
import { StoreProvider, useStore } from './state/store';
import { ToastProvider, useToast } from './components/ui';
import Shader from './components/Shader';
import { HowToSteps } from './components/HowTo';
import { DISH_PHOTOS } from './data/dishPhotos';
import { pullFamily } from './lib/familySync';
import { activeCartItems } from './lib/nutrition';
import Today from './screens/Today';
import Week from './screens/Week';
import Recipes from './screens/Recipes';
import Market from './screens/Market';
import Cabinet from './screens/Cabinet';

const TABS = [
  { id: 'today', label: 'Сегодня', icon: '🍳' },
  { id: 'week', label: 'Неделя', icon: '🗓' },
  { id: 'recipes', label: 'Рецепты', icon: '📖' },
  { id: 'market', label: 'Маркет', icon: '🧺' },
  { id: 'cabinet', label: 'Кабинет', icon: '👛' },
];

function Welcome() {
  const { dispatch } = useStore();
  const toast = useToast();
  const [slide, setSlide] = useState(0);
  const [code, setCode] = useState('');
  const start = async () => {
    const trimmed = code.trim();
    const valid = /^SYTO-\d{4,6}$/.test(trimmed);
    // Вход по коду семьи: если на сервере есть данные — загружаем их на это устройство
    if (valid) {
      try {
        const r = await pullFamily(trimmed);
        if (r.exists && r.snapshot) {
          dispatch({ type: 'cloud-merge', snapshot: r.snapshot });
          dispatch({ type: 'cloud-synced', at: new Date().toISOString() });
          toast('Семья найдена — данные загружены ✓');
        } else {
          dispatch({ type: 'family-code-set', code: trimmed });
          toast('Код закреплён за вами — синхронизируйте в кабинете');
        }
      } catch {
        dispatch({ type: 'family-code-set', code: trimmed });
      }
    }
    dispatch({ type: 'onboard', code });
    if (valid) toast('+300 баллов за вход по приглашению 🎁');
  };
  const slides: { emoji: string; title: string; text: string; howto?: boolean }[] = [
    { emoji: '🍲', title: 'Что приготовить?\nУже решено.', text: 'Меню на неделю для всей семьи: калории и порции под каждого, без того, что кто-то не ест.' },
    { emoji: '🧺', title: 'Одна корзина —\nвсе магазины.', text: 'Сравниваем цены сетей и фермеров, привозим доставку к ужину. Кэшбэк и баллы за каждый заказ.' },
    // Слайд-инструкция: 4 простых шага — понятно даже ребёнку (по просьбе перенести сюда из кабинета)
    { emoji: '📖', title: 'Как пользоваться —\n4 простых шага.', text: '', howto: true },
    { emoji: '💚', title: 'Для семьи —\nбесплатно. Навсегда.', text: 'Платят магазины и блогеры за продажи и аудиторию. Вы просто готовите вкусно.' },
  ];
  const s = slides[slide];
  return (
    <div className="welcome">
      <Shader seed={11} />
      {/* Фото-круг — только на обычных слайдах (на слайде-инструкции он мешает тексту) */}
      {!s.howto && (
        <div className="welcome-photo">
          <img
            key={slide}
            src={[DISH_PHOTOS['borscht'], DISH_PHOTOS['plov-chicken'], DISH_PHOTOS['shchi'], DISH_PHOTOS['syrniki']][slide] ?? Object.values(DISH_PHOTOS)[0]}
            alt=""
          />
        </div>
      )}
      <div className="welcome-inner">
        {/* Логотип скрываем на слайде-инструкции: он накладывается на заголовок */}
        {!s.howto && <div className="welcome-logo">СЫТО<span>.</span></div>}
        <div className={'welcome-slide' + (s.howto ? ' howto-slide' : '')} key={slide}>
          {s.howto ? (
            <>
              <h1>{s.title.split('\n').map((l, i) => <span key={i}>{l}<br /></span>)}</h1>
              <HowToSteps compact />
            </>
          ) : (
            <>
              <div className="welcome-emoji">{s.emoji}</div>
              <h1>{s.title.split('\n').map((l, i) => <span key={i}>{l}<br /></span>)}</h1>
              <p>{s.text}</p>
            </>
          )}
        </div>
        <div className="welcome-dots">
          {slides.map((_, i) => (
            <button key={i} className={i === slide ? 'on' : ''} onClick={() => setSlide(i)} aria-label={`Слайд ${i + 1}`} />
          ))}
        </div>
        {slide === slides.length - 1 && (
          <input
            className="welcome-code"
            value={code}
            onChange={(e) => setCode(e.target.value)}
            placeholder="Код семьи / приглашения: SYTO-1000 (необязательно)"
          />
        )}
        {slide < slides.length - 1 ? (
          <button className="btn btn-dark btn-block" onClick={() => setSlide(slide + 1)}>Дальше</button>
        ) : (
          <button className="btn btn-green btn-block" onClick={start}>
            Начать · демо-семья уже внутри
          </button>
        )}
        <button className="welcome-skip" onClick={start}>Пропустить</button>
      </div>
    </div>
  );
}

function Shell() {
  const { state } = useStore();
  const [tab, setTab] = useState('today');
  const go = (t: string) => { setTab(t); window.scrollTo({ top: 0 }); };

  if (!state.onboarded) return <Welcome />;

  return (
    <div className="app">
      <header className="app-head">
        <div className="logo">СЫТО<span>.</span></div>
        <span className="app-tag">семейное питание</span>
      </header>
      <main key={tab} className="fade-in">
        {tab === 'today' && <Today go={go} />}
        {tab === 'week' && <Week go={go} />}
        {tab === 'recipes' && <Recipes />}
        {tab === 'market' && <Market go={go} />}
        {tab === 'cabinet' && <Cabinet go={go} />}
      </main>
      <nav className="tabbar">
        {TABS.map((t) => (
          <button key={t.id} className={'tab' + (tab === t.id ? ' tab-on' : '')} onClick={() => go(t.id)}>
            <span className="tab-icon">
              {t.icon}
              {t.id === 'market' && state.cart.length > 0 && (
                <i className="tab-badge">{activeCartItems(state.cart, state.pantry).length || '🏠'}</i>
              )}
            </span>
            <span className="tab-label">{t.label}</span>
          </button>
        ))}
      </nav>
    </div>
  );
}

export default function App() {
  return (
    <StoreProvider>
      <ToastProvider>
        <div className="ambient"><Shader seed={23} /></div>
        <Shell />
      </ToastProvider>
    </StoreProvider>
  );
}
