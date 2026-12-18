// ─── Economics constants ─────────────────────────────────────────────────────
// Pure data. See docs/ECONOMICS.md for the formulas and hand-worked cases.

/** GST 2.0 slabs, effective 22 Sep 2025. */
export const GST_SLABS = [0, 0.05, 0.18, 0.4] as const;
export type GstSlab = (typeof GST_SLABS)[number];

/** GST charged on a payment gateway's fee. */
export const GST_ON_GATEWAY_FEE = 0.18;

/** Days used to turn a monthly spend into a daily one. */
export const DAYS_PER_MONTH = 30;

/** Assumptions behind the break-even engine. Shown next to the planner and in reports. */
export const ECONOMICS_ASSUMPTIONS: readonly string[] = [
  'The ad platform reports purchase value including GST (switch to ex-GST if your setup reports values without tax).',
  'Every placed order counts as a platform purchase, including cash-on-delivery orders.',
  'Returned prepaid orders are refunded, so only delivered orders earn revenue.',
  'Payment gateway fees are not refunded when an order is returned.',
  'The naive break-even ignores GST, returns, the COD fee and the prepaid-only gateway fee.',
];
