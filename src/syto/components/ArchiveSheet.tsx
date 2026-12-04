import { useRef, useState } from 'react';
import { Sheet, useToast } from './ui';
import { useStore, buildWeekHistorySummary, weekStartISO } from '../state/store';
import { resizeImageFile } from '../lib/photoResize';
import type { WeekHistoryItem } from '../lib/types';

/**
 * Лист «Неделя в архив»: сводка план vs съедено + возможность приложить фото недели
 * («как это было» — фото готовых блюд, семейный стол). До 4 фото, сжимаются локально.
 *
 * Открывается из экрана «Неделя» (кнопка «📸 В архив») и из карточки истории (Кабинет).
 */
export default function ArchiveSheet({ open, onClose }: { open: boolean; onClose: () => void }) {
  const { state, dispatch } = useStore();
  const toast = useToast();
  const fileRef = useRef<HTMLInputElement>(null);
  const [photos, setPhotos] = useState<string[]>([]);
  const [busy, setBusy] = useState(false);

  const summary = buildWeekHistorySummary(
    state.members, state.weekSeed, state.swaps, state.planMode, state.eaten,
  );

  const addPhotos = async (files: FileList) => {
    const room = 4 - photos.length;
    if (room <= 0) { toast('Максимум 4 фото на неделю'); return; }
    setBusy(true);
    const next: string[] = [];
    for (const f of Array.from(files).slice(0, room)) {
      if (f.size > 8 * 1024 * 1024) continue;
      try {
        // 560px / 0.7 — ~35–60 КБ: компактно для localStorage и облака
        next.push(await resizeImageFile(f, 560, 0.7));
      } catch { /* битый файл — пропускаем */ }
    }
    setPhotos((p) => [...p, ...next].slice(0, 4));
    setBusy(false);
    if (fileRef.current) fileRef.current.value = '';
  };

  const save = () => {
    const item: WeekHistoryItem = {
      id: 'h' + Date.now(),
      weekStart: weekStartISO(),
      savedAt: new Date().toISOString(),
      seed: state.weekSeed,
      swaps: { ...state.swaps },
      planMode: state.planMode,
      summary,
      memberNames: state.members.map((m) => m.name),
      photos: photos.length > 0 ? photos : undefined,
    };
    dispatch({ type: 'weekhistory-save', week: item });
    toast(photos.length > 0
      ? `Неделя в архив ✓ — съели ${summary.pct}% · фото: ${photos.length}`
      : `Неделя в архив ✓ — съели ${summary.pct}% от плана`);
    setPhotos([]);
    onClose();
  };

  return (
    <Sheet open={open} onClose={onClose} title="Неделя в архив">
      <div className="archive-sheet">
        <div className="wcs-row archive-summary-row">
          <span>План: <b>{summary.planKcal.toLocaleString('ru-RU')} ккал</b></span>
          <span>Съедено: <b>{summary.eatenKcal.toLocaleString('ru-RU')} ккал</b></span>
          <span>Приёмы: <b>{summary.mealsMarked}/{summary.mealsTotal}</b></span>
        </div>
        <div className="wcs-progress">
          <i style={{ width: `${Math.min(100, summary.pct)}%` }} />
          <span>{summary.pct}% выполнения плана</span>
        </div>

        <b className="archive-photos-title">📷 Фото недели <span className="hint">как это было — до 4</span></b>
        <input
          ref={fileRef}
          type="file"
          accept="image/*"
          multiple
          hidden
          onChange={(e) => e.target.files && addPhotos(e.target.files)}
        />
        <div className="archive-photo-grid">
          {photos.map((p, i) => (
            <span key={i} className="archive-photo-thumb">
              <img src={p} alt={`Фото недели ${i + 1}`} />
              <button
                className="archive-photo-del"
                onClick={() => setPhotos((arr) => arr.filter((_, j) => j !== i))}
                aria-label={`Удалить фото ${i + 1}`}
              >✕</button>
            </span>
          ))}
          {photos.length < 4 && (
            <button className="archive-photo-add" onClick={() => fileRef.current?.click()} disabled={busy}>
              {busy ? '…' : '＋'}
            </button>
          )}
        </div>
        <p className="hint">Сфотографируйте готовые блюда и семейный стол — потом приятно вспомнить «что готовили и как это выглядело». Фото хранятся у вас и в облаке семьи.</p>

        <button className="btn btn-green btn-block" onClick={save} disabled={busy}>
          📸 Сохранить неделю в архив
        </button>
      </div>
    </Sheet>
  );
}
