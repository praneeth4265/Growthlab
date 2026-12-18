// ─── India D2C layer ─────────────────────────────────────────────────────────
// Turns the day's placed orders into what a brand's store and logistics data
// would show: COD vs prepaid, returns (RTO) by mode and city tier, delivered
// orders and delivered contribution. Also models platform attribution, the
// Conversions API and the three D2C decisions. Pure; randomness via random.ts.
//
// Expected values match the break-even engine (src/domain/economics): on
// average, contribution per placed order equals its CM for the same inputs.
// Simplification: returns are booked on the day the order is placed.

import type {
  CampaignConfigSnapshot,
  CityTier,
  D2cConfig,
  D2cDayResult,
  EventDefinition,
  HiddenState,
  TierMix,
} from './types';
import { clamp } from './metrics';
import { createRng, sampleBinomial } from './random';
import { computeUnitEconomics } from '../economics';

export const CITY_TIERS: readonly CityTier[] = ['METRO', 'TIER_1', 'TIER_2', 'TIER_3'];

/**
 * RTO multipliers by city tier, relative to metro. From ClickPost's Oct–Nov
 * 2025 festive data (metro 6.6% vs Tier 3 12.0% RTO, 35.8M orders) as compiled
 * in reports/Asli ROAS Lab elite plan.md §4. Vendor data [C].
 */
export const TIER_RTO_MULTIPLIER: Record<CityTier, number> = {
  METRO: 1.0,
  TIER_1: 1.23,
  TIER_2: 1.74,
  TIER_3: 1.82,
};

/** CPM by city tier, relative to Tier 1. ESTIMATE: teaching assumption (smaller cities are cheaper to reach). */
export const TIER_CPM_MULTIPLIER: Record<CityTier, number> = {
  METRO: 1.2,
  TIER_1: 1.0,
  TIER_2: 0.85,
  TIER_3: 0.75,
};

/** Share of true purchases reported once the Conversions API is on. ESTIMATE: teaching device. */
export const CAPI_ATTRIBUTION_FACTOR = 0.95;

/** With CAPI on, learning-phase penalties shrink to this fraction (better optimisation signal). Teaching device. */
export const CAPI_LEARNING_PENALTY_SCALE = 0.5;

/** Prepaid nudges at checkout. ESTIMATE: teaching assumptions, not measured India figures. */
export const PREPAID_PUSH_EFFECTS: Record<0 | 5 | 10, { codShareDelta: number; cvrMultiplier: number }> = {
  0: { codShareDelta: 0, cvrMultiplier: 1 },
  5: { codShareDelta: -0.08, cvrMultiplier: 0.98 },
  10: { codShareDelta: -0.15, cvrMultiplier: 0.95 },
};

/** Share of traffic one SHIFT_TIER_MIX decision moves between tier groups. */
export const TIER_SHIFT_POINTS = 0.15;

const GST_ON_GATEWAY_FEE = 0.18;

// ─── State ───────────────────────────────────────────────────────────────────

/**
 * Fill the D2C fields of a hidden state from the config when they are missing
 * (new campaigns and older saved states). Returns a new object.
 */
export function normaliseD2cState(state: HiddenState, config: CampaignConfigSnapshot): HiddenState {
  const next: HiddenState = { ...state, cpmShockPercent: state.cpmShockPercent ?? 0 };
  const d2c = config.d2c;
  if (!d2c) return next;
  return {
    ...next,
    codShare: state.codShare ?? d2c.codShare,
    tierMix: state.tierMix ?? { ...d2c.tierMix },
    attributionFactor: state.attributionFactor ?? d2c.attributionFactor,
    capiEnabled: state.capiEnabled ?? false,
    prepaidDiscountPercent: state.prepaidDiscountPercent ?? 0,
    pixelHealth: state.pixelHealth ?? 1,
    rtoSurgePercent: state.rtoSurgePercent ?? 0,
  };
}

/** Weighted RTO multiplier of a tier mix. Tier 3 is scaled up by any RTO surge. */
export function tierRtoMultiplier(mix: TierMix, rtoSurgePercent = 0): number {
  return CITY_TIERS.reduce((sum, t) => {
    const surge = t === 'TIER_3' ? 1 + Math.max(0, rtoSurgePercent) / 100 : 1;
    return sum + mix[t] * TIER_RTO_MULTIPLIER[t] * surge;
  }, 0);
}

/** CPM multiplier of a tier mix relative to the brief's starting mix. */
export function tierCpmMultiplier(mix: TierMix, baseMix: TierMix): number {
  const weighted = (m: TierMix) => CITY_TIERS.reduce((sum, t) => sum + m[t] * TIER_CPM_MULTIPLIER[t], 0);
  const base = weighted(baseMix);
  return base > 0 ? weighted(mix) / base : 1;
}

/**
 * Move TIER_SHIFT_POINTS of traffic between {Metro, Tier 1} and {Tier 2, Tier 3},
 * proportionally within each group. Never makes a share negative.
 */
export function shiftTierMix(mix: TierMix, direction: 'TOWARD_METRO' | 'TOWARD_TIER_2_3'): TierMix {
  const big: CityTier[] = ['METRO', 'TIER_1'];
  const small: CityTier[] = ['TIER_2', 'TIER_3'];
  const [from, to] = direction === 'TOWARD_METRO' ? [small, big] : [big, small];

  const fromTotal = from.reduce((s, t) => s + mix[t], 0);
  const toTotal = to.reduce((s, t) => s + mix[t], 0);
  const moved = Math.min(TIER_SHIFT_POINTS, fromTotal);
  if (moved <= 0) return { ...mix };

  const next = { ...mix };
  for (const t of from) next[t] = mix[t] - moved * (mix[t] / fromTotal);
  for (const t of to) next[t] = mix[t] + moved * (toTotal > 0 ? mix[t] / toTotal : 1 / to.length);
  return next;
}

/** Share of traffic in Tier 2 and Tier 3. */
export function smallTownShare(mix: TierMix): number {
  return mix.TIER_2 + mix.TIER_3;
}

// ─── One day of orders ───────────────────────────────────────────────────────

export interface D2cDayInput {
  seed: string;
  day: number;
  /** True orders placed today. */
  orders: number;
  /** Effective hidden state for today (D2C fields filled). */
  state: HiddenState;
  d2c: D2cConfig;
  /** Price per order, GST-inclusive, before any prepaid discount. */
  price: number;
  spend: number;
}

/** Store and delivery outcome of one day, plus the platform-reported purchases. */
export function computeD2cDay(input: D2cDayInput): D2cDayResult & { platformPurchaseValue: number } {
  const { seed, day, orders, state, d2c, price, spend } = input;
  const e = d2c.economics;

  const codShare = clamp(state.codShare ?? d2c.codShare, 0, 1);
  const codOrders = sampleBinomial(createRng(seed, 'cod-split', day), orders, codShare);
  const prepaidOrders = orders - codOrders;

  const tierMult = tierRtoMultiplier(state.tierMix ?? d2c.tierMix, state.rtoSurgePercent ?? 0);
  const codRtoRate = clamp(d2c.metroCodRtoRate * tierMult, 0, 0.95);
  const prepaidRtoRate = clamp(d2c.metroPrepaidRtoRate * tierMult, 0, 0.95);

  const codRto = sampleBinomial(createRng(seed, 'rto-cod', day), codOrders, codRtoRate);
  const prepaidRto = sampleBinomial(createRng(seed, 'rto-prepaid', day), prepaidOrders, prepaidRtoRate);
  const rtoOrders = codRto + prepaidRto;
  const codDelivered = codOrders - codRto;
  const prepaidDelivered = prepaidOrders - prepaidRto;
  const deliveredOrders = codDelivered + prepaidDelivered;

  const discount = clamp((state.prepaidDiscountPercent ?? 0) / 100, 0, 0.9);
  const prepaidPrice = price * (1 - discount);
  const gatewayRate = e.gatewayFeeRate * (e.gstOnGatewayFee ? 1 + GST_ON_GATEWAY_FEE : 1) + e.prepaidSurchargeRate;

  const deliveredRevenue = (codDelivered * price + prepaidDelivered * prepaidPrice) / (1 + e.gstRate);
  const costs =
    deliveredOrders * (e.cogs + e.packaging) +
    rtoOrders * (e.packaging + e.rtoWriteOffShare * e.cogs) +
    orders * e.forwardShipping +
    rtoOrders * e.reverseShipping +
    codDelivered * e.codFee +
    prepaidOrders * gatewayRate * prepaidPrice;
  const deliveredContribution = deliveredRevenue - costs;

  // The platform sees only part of the true orders (attribution × tracking health).
  const reportShare = clamp((state.attributionFactor ?? d2c.attributionFactor) * (state.pixelHealth ?? 1), 0, 1);
  const reportedPurchases = sampleBinomial(createRng(seed, 'attribution', day), orders, reportShare);

  return {
    orders,
    codOrders,
    prepaidOrders,
    reportedPurchases,
    rtoOrders,
    deliveredOrders,
    deliveredRevenue,
    deliveredContribution,
    deliveredProfit: deliveredContribution - spend,
    rtoRate: codShare * codRtoRate + (1 - codShare) * prepaidRtoRate,
    codShare,
    // What the platform records as purchase value per order (GST-inclusive, after the prepaid discount).
    platformPurchaseValue: price * (1 - discount * (1 - codShare)),
  };
}

// ─── Event templates for briefs and cases ────────────────────────────────────

/** Festive season: CPM spikes (+20–50% is the range in the plan) and demand rises. */
export function festiveCpmSpikeEvent(scheduledDay: number, durationDays = 5, cpmShockPercent = 35): EventDefinition {
  return {
    key: 'festive_cpm_spike',
    triggerType: 'SCHEDULED',
    scheduledDay,
    stateDelta: { cpmShockPercent, seasonalityIndex: 15 },
    durationDays,
    visibleHeadline: 'Festive season: every brand is bidding for the same shoppers.',
  };
}

/** Tracking breaks: reported purchases fall while true orders do not. The headline does not give the cause away. */
export function pixelBreakEvent(scheduledDay: number, durationDays = 3, pixelHealth = 0.45): EventDefinition {
  return {
    key: 'pixel_break',
    triggerType: 'SCHEDULED',
    scheduledDay,
    stateDelta: {},
    stateMultipliers: { pixelHealth },
    durationDays,
    visibleHeadline: 'A website update went live this morning.',
  };
}

/** Delivery problems in smaller towns: Tier 3 RTO rises. */
export function tier3RtoSurgeEvent(scheduledDay: number, durationDays = 4, rtoSurgePercent = 60): EventDefinition {
  return {
    key: 'tier3_rto_surge',
    triggerType: 'SCHEDULED',
    scheduledDay,
    stateDelta: { rtoSurgePercent },
    durationDays,
    visibleHeadline: 'Courier partners report delivery delays in smaller towns.',
  };
}

// ─── Starting break-even for a brief ─────────────────────────────────────────

export interface StartingBreakEven {
  /** Break-even ROAS once GST, COD, returns and fees are counted (null: no ROAS is profitable). */
  trueBreakEvenRoas: number | null;
  /** Break-even ROAS that ignores GST, returns, COD fee and the prepaid-only gateway split. */
  naiveBreakEvenRoas: number | null;
  /** Contribution per placed order before ad cost: also the highest CPA that breaks even. */
  contributionPerOrder: number;
  blendedRtoRate: number;
  codShare: number;
  price: number;
}

/**
 * Break-even at the brief's starting order mix, from the economics module.
 * Null for briefs without the India D2C layer.
 */
export function startingBreakEven(config: CampaignConfigSnapshot): StartingBreakEven | null {
  const d = config.d2c;
  if (!d) return null;
  const mult = tierRtoMultiplier(d.tierMix);
  const price = config.initialHiddenState.averageOrderValue;
  const result = computeUnitEconomics({
    price,
    gstRate: d.economics.gstRate,
    cogs: d.economics.cogs,
    packaging: d.economics.packaging,
    forwardShipping: d.economics.forwardShipping,
    reverseShipping: d.economics.reverseShipping,
    codFee: d.economics.codFee,
    rtoWriteOffShare: d.economics.rtoWriteOffShare,
    gatewayFeeRate: d.economics.gatewayFeeRate,
    gstOnGatewayFee: d.economics.gstOnGatewayFee,
    prepaidSurchargeRate: d.economics.prepaidSurchargeRate,
    codShare: d.codShare,
    codRtoRate: clamp(d.metroCodRtoRate * mult, 0, 0.95),
    prepaidRtoRate: clamp(d.metroPrepaidRtoRate * mult, 0, 0.95),
  });
  return {
    trueBreakEvenRoas: result.trueBreakEvenRoas,
    naiveBreakEvenRoas: result.naiveBreakEvenRoas,
    contributionPerOrder: result.contributionPerShippedOrder,
    blendedRtoRate: result.blendedRtoRate,
    codShare: d.codShare,
    price,
  };
}
