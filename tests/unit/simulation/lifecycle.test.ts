import { describe, it, expect } from 'vitest';
import { canTransition, canReplay, isTerminal } from '../../../src/domain/simulation/lifecycle';

describe('campaign lifecycle', () => {
  it('only launches drafts', () => {
    expect(canTransition('DRAFT', 'LAUNCH')).toBe(true);
    expect(canTransition('ACTIVE', 'LAUNCH')).toBe(false);
    expect(canTransition('COMPLETED', 'LAUNCH')).toBe(false);
  });

  it('only advances, pauses and resumes from the right status', () => {
    expect(canTransition('ACTIVE', 'ADVANCE')).toBe(true);
    expect(canTransition('PAUSED', 'ADVANCE')).toBe(false);
    expect(canTransition('ACTIVE', 'PAUSE')).toBe(true);
    expect(canTransition('PAUSED', 'RESUME')).toBe(true);
    expect(canTransition('ACTIVE', 'RESUME')).toBe(false);
  });

  it('allows replaying only finished or abandoned runs', () => {
    expect(canReplay('COMPLETED')).toBe(true);
    expect(canReplay('ABANDONED')).toBe(true);
    for (const status of ['DRAFT', 'ACTIVE', 'PAUSED']) {
      expect(canReplay(status)).toBe(false);
    }
  });

  it('never changes a completed or abandoned campaign', () => {
    for (const status of ['COMPLETED', 'ABANDONED']) {
      expect(isTerminal(status)).toBe(true);
      for (const action of ['LAUNCH', 'ADVANCE', 'PAUSE', 'RESUME', 'ABANDON'] as const) {
        expect(canTransition(status, action)).toBe(false);
      }
    }
  });
});
