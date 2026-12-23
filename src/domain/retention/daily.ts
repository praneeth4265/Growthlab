// ─── Daily five ──────────────────────────────────────────────────────────────
// Five ad results a day, the same for everyone. For each: did it make money?
// The answer comes from the break-even engine, never from a written key.

import { computeUnitEconomics } from '../economics';
import { CATEGORIES, CATEGORY_PROFILES } from '../briefs/catalogue';
import { createRng } from '../simulation/random';
import type { D2cCategory } from '../simulation/types';

export interface DailyQuestion {
  category: D2cCategory;
  brand: string;
  price: number;
  /** Shown to the learner. */
  roas: number;
  codShare: number;
  codRtoRate: number;
  /** Held back until they answer. */
  profit: boolean;
  breakEven: number;
  /** Money made or lost per order after ads (₹). */
  perOrder: number;
}

const COD_SHARES = [0.2, 0.3, 0.4, 0.5, 0.6, 0.7, 0.8];
const COD_RETURNS = [0.12, 0.18, 0.24, 0.3, 0.36];
/** How far ROAS sits from break-even: close enough to need thought, never a coin-flip. */
const GAPS = [0.09, 0.14, 0.2, 0.28];
const PREPAID_RTO = 0.03;

export function dailyFive(dayKey: string): DailyQuestion[] {
  const rng = createRng(`daily-five-${dayKey}`, 'questions', 0);
  const pick = <T,>(xs: readonly T[]) => xs[Math.floor(rng() * xs.length)];
  // Two or three of the five make money, in shuffled order.
  const outcomes = [true, true, false, false, rng() < 0.5];
  for (let i = outcomes.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    [outcomes[i], outcomes[j]] = [outcomes[j], outcomes[i]];
  }
  return outcomes.map((profit, i) => {
    const category = CATEGORIES[(i + Math.floor(rng() * CATEGORIES.length)) % CATEGORIES.length];
    const c = CATEGORY_PROFILES[category];
    const codShare = pick(COD_SHARES);
    const codRtoRate = pick(COD_RETURNS);
    const e = computeUnitEconomics({ ...c.economics, price: c.price, codShare, codRtoRate, prepaidRtoRate: PREPAID_RTO });
    const breakEven = e.trueBreakEvenRoas!;
    const gap = pick(GAPS);
    const roas = Math.round(breakEven * (profit ? 1 + gap : 1 - gap) * 10) / 10;
    // Rounding to one decimal must not shrink the gap below 7%.
    const safe = Math.abs(roas / breakEven - 1) >= 0.07 && roas > breakEven === profit ? roas : Math.round((roas + (profit ? 0.1 : -0.1)) * 10) / 10;
    return { category, brand: c.brand, price: c.price, roas: safe, codShare, codRtoRate, profit, breakEven, perOrder: c.price / breakEven - c.price / safe };
  });
}

/** How many of today's five were answered correctly. */
export function scoreDailyFive(dayKey: string, answers: readonly boolean[]): number {
  return dailyFive(dayKey).filter((q, i) => answers[i] === q.profit).length;
}
