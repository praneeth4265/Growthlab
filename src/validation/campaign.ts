import { z } from 'zod';

export const createCampaignSchema = z.object({
  scenarioSlug: z.string().optional(),
  title: z.string().min(1, 'Title is required').max(100),
  industry: z.enum(['FASHION', 'SKINCARE', 'EDTECH', 'FITNESS', 'RESTAURANT']),
  durationDays: z.coerce.number(),
  totalBudget: z.number().min(10000).max(500000),
  audienceSize: z.enum(['SMALL', 'MEDIUM', 'LARGE']).default('MEDIUM'),
  landingPageQuality: z.enum(['BASIC', 'GOOD', 'EXCELLENT']).default('GOOD'),
  offerStrength: z.enum(['WEAK', 'STANDARD', 'STRONG']).default('STANDARD'),
  difficulty: z.enum(['EASY', 'MEDIUM', 'HARD', 'EXPERT']).default('MEDIUM'),
});

export const advanceCampaignSchema = z.object({
  expectedCurrentDay: z.number().int().min(0),
  decision: z.object({
    type: z.enum([
      'DO_NOTHING',
      'REFRESH_CREATIVE',
      'CHANGE_AUDIENCE',
      'ADJUST_BUDGET',
      'IMPROVE_LANDING_PAGE',
      'LAUNCH_OFFER',
      'START_AB_TEST',
      'APPLY_AB_TEST_WINNER',
      'PAUSE',
    ]),
    payload: z.record(z.string(), z.unknown()).default({}),
  }),
});

export type CreateCampaignInput = z.infer<typeof createCampaignSchema>;
export type AdvanceCampaignInput = z.infer<typeof advanceCampaignSchema>;
