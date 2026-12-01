import type { Recipe } from '../lib/types';
import { PRODUCTS } from '../data/products';
import { hash, mulberry, paletteFor } from '../lib/dishArt';
import { MushroomShape, PumpkinShape, BuckwheatShape } from './ProdGlyph';

export type SceneKind =
  | 'boil' | 'fry' | 'bake' | 'cut' | 'mix' | 'whisk' | 'pour' | 'add'
  | 'sprinkle' | 'rest' | 'blend' | 'form' | 'serve' | 'freeze' | 'wash' | 'roll' | 'prep';

const RULES: [RegExp, SceneKind][] = [
  [/блендер|пробейте/i, 'blend'],
  [/запек|выпек|духовк|°C|сушите/i, 'bake'],
  [/жарь|обжар|пассер|сковород/i, 'fry'],
  [/варите|кипящ|кипен|томите|тушите|припуст|отвар|бульон|снимите пену/i, 'boil'],
  [/замороз|подмороз|размороз/i, 'freeze'],
  [/взбей|венчик/i, 'whisk'],
  [/нареж|кубик|соломк|кружоч|ломтик|нашинк|разреж|натрите|измельч|протрите|очистите|выпотрош|удалите сердцев/i, 'cut'],
  [/смеша|вмеша|перемеша|соедините|замесите/i, 'mix'],
  [/влейте|залейте|долейте/i, 'pour'],
  [/всыпьте|добавьте|введите|выложите|опустите|наполните/i, 'add'],
  [/посып|полейте|сбрызните|смажьте|посолите|поперчите/i, 'sprinkle'],
  [/сформиру|скатайте|слепите|разровняйте|отбейте/i, 'form'],
  [/заверните|раскатайте|колбаск|лаваш/i, 'roll'],
  [/настоя|постоять|отдохнуть|остудите|накройте|оставьте|замочите|расстойк/i, 'rest'],
  [/промойте|обсушите|обмакните|обваляйте/i, 'wash'],
  [/подавайте|разложите/i, 'serve'],
];
export function sceneFor(text: string): SceneKind {
  for (const [re, k] of RULES) if (re.test(text)) return k;
  return 'prep';
}

const Steam = () => (
  <g className="ss-steam" stroke="rgba(28,27,24,.3)" strokeWidth="2.5" strokeLinecap="round" fill="none">
    <path d="M50 22 q3 -6 0 -11" /><path d="M60 20 q3 -6 0 -11" /><path d="M70 22 q3 -6 0 -11" />
  </g>
);

export default function StepScene({ kind, text, recipe }: { kind: SceneKind; text: string; recipe: Recipe }) {
  const pal = paletteFor(recipe);
  const c = (i: number) => pal[i % pal.length];
  const seed = hash(recipe.id + kind);
  const rnd = mulberry(seed);
  // конкретный продукт, с которым выполняется действие
  const focal = recipe.ingredients.find((i) => {
    const name = PRODUCTS.find((p) => p.id === i.productId)?.name.toLowerCase() ?? '';
    return name.split(' ')[0] && text.toLowerCase().includes(name.split(' ')[0].slice(0, 5));
  });
  const focalId = (focal ?? recipe.ingredients[0]).productId;
  const focalEmoji = PRODUCTS.find((p) => p.id === focalId)?.emoji ?? '🥘';
  const nb = 2 + Math.floor(rnd() * 3);

  return (
    <svg className="stepscene" viewBox="0 0 120 80" aria-hidden="true">
      {focalId === 'mushrooms' || focalId === 'pumpkin' || focalId === 'buckwheat' ? (
        <g transform="translate(101.5 3.5) scale(0.65)">
          {focalId === 'mushrooms' ? <MushroomShape /> : focalId === 'pumpkin' ? <PumpkinShape /> : <BuckwheatShape />}
        </g>
      ) : (
        <text x="108" y="16" fontSize="13" textAnchor="middle">{focalEmoji}</text>
      )}
      {kind === 'boil' && (<g>
        <Steam />
        <rect x="32" y="34" width="56" height="30" rx="7" fill="#9aa7b0" />
        <rect x="28" y="32" width="64" height="6" rx="3" fill="#7d8b94" />
        <ellipse cx="60" cy="40" rx="24" ry="4" fill={c(0)} opacity="0.7" />
        <g className="ss-bub" fill="#fff">
          {Array.from({ length: nb }, (_, i) => <circle key={i} cx={48 + i * 10} cy={56} r={2.5 + (i % 2)} />)}
        </g>
      </g>)}
      {kind === 'fry' && (<g>
        <rect x="88" y="52" width="24" height="5" rx="2.5" fill="#5a5a5a" />
        <ellipse cx="58" cy="56" rx="32" ry="8" fill="#4c4c4c" />
        <ellipse cx="58" cy="53" rx="28" ry="6" fill="#6b6b6b" />
        <circle className="ss-sizzle" cx="58" cy="51" r="9" fill={c(0)} />
        <g className="ss-spark" stroke="#f2c14e" strokeWidth="2" strokeLinecap="round"><path d="M40 44 l-4 -4" /><path d="M76 44 l4 -4" /><path d="M58 40 l0 -5" /></g>
      </g>)}
      {kind === 'bake' && (<g>
        <rect x="26" y="18" width="68" height="48" rx="7" fill="#4a4a4a" />
        <rect x="34" y="28" width="52" height="26" rx="4" fill="#2b2b2b" />
        <rect className="ss-heat" x="34" y="28" width="52" height="26" rx="4" fill="#ff8a5c" />
        <rect x="38" y="46" width="44" height="4" rx="2" fill="#8a8a8a" />
        <circle cx="60" cy="42" r="6" fill={c(0)} />
      </g>)}
      {kind === 'cut' && (<g>
        <rect x="26" y="56" width="68" height="9" rx="3" fill="#d9b98c" />
        <circle cx="60" cy="48" r="10" fill={c(0)} />
        <g className="ss-split" fill={c(0)}><path d="M50 48 a10 10 0 0 1 10 -10 l0 20 a10 10 0 0 1 -10 -10" /></g>
        <g className="ss-chop"><rect x="58" y="14" width="4" height="18" rx="2" fill="#9aa7b0" /><path d="M56 30 h12 l-2 8 h-8 z" fill="#cfd8dd" /><rect x="59" y="8" width="6" height="8" rx="2" fill="#5a5a5a" /></g>
      </g>)}
      {(kind === 'mix' || kind === 'whisk') && (<g>
        <path d="M32 40 a28 22 0 0 0 56 0 z" fill="#fff" stroke="rgba(28,27,24,.15)" strokeWidth="2" />
        <ellipse cx="60" cy="42" rx="22" ry="5" fill={c(0)} />
        <circle cx="52" cy="41" r="3" fill={c(1)} /><circle cx="66" cy="42" r="3" fill={c(2)} />
        {kind === 'whisk'
          ? <g className="ss-whisk" stroke="#9aa7b0" strokeWidth="2" fill="none"><path d="M60 16 v14" /><path d="M56 30 q4 10 8 0" /><path d="M58 30 q2 12 4 0" /></g>
          : <g className="ss-stir"><rect x="58" y="14" width="4" height="26" rx="2" fill="#b0876a" /><ellipse cx="60" cy="42" rx="6" ry="3" fill="#b0876a" /></g>}
      </g>)}
      {kind === 'pour' && (<g>
        <g className="ss-tilt"><rect x="20" y="14" width="18" height="16" rx="4" fill="#9aa7b0" /></g>
        <path className="ss-flow" d="M38 26 q6 10 14 16" stroke={c(0)} strokeWidth="4" fill="none" strokeLinecap="round" />
        <rect x="46" y="44" width="40" height="22" rx="6" fill="#7d8b94" />
        <ellipse cx="66" cy="48" rx="16" ry="3" fill={c(0)} opacity="0.7" />
      </g>)}
      {kind === 'add' && (<g>
        <path d="M34 44 a26 20 0 0 0 52 0 z" fill="#fff" stroke="rgba(28,27,24,.15)" strokeWidth="2" />
        <g className="ss-drop" fill={c(0)}><circle cx="52" cy="20" r="4" /><circle cx="62" cy="14" r="4" fill={c(1)} /><circle cx="70" cy="22" r="4" fill={c(2)} /></g>
      </g>)}
      {kind === 'sprinkle' && (<g>
        <ellipse cx="60" cy="58" rx="26" ry="7" fill="#fbf7ef" stroke="rgba(28,27,24,.12)" />
        <circle cx="60" cy="52" r="10" fill={c(0)} />
        <g className="ss-shake"><rect x="52" y="12" width="16" height="12" rx="3" fill="#9aa7b0" /></g>
        <g className="ss-fall" fill={c(1)}><circle cx="52" cy="30" r="1.6" /><circle cx="60" cy="26" r="1.6" /><circle cx="68" cy="30" r="1.6" /></g>
      </g>)}
      {kind === 'rest' && (<g>
        <ellipse cx="60" cy="60" rx="28" ry="6" fill="#fbf7ef" stroke="rgba(28,27,24,.12)" />
        <path d="M36 58 a24 22 0 0 1 48 0 z" fill="#9aa7b0" />
        <circle cx="60" cy="34" r="3" fill="#7d8b94" />
        <circle cx="98" cy="20" r="8" fill="#fff" stroke="rgba(28,27,24,.2)" strokeWidth="2" />
        <path className="ss-tick" d="M98 20 v-5" stroke="#2f7a4d" strokeWidth="2" strokeLinecap="round" />
      </g>)}
      {kind === 'blend' && (<g>
        <rect x="44" y="16" width="32" height="36" rx="5" fill={c(0)} opacity="0.5" />
        <rect x="40" y="52" width="40" height="12" rx="4" fill="#7d8b94" />
        <g className="ss-spin" stroke="#5a5a5a" strokeWidth="3" strokeLinecap="round"><path d="M52 44 l16 -6" /><path d="M52 38 l16 6" /></g>
        <ellipse className="ss-vortex" cx="60" cy="30" rx="12" ry="4" fill={c(1)} />
      </g>)}
      {kind === 'form' && (<g>
        <rect x="26" y="56" width="68" height="9" rx="3" fill="#d9b98c" />
        <g className="ss-pat" fill={c(0)}><circle cx="44" cy="50" r="8" /><circle cx="62" cy="50" r="8" /><circle cx="80" cy="50" r="8" /></g>
      </g>)}
      {kind === 'serve' && (<g>
        <ellipse cx="60" cy="58" rx="30" ry="8" fill="#fff" stroke="rgba(28,27,24,.12)" />
        <circle cx="60" cy="50" r="13" fill={c(0)} />
        <circle cx="55" cy="46" r="4" fill={c(1)} /><circle cx="66" cy="48" r="4" fill={c(2)} />
        <g className="ss-fall" fill="#3f7d4e"><circle cx="52" cy="26" r="1.6" /><circle cx="66" cy="22" r="1.6" /></g>
        <Steam />
      </g>)}
      {kind === 'freeze' && (<g>
        <circle cx="60" cy="48" r="12" fill={c(0)} />
        <g className="ss-snow" stroke="#7fb2d9" strokeWidth="2" strokeLinecap="round"><path d="M40 24 v10 M35 29 h10" /><path d="M78 20 v10 M73 25 h10" /><path d="M60 12 v8 M56 16 h8" /></g>
      </g>)}
      {kind === 'wash' && (<g>
        <circle cx="60" cy="50" r="12" fill={c(0)} />
        <g className="ss-drip" fill="#7fb2d9"><path d="M46 22 q3 6 0 8 q-3 -2 0 -8" /><path d="M60 16 q3 6 0 8 q-3 -2 0 -8" /><path d="M74 22 q3 6 0 8 q-3 -2 0 -8" /></g>
      </g>)}
      {kind === 'roll' && (<g>
        <ellipse cx="60" cy="54" rx="26" ry="8" fill="#f0e6d2" />
        <g className="ss-roll"><rect x="40" y="38" width="40" height="8" rx="4" fill="#b0876a" /><rect x="34" y="40" width="6" height="4" rx="2" fill="#8a6547" /><rect x="80" y="40" width="6" height="4" rx="2" fill="#8a6547" /></g>
      </g>)}
      {kind === 'prep' && (<g>
        <rect x="26" y="56" width="68" height="9" rx="3" fill="#d9b98c" />
        <circle cx="56" cy="48" r="10" fill={c(0)} />
        <g className="ss-chop"><rect x="70" y="20" width="4" height="16" rx="2" fill="#9aa7b0" /><path d="M68 34 h12 l-2 8 h-8 z" fill="#cfd8dd" /></g>
      </g>)}
    </svg>
  );
}
