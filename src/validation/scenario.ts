import { z } from 'zod';

export const createScenarioDraftSchema = z.object({
  slug: z.string().min(3).max(50).regex(/^[a-z0-9-]+$/, 'Slug must be kebab-case'),
  title: z.string().min(1).max(100),
  summary: z.string().min(1).max(500),
  industry: z.enum(['FASHION', 'SKINCARE', 'EDTECH', 'FITNESS', 'RESTAURANT']),
  difficulty: z.enum(['EASY', 'MEDIUM', 'HARD', 'EXPERT']),
  durationDays: z.number().int().min(7).max(60),
  totalBudget: z.number().min(5000),
  learningOutcome: z.string().min(1),
  config: z.record(z.string(), z.unknown()),
});

export const updateScenarioDraftSchema = createScenarioDraftSchema.partial();

export const publishScenarioSchema = z.object({
  versionNote: z.string().min(1, 'Version note is required').max(200),
});

export type CreateScenarioDraftInput = z.infer<typeof createScenarioDraftSchema>;
export type UpdateScenarioDraftInput = z.infer<typeof updateScenarioDraftSchema>;
export type PublishScenarioInput = z.infer<typeof publishScenarioSchema>;
