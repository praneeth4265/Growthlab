import { describe, it, expect } from 'vitest';
import { simulateDay, dryRun, createDayZeroSnapshot } from '../../../src/domain/simulation/engine';
import { DRY_RUN_SEED } from '../../../src/domain/simulation/constants';
import {
  activeEventsForDay,
  applyEventModifiers,
  resolveEvents,
  validateEventDefinitions,
} from '../../../src/domain/simulation/events';
import type {
  ActiveEvent,
  CampaignConfigSnapshot,
  HiddenState,
} from '../../../src/domain/simulation/types';

// Regression fixture for the bug found in the Milestone 0 review: a 3-day
// "+18 competition" event left competition permanently at 96–100, and a
// 1-day "landing −35" event drove landing quality to 0.
const config: CampaignConfigSnapshot = {
  engineVersion: '1.0.0',
  currency: 'INR',
  scenarioTitle: 'Event regression',
  industry: 'EDTECH',
  difficulty: 'MEDIUM',
  durationDays: 14,
  totalBudget: 60000,
  baselineDailyBudget: 4286,
  targets: { targetCpa: 1200, targetRoas: 2.9, targetBudgetUtilisation: 0.9 },
  baseMetrics: { baseCpm: 340, baseCtrPercent: 1.25, baseConversionRatePercent: 1.8 },
  initialHiddenState: {
    creativeQuality: 64,
    creativeFatigue: 8,
    audienceFit: 72,
    audienceSize: 180000,
    competitionPressure: 42,
    seasonalityIndex: 100,
    landingPageQuality: 70,
    offerStrength: 68,
    brandAwareness: 36,
    learningDays: 3,
    creativeAgeDays: 1,
    cumulativeReach: 0,
    cumulativeImpressions: 0,
    dailyBudget: 4286,
    averageOrderValue: 3500,
  },
  allowedActions: ['DO_NOTHING'],
  selectedEventVariantId: 'default',
  eventDefinitions: [
    {
      key: 'competitor_sale',
      triggerType: 'SCHEDULED',
      scheduledDay: 4,
      stateDelta: { competitionPressure: 18 },
      durationDays: 3,
      visibleHeadline: 'Competitor sale',
    },
    {
      key: 'checkout_friction',
      triggerType: 'SCHEDULED',
      scheduledDay: 10,
      stateDelta: { landingPageQuality: -35 },
      durationDays: 1,
      visibleHeadline: 'Checkout friction',
    },
  ],
};

type DayResult = { day: number; base: HiddenState; effective: HiddenState; roas: number };

/**
 * Run all days with no decisions.
 * 'carry'   – carry events forward with nextActiveEvents (dry run path).
 * 'rebuild' – rebuild them from stored occurrences each day (live server path).
 */
function run(mode: 'carry' | 'rebuild'): DayResult[] {
  const results: DayResult[] = [];
  const occurrences: Array<{ dayNumber: number; eventKey: string; durationDays: number; stateDelta: Partial<Record<keyof HiddenState, number>> }> = [];
  let carried: ActiveEvent[] = [];
  let prior = createDayZeroSnapshot(config);
  let spent = 0;

  for (let day = 1; day <= config.durationDays; day++) {
    const activeEvents = mode === 'carry'
      ? carried
      : activeEventsForDay(occurrences, config.eventDefinitions, day);

    const out = simulateDay({
      config,
      priorSnapshot: prior,
      decision: { type: 'DO_NOTHING', payload: { type: 'DO_NOTHING' } },
      activeEvents,
      currentDay: day,
      cumulativeSpend: spent,
      decisions: [],
      seed: DRY_RUN_SEED,
    });

    for (const ev of out.newEvents) {
      occurrences.push({ dayNumber: day, eventKey: ev.eventKey, durationDays: ev.durationDays, stateDelta: ev.stateDelta });
    }
    carried = out.nextActiveEvents;
    prior = out.snapshot;
    spent += out.snapshot.spend;
    results.push({ day, base: out.snapshot.hiddenState, effective: out.effectiveState, roas: out.snapshot.roas });
  }
  return results;
}

describe('Market events are reversible', () => {
  const days = run('carry');

  it('never writes event effects into the persisted base state', () => {
    for (const d of days) {
      expect(d.base.competitionPressure).toBe(42);
      expect(d.base.landingPageQuality).toBe(70);
    }
  });

  it('applies a 3-day event on exactly days 4, 5 and 6', () => {
    const effective = days.map(d => d.effective.competitionPressure);
    expect(effective).toEqual([42, 42, 42, 60, 60, 60, 42, 42, 42, 42, 42, 42, 42, 42]);
  });

  it('applies a 1-day event on exactly one day and then restores the value', () => {
    const effective = days.map(d => d.effective.landingPageQuality);
    expect(effective).toEqual([70, 70, 70, 70, 70, 70, 70, 70, 70, 35, 70, 70, 70, 70]);
  });

  it('keeps purchases flowing after the events end (no permanent collapse)', () => {
    // With daily randomness a single day can have zero purchases, so check days 11–14 together.
    const lateRoas = days.slice(10).reduce((sum, d) => sum + d.roas, 0);
    expect(lateRoas).toBeGreaterThan(0);
  });

  it('gives identical results whether events are carried or rebuilt from stored occurrences', () => {
    const rebuilt = run('rebuild');
    expect(rebuilt).toEqual(days);
  });

  it('dryRun matches the live path', () => {
    const snapshots = dryRun(config);
    expect(snapshots.map(s => s.roas)).toEqual(days.map(d => d.roas));
  });
});

describe('resolveEvents', () => {
  const state = config.initialHiddenState;

  it('does not modify the state passed in', () => {
    const before = JSON.stringify(state);
    resolveEvents(config.eventDefinitions, [], 4, state, createDayZeroSnapshot(config), []);
    expect(JSON.stringify(state)).toBe(before);
  });

  it('carries a 3-day event over with 2 days remaining after its first day', () => {
    const result = resolveEvents(config.eventDefinitions, [], 4, state, createDayZeroSnapshot(config), []);
    expect(result.activeToday.map(e => [e.key, e.daysRemaining])).toEqual([['competitor_sale', 3]]);
    expect(result.nextActiveEvents.map(e => [e.key, e.daysRemaining])).toEqual([['competitor_sale', 2]]);
  });

  it('drops a 1-day event the next day', () => {
    const result = resolveEvents(config.eventDefinitions, [], 10, state, createDayZeroSnapshot(config), []);
    expect(result.activeToday.map(e => e.key)).toEqual(['checkout_friction']);
    expect(result.nextActiveEvents).toEqual([]);
  });

  it('applies a carried event even on the day it is not newly triggered', () => {
    const carried: ActiveEvent[] = [{ key: 'competitor_sale', stateDelta: { competitionPressure: 18 }, daysRemaining: 1 }];
    const result = resolveEvents(config.eventDefinitions, carried, 6, state, createDayZeroSnapshot(config), []);
    expect(result.newEvents).toEqual([]);
    expect(result.activeToday.map(e => e.key)).toEqual(['competitor_sale']);
    expect(result.nextActiveEvents).toEqual([]);
  });
});

describe('activeEventsForDay', () => {
  const occurrences = [{ dayNumber: 4, eventKey: 'competitor_sale', durationDays: 3, stateDelta: { competitionPressure: 18 } }];

  it('includes an event on the days after it triggers, while it lasts', () => {
    expect(activeEventsForDay(occurrences, config.eventDefinitions, 5).map(e => e.daysRemaining)).toEqual([2]);
    expect(activeEventsForDay(occurrences, config.eventDefinitions, 6).map(e => e.daysRemaining)).toEqual([1]);
  });

  it('excludes the trigger day itself (resolveEvents creates it) and every day after it ends', () => {
    expect(activeEventsForDay(occurrences, config.eventDefinitions, 4)).toEqual([]);
    expect(activeEventsForDay(occurrences, config.eventDefinitions, 7)).toEqual([]);
  });
});

describe('applyEventModifiers', () => {
  const base = config.initialHiddenState;

  it('returns a new object and leaves the base untouched', () => {
    const effective = applyEventModifiers(base, [{ key: 'x', stateDelta: { competitionPressure: 10 }, daysRemaining: 1 }]);
    expect(effective).not.toBe(base);
    expect(base.competitionPressure).toBe(42);
    expect(effective.competitionPressure).toBe(52);
  });

  it('clamps 0..100 scores and the 70..140 seasonality index', () => {
    const effective = applyEventModifiers(base, [
      { key: 'a', stateDelta: { landingPageQuality: -500, competitionPressure: 500, seasonalityIndex: 500 }, daysRemaining: 1 },
    ]);
    expect(effective.landingPageQuality).toBe(0);
    expect(effective.competitionPressure).toBe(100);
    expect(effective.seasonalityIndex).toBe(140);
  });

  it('applies deltas before multipliers', () => {
    const effective = applyEventModifiers(base, [
      { key: 'a', stateDelta: { landingPageQuality: 10 }, stateMultipliers: { landingPageQuality: 0.5 }, daysRemaining: 1 },
    ]);
    expect(effective.landingPageQuality).toBe(40); // (70 + 10) × 0.5
  });
});

describe('validateEventDefinitions', () => {
  it('rejects multipliers of zero or below', () => {
    const errors = validateEventDefinitions([
      { key: 'bad', triggerType: 'SCHEDULED', scheduledDay: 2, stateDelta: {}, stateMultipliers: { landingPageQuality: 0 }, durationDays: 1, visibleHeadline: 'x' },
    ], 14);
    expect(errors).toHaveLength(1);
  });
});
