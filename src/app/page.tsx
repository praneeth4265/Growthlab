import type { Metadata } from 'next';
import Link from 'next/link';
import { Art } from '@/components/art/art';
import { Kinetic } from '@/components/art/kinetic';
import { DailyFive } from '@/components/habit/daily-five';
import { Bill } from '@/components/home/bill';
import { billData } from '@/components/home/bill-data';
import { Brands, type HomeBrand } from '@/components/home/brands';
import { CaseDrum, type DrumCase } from '@/components/home/case-drum';
import { Fortnight, type FortnightDay } from '@/components/home/fortnight';
import { Goodbye } from '@/components/home/goodbye';
import { Hero } from '@/components/home/hero';
import { CookieSettingsButton } from '@/components/consent/consent-manager';
import { BRIEFS, CATEGORY_PROFILES } from '@/domain/briefs/catalogue';
import { CASES } from '@/domain/cases/catalogue';
import { runCase } from '@/domain/cases/engine';
import { SKILL_LABELS } from '@/domain/cases/types';
import { startingBreakEven } from '@/domain/simulation/d2c';
import { dryRun } from '@/domain/simulation/engine';
import './home.css';

export const metadata: Metadata = {
  title: 'GrowthLab: practise paid ads for profit, not ROAS',
  description: 'Run a 14-day ad campaign for an Indian D2C brand. Free, 18+, and scored on the profit left after cash-on-delivery returns.',
};

const inr = (n: number) => `₹${Math.round(n).toLocaleString('en-IN')}`;

// Every figure below comes from the simulator's own engine, at build time.
const fashion = CATEGORY_PROFILES.FASHION;
const e = fashion.economics;
const returnCost = e.forwardShipping + e.reverseShipping + e.packaging + e.rtoWriteOffShare * e.cogs;

const cases: DrumCase[] = CASES.map(c => ({ slug: c.slug, title: c.title, skill: SKILL_LABELS[c.skill], symptom: c.prompt(runCase(c)) }));

const festive = BRIEFS.find(b => b.slug === 'fashion-festive')!;
const fortnight: FortnightDay[] = dryRun(festive.config).filter(d => d.dayNumber > 0).map(d => ({
  day: d.dayNumber, roas: d.roas, profit: Math.round(d.d2c?.deliveredProfit ?? 0), orders: d.d2c?.orders ?? 0, returned: d.d2c?.rtoOrders ?? 0,
}));

const launch = startingBreakEven(BRIEFS.find(b => b.slug === 'fashion-launch')!.config)!;

const SITUATION: Record<string, string> = { LAUNCH: 'First two weeks', SCALE: 'Double the spend', FESTIVE: 'Diwali fortnight', PROFIT_FIX: 'Good ROAS, no profit' };
const brands: HomeBrand[] = (['FASHION', 'BEAUTY', 'NUTRACEUTICALS'] as const).map(key => ({
  key, name: CATEGORY_PROFILES[key].brand, product: CATEGORY_PROFILES[key].product, price: inr(CATEGORY_PROFILES[key].price),
  briefs: BRIEFS.filter(b => b.category === key).map(b => ({ slug: b.slug, label: SITUATION[b.situation], situation: b.situation })),
}));

export default function HomePage() {
  return (
    <div className="home">
      <a href="#main" className="skip">Skip to content</a>
      <Goodbye />
      <header className="home-nav">
        <Link href="/" className="wordmark">GrowthLab</Link>
        <nav aria-label="Main">
          <a href="#cases-title">Cases</a>
          <Link href="/break-even">Break-even</Link>
          <Link href="/methodology">Sources</Link>
        </nav>
        <Link href="/sign-in" className="nav-in">Sign in</Link>
      </header>
      <main id="main">
        <Hero brand={fashion.brand} price={inr(fashion.price)} returnCost={inr(returnCost)} need={`${launch.trueBreakEvenRoas!.toFixed(2)}×`} />
        <section className="today" aria-labelledby="today-title">
          <Kinetic id="today-title" lines={['Did this ad', 'make money?']} />
          <p>Five a day, the same five for everyone. Throw the card right if it did, left if it did not.</p>
          <DailyFive signedIn={false} />
        </section>
        <Bill brands={billData()} />
        <CaseDrum cases={cases} />
        <Fortnight days={fortnight} brand={fashion.brand} slug={festive.slug} />
        <Brands brands={brands} />
        <section className="trainers" aria-labelledby="trainers-title">
          <div>
            <div>
              <Kinetic id="trainers-title" lines={['Teaching a batch?', 'Send them one link']} />
              <p>You see how many joined, how many runs they finished and how many cases they passed. You never see one learner’s answers.</p>
              <Link href="/sign-up?callbackUrl=/batches" className="btn btn-ink">Set up a batch</Link>
            </div>
            <Art name="batch" sizes="(max-width: 56rem) 92vw, 44vw" />
          </div>
        </section>
      </main>
      <footer className="home-foot">
        <p className="foot-line">Free for everyone 18 and over. Every result is simulated, with fictional brands. No real money, no real ads.</p>
        <nav aria-label="Footer">
          <Link href="/demo">Demo</Link><Link href="/break-even">Break-even planner</Link><Link href="/methodology">Methodology</Link>
          <Link href="/about">About</Link><Link href="/privacy">Privacy</Link><CookieSettingsButton />
        </nav>
        <p className="foot-mark" aria-hidden="true">GrowthLab</p>
      </footer>
    </div>
  );
}
