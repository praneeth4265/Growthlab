// ─── Core Simulation Engine ──────────────────────────────────────────────────
// PRD §12 — Daily execution order, §14 — Deterministic rules
// Pure function: no DB, no React, no HTTP, no Math.random(), no clock.
// Randomness comes only from random.ts, keyed by (seed, stream, day).

import type {
  SimulationInput,
  SimulationOutput,
  DaySnapshot,
  HiddenState,
  RuleEffectOutput,
  CampaignConfigSnapshot,
  ActiveEvent,
} from './types';
import { DIFFICULTY_SETTINGS, CLAMPS, CPM_DAILY_SIGMA, DRY_RUN_SEED } from './constants';
import {
  clamp,
  calcCompetitionMultiplier,
  calcSeasonalityCpmMultiplier,
  calcBudgetPressureMultiplier,
  calcUniqueShare,
  calcFatigueGrowth,
  calcFatigueRecovery,
  calcCreativeMultiplier,
  calcAudienceClickMultiplier,
  calcOfferClickMultiplier,
  calcBrandClickMultiplier,
  calcFatigueCtrMultiplier,
  calcSeasonalityCtrMultiplier,
  calcLandingMultiplier,
  calcAudienceConversionMultiplier,
  calcOfferConversionMultiplier,
  calcBrandConversionMultiplier,
  calcSeasonalityConversionMultiplier,
  calcCreativeQualifiedClickMultiplier,
  validateKpiInvariants,
} from './metrics';
import { applyDecision } from './decisions';
import { resolveEvents, applyEventModifiers } from './events';
import {
  advanceLearning,
  learningResetReason,
  learningStatusFromLegacy,
  startLearning,
  LEARNING_CPM_MULTIPLIER,
  LEARNING_CVR_MULTIPLIER,
} from './learning';
import { createRng, sampleBinomial, sampleLogNormal } from './random';
import {
  CAPI_LEARNING_PENALTY_SCALE,
  PREPAID_PUSH_EFFECTS,
  computeD2cDay,
  normaliseD2cState,
  tierCpmMultiplier,
} from './d2c';
import type { D2cDayResult } from './types';

/**
 * Execute one simulation day.
 * PRD §12 daily execution order:
 * 1. Validate status/action (server side, before calling the engine)
 * 2. Apply prior-day decision
 * 3. Resolve events
 * 4. If paused: persist zero delivery and stop
 * 5. Update learning, creative age, fatigue, saturation
 * 6. Calculate CPM (log-normal around the modelled median)
 * 7. Calculate spend and impressions
 * 8. Calculate reach/frequency
 * 9. Calculate CTR/clicks (clicks ~ Binomial(impressions, CTR))
 * 10. Calculate CVR/purchases/revenue/CPA/ROAS (purchases ~ Binomial(clicks, CVR))
 * 11. Advance the learning phase on today's optimisation events
 * 12. Build the rule-effect ledger and return results for persistence
 *
 * State model: `state` is the BASE hidden state persisted day to day. Event
 * effects are never written into it. Metric inputs are read from the
 * EFFECTIVE state (base + active event modifiers).
 *
 * Reported KPIs (CPM, CTR, CVR, CPA, ROAS) are derived from the drawn counts
 * and money, never set independently (PRD FR-16).
 */
export function simulateDay(input: SimulationInput): SimulationOutput {
  const { config, priorSnapshot, decision, activeEvents, currentDay, cumulativeSpend, seed } = input;
  const ruleEffects: RuleEffectOutput[] = [];

  // ── Step 2: Apply prior-day decision ──────────────────────────────────────
  const decisionResult = applyDecision(
    decision,
    normaliseD2cState(priorSnapshot.hiddenState, config),
    config.baselineDailyBudget,
  );
  const state: HiddenState = { ...decisionResult.hiddenState };

  for (const effect of decisionResult.effects) {
    ruleEffects.push({
      code: `DECISION_${decision.type}`,
      category: 'DECISION',
      explanation: effect,
      metadata: { decisionType: decision.type },
    });
  }

  // ── Step 3: Resolve events (never modifies base state) ────────────────────
  const eventResult = resolveEvents(
    config.eventDefinitions,
    activeEvents,
    currentDay,
    state,
    priorSnapshot,
    input.decisions,
  );
  ruleEffects.push(...eventResult.ruleEffects);
  const activeToday = eventResult.activeToday;

  // ── Learning reset (a significant edit restarts learning, even before a paused day) ──
  let learning = state.learning ?? learningStatusFromLegacy(state.learningDays);
  if (decisionResult.learningReset) {
    learning = startLearning();
    state.learningDays = 0;
    ruleEffects.push({
      code: 'LEARNING_RESET',
      category: 'LEARNING',
      explanation: 'Significant edit — the learning phase restarts and its event counter is cleared. Expect weaker efficiency until it exits.',
      metadata: { reason: learningResetReason(decision) },
    });
  }
  state.learning = learning;

  // ── Step 4: If paused, zero delivery ──────────────────────────────────────
  if (decision.type === 'PAUSE') {
    return {
      snapshot: createZeroDaySnapshot(currentDay, state),
      effectiveState: applyEventModifiers(state, activeToday),
      modelled: { medianCpm: 0, ctrPercent: 0, conversionRatePercent: 0 },
      newEvents: eventResult.newEvents,
      nextActiveEvents: eventResult.nextActiveEvents,
      ruleEffects,
      campaignCompleted: currentDay >= config.durationDays,
    };
  }

  // ── Step 5: Update stable-day count, creative age, offer ──────────────────
  const difficulty = DIFFICULTY_SETTINGS[config.difficulty];
  const fatigueThreshold = difficulty.fatigueThreshold;

  if (!decisionResult.learningReset) {
    state.learningDays = Math.min(state.learningDays + 1, 7);
  }

  if (decision.type !== 'REFRESH_CREATIVE') {
    state.creativeAgeDays += 1;
  }

  if (state.activeOffer) {
    state.activeOffer = { ...state.activeOffer, daysRemaining: state.activeOffer.daysRemaining - 1 };
    if (state.activeOffer.daysRemaining <= 0) {
      state.averageOrderValue = state.activeOffer.originalAOV;
      state.offerStrength = clamp(state.offerStrength - 15, 0, 100);
      state.activeOffer = undefined;
      ruleEffects.push({
        code: 'OFFER_EXPIRED',
        category: 'CONVERSION',
        explanation: 'Offer has expired. AOV restored to original value.',
        metadata: {},
      });
    }
  }

  // ── Step 6: Calculate CPM (PRD §14.A), drawn log-normal around the median ─
  const cpmInputs = applyEventModifiers(state, activeToday);
  const competitionMultiplier = calcCompetitionMultiplier(cpmInputs.competitionPressure);
  const seasonalityCpmMultiplier = calcSeasonalityCpmMultiplier(cpmInputs.seasonalityIndex);
  // With the Conversions API on, learning penalties shrink (better optimisation signal; teaching device).
  const learningPenalty = (m: number) => (cpmInputs.capiEnabled ? 1 + (m - 1) * CAPI_LEARNING_PENALTY_SCALE : m);
  const learningCpmMultiplier = learningPenalty(LEARNING_CPM_MULTIPLIER[learning.phase]);
  const shockMultiplier = 1 + (cpmInputs.cpmShockPercent ?? 0) / 100;
  const tierMultiplier = config.d2c && cpmInputs.tierMix ? tierCpmMultiplier(cpmInputs.tierMix, config.d2c.tierMix) : 1;
  const budgetPressureMultiplier = calcBudgetPressureMultiplier(state.dailyBudget, config.baselineDailyBudget);

  const medianCpm = config.baseMetrics.baseCpm
    * competitionMultiplier
    * seasonalityCpmMultiplier
    * learningCpmMultiplier
    * budgetPressureMultiplier
    * shockMultiplier
    * tierMultiplier;
  const drawnCpm = sampleLogNormal(createRng(seed, 'cpm', currentDay), medianCpm, CPM_DAILY_SIGMA);

  // ── Step 7: Calculate spend and impressions ───────────────────────────────
  const remainingBudget = config.totalBudget - cumulativeSpend;
  const remainingActiveDays = config.durationDays - currentDay + 1;
  const plannedSpend = Math.min(
    state.dailyBudget,
    Math.ceil((remainingBudget / remainingActiveDays) * 1.15),
  );
  const dailySpend = Math.max(Math.min(plannedSpend, remainingBudget), 0);

  const impressions = drawnCpm > 0 ? Math.floor((dailySpend / drawnCpm) * 1000) : 0;
  const cpm = impressions > 0 ? (dailySpend / impressions) * 1000 : 0;

  ruleEffects.push({
    code: 'CPM_CALCULATION',
    category: 'DELIVERY',
    magnitude: cpm,
    explanation: `CPM: ₹${cpm.toFixed(2)} (modelled median ₹${medianCpm.toFixed(2)} = base ₹${config.baseMetrics.baseCpm} × competition ${competitionMultiplier.toFixed(3)} × seasonality ${seasonalityCpmMultiplier.toFixed(3)} × learning ${learningCpmMultiplier.toFixed(3)} × budget pressure ${budgetPressureMultiplier.toFixed(3)} × market shock ${shockMultiplier.toFixed(3)} × city-tier mix ${tierMultiplier.toFixed(3)}; daily variation applied)`,
    metadata: {
      baseCpm: config.baseMetrics.baseCpm,
      medianCpm,
      competitionMultiplier,
      seasonalityCpmMultiplier,
      learningCpmMultiplier,
      budgetPressureMultiplier,
      learningPhase: learning.phase,
      shockMultiplier,
      tierMultiplier,
    },
  });

  ruleEffects.push({
    code: 'SPEND_CALCULATION',
    category: 'DELIVERY',
    magnitude: dailySpend,
    explanation: `Daily spend: ₹${dailySpend.toFixed(2)} (budget: ₹${state.dailyBudget.toFixed(0)}/day, remaining: ₹${remainingBudget.toFixed(0)}, ${remainingActiveDays} days left)`,
    metadata: { dailySpend, remainingBudget, remainingActiveDays, plannedSpend },
  });

  // ── Step 8: Calculate reach/frequency (PRD §14.B) ─────────────────────────
  const priorFrequency = state.cumulativeReach > 0
    ? state.cumulativeImpressions / state.cumulativeReach
    : 0;
  const audienceSaturation = clamp(state.cumulativeReach / state.audienceSize, 0, 1);
  const uniqueShare = calcUniqueShare(priorFrequency, audienceSaturation);
  const incrementalReach = Math.min(
    Math.floor(impressions * uniqueShare),
    Math.max(state.audienceSize - state.cumulativeReach, 0),
  );

  state.cumulativeReach += incrementalReach;
  state.cumulativeImpressions += impressions;

  const frequency = state.cumulativeReach > 0
    ? state.cumulativeImpressions / state.cumulativeReach
    : 0;

  // Fatigue update (PRD §14.B) — on the base state
  const fatigueGrowth = calcFatigueGrowth(frequency, fatigueThreshold, state.creativeAgeDays, audienceSaturation);
  const fatigueRecovery = calcFatigueRecovery(decision.type === 'REFRESH_CREATIVE');
  state.creativeFatigue = clamp(
    state.creativeFatigue + fatigueGrowth - fatigueRecovery,
    CLAMPS.FATIGUE_MIN,
    CLAMPS.FATIGUE_MAX,
  );

  if (fatigueGrowth > 2) {
    ruleEffects.push({
      code: 'FATIGUE_GROWING',
      category: 'FATIGUE',
      magnitude: state.creativeFatigue,
      explanation: `Creative fatigue rising to ${state.creativeFatigue.toFixed(1)} (frequency ${frequency.toFixed(2)} vs threshold ${fatigueThreshold}, creative age ${state.creativeAgeDays} days).`,
      metadata: { fatigueGrowth, frequency, fatigueThreshold, creativeAgeDays: state.creativeAgeDays },
    });
  }

  // Effective state for engagement and conversion (includes the updated fatigue)
  const effective = applyEventModifiers(state, activeToday);

  // ── Step 9: CTR/clicks (PRD §14.C) — clicks ~ Binomial(impressions, CTR) ─
  const creativeMultiplier = calcCreativeMultiplier(effective.creativeQuality);
  const audienceClickMultiplier = calcAudienceClickMultiplier(effective.audienceFit);
  const offerClickMultiplier = calcOfferClickMultiplier(effective.offerStrength);
  const brandClickMultiplier = calcBrandClickMultiplier(effective.brandAwareness);
  const fatigueCtrMultiplier = calcFatigueCtrMultiplier(effective.creativeFatigue);
  const seasonalityCtrMultiplier = calcSeasonalityCtrMultiplier(effective.seasonalityIndex);

  const modelledCtrPercent = clamp(
    config.baseMetrics.baseCtrPercent
      * creativeMultiplier
      * audienceClickMultiplier
      * offerClickMultiplier
      * brandClickMultiplier
      * fatigueCtrMultiplier
      * seasonalityCtrMultiplier,
    CLAMPS.CTR_MIN,
    CLAMPS.CTR_MAX,
  );

  const clicks = sampleBinomial(createRng(seed, 'clicks', currentDay), impressions, modelledCtrPercent / 100);
  const ctrPercent = impressions > 0 ? (clicks / impressions) * 100 : 0;
  const cpc = clicks > 0 ? dailySpend / clicks : 0;

  // ── Step 10: CVR/purchases (PRD §14.D) — purchases ~ Binomial(clicks, CVR) ─
  const landingMultiplier = calcLandingMultiplier(effective.landingPageQuality);
  const audienceConversionMultiplier = calcAudienceConversionMultiplier(effective.audienceFit);
  const offerConversionMultiplier = calcOfferConversionMultiplier(effective.offerStrength);
  const brandConversionMultiplier = calcBrandConversionMultiplier(effective.brandAwareness);
  const seasonalityConversionMultiplier = calcSeasonalityConversionMultiplier(effective.seasonalityIndex);
  const learningConversionMultiplier = learningPenalty(LEARNING_CVR_MULTIPLIER[learning.phase]);
  const prepaidPushMultiplier = PREPAID_PUSH_EFFECTS[(effective.prepaidDiscountPercent ?? 0) as 0 | 5 | 10]?.cvrMultiplier ?? 1;
  const creativeQualifiedClickMultiplier = calcCreativeQualifiedClickMultiplier(effective.creativeQuality);

  const modelledCvrPercent = clamp(
    config.baseMetrics.baseConversionRatePercent
      * landingMultiplier
      * audienceConversionMultiplier
      * offerConversionMultiplier
      * brandConversionMultiplier
      * seasonalityConversionMultiplier
      * learningConversionMultiplier
      * creativeQualifiedClickMultiplier
      * prepaidPushMultiplier,
    CLAMPS.CVR_MIN,
    CLAMPS.CVR_MAX,
  );

  let purchases = sampleBinomial(createRng(seed, 'purchases', currentDay), clicks, modelledCvrPercent / 100);

  // Apply purchase cap from events active today
  const purchaseCap = activeToday
    .filter(ae => ae.purchaseCap !== undefined)
    .reduce((min, ae) => Math.min(min, ae.purchaseCap!), Infinity);
  if (isFinite(purchaseCap)) {
    purchases = Math.min(purchases, purchaseCap);
  }

  // `purchases` above are TRUE orders. For India D2C briefs the platform reports
  // only part of them (attribution × tracking health), and the store sees
  // COD/prepaid, returns and delivered contribution.
  let platformPurchases = purchases;
  let revenue = purchases * effective.averageOrderValue;
  let d2cResult: D2cDayResult | undefined;
  if (config.d2c) {
    const { platformPurchaseValue, ...storeView } = computeD2cDay({
      seed,
      day: currentDay,
      orders: purchases,
      state: effective,
      d2c: config.d2c,
      price: effective.averageOrderValue,
      spend: dailySpend,
    });
    d2cResult = storeView;
    platformPurchases = storeView.reportedPurchases;
    revenue = platformPurchases * platformPurchaseValue;
  }

  // Ads-dashboard KPIs use what the platform reports.
  const conversionRatePercent = clicks > 0 ? (platformPurchases / clicks) * 100 : 0;
  const cpa = platformPurchases > 0 ? dailySpend / platformPurchases : null;
  const roas = dailySpend > 0 ? revenue / dailySpend : 0;

  // ── Step 11: Advance the learning phase on today's optimisation events ───
  // The platform optimises on the events it receives.
  const learningStep = advanceLearning(learning, platformPurchases);
  state.learning = learningStep.status;
  if (learningStep.transition === 'EXITED_LEARNING') {
    ruleEffects.push({
      code: 'LEARNING_EXITED',
      category: 'LEARNING',
      explanation: 'Learning phase complete: about 50 optimisation events in the last 7 days. Delivery is now stable.',
      metadata: { eventWindow: learningStep.status.eventWindow },
    });
  } else if (learningStep.transition === 'BECAME_LIMITED') {
    ruleEffects.push({
      code: 'LEARNING_LIMITED',
      category: 'LEARNING',
      explanation: 'Learning Limited: 7 days without reaching about 50 optimisation events. Consider a larger budget, a broader audience or a more frequent optimisation event.',
      metadata: { eventWindow: learningStep.status.eventWindow },
    });
  }

  // ── Step 12: Validate KPI invariants ──────────────────────────────────────
  const validation = validateKpiInvariants(
    dailySpend, impressions, state.cumulativeReach, clicks, purchases, state.audienceSize,
  );
  if (!validation.valid) {
    ruleEffects.push({
      code: 'KPI_INVARIANT_VIOLATION',
      category: 'DELIVERY',
      explanation: `KPI invariant violated: ${validation.violations.join('; ')}`,
      metadata: { violations: validation.violations },
    });
  }

  const snapshot: DaySnapshot = {
    dayNumber: currentDay,
    spend: dailySpend,
    impressions,
    reach: incrementalReach,
    clicks,
    purchases: platformPurchases,
    revenue,
    cpm,
    ctrPercent,
    cpc,
    conversionRatePercent,
    cpa,
    roas,
    frequency,
    hiddenState: state,
    ...(d2cResult ? { d2c: d2cResult } : {}),
  };

  return {
    snapshot,
    effectiveState: effective,
    modelled: { medianCpm, ctrPercent: modelledCtrPercent, conversionRatePercent: modelledCvrPercent },
    newEvents: eventResult.newEvents,
    nextActiveEvents: eventResult.nextActiveEvents,
    ruleEffects,
    campaignCompleted: currentDay >= config.durationDays,
  };
}

/**
 * Create a zero-delivery snapshot for paused days.
 */
function createZeroDaySnapshot(dayNumber: number, hiddenState: HiddenState): DaySnapshot {
  return {
    dayNumber,
    spend: 0,
    impressions: 0,
    reach: 0,
    clicks: 0,
    purchases: 0,
    revenue: 0,
    cpm: 0,
    ctrPercent: 0,
    cpc: 0,
    conversionRatePercent: 0,
    cpa: null,
    roas: 0,
    frequency: hiddenState.cumulativeReach > 0
      ? hiddenState.cumulativeImpressions / hiddenState.cumulativeReach
      : 0,
    hiddenState,
  };
}

/**
 * Create the Day 0 snapshot (configuration only, no delivery).
 */
export function createDayZeroSnapshot(config: CampaignConfigSnapshot): DaySnapshot {
  return {
    dayNumber: 0,
    spend: 0,
    impressions: 0,
    reach: 0,
    clicks: 0,
    purchases: 0,
    revenue: 0,
    cpm: 0,
    ctrPercent: 0,
    cpc: 0,
    conversionRatePercent: 0,
    cpa: null,
    roas: 0,
    frequency: 0,
    hiddenState: { ...config.initialHiddenState },
  };
}

/**
 * Run a complete no-decision dry run of a campaign for validation.
 * Uses the same event carry-over as live play. Returns all day snapshots.
 */
export function dryRun(config: CampaignConfigSnapshot, seed: string = DRY_RUN_SEED): DaySnapshot[] {
  const snapshots: DaySnapshot[] = [];
  let activeEvents: ActiveEvent[] = [];
  let cumulativeSpend = 0;
  let priorSnapshot = createDayZeroSnapshot(config);

  for (let day = 1; day <= config.durationDays; day++) {
    const result = simulateDay({
      config,
      priorSnapshot,
      decision: { type: 'DO_NOTHING', payload: { type: 'DO_NOTHING' } },
      activeEvents,
      currentDay: day,
      cumulativeSpend,
      decisions: [],
      seed,
    });

    snapshots.push(result.snapshot);
    priorSnapshot = result.snapshot;
    cumulativeSpend += result.snapshot.spend;
    activeEvents = result.nextActiveEvents;
  }

  return snapshots;
}
