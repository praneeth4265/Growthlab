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

  it('compares day d with day d + 3, using the decision day rather than its position', () => {
    const rising = [snap(1, 1), snap(2, 1), snap(3, 1), snap(4, 1), snap(5, 1), snap(6, 2)];
    const [evaluation] = evaluateAllDecisions(
      [{ dayNumber: 3, type: 'DO_NOTHING', payload: { type: 'DO_NOTHING' } }],
      rising,
    );
    expect(evaluation.dayNumber).toBe(3);
    expect(evaluation.targetMetricBefore).toBe(1);
    expect(evaluation.targetMetricAfter).toBe(2);
  });
});
