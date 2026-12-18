import { describe, it, expect } from 'vitest';
import {
  HEADLINE_EXAMPLE,
  PLANNER_PRESETS,
  computeUnitEconomics,
  decodePlannerState,
  encodePlannerState,
} from '../../../src/domain/economics';
import { CATEGORY_PROFILES } from '../../../src/domain/briefs/catalogue';

describe('planner URL state', () => {
  it('round-trips every field', () => {
    const qs = encodePlannerState(HEADLINE_EXAMPLE);
    expect(decodePlannerState(qs, PLANNER_PRESETS.FASHION.state)).toEqual(HEADLINE_EXAMPLE);
  });

  it('contains only short numeric keys (no personal data)', () => {
    const qs = encodePlannerState(HEADLINE_EXAMPLE);
    for (const [, value] of new URLSearchParams(qs)) expect(value).toMatch(/^[0-9.]+$/);
  });

  it('ignores invalid values and keeps the fallback', () => {
    const fallback = PLANNER_PRESETS.BEAUTY.state;
    const decoded = decodePlannerState('p=-5&g=0.12&cs=3&x=0&c=abc', fallback);
    expect(decoded).toEqual(fallback);
  });

  it('reproduces the headline example from a shared link', () => {
    const decoded = decodePlannerState(encodePlannerState(HEADLINE_EXAMPLE), PLANNER_PRESETS.FASHION.state);
    expect(computeUnitEconomics(decoded).trueBreakEvenRoas!).toBeCloseTo(2.89, 2);
  });
});

describe('planner presets', () => {
  it('match the brief catalogue category profiles', () => {
    for (const key of ['FASHION', 'BEAUTY', 'NUTRACEUTICALS'] as const) {
      const preset = PLANNER_PRESETS[key].state;
      const profile = CATEGORY_PROFILES[key];
      expect(preset.price).toBe(profile.price);
      expect(preset.codShare).toBe(profile.codShare);
      expect(preset.cogs).toBe(profile.economics.cogs);
      expect(preset.gstRate).toBe(profile.economics.gstRate);
      expect(preset.reverseShipping).toBe(profile.economics.reverseShipping);
      expect(preset.rtoWriteOffShare).toBe(profile.economics.rtoWriteOffShare);
    }
  });
});
