"use client";
import { useEffect, useRef, useState, type FormEvent, type ReactNode } from 'react';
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

/* Иконки таббара и шапки — контурные, fill: currentColor, 24px (как у Food.ru) */
const TAB_ICONS: Record<string, ReactNode> = {
  today: (
    <svg viewBox="0 0 24 24" aria-hidden="true">
      <path d="M11.99 2C6.47 2 2 6.48 2 12s4.47 10 9.99 10C17.52 22 22 17.52 22 12S17.52 2 11.99 2zM12 20c-4.42 0-8-3.58-8-8s3.58-8 8-8 8 3.58 8 8-3.58 8-8 8zm.5-13H11v6l5.25 3.15.75-1.23-4.5-2.67z" />
    </svg>
  ),
  week: (
    <svg viewBox="0 0 24 24" aria-hidden="true">
      <path d="M20 3h-1V1h-2v2H7V1H5v2H4c-1.1 0-2 .9-2 2v16c0 1.1.9 2 2 2h16c1.1 0 2-.9 2-2V5c0-1.1-.9-2-2-2zm0 18H4V8h16v13z" />
    </svg>
  ),
  recipes: (
    <svg viewBox="0 0 24 24" aria-hidden="true">
      <path d="M18 2H6c-1.1 0-2 .9-2 2v16c0 1.1.9 2 2 2h12c1.1 0 2-.9 2-2V4c0-1.1-.9-2-2-2zM6 4h5v8l-2.5-1.5L6 12V4z" />
    </svg>
  ),
  market: (
    <svg viewBox="0 0 24 24" aria-hidden="true">
      <path d="M15.55 13c.75 0 1.41-.41 1.75-1.03l3.58-6.49A1 1 0 0 0 20 4H5.21l-.94-2H1v2h2l3.6 7.59-1.35 2.44C4.52 15.37 5.48 17 7 17h12v-2H7l1.1-2h7.45zM7 18c-1.1 0-2 .9-2 2s.9 2 2 2 2-.9 2-2-.9-2-2-2zm10 0c-1.1 0-2 .9-2 2s.9 2 2 2 2-.9 2-2-.9-2-2-2z" />
    </svg>
  ),
  cabinet: (
    <svg viewBox="0 0 24 24" aria-hidden="true">
      <path d="M12 12c2.21 0 4-1.79 4-4s-1.79-4-4-4-4 1.79-4 4 1.79 4 4 4zm0 2c-2.67 0-8 1.34-8 4v2h16v-2c0-2.66-5.33-4-8-4z" />
    </svg>
  ),
  search: (
    <svg viewBox="0 0 24 24" aria-hidden="true">
      <path d="M15.5 14h-.79l-.28-.27A6.471 6.471 0 0 0 16 9.5 6.5 6.5 0 1 0 9.5 16c1.61 0 3.09-.59 4.23-1.57l.27.28v.79l5 4.99L20.49 19l-4.99-5zm-6 0C7.01 14 5 11.99 5 9.5S7.01 5 9.5 5 14 7.01 14 9.5 11.99 14 9.5 14z" />
    </svg>
  ),
};

const TABS = [
  { id: 'today', label: 'Сегодня' },
  { id: 'week', label: 'Неделя' },
  { id: 'recipes', label: 'Рецепты' },
  { id: 'market', label: 'Маркет' },
  { id: 'cabinet', label: 'Кабинет' },
];

function Welcome() {
  const { dispatch } = useStore();
  const toast = useToast();
  const [slide, setSlide] = useState(0);
  const [dir, setDir] = useState<1 | -1>(1); // направление перехода: 1 — вперёд, -1 — назад
  const [code, setCode] = useState('');
  const drag = useRef<{ x: number; y: number } | null>(null);
  const slideRef = useRef(0); // актуальный слайд даже между рендерами — быстрые жесты не теряются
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

  /* --- Слайдер: свайп пальцем, драг мышью и стрелки клавиатуры --- */
  const goSlide = (i: number) => {
    const n = Math.max(0, Math.min(slides.length - 1, i));
    if (n === slideRef.current) return;
    setDir(n > slideRef.current ? 1 : -1);
    slideRef.current = n;
    setSlide(n);
  };
  const next = () => goSlide(slideRef.current + 1);
  const prev = () => goSlide(slideRef.current - 1);
  const swipeStart = (x: number, y: number) => { drag.current = { x, y }; };
  const swipeEnd = (x: number, y: number) => {
    const d = drag.current;
    drag.current = null;
    if (!d) return;
    const dx = x - d.x;
    const dy = y - d.y;
    // Горизонтальный жест длиннее 55px и явно шире вертикального — листаем
    if (Math.abs(dx) > 55 && Math.abs(dx) > Math.abs(dy) * 1.3) (dx < 0 ? next : prev)();
  };
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const t = e.target as HTMLElement | null;
      if (t && (t.tagName === 'INPUT' || t.tagName === 'TEXTAREA')) return;
      if (e.key === 'ArrowRight') next();
      if (e.key === 'ArrowLeft') prev();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [slide]);

  return (
    <div
      className="welcome"
      onTouchStart={(e) => { const t = e.touches[0]; swipeStart(t.clientX, t.clientY); }}
      onTouchEnd={(e) => { const t = e.changedTouches[0]; swipeEnd(t.clientX, t.clientY); }}
      onTouchCancel={() => { drag.current = null; }}
      onMouseDown={(e) => { if ((e.target as HTMLElement).closest('button, input, a, select')) return; swipeStart(e.clientX, e.clientY); }}
      onMouseUp={(e) => { if (drag.current) swipeEnd(e.clientX, e.clientY); }}
    >
      <Shader seed={11} />
      <div className="welcome-inner">
        {/* Логотип скрываем на слайде-инструкции: он накладывается на заголовок */}
        {!s.howto && (
          <div className="welcome-logo">
            <span className="logo-mark" aria-hidden="true">СЫ<br />ТО</span>
            <span className="welcome-logo-word">СЫТО</span>
          </div>
        )}
        {/* Фото внутри слайда: слайдер — единый блок по центру, без пустоты между фото и текстом */}
        <div className={'welcome-main' + (s.howto ? ' howto-main' : '')}>
          <div className={'welcome-slide' + (s.howto ? ' howto-slide' : '')} key={slide} data-dir={dir} aria-live="polite">
            {!s.howto && (
              <div className="welcome-photo">
                <img
                  key={slide}
                  src={[DISH_PHOTOS['borscht'], DISH_PHOTOS['plov-chicken'], DISH_PHOTOS['shchi'], DISH_PHOTOS['syrniki']][slide] ?? Object.values(DISH_PHOTOS)[0]}
                  alt=""
                  decoding="async"
                />
              </div>
            )}
            {s.howto ? (
              <>
                <h1>{s.title.split('\n').map((l, i) => <span key={i}>{l}<br /></span>)}</h1>
                <HowToSteps compact />
              </>
            ) : (
              <>
                <h1>{s.title.split('\n').map((l, i) => <span key={i}>{l}<br /></span>)}</h1>
                <p>{s.text}</p>
              </>
            )}
          </div>
        </div>
        <div className="welcome-dots">
          {slides.map((_, i) => (
            <button key={i} className={i === slide ? 'on' : ''} onClick={() => goSlide(i)} aria-label={`Слайд ${i + 1}`} />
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
          <button className="btn btn-dark btn-block" onClick={next}>Дальше</button>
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
  // Поиск живёт на уровне оболочки: поле в шапке и поле на «Рецептах» — одно состояние
  const [query, setQuery] = useState('');
  const go = (t: string) => { setTab(t); window.scrollTo({ top: 0 }); };
  const searchGo = (e: FormEvent) => { e.preventDefault(); go('recipes'); };
  const cartCount = activeCartItems(state.cart, state.pantry).length;

  if (!state.onboarded) return <Welcome />;

  return (
    <div className="app">
      {/* Шапка как у Food.ru: жёлтая плитка-логотип, поиск, навигация, корзина, профиль */}
      <header className="site-header">
        <div className="site-header-in">
          <button className="brand" onClick={() => go('today')} aria-label="СЫТО — на главную">
            <span className="brand-tile" aria-hidden="true">СЫ<br />ТО</span>
            <span className="brand-word">СЫТО</span>
          </button>

          {/* Имя текущего раздела в шапке (мобильный): всегда понятно, где ты находишься */}
          <span className="hd-section" aria-live="polite">{TABS.find((t) => t.id === tab)?.label}</span>

          {/* Навигация разделов — видна на десктопе (на мобильном таббар внизу) */}
          <nav className="site-nav" aria-label="Разделы">
            {TABS.map((t) => (
              <button
                key={t.id}
                className={'nav-link' + (tab === t.id ? ' nav-on' : '')}
                onClick={() => go(t.id)}
                aria-current={tab === t.id ? 'page' : undefined}
              >{t.label}</button>
            ))}
          </nav>

          {/* Поиск по рецептам и материалам — как у Food.ru */}
          <form className="hd-search" role="search" onSubmit={searchGo}>
            <input
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Поиск по рецептам и продуктам"
              aria-label="Поиск по рецептам и продуктам"
            />
            <button type="submit" className="hd-search-btn" aria-label="Найти">
              {TAB_ICONS.search}
            </button>
          </form>

          <span className="app-tag">семейное питание</span>

          <div className="hd-actions">
            <button className="hd-icon-btn" onClick={() => go('market')} aria-label="Корзина и маркет">
              {TAB_ICONS.market}
              {cartCount > 0 && <i className="tab-badge">{cartCount}</i>}
            </button>
            <button className="hd-icon-btn" onClick={() => go('cabinet')} aria-label="Кабинет и профиль">
              {TAB_ICONS.cabinet}
            </button>
          </div>
        </div>
      </header>

      <main key={tab} className="fade-in">
        {tab === 'today' && <Today go={go} />}
        {tab === 'week' && <Week go={go} />}
        {tab === 'recipes' && <Recipes query={query} onQuery={setQuery} />}
        {tab === 'market' && <Market go={go} />}
        {tab === 'cabinet' && <Cabinet go={go} />}
      </main>

      <nav className="tabbar" aria-label="Разделы">
        {TABS.map((t) => (
          <button key={t.id} className={'tab' + (tab === t.id ? ' tab-on' : '')} onClick={() => go(t.id)}>
            <span className="tab-icon">
              {TAB_ICONS[t.id]}
              {t.id === 'market' && state.cart.length > 0 && (
                <i className="tab-badge">{activeCartItems(state.cart, state.pantry).length || ''}</i>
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
