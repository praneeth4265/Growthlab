'use client';

import { useMemo, useRef, useState } from 'react';
import { track } from '@/lib/tracking/client';
import { useSearchParams } from 'next/navigation';
import Link from 'next/link';
import { Link2 } from 'lucide-react';
import {
  ECONOMICS_ASSUMPTIONS,
  GST_SLABS,
  PLANNER_PRESETS,
  computeUnitEconomics,
  decodePlannerState,
  encodePlannerState,
  type PlannerPresetKey,
  type PlannerState,
} from '@/domain/economics';

const inr = (n: number) => `${n < 0 ? '−' : ''}₹${Math.abs(Math.round(n)).toLocaleString('en-IN')}`;
const pct = (n: number) => `${Math.round(n * 1000) / 10}%`;

type NumberField = Exclude<keyof PlannerState, 'gstOnGatewayFee' | 'gstRate'>;

interface FieldSpec {
  field: NumberField;
  label: string;
  /** Rates are edited as percentages. */
  percent?: boolean;
  step?: number;
}

const GROUPS: Array<{ title: string; fields: FieldSpec[] }> = [
  {
    title: 'Product',
    fields: [
      { field: 'price', label: 'Selling price incl. GST (₹)' },
      { field: 'cogs', label: 'Product cost per unit (₹)' },
    ],
  },
  {
    title: 'Fulfilment',
    fields: [
      { field: 'packaging', label: 'Packaging per order (₹)' },
      { field: 'forwardShipping', label: 'Forward shipping per order (₹)' },
      { field: 'reverseShipping', label: 'Return shipping per RTO (₹)' },
      { field: 'codFee', label: 'COD fee per delivered COD order (₹)' },
      { field: 'rtoWriteOffShare', label: 'Returned stock written off (%)', percent: true },
    ],
  },
  {
    title: 'Order mix',
    fields: [
      { field: 'codShare', label: 'Orders paid cash on delivery (%)', percent: true },
      { field: 'prepaidRtoRate', label: 'Prepaid RTO rate (%)', percent: true, step: 0.5 },
    ],
  },
  {
    title: 'Ads',
    fields: [
      { field: 'gatewayFeeRate', label: 'Payment gateway fee (%)', percent: true, step: 0.1 },
      { field: 'currentRoas', label: 'Your current ROAS (×)', step: 0.1 },
      { field: 'monthlyDeliveredTarget', label: 'Delivered orders you want a month' },
    ],
  },
];

export function PlannerClient() {
  const searchParams = useSearchParams();
  const [state, setState] = useState<PlannerState>(() => decodePlannerState(searchParams, PLANNER_PRESETS.FASHION.state));
  const [copied, setCopied] = useState(false);

  const tracked = useRef(false);

  const update = (next: PlannerState) => {
    // Count one use per visit, on the first change.
    if (!tracked.current) {
      tracked.current = true;
      track('planner_calculated', { planner_type: 'break_even_roas' });
    }
    setState(next);
    setCopied(false);
    // Keep the URL in step so the plan can be shared. Numbers only, no personal data.
    window.history.replaceState(null, '', `?${encodePlannerState(next)}`);
  };

  const result = useMemo(() => {
    try {
      return computeUnitEconomics(state);
    } catch {
      return null;
    }
  }, [state]);

  const setNumber = (field: NumberField, raw: string, percent?: boolean) => {
    const n = Number(raw);
    if (!Number.isFinite(n)) return;
    update({ ...state, [field]: percent ? n / 100 : n });
  };

  const copyLink = async () => {
    try {
      await navigator.clipboard.writeText(window.location.href);
      setCopied(true);
    } catch {
      setCopied(false);
    }
  };

  return (
    <div className="grid grid-cols-1 lg:grid-cols-5 gap-6">
      <section aria-labelledby="inputs-title" className="lg:col-span-3 space-y-5">
        <h2 id="inputs-title" className="sr-only">Your numbers</h2>

        <div className="flex flex-wrap items-center gap-2">
          <span className="text-xs text-text-secondary">Start from:</span>
          {(Object.keys(PLANNER_PRESETS) as PlannerPresetKey[]).map(key => (
            <button
              key={key}
              type="button"
              onClick={() => update({ ...PLANNER_PRESETS[key].state })}
              className="rounded-lg bg-surface-2 border border-border-subtle px-3 py-1.5 text-xs font-semibold text-text-primary hover:border-brand-500/50"
            >
              {PLANNER_PRESETS[key].label}
            </button>
          ))}
        </div>

        <div className="rounded-2xl bg-surface-1 border border-border-subtle p-5 space-y-2">
          <label htmlFor="cod-rto" className="flex items-center justify-between text-sm font-semibold text-text-primary">
            <span>COD orders returned (RTO)</span>
            <span className="font-mono text-brand-400">{pct(state.codRtoRate)}</span>
          </label>
          <input
            id="cod-rto"
            type="range"
            min={0}
            max={50}
            step={1}
            value={Math.round(state.codRtoRate * 100)}
            onChange={e => setNumber('codRtoRate', e.target.value, true)}
            className="w-full accent-brand-500"
          />
          <p className="text-xs text-text-tertiary">Indian D2C brands commonly see about 15–38% of COD orders returned; 22% is our default (modelled).</p>
        </div>

        {GROUPS.map(group => (
          <fieldset key={group.title} className="rounded-2xl bg-surface-1 border border-border-subtle p-5">
            <legend className="px-1 text-sm font-bold text-text-primary">{group.title}</legend>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 mt-2">
              {group.title === 'Product' && (
                <label className="text-xs text-text-secondary">
                  GST rate
                  <select
                    value={state.gstRate}
                    onChange={e => update({ ...state, gstRate: Number(e.target.value) as PlannerState['gstRate'] })}
                    className="mt-1 w-full rounded-lg bg-surface-2 border border-border-subtle px-3 py-2 text-sm text-text-primary"
                  >
                    {GST_SLABS.map(g => <option key={g} value={g}>{g * 100}%</option>)}
                  </select>
                </label>
              )}
              {group.fields.map(f => (
                <label key={f.field} className="text-xs text-text-secondary">
                  {f.label}
                  <input
                    type="number"
                    inputMode="decimal"
                    min={0}
                    step={f.step ?? 1}
                    value={f.percent ? Math.round(state[f.field] * 1000) / 10 : state[f.field]}
                    onChange={e => setNumber(f.field, e.target.value, f.percent)}
                    className="mt-1 w-full rounded-lg bg-surface-2 border border-border-subtle px-3 py-2 text-sm font-mono text-text-primary"
                  />
                </label>
              ))}
              {group.title === 'Ads' && (
                <label className="flex items-center gap-2 text-xs text-text-secondary sm:col-span-2">
                  <input
                    type="checkbox"
                    checked={state.gstOnGatewayFee}
                    onChange={e => update({ ...state, gstOnGatewayFee: e.target.checked })}
                    className="h-4 w-4"
                  />
                  Add 18% GST on the gateway fee
                </label>
              )}
            </div>
          </fieldset>
        ))}
      </section>

      <section aria-labelledby="results-title" className="lg:col-span-2 space-y-4 lg:sticky lg:top-20 self-start">
        <h2 id="results-title" className="text-lg font-bold text-text-primary">Your break-even</h2>
        {!result ? (
          <p role="alert" className="text-sm text-danger">Check your inputs: prices must be above zero and rates between 0 and 100%.</p>
        ) : (
          <>
            <div className="grid grid-cols-2 gap-3" aria-live="polite">
              <div className="rounded-xl bg-surface-1 border border-brand-500/40 p-4">
                <p className="text-xs text-text-secondary">True break-even ROAS</p>
                <p className="text-3xl font-extrabold font-mono text-brand-400">
                  {result.trueBreakEvenRoas !== null ? `${result.trueBreakEvenRoas.toFixed(2)}×` : 'None'}
                </p>
              </div>
              <div className="rounded-xl bg-surface-1 border border-border-subtle p-4">
                <p className="text-xs text-text-secondary">Naive break-even ROAS</p>
                <p className="text-3xl font-extrabold font-mono text-text-primary">
                  {result.naiveBreakEvenRoas !== null ? `${result.naiveBreakEvenRoas.toFixed(2)}×` : '—'}
                </p>
              </div>
            </div>
            {result.trueBreakEvenRoas === null && (
              <p className="text-sm text-danger">Each order loses money before any ad spend, so no ROAS breaks even.</p>
            )}
            <dl className="rounded-2xl bg-surface-1 border border-border-subtle p-5 grid grid-cols-2 gap-y-3 text-sm">
              <dt className="text-text-secondary">Contribution per order before ads</dt>
              <dd className="text-right font-mono">{inr(result.contributionPerShippedOrder)}</dd>
              <dt className="text-text-secondary">Highest CPA that breaks even</dt>
              <dd className="text-right font-mono">{inr(result.maxCpaPerPurchase)}</dd>
              <dt className="text-text-secondary">Orders returned (blended)</dt>
              <dd className="text-right font-mono">{pct(result.blendedRtoRate)}</dd>
              {result.atCurrentRoas && (
                <>
                  <dt className="text-text-secondary">Profit per order at {state.currentRoas}×</dt>
                  <dd className={`text-right font-mono ${result.atCurrentRoas.profitPerOrder < 0 ? 'text-danger' : 'text-success'}`}>
                    {inr(result.atCurrentRoas.profitPerOrder)}
                  </dd>
                </>
              )}
              {result.plan && (
                <>
                  <dt className="text-text-secondary">Orders to ship for {state.monthlyDeliveredTarget.toLocaleString('en-IN')} delivered</dt>
                  <dd className="text-right font-mono">{Math.ceil(result.plan.shippedOrdersNeeded).toLocaleString('en-IN')}</dd>
                  {result.plan.monthlySpendAtCurrentRoas !== undefined && (
                    <>
                      <dt className="text-text-secondary">Monthly ad spend at {state.currentRoas}×</dt>
                      <dd className="text-right font-mono">{inr(result.plan.monthlySpendAtCurrentRoas)}</dd>
                    </>
                  )}
                  <dt className="text-text-secondary">Most you can spend a month and break even</dt>
                  <dd className="text-right font-mono">{inr(result.plan.breakEvenSpendCap)}</dd>
                </>
              )}
            </dl>
          </>
        )}

        <button
          type="button"
          onClick={() => void copyLink()}
          className="inline-flex items-center gap-2 rounded-xl bg-surface-2 border border-border-subtle px-4 py-2 text-xs font-bold text-text-primary"
        >
          <Link2 className="h-4 w-4" aria-hidden="true" /> {copied ? 'Link copied' : 'Copy a link to this plan'}
        </button>

        <details className="rounded-2xl bg-surface-1 border border-border-subtle p-5 text-xs text-text-secondary">
          <summary className="cursor-pointer text-sm font-bold text-text-primary">How this is calculated</summary>
          <pre className="mt-3 whitespace-pre-wrap font-mono text-[11px] leading-relaxed">{`R  = P / (1 + GST)            revenue per delivered order
r  = c·r_COD + (1 − c)·r_prepaid   blended returns
CM = d·R − d·(C + K) − r·(K + w·C) − S_fwd − r·S_ret
     − COD fee·c·(1 − r_COD) − gateway·P·(1 − c)
True break-even ROAS  = P / CM
Naive break-even ROAS = P / (P − C − K − S_fwd − gateway·P)`}</pre>
          <ul className="mt-3 list-disc pl-5 space-y-1">{ECONOMICS_ASSUMPTIONS.map(a => <li key={a}>{a}</li>)}</ul>
        </details>

        <p className="text-[11px] text-text-tertiary">
          Modelled · seeded from public benchmarks. <Link href="/methodology" className="underline">Sources and method</Link>.
          Want to practise? <Link href="/demo" className="underline">Try the 7-day ad simulator</Link>.
        </p>
      </section>
    </div>
  );
}
