import { createContext, useContext, useEffect, useState, type ReactNode } from 'react';
import { createPortal } from 'react-dom';

export function Ring({
  value, max, size = 84, stroke = 8, color = 'var(--green)', label, sub,
}: {
  value: number; max: number; size?: number; stroke?: number;
  color?: string; label?: ReactNode; sub?: ReactNode;
}) {
  const r = (size - stroke) / 2;
  const c = 2 * Math.PI * r;
  const frac = Math.min(1, max > 0 ? value / max : 0);
  // ВАЖНО: класс называется kcal-ring, а не ring — «ring» конфликтует с
  // Tailwind-утилитой .ring (box-shadow 0 0 0 1px), которая рисовала квадратную
  // рамку вокруг круглых аватаров в кольцах калорий.
  return (
    <div className="kcal-ring" style={{ width: size, height: size }}>
      <svg width={size} height={size}>
        <circle cx={size / 2} cy={size / 2} r={r} fill="none" stroke="rgba(28,27,24,.08)" strokeWidth={stroke} />
        <circle
          cx={size / 2} cy={size / 2} r={r} fill="none" stroke={color} strokeWidth={stroke}
          strokeLinecap="round" strokeDasharray={c} strokeDashoffset={c * (1 - frac)}
          transform={`rotate(-90 ${size / 2} ${size / 2})`}
          style={{ transition: 'stroke-dashoffset .8s cubic-bezier(.22,1,.36,1)' }}
        />
      </svg>
      <div className="ring-center">
        {label && <b className="ring-label">{label}</b>}
        {sub && <span>{sub}</span>}
      </div>
    </div>
  );
}

export function MacroBar({ p, f, c }: { p: number; f: number; c: number }) {
  const total = p * 4 + f * 9 + c * 4 || 1;
  return (
    <div className="macrobar">
      <div className="macrobar-track">
        <i style={{ width: `${((p * 4) / total) * 100}%`, background: 'var(--green)' }} />
        <i style={{ width: `${((f * 9) / total) * 100}%`, background: 'var(--peach)' }} />
        <i style={{ width: `${((c * 4) / total) * 100}%`, background: 'var(--gold)' }} />
      </div>
      <div className="macrobar-legend">
        <span><i style={{ background: 'var(--green)' }} />Б {p} г</span>
        <span><i style={{ background: 'var(--peach)' }} />Ж {f} г</span>
        <span><i style={{ background: 'var(--gold)' }} />У {c} г</span>
      </div>
    </div>
  );
}

export function Sheet({
  open, onClose, title, children, tall,
}: { open: boolean; onClose: () => void; title?: string; children: ReactNode; tall?: boolean }) {
  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && onClose();
    document.addEventListener('keydown', onKey);
    document.body.style.overflow = 'hidden';
    return () => {
      document.removeEventListener('keydown', onKey);
      document.body.style.overflow = '';
    };
  }, [open, onClose]);
  if (!open) return null;
  // портал в body: анимированные предки создают containing block
  // и ломают position:fixed внутри экрана
  return createPortal(
    <div className="sheet-backdrop" onClick={onClose}>
      <div
        className={'sheet' + (tall ? ' sheet-tall' : '')}
        onClick={(e) => e.stopPropagation()}
        role="dialog"
        aria-modal="true"
      >
        <div className="sheet-grip" />
        <div className="sheet-head">
          <h3>{title ?? ''}</h3>
          <button className="icon-btn" onClick={onClose} aria-label="Закрыть">✕</button>
        </div>
        <div className="sheet-body">{children}</div>
      </div>
    </div>,
    document.body,
  );
}

export function Chip({
  active, children, onClick, tone,
}: { active?: boolean; children: ReactNode; onClick?: () => void; tone?: 'warn' }) {
  return (
    <button
      type="button"
      className={'chip' + (active ? ' chip-on' : '') + (tone === 'warn' ? ' chip-warn' : '')}
      onClick={onClick}
    >
      {children}
    </button>
  );
}

export function Segmented<T extends string>({
  options, value, onChange,
}: { options: { value: T; label: string }[]; value: T; onChange: (v: T) => void }) {
  return (
    <div className="segmented">
      {options.map((o) => (
        <button
          key={o.value}
          className={o.value === value ? 'seg-on' : ''}
          onClick={() => onChange(o.value)}
        >
          {o.label}
        </button>
      ))}
    </div>
  );
}

export function Field({
  label, children, hint,
}: { label: string; children: ReactNode; hint?: string }) {
  return (
    <label className="field">
      <span className="field-label">{label}</span>
      {children}
      {hint && <span className="field-hint">{hint}</span>}
    </label>
  );
}

const ToastCtx = createContext<(msg: string) => void>(() => {});
export const useToast = () => useContext(ToastCtx);

export function ToastProvider({ children }: { children: ReactNode }) {
  const [toasts, setToasts] = useState<{ id: number; msg: string }[]>([]);
  const push = (msg: string) => {
    const id = Date.now() + Math.random();
    setToasts((t) => [...t, { id, msg }]);
    setTimeout(() => setToasts((t) => t.filter((x) => x.id !== id)), 2600);
  };
  return (
    <ToastCtx.Provider value={push}>
      {children}
      <div className="toasts">
        {toasts.map((t) => (
          <div key={t.id} className="toast">{t.msg}</div>
        ))}
      </div>
    </ToastCtx.Provider>
  );
}

export function Empty({ emoji, title, sub, action }: { emoji: string; title: string; sub?: string; action?: ReactNode }) {
  return (
    <div className="empty">
      <div className="empty-emoji">{emoji}</div>
      <b>{title}</b>
      {sub && <p>{sub}</p>}
      {action}
    </div>
  );
}
