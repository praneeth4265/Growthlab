import type { StartingBreakEven } from '@/domain/simulation/d2c';

const inr = (n: number) => `₹${Math.round(n).toLocaleString('en-IN')}`;

/** The first thing a learner sees on a brief: what ROAS actually breaks even, and what a naive calculation says. */
export function BreakEvenCard({ breakEven }: { breakEven: StartingBreakEven }) {
  const { trueBreakEvenRoas, naiveBreakEvenRoas, contributionPerOrder, blendedRtoRate, codShare, price } = breakEven;
  return (
    <section aria-labelledby="break-even-title" className="rounded-2xl border border-brand-500/30 bg-brand-500/5 p-6 space-y-4">
      <div className="flex flex-wrap items-baseline justify-between gap-2">
        <h2 id="break-even-title" className="text-base font-bold text-text-primary">Break-even ROAS for this brand</h2>
        <span className="text-[10px] uppercase tracking-wider text-text-tertiary">Modelled · seeded from public benchmarks</span>
      </div>
      <div className="grid grid-cols-2 gap-4">
        <div className="rounded-xl bg-surface-1 border border-border-subtle p-4">
          <p className="text-xs text-text-secondary">True break-even</p>
          <p className="text-3xl font-extrabold text-brand-400 font-mono">
            {trueBreakEvenRoas !== null ? `${trueBreakEvenRoas.toFixed(2)}×` : 'Not profitable'}
          </p>
          <p className="text-xs text-text-tertiary mt-1">After GST, COD, returns, shipping and fees</p>
        </div>
        <div className="rounded-xl bg-surface-1 border border-border-subtle p-4">
          <p className="text-xs text-text-secondary">Naive break-even</p>
          <p className="text-3xl font-extrabold text-text-primary font-mono">
            {naiveBreakEvenRoas !== null ? `${naiveBreakEvenRoas.toFixed(2)}×` : '—'}
          </p>
          <p className="text-xs text-text-tertiary mt-1">Price minus product, packaging, shipping and gateway fee</p>
        </div>
      </div>
      <p className="text-sm text-text-secondary leading-relaxed">
        Each order sells for {inr(price)}. With {Math.round(codShare * 100)}% cash on delivery and about{' '}
        {Math.round(blendedRtoRate * 100)}% of orders returned, a placed order earns {inr(contributionPerOrder)} before ads.
        That is the most you can pay per purchase and still break even.
      </p>
    </section>
  );
}
