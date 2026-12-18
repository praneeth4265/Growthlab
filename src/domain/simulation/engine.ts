// ─── Core Simulation Engine ──────────────────────────────────────────────────
// PRD §12 — Daily execution order, §14 — Deterministic rules
// Pure function: no DB, no React, no HTTP, no Math.random(), no clock

import type {
  SimulationInput,
  SimulationOutput,
  DaySnapshot,
  HiddenState,
  RuleEffectOutput,
  CampaignConfigSnapshot,
  ActiveEvent,
} from './types';
import { DIFFICULTY_SETTINGS, CLAMPS } from './constants';
import {
  clamp,
  calcCompetitionMultiplier,
  calcSeasonalityCpmMultiplier,
  calcLearningCpmMultiplier,
  calcBudgetPressureMultiplier,
  calcUniqueShare,
  calcFatigueGrowth,
  calcFatigueRecovery,
  calcCreativeMultiplier,
  calcAudienceClickMultiplier,
  calcOfferClickMultiplier,
  calcBrandClickMultiplier,
  calcFatigueCtrMultiplier,
  calcLearningCtrMultiplier,
  calcSeasonalityCtrMultiplier,
  calcLandingMultiplier,
  calcAudienceConversionMultiplier,
  calcOfferConversionMultiplier,
  calcBrandConversionMultiplier,
  calcSeasonalityConversionMultiplier,
  calcLearningConversionMultiplier,
  calcCreativeQualifiedClickMultiplier,
  validateKpiInvariants,
} from './metrics';
import { applyDecision } from './decisions';
import { resolveEvents, applyEventModifiers } from './events';

/**
 * Execute one simulation day.
 * PRD §12 daily execution order:
 * 1. Validate status/action (server side, before calling the engine)
 * 2. Apply prior-day decision
 * 3. Resolve events
 * 4. If paused: persist zero delivery and stop
 * 5. Update learning, creative age, fatigue, saturation
 * 6. Calculate CPM
 * 7. Calculate spend and impressions
 * 8. Calculate reach/frequency
 * 9. Calculate CTR/clicks
 * 10. Calculate CVR/purchases/revenue/CPA/ROAS
 * 11. Build rule-effect ledger
 * 12. Return results for persistence
 *
 * State model: `state` is the BASE hidden state that is persisted day to day.
 * Event effects are never written into it. Metric inputs are read from the
 * EFFECTIVE state (base + active event modifiers), so an event's effect ends
 * when the event expires.
 */
export function simulateDay(input: SimulationInput): SimulationOutput {
  const { config, priorSnapshot, decision, activeEvents, currentDay, cumulativeSpend } = input;
  const ruleEffects: RuleEffectOutput[] = [];

  // ── Step 2: Apply prior-day decision ──────────────────────────────────────
  const decisionResult = applyDecision(decision, priorSnapshot.hiddenState, config.baselineDailyBudget);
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

  // ── Step 4: If paused, zero delivery ──────────────────────────────────────
  if (decision.type === 'PAUSE') {
    return {
      snapshot: createZeroDaySnapshot(currentDay, state),
      effectiveState: applyEventModifiers(state, activeToday),
      newEvents: eventResult.newEvents,
      nextActiveEvents: eventResult.nextActiveEvents,
      ruleEffects,
      campaignCompleted: currentDay >= config.durationDays,
    };
  }

  // ── Step 5: Update learning, creative age, fatigue, saturation ────────────
  const difficulty = DIFFICULTY_SETTINGS[config.difficulty];
  const fatigueThreshold = difficulty.fatigueThreshold;

  // Learning update (PRD §14.E)
  if (decisionResult.learningReset) {
    state.learningDays = 0;
    ruleEffects.push({
      code: 'LEARNING_RESET',
      category: 'LEARNING',
      explanation: 'Learning phase reset — expect temporary efficiency reduction.',
      metadata: { reason: decision.type },
    });
  } else {
    state.learningDays = Math.min(state.learningDays + 1, 7);
  }

  // Creative age
  if (decision.type !== 'REFRESH_CREATIVE') {
    state.creativeAgeDays += 1;
  }

  // Offer expiry
  if (state.activeOffer) {
    state.activeOffer = { ...state.activeOffer, daysRemaining: state.activeOffer.daysRemaining - 1 };
    if (state.activeOffer.daysRemaining <= 0) {
      // Restore AOV, reduce offer strength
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

  // ── Step 6: Calculate CPM (PRD §14.A) ─────────────────────────────────────
  const cpmInputs = applyEventModifiers(state, activeToday);
  const competitionMultiplier = calcCompetitionMultiplier(cpmInputs.competitionPressure);
  const seasonalityCpmMultiplier = calcSeasonalityCpmMultiplier(cpmInputs.seasonalityIndex);
  const learningCpmMultiplier = calcLearningCpmMultiplier(cpmInputs.learningDays);
  const budgetPressureMultiplier = calcBudgetPressureMultiplier(state.dailyBudget, config.baselineDailyBudget);

  const cpm = config.baseMetrics.baseCpm
    * competitionMultiplier
    * seasonalityCpmMultiplier
    * learningCpmMultiplier
    * budgetPressureMultiplier;

  ruleEffects.push({
    code: 'CPM_CALCULATION',
    category: 'DELIVERY',
    magnitude: cpm,
    explanation: `CPM: ₹${cpm.toFixed(2)} = base ₹${config.baseMetrics.baseCpm} × competition ${competitionMultiplier.toFixed(3)} × seasonality ${seasonalityCpmMultiplier.toFixed(3)} × learning ${learningCpmMultiplier.toFixed(3)} × budget pressure ${budgetPressureMultiplier.toFixed(3)}`,
    metadata: {
      baseCpm: config.baseMetrics.baseCpm,
      competitionMultiplier,
      seasonalityCpmMultiplier,
      learningCpmMultiplier,
      budgetPressureMultiplier,
    },
  });

  // ── Step 7: Calculate spend and impressions ───────────────────────────────
  const remainingBudget = config.totalBudget - cumulativeSpend;
  const remainingActiveDays = config.durationDays - currentDay + 1;
  const plannedSpend = Math.min(
    state.dailyBudget,
    Math.ceil((remainingBudget / remainingActiveDays) * 1.15),
  );
  const dailySpend = Math.max(Math.min(plannedSpend, remainingBudget), 0);

  const impressions = cpm > 0 ? Math.floor((dailySpend / cpm) * 1000) : 0;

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

  // ── Step 9: Calculate CTR/clicks (PRD §14.C) ─────────────────────────────
  const creativeMultiplier = calcCreativeMultiplier(effective.creativeQuality);
  const audienceClickMultiplier = calcAudienceClickMultiplier(effective.audienceFit);
  const offerClickMultiplier = calcOfferClickMultiplier(effective.offerStrength);
  const brandClickMultiplier = calcBrandClickMultiplier(effective.brandAwareness);
  const fatigueCtrMultiplier = calcFatigueCtrMultiplier(effective.creativeFatigue);
  const learningCtrMultiplier = calcLearningCtrMultiplier(effective.learningDays);
  const seasonalityCtrMultiplier = calcSeasonalityCtrMultiplier(effective.seasonalityIndex);

  const ctrPercent = clamp(
    config.baseMetrics.baseCtrPercent
      * creativeMultiplier
      * audienceClickMultiplier
      * offerClickMultiplier
      * brandClickMultiplier
      * fatigueCtrMultiplier
      * learningCtrMultiplier
      * seasonalityCtrMultiplier,
    CLAMPS.CTR_MIN,
    CLAMPS.CTR_MAX,
  );

  const clicks = Math.floor(impressions * ctrPercent / 100);
  const cpc = clicks > 0 ? dailySpend / clicks : 0;

  // ── Step 10: Calculate CVR/purchases/revenue/CPA/ROAS (PRD §14.D) ────────
  const landingMultiplier = calcLandingMultiplier(effective.landingPageQuality);
  const audienceConversionMultiplier = calcAudienceConversionMultiplier(effective.audienceFit);
  const offerConversionMultiplier = calcOfferConversionMultiplier(effective.offerStrength);
  const brandConversionMultiplier = calcBrandConversionMultiplier(effective.brandAwareness);
  const seasonalityConversionMultiplier = calcSeasonalityConversionMultiplier(effective.seasonalityIndex);
  const learningConversionMultiplier = calcLearningConversionMultiplier(effective.learningDays);
  const creativeQualifiedClickMultiplier = calcCreativeQualifiedClickMultiplier(effective.creativeQuality);

  const conversionRatePercent = clamp(
    config.baseMetrics.baseConversionRatePercent
      * landingMultiplier
      * audienceConversionMultiplier
      * offerConversionMultiplier
      * brandConversionMultiplier
      * seasonalityConversionMultiplier
      * learningConversionMultiplier
      * creativeQualifiedClickMultiplier,
    CLAMPS.CVR_MIN,
    CLAMPS.CVR_MAX,
  );

  let purchases = Math.floor(clicks * conversionRatePercent / 100);

  // Apply purchase cap from events active today
  const purchaseCap = activeToday
    .filter(ae => ae.purchaseCap !== undefined)
    .reduce((min, ae) => Math.min(min, ae.purchaseCap!), Infinity);
  if (isFinite(purchaseCap)) {
    purchases = Math.min(purchases, purchaseCap);
  }

  const revenue = purchases * effective.averageOrderValue;
  const cpa = purchases > 0 ? dailySpend / purchases : null;
  const roas = dailySpend > 0 ? revenue / dailySpend : 0;

  // ── Step 11: Validate KPI invariants ──────────────────────────────────────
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

  // ── Build snapshot ────────────────────────────────────────────────────────
  const snapshot: DaySnapshot = {
    dayNumber: currentDay,
    spend: dailySpend,
    impressions,
    reach: incrementalReach,
    clicks,
    purchases,
    revenue,
    cpm,
    ctrPercent,
    cpc,
    conversionRatePercent,
    cpa,
    roas,
    frequency,
    hiddenState: state,
  };

  return {
    snapshot,
    effectiveState: effective,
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
export function dryRun(config: CampaignConfigSnapshot): DaySnapshot[] {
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
    });

    snapshots.push(result.snapshot);
    priorSnapshot = result.snapshot;
    cumulativeSpend += result.snapshot.spend;
    activeEvents = result.nextActiveEvents;
  }

  return snapshots;
}
