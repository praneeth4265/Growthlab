import type { StartingBreakEven } from '@/domain/simulation/d2c';
import '@/components/run/run.css';

const inr = (n: number) => `₹${Math.round(n).toLocaleString('en-IN')}`;
const x = (n: number | null) => (n === null ? 'None' : `${n.toFixed(2)}×`);

/** What ROAS really breaks even for this brand, next to what the usual shortcut says. */
export function BreakEven({ breakEven: b }: { breakEven: StartingBreakEven }) {
  return (
    <div className="even">
      <div><strong>{x(b.trueBreakEvenRoas)}</strong><p>{b.trueBreakEvenRoas === null ? 'No ROAS breaks even: each order loses money before ads.' : 'is the ROAS this brand needs to break even'}</p></div>
      <div><strong>{x(b.naiveBreakEvenRoas)}</strong><p>is what the usual shortcut says, before returns and GST</p></div>
      <p>
        An order sells for {inr(b.price)}. {Math.round(b.codShare * 100)}% pay cash on delivery and about {Math.round(b.blendedRtoRate * 100)}% come back,
        so {b.contributionPerOrder >= 0 ? `${inr(b.contributionPerOrder)} is left to pay for the ads that won it` : `each order loses ${inr(Math.abs(b.contributionPerOrder))} before ads`}.
      </p>
    </div>
  );
}
