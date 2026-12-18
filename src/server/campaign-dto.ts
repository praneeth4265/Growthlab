// Shapes the browser may receive. No Prisma import, so this is safe to unit-test
// and to import as a type from client components.

import { ALL_DECISION_TYPES } from '../domain/simulation/constants';
import { startingBreakEven, type StartingBreakEven } from '../domain/simulation/d2c';
import type {
  CampaignConfigSnapshot,
  DecisionType,
  Difficulty,
  Industry,
} from '../domain/simulation/types';

/** Campaign fields safe to return from any campaign endpoint. */
export interface CampaignSummary {
  id: string;
  title: string;
  status: string;
  currentDay: number;
  totalDays: number;
  finalScore: number | null;
  finalGrade: string | null;
  createdAt: Date;
}

/**
 * Config fields a learner may see while a campaign runs. Hidden state, base
 * metrics and event definitions stay on the server until the report.
 */
export interface PublicCampaignConfig {
  scenarioTitle: string;
  scenarioSlug?: string;
  industry: Industry;
  difficulty: Difficulty;
  currency: 'INR';
  durationDays: number;
  totalBudget: number;
  baselineDailyBudget: number;
  targets: CampaignConfigSnapshot['targets'];
  allowedActions: DecisionType[];
  brief: {
    audienceSize: number;
    averageOrderValue: number;
  };
  /** True vs naive break-even at the brief's starting order mix (India D2C briefs only). */
  breakEven: StartingBreakEven | null;
}

export function toCampaignSummary(campaign: CampaignSummary): CampaignSummary {
  return {
    id: campaign.id,
    title: campaign.title,
    status: campaign.status,
    currentDay: campaign.currentDay,
    totalDays: campaign.totalDays,
    finalScore: campaign.finalScore,
    finalGrade: campaign.finalGrade,
    createdAt: campaign.createdAt,
  };
}

export function toPublicConfig(config: CampaignConfigSnapshot): PublicCampaignConfig {
  return {
    scenarioTitle: config.scenarioTitle,
    scenarioSlug: config.scenarioSlug,
    industry: config.industry,
    difficulty: config.difficulty,
    currency: config.currency,
    durationDays: config.durationDays,
    totalBudget: config.totalBudget,
    baselineDailyBudget: config.baselineDailyBudget,
    targets: config.targets,
    allowedActions: config.allowedActions.filter(a => ALL_DECISION_TYPES.includes(a)),
    brief: {
      audienceSize: config.initialHiddenState.audienceSize,
      averageOrderValue: config.initialHiddenState.averageOrderValue,
    },
    breakEven: startingBreakEven(config),
  };
}
