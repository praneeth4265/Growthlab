import { prisma } from './db';
import { dryRun } from '../domain/simulation/engine';
import { validateEventDefinitions } from '../domain/simulation/events';
import { startingBreakEven } from '../domain/simulation/d2c';
import type { CampaignConfigSnapshot } from '../domain/simulation/types';

/**
 * Get all published scenarios for catalogue display.
 */
export async function getPublishedScenarios() {
  const scenarios = await prisma.scenario.findMany({
    where: { status: 'PUBLISHED' },
    include: {
      versions: {
        where: { publishedAt: { not: null } },
        orderBy: { version: 'desc' },
        take: 1,
      },
    },
  });

  return scenarios
    .filter(s => s.versions.length > 0)
    .map(s => {
      const v = s.versions[0];
      return {
        id: s.id,
        slug: s.slug,
        title: v.title,
        summary: v.summary,
        industry: v.industry,
        difficulty: v.difficulty,
        durationDays: v.durationDays,
        totalBudget: v.totalBudget,
        learningOutcome: v.learningOutcome,
        version: v.version,
        publishedAt: v.publishedAt,
      };
    });
}

/**
 * Get public preview for a scenario by slug.
 * Excludes hidden variables and event state deltas (PRD §8).
 */
export async function getScenarioPreview(slug: string) {
  const scenario = await prisma.scenario.findUnique({
    where: { slug },
    include: {
      versions: {
        where: { publishedAt: { not: null } },
        orderBy: { version: 'desc' },
        take: 1,
      },
    },
  });

  if (!scenario || scenario.status !== 'PUBLISHED' || scenario.versions.length === 0) {
    return null;
  }

  const v = scenario.versions[0];
  const config = JSON.parse(v.config) as CampaignConfigSnapshot;

  return {
    id: scenario.id,
    slug: scenario.slug,
    title: v.title,
    summary: v.summary,
    industry: v.industry,
    difficulty: v.difficulty,
    durationDays: v.durationDays,
    totalBudget: v.totalBudget,
    learningOutcome: v.learningOutcome,
    version: v.version,
    targets: config.targets,
    allowedActions: config.allowedActions,
    breakEven: startingBreakEven(config),
  };
}

/**
 * Validate a scenario configuration (PRD §20 FR-20).
 * Runs a dry run and checks invariants.
 */
export function validateScenarioConfig(config: CampaignConfigSnapshot): {
  valid: boolean;
  errors: string[];
  dryRunSnapshots?: import('../domain/simulation/types').DaySnapshot[];
} {
  const errors: string[] = [];

  if (!config?.initialHiddenState || !config.targets || !Array.isArray(config.allowedActions)) {
    return { valid: false, errors: ['The configuration is incomplete: it needs a starting state, targets and allowed actions.'] };
  }
  if (!config.scenarioTitle) errors.push('Title is required');
  if (config.durationDays < 7 || config.durationDays > 60) errors.push('Duration must be between 7 and 60 days');
  if (config.totalBudget < 5000) errors.push('Budget must be at least ₹5,000');
  if (config.initialHiddenState.audienceSize < 20000) errors.push('Audience size must be at least 20,000');
  if (config.initialHiddenState.averageOrderValue <= 0) errors.push('AOV must be greater than 0');

  // Event validation
  const eventErrors = validateEventDefinitions(config.eventDefinitions || [], config.durationDays);
  errors.push(...eventErrors);

  if (errors.length > 0) {
    return { valid: false, errors };
  }

  try {
    const snapshots = dryRun(config);
    return { valid: true, errors: [], dryRunSnapshots: snapshots };
  } catch (e) {
    errors.push(`Dry run failed: ${(e as Error).message}`);
    return { valid: false, errors };
  }
}
