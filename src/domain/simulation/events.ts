// ─── Event Engine ────────────────────────────────────────────────────────────
// PRD §17 — Events modify inputs, never KPI outputs directly

import type {
  EventDefinition,
  ActiveEvent,
  EventOccurrence,
  HiddenState,
  DaySnapshot,
  RuleEffectOutput,
} from './types';
import { clamp } from './metrics';

/**
 * Resolve events for a given day.
 * Returns newly triggered events, updated active events, and rule effects.
 */
export function resolveEvents(
  eventDefinitions: EventDefinition[],
  activeEvents: ActiveEvent[],
  currentDay: number,
  hiddenState: HiddenState,
  priorSnapshot: DaySnapshot | null,
  decisions: Array<{ dayNumber: number; type: string }>,
): {
  newEvents: EventOccurrence[];
  updatedActiveEvents: ActiveEvent[];
  ruleEffects: RuleEffectOutput[];
  stateAfterEvents: HiddenState;
} {
  const newEvents: EventOccurrence[] = [];
  const ruleEffects: RuleEffectOutput[] = [];
  const state = { ...hiddenState };

  // 1. Check for newly triggered events
  for (const def of eventDefinitions) {
    // Skip if already active
    if (activeEvents.some(ae => ae.key === def.key)) continue;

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

  // 2. Combine existing active events with new ones
  const allActive: ActiveEvent[] = [
    ...activeEvents.map(ae => ({ ...ae })),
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

  // 3. Apply active event effects to hidden state
  for (const event of allActive) {
    applyEventDelta(state, event);
  }

  // 4. Decrement durations and remove expired events
  const updatedActiveEvents = allActive
    .map(ae => ({
      ...ae,
      daysRemaining: ae.daysRemaining - 1,
    }))
    .filter(ae => ae.daysRemaining > 0);

  return {
    newEvents,
    updatedActiveEvents,
    ruleEffects,
    stateAfterEvents: state,
  };
}

/**
 * Apply an event's state delta to hidden state.
 */
function applyEventDelta(state: HiddenState, event: ActiveEvent): void {
  for (const [key, delta] of Object.entries(event.stateDelta)) {
    const k = key as keyof HiddenState;
    if (typeof state[k] === 'number' && typeof delta === 'number') {
      (state[k] as number) = (state[k] as number) + delta;

      // Clamp score variables to 0..100
      const scoreVars: (keyof HiddenState)[] = [
        'creativeQuality', 'creativeFatigue', 'audienceFit',
        'competitionPressure', 'landingPageQuality', 'offerStrength', 'brandAwareness',
      ];
      if (scoreVars.includes(k)) {
        (state[k] as number) = clamp(state[k] as number, 0, 100);
      }
    }
  }

  // Apply multipliers
  if (event.stateMultipliers) {
    for (const [key, multiplier] of Object.entries(event.stateMultipliers)) {
      const k = key as keyof HiddenState;
      if (typeof state[k] === 'number' && typeof multiplier === 'number') {
        (state[k] as number) = (state[k] as number) * multiplier;
      }
    }
  }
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
      const scoreVars = ['creativeQuality', 'creativeFatigue', 'audienceFit',
        'competitionPressure', 'landingPageQuality', 'offerStrength', 'brandAwareness'];
      if (scoreVars.includes(key) && typeof value === 'number') {
        if (Math.abs(value) > 100) {
          errors.push(`Event "${event.key}": state delta for ${key} (${value}) exceeds bounds.`);
        }
      }
    }

    // Check no same-day exclusive conflicts
    const scheduledOnSameDay = events.filter(
      e => e.triggerType === 'SCHEDULED' &&
        event.triggerType === 'SCHEDULED' &&
        e.scheduledDay === event.scheduledDay &&
        e.key !== event.key,
    );
    // Allow multiple events on same day — just log for awareness
  }

  return errors;
}
