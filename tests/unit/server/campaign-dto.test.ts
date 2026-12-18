import { describe, it, expect } from 'vitest';
import { toPublicConfig, toCampaignSummary } from '../../../src/server/campaign-dto';
import type { CampaignConfigSnapshot } from '../../../src/domain/simulation/types';

const config = {
  engineVersion: '1.0.0',
  currency: 'INR',
  scenarioTitle: 'Test',
  industry: 'FASHION',
  difficulty: 'MEDIUM',
  durationDays: 14,
  totalBudget: 60000,
  baselineDailyBudget: 4286,
  targets: { targetCpa: 700, targetRoas: 2.6, targetBudgetUtilisation: 0.9 },
  baseMetrics: { baseCpm: 380, baseCtrPercent: 1.6, baseConversionRatePercent: 2.4 },
  initialHiddenState: {
    creativeQuality: 64, creativeFatigue: 8, audienceFit: 72, audienceSize: 250000,
    competitionPressure: 42, seasonalityIndex: 100, landingPageQuality: 40, offerStrength: 68,
    brandAwareness: 36, learningDays: 3, creativeAgeDays: 1, cumulativeReach: 0,
    cumulativeImpressions: 0, dailyBudget: 4286, averageOrderValue: 1800,
  },
  // A stale config may still list removed actions.
  allowedActions: ['DO_NOTHING', 'START_AB_TEST', 'PAUSE'],
  selectedEventVariantId: 'default',
  eventDefinitions: [
    { key: 'checkout_outage', triggerType: 'SCHEDULED', scheduledDay: 6, stateDelta: { landingPageQuality: -35 }, durationDays: 1, visibleHeadline: 'Checkout friction' },
  ],
} as unknown as CampaignConfigSnapshot;

describe('toPublicConfig', () => {
  const pub = toPublicConfig(config);
  const json = JSON.stringify(pub);

  it('never includes hidden state, base metrics or upcoming events', () => {
    expect(pub).not.toHaveProperty('initialHiddenState');
    expect(pub).not.toHaveProperty('baseMetrics');
    expect(pub).not.toHaveProperty('eventDefinitions');
    expect(json).not.toContain('landingPageQuality');
    expect(json).not.toContain('competitionPressure');
    expect(json).not.toContain('checkout_outage');
  });

  it('keeps the visible brief', () => {
    expect(pub.brief).toEqual({ audienceSize: 250000, averageOrderValue: 1800 });
    expect(pub.targets.targetRoas).toBe(2.6);
  });

  it('drops actions the engine no longer supports', () => {
    expect(pub.allowedActions).toEqual(['DO_NOTHING', 'PAUSE']);
  });
});

describe('toCampaignSummary', () => {
  it('returns only the summary fields, never the config snapshot or seed', () => {
    const row = {
      id: 'c1', title: 'T', status: 'ACTIVE', currentDay: 2, totalDays: 14,
      finalScore: null, finalGrade: null, createdAt: new Date(0),
      configSnapshot: JSON.stringify(config), simulationSeed: 'abc', userId: 'u1',
    };
    const summary = toCampaignSummary(row);
    expect(Object.keys(summary).sort()).toEqual(
      ['createdAt', 'currentDay', 'finalGrade', 'finalScore', 'id', 'status', 'title', 'totalDays'],
    );
  });
});
