import { prisma } from './db';
import { skillProgress } from '../domain/cases/skills';
import type { CampaignConfigSnapshot, D2cDayResult } from '../domain/simulation/types';

export interface PersonalBest {
  bestProfit: number;
  runs: number;
  campaignId: string;
}

/**
 * A learner's progress: the skill map (from diagnosis cases) and their best
 * delivered profit on each brief (from completed India D2C runs).
 */
export async function getProgress(userId: string) {
  const [attempts, campaigns] = await Promise.all([
    prisma.caseAttempt.findMany({ where: { userId, status: 'SUBMITTED' }, select: { caseSlug: true, score: true } }),
    prisma.campaign.findMany({
      where: { userId, status: 'COMPLETED' },
      select: { id: true, configSnapshot: true, days: { select: { d2c: true } } },
    }),
  ]);

  const personalBests: Record<string, PersonalBest> = {};
  for (const c of campaigns) {
    const slug = (JSON.parse(c.configSnapshot) as CampaignConfigSnapshot).scenarioSlug;
    if (!slug) continue;
    const days = c.days.filter(d => d.d2c);
    if (days.length === 0) continue;
    const profit = days.reduce((sum, d) => sum + (JSON.parse(d.d2c!) as D2cDayResult).deliveredProfit, 0);
    const current = personalBests[slug];
    personalBests[slug] = {
      bestProfit: current ? Math.max(current.bestProfit, profit) : profit,
      runs: (current?.runs ?? 0) + 1,
      campaignId: !current || profit > current.bestProfit ? c.id : current.campaignId,
    };
  }

  return { skills: skillProgress(attempts), personalBests };
}
