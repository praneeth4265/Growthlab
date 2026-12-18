import { describe, it, expect } from 'vitest';
import { validateDecision } from '../../../src/domain/simulation/decisions';
import { ALL_DECISION_TYPES } from '../../../src/domain/simulation/constants';
import type { DecisionInput, DecisionType, HiddenState } from '../../../src/domain/simulation/types';

const state: HiddenState = {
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
};

const refresh: DecisionInput = { type: 'REFRESH_CREATIVE', payload: { type: 'REFRESH_CREATIVE', uplift: 'MINOR' } };
const pause: DecisionInput = { type: 'PAUSE', payload: { type: 'PAUSE' } };

function check(
  decision: DecisionInput,
  opts: Partial<{ day: number; total: number; state: HiddenState; history: Array<{ dayNumber: number; type: DecisionType }>; status: string; allowed: DecisionType[] }> = {},
) {
  return validateDecision(
    decision,
    opts.day ?? 5,
    opts.total ?? 14,
    opts.state ?? state,
    opts.history ?? [],
    opts.status ?? 'ACTIVE',
    opts.allowed ?? ALL_DECISION_TYPES,
  );
}

describe('validateDecision', () => {
  it('accepts a valid decision', () => {
    expect(check(refresh).valid).toBe(true);
  });

  it('rejects decisions on a campaign that is not active', () => {
    expect(check(refresh, { status: 'PAUSED' }).valid).toBe(false);
    expect(check({ type: 'DO_NOTHING', payload: { type: 'DO_NOTHING' } }, { status: 'COMPLETED' }).valid).toBe(false);
  });

  it('rejects decisions once the final day is reached', () => {
    expect(check(refresh, { day: 14, total: 14 }).valid).toBe(false);
  });

  it('rejects actions the scenario does not allow', () => {
    const result = check(refresh, { allowed: ['DO_NOTHING'] });
    expect(result.valid).toBe(false);
  });

  it('rejects a payload whose type does not match the decision type', () => {
    const mismatched = { type: 'REFRESH_CREATIVE', payload: { type: 'PAUSE' } } as DecisionInput;
    expect(check(mismatched).valid).toBe(false);
  });

  it('enforces the creative refresh cooldown', () => {
    const history = [{ dayNumber: 4, type: 'REFRESH_CREATIVE' as const }];
    expect(check(refresh, { history }).valid).toBe(false);
  });

  it('blocks a second offer while one is active', () => {
    const withOffer = { ...state, activeOffer: { discountPercent: 10, daysRemaining: 3, originalAOV: 3500 } };
    const offer: DecisionInput = { type: 'LAUNCH_OFFER', payload: { type: 'LAUNCH_OFFER', discountPercent: 15 } };
    expect(check(offer, { state: withOffer }).valid).toBe(false);
    expect(check(offer).valid).toBe(true);
  });

  it('does not allow pausing the final day (decision on day 13 of 14 shapes day 14)', () => {
    expect(check(pause, { day: 13, total: 14 }).valid).toBe(false);
    expect(check(pause, { day: 12, total: 14 }).valid).toBe(true);
  });

  it('no longer offers the removed A/B test actions', () => {
    expect(ALL_DECISION_TYPES).not.toContain('START_AB_TEST');
    expect(ALL_DECISION_TYPES).not.toContain('APPLY_AB_TEST_WINNER');
  });
});
