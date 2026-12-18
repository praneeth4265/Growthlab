// ─── Seeded randomness ───────────────────────────────────────────────────────
// The only source of randomness in the domain layer. No Math.random().
//
// Every draw comes from a generator keyed by (campaign seed, stream, day). A
// day's draws therefore do not depend on earlier days or other streams: the
// same seed always gives the same "luck" on the same day, so replays and
// "beat my profit on this brief" are fair, and adding a new stream never
// shifts existing ones.

/** A generator returning uniform numbers in [0, 1). */
export type Rng = () => number;

/**
 * Binomial draws use the normal approximation (with rounding) only when both
 * n·p and n·(1 − p) are at least this large; below it they are sampled exactly.
 * 9 is stricter than the common textbook rule of 5.
 */
export const NORMAL_APPROX_MIN_EXPECTED = 9;

/** cyrb128: hash a string to four 32-bit words (public-domain algorithm). */
function cyrb128(str: string): [number, number, number, number] {
  let h1 = 1779033703;
  let h2 = 3144134277;
  let h3 = 1013904242;
  let h4 = 2773480762;
  for (let i = 0; i < str.length; i++) {
    const k = str.charCodeAt(i);
    h1 = h2 ^ Math.imul(h1 ^ k, 597399067);
    h2 = h3 ^ Math.imul(h2 ^ k, 2869860233);
    h3 = h4 ^ Math.imul(h3 ^ k, 951274213);
    h4 = h1 ^ Math.imul(h4 ^ k, 2716044179);
  }
  h1 = Math.imul(h3 ^ (h1 >>> 18), 597399067);
  h2 = Math.imul(h4 ^ (h2 >>> 22), 2869860233);
  h3 = Math.imul(h1 ^ (h3 >>> 17), 951274213);
  h4 = Math.imul(h2 ^ (h4 >>> 19), 2716044179);
  h1 ^= h2 ^ h3 ^ h4;
  h2 ^= h1;
  h3 ^= h1;
  h4 ^= h1;
  return [h1 >>> 0, h2 >>> 0, h3 >>> 0, h4 >>> 0];
}

/** xoshiro128**: small, fast generator with 128 bits of state. Integer-only, so identical in every JS engine. */
function xoshiro128ss(seedWords: [number, number, number, number]): Rng {
  let [a, b, c, d] = seedWords;
  if ((a | b | c | d) === 0) a = 1; // the all-zero state never changes
  return () => {
    const t = b << 9;
    let r = Math.imul(b, 5);
    r = Math.imul((r << 7) | (r >>> 25), 9);
    c ^= a;
    d ^= b;
    b ^= c;
    a ^= d;
    c ^= t;
    d = (d << 11) | (d >>> 21);
    return (r >>> 0) / 4294967296;
  };
}

/** A generator for one (seed, stream, day) combination. */
export function createRng(seed: string, stream: string, day: number): Rng {
  return xoshiro128ss(cyrb128(`${seed}|${stream}|${day}`));
}

/** Standard normal draw (Box–Muller). */
export function sampleStandardNormal(rng: Rng): number {
  const u1 = 1 - rng(); // (0, 1], so log is finite
  const u2 = rng();
  return Math.sqrt(-2 * Math.log(u1)) * Math.cos(2 * Math.PI * u2);
}

/** Log-normal draw whose median is `median`. `sigma` is the spread of the underlying normal. */
export function sampleLogNormal(rng: Rng, median: number, sigma: number): number {
  return median * Math.exp(sigma * sampleStandardNormal(rng));
}

/**
 * Binomial(n, p) draw: the number of successes in n independent trials.
 * Exact inversion for small expected counts, normal approximation above
 * NORMAL_APPROX_MIN_EXPECTED. Always an integer in [0, n].
 */
export function sampleBinomial(rng: Rng, n: number, p: number): number {
  const trials = Math.max(0, Math.floor(n));
  if (trials === 0 || p <= 0) return 0;
  if (p >= 1) return trials;
  if (p > 0.5) return trials - sampleBinomial(rng, trials, 1 - p);

  const mean = trials * p;
  if (mean >= NORMAL_APPROX_MIN_EXPECTED && trials * (1 - p) >= NORMAL_APPROX_MIN_EXPECTED) {
    const sd = Math.sqrt(mean * (1 - p));
    const draw = Math.round(mean + sd * sampleStandardNormal(rng));
    return Math.min(trials, Math.max(0, draw));
  }

  // Inversion (BINV): walk the CDF from 0. Expected steps ≈ n·p < 9.
  const q = 1 - p;
  const s = p / q;
  const a = (trials + 1) * s;
  let prob = Math.pow(q, trials);
  let u = rng();
  let x = 0;
  while (u > prob) {
    u -= prob;
    x += 1;
    if (x >= trials) return trials;
    prob *= a / x - s;
  }
  return x;
}
