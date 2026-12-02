import { useRef, type ReactNode, type CSSProperties } from 'react';

export default function Tilt({ children, max = 7, style }: { children: ReactNode; max?: number; style?: CSSProperties }) {
  const ref = useRef<HTMLDivElement>(null);

  const onMove = (e: React.PointerEvent) => {
    // Наклон только для мыши: на тач-устройствах pointermove идёт при скролле
    // и свайпах, transform дёргает карточку и мешает жестам.
    if (e.pointerType !== 'mouse') return;
    const el = ref.current; if (!el) return;
    const r = el.getBoundingClientRect();
    const px = (e.clientX - r.left) / r.width - 0.5;
    const py = (e.clientY - r.top) / r.height - 0.5;
    el.style.transform = `rotateY(${px * max}deg) rotateX(${ -py * max}deg) translateZ(6px)`;
  };
  const onLeave = () => { const el = ref.current; if (el) el.style.transform = 'rotateX(0) rotateY(0) translateZ(0)'; };

  return (
    <div className="tilt" style={style}>
      <div ref={ref} className="tilt-inner" onPointerMove={onMove} onPointerLeave={onLeave}>
        {children}
      </div>
    </div>
  );
}
