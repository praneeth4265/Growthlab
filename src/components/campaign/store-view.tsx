'use client';

import type { D2cDayResult } from '@/domain/simulation/types';

interface StoreViewDay {
  dayNumber: number;
  spend: number;
  roas: number;
  purchases: number;
  store: D2cDayResult | null;
}

const inr = (n: number) =>
  `${n < 0 ? '−' : ''}₹${Math.abs(Math.round(n)).toLocaleString('en-IN')}`;

/**
 * What the ads dashboard says next to what the store and couriers say.
 * Shown only for India D2C briefs.
 */
export function StoreView({ days }: { days: StoreViewDay[] }) {
  const withStore = days.filter(d => d.store);
  if (withStore.length === 0) return null;

  const today = withStore[withStore.length - 1];
  const s = today.store!;
  const totals = withStore.reduce(
    (acc, d) => ({
      spend: acc.spend + d.spend,
      reported: acc.reported + d.purchases,
      orders: acc.orders + d.store!.orders,
      delivered: acc.delivered + d.store!.deliveredOrders,
      profit: acc.profit + d.store!.deliveredProfit,
    }),
    { spend: 0, reported: 0, orders: 0, delivered: 0, profit: 0 },
  );

  const rows: Array<{ label: string; platform: string; store: string }> = [
    { label: 'Purchases / orders (today)', platform: String(today.purchases), store: `${s.orders} placed · ${s.deliveredOrders} delivered` },
    { label: 'COD share · RTO (today)', platform: '—', store: `${Math.round(s.codShare * 100)}% COD · ${s.rtoOrders} returned` },
    { label: 'Result (today)', platform: `ROAS ${today.roas.toFixed(2)}×`, store: `Profit after ads ${inr(s.deliveredProfit)}` },
    { label: 'Result (so far)', platform: `${totals.reported} purchases`, store: `${totals.delivered} delivered · profit ${inr(totals.profit)}` },
  ];

  return (
    <section aria-labelledby="store-view-title" className="rounded-2xl bg-surface-1 border border-border-subtle p-5 space-y-3">
      <div className="flex flex-wrap items-baseline justify-between gap-2">
        <h2 id="store-view-title" className="text-sm font-bold text-text-primary">Ads dashboard vs your store</h2>
        <span className="text-[10px] uppercase tracking-wider text-text-tertiary">Modelled · seeded from public benchmarks</span>
      </div>
      <table className="w-full text-xs">
        <thead>
          <tr className="text-text-tertiary text-left">
            <th className="py-1 font-medium" scope="col"><span className="sr-only">Metric</span></th>
            <th className="py-1 font-medium" scope="col">Ads dashboard</th>
            <th className="py-1 font-medium" scope="col">Store & couriers</th>
          </tr>
        </thead>
        <tbody>
          {rows.map(r => (
            <tr key={r.label} className="border-t border-border-subtle">
              <th scope="row" className="py-2 pr-2 text-left font-medium text-text-secondary">{r.label}</th>
              <td className="py-2 pr-2 font-mono text-text-primary">{r.platform}</td>
              <td className="py-2 font-mono text-text-primary">{r.store}</td>
            </tr>
          ))}
        </tbody>
      </table>
      <p className="text-xs text-text-tertiary">
        Platforms count every placed order, including cash-on-delivery orders that come back. Your score uses delivered-order profit.
      </p>
    </section>
  );
}
