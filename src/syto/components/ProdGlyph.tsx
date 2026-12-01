// Съедобные глифы вместо эмодзи-двойников: 🍄 — мухомор, 🎃 — декоративная тыква.
export function MushroomShape() {
  return (
    <g>
      <rect x="8" y="9" width="4" height="7.5" rx="1.8" fill="#f0e6d2" stroke="#c9b998" strokeWidth="0.7" />
      <path d="M2.5 10 a7.5 6.5 0 0 1 15 0 z" fill="#b0876a" stroke="#8a654c" strokeWidth="0.8" />
      <path d="M4.5 8.2 a6 5 0 0 1 8 -2.2" stroke="rgba(255,255,255,.45)" strokeWidth="1.1" fill="none" strokeLinecap="round" />
      <path d="M3.5 10 h13" stroke="#8a654c" strokeWidth="0.7" opacity="0.6" />
    </g>
  );
}

export function PumpkinShape() {
  return (
    <g>
      <rect x="8.9" y="3.2" width="2.4" height="3.4" rx="1.1" fill="#7fae6a" stroke="#5d8a4c" strokeWidth="0.6" />
      <ellipse cx="10" cy="12" rx="7.2" ry="6" fill="#f0a04b" stroke="#c77b2e" strokeWidth="0.8" />
      <path d="M6.4 7.2 q-2.4 4.8 0 9.6 M13.6 7.2 q2.4 4.8 0 9.6" stroke="#c77b2e" strokeWidth="0.8" fill="none" opacity="0.7" />
      <path d="M10 6.2 v11.6" stroke="#c77b2e" strokeWidth="0.7" opacity="0.5" />
      <ellipse cx="7.4" cy="9.4" rx="2" ry="1.2" fill="rgba(255,255,255,.4)" />
    </g>
  );
}

export function BuckwheatShape() {
  const grains: [number, number, number][] = [[6, 10.5, -14], [10, 8.6, 8], [14, 10.5, 18], [7.6, 13, 24], [12.4, 13, -20], [10, 11.4, 0]];
  return (
    <g>
      <ellipse cx="10" cy="13.4" rx="7.6" ry="4.4" fill="#b0876a" stroke="#8a654c" strokeWidth="0.7" />
      {grains.map(([x, y, r], i) => (
        <g key={i} transform={`rotate(${r} ${x} ${y})`}>
          <path d={`M${x - 2} ${y + 1.4} l2 -3 l2 3 z`} fill="#8a654c" stroke="#6b4a3a" strokeWidth="0.4" />
          <path d={`M${x - 2} ${y + 1.4} l2 -3 l0.7 3 z`} fill="#d9b98c" opacity="0.8" />
        </g>
      ))}
    </g>
  );
}

export default function ProdGlyph({ id, emoji, size = 16 }: { id: string; emoji: string; size?: number }) {
  if (id === 'mushrooms' || id === 'pumpkin' || id === 'buckwheat') {
    return (
      <svg className="prod-glyph" width={size} height={size} viewBox="0 0 20 20" aria-hidden="true">
        {id === 'mushrooms' ? <MushroomShape /> : id === 'pumpkin' ? <PumpkinShape /> : <BuckwheatShape />}
      </svg>
    );
  }
  return <>{emoji}</>;
}
