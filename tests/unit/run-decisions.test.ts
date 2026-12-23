import { describe, expect, it } from 'vitest';
import { ACTIONS, describeDecision, toDecision } from '../../src/components/run/decisions';
import { ALL_DECISION_TYPES } from '../../src/domain/simulation/constants';
import { learningResetReason } from '../../src/domain/simulation/learning';

describe('the decision desk', () => {
  it('offers every decision the simulator knows', () => {
    expect(ACTIONS.map(a => a.type).sort()).toEqual([...ALL_DECISION_TYPES].sort());
  });

  it('names each choice, whatever order the saved payload is in', () => {
    expect(describeDecision({ type: 'ADJUST_BUDGET', payload: { changePercent: -20, type: 'ADJUST_BUDGET' } })).toBe('Change the daily budget: −20%');
    expect(describeDecision({ type: 'PAUSE', payload: { type: 'PAUSE' } })).toBe('Stop the ads for a day');
  });

  it('says a choice restarts learning exactly when the engine does', () => {
    for (const a of ACTIONS) {
      expect(a.options === undefined || a.options.some(o => o.value === a.start)).toBe(true);
      for (const o of a.options ?? []) {
        const resets = learningResetReason(toDecision(a, o.value)) !== null;
        expect([a.type, o.value, /restarts the learning phase/i.test(o.effect)]).toEqual([a.type, o.value, resets]);
      }
    }
  });
});
