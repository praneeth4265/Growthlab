import { describe, it, expect } from 'vitest';
import { simulateDay, dryRun } from '../../../src/domain/simulation/engine';
import { calculateScore, evaluateDecision } from '../../../src/domain/simulation/scoring';
import { validateKpiInvariants } from '../../../src/domain/simulation/metrics';
import { INDUSTRY_PRESETS, DRY_RUN_SEED } from '../../../src/domain/simulation/constants';
import type { CampaignConfigSnapshot, DaySnapshot, DecisionInput, ActiveEvent } from '../../../src/domain/simulation/types';

// Mock EdTech Scenario Config
const sampleConfig: CampaignConfigSnapshot = {
  engineVersion: '1.0.0',
  currency: 'INR',
  scenarioTitle: 'EdTech Enrolment Recovery',
  industry: 'EDTECH',
  difficulty: 'MEDIUM',
  durationDays: 14,
  totalBudget: 60000,
  baselineDailyBudget: 4286,
  targets: {
    targetCpa: INDUSTRY_PRESETS.EDTECH.targetCpa,
    targetRoas: INDUSTRY_PRESETS.EDTECH.targetRoas,
    targetBudgetUtilisation: 0.90,
  },
  baseMetrics: {
    baseCpm: INDUSTRY_PRESETS.EDTECH.baseCpm,
    baseCtrPercent: INDUSTRY_PRESETS.EDTECH.baseCtrPercent,
    baseConversionRatePercent: INDUSTRY_PRESETS.EDTECH.baseConversionRatePercent,
  },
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
    creativeAgeDays: 2,
    cumulativeReach: 24000,
    cumulativeImpressions: 48000,
    dailyBudget: 4286,
    averageOrderValue: INDUSTRY_PRESETS.EDTECH.averageOrderValue,
  },
  allowedActions: [
    'DO_NOTHING',
    'REFRESH_CREATIVE',
    'CHANGE_AUDIENCE',
    'ADJUST_BUDGET',
    'IMPROVE_LANDING_PAGE',
    'LAUNCH_OFFER',
    'PAUSE',
  ],
  selectedEventVariantId: 'default',
  eventDefinitions: [
    {
      key: 'competitor_sale',
      triggerType: 'SCHEDULED',
      scheduledDay: 4,
      stateDelta: { competitionPressure: 18 },
      durationDays: 3,
      visibleHeadline: 'A major competitor has launched a promotion.',
    },
  ],
};

const day0Snapshot: DaySnapshot = {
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
  hiddenState: { ...sampleConfig.initialHiddenState },
};

describe('Simulation Engine — Unit Tests', () => {
  it('should run Day 1 simulation and preserve all mathematical invariants', () => {
    const output = simulateDay({
      config: sampleConfig,
      priorSnapshot: day0Snapshot,
      decision: { type: 'DO_NOTHING', payload: { type: 'DO_NOTHING' } },
      activeEvents: [],
      currentDay: 1,
      cumulativeSpend: 0,
      decisions: [],
      seed: DRY_RUN_SEED,
    });

    const s = output.snapshot;
    expect(s.dayNumber).toBe(1);
    expect(s.spend).toBeGreaterThan(0);
    expect(s.impressions).toBeGreaterThan(0);
    expect(s.clicks).toBeGreaterThan(0);
    expect(s.purchases).toBeGreaterThan(0);

    // Check invariants
    const validation = validateKpiInvariants(
      s.spend,
      s.impressions,
      s.hiddenState.cumulativeReach,
      s.clicks,
      s.purchases,
      sampleConfig.initialHiddenState.audienceSize,
    );
    expect(validation.valid).toBe(true);
  });

  it('should guarantee 100% determinism (identical input produces exact identical output)', () => {
    const input = {
      config: sampleConfig,
      priorSnapshot: day0Snapshot,
      decision: { type: 'DO_NOTHING' as const, payload: { type: 'DO_NOTHING' as const } },
      activeEvents: [] as ActiveEvent[],
      currentDay: 1,
      cumulativeSpend: 0,
      decisions: [],
      seed: DRY_RUN_SEED,
    };

    const run1 = simulateDay(input);
    const run2 = simulateDay(input);

    expect(run1.snapshot).toEqual(run2.snapshot);
    expect(run1.ruleEffects).toEqual(run2.ruleEffects);
  });

  it('should reduce creative fatigue when REFRESH_CREATIVE is applied', () => {
    const fatiguedSnapshot: DaySnapshot = {
      ...day0Snapshot,
      hiddenState: {
        ...day0Snapshot.hiddenState,
        creativeFatigue: 60,
      },
    };

    const output = simulateDay({
      config: sampleConfig,
      priorSnapshot: fatiguedSnapshot,
      decision: {
        type: 'REFRESH_CREATIVE',
        payload: { type: 'REFRESH_CREATIVE', uplift: 'MODERATE' },
      },
      activeEvents: [],
      currentDay: 2,
      cumulativeSpend: 4286,
      decisions: [],
      seed: DRY_RUN_SEED,
    });

    // Fatigue should decrease (reduced by 45 minus growth)
    expect(output.snapshot.hiddenState.creativeFatigue).toBeLessThan(60);
    expect(output.snapshot.hiddenState.creativeQuality).toBe(64 + 24); // +24 quality uplift
  });

  it('should reset learning days when material budget change (>20%) is applied', () => {
    const learningSnapshot: DaySnapshot = {
      ...day0Snapshot,
      hiddenState: {
        ...day0Snapshot.hiddenState,
        learningDays: 5,
      },
    };

    const output = simulateDay({
      config: sampleConfig,
      priorSnapshot: learningSnapshot,
      decision: {
        type: 'ADJUST_BUDGET',
        payload: { type: 'ADJUST_BUDGET', changePercent: 40 },
      },
      activeEvents: [],
      currentDay: 3,
      cumulativeSpend: 8572,
      decisions: [],
      seed: DRY_RUN_SEED,
    });

    expect(output.snapshot.hiddenState.learningDays).toBe(0);
  });

  it('should trigger scheduled event on specified day', () => {
    const output = simulateDay({
      config: sampleConfig,
      priorSnapshot: day0Snapshot,
      decision: { type: 'DO_NOTHING', payload: { type: 'DO_NOTHING' } },
      activeEvents: [],
      currentDay: 4, // Event scheduled on Day 4
      cumulativeSpend: 12858,
      decisions: [],
      seed: DRY_RUN_SEED,
    });

    expect(output.newEvents.length).toBe(1);
    expect(output.newEvents[0].eventKey).toBe('competitor_sale');
    // Changed intentionally: events no longer write into the persisted base state.
    // The effect shows in the effective state used for that day's metrics.
    expect(output.effectiveState.competitionPressure).toBe(42 + 18);
    expect(output.snapshot.hiddenState.competitionPressure).toBe(42);
  });

  it('should complete a 14-day dry run without errors', () => {
    const snapshots = dryRun(sampleConfig);
    expect(snapshots.length).toBe(14);
    expect(snapshots[13].dayNumber).toBe(14);

    // Final total spend must not exceed total budget
    const totalSpend = snapshots.reduce((sum, s) => sum + s.spend, 0);
    expect(totalSpend).toBeLessThanOrEqual(sampleConfig.totalBudget + 100);
  });

  it('should calculate campaign score correctly', () => {
    const snapshots = dryRun(sampleConfig);
    const decisions: DecisionInput[] = Array(13).fill({
      type: 'DO_NOTHING',
      payload: { type: 'DO_NOTHING' },
    });

    const evaluations = decisions.map((d, i) =>
      evaluateDecision(d, i + 1, snapshots[i], snapshots[i + 1], snapshots[i].hiddenState.learningDays),
    );

    const score = calculateScore(sampleConfig, snapshots, evaluations);

    expect(score.finalScore).toBeGreaterThanOrEqual(0);
    expect(score.finalScore).toBeLessThanOrEqual(1000);
    expect(['S', 'A', 'B', 'C', 'D', 'E']).toContain(score.grade);
  });
});
