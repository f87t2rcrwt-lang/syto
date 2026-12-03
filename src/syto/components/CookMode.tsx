import { useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import type { Recipe } from '../lib/types';
import { parseDuration } from './StepTimer';
import { useStore } from '../state/store';

/** Таймер этапа: состояние инициализируется прямо из пропса (без эффектов). */
function StepCountdown({ seconds, onDone }: { seconds: number; onDone?: () => void }) {
  const [left, setLeft] = useState(seconds);
  const [running, setRunning] = useState(true);
  const ref = useRef<number | null>(null);
  const doneRef = useRef(onDone);
  useEffect(() => { doneRef.current = onDone; }, [onDone]);

  useEffect(() => {
    if (!running) return;
    ref.current = window.setInterval(() => {
      setLeft((l) => {
        if (l <= 1) {
          setRunning(false);
          doneRef.current?.();
          return 0;
        }
        return l - 1;
      });
    }, 1000);
    return () => { if (ref.current) window.clearInterval(ref.current); };
  }, [running]);

  const fmt = (s: number): string => {
    const m = Math.floor(s / 60), sec = s % 60;
    return `${m}:${String(sec).padStart(2, '0')}`;
  };

  return (
    <div className={'cookmode-timer' + (running ? ' run' : '') + (left === 0 ? ' done' : '')}>
      <b>{fmt(left)}</b>
      <div className="cookmode-timer-btns">
        {left === 0
          ? <button onClick={() => { setLeft(seconds); setRunning(true); }}>⟲ Ещё раз</button>
          : running
            ? <button onClick={() => setRunning(false)}>⏸ Пауза</button>
            : <button onClick={() => setRunning(true)}>▶ Запустить</button>}
        {!running && left > 0 && (
          <>
            <button onClick={() => setLeft((l) => Math.max(60, l - 60))}>−1 мин</button>
            <button onClick={() => setLeft((l) => l + 60)}>+1 мин</button>
          </>
        )}
      </div>
    </div>
  );
}

/**
 * РЕЖИМ ГОТОВКИ: один шаг на весь экран, крупный шрифт, таймер этапа,
 * большая кнопка «Далее». Работает грязными руками: следующий шаг
 * пролистывается одной большой кнопкой, отметки шагов сохраняются
 * (step-toggle) и прогресс виден в рецепте.
 */
export default function CookMode({
  recipe, onClose, onCooked,
}: {
  recipe: Recipe;
  onClose: () => void;
  /** Вызывается при финальном «Приготовили» — компонент списывает продукты из корзины. */
  onCooked?: () => void;
}) {
  const { state, dispatch } = useStore();
  const [idx, setIdx] = useState(0);

  const steps = recipe.steps;
  const isLast = idx >= steps.length - 1;
  const finished = idx >= steps.length; // после последнего шага показываем финал
  const seconds = finished ? null : parseDuration(steps[idx]);

  // ESC — закрыть режим готовки (без setState в теле эффекта)
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && onClose();
    document.addEventListener('keydown', onKey);
    document.body.style.overflow = 'hidden';
    return () => {
      document.removeEventListener('keydown', onKey);
      document.body.style.overflow = '';
    };
  }, [onClose]);

  const markDone = (i: number) => {
    if (!(state.doneSteps[recipe.id] ?? []).includes(i)) {
      dispatch({ type: 'step-toggle', recipeId: recipe.id, step: i });
    }
  };

  const next = () => {
    markDone(idx);
    setIdx((i) => Math.min(steps.length, i + 1));
  };

  const doneAll = () => {
    for (let i = 0; i < steps.length; i++) markDone(i);
    onCooked?.();
    onClose();
  };

  return createPortal(
    <div className="cookmode" role="dialog" aria-modal="true" aria-label={`Режим готовки: ${recipe.title}`}>
      <header className="cookmode-head">
        <span className="cookmode-title">{recipe.emoji} {recipe.title}</span>
        <button className="cookmode-close" onClick={onClose} aria-label="Выйти из режима готовки">✕</button>
      </header>

      {!finished ? (
        <>
          <div className="cookmode-progress" aria-hidden>
            {steps.map((_, i) => (
              <i key={i} className={i <= idx ? 'on' : ''} />
            ))}
          </div>

          <div className="cookmode-stepnum">Шаг {idx + 1} из {steps.length}</div>
          <p className="cookmode-text">{steps[idx]}</p>

          {seconds != null && (
            <StepCountdown
              key={idx}
              seconds={seconds}
              onDone={() => { try { navigator.vibrate?.(400); } catch { /* нет вибромотора */ } }}
            />
          )}

          <div className="cookmode-nav">
            {idx > 0 && (
              <button className="cookmode-back" onClick={() => setIdx((i) => Math.max(0, i - 1))}>← Назад</button>
            )}
            <button className="cookmode-next" onClick={next}>
              {isLast ? 'Я всё приготовил ✓' : 'Далее →'}
            </button>
          </div>
        </>
      ) : (
        <div className="cookmode-final">
          <div className="cookmode-emoji">🎉</div>
          <h2>Готово!</h2>
          <p className="cookmode-final-hint">
            Отметьте «приготовили» — и СЫТО вычтет продукты из корзины, чтобы остатки были честными.
          </p>
          <button className="cookmode-next" onClick={doneAll}>🍽 Приготовили — списать из корзины</button>
          <button className="cookmode-back" onClick={onClose}>Просто закрыть</button>
        </div>
      )}
    </div>,
    document.body,
  );
}
