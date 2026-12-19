import { prisma } from './db';
import { skillProgress } from '../domain/cases/skills';
import { getCase } from '../domain/cases/catalogue';
import { addDays, istDayKey } from '../domain/retention/days';
import { practiceStreak } from '../domain/retention/streak';
import { caseOfTheWeek } from '../domain/retention/case-of-the-week';
import type { CampaignConfigSnapshot, D2cDayResult } from '../domain/simulation/types';

export interface PersonalBest {
  bestProfit: number;
  runs: number;
  campaignId: string;
}

/**
 * A learner's progress: the skill map (from diagnosis cases), their best
 * delivered profit on each brief (from completed India D2C runs), the practice
 * streak and this week's spotlight case.
 */
export async function getProgress(userId: string, now = new Date()) {
  const today = istDayKey(now);
  // A streak cannot reach further back than a year plus a rest day a week.
  const since = new Date(now.getTime() - 400 * 86_400_000);
  const [attempts, campaigns, simDays, caseDays] = await Promise.all([
    prisma.caseAttempt.findMany({ where: { userId, status: 'SUBMITTED' }, select: { caseSlug: true, score: true } }),
    prisma.campaign.findMany({
      where: { userId, status: 'COMPLETED' },
      select: { id: true, configSnapshot: true, days: { select: { d2c: true } } },
    }),
    prisma.campaignDay.findMany({
      where: { campaign: { userId }, dayNumber: { gt: 0 }, createdAt: { gte: since } },
      select: { createdAt: true },
    }),
    prisma.caseAttempt.findMany({
      where: { userId, status: 'SUBMITTED', submittedAt: { gte: since } },
      select: { submittedAt: true },
    }),
  ]);

  const activeDays = new Set<string>([
    ...simDays.map(d => istDayKey(d.createdAt)),
    ...caseDays.flatMap(a => (a.submittedAt ? [istDayKey(a.submittedAt)] : [])),
  ]);
  const spotlight = caseOfTheWeek(today);
  const spotlightCase = getCase(spotlight.slug)!;
  const spotlightBest = attempts.filter(a => a.caseSlug === spotlight.slug).reduce<number | null>((m, a) => (a.score === null ? m : Math.max(m ?? 0, a.score)), null);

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

  return {
    skills: skillProgress(attempts),
    personalBests,
    streak: practiceStreak(activeDays, today),
    caseOfTheWeek: {
      slug: spotlight.slug,
      code: spotlightCase.code,
      title: spotlightCase.title,
      weekStart: spotlight.weekStart,
      nextWeekStart: addDays(spotlight.weekStart, 7),
      bestScore: spotlightBest,
    },
  };
}
