'use client';

import Link from 'next/link';
import { useState } from 'react';
import { Kinetic } from '@/components/art/kinetic';

export interface FortnightDay { day: number; roas: number; profit: number; orders: number; returned: number }
const inr = (n: number) => `${n < 0 ? '−' : ''}₹${Math.abs(Math.round(n)).toLocaleString('en-IN')}`;

/** A real, seeded 14-day run where nobody touches the campaign. */
export function Fortnight({ days, brand, slug }: { days: FortnightDay[]; brand: string; slug: string }) {
  const total = days.reduce((a, d) => a + d.profit, 0);
  const worst = Math.max(...days.map(d => Math.abs(d.profit)));
  const [at, setAt] = useState(days.length - 1);
  const d = days[at];
  return (
    <section className="fortnight" aria-labelledby="fortnight-title">
      <div className="fortnight-head">
        <Kinetic id="fortnight-title" lines={['Leave the ads', 'alone and lose', inr(Math.abs(total))]} />
        <p>{brand} in the Diwali fortnight, with nobody at the wheel. You get one decision a day. Beat this.</p>
        <Link href={`/play/${slug}`} className="btn btn-label">Run this fortnight</Link>
      </div>
      <div className="fortnight-now" aria-live="polite">
        <p><span>Day {d.day}, the ads dashboard</span><strong>{d.roas.toFixed(2)}× ROAS</strong></p>
        <p><span>What the brand kept</span><strong>{inr(d.profit)}</strong></p>
        <p><span>Orders sent and returned</span><strong>{d.orders} and {d.returned}</strong></p>
      </div>
      <div className="days" role="group" aria-label="Pick a day">
        {days.map((x, i) => (
          <button key={x.day} type="button" aria-pressed={i === at} aria-label={`Day ${x.day}: ${inr(x.profit)}`}
            onPointerEnter={() => setAt(i)} onFocus={() => setAt(i)} onClick={() => setAt(i)}
            data-loss={x.profit < 0} style={{ '--h': Math.abs(x.profit) / worst } as React.CSSProperties}>
            <i /><span>{x.day}</span>
          </button>
        ))}
      </div>
    </section>
  );
}
