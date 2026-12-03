import { useMemo } from 'react';
import { useStore, buildWeekHistorySummary, weekStartISO } from '../state/store';
import { useToast } from './ui';
import type { WeekHistoryItem } from '../lib/types';

/**
 * Карточка «История недель»: архив «что готовили N-ю неделю».
 * Сохраняет seed/swaps/planMode на момент закрытия недели и сводку:
 * суммарный план ккал vs фактически съедено (по записям eaten).
 *
 * Сохранение вручную: кнопка «Сохранить неделю в архив».
 * В архиве можно повторить неделю одним нажатием (та же логика, что у любимых).
 */
export default function WeekHistoryCard() {
  const { state, dispatch } = useStore();
  const toast = useToast();

  // Текущая сводка недели (для показа в кнопке сохранения)
  const currentSummary = useMemo(
    () => buildWeekHistorySummary(state.members, state.weekSeed, state.swaps, state.planMode, state.eaten),
    [state.members, state.weekSeed, state.swaps, state.planMode, state.eaten],
  );

  const save = () => {
    const id = 'h' + Date.now();
    const item: WeekHistoryItem = {
      id,
      weekStart: weekStartISO(),
      savedAt: new Date().toISOString(),
      seed: state.weekSeed,
      swaps: { ...state.swaps },
      planMode: state.planMode,
      summary: currentSummary,
      memberNames: state.members.map((m) => m.name),
    };
    dispatch({ type: 'weekhistory-save', week: item });
    toast('Неделя сохранена в архив ✓');
  };

  return (
    <div className="week-history-card">
      <div className="week-history-head">
        <span className="week-history-emoji">📚</span>
        <div>
          <b>История недель</b>
          <span>что готовили раньше — план vs съедено</span>
        </div>
      </div>

      {/* Текущая сводка + кнопка сохранить */}
      <div className="week-current-summary">
        <b>Текущая неделя</b>
        <div className="wcs-row">
          <span>План: <b>{currentSummary.planKcal.toLocaleString('ru-RU')} ккал</b></span>
          <span>Съедено: <b>{currentSummary.eatenKcal.toLocaleString('ru-RU')} ккал</b></span>
          <span>Отмечено приёмов: <b>{currentSummary.mealsMarked}/{currentSummary.mealsTotal}</b></span>
        </div>
        <div className="wcs-progress">
          <i style={{ width: `${Math.min(100, currentSummary.pct)}%` }} />
          <span>{currentSummary.pct}% выполнения плана</span>
        </div>
        <button className="btn btn-ghost btn-sm btn-block" onClick={save} style={{ marginTop: 8 }}>
          📸 Сохранить неделю в архив
        </button>
      </div>

      {/* Архив */}
      {state.weekHistory.length === 0 ? (
        <p className="hint">В архиве пока пусто. Сохраните неделю, чтобы потом вспомнить «что готовили 12-ю неделю» — и повторить.</p>
      ) : (
        <ul className="week-history-list">
          {state.weekHistory.map((w) => (
            <li key={w.id} className="week-history-row">
              <div className="week-history-info">
                <b>📚 Неделя {new Date(w.weekStart).toLocaleDateString('ru-RU', { day: 'numeric', month: 'short' })}</b>
                <span>
                  {new Date(w.savedAt).toLocaleDateString('ru-RU')} · {w.summary.pct}% съели · {w.memberNames.join(', ')}
                </span>
                <div className="whi-progress">
                  <i style={{ width: `${Math.min(100, w.summary.pct)}%` }} />
                  <span>{w.summary.eatenKcal.toLocaleString('ru-RU')} / {w.summary.planKcal.toLocaleString('ru-RU')} ккал</span>
                </div>
              </div>
              <div className="week-history-actions">
                <button
                  className="btn btn-green btn-sm"
                  onClick={() => {
                    dispatch({ type: 'weekhistory-apply', id: w.id });
                    toast(`Повторяем неделю ${new Date(w.weekStart).toLocaleDateString('ru-RU', { day: 'numeric', month: 'short' })} — смотрите «Неделя»`);
                  }}
                >Повторить</button>
                <button
                  className="icon-btn"
                  onClick={() => { dispatch({ type: 'weekhistory-remove', id: w.id }); toast('Удалено из архива'); }}
                  aria-label="Удалить"
                >✕</button>
              </div>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
