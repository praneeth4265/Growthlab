// ─── Facts for the AI debrief ────────────────────────────────────────────────
// Everything the model may say about a run, computed here and formatted the
// way the learner sees it. The rule-based findings are passed too, and their
// numbers become allowed facts (code wrote them).

import type { RunDebrief } from '../simulation/debrief';
import { factsFromText, type Fact } from './fact-check';

export interface LabelledFact extends Fact {
  label: string;
}

const inr = (n: number) => `${n < 0 ? '−' : ''}₹${Math.abs(Math.round(n)).toLocaleString('en-IN')}`;

export interface DebriefInput {
  debrief: RunDebrief;
  totalDays: number;
  finalScore: number | null;
}

export function buildDebriefFacts({ debrief, totalDays, finalScore }: DebriefInput): { facts: LabelledFact[]; allowed: Fact[] } {
  const facts: LabelledFact[] = [
    { key: 'days', label: 'Length of the run in days', value: totalDays, unit: 'count', display: String(totalDays) },
  ];
  const t = debrief.totals;
  if (t) {
    const rtoRate = t.orders > 0 ? (t.rtoOrders / t.orders) * 100 : 0;
    facts.push(
      { key: 'spend', label: 'Total ad spend', value: t.spend, unit: 'inr', display: inr(t.spend) },
      { key: 'platformRoas', label: 'ROAS shown on the ads dashboard', value: t.platformRoas, unit: 'ratio', display: `${t.platformRoas.toFixed(2)}×` },
      { key: 'reportedPurchases', label: 'Purchases the ads platform reported', value: t.reportedPurchases, unit: 'count', display: String(t.reportedPurchases) },
      { key: 'orders', label: 'Orders the store actually received', value: t.orders, unit: 'count', display: String(t.orders) },
      { key: 'rtoOrders', label: 'Orders returned (RTO)', value: t.rtoOrders, unit: 'count', display: String(t.rtoOrders) },
      { key: 'rtoRate', label: 'Share of orders returned', value: rtoRate, unit: 'percent', display: `${Math.round(rtoRate)}%` },
      { key: 'deliveredOrders', label: 'Orders delivered', value: t.deliveredOrders, unit: 'count', display: String(t.deliveredOrders) },
      { key: 'deliveredProfit', label: 'Profit after ads on delivered orders (negative means a loss)', value: t.deliveredProfit, unit: 'inr', display: inr(t.deliveredProfit) },
    );
    if (t.trueBreakEvenRoas !== null) {
      facts.push({ key: 'trueBreakEvenRoas', label: 'Platform ROAS needed to break even after returns and costs', value: t.trueBreakEvenRoas, unit: 'ratio', display: `${t.trueBreakEvenRoas.toFixed(2)}×` });
    }
  }
  if (finalScore !== null) {
    facts.push({ key: 'finalScore', label: 'Final score out of 1,000', value: finalScore, unit: 'count', display: String(finalScore) });
    facts.push({ key: 'scoreMax', label: 'Maximum score', value: 1000, unit: 'count', display: '1,000' });
  }
  const allowed: Fact[] = [...facts, ...debrief.findings.flatMap((f, i) => factsFromText(f, `finding${i}`))];
  return { facts, allowed };
}

export interface DebriefText {
  headline: string;
  bullets: string[];
  caveat: string;
}

export const DEBRIEF_CAVEAT = 'These are modelled numbers from a training simulator, seeded from public benchmarks, not a forecast for a real account.';

/** The deterministic fallback: the rule-based findings, unchanged. */
export function templateDebrief({ debrief }: DebriefInput): DebriefText {
  const t = debrief.totals;
  const headline = t
    ? `Profit after ads was ${inr(t.deliveredProfit)} at a platform ROAS of ${t.platformRoas.toFixed(2)}×.`
    : 'Here is what happened in your run.';
  return { headline, bullets: debrief.findings.slice(0, 5), caveat: DEBRIEF_CAVEAT };
}

export function debriefToText(d: DebriefText): string {
  return [d.headline, ...d.bullets, d.caveat].join('\n');
}
