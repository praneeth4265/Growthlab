import type { Metadata } from 'next';
import { campaignArt, caseArt } from '@/components/art/art';
import { BRIEFS } from '@/domain/briefs/catalogue';
import { CASES } from '@/domain/cases/catalogue';
import { ProgressView, type Stop } from './progress-view';

export const metadata: Metadata = { title: 'Your progress | GrowthLab' };

const SITUATION: Record<string, string> = { LAUNCH: 'First two weeks', SCALE: 'Double the spend', FESTIVE: 'Diwali fortnight', PROFIT_FIX: 'Good ROAS, no profit' };
/** Four stretches: each situation with all three brands, and the cases that teach the same thing. */
const STRETCHES = [
  { name: 'Get it off the ground', situation: 'LAUNCH', cases: ['roas-that-lost-money', 'clicks-cheap-sales-flat'] },
  { name: 'Spend more without breaking it', situation: 'SCALE', cases: ['doubled-budget-cpa-exploded', 'stuck-in-learning-limited', 'hero-creative-dying'] },
  { name: 'Get through Diwali', situation: 'FESTIVE', cases: ['diwali-week', 'cpm-jumped'] },
  { name: 'Find where the money goes', situation: 'PROFIT_FIX', cases: ['roas-fell-overnight', 'tier-3-expansion-backfired', 'discount-that-hurt-profit'] },
].map(s => {
  const campaigns: Stop[] = BRIEFS.filter(b => b.situation === s.situation).map(b => ({ kind: 'campaign', slug: b.slug, name: `${b.brand}: ${SITUATION[b.situation].toLowerCase()}`, art: campaignArt(b.category, b.situation) }));
  const cases: Stop[] = s.cases.map(slug => ({ kind: 'case', slug, name: CASES.find(c => c.slug === slug)!.title, art: caseArt(slug) }));
  // Campaign, case, campaign, case: long and short turns alternate.
  const stops: Stop[] = [];
  for (let i = 0; i < 3; i++) { if (campaigns[i]) stops.push(campaigns[i]); if (cases[i]) stops.push(cases[i]); }
  return { name: s.name, stops };
});

/** Built on the server, so the answers in the case catalogue never reach the browser. */
export default function ProgressPage() {
  return <ProgressView stretches={STRETCHES} />;
}
