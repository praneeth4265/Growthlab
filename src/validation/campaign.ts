import { z } from 'zod';

export const createCampaignSchema = z.object({
  scenarioSlug: z.string().min(1).optional(),
  title: z.string().trim().min(1, 'Title is required').max(100),
  industry: z.enum(['FASHION', 'SKINCARE', 'EDTECH', 'FITNESS', 'RESTAURANT']),
  durationDays: z.coerce.number().int().min(7).max(60),
  totalBudget: z.number().min(10000).max(500000),
  audienceSize: z.enum(['SMALL', 'MEDIUM', 'LARGE']).default('MEDIUM'),
  landingPageQuality: z.enum(['BASIC', 'GOOD', 'EXCELLENT']).default('GOOD'),
  offerStrength: z.enum(['WEAK', 'STANDARD', 'STRONG']).default('STANDARD'),
  difficulty: z.enum(['EASY', 'MEDIUM', 'HARD', 'EXPERT']).default('MEDIUM'),
});

// Each decision type has an exact payload shape. Unknown fields are rejected.
const decision = <T extends string, P extends Record<string, z.ZodType>>(type: T, payload: P) =>
  z.strictObject({
    type: z.literal(type),
    payload: z.strictObject({ type: z.literal(type), ...payload }),
  });

export const decisionSchema = z.discriminatedUnion('type', [
  decision('DO_NOTHING', {}),
  decision('REFRESH_CREATIVE', { uplift: z.enum(['MINOR', 'MODERATE', 'STRONG']) }),
  decision('CHANGE_AUDIENCE', { strategy: z.enum(['BROADEN', 'NARROW', 'REFINE']) }),
  decision('ADJUST_BUDGET', {
    changePercent: z.union([z.literal(-20), z.literal(10), z.literal(20), z.literal(40)]),
  }),
  decision('IMPROVE_LANDING_PAGE', { uplift: z.enum(['MINOR', 'MAJOR']) }),
  decision('LAUNCH_OFFER', {
    discountPercent: z.union([z.literal(10), z.literal(15), z.literal(20)]),
  }),
  decision('PAUSE', {}),
  decision('ENABLE_CAPI', {}),
  decision('PUSH_PREPAID', { discountPercent: z.union([z.literal(5), z.literal(10)]) }),
  decision('SHIFT_TIER_MIX', { direction: z.enum(['TOWARD_METRO', 'TOWARD_TIER_2_3']) }),
]);

export const advanceCampaignSchema = z.strictObject({
  expectedCurrentDay: z.number().int().min(0),
  decision: decisionSchema,
  /** The player's guess: will the next day make money or lose it? */
  guess: z.enum(['MADE', 'LOST']).optional(),
});

export type CreateCampaignInput = z.infer<typeof createCampaignSchema>;
export type AdvanceCampaignInput = z.infer<typeof advanceCampaignSchema>;
