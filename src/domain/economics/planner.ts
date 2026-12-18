// ─── Break-even planner: presets and shareable URL state ────────────────────
// Pure. The planner page keeps its inputs in the URL (short keys, numbers
// only, no personal data) so a plan can be shared as a link.

import type { EconomicsInput } from './schema';
import { GST_SLABS } from './constants';

export type PlannerState = Required<Pick<EconomicsInput,
  'price' | 'gstRate' | 'cogs' | 'packaging' | 'forwardShipping' | 'reverseShipping' | 'codFee'
  | 'rtoWriteOffShare' | 'gatewayFeeRate' | 'gstOnGatewayFee' | 'codShare' | 'codRtoRate' | 'prepaidRtoRate'>> & {
  currentRoas: number;
  monthlyDeliveredTarget: number;
};

export type PlannerPresetKey = 'FASHION' | 'BEAUTY' | 'NUTRACEUTICALS';

/**
 * Category starting points, matching the brief catalogue's category profiles
 * (src/domain/briefs/catalogue.ts) with the research defaults: blended COD RTO
 * 0.22, prepaid RTO 0.03. Every value is modelled; see /methodology.
 */
export const PLANNER_PRESETS: Record<PlannerPresetKey, { label: string; state: PlannerState }> = {
  FASHION: {
    label: 'Fashion (kurta sets)',
    state: {
      price: 1299, gstRate: 0.05, cogs: 390, packaging: 30, forwardShipping: 60, reverseShipping: 80, codFee: 35,
      rtoWriteOffShare: 0.2, gatewayFeeRate: 0.02, gstOnGatewayFee: true, codShare: 0.4, codRtoRate: 0.22, prepaidRtoRate: 0.03,
      currentRoas: 2.5, monthlyDeliveredTarget: 1000,
    },
  },
  BEAUTY: {
    label: 'Beauty (face serums)',
    state: {
      price: 799, gstRate: 0.18, cogs: 160, packaging: 25, forwardShipping: 55, reverseShipping: 75, codFee: 35,
      rtoWriteOffShare: 0.3, gatewayFeeRate: 0.02, gstOnGatewayFee: true, codShare: 0.52, codRtoRate: 0.22, prepaidRtoRate: 0.03,
      currentRoas: 2.5, monthlyDeliveredTarget: 1000,
    },
  },
  NUTRACEUTICALS: {
    label: 'Nutraceuticals (protein powders)',
    state: {
      price: 999, gstRate: 0.05, cogs: 280, packaging: 30, forwardShipping: 60, reverseShipping: 80, codFee: 35,
      rtoWriteOffShare: 0.25, gatewayFeeRate: 0.02, gstOnGatewayFee: true, codShare: 0.48, codRtoRate: 0.22, prepaidRtoRate: 0.03,
      currentRoas: 2.5, monthlyDeliveredTarget: 1000,
    },
  },
};

/** The docs/ECONOMICS.md headline example (Case A). */
export const HEADLINE_EXAMPLE: PlannerState = {
  price: 1180, gstRate: 0.18, cogs: 300, packaging: 30, forwardShipping: 70, reverseShipping: 70, codFee: 35,
  rtoWriteOffShare: 0.2, gatewayFeeRate: 0.02, gstOnGatewayFee: true, codShare: 0.6, codRtoRate: 0.3, prepaidRtoRate: 0.05,
  currentRoas: 2.5, monthlyDeliveredTarget: 1000,
};

/** URL keys. Short so links stay readable; numeric values only. */
const KEYS: Record<keyof PlannerState, string> = {
  price: 'p', gstRate: 'g', cogs: 'c', packaging: 'k', forwardShipping: 'sf', reverseShipping: 'sr', codFee: 'f',
  rtoWriteOffShare: 'w', gatewayFeeRate: 'gw', gstOnGatewayFee: 'gf', codShare: 'cs', codRtoRate: 'rc', prepaidRtoRate: 'rp',
  currentRoas: 'x', monthlyDeliveredTarget: 'n',
};

/** Encode a plan as a query string, e.g. "p=1299&g=0.05&…". */
export function encodePlannerState(state: PlannerState): string {
  const params = new URLSearchParams();
  for (const [field, key] of Object.entries(KEYS) as Array<[keyof PlannerState, string]>) {
    const value = state[field];
    params.set(key, typeof value === 'boolean' ? (value ? '1' : '0') : String(Number(value.toFixed(4))));
  }
  return params.toString();
}

/**
 * Read a plan from a query string. Missing or invalid values fall back to the
 * given defaults, so a bad link never breaks the page.
 */
export function decodePlannerState(search: string | URLSearchParams, fallback: PlannerState): PlannerState {
  const params = typeof search === 'string' ? new URLSearchParams(search) : search;
  const out: PlannerState = { ...fallback };
  for (const [field, key] of Object.entries(KEYS) as Array<[keyof PlannerState, string]>) {
    const raw = params.get(key);
    if (raw === null) continue;
    if (field === 'gstOnGatewayFee') {
      out.gstOnGatewayFee = raw === '1';
      continue;
    }
    const n = Number(raw);
    if (!Number.isFinite(n) || n < 0) continue;
    if (field === 'gstRate') {
      if ((GST_SLABS as readonly number[]).includes(n)) out.gstRate = n as PlannerState['gstRate'];
      continue;
    }
    const isRate = ['rtoWriteOffShare', 'gatewayFeeRate', 'codShare', 'codRtoRate', 'prepaidRtoRate'].includes(field);
    if (isRate && n > 1) continue;
    if ((field === 'price' || field === 'currentRoas' || field === 'monthlyDeliveredTarget') && n === 0) continue;
    (out[field] as number) = n;
  }
  return out;
}
