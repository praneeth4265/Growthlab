// ─── Break-even engine ───────────────────────────────────────────────────────
// Pure functions. Formulas and hand-worked cases: docs/ECONOMICS.md.

import { z } from 'zod';
import { DAYS_PER_MONTH, GST_ON_GATEWAY_FEE } from './constants';
import { economicsInputSchema, type EconomicsInput } from './schema';

/** Each term of contribution per shipped order (CM). Costs are positive numbers. */
export interface ContributionBreakdown {
  /** d·R */
  deliveredRevenue: number;
  /** d·(C + K) */
  deliveredGoodsAndPackaging: number;
  /** r·(K + w·C) */
  returnLosses: number;
  /** S_f */
  forwardShipping: number;
  /** r·S_r */
  reverseShipping: number;
  /** F·c·(1 − r_c) */
  codFees: number;
  /** γ'·P·(1 − c) */
  gatewayFees: number;
}

export interface EconomicsResult {
  /** R = P / (1 + g) */
  netRevenuePerDelivered: number;
  /** r = c·r_c + (1 − c)·r_p */
  blendedRtoRate: number;
  /** d = 1 − r */
  deliveryRate: number;
  /** γ' = γ·(1.18 if GST on fee) + σ */
  effectiveGatewayRate: number;
  /** Purchase value the platform reports per order (P, or R when ex-GST). */
  platformPurchaseValue: number;
  breakdown: ContributionBreakdown;
  /** CM: contribution per shipped order, i.e. per platform-reported purchase, before ad cost. */
  contributionPerShippedOrder: number;
  /** CM > 0. When false, no ROAS is profitable. */
  isProfitable: boolean;
  /** V / CM, or null when no ROAS is profitable. */
  trueBreakEvenRoas: number | null;
  /** V / (P − C − K − S_f − γ'·P), or null when that margin is not positive. */
  naiveBreakEvenRoas: number | null;
  /** = CM */
  maxCpaPerPurchase: number;
  /** = CM / d */
  maxCacPerDelivered: number;
  /** Present when a current ROAS (X) is given. */
  atCurrentRoas?: {
    roas: number;
    /** CM − V / X */
    profitPerOrder: number;
  };
  /** Present when a monthly delivered-order target (N) is given. */
  plan?: {
    monthlyDeliveredTarget: number;
    /** N / d */
    shippedOrdersNeeded: number;
    /** (N / d)·CM: the most you can spend in a month and still break even. */
    breakEvenSpendCap: number;
    /** (N / d)·V / X */
    monthlySpendAtCurrentRoas?: number;
    /** monthly spend / 30 */
    dailySpendAtCurrentRoas?: number;
  };
}

/**
 * Compute unit economics and break-even ROAS for an Indian D2C order mix.
 * Validates the input and throws a ZodError when it is invalid.
 */
export function computeUnitEconomics(rawInput: EconomicsInput): EconomicsResult {
  const input = economicsInputSchema.parse(rawInput);
  const {
    price: P,
    gstRate: g,
    cogs: C,
    packaging: K,
    forwardShipping: Sf,
    reverseShipping: Sr,
    codFee: F,
    rtoWriteOffShare: w,
    gatewayFeeRate: gamma,
    gstOnGatewayFee,
    prepaidSurchargeRate: sigma,
    codShare: c,
    codRtoRate: rc,
    prepaidRtoRate: rp,
  } = input;

  const R = P / (1 + g);
  const r = c * rc + (1 - c) * rp;
  const d = 1 - r;
  const gammaEff = gamma * (gstOnGatewayFee ? 1 + GST_ON_GATEWAY_FEE : 1) + sigma;
  const V = input.purchaseValueIncludesGst ? P : R;

  const breakdown: ContributionBreakdown = {
    deliveredRevenue: d * R,
    deliveredGoodsAndPackaging: d * (C + K),
    returnLosses: r * (K + w * C),
    forwardShipping: Sf,
    reverseShipping: r * Sr,
    codFees: F * c * (1 - rc),
    gatewayFees: gammaEff * P * (1 - c),
  };

  const CM = breakdown.deliveredRevenue
    - breakdown.deliveredGoodsAndPackaging
    - breakdown.returnLosses
    - breakdown.forwardShipping
    - breakdown.reverseShipping
    - breakdown.codFees
    - breakdown.gatewayFees;

  const naiveMargin = P - C - K - Sf - gammaEff * P;
  const isProfitable = CM > 0;

  const result: EconomicsResult = {
    netRevenuePerDelivered: R,
    blendedRtoRate: r,
    deliveryRate: d,
    effectiveGatewayRate: gammaEff,
    platformPurchaseValue: V,
    breakdown,
    contributionPerShippedOrder: CM,
    isProfitable,
    trueBreakEvenRoas: isProfitable ? V / CM : null,
    naiveBreakEvenRoas: naiveMargin > 0 ? V / naiveMargin : null,
    maxCpaPerPurchase: CM,
    maxCacPerDelivered: d > 0 ? CM / d : CM,
  };

  if (input.currentRoas !== undefined) {
    result.atCurrentRoas = {
      roas: input.currentRoas,
      profitPerOrder: CM - V / input.currentRoas,
    };
  }

  if (input.monthlyDeliveredTarget !== undefined && d > 0) {
    const N = input.monthlyDeliveredTarget;
    const shipped = N / d;
    result.plan = {
      monthlyDeliveredTarget: N,
      shippedOrdersNeeded: shipped,
      breakEvenSpendCap: shipped * CM,
    };
    if (input.currentRoas !== undefined) {
      const monthly = (shipped * V) / input.currentRoas;
      result.plan.monthlySpendAtCurrentRoas = monthly;
      result.plan.dailySpendAtCurrentRoas = monthly / DAYS_PER_MONTH;
    }
  }

  return result;
}

const mrpSchema = z.object({
  mrp: z.number().positive(),
  discountRate: z.number().min(0).lt(1),
});

/**
 * Selling price from a printed MRP. In India the MRP includes GST, so the
 * selling price P (also GST-inclusive) is MRP × (1 − discount).
 */
export function sellingPriceFromMrp(mrp: number, discountRate = 0): number {
  const valid = mrpSchema.parse({ mrp, discountRate });
  return valid.mrp * (1 - valid.discountRate);
}

/** Net revenue per delivered order: R = P / (1 + g). */
export function netRevenueFromPrice(price: number, gstRate: number): number {
  const valid = z.object({ price: z.number().positive(), gstRate: z.number().min(0).max(1) }).parse({ price, gstRate });
  return valid.price / (1 + valid.gstRate);
}
