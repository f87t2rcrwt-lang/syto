import { useMemo, useState, type ReactElement } from 'react';
import type { Recipe } from '../lib/types';
import { PRODUCTS } from '../data/products';
import { colorFor, kcalFor, hash, mulberry, paletteFor, archetypeFor, mix, HOT_ARCHETYPES, type Archetype } from '../lib/dishArt';
import ProdGlyph, { MushroomShape, PumpkinShape, BuckwheatShape } from './ProdGlyph';
import { dishPhotoFor } from '../data/dishPhotos';

function rgb(hex: string): [number, number, number] {
  const n = parseInt(hex.slice(1), 16);
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
}
function shade(hex: string, amt: number): string {
  const [r, g, b] = rgb(hex);
  const f = (v: number) => Math.max(0, Math.min(255, Math.round(v + amt)));
  return `rgb(${f(r)},${f(g)},${f(b)})`;
}

function Cooked({ arch, pal, seed, uid, ids, title }: {
  arch: Archetype; pal: string[]; seed: number; uid: string; ids: string[]; title: string;
}) {
  const rnd = mulberry(seed);
  const c = (i: number) => pal[i % pal.length];
  const f0 = `url(#${uid}f0)`, f1 = `url(#${uid}f1)`;
  const has = (id: string) => ids.includes(id);
  const gloss = (cx: number, cy: number, rx: number, ry: number, o = 0.5) =>
    <ellipse cx={cx} cy={cy} rx={rx} ry={ry} fill={`url(#${uid}g)`} opacity={o} />;
  const herb = (x: number, y: number, s = 1) => (
    <g transform={`translate(${x} ${y}) scale(${s}) rotate(${rnd() * 40 - 20})`}>
      <path d="M0 0 q3 -6 0 -11" stroke="#3f7d4e" strokeWidth="1.8" fill="none" strokeLinecap="round" />
      <ellipse cx="-3" cy="-6" rx="3.4" ry="1.8" fill="#4c8f5d" transform="rotate(-28 -3 -6)" />
      <ellipse cx="3" cy="-8" rx="3.4" ry="1.8" fill="#3f7d4e" transform="rotate(24 3 -8)" />
    </g>
  );
  const berry = (x: number, y: number, r: number, col: string) => (
    <g><circle cx={x} cy={y} r={r} fill={col} stroke={shade(col, -40)} strokeWidth="0.8" />{gloss(x - r * 0.3, y - r * 0.35, r * 0.4, r * 0.28, 0.7)}</g>
  );
  const lemon = (x: number, y: number, r: number) => (
    <g>
      <circle cx={x} cy={y} r={r} fill="#f2d06b" stroke="#d9a83c" strokeWidth="1.2" />
      <path d={`M${x} ${y - r + 2} v${2 * r - 4} M${x - r + 2} ${y} h${2 * r - 4} M${x - r * 0.6} ${y - r * 0.6} l${r * 1.2} ${r * 1.2} M${x + r * 0.6} ${y - r * 0.6} l${-r * 1.2} ${r * 1.2}`} stroke="#fdf6d8" strokeWidth="1.3" />
    </g>
  );
  const dollop = (x: number, y: number, r: number) => (
    <g><circle cx={x} cy={y} r={r} fill="#f7f1e3" stroke="rgba(180,150,100,.35)" strokeWidth="0.8" />{gloss(x - r * 0.3, y - r * 0.35, r * 0.45, r * 0.3, 0.8)}</g>
  );
  // фирменные гарниры по реальным ингредиентам рецепта
  const sig = (): ReactElement[] => {
    const out: ReactElement[] = [];
    const at = (rr = 24) => {
      const a = rnd() * 6.283, r = 6 + rnd() * rr;
      return [100 + Math.cos(a) * r, 100 + Math.sin(a) * r * 0.6] as const;
    };
    if (has('banana')) for (let i = 0; i < 3; i++) {
      const [x, y] = at();
      out.push(<g key={`ba${i}`}><circle cx={x} cy={y} r="6" fill="#f2d06b" stroke="#d9a83c" strokeWidth="1" /><circle cx={x} cy={y} r="2.4" fill="#f7e9b8" /><path d={`M${x - 2} ${y} h4 M${x} ${y - 2} v4`} stroke="#d9a83c" strokeWidth="0.7" /></g>);
    }
    if (has('berries')) for (let i = 0; i < 4; i++) { const [x, y] = at(); out.push(<g key={`be${i}`}>{berry(x, y, 3.4 + rnd() * 1.4, '#7b5ea7')}</g>); }
    if (has('apple')) for (let i = 0; i < 2; i++) {
      const [x, y] = at();
      out.push(<g key={`ap${i}`} transform={`rotate(${rnd() * 40 - 20} ${x} ${y})`}><path d={`M${x - 6} ${y} a6 6 0 0 1 12 0 z`} fill="#d9776b" /><path d={`M${x - 4.5} ${y - 0.8} a4.5 4.5 0 0 1 9 0 z`} fill="#f7e9d8" /></g>);
    }
    if (has('honey')) out.push(<path key="ho" d="M78 96 l8 5 l8 -5 l8 5 l8 -5 l8 5" stroke="#d99a3c" strokeWidth="2.4" fill="none" strokeLinecap="round" opacity="0.85" />);
    if (has('butter')) out.push(<g key="bu"><rect x="94" y="86" width="12" height="8" rx="2" fill="#f2d06b" stroke="rgba(180,140,40,.5)" strokeWidth="0.8" />{gloss(97, 88, 3, 1.6, 0.9)}</g>);
    if (has('cheese')) for (let i = 0; i < 3; i++) { const [x, y] = at(); out.push(<rect key={`ch${i}`} x={x} y={y} width="6" height="5" rx="1" fill="#f2c14e" stroke="#d9a83c" strokeWidth="0.7" transform={`rotate(${rnd() * 30 - 15} ${x} ${y})`} />); }
    if (has('tomato')) for (let i = 0; i < 2; i++) {
      const [x, y] = at();
      out.push(<g key={`to${i}`}><circle cx={x} cy={y} r="5.5" fill="#e2574c" stroke="#a33a30" strokeWidth="0.8" /><circle cx={x} cy={y} r="2.6" fill="#ef8a7e" />{gloss(x - 2, y - 2, 1.8, 1.1, 0.8)}</g>);
    }
    if (has('lemon')) out.push(<g key="le">{lemon(126, 88, 8)}</g>);
    if (has('walnut')) for (let i = 0; i < 2; i++) { const [x, y] = at(); out.push(<g key={`wa${i}`}><ellipse cx={x} cy={y} rx="4.5" ry="3.4" fill="#a97c50" stroke="#7a5535" strokeWidth="0.8" /><path d={`M${x - 2.5} ${y} q2.5 -2 5 0`} stroke="#7a5535" strokeWidth="0.8" fill="none" /></g>); }
    if (has('chocolate')) out.push(<path key="co" d="M80 92 q6 6 12 0 q6 -6 12 0 q6 6 12 0" stroke="#6b4a3a" strokeWidth="2.4" fill="none" strokeLinecap="round" />);
    if (has('sourcream') || has('cream') || has('yogurt')) out.push(<g key="sc">{dollop(108, 96, 8)}</g>);
    if (has('cucumber')) for (let i = 0; i < 3; i++) { const [x, y] = at(); out.push(<g key={`cu${i}`}><circle cx={x} cy={y} r="4.5" fill="#79b06a" stroke="#4c8f5d" strokeWidth="0.9" /><circle cx={x} cy={y} r="2.4" fill="#bcd9a0" /></g>); }
    if (has('carrot')) out.push(<g key="ca"><path d="M84 112 l10 -3 M98 116 l10 -3 M112 110 l10 -3" stroke="#ef8f3c" strokeWidth="2" strokeLinecap="round" /></g>);
    if (has('mushrooms')) for (let i = 0; i < 2; i++) { const [x, y] = at(); out.push(<g key={`mu${i}`}><path d={`M${x - 5} ${y} a5 4 0 0 1 10 0 z`} fill="#b0876a" stroke="#8a654c" strokeWidth="0.8" /><rect x={x - 1.5} y={y} width="3" height="4" rx="1" fill="#e8dcc8" /></g>); }
    if (has('herbs') || has('spinach')) out.push(<g key="he">{herb(96, 88)}{herb(112, 104, 0.8)}</g>);
    return out;
  };
  const dots = (n: number, r: number, size: number, cy = 104) =>
    Array.from({ length: n }, (_, i) => {
      const a = rnd() * 6.283, rr = rnd() * r;
      const x = 100 + Math.cos(a) * rr, y = cy + Math.sin(a) * rr * 0.7;
      return <circle key={i} cx={x} cy={y} r={size + rnd() * 1.6} fill={c(i + 1)} stroke="rgba(255,255,255,.45)" strokeWidth="0.8" />;
    });
  const board = (
    <g>
      <rect x="42" y="66" width="116" height="76" rx="16" fill={`url(#${uid}b)`} />
      <path d="M52 84 h96 M52 104 h96 M52 124 h96" stroke="rgba(120,80,40,.25)" strokeWidth="1.4" />
      <rect x="42" y="66" width="116" height="76" rx="16" fill="none" stroke="rgba(90,58,34,.35)" strokeWidth="1.5" />
    </g>
  );
  const tilt = rnd() * 8 - 4;
  const scale = `translate(100 104) scale(1.16) translate(-100 -104) rotate(${tilt} 100 104)`;

  switch (arch) {
    case 'soup':
      return (<g transform={scale}>
        <circle cx="100" cy="104" r="57" fill={`url(#${uid}p)`} stroke="rgba(28,27,24,.12)" strokeWidth="1.5" />
        <circle cx="100" cy="104" r="48" fill={f0} />
        <circle cx="100" cy="104" r="48" fill="none" stroke={shade(c(0), -45)} strokeWidth="1.5" opacity="0.6" />
        {gloss(86, 88, 26, 12, 0.4)}
        {dots(7, 36, 3.6)}
        {dollop(110, 98, 9)}
        {herb(104, 92, 0.9)}
        <path d="M134 72 l17 -15" stroke="#9aa7b0" strokeWidth="5" strokeLinecap="round" />
        <ellipse cx="132" cy="74" rx="7" ry="4.5" fill="#b8c4cc" transform="rotate(-40 132 74)" />
      </g>);
    case 'porridge': {
      const base = mix(c(0), '#f3ead6', 0.45);
      return (<g transform={scale}>
        <circle cx="100" cy="104" r="55" fill={`url(#${uid}p)`} stroke="rgba(28,27,24,.12)" strokeWidth="1.5" />
        <circle cx="100" cy="104" r="46" fill={base} />
        <circle cx="100" cy="104" r="46" fill="none" stroke={shade(base, -45)} strokeWidth="1.5" opacity="0.6" />
        <ellipse cx="100" cy="106" rx="30" ry="17" fill="none" stroke={shade(base, -28)} strokeWidth="2.4" opacity="0.5" />
        <ellipse cx="100" cy="106" rx="17" ry="9" fill="none" stroke={shade(base, -28)} strokeWidth="2" opacity="0.4" />
        {gloss(88, 90, 22, 10, 0.5)}
        {sig()}
      </g>);
    }
    case 'patty': {
      const golden = /сырник|вареники/i.test(title);
      const body = golden ? `url(#${uid}y)` : f0;
      const edge = golden ? '#b9854e' : shade(c(0), -45);
      return (<g transform={scale}>
        <path d="M62 122 q38 14 76 0" stroke={shade(c(0), -50)} strokeWidth="7" fill="none" strokeLinecap="round" opacity="0.3" />
        {[[-24, 6], [10, -8], [22, 14]].map(([dx, dy], i) => (
          <g key={i}>
            <ellipse cx={100 + dx} cy={106 + dy} rx={golden ? 14 : 17} ry={golden ? 10 : 12} fill={body} stroke={edge} strokeWidth="1.2" />
            {!golden && <path d={`M${92 + dx} ${102 + dy} h16 M${92 + dx} ${108 + dy} h16`} stroke="rgba(60,30,10,.3)" strokeWidth="2" strokeLinecap="round" />}
            {golden && <path d={`M${94 + dx} ${103 + dy} q6 3 12 0`} stroke="rgba(150,90,30,.4)" strokeWidth="1.6" fill="none" strokeLinecap="round" />}
            {gloss(96 + dx, 100 + dy, 7, 3.4, 0.55)}
          </g>
        ))}
        {dollop(76, 88, 10)}
        {sig()}
        {herb(128, 122)}
      </g>);
    }
    case 'bake':
      return (<g transform={scale}>
        {board}
        <rect x="56" y="74" width="88" height="60" rx="10" fill="#d9a86b" stroke="rgba(90,58,34,.4)" strokeWidth="1.2" />
        <rect x="62" y="80" width="76" height="48" rx="7" fill={f0} />
        <path d="M62 96 h76 M62 112 h76" stroke="rgba(255,255,255,.4)" strokeWidth="3" />
        <path d="M80 80 v48 M100 80 v48 M120 80 v48" stroke="rgba(255,255,255,.25)" strokeWidth="2.5" />
        {gloss(84, 88, 20, 8, 0.45)}
        <circle cx="122" cy="88" r="7" fill="#f2c14e" />{gloss(120, 86, 3, 2, 0.8)}
        {Array.from({ length: 4 }, (_, i) => <circle key={i} cx={72 + rnd() * 56} cy={88 + rnd() * 32} r={2 + rnd() * 1.5} fill="#f2c14e" opacity="0.85" />)}
        {herb(134, 78, 0.9)}
      </g>);
    case 'pancake': {
      if (has('bread')) return (<g transform={scale}>
        {[[-20, 8, -10], [6, -4, 6], [20, 14, -4]].map(([dx, dy, rot], i) => (
          <g key={i} transform={`rotate(${rot} ${100 + dx} ${104 + dy})`}>
            <rect x={86 + dx} y={94 + dy} width="28" height="22" rx="7" fill="#d9a86b" stroke="#a97c50" strokeWidth="1.2" />
            <rect x={90 + dx} y={98 + dy} width="20" height="14" rx="5" fill="#f0e6d2" />
            {gloss(96 + dx, 100 + dy, 6, 2.4, 0.6)}
          </g>
        ))}
        {has('butter') && <g><rect x="98" y="86" width="11" height="7" rx="2" fill="#f2d06b" />{gloss(101, 88, 3, 1.4, 0.9)}</g>}
        {sig()}
      </g>);
      if (/оладьи/i.test(title)) return (<g transform={scale}>
        {[[-22, 8], [8, -6], [20, 14]].map(([dx, dy], i) => (
          <g key={i}>
            <ellipse cx={100 + dx} cy={106 + dy} rx="15" ry="11" fill={`url(#${uid}y)`} stroke="#b9854e" strokeWidth="1.2" />
            <ellipse cx={100 + dx} cy={104 + dy} rx="10" ry="6.5" fill="rgba(255,240,200,.5)" />
            {gloss(96 + dx, 100 + dy, 6, 2.6, 0.6)}
          </g>
        ))}
        {dollop(78, 86, 9)}
        {sig()}
      </g>);
      return (<g transform={scale}>
        <path d="M64 128 q36 12 72 0" stroke="#d99a3c" strokeWidth="5" fill="none" strokeLinecap="round" opacity="0.5" />
        {[124, 113, 102, 91].map((y, i) => (
          <g key={i}>
            <ellipse cx="100" cy={y} rx={36 - i * 2} ry="9" fill={i % 2 ? '#e8c98c' : '#f0d9a8'} stroke="rgba(150,100,40,.3)" strokeWidth="1" />
            <ellipse cx="100" cy={y - 2} rx={32 - i * 2} ry="6" fill="rgba(255,255,255,.28)" />
          </g>
        ))}
        <rect x="92" y="79" width="16" height="9" rx="2" fill="#f2d06b" stroke="rgba(180,140,40,.5)" strokeWidth="0.8" />
        {gloss(96, 81, 4, 2, 0.9)}
        <path d="M78 88 q22 10 44 0 M84 92 q16 8 32 0" stroke="#d99a3c" strokeWidth="2.5" fill="none" strokeLinecap="round" />
        {sig()}
        {Array.from({ length: 6 }, (_, i) => <circle key={i} cx={78 + rnd() * 44} cy={84 + rnd() * 10} r="1" fill="#fff" opacity="0.9" />)}
      </g>);
    }
    case 'salad':
      return (<g transform={scale}>
        <path d="M48 96 a52 40 0 0 0 104 0 z" fill={`url(#${uid}p)`} stroke="rgba(28,27,24,.12)" strokeWidth="1.5" />
        <path d="M52 98 a48 34 0 0 0 96 0 z" fill="rgba(28,27,24,.05)" />
        {Array.from({ length: 14 }, (_, i) => {
          const x = 62 + rnd() * 76, y = 94 + rnd() * 26;
          return <rect key={i} x={x} y={y} width={7 + rnd() * 4} height={6 + rnd() * 4} rx="2" fill={c(i)} stroke={shade(c(i), -35)} strokeWidth="0.7" transform={`rotate(${rnd() * 40 - 20} ${x} ${y})`} />;
        })}
        {sig()}
        {gloss(88, 100, 26, 9, 0.35)}
        {herb(100, 92)}
      </g>);
    case 'glass':
      return (<g transform={scale}>
        <rect x="78" y="48" width="44" height="86" rx="9" fill="rgba(255,255,255,.55)" stroke="rgba(28,27,24,.15)" strokeWidth="1.5" />
        <rect x="82" y="86" width="36" height="44" rx="6" fill={f0} />
        <rect x="82" y="66" width="36" height="22" fill={f1} opacity="0.9" />
        <ellipse cx="100" cy="62" rx="18" ry="6" fill="#f7f1e3" />
        {gloss(94, 60, 8, 2.6, 0.8)}
        <rect x="84" y="52" width="5" height="76" rx="2.5" fill="rgba(255,255,255,.5)" />
        {Array.from({ length: 5 }, (_, i) => <circle key={i} cx={114 + rnd() * 4} cy={70 + rnd() * 50} r="1.2" fill="#fff" opacity="0.7" />)}
        <path d="M112 44 l8 -14" stroke="#e2574c" strokeWidth="4" strokeLinecap="round" />
        {berry(86, 58, 4.5, c(2))}
      </g>);
    case 'fish':
      return (<g transform={scale}>
        <ellipse cx="98" cy="116" rx="40" ry="9" fill="#f7f1e3" opacity="0.9" />
        <path d="M60 104 q4 -16 36 -16 q30 0 34 14 q-4 16 -34 16 q-32 0 -36 -14" fill={f0} stroke={shade(c(0), -45)} strokeWidth="1.2" />
        <path d="M128 102 l20 -11 v22 z" fill={f0} stroke={shade(c(0), -45)} strokeWidth="1.2" />
        <path d="M88 94 q7 10 0 20 M102 92 q7 12 0 24 M116 94 q6 10 0 20" stroke="rgba(255,255,255,.5)" strokeWidth="2" fill="none" />
        {gloss(88, 96, 16, 5, 0.5)}
        <circle cx="74" cy="100" r="2.4" fill="#1c1b18" />
        {lemon(134, 80, 9)}
        {herb(96, 122)}{herb(120, 124, 0.8)}
      </g>);
    case 'meat':
      return (<g transform={scale}>
        <ellipse cx="100" cy="120" rx="42" ry="10" fill={shade(c(0), -60)} opacity="0.4" />
        {[0, 1, 2].map((i) => (
          <g key={i} transform={`translate(${i * 6 - 6} ${-i * 5}) rotate(${i * 4 - 4} 100 104)`}>
            <rect x="66" y="92" width="62" height="26" rx="11" fill={f0} stroke={shade(c(0), -50)} strokeWidth="1.2" />
            <path d="M74 99 h46 M74 106 h46" stroke="rgba(50,25,10,.3)" strokeWidth="2.2" strokeLinecap="round" />
            {gloss(84, 96, 14, 3.6, 0.5)}
          </g>
        ))}
        {Array.from({ length: 5 }, (_, i) => <circle key={i} cx={70 + rnd() * 60} cy={124 + rnd() * 6} r="1.1" fill="#1c1b18" opacity="0.6" />)}
        {herb(132, 124)}{herb(68, 126, 0.8)}
      </g>);
    case 'pasta':
      return (<g transform={scale}>
        {[0, 1, 2, 3, 4].map((i) => (
          <g key={i}>
            <path d={`M64 ${98 + i * 5} q36 ${-14 + i * 3} 72 0`} stroke="#e8c98c" strokeWidth="5" fill="none" strokeLinecap="round" />
            <path d={`M66 ${97 + i * 5} q34 ${-13 + i * 3} 68 0`} stroke="rgba(255,255,255,.4)" strokeWidth="1.6" fill="none" strokeLinecap="round" />
          </g>
        ))}
        <circle cx="100" cy="90" r="13" fill={`url(#${uid}t)`} stroke="#8e2b20" strokeWidth="1" />
        {gloss(95, 85, 6, 3, 0.65)}
        {Array.from({ length: 4 }, (_, i) => <circle key={i} cx={90 + rnd() * 20} cy={84 + rnd() * 12} r="1.4" fill="#f7f1e3" />)}
        {herb(104, 78)}{herb(86, 80, 0.8)}
        {Array.from({ length: 5 }, (_, i) => <circle key={i} cx={70 + rnd() * 60} cy={118 + rnd() * 8} r="1.2" fill="#fff" opacity="0.9" />)}
      </g>);
    case 'egg': {
      if (/омлет/i.test(title)) return (<g transform={scale}>
        <path d="M62 108 q6 -28 38 -28 q32 0 38 28 q-10 16 -38 16 q-28 0 -38 -16" fill={`url(#${uid}y)`} stroke="#d99a3c" strokeWidth="1.2" />
        <path d="M70 100 q30 -14 60 0" stroke="rgba(255,240,200,.6)" strokeWidth="3" fill="none" strokeLinecap="round" />
        <path d="M76 112 q24 8 48 0" stroke="rgba(180,120,40,.35)" strokeWidth="2" fill="none" strokeLinecap="round" />
        {gloss(86, 92, 16, 5, 0.6)}
        {sig()}
        {herb(104, 82)}
      </g>);
      return (<g transform={scale}>
        <path d="M64 104 q10 -22 36 -18 q26 -4 36 18 q-8 20 -36 18 q-28 2 -36 -18" fill={`url(#${uid}p)`} stroke="rgba(28,27,24,.1)" strokeWidth="1.2" />
        {gloss(84, 94, 14, 5, 0.7)}
        <circle cx="100" cy="102" r="13" fill={`url(#${uid}y)`} stroke="#d99a3c" strokeWidth="1" />
        {gloss(95, 97, 5, 3, 0.9)}
        {berry(70, 120, 5.5, '#e2574c')}{berry(130, 120, 5.5, '#e2574c')}
        {herb(112, 84)}
        {Array.from({ length: 4 }, (_, i) => <circle key={i} cx={80 + rnd() * 40} cy={112 + rnd() * 8} r="0.9" fill="#1c1b18" opacity="0.55" />)}
      </g>);
    }
    case 'wrap':
      return (<g transform={scale}>
        {board}
        <rect x="56" y="88" width="84" height="30" rx="15" fill={`url(#${uid}w)`} stroke="rgba(150,100,40,.4)" strokeWidth="1.2" transform="rotate(-8 100 103)" />
        <path d="M70 96 l60 -8 M72 106 l58 -8" stroke="rgba(120,70,20,.25)" strokeWidth="2" strokeLinecap="round" />
        <ellipse cx="138" cy="97" rx="12" ry="14" fill="#f0e6d2" stroke="rgba(150,100,40,.4)" strokeWidth="1.2" />
        <circle cx="136" cy="92" r="4" fill={c(0)} /><circle cx="141" cy="100" r="4" fill={c(1)} /><circle cx="134" cy="102" r="3" fill={c(2)} />
        {gloss(84, 92, 18, 4, 0.5)}
        <rect x="62" y="124" width="16" height="4" rx="2" fill="#79b06a" transform="rotate(-12 70 126)" />
        <rect x="82" y="126" width="16" height="4" rx="2" fill="#e2574c" transform="rotate(-8 90 128)" />
      </g>);
    case 'dessert':
      return (<g transform={scale}>
        <path d="M70 124 q30 10 60 0" stroke="#d99a3c" strokeWidth="4" fill="none" strokeLinecap="round" opacity="0.5" />
        <circle cx="96" cy="102" r="26" fill={f0} stroke={shade(c(0), -40)} strokeWidth="1.2" />
        {Array.from({ length: 7 }, (_, i) => <circle key={i} cx={82 + rnd() * 28} cy={90 + rnd() * 24} r="1.3" fill={shade(c(0), -35)} opacity="0.6" />)}
        {gloss(88, 92, 10, 5, 0.6)}
        <circle cx="124" cy="92" r="15" fill={f1} stroke={shade(c(1), -40)} strokeWidth="1.2" />
        {gloss(119, 87, 6, 3, 0.6)}
        {sig()}
        <rect x="128" y="108" width="8" height="20" rx="2" fill="#d9a86b" transform="rotate(24 132 118)" />
      </g>);
    case 'veg':
      return (<g transform={scale}>
        <ellipse cx="100" cy="116" rx="42" ry="10" fill="#c9c25a" opacity="0.3" />
        {Array.from({ length: 10 }, (_, i) => {
          const a = rnd() * 6.283, rr = rnd() * 34;
          const x = 100 + Math.cos(a) * rr, y = 102 + Math.sin(a) * rr * 0.7;
          return (
            <g key={i}>
              <rect x={x} y={y} width="12" height="10" rx="3" fill={c(i)} stroke={shade(c(i), -40)} strokeWidth="0.8" transform={`rotate(${rnd() * 30 - 15} ${x} ${y})`} />
              <path d={`M${x + 2} ${y + 3} h8`} stroke="rgba(60,30,10,.25)" strokeWidth="1.4" transform={`rotate(${rnd() * 30 - 15} ${x} ${y})`} />
            </g>
          );
        })}
        {gloss(88, 94, 22, 8, 0.35)}
        {herb(104, 88)}{herb(76, 116, 0.8)}
      </g>);
    default: // grain
      return (<g transform={scale}>
        <ellipse cx="100" cy="106" rx="42" ry="26" fill={f0} stroke={shade(c(0), -40)} strokeWidth="1.2" />
        {Array.from({ length: 20 }, (_, i) => {
          const a = rnd() * 6.283, rr = rnd() * 36;
          return <circle key={i} cx={100 + Math.cos(a) * rr} cy={106 + Math.sin(a) * rr * 0.6} r="2.2" fill={i % 2 ? shade(c(0), 40) : shade(c(0), -30)} />;
        })}
        {gloss(88, 94, 18, 7, 0.45)}
        {Array.from({ length: 3 }, (_, i) => <rect key={i} x={82 + rnd() * 30} y={92 + rnd() * 16} width="9" height="7" rx="2" fill={c(i + 1)} stroke={shade(c(i + 1), -40)} strokeWidth="0.7" transform={`rotate(${rnd() * 30 - 15} 100 104)`} />)}
        {sig()}
        {herb(100, 86)}
      </g>);
  }
}

export default function DishVisual({
  recipe, grams, progress = 1, interactive = false, size = 200,
}: {
  recipe: Recipe; grams?: Record<string, number>; progress?: number; interactive?: boolean; size?: number;
}) {
  const [selected, setSelected] = useState<string | null>(null);
  const seed = hash(recipe.id);
  const uid = `g${Math.round(seed * 1e6)}`;
  const pal = useMemo(() => paletteFor(recipe), [recipe]);
  const arch = useMemo(() => archetypeFor(recipe), [recipe]);
  const ids = useMemo(() => recipe.ingredients.map((i) => i.productId), [recipe]);
  const cookPal = useMemo(
    () => (arch === 'fish' ? [mix(pal[0] ?? '#e8b28a', '#e2b07a', 0.5), ...pal.slice(1)] : pal),
    [arch, pal],
  );

  const tokens = useMemo(() => {
    const n = recipe.ingredients.length;
    return recipe.ingredients.map((ing, i) => {
      const p = PRODUCTS.find((x) => x.id === ing.productId)!;
      const g = grams?.[ing.productId] ?? ing.grams;
      const angle = (seed % 1000) / 1000 * 6.283 + (i / n) * 6.283;
      const r = Math.max(9, Math.min(17, Math.sqrt(g) / 2.6));
      return { id: ing.productId, name: p.name, emoji: p.emoji, g, angle, r, color: colorFor(ing.productId) };
    });
  }, [recipe, grams, seed]);

  const dishColor = useMemo(() => {
    let R = 0, G = 0, B = 0, W = 0;
    for (const t of tokens) { const [r, g, b] = rgb(t.color); R += r * t.g; G += g * t.g; B += b * t.g; W += t.g; }
    if (!W) return '#e8b28a';
    return `rgb(${Math.round(R / W)},${Math.round(G / W)},${Math.round(B / W)})`;
  }, [tokens]);

  const p = Math.max(0, Math.min(1, progress));
  const cooked = !interactive || p > 0.65;
  const sel = tokens.find((t) => t.id === selected);
  const c0 = cookPal[0] ?? '#e8b28a', c1 = cookPal[1] ?? c0;
  const hot = HOT_ARCHETYPES.includes(arch);
  const photo = dishPhotoFor(recipe.id, size);

  return (
    <div className="dishvisual" style={{ width: size }}>
      <svg viewBox="0 0 200 200" width={size} height={size} role="img" aria-label={`Визуал блюда ${recipe.title}`}>
        <defs>
          <radialGradient id={`${uid}p`} cx="38%" cy="30%" r="85%">
            <stop offset="0%" stopColor="#ffffff" /><stop offset="70%" stopColor="#f6f0e4" /><stop offset="100%" stopColor="#e5ddca" />
          </radialGradient>
          <radialGradient id={`${uid}w`} cx="50%" cy="40%" r="75%">
            <stop offset="0%" stopColor="#fffdf7" /><stop offset="78%" stopColor="#f6efdf" /><stop offset="100%" stopColor="#e9e0cb" />
          </radialGradient>
          <radialGradient id={`${uid}f0`} cx="36%" cy="30%" r="85%">
            <stop offset="0%" stopColor={shade(c0, 46)} /><stop offset="55%" stopColor={c0} /><stop offset="100%" stopColor={shade(c0, -38)} />
          </radialGradient>
          <radialGradient id={`${uid}f1`} cx="36%" cy="30%" r="85%">
            <stop offset="0%" stopColor={shade(c1, 46)} /><stop offset="55%" stopColor={c1} /><stop offset="100%" stopColor={shade(c1, -38)} />
          </radialGradient>
          <radialGradient id={`${uid}y`} cx="36%" cy="30%" r="85%">
            <stop offset="0%" stopColor="#ffd97a" /><stop offset="60%" stopColor="#f2c14e" /><stop offset="100%" stopColor="#d99a3c" />
          </radialGradient>
          <radialGradient id={`${uid}t`} cx="36%" cy="30%" r="85%">
            <stop offset="0%" stopColor="#e06a5a" /><stop offset="60%" stopColor="#c0392b" /><stop offset="100%" stopColor="#8e2b20" />
          </radialGradient>
          <linearGradient id={`${uid}b`} x1="0" y1="0" x2="1" y2="1">
            <stop offset="0%" stopColor="#d9a86b" /><stop offset="100%" stopColor="#b9854e" />
          </linearGradient>
          <radialGradient id={`${uid}g`} cx="50%" cy="50%" r="50%">
            <stop offset="0%" stopColor="rgba(255,255,255,.85)" /><stop offset="100%" stopColor="rgba(255,255,255,0)" />
          </radialGradient>
          <clipPath id={`${uid}c`}><circle cx="100" cy="104" r="88" /></clipPath>
        </defs>
        <ellipse cx="100" cy="186" rx="72" ry="8" fill="rgba(28,27,24,.12)" />
        {photo ? (
          <g>
            <image
              href={photo} x="12" y="16" width="176" height="176"
              preserveAspectRatio="xMidYMid slice" clipPath={`url(#${uid}c)`}
            />
            <circle cx="100" cy="104" r="87" fill="none" stroke="rgba(255,255,255,.85)" strokeWidth="3" />
            <circle cx="100" cy="104" r="88" fill="none" stroke="rgba(28,27,24,.14)" strokeWidth="1.5" />
          </g>
        ) : (
          <g>
            <circle cx="100" cy="104" r="88" fill={`url(#${uid}p)`} stroke="rgba(28,27,24,.1)" strokeWidth="1.5" />
            <path d="M30 74 a86 86 0 0 1 60 -52" stroke="rgba(255,255,255,.9)" strokeWidth="3" fill="none" strokeLinecap="round" />
            <circle cx="100" cy="104" r="70" fill={`url(#${uid}w)`} />
            {cooked ? <Cooked arch={arch} pal={cookPal} seed={seed} uid={uid} ids={ids} title={recipe.title} /> : (
              <circle cx="100" cy="104" r={8 + p * 40} fill={dishColor} opacity={0.15 + p * 0.8} />
            )}
          </g>
        )}
        {!photo && hot && (cooked || p > 0.5) && (
          <g className="steam" stroke="rgba(28,27,24,.28)" strokeWidth="3" strokeLinecap="round" fill="none">
            <path d="M84 34 q4 -8 0 -14 q-4 -6 0 -12" /><path d="M100 30 q4 -8 0 -14 q-4 -6 0 -12" /><path d="M116 34 q4 -8 0 -14 q-4 -6 0 -12" />
          </g>
        )}
        {!photo && !cooked && (
          <g>
            {tokens.map((t) => {
              const rad = 52 + (10 - 52) * p;
              const x = 100 + Math.cos(t.angle) * rad, y = 104 + Math.sin(t.angle) * rad;
              const isSel = selected === t.id;
              return (
                <g key={t.id} opacity={1 - p * 0.85}
                  onClick={interactive ? () => setSelected(isSel ? null : t.id) : undefined}
                  style={interactive ? { cursor: 'pointer' } : undefined}>
                  <circle cx={x} cy={y} r={t.r} fill={t.color} stroke={isSel ? 'var(--green)' : 'rgba(255,255,255,.85)'} strokeWidth={isSel ? 3 : 1.5} />
                  {t.id === 'mushrooms' || t.id === 'pumpkin' || t.id === 'buckwheat' ? (
                    <g transform={`translate(${x - t.r * 0.72} ${y - t.r * 0.72}) scale(${(t.r * 1.44) / 20})`}>
                      {t.id === 'mushrooms' ? <MushroomShape /> : t.id === 'pumpkin' ? <PumpkinShape /> : <BuckwheatShape />}
                    </g>
                  ) : (
                    <text x={x} y={y + t.r * 0.34} textAnchor="middle" fontSize={t.r * 1.05}>{t.emoji}</text>
                  )}
                </g>
              );
            })}
          </g>
        )}
      </svg>
      {interactive && photo && (
        <div className="dishvisual-chips">
          {tokens.map((t) => (
            <button
              key={t.id}
              type="button"
              className={'dv-chip' + (selected === t.id ? ' dv-chip-on' : '')}
              onClick={() => setSelected(selected === t.id ? null : t.id)}
            >
              <ProdGlyph id={t.id} emoji={t.emoji} size={13} />
              {t.name}
            </button>
          ))}
        </div>
      )}
      {interactive && (
        <div className="dishvisual-bar">
          <span className="dishvisual-caption">
            {sel
              ? <><ProdGlyph id={sel.id} emoji={sel.emoji} size={14} /> {`${sel.name} · ${Math.round(sel.g)} г · ${Math.round((sel.g * kcalFor(sel.id)) / 100)} ккал`}</>
              : cooked
                ? 'Блюдо готово · приятного аппетита'
                : 'Нажми на ингредиент, чтобы узнать вес и калории'}
          </span>
        </div>
      )}
    </div>
  );
}
