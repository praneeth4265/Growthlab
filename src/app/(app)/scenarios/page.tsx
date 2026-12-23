import type { Metadata } from 'next';
import Link from 'next/link';
import { CampaignSpiral, type CampaignChoice } from '@/components/spiral/campaign-spiral';
import { BRIEFS } from '@/domain/briefs/catalogue';
import { startingBreakEven } from '@/domain/simulation/d2c';
import './spiral.css';

export const metadata: Metadata = { title: 'Pick a campaign | GrowthLab' };

/** What each category sells, for its posters. */
const PRODUCT: Record<string, CampaignChoice['product']> = { FASHION: 'kurta', BEAUTY: 'serum', NUTRACEUTICALS: 'jar' };
const TITLE: Record<string, string> = { LAUNCH: 'First two weeks', SCALE: 'Double the spend', FESTIVE: 'Diwali fortnight', PROFIT_FIX: 'Good ROAS, no profit' };
const x = (n: number | null | undefined) => (n ? `${n.toFixed(2)}×` : 'No ROAS');

const items: CampaignChoice[] = BRIEFS.map(b => {
  const be = startingBreakEven(b.config);
  return {
    slug: b.slug, brand: b.brand, product: PRODUCT[b.config.industry], situation: b.situation, title: TITLE[b.situation], fullTitle: b.title,
    // The page already says who the brand is, and that it is fictional.
    summary: b.summary.replace(' (a fictional brand)', ''),
    difficulty: b.difficulty.charAt(0) + b.difficulty.slice(1).toLowerCase(),
    budget: `₹${b.config.totalBudget.toLocaleString('en-IN')}`,
    need: x(be?.trueBreakEvenRoas), shortcut: x(be?.naiveBreakEvenRoas),
  };
});

export default function CampaignsPage() {
  return (
    <>
      <CampaignSpiral items={items} />
      <div className="spiral-after">
        <p>The brands are fictional. Every result is modelled, seeded from public benchmarks. <Link href="/methodology">See the sources</Link></p>
        <Link href="/campaigns/new">Set up a custom campaign instead</Link>
      </div>
    </>
  );
}
