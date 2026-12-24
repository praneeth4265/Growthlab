import { describe, it, expect } from 'vitest';
import { advanceCampaignSchema, createCampaignSchema } from '../../../src/validation/campaign';

const valid = (decision: unknown) => advanceCampaignSchema.safeParse({ expectedCurrentDay: 3, decision }).success;

describe('advanceCampaignSchema', () => {
  it('accepts well-formed decisions', () => {
    expect(valid({ type: 'DO_NOTHING', payload: { type: 'DO_NOTHING' } })).toBe(true);
    expect(valid({ type: 'ADJUST_BUDGET', payload: { type: 'ADJUST_BUDGET', changePercent: 40 } })).toBe(true);
    expect(valid({ type: 'REFRESH_CREATIVE', payload: { type: 'REFRESH_CREATIVE', uplift: 'STRONG' } })).toBe(true);
  });

  it('rejects values outside the allowed options', () => {
    expect(valid({ type: 'ADJUST_BUDGET', payload: { type: 'ADJUST_BUDGET', changePercent: 10000 } })).toBe(false);
    expect(valid({ type: 'LAUNCH_OFFER', payload: { type: 'LAUNCH_OFFER', discountPercent: 90 } })).toBe(false);
    expect(valid({ type: 'REFRESH_CREATIVE', payload: { type: 'REFRESH_CREATIVE' } })).toBe(false);
  });

  it('rejects unknown fields', () => {
    expect(valid({ type: 'DO_NOTHING', payload: { type: 'DO_NOTHING', creativeQuality: 100 } })).toBe(false);
    expect(advanceCampaignSchema.safeParse({
      expectedCurrentDay: 3,
      decision: { type: 'DO_NOTHING', payload: { type: 'DO_NOTHING' } },
      extra: true,
    }).success).toBe(false);
  });

  it('rejects the removed A/B test actions and mismatched payload types', () => {
    expect(valid({ type: 'START_AB_TEST', payload: { type: 'START_AB_TEST', variantUplift: 'STRONG' } })).toBe(false);
    expect(valid({ type: 'REFRESH_CREATIVE', payload: { type: 'PAUSE' } })).toBe(false);
  });
});

describe('createCampaignSchema edges', () => {
  const base = { title: 'Diwali', industry: 'FASHION', durationDays: 14, totalBudget: 50000 };
  it('rejects a title of spaces and an empty brief name', () => {
    expect(createCampaignSchema.safeParse(base).success).toBe(true);
    expect(createCampaignSchema.safeParse({ ...base, title: '  ' }).success).toBe(false);
    expect(createCampaignSchema.safeParse({ ...base, scenarioSlug: '' }).success).toBe(false);
  });
});
