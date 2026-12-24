'use client';

import Link from 'next/link';
import { useSearchParams } from 'next/navigation';
import { useMemo, useRef, useState } from 'react';
import { Art } from '@/components/art/art';
import {
  ECONOMICS_ASSUMPTIONS, GST_SLABS, PLANNER_PRESETS, computeUnitEconomics, decodePlannerState, encodePlannerState,
  type PlannerPresetKey, type PlannerState,
} from '@/domain/economics';
import { track } from '@/lib/tracking/client';
import '@/components/run/run.css';
import './planner.css';

const inr = (n: number) => `${n < 0 ? '−' : ''}₹${Math.abs(Math.round(n)).toLocaleString('en-IN')}`;
const pct = (n: number) => `${Math.round(n * 1000) / 10}%`;
const ART: Record<string, string> = { FASHION: 'fashion-launch', BEAUTY: 'beauty-launch' };

type NumberField = Exclude<keyof PlannerState, 'gstOnGatewayFee' | 'gstRate'>;
interface Spec { field: NumberField; label: string; percent?: boolean; step?: number }

/** The four that move the answer most get a slider. */
const SLIDERS: Array<Spec & { max: number }> = [
  { field: 'codShare', label: 'Orders paid in cash on delivery', percent: true, max: 100 },
  { field: 'codRtoRate', label: 'Cash orders that come back', percent: true, max: 50 },
];
const MAIN: Spec[] = [
  { field: 'price', label: 'Price with GST (₹)' }, { field: 'cogs', label: 'What the product costs you (₹)' },
  { field: 'currentRoas', label: 'Your ROAS now (×)', step: 0.1 }, { field: 'monthlyDeliveredTarget', label: 'Orders you want delivered a month' },
];
const REST: Spec[] = [
  { field: 'packaging', label: 'Packaging (₹)' }, { field: 'forwardShipping', label: 'Sending one parcel (₹)' }, { field: 'reverseShipping', label: 'Bringing one back (₹)' },
  { field: 'codFee', label: 'Courier’s cash fee (₹)' }, { field: 'rtoWriteOffShare', label: 'Returned stock you cannot resell (%)', percent: true },
  { field: 'prepaidRtoRate', label: 'Prepaid orders that come back (%)', percent: true, step: 0.5 }, { field: 'gatewayFeeRate', label: 'Payment gateway fee (%)', percent: true, step: 0.1 },
];

export function PlannerClient() {
  const params = useSearchParams();
  const [state, setState] = useState<PlannerState>(() => decodePlannerState(params, PLANNER_PRESETS.FASHION.state));
  const [preset, setPreset] = useState<PlannerPresetKey>('FASHION');
  const [copied, setCopied] = useState(false);
  const tracked = useRef(false);

  const update = (next: PlannerState) => {
    // Count one use per visit, on the first change.
    if (!tracked.current) { tracked.current = true; track('planner_calculated', { planner_type: 'break_even_roas' }); }
    setState(next);
    setCopied(false);
    // Keep the URL in step so the plan can be shared. Numbers only, no personal data.
    window.history.replaceState(null, '', `?${encodePlannerState(next)}`);
  };
  const set = (s: Spec, raw: string) => { const n = Number(raw); if (Number.isFinite(n)) update({ ...state, [s.field]: s.percent ? n / 100 : n }); };
  const result = useMemo(() => { try { return computeUnitEconomics(state); } catch { return null; } }, [state]);

  const input = (s: Spec) => (
    <label key={s.field}>{s.label}
      <input type="number" inputMode="decimal" min={0} step={s.step ?? 1} value={s.percent ? Math.round(state[s.field] * 1000) / 10 : state[s.field]} onChange={e => set(s, e.target.value)} />
    </label>
  );

  // Where one order's price goes, on average. GST is only owed on orders that stay delivered.
  const b = result?.breakdown;
  const P = state.price;
  const parts = result && b ? [
    ['returns', 'Orders that come back', P * result.blendedRtoRate + b.returnLosses + b.reverseShipping],
    ['gst', 'GST', P * result.deliveryRate - b.deliveredRevenue],
    ['goods', 'Product and box', b.deliveredGoodsAndPackaging],
    ['fees', 'Shipping and fees', b.forwardShipping + b.codFees + b.gatewayFees],
    ['left', 'Left for ads', Math.max(result.contributionPerShippedOrder, 0)],
  ] as const : [];
  const total = parts.reduce((n, [, , v]) => n + v, 0) || 1;
  const now = result?.atCurrentRoas;

  return (
    <div className="plan">
      <header className="plan-top">
        <div aria-live="polite">
          <h1>The ROAS you really need</h1>
          {result
            ? <p className="plan-need"><strong>{result.trueBreakEvenRoas === null ? 'None' : `${result.trueBreakEvenRoas.toFixed(2)}×`}</strong><span>{result.trueBreakEvenRoas === null ? 'Each order loses money before any ads, so no ROAS breaks even.' : <>to break even. The usual shortcut says {result.naiveBreakEvenRoas === null ? 'there is no answer' : `${result.naiveBreakEvenRoas.toFixed(2)}×`}.</>}</span></p>
            : <p role="alert">Check your numbers: the price must be above zero, and percentages between 0 and 100.</p>}
        </div>
        <div className="plan-presets" role="group" aria-label="Start from a brand">
          {(Object.keys(PLANNER_PRESETS) as PlannerPresetKey[]).map(k => (
            <button key={k} type="button" aria-pressed={preset === k} onClick={() => { setPreset(k); update({ ...PLANNER_PRESETS[k].state }); }}><Art name={ART[k] ?? 'nutra-launch'} sizes="10rem" /><b>{PLANNER_PRESETS[k].label}</b></button>
          ))}
        </div>
      </header>

      <div className="plan-body">
        {result && (
          <section aria-labelledby="where-title">
            <h2 id="where-title">Where {inr(P)} goes</h2>
            <div className="plan-bar" role="img" aria-label={parts.map(([, l, v]) => `${l} ${inr(v)}`).join(', ')}>{parts.map(([k, , v]) => <span key={k} data-part={k} style={{ '--share': v / total } as React.CSSProperties} />)}</div>
            <dl className="plan-key">{parts.map(([k, l, v]) => <div key={k} data-part={k}><dt>{l}</dt><dd>{inr(k === 'left' ? result.contributionPerShippedOrder : v)}</dd></div>)}</dl>
          </section>
        )}

        <section className="plan-inputs" aria-labelledby="yours-title">
          <h2 id="yours-title">Put in yours</h2>
          {SLIDERS.map(s => (
            <label key={s.field} className="plan-slide"><span>{s.label}<output>{pct(state[s.field])}</output></span>
              <input type="range" aria-label={s.label} min={0} max={s.max} step={1} value={Math.round(state[s.field] * 100)} onChange={e => set(s, e.target.value)} style={{ '--fill': `${(state[s.field] * 10000) / s.max}%` } as React.CSSProperties} />
            </label>
          ))}
          <div className="plan-grid">{MAIN.map(input)}</div>
          <details>
            <summary>Shipping, fees and GST</summary>
            <div className="plan-grid">
              <label>GST rate
                <select value={state.gstRate} onChange={e => update({ ...state, gstRate: Number(e.target.value) as PlannerState['gstRate'] })}>{GST_SLABS.map(g => <option key={g} value={g}>{g * 100}%</option>)}</select>
              </label>
              {REST.map(input)}
              <label className="plan-check"><input type="checkbox" checked={state.gstOnGatewayFee} onChange={e => update({ ...state, gstOnGatewayFee: e.target.checked })} /> Add 18% GST on the gateway fee</label>
            </div>
          </details>
        </section>

        {result && (
          <section className="plan-out" aria-live="polite">
            <dl>
              <div data-loss={Boolean(now && now.profitPerOrder < 0)}><dt>Each order at {state.currentRoas}×</dt><dd>{now ? inr(now.profitPerOrder) : 'No ROAS given'}</dd></div>
              <div><dt>Most you can pay for a purchase</dt><dd>{inr(result.maxCpaPerPurchase)}</dd></div>
              {result.plan && <div><dt>Orders to send for {state.monthlyDeliveredTarget.toLocaleString('en-IN')} delivered</dt><dd>{Math.ceil(result.plan.shippedOrdersNeeded).toLocaleString('en-IN')}</dd></div>}
              {result.plan?.monthlySpendAtCurrentRoas !== undefined && <div><dt>Ad spend a month at {state.currentRoas}×</dt><dd>{inr(result.plan.monthlySpendAtCurrentRoas)}</dd></div>}
              {result.plan && <div><dt>Most you can spend a month</dt><dd>{inr(result.plan.breakEvenSpendCap)}</dd></div>}
              <div><dt>Orders that come back</dt><dd>{pct(result.blendedRtoRate)}</dd></div>
            </dl>
            <div className="brief-go">
              <Link href="/scenarios" className="btn btn-ink">Practise on a brand</Link>
              <button type="button" className="btn btn-line" onClick={() => void navigator.clipboard.writeText(window.location.href).then(() => setCopied(true)).catch(() => setCopied(false))}>{copied ? 'Link copied' : 'Copy a link to this'}</button>
            </div>
          </section>
        )}

        <details className="plan-how">
          <summary>How it is worked out</summary>
          <pre>{`R  = P / (1 + GST)            revenue per delivered order
r  = c·r_COD + (1 − c)·r_prepaid   blended returns
CM = d·R − d·(C + K) − r·(K + w·C) − S_fwd − r·S_ret
     − COD fee·c·(1 − r_COD) − gateway·P·(1 − c)
True break-even ROAS  = P / CM
Shortcut break-even   = P / (P − C − K − S_fwd − gateway·P)`}</pre>
          <ul>{ECONOMICS_ASSUMPTIONS.map(a => <li key={a}>{a}</li>)}</ul>
        </details>
        <p className="run-note">What you type stays on this page, unless you share the link. Starting numbers are modelled, seeded from public benchmarks. <Link href="/methodology">See the sources</Link></p>
      </div>
    </div>
  );
}
