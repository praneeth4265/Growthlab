import { describe, it, expect } from 'vitest';
import {
  computeD2cDay,
  festiveCpmSpikeEvent,
  normaliseD2cState,
  pixelBreakEvent,
  shiftTierMix,
  tier3RtoSurgeEvent,
  tierCpmMultiplier,
  tierRtoMultiplier,
} from '../../../src/domain/simulation/d2c';
import { simulateDay, dryRun, createDayZeroSnapshot } from '../../../src/domain/simulation/engine';
import { validateDecision } from '../../../src/domain/simulation/decisions';
import { ALL_DECISION_TYPES } from '../../../src/domain/simulation/constants';
import { computeUnitEconomics } from '../../../src/domain/economics';
import { advanceCampaignSchema } from '../../../src/validation/campaign';
import type {
  CampaignConfigSnapshot,
  D2cConfig,
  DaySnapshot,
  DecisionInput,
  HiddenState,
  TierMix,
} from '../../../src/domain/simulation/types';

const ALL_METRO: TierMix = { METRO: 1, TIER_1: 0, TIER_2: 0, TIER_3: 0 };
const MIXED: TierMix = { METRO: 0.3, TIER_1: 0.3, TIER_2: 0.25, TIER_3: 0.15 };

// Case A economics from docs/ECONOMICS.md
const caseAD2c: D2cConfig = {
  category: 'FASHION',
  economics: {
    gstRate: 0.18,
    cogs: 300,
    packaging: 30,
    forwardShipping: 70,
    reverseShipping: 70,
    codFee: 35,
    rtoWriteOffShare: 0.2,
    gatewayFeeRate: 0.02,
    gstOnGatewayFee: true,
    prepaidSurchargeRate: 0,
  },
  codShare: 0.6,
  metroCodRtoRate: 0.3,
  metroPrepaidRtoRate: 0.05,
  tierMix: ALL_METRO,
  attributionFactor: 0.8,
};

const config: CampaignConfigSnapshot = {
  engineVersion: '1.0.0',
  currency: 'INR',
  scenarioTitle: 'D2C fixture',
  industry: 'FASHION',
  difficulty: 'MEDIUM',
  durationDays: 14,
  totalBudget: 280000,
  baselineDailyBudget: 20000,
  targets: { targetCpa: 400, targetRoas: 2.9, targetBudgetUtilisation: 0.9 },
  baseMetrics: { baseCpm: 150, baseCtrPercent: 1.5, baseConversionRatePercent: 2.0 },
  initialHiddenState: {
    creativeQuality: 65, creativeFatigue: 5, audienceFit: 70, audienceSize: 2000000,
    competitionPressure: 45, seasonalityIndex: 100, landingPageQuality: 65, offerStrength: 60,
    brandAwareness: 40, learningDays: 0, creativeAgeDays: 1, cumulativeReach: 0,
    cumulativeImpressions: 0, dailyBudget: 20000, averageOrderValue: 1180,
  },
  allowedActions: [...ALL_DECISION_TYPES],
  selectedEventVariantId: 'default',
  eventDefinitions: [],
  d2c: { ...caseAD2c, metroCodRtoRate: 0.16, metroPrepaidRtoRate: 0.02, tierMix: MIXED },
};

const day = (opts: { cfg?: CampaignConfigSnapshot; prior?: DaySnapshot; decision?: DecisionInput; dayNumber?: number; seed?: string } = {}) => {
  const cfg = opts.cfg ?? config;
  return simulateDay({
    config: cfg,
    priorSnapshot: opts.prior ?? createDayZeroSnapshot(cfg),
    decision: opts.decision ?? { type: 'DO_NOTHING', payload: { type: 'DO_NOTHING' } },
    activeEvents: [],
    currentDay: opts.dayNumber ?? 1,
    cumulativeSpend: 0,
    decisions: [],
    seed: opts.seed ?? 'd2c',
  });
};

describe('city tiers', () => {
  it('weights RTO multipliers by the tier mix', () => {
    expect(tierRtoMultiplier(ALL_METRO)).toBe(1);
    expect(tierRtoMultiplier(MIXED)).toBeCloseTo(0.3 + 0.3 * 1.23 + 0.25 * 1.74 + 0.15 * 1.82, 10);
  });

  it('scales only Tier 3 by an RTO surge', () => {
    expect(tierRtoMultiplier(ALL_METRO, 60)).toBe(1);
    const t3: TierMix = { METRO: 0, TIER_1: 0, TIER_2: 0, TIER_3: 1 };
    expect(tierRtoMultiplier(t3, 60)).toBeCloseTo(1.82 * 1.6, 10);
  });

  it('shifts 15 points between tier groups without going negative', () => {
    const toMetro = shiftTierMix(MIXED, 'TOWARD_METRO');
    expect(toMetro.TIER_2 + toMetro.TIER_3).toBeCloseTo(0.25, 10);
    expect(Object.values(toMetro).reduce((a, b) => a + b, 0)).toBeCloseTo(1, 10);
    const toSmall = shiftTierMix(ALL_METRO, 'TOWARD_TIER_2_3');
    expect(toSmall.METRO).toBeCloseTo(0.85, 10);
    expect(toSmall.TIER_2 + toSmall.TIER_3).toBeCloseTo(0.15, 10);
    for (const v of Object.values(shiftTierMix({ METRO: 0.95, TIER_1: 0, TIER_2: 0.05, TIER_3: 0 }, 'TOWARD_METRO'))) {
      expect(v).toBeGreaterThanOrEqual(0);
    }
  });

  it('makes impressions cheaper toward Tier 2/3 and dearer toward metros', () => {
    expect(tierCpmMultiplier(MIXED, MIXED)).toBe(1);
    expect(tierCpmMultiplier(shiftTierMix(MIXED, 'TOWARD_TIER_2_3'), MIXED)).toBeLessThan(1);
    expect(tierCpmMultiplier(shiftTierMix(MIXED, 'TOWARD_METRO'), MIXED)).toBeGreaterThan(1);
  });
});

describe('computeD2cDay', () => {
  const state = normaliseD2cState(config.initialHiddenState, { ...config, d2c: caseAD2c });

  it('averages to the break-even engine: contribution per order ≈ CM of Case A (₹408.16)', () => {
    const cm = computeUnitEconomics({
      price: 1180, gstRate: 0.18, cogs: 300, packaging: 30, forwardShipping: 70, reverseShipping: 70,
      codFee: 35, rtoWriteOffShare: 0.2, gatewayFeeRate: 0.02, gstOnGatewayFee: true,
      codShare: 0.6, codRtoRate: 0.3, prepaidRtoRate: 0.05,
    }).contributionPerShippedOrder;

    let totalContribution = 0;
    let totalOrders = 0;
    for (let i = 0; i < 400; i++) {
      const r = computeD2cDay({ seed: `cm-${i}`, day: 1, orders: 100, state, d2c: caseAD2c, price: 1180, spend: 0 });
      totalContribution += r.deliveredContribution;
      totalOrders += r.orders;
    }
    expect(Math.abs(totalContribution / totalOrders - cm) / cm).toBeLessThan(0.01);
  });

  it('keeps every count consistent', () => {
    const r = computeD2cDay({ seed: 'counts', day: 3, orders: 57, state, d2c: caseAD2c, price: 1180, spend: 5000 });
    expect(r.codOrders + r.prepaidOrders).toBe(57);
    expect(r.deliveredOrders + r.rtoOrders).toBe(57);
    expect(r.reportedPurchases).toBeLessThanOrEqual(57);
    expect(r.deliveredProfit).toBeCloseTo(r.deliveredContribution - 5000, 10);
  });

  it('a prepaid discount lowers revenue per prepaid order', () => {
    const noDiscount = computeD2cDay({ seed: 'disc', day: 1, orders: 100, state, d2c: caseAD2c, price: 1180, spend: 0 });
    const withDiscount = computeD2cDay({ seed: 'disc', day: 1, orders: 100, state: { ...state, prepaidDiscountPercent: 10 }, d2c: caseAD2c, price: 1180, spend: 0 });
    expect(withDiscount.deliveredRevenue).toBeLessThan(noDiscount.deliveredRevenue);
  });
});

describe('engine with the D2C layer', () => {
  it('reports store results and uses platform-reported purchases for ROAS and CPA', () => {
    const out = day();
    const s = out.snapshot;
    expect(s.d2c).toBeDefined();
    expect(s.purchases).toBe(s.d2c!.reportedPurchases);
    expect(s.d2c!.reportedPurchases).toBeLessThanOrEqual(s.d2c!.orders);
    expect(s.cpa).toBeCloseTo(s.spend / s.purchases, 10);
  });

  it('a pixel break cuts reported purchases while true orders stay the same', () => {
    const broken = { ...config, eventDefinitions: [pixelBreakEvent(3, 3)] };
    const healthy = dryRun(config, 'pixel');
    const withBreak = dryRun(broken, 'pixel');
    for (const d of [2, 3, 4]) { // days 3–5
      expect(withBreak[d].d2c!.orders).toBe(healthy[d].d2c!.orders);
    }
    const reported = (run: DaySnapshot[]) => run.slice(2, 5).reduce((sum, s) => sum + s.purchases, 0);
    expect(reported(withBreak)).toBeLessThan(reported(healthy) * 0.7);
    expect(withBreak[6].purchases).toBe(healthy[6].purchases); // over after 3 days (same learning path from here is not guaranteed earlier)
  });

  it('a festive spike raises the modelled CPM by the shock', () => {
    const festive = { ...config, eventDefinitions: [festiveCpmSpikeEvent(1, 5, 35)] };
    const base = day();
    const spiked = day({ cfg: festive });
    // Seasonality also rises, so the median rises by at least the 35% shock.
    expect(spiked.modelled.medianCpm / base.modelled.medianCpm).toBeGreaterThanOrEqual(1.35);
  });

  it('a Tier 3 RTO surge raises the day\'s RTO rate', () => {
    const surge = { ...config, eventDefinitions: [tier3RtoSurgeEvent(1, 4, 60)] };
    expect(day({ cfg: surge }).snapshot.d2c!.rtoRate).toBeGreaterThan(day().snapshot.d2c!.rtoRate);
  });

  it('leaves legacy configs (no d2c) unchanged: no store view, all orders reported', () => {
    const legacy = { ...config, d2c: undefined, allowedActions: config.allowedActions };
    const out = day({ cfg: legacy });
    expect(out.snapshot.d2c).toBeUndefined();
    expect(out.snapshot.revenue).toBeCloseTo(out.snapshot.purchases * 1180, 10);
  });
});

describe('D2C decisions', () => {
  const prior = (): DaySnapshot => ({ ...createDayZeroSnapshot(config), hiddenState: normaliseD2cState(config.initialHiddenState, config) });

  it('ENABLE_CAPI raises attribution and halves the learning penalty', () => {
    const out = day({ prior: prior(), decision: { type: 'ENABLE_CAPI', payload: { type: 'ENABLE_CAPI' } }, dayNumber: 2 });
    expect(out.snapshot.hiddenState.capiEnabled).toBe(true);
    expect(out.snapshot.hiddenState.attributionFactor).toBe(0.95);
    const cpmEffect = out.ruleEffects.find(e => e.code === 'CPM_CALCULATION')!;
    expect(cpmEffect.metadata.learningCpmMultiplier).toBeCloseTo(1.04, 10); // LEARNING 1.08 → 1.04
  });

  it('PUSH_PREPAID lowers the COD share, and switching levels does not stack', () => {
    const five = day({ prior: prior(), decision: { type: 'PUSH_PREPAID', payload: { type: 'PUSH_PREPAID', discountPercent: 5 } }, dayNumber: 2 });
    expect(five.snapshot.hiddenState.codShare).toBeCloseTo(0.52, 10);
    const ten = day({ prior: five.snapshot, decision: { type: 'PUSH_PREPAID', payload: { type: 'PUSH_PREPAID', discountPercent: 10 } }, dayNumber: 3 });
    expect(ten.snapshot.hiddenState.codShare).toBeCloseTo(0.45, 10);
  });

  it('SHIFT_TIER_MIX changes the mix and restarts learning', () => {
    const out = day({ prior: prior(), decision: { type: 'SHIFT_TIER_MIX', payload: { type: 'SHIFT_TIER_MIX', direction: 'TOWARD_METRO' } }, dayNumber: 2 });
    expect(out.ruleEffects.map(e => e.code)).toContain('LEARNING_RESET');
    const mix = out.snapshot.hiddenState.tierMix!;
    expect(mix.TIER_2 + mix.TIER_3).toBeCloseTo(0.25, 10);
  });

  describe('validation', () => {
    const d2cState = normaliseD2cState(config.initialHiddenState, config);
    const legacyState: HiddenState = { ...config.initialHiddenState };
    const check = (decision: DecisionInput, state: HiddenState, history: Array<{ dayNumber: number; type: DecisionInput['type'] }> = []) =>
      validateDecision(decision, 5, 14, state, history, 'ACTIVE', ALL_DECISION_TYPES);
    const capi: DecisionInput = { type: 'ENABLE_CAPI', payload: { type: 'ENABLE_CAPI' } };
    const shift: DecisionInput = { type: 'SHIFT_TIER_MIX', payload: { type: 'SHIFT_TIER_MIX', direction: 'TOWARD_METRO' } };

    it('rejects D2C decisions without a D2C brief', () => {
      expect(check(capi, legacyState).valid).toBe(false);
      expect(check(shift, legacyState).valid).toBe(false);
    });

    it('rejects turning CAPI on twice', () => {
      expect(check(capi, d2cState).valid).toBe(true);
      expect(check(capi, { ...d2cState, capiEnabled: true }).valid).toBe(false);
    });

    it('rejects repeating the same prepaid discount', () => {
      const push: DecisionInput = { type: 'PUSH_PREPAID', payload: { type: 'PUSH_PREPAID', discountPercent: 5 } };
      expect(check(push, { ...d2cState, prepaidDiscountPercent: 5 }).valid).toBe(false);
    });

    it('enforces the city-tier cooldown', () => {
      expect(check(shift, d2cState, [{ dayNumber: 4, type: 'SHIFT_TIER_MIX' }]).valid).toBe(false);
    });
  });

  it('the request schema accepts the new decisions and rejects bad values', () => {
    const ok = (decision: unknown) => advanceCampaignSchema.safeParse({ expectedCurrentDay: 2, decision }).success;
    expect(ok({ type: 'ENABLE_CAPI', payload: { type: 'ENABLE_CAPI' } })).toBe(true);
    expect(ok({ type: 'PUSH_PREPAID', payload: { type: 'PUSH_PREPAID', discountPercent: 10 } })).toBe(true);
    expect(ok({ type: 'PUSH_PREPAID', payload: { type: 'PUSH_PREPAID', discountPercent: 50 } })).toBe(false);
    expect(ok({ type: 'SHIFT_TIER_MIX', payload: { type: 'SHIFT_TIER_MIX', direction: 'TOWARD_TIER_2_3' } })).toBe(true);
  });
});
