import type { Metadata } from 'next';
import Link from 'next/link';
import { PublicHeader } from '@/components/shared/public-header';
import { ENGINE_VERSION, CPM_DAILY_SIGMA } from '@/domain/simulation/constants';
import {
  CAPI_ATTRIBUTION_FACTOR,
  TIER_CPM_MULTIPLIER,
  TIER_RTO_MULTIPLIER,
} from '@/domain/simulation/d2c';
import {
  LEARNING_CPM_MULTIPLIER,
  LEARNING_CVR_MULTIPLIER,
  LEARNING_EXIT_EVENTS,
  LEARNING_WINDOW_DAYS,
  MATERIAL_BUDGET_CHANGE_PERCENT,
} from '@/domain/simulation/learning';

export const metadata: Metadata = {
  title: 'Methodology and sources | GrowthLab',
  description: 'How the simulator models Indian D2C paid social: every constant, its source, date, quality grade and confidence.',
};

type Grade = 'A' | 'B' | 'C' | 'D' | 'Estimate';
interface Row {
  metric: string;
  value: string;
  sources: Array<{ label: string; href: string }>;
  date: string;
  grade: Grade;
  confidence: 'High' | 'Medium' | 'Low';
}

const pct = (n: number) => `${Math.round(n * 1000) / 10}%`;

const ROWS: Row[] = [
  {
    metric: 'Meta CPM (observed, all briefs)',
    value: '₹130 (range ₹60–300)',
    sources: [
      { label: 'Koro', href: 'https://getkoro.app/blog/facebook-ad-statistics-for-indian-d2c-brands-e-commerce-sellers-2026' },
      { label: 'OwlClaw', href: 'https://owlclaw.com/benchmarks/meta-ads-benchmarks-india' },
      { label: 'Superads', href: 'https://www.superads.ai/facebook-ads-costs/cpm-cost-per-mille/india' },
    ],
    date: '2025–2026',
    grade: 'C',
    confidence: 'Low',
  },
  {
    metric: 'Link click-through rate',
    value: '1.2–1.3%',
    sources: [
      { label: 'OwlClaw', href: 'https://owlclaw.com/benchmarks/meta-ads-benchmarks-india' },
      { label: 'WordStream 2026 (global)', href: 'https://www.wordstream.com/blog/facebook-ads-benchmarks-2026' },
    ],
    date: '2025–2026',
    grade: 'C',
    confidence: 'Low',
  },
  {
    metric: 'Purchase conversion rate',
    value: 'Fashion 1.8%, beauty 2.9%, nutraceuticals 2.3% (estimate)',
    sources: [{ label: 'ClickPost', href: 'https://www.clickpost.ai/blog/cart-abandonment-rate-india' }],
    date: '2025–2026',
    grade: 'C',
    confidence: 'Low',
  },
  {
    metric: 'Share of orders paid cash on delivery',
    value: 'Fashion 40%, beauty 52%, nutraceuticals 48% (estimate)',
    sources: [{ label: 'ClickPost Festive Report 2026', href: 'https://www.clickpost.ai/clickpost-great-indian-festive-report-2026' }],
    date: '2026',
    grade: 'C',
    confidence: 'Low',
  },
  {
    metric: 'COD orders returned (RTO)',
    value: '22% blended at the default city mix (range 15–38%)',
    sources: [
      { label: 'ClickPost RTO statistics', href: 'https://www.clickpost.ai/blog/ecommerce-rto-statistics-india' },
      { label: 'Meesho RHP via ClickPost', href: 'https://www.clickpost.ai/blog/cash-on-delivery-statistics-india' },
    ],
    date: 'Nov 2026',
    grade: 'C',
    confidence: 'Medium',
  },
  {
    metric: 'Prepaid orders returned',
    value: '3%',
    sources: [{ label: 'ClickPost RTO statistics', href: 'https://www.clickpost.ai/blog/ecommerce-rto-statistics-india' }],
    date: 'Nov 2026',
    grade: 'C',
    confidence: 'Medium',
  },
  {
    metric: 'Returns by city tier (multiplier vs metro)',
    value: `Metro ${TIER_RTO_MULTIPLIER.METRO}, Tier 1 ${TIER_RTO_MULTIPLIER.TIER_1}, Tier 2 ${TIER_RTO_MULTIPLIER.TIER_2}, Tier 3 ${TIER_RTO_MULTIPLIER.TIER_3}`,
    sources: [{ label: 'ClickPost RTO statistics', href: 'https://www.clickpost.ai/blog/ecommerce-rto-statistics-india' }],
    date: 'Nov 2026',
    grade: 'C',
    confidence: 'Medium',
  },
  {
    metric: 'Extra cost of a returned order',
    value: 'About ₹180: packaging, written-off stock and return shipping (the lost sale is counted separately)',
    sources: [
      { label: 'ClickPost RTO statistics', href: 'https://www.clickpost.ai/blog/ecommerce-rto-statistics-india' },
      { label: 'ClickPost shipping costs', href: 'https://www.clickpost.ai/blog/ecommerce-shipping-cost-statistics-india' },
    ],
    date: 'Nov 2026',
    grade: 'C',
    confidence: 'Low',
  },
  {
    metric: 'GST',
    value: 'Slabs 0/5/18/40% (GST 2.0). Apparel ≤ ₹2,500: 5%. Skincare and make-up: 18%. Nutraceuticals: 5%',
    sources: [
      { label: 'GST Council', href: 'https://gstcouncil.gov.in/sites/default/files/2025-09/press_release_press_information_bureau.pdf' },
      { label: 'TaxGuru', href: 'https://taxguru.in/?p=1102342' },
      { label: 'NutraIngredients', href: 'https://www.nutraingredients.com/Article/2025/09/10/india-cuts-gst-for-nutraceuticals-to-5/' },
    ],
    date: 'Sep 2025–Nov 2026',
    grade: 'A',
    confidence: 'Medium',
  },
  {
    metric: 'Payment gateway fee',
    value: '2% plus 18% GST on the fee, prepaid orders only',
    sources: [{ label: 'Razorpay pricing', href: 'https://razorpay.com/pricing/' }],
    date: 'checked Dec 2026',
    grade: 'A',
    confidence: 'High',
  },
  {
    metric: 'COD fee',
    value: '₹35 per delivered COD order',
    sources: [
      { label: 'ClickPost shipping costs', href: 'https://www.clickpost.ai/blog/ecommerce-shipping-cost-statistics-india' },
      { label: 'Shiprocket', href: 'https://www.shiprocket.in/blog/compare-courier-delivery-shipping-charges-india' },
    ],
    date: 'Nov 2026',
    grade: 'C',
    confidence: 'Medium',
  },
  {
    metric: 'Forward shipping (0.5 kg)',
    value: '₹55–60',
    sources: [
      { label: 'ClickPost shipping costs', href: 'https://www.clickpost.ai/blog/ecommerce-shipping-cost-statistics-india' },
      { label: 'Shiprocket pricing', href: 'https://shiprocket.in/pricing/' },
    ],
    date: 'Nov 2026',
    grade: 'C',
    confidence: 'Medium',
  },
  {
    metric: 'Learning phase exit',
    value: `About ${LEARNING_EXIT_EVENTS} optimisation events within ${LEARNING_WINDOW_DAYS} days`,
    sources: [{ label: 'Meta: about the learning phase (via Jon Loomer)', href: 'https://www.jonloomer.com/learning-phase/' }],
    date: 'current',
    grade: 'A',
    confidence: 'High',
  },
  {
    metric: 'What restarts learning',
    value: `New creative, audience or city targeting, optimisation event, or a budget change above ${MATERIAL_BUDGET_CHANGE_PERCENT}% (the ${MATERIAL_BUDGET_CHANGE_PERCENT}% line is a practitioner heuristic, not a Meta rule)`,
    sources: [
      { label: 'Meta: last significant edit', href: 'https://www.facebook.com/business/help/942374239243867' },
      { label: 'WordStream', href: 'https://wordstream.com/blog/facebook-learning-phase' },
    ],
    date: 'current',
    grade: 'C',
    confidence: 'Medium',
  },
  {
    metric: 'Learning-phase penalties',
    value: `CPM ×${LEARNING_CPM_MULTIPLIER.LEARNING} and conversion ×${LEARNING_CVR_MULTIPLIER.LEARNING} while learning; ×${LEARNING_CPM_MULTIPLIER.LEARNING_LIMITED} / ×${LEARNING_CVR_MULTIPLIER.LEARNING_LIMITED} when Learning Limited`,
    sources: [],
    date: '—',
    grade: 'Estimate',
    confidence: 'Low',
  },
  {
    metric: 'Purchases the platform reports',
    value: `80% of real orders before the Conversions API, ${pct(CAPI_ATTRIBUTION_FACTOR)} after (a teaching device)`,
    sources: [{ label: 'Meta: Conversions API best practices (concept)', href: 'https://developers.facebook.com/docs/marketing-api/conversions-api/best-practices/' }],
    date: 'current',
    grade: 'Estimate',
    confidence: 'Low',
  },
  {
    metric: 'Day-to-day CPM variation',
    value: `Log-normal spread σ = ${CPM_DAILY_SIGMA} (about ±12% on a typical day)`,
    sources: [],
    date: '—',
    grade: 'Estimate',
    confidence: 'Low',
  },
  {
    metric: 'CPM by city tier (vs Tier 1)',
    value: `Metro ×${TIER_CPM_MULTIPLIER.METRO}, Tier 2 ×${TIER_CPM_MULTIPLIER.TIER_2}, Tier 3 ×${TIER_CPM_MULTIPLIER.TIER_3}`,
    sources: [],
    date: '—',
    grade: 'Estimate',
    confidence: 'Low',
  },
];

const GRADE_TEXT: Record<Grade, string> = {
  A: 'official source (platform, regulator, pricing page)',
  B: 'independent analysis',
  C: 'vendor or agency data',
  D: 'anecdote',
  Estimate: 'our assumption, no source',
};

export default function MethodologyPage() {
  return (
    <div className="min-h-screen bg-surface-0 text-text-primary">
      <PublicHeader />
      <main className="max-w-5xl mx-auto px-4 sm:px-6 py-8 space-y-8">
        <div>
          <h1 className="text-2xl sm:text-3xl font-extrabold">How the model works, and where every number comes from</h1>
          <p className="text-sm text-text-secondary mt-2 max-w-3xl">
            Every result in this simulator is modelled. It is seeded from public benchmarks where they exist and from labelled estimates where they do not.
            Engine version {ENGINE_VERSION}.
          </p>
        </div>

        <section className="rounded-2xl border border-warning/30 bg-warning/5 p-6 space-y-2 text-sm text-text-secondary">
          <h2 className="text-base font-bold text-text-primary">What this is not</h2>
          <ul className="list-disc pl-5 space-y-1">
            <li>Not a forecast of your real ad results, and not a copy of any ad platform’s auction.</li>
            <li>Not affiliated with, or endorsed by, any ad platform, marketplace or e-commerce software company.</li>
            <li>Not a certification. Finishing runs and cases gives you a completion record, nothing more.</li>
            <li>No AI grades your work. Scores come from fixed, published rules.</li>
          </ul>
        </section>

        <section className="space-y-3 text-sm text-text-secondary">
          <h2 className="text-lg font-bold text-text-primary">One simulated day</h2>
          <ol className="list-decimal pl-5 space-y-1">
            <li>Your decision from yesterday is applied. Big changes restart the learning phase.</li>
            <li>Market events (a competitor sale, the festive season, courier delays) adjust costs and demand while they last.</li>
            <li>CPM is set from competition, season, learning status and city mix, then varies day to day.</li>
            <li>Impressions follow from spend. Clicks and orders are drawn from those impressions using the modelled click and conversion rates, so small numbers move around like real ones.</li>
            <li>Orders split into cash on delivery and prepaid; some are returned depending on payment type and city tier.</li>
            <li>The ad platform reports only part of the real orders; the Conversions API raises that share.</li>
            <li>Delivered orders are turned into profit after GST, product cost, packaging, shipping both ways, the COD fee and payment fees. Your score uses this profit, not platform ROAS.</li>
          </ol>
          <p>
            The same campaign seed always produces the same run, so a replay of a brief is a fair comparison. The break-even maths is shown step by step in the{' '}
            <Link href="/break-even" className="underline">planner</Link>.
          </p>
        </section>

        <section className="space-y-3">
          <h2 className="text-lg font-bold text-text-primary">Constants and sources</h2>
          <p className="text-xs text-text-secondary">
            Grades: {(Object.keys(GRADE_TEXT) as Grade[]).map((g, i) => <span key={g}>{i > 0 ? '; ' : ''}<strong>{g}</strong> = {GRADE_TEXT[g]}</span>)}.
            Sources were checked in December 2026.
          </p>
          <div className="overflow-x-auto rounded-2xl border border-border-subtle">
            <table className="w-full text-xs">
              <thead className="bg-surface-2 text-left text-text-secondary">
                <tr>
                  <th scope="col" className="p-3">Input</th>
                  <th scope="col" className="p-3">Value used</th>
                  <th scope="col" className="p-3">Source</th>
                  <th scope="col" className="p-3">Date</th>
                  <th scope="col" className="p-3">Grade</th>
                  <th scope="col" className="p-3">Confidence</th>
                </tr>
              </thead>
              <tbody>
                {ROWS.map(r => (
                  <tr key={r.metric} className="border-t border-border-subtle align-top">
                    <th scope="row" className="p-3 text-left font-semibold text-text-primary">{r.metric}</th>
                    <td className="p-3 text-text-secondary">{r.value}</td>
                    <td className="p-3">
                      {r.sources.length === 0 ? <span className="text-text-tertiary">—</span> : r.sources.map((s, i) => (
                        <span key={s.href}>{i > 0 ? ', ' : ''}<a href={s.href} className="underline text-brand-400" rel="noopener noreferrer" target="_blank">{s.label}</a></span>
                      ))}
                    </td>
                    <td className="p-3 text-text-secondary whitespace-nowrap">{r.date}</td>
                    <td className="p-3 text-text-secondary">{r.grade}</td>
                    <td className="p-3 text-text-secondary">{r.confidence}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>

        <section className="space-y-2 text-sm text-text-secondary">
          <h2 className="text-lg font-bold text-text-primary">How the model is checked</h2>
          <ul className="list-disc pl-5 space-y-1">
            <li>Funnel invariants on every simulated day: clicks never exceed impressions, orders never exceed clicks, spend never exceeds budget.</li>
            <li>Over hundreds of seeds, simulated profit per order matches the break-even maths within 1%, and average click and conversion rates land within 3–5% of the model.</li>
            <li>Every diagnosis case runs a check that its data really shows the hidden cause.</li>
            <li>Calibration: doing nothing loses money on every brief, while a sensible plan earns a profit.</li>
            <li>Saved reference runs fail the tests if any engine number changes without review.</li>
          </ul>
        </section>
      </main>
    </div>
  );
}
