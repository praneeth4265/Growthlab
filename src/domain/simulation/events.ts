// ─── Event Engine ────────────────────────────────────────────────────────────
// PRD §17 — Events modify inputs, never KPI outputs directly.
//
// Events never mutate the persisted (base) hidden state. Each day the engine
// computes an *effective* state = base state + the modifiers of every event
// active that day. When an event expires its modifiers simply stop being
// applied, so its effect reverses automatically.

import type {
  EventDefinition,
  ActiveEvent,
  EventOccurrence,
  HiddenState,
  DaySnapshot,
  RuleEffectOutput,
} from './types';
import { clamp } from './metrics';

/** Hidden variables that live on a 0..100 scale. */
const SCORE_VARS: ReadonlyArray<keyof HiddenState> = [
  'creativeQuality',
  'creativeFatigue',
  'audienceFit',
  'competitionPressure',
  'landingPageQuality',
  'offerStrength',
  'brandAwareness',
];

/** Allowed range of the seasonality index (100 = normal). */
const SEASONALITY_MIN = 70;
const SEASONALITY_MAX = 140;

export interface EventResolution {
  /** Events that triggered on `currentDay`. */
  newEvents: EventOccurrence[];
  /** Every event whose modifiers apply on `currentDay` (carried over + new). */
  activeToday: ActiveEvent[];
  /** Events still active on the following day, with `daysRemaining` decremented. */
  nextActiveEvents: ActiveEvent[];
  ruleEffects: RuleEffectOutput[];
}

/**
 * Resolve events for a given day.
 *
 * `activeEvents` are events that triggered on earlier days and still apply on
 * `currentDay` (`daysRemaining` counts today). An event with `durationDays = D`
 * that triggers on day N applies on days N..N+D-1.
 *
 * Pure: does not modify `hiddenState`.
 */
export function resolveEvents(
  eventDefinitions: EventDefinition[],
  activeEvents: ActiveEvent[],
  currentDay: number,
  hiddenState: HiddenState,
  priorSnapshot: DaySnapshot | null,
  decisions: Array<{ dayNumber: number; type: string }>,
): EventResolution {
  const newEvents: EventOccurrence[] = [];
  const ruleEffects: RuleEffectOutput[] = [];
  const carried = activeEvents.filter(ae => ae.daysRemaining > 0);

  // 1. Check for newly triggered events
  for (const def of eventDefinitions) {
    // Skip if already active
    if (carried.some(ae => ae.key === def.key)) continue;

    let shouldTrigger = false;

    if (def.triggerType === 'SCHEDULED' && def.scheduledDay === currentDay) {
      shouldTrigger = true;
    }

    if (def.triggerType === 'CONDITIONAL' && def.condition && priorSnapshot) {
      shouldTrigger = evaluateCondition(def.condition, priorSnapshot, hiddenState, decisions, currentDay);
    }

    if (shouldTrigger) {
      newEvents.push({
        eventKey: def.key,
        triggerType: def.triggerType,
        visibleHeadline: def.visibleHeadline,
        stateDelta: def.stateDelta,
        durationDays: def.durationDays,
      });

      ruleEffects.push({
        code: `EVENT_${def.key.toUpperCase()}`,
        category: 'EVENT',
        explanation: def.visibleHeadline,
        metadata: { eventKey: def.key, duration: def.durationDays },
      });
    }
  }

  // 2. Everything that applies today
  const activeToday: ActiveEvent[] = [
    ...carried.map(ae => ({ ...ae })),
    ...newEvents.map(ne => {
      const def = eventDefinitions.find(d => d.key === ne.eventKey)!;
      return {
        key: ne.eventKey,
        stateDelta: def.stateDelta,
        stateMultipliers: def.stateMultipliers,
        daysRemaining: def.durationDays,
        purchaseCap: def.purchaseCap,
      };
    }),
  ];

  // 3. What carries over to tomorrow
  const nextActiveEvents = activeToday
    .map(ae => ({ ...ae, daysRemaining: ae.daysRemaining - 1 }))
    .filter(ae => ae.daysRemaining > 0);

  return { newEvents, activeToday, nextActiveEvents, ruleEffects };
}

/**
 * Compute the effective hidden state for a day: base state plus the deltas,
 * then the multipliers, of every active event. Clamped once at the end.
 * Pure: returns a new object and never modifies `base`.
 */
export function applyEventModifiers(base: HiddenState, events: ActiveEvent[]): HiddenState {
  const effective: HiddenState = { ...base };
  if (base.activeOffer) effective.activeOffer = { ...base.activeOffer };

  for (const event of events) {
    for (const [key, delta] of Object.entries(event.stateDelta)) {
      const k = key as keyof HiddenState;
      if (typeof effective[k] === 'number' && typeof delta === 'number') {
        (effective[k] as number) = (effective[k] as number) + delta;
      }
    }
  }

  for (const event of events) {
    if (!event.stateMultipliers) continue;
    for (const [key, multiplier] of Object.entries(event.stateMultipliers)) {
      const k = key as keyof HiddenState;
      if (typeof effective[k] === 'number' && typeof multiplier === 'number') {
        (effective[k] as number) = (effective[k] as number) * multiplier;
      }
    }
  }

  for (const k of SCORE_VARS) {
    (effective[k] as number) = clamp(effective[k] as number, 0, 100);
  }
  effective.seasonalityIndex = clamp(effective.seasonalityIndex, SEASONALITY_MIN, SEASONALITY_MAX);
  effective.audienceSize = Math.max(effective.audienceSize, 0);
  effective.averageOrderValue = Math.max(effective.averageOrderValue, 0);

  // India D2C fields (present only when the config has a D2C layer)
  if (effective.codShare !== undefined) effective.codShare = clamp(effective.codShare, 0, 1);
  if (effective.attributionFactor !== undefined) effective.attributionFactor = clamp(effective.attributionFactor, 0, 1);
  if (effective.pixelHealth !== undefined) effective.pixelHealth = clamp(effective.pixelHealth, 0, 1);
  if (effective.cpmShockPercent !== undefined) effective.cpmShockPercent = clamp(effective.cpmShockPercent, -50, 200);
  if (effective.rtoSurgePercent !== undefined) effective.rtoSurgePercent = Math.max(effective.rtoSurgePercent, 0);
  if (effective.prepaidDiscountPercent !== undefined) effective.prepaidDiscountPercent = clamp(effective.prepaidDiscountPercent, 0, 90);

  return effective;
}

/**
 * Rebuild the events that carry over into `day` from stored occurrences.
 * An occurrence that triggered on day N with duration D applies on days
 * N..N+D-1. Occurrences that trigger on `day` itself are not included:
 * `resolveEvents` creates those.
 */
export function activeEventsForDay(
  occurrences: Array<{
    dayNumber: number;
    eventKey: string;
    durationDays: number;
    stateDelta: Partial<Record<keyof HiddenState, number>>;
  }>,
  eventDefinitions: EventDefinition[],
  day: number,
): ActiveEvent[] {
  return occurrences
    .filter(o => o.dayNumber < day && o.dayNumber + o.durationDays > day)
    .map(o => {
      const def = eventDefinitions.find(d => d.key === o.eventKey);
      return {
        key: o.eventKey,
        stateDelta: o.stateDelta,
        stateMultipliers: def?.stateMultipliers,
        daysRemaining: o.dayNumber + o.durationDays - day,
        purchaseCap: def?.purchaseCap,
      };
    });
}

/**
 * Evaluate a conditional event trigger.
 */
function evaluateCondition(
  condition: {
    metric: string;
    operator: string;
    threshold: number;
    additionalCheck?: string;
  },
  priorSnapshot: DaySnapshot,
  hiddenState: HiddenState,
  decisions: Array<{ dayNumber: number; type: string }>,
  currentDay: number,
): boolean {
  // Get the metric value
  const value = getMetricValue(condition.metric, priorSnapshot, hiddenState);
  if (value === null) return false;

  // Check the comparison
  let comparisonPassed = false;
  switch (condition.operator) {
    case '>':  comparisonPassed = value > condition.threshold; break;
    case '<':  comparisonPassed = value < condition.threshold; break;
    case '>=': comparisonPassed = value >= condition.threshold; break;
    case '<=': comparisonPassed = value <= condition.threshold; break;
    case '==': comparisonPassed = value === condition.threshold; break;
  }

  if (!comparisonPassed) return false;

  // Check additional conditions
  if (condition.additionalCheck === 'NO_REFRESH_IN_FIVE_ACTIVE_DAYS') {
    const recentRefresh = decisions
      .filter(d => d.type === 'REFRESH_CREATIVE' && d.dayNumber >= currentDay - 5)
      .length > 0;
    if (recentRefresh) return false;
  }

  return true;
}

/**
 * Get a metric value from snapshot or hidden state.
 */
function getMetricValue(
  metric: string,
  snapshot: DaySnapshot,
  hiddenState: HiddenState,
): number | null {
  // Check snapshot KPIs
  const snapshotMetrics: Record<string, number | null> = {
    spend: snapshot.spend,
    impressions: snapshot.impressions,
    reach: snapshot.reach,
    clicks: snapshot.clicks,
    purchases: snapshot.purchases,
    revenue: snapshot.revenue,
    cpm: snapshot.cpm,
    ctrPercent: snapshot.ctrPercent,
    cpc: snapshot.cpc,
    conversionRatePercent: snapshot.conversionRatePercent,
    cpa: snapshot.cpa,
    roas: snapshot.roas,
    frequency: snapshot.frequency,
  };

  if (metric in snapshotMetrics) {
    return snapshotMetrics[metric] ?? null;
  }

  // Check hidden state
  const hiddenMetrics: Record<string, number> = {
    creativeQuality: hiddenState.creativeQuality,
    creativeFatigue: hiddenState.creativeFatigue,
    audienceFit: hiddenState.audienceFit,
    audienceSize: hiddenState.audienceSize,
    competitionPressure: hiddenState.competitionPressure,
    seasonalityIndex: hiddenState.seasonalityIndex,
    landingPageQuality: hiddenState.landingPageQuality,
    offerStrength: hiddenState.offerStrength,
    brandAwareness: hiddenState.brandAwareness,
    learningDays: hiddenState.learningDays,
    creativeAgeDays: hiddenState.creativeAgeDays,
  };

  return hiddenMetrics[metric] ?? null;
}

/**
 * Validate event definitions for a scenario.
 */
export function validateEventDefinitions(
  events: EventDefinition[],
  totalDays: number,
): string[] {
  const errors: string[] = [];

  for (const event of events) {
    // Check scheduled day is in range
    if (event.triggerType === 'SCHEDULED') {
      if (!event.scheduledDay || event.scheduledDay < 1 || event.scheduledDay > totalDays) {
        errors.push(`Event "${event.key}": scheduled day ${event.scheduledDay} out of range (1-${totalDays}).`);
      }
    }

    // Check conditional has a condition
    if (event.triggerType === 'CONDITIONAL' && !event.condition) {
      errors.push(`Event "${event.key}": conditional event must have a condition.`);
    }

    // Check duration
    if (event.durationDays < 1) {
      errors.push(`Event "${event.key}": duration must be >= 1.`);
    }

    // Check purchase cap
    if (event.purchaseCap !== undefined && event.purchaseCap < 0) {
      errors.push(`Event "${event.key}": purchase cap cannot be negative.`);
    }

    // Check state delta values are within bounds
    for (const [key, value] of Object.entries(event.stateDelta)) {
      if ((SCORE_VARS as string[]).includes(key) && typeof value === 'number') {
        if (Math.abs(value) > 100) {
          errors.push(`Event "${event.key}": state delta for ${key} (${value}) exceeds bounds.`);
        }
      }
    }

    // Multipliers must be positive
    for (const [key, value] of Object.entries(event.stateMultipliers ?? {})) {
      if (typeof value === 'number' && value <= 0) {
        errors.push(`Event "${event.key}": multiplier for ${key} must be > 0.`);
      }
    }
  }

  return errors;
}
