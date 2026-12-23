/** Cut-paper posters for the twelve campaigns: what the brand sells, over what is happening to it. */

export type Product = 'kurta' | 'serum' | 'jar';
export type Situation = 'LAUNCH' | 'SCALE' | 'FESTIVE' | 'PROFIT_FIX';

const bone = 'var(--color-bone)', bottle = 'var(--color-bottle)', deep = 'var(--color-bottle-deep)', vermilion = 'var(--color-vermilion)', haldi = 'var(--color-haldi)', celadon = 'var(--color-celadon)', blush = 'var(--color-blush)';

interface Paint { ground: string; shape: string; body: string; trim: string; mark: string }

/** One mix per poster, so that no two beside each other on the spiral share a ground. */
const PAINT: Record<Product, Record<Situation, Paint>> = {
  kurta: {
    LAUNCH: { ground: vermilion, shape: haldi, body: bone, trim: bottle, mark: vermilion },
    SCALE: { ground: celadon, shape: bottle, body: vermilion, trim: haldi, mark: bone },
    FESTIVE: { ground: bottle, shape: haldi, body: blush, trim: vermilion, mark: bottle },
    PROFIT_FIX: { ground: blush, shape: vermilion, body: bottle, trim: haldi, mark: bone },
  },
  serum: {
    LAUNCH: { ground: haldi, shape: bone, body: bottle, trim: vermilion, mark: haldi },
    SCALE: { ground: bottle, shape: celadon, body: haldi, trim: vermilion, mark: bottle },
    FESTIVE: { ground: vermilion, shape: blush, body: deep, trim: haldi, mark: bone },
    PROFIT_FIX: { ground: celadon, shape: vermilion, body: bone, trim: bottle, mark: vermilion },
  },
  jar: {
    LAUNCH: { ground: bottle, shape: vermilion, body: haldi, trim: bone, mark: bottle },
    SCALE: { ground: blush, shape: haldi, body: bottle, trim: vermilion, mark: bone },
    FESTIVE: { ground: haldi, shape: vermilion, body: bone, trim: bottle, mark: vermilion },
    PROFIT_FIX: { ground: vermilion, shape: bone, body: bottle, trim: haldi, mark: celadon },
  },
};

function Kurta({ p }: { p: Paint }) {
  // A long kurta over straight trousers, with a dupatta across one shoulder.
  return (
    <g>
      <path fill={p.trim} d="M152 296 h42 l-3 66 h-37 Z M206 296 h42 l-2 66 h-37 Z" />
      <path fill={p.body} d="M170 60 C180 72 220 72 230 60 L262 72 L312 208 L282 220 L252 146 L254 200 L272 318 L262 318 L254 282 L252 320 H148 L146 282 L138 318 L128 318 L146 200 L148 146 L118 220 L88 208 L138 72 Z" />
      <path fill={p.trim} d="M148 304 H252 V320 H148 Z M88 208 L94 192 L124 204 L118 220 Z M312 208 L306 192 L276 204 L282 220 Z" />
      <path fill={p.mark} d="M194 70 h12 v78 l-6 9 l-6 -9 Z" />
      <g fill={p.trim}>{[84, 102, 120, 138].map(y => <circle key={y} cx={200} cy={y} r={3} />)}</g>
      <g fill={p.mark}>{[[172, 180], [200, 180], [186, 206], [214, 206], [172, 232], [200, 232], [186, 258], [214, 258], [172, 284], [200, 284]].map(([x, y]) => <path key={`${x}${y}`} d={`M${x} ${y - 8} q6 8 0 16 q-6 -8 0 -16`} />)}</g>
      <path fill={p.trim} d="M226 61 L252 68 C262 150 262 226 268 300 L236 300 C236 226 238 140 226 61 Z" />
      <path fill={p.mark} d="M235 272 L266 272 L267 280 L235 280 Z M235 286 L267 286 L268 292 L236 292 Z" />
    </g>
  );
}

function Serum({ p }: { p: Paint }) {
  return (
    <g>
      <path fill={p.trim} d="M182 78 q0 -22 18 -22 q18 0 18 22 v26 h-36 Z" />
      <rect x={174} y={100} width={52} height={30} rx={3} fill={p.trim} />
      <path fill={p.body} d="M180 134 h40 v14 q46 8 46 48 v118 q0 20 -20 20 h-92 q-20 0 -20 -20 V196 q0 -40 46 -48 Z" />
      <path fill={p.mark} d="M134 212 h132 v84 h-132 Z" />
      <path fill={p.trim} d="M200 224 q24 30 0 52 q-24 -22 0 -52" />
      <path fill="none" stroke={p.trim} strokeWidth={4} strokeLinecap="round" d="M152 240 q8 14 2 30 M168 234 q6 12 2 26 M248 240 q-8 14 -2 30 M232 234 q-6 12 -2 26" />
    </g>
  );
}

function Jar({ p }: { p: Paint }) {
  return (
    <g>
      <rect x={124} y={84} width={152} height={44} rx={6} fill={p.trim} />
      <g fill={p.body}>{Array.from({ length: 9 }, (_, i) => <rect key={i} x={135 + i * 15.4} y={92} width={5} height={28} />)}</g>
      <path fill={p.body} d="M134 128 h132 q18 8 18 34 v148 q0 24 -24 24 h-120 q-24 0 -24 -24 V162 q0 -26 18 -34 Z" />
      <rect x={116} y={186} width={168} height={98} fill={p.mark} />
      <g fill={p.trim}>
        <path d="M197 272 h6 v-52 h-6 Z" />
        {[0, 1, 2].map(i => <g key={i} transform={`translate(200 ${262 - i * 17})`}><path d="M0 0 q24 0 28 -18 q-24 -1 -28 18" /><path d="M0 0 q-24 0 -28 -18 q24 -1 28 18" /></g>)}
        <path d="M200 226 q10 -12 0 -26 q-10 14 0 26" />
      </g>
    </g>
  );
}

const PRODUCT = { kurta: Kurta, serum: Serum, jar: Jar };

function Ground({ situation, p }: { situation: Situation; p: Paint }) {
  if (situation === 'LAUNCH') {
    // Day one: a sun half up, with its rays.
    return (
      <g fill={p.shape}>
        {Array.from({ length: 13 }, (_, i) => <path key={i} transform={`rotate(${-90 + i * 15} 200 300)`} d="M196 118 L188 -40 L212 -40 L204 118 Z" />)}
        <path d="M44 301 A156 156 0 0 1 356 300 Z" />
        <rect y={300} width={400} height={100} />
      </g>
    );
  }
  if (situation === 'SCALE') {
    // Twice the spend: every step is bigger than the last.
    return <g fill={p.shape}>{[60, 130, 215, 330].map((h, i) => <rect key={h} x={i * 100} y={400 - h} width={101} height={h} />)}</g>;
  }
  if (situation === 'FESTIVE') {
    return (
      <g>
        <g fill={p.shape}>{Array.from({ length: 16 }, (_, i) => <path key={i} transform={`rotate(${i * 22.5} 200 200)`} d="M200 60 q26 -44 0 -92 q-26 48 0 92" />)}</g>
        <g fill={p.shape}>{Array.from({ length: 16 }, (_, i) => <circle key={i} transform={`rotate(${11.25 + i * 22.5} 200 200)`} cx={200} cy={30} r={8} />)}</g>
        <circle cx={200} cy={200} r={128} fill={p.shape} />
        {[52, 348].map(x => <g key={x} transform={`translate(${x} 352)`}><path fill={p.body} d="M-34 0 h68 q-6 26 -34 26 q-28 0 -34 -26" /><path fill={p.shape} d="M0 -6 q18 -22 0 -46 q-18 24 0 46" /></g>)}
      </g>
    );
  }
  // Out and back again: the parcel's round trip.
  return (
    <g>
      <path fill="none" stroke={p.shape} strokeWidth={46} d="M-10 352 H262 A126 126 0 0 0 262 100 H112" />
      <path fill={p.shape} d="M124 30 V170 L34 100 Z" />
    </g>
  );
}

export function Poster({ product, situation, number }: { product: Product; situation: Situation; number: number }) {
  const p = PAINT[product][situation];
  const Thing = PRODUCT[product];
  return (
    <svg viewBox="0 0 400 400" aria-hidden="true" focusable="false">
      <rect width={400} height={400} fill={p.ground} />
      <Ground situation={situation} p={p} />
      {situation === 'SCALE'
        ? <><g transform="translate(-26 112) scale(0.56)"><Thing p={p} /></g><g transform="translate(108 14) scale(0.86)"><Thing p={p} /></g></>
        : <g transform={situation === 'PROFIT_FIX' ? 'translate(52 78) scale(0.72)' : 'translate(24 26) scale(0.88)'}><Thing p={p} /></g>}
      <text x={22} y={58} fontSize={48} fontWeight={750} fill={p.ground === bottle || p.ground === vermilion ? bone : deep} letterSpacing={-2}>{number}</text>
    </svg>
  );
}
