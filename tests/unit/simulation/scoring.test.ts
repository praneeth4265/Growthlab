import { describe, it, expect } from 'vitest';
import { evaluateAllDecisions, resetsLearning } from '../../../src/domain/simulation/scoring';
import type { DaySnapshot, DecisionInput, HiddenState } from '../../../src/domain/simulation/types';

const hidden = (learningDays: number): HiddenState => ({
  creativeQuality: 64, creativeFatigue: 8, audienceFit: 72, audienceSize: 180000,
  competitionPressure: 42, seasonalityIndex: 100, landingPageQuality: 70, offerStrength: 68,
  brandAwareness: 36, learningDays, creativeAgeDays: 1, cumulativeReach: 0,
  cumulativeImpressions: 0, dailyBudget: 4286, averageOrderValue: 3500,
});

const snap = (dayNumber: number, roas: number, learningDays = 1): DaySnapshot => ({
  dayNumber, spend: 1000, impressions: 1000, reach: 900, clicks: 20, purchases: 1, revenue: roas * 1000,
  cpm: 1000, ctrPercent: 2, cpc: 50, conversionRatePercent: 5, cpa: 1000, roas, frequency: 1.1,
  hiddenState: hidden(learningDays),
});

const budget = (changePercent: -20 | 10 | 20 | 40): DecisionInput => ({
  type: 'ADJUST_BUDGET',
  payload: { type: 'ADJUST_BUDGET', changePercent },
});

describe('resetsLearning', () => {
  it('treats only budget moves above 20% and audience changes as learning resets', () => {
    expect(resetsLearning(budget(10))).toBe(false);
    expect(resetsLearning(budget(20))).toBe(false);
    expect(resetsLearning(budget(-20))).toBe(false);
    expect(resetsLearning(budget(40))).toBe(true);
    expect(resetsLearning({ type: 'CHANGE_AUDIENCE', payload: { type: 'CHANGE_AUDIENCE', strategy: 'REFINE' } })).toBe(true);
    expect(resetsLearning({ type: 'DO_NOTHING', payload: { type: 'DO_NOTHING' } })).toBe(false);
  });
});

describe('evaluateAllDecisions', () => {
  const snapshots = [1, 2, 3, 4, 5, 6].map(d => snap(d, 2.0, 1));

  it('does not label a non-material budget change as premature', () => {
    const [evaluation] = evaluateAllDecisions([{ dayNumber: 1, ...budget(10) }], snapshots);
    expect(evaluation.quality).not.toBe('PREMATURE');
  });

  it('labels a material budget change during early learning as premature', () => {
    const [evaluation] = evaluateAllDecisions([{ dayNumber: 1, ...budget(40) }], snapshots);
    expect(evaluation.quality).toBe('PREMATURE');
  });

  // Changed intentionally: decisions are judged on windows (days d−2..d vs d+1..d+3), not single days.
  it('compares days d−2..d with days d+1..d+3, using the decision day rather than its position', () => {
    const rising = [snap(1, 1), snap(2, 1), snap(3, 1), snap(4, 1), snap(5, 1), snap(6, 2)];
    const [evaluation] = evaluateAllDecisions(
      [{ dayNumber: 3, type: 'DO_NOTHING', payload: { type: 'DO_NOTHING' } }],
      rising,
    );
    expect(evaluation.dayNumber).toBe(3);
    expect(evaluation.targetMetricBefore).toBe(1);
    expect(evaluation.targetMetricAfter).toBeCloseTo((1 + 1 + 2) / 3, 10);
  });
});

describe('delivered-profit scoring for India D2C briefs', () => {
  // Imported lazily to keep the legacy tests above independent of the brief catalogue.
  it('scores a brief on delivered profit with 1000 points available', async () => {
    const { buildBrief } = await import('../../../src/domain/briefs/catalogue');
    const { dryRun } = await import('../../../src/domain/simulation/engine');
    const { calculateScore } = await import('../../../src/domain/simulation/scoring');
    const brief = buildBrief('FASHION', 'LAUNCH');
    const snapshots = dryRun(brief.config, 'score-check');
    const score = calculateScore(brief.config, snapshots, []);
    expect(score.basis).toBe('DELIVERED_PROFIT');
    expect(score.components.map(c => c.key)).toEqual(['DELIVERED_PROFIT', 'DIAGNOSTIC_DECISIONS', 'BUDGET_STEWARDSHIP', 'LEARNING_DISCIPLINE']);
    expect(score.components.reduce((s, c) => s + c.max, 0)).toBe(1000);
    const profit = score.components[0];
    const totalProfit = snapshots.reduce((s, d) => s + d.d2c!.deliveredProfit, 0);
    const spend = snapshots.reduce((s, d) => s + d.spend, 0);
    const expected = Math.round(Math.min(Math.max((totalProfit / spend + 0.3) / 0.6, 0), 1) * 500);
    expect(profit.points).toBe(expected);
  });

  it('judges D2C decisions on contribution per rupee of ad spend', () => {
    const d2cDay = (dayNumber: number, contribution: number): DaySnapshot => ({
      ...snap(dayNumber, 1),
      d2c: {
        orders: 10, codOrders: 5, prepaidOrders: 5, reportedPurchases: 8, rtoOrders: 1, deliveredOrders: 9,
        deliveredRevenue: 9000, deliveredContribution: contribution, deliveredProfit: contribution - 1000, rtoRate: 0.1, codShare: 0.5,
      },
    });
    const days = [d2cDay(1, 1000), d2cDay(2, 1000), d2cDay(3, 1000), d2cDay(4, 1300), d2cDay(5, 1300), d2cDay(6, 1300)];
    const [evaluation] = evaluateAllDecisions([{ dayNumber: 3, type: 'DO_NOTHING', payload: { type: 'DO_NOTHING' } }], days);
    expect(evaluation.quality).toBe('HELPFUL');
    expect(evaluation.explanation).toContain('Contribution per ₹ of ad spend');
  });
});
