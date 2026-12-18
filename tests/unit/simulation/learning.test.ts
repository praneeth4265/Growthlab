import { describe, it, expect } from 'vitest';
import {
  advanceLearning,
  budgetChangeResetsLearning,
  learningResetReason,
  learningStatusFromLegacy,
  startLearning,
  suggestedDailyBudget,
} from '../../../src/domain/simulation/learning';
import type { LearningStatus } from '../../../src/domain/simulation/types';

/** Feed a sequence of daily event counts through the state machine. */
function runDays(events: number[], start: LearningStatus = startLearning()) {
  let status = start;
  const transitions: string[] = [];
  for (const e of events) {
    const step = advanceLearning(status, e);
    status = step.status;
    if (step.transition) transitions.push(step.transition);
  }
  return { status, transitions };
}

describe('learning phase state machine', () => {
  it('exits learning at exactly 50 events within 7 days', () => {
    const { status, transitions } = runDays([7, 7, 7, 7, 7, 7, 8]); // 50
    expect(status.phase).toBe('ACTIVE');
    expect(transitions).toEqual(['EXITED_LEARNING']);
  });

  it('exits early when 50 events arrive before day 7', () => {
    const { status } = runDays([20, 20, 10]);
    expect(status.phase).toBe('ACTIVE');
  });

  it('does not exit at 49 events and becomes Learning Limited after day 7', () => {
    const { status, transitions } = runDays([7, 7, 7, 7, 7, 7, 7]); // 49
    expect(status.phase).toBe('LEARNING_LIMITED');
    expect(transitions).toEqual(['BECAME_LIMITED']);
  });

  it('stays in learning before day 7 when short of 50', () => {
    expect(runDays([5, 5, 5, 5, 5, 5]).status.phase).toBe('LEARNING');
  });

  it('recovers from Learning Limited once the rolling 7 days reach 50', () => {
    const limited = runDays([5, 5, 5, 5, 5, 5, 5]).status; // 35 → limited
    expect(limited.phase).toBe('LEARNING_LIMITED');
    // Rolling window drops the oldest days: 5×4 + 10 + 10 + 10 = 50 after 3 more days.
    const { status, transitions } = runDays([10, 10, 10], limited);
    expect(status.phase).toBe('ACTIVE');
    expect(transitions).toEqual(['EXITED_LEARNING']);
  });

  it('counts only the last 7 days', () => {
    const { status } = runDays([40, 1, 1, 1, 1, 1, 1, 4]); // day 8 window: 1×6 + 4 = 10
    expect(status.eventWindow).toEqual([1, 1, 1, 1, 1, 1, 4]);
    // 40 + six 1s = 46 by day 7 → limited; day 8 window sum 10 → still limited
    expect(status.phase).toBe('LEARNING_LIMITED');
  });

  it('stays ACTIVE once exited, until a reset', () => {
    const active = runDays([50]).status;
    expect(runDays([0, 0, 0, 0, 0, 0, 0, 0], active).status.phase).toBe('ACTIVE');
  });

  it('starts a fresh phase with the counter cleared', () => {
    expect(startLearning()).toEqual({ phase: 'LEARNING', eventWindow: [], daysInPhase: 0 });
  });
});

describe('what resets learning', () => {
  it('resets on a +21% budget change but not +19%', () => {
    expect(budgetChangeResetsLearning(21)).toBe(true);
    expect(budgetChangeResetsLearning(19)).toBe(false);
    expect(budgetChangeResetsLearning(20)).toBe(false);
    expect(budgetChangeResetsLearning(-21)).toBe(true);
  });

  it('maps decisions to reset reasons', () => {
    expect(learningResetReason({ type: 'ADJUST_BUDGET', payload: { type: 'ADJUST_BUDGET', changePercent: 40 } })).toBe('BUDGET_CHANGE');
    expect(learningResetReason({ type: 'ADJUST_BUDGET', payload: { type: 'ADJUST_BUDGET', changePercent: 10 } })).toBeNull();
    expect(learningResetReason({ type: 'REFRESH_CREATIVE', payload: { type: 'REFRESH_CREATIVE', uplift: 'MINOR' } })).toBe('NEW_CREATIVE');
    expect(learningResetReason({ type: 'CHANGE_AUDIENCE', payload: { type: 'CHANGE_AUDIENCE', strategy: 'BROADEN' } })).toBe('NEW_AUDIENCE');
    expect(learningResetReason({ type: 'IMPROVE_LANDING_PAGE', payload: { type: 'IMPROVE_LANDING_PAGE', uplift: 'MAJOR' } })).toBeNull();
    expect(learningResetReason({ type: 'DO_NOTHING', payload: { type: 'DO_NOTHING' } })).toBeNull();
  });
});

describe('helpers', () => {
  it('suggests a daily budget of targetCpa × 50 / 7', () => {
    expect(suggestedDailyBudget(700)).toBeCloseTo(5000, 6);
    expect(suggestedDailyBudget(408.16)).toBeCloseTo(2915.43, 2);
  });

  it('derives a status for states saved before the state machine', () => {
    expect(learningStatusFromLegacy(7).phase).toBe('ACTIVE');
    expect(learningStatusFromLegacy(3)).toEqual({ phase: 'LEARNING', eventWindow: [], daysInPhase: 3 });
  });
});
