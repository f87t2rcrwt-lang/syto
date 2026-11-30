import { useEffect, useRef, useState } from 'react';
import { useToast } from './ui';

export function parseDuration(text: string): number | null {
  const m = text.match(/(\d+(?:[.,]\d+)?)\s*(?:[–—-]\s*(\d+(?:[.,]\d+)?)\s*)?(минут|мин|часа|часов|час|секунд|сек)/i);
  if (!m) return null;
  const hi = parseFloat((m[2] ?? m[1]).replace(',', '.'));
  const unit = m[3].toLowerCase();
  if (unit.startsWith('час')) return Math.round(hi * 3600);
  if (unit.startsWith('сек')) return Math.round(hi);
  return Math.round(hi * 60);
}

function fmt(s: number): string {
  const m = Math.floor(s / 60), sec = s % 60;
  return `${m}:${String(sec).padStart(2, '0')}`;
}

export default function StepTimer({ seconds }: { seconds: number | null }) {
  const toast = useToast();
  const base = seconds ?? 300;
  const [total, setTotal] = useState(base);
  const [left, setLeft] = useState(base);
  const [running, setRunning] = useState(false);
  const ref = useRef<number | null>(null);

  useEffect(() => {
    if (!running) return;
    ref.current = window.setInterval(() => {
      setLeft((l) => {
        if (l <= 1) {
          setRunning(false);
          toast('⏰ Этап готов — можно переходить к следующему');
          return 0;
        }
        return l - 1;
      });
    }, 1000);
    return () => { if (ref.current) clearInterval(ref.current); };
  }, [running, toast]);

  const adjust = (d: number) => {
    if (running) return;
    const t = Math.max(60, total + d);
    setTotal(t); setLeft(t);
  };
  const reset = () => { setRunning(false); setLeft(total); };

  const done = left === 0;
  return (
    <div className={'steptimer' + (running ? ' run' : '') + (done ? ' done' : '')}>
      <button className="st-play" onClick={() => (done ? reset() : setRunning(!running))} aria-label={running ? 'Пауза' : 'Старт'}>
        {done ? '⟲' : running ? '⏸' : '▶'}
      </button>
      <b className="st-time">{fmt(left)}</b>
      <div className="st-adj">
        <button onClick={() => adjust(-60)} disabled={running} aria-label="Меньше минуты">−</button>
        <button onClick={() => adjust(60)} disabled={running} aria-label="Больше минуты">＋</button>
      </div>
      {!running && left !== total && (
        <button className="st-reset" onClick={reset} aria-label="Сброс">⟲</button>
      )}
    </div>
  );
}
