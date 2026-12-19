// ─── Fact-check gate ─────────────────────────────────────────────────────────
// Code computes every number; AI text may only restate them. This module pulls
// every number out of a piece of text and passes it only if one of the given
// facts, in a compatible unit, rounds to it at the precision the text shows.
// Number words ("double", "half", "three") fail by design: they hide maths.

export type FactUnit = 'inr' | 'ratio' | 'percent' | 'count';

export interface Fact {
  key: string;
  value: number;
  unit: FactUnit;
  /** How the number is shown to the model, e.g. "₹1,23,456", "2.89×", "20%". */
  display: string;
}

export interface NumberToken {
  raw: string;
  /** Value in base units (rupees, ×, percent points, count). Always positive. */
  value: number;
  unit: FactUnit | 'plain';
  /** Allowed absolute difference at the precision shown. */
  tolerance: number;
}

// ₹ / Rs / INR prefix, a number with Indian or Western grouping, then an optional suffix.
const NUMBER = /(₹|\brs\.?\s?|\binr\s?)?(\d{1,3}(?:,\d{2,3})+|\d+)(\.\d+)?\s?(%|×|x\b|lakhs?\b|l\b|crores?\b|cr\b|k\b)?/gi;

const NUMBER_WORDS = /\b(zero|two|three|four|five|six|seven|eight|nine|ten|double[ds]?|doubling|twice|triple[ds]?|tripling|quadruple[ds]?|half|halved|halving|one-third|a third|one-quarter|a quarter)\b/i;

const SCALE: Record<string, number> = { l: 1e5, lakh: 1e5, lakhs: 1e5, cr: 1e7, crore: 1e7, crores: 1e7, k: 1e3 };

export function extractNumbers(text: string): NumberToken[] {
  const tokens: NumberToken[] = [];
  for (const m of text.matchAll(NUMBER)) {
    const [raw, prefix, whole, fraction, rawSuffix] = m;
    const suffix = rawSuffix?.toLowerCase();
    const decimals = fraction ? fraction.length - 1 : 0;
    const base = Number(whole.replace(/,/g, '') + (fraction ?? ''));
    let unit: NumberToken['unit'] = prefix ? 'inr' : 'plain';
    let scale = 1;
    if (suffix === '%') unit = 'percent';
    else if (suffix === '×' || suffix === 'x') unit = 'ratio';
    else if (suffix && suffix in SCALE) {
      scale = SCALE[suffix];
      // "4.2 L" and "₹1.1 Cr" are money; "12k" without ₹ is a count.
      if (suffix !== 'k' || prefix) unit = 'inr';
    }
    tokens.push({ raw: raw.trim(), value: base * scale, unit, tolerance: 0.5 * 10 ** -decimals * scale });
  }
  return tokens;
}

function compatible(token: NumberToken['unit'], fact: FactUnit): boolean {
  if (token === 'plain') return true; // "14 days", "87 orders", "2.89" without a sign
  return token === fact;
}

/** A token passes when some fact in a compatible unit rounds to it at the shown precision. */
function matches(t: NumberToken, f: Fact): boolean {
  if (!compatible(t.unit, f.unit)) return false;
  const target = Math.abs(f.value);
  // Counts must match exactly (no rounding of whole things like orders or days).
  if (f.unit === 'count' && t.tolerance <= 0.5) return t.value === Math.round(target) && Number.isInteger(target);
  return Math.abs(t.value - target) <= t.tolerance + 1e-9;
}

export interface FactCheckResult {
  ok: boolean;
  /** Offending tokens or words, for the retry prompt and the log. */
  failures: string[];
}

export function factCheck(text: string, facts: Fact[]): FactCheckResult {
  const failures: string[] = [];
  const word = text.match(NUMBER_WORDS);
  if (word) failures.push(`number word "${word[0]}"`);
  for (const t of extractNumbers(text)) {
    if (!facts.some(f => matches(t, f))) failures.push(t.raw);
  }
  return { ok: failures.length === 0, failures };
}

/**
 * Turn numbers that already appear in code-written text (the rule-based
 * findings) into facts, so the AI may repeat them.
 */
export function factsFromText(text: string, keyPrefix: string): Fact[] {
  return extractNumbers(text).map((t, i) => ({
    key: `${keyPrefix}_${i}`,
    value: t.value,
    unit: t.unit === 'plain' ? 'count' : t.unit,
    display: t.raw,
  }));
}
