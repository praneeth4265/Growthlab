import { prisma } from './db';
import { skillProgress } from '../domain/cases/skills';
import { getCase } from '../domain/cases/catalogue';
import { addDays, istDayKey, weekStart } from '../domain/retention/days';
import { practiceStreak } from '../domain/retention/streak';
import { caseOfTheWeek } from '../domain/retention/case-of-the-week';
import { DAILY_GOAL, POINTS, badges, points, rankFor, type Practice, type PracticeRun } from '../domain/retention/rewards';
import { BRIEFS } from '../domain/briefs/catalogue';
import { guestPlayed } from './guest-service';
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
export async function getProgress(userId: string, now = new Date(), role = 'USER') {
  const today = istDayKey(now);
  // A streak cannot reach further back than a year plus a rest day a week.
  const since = new Date(now.getTime() - 400 * 86_400_000);
  const [attempts, campaigns, simDays, caseDays, dailies, guest] = await Promise.all([
    prisma.caseAttempt.findMany({ where: { userId, status: 'SUBMITTED' }, select: { caseSlug: true, score: true } }),
    prisma.campaign.findMany({
      where: { userId, currentDay: { gt: 0 } },
      orderBy: { updatedAt: 'desc' },
      select: { id: true, status: true, currentDay: true, totalDays: true, configSnapshot: true, days: { select: { d2c: true } } },
    }),
    prisma.campaignDay.findMany({
      where: { campaign: { userId }, dayNumber: { gt: 0 }, createdAt: { gte: since } },
      select: { createdAt: true },
    }),
    prisma.caseAttempt.findMany({
      where: { userId, status: 'SUBMITTED', submittedAt: { gte: since } },
      select: { submittedAt: true, score: true },
    }),
    prisma.dailyAnswer.findMany({ where: { userId }, select: { day: true, correct: true } }),
    role === 'GUEST' ? guestPlayed(userId) : null,
  ]);

  const activeDays = new Set<string>([
    ...simDays.map(d => istDayKey(d.createdAt)),
    ...caseDays.flatMap(a => (a.submittedAt ? [istDayKey(a.submittedAt)] : [])),
    ...dailies.map(d => d.day),
  ]);
  const spotlight = caseOfTheWeek(today);
  const spotlightCase = getCase(spotlight.slug)!;
  const spotlightBest = attempts.filter(a => a.caseSlug === spotlight.slug).reduce<number | null>((m, a) => (a.score === null ? m : Math.max(m ?? 0, a.score)), null);

  const personalBests: Record<string, PersonalBest> = {};
  const runs: PracticeRun[] = [];
  for (const c of campaigns) {
    const slug = (JSON.parse(c.configSnapshot) as CampaignConfigSnapshot).scenarioSlug;
    const brief = BRIEFS.find(b => b.slug === slug);
    if (!slug || !brief) continue;
    const days = c.days.filter(d => d.d2c);
    if (days.length === 0) continue;
    const profit = days.reduce((sum, d) => sum + (JSON.parse(d.d2c!) as D2cDayResult).deliveredProfit, 0);
    runs.push({ slug, days: c.currentDay, finished: c.status === 'COMPLETED', profit, brand: brief.category, situation: brief.situation });
    if (c.status !== 'COMPLETED') continue;
    const current = personalBests[slug];
    personalBests[slug] = {
      bestProfit: current ? Math.max(current.bestProfit, profit) : profit,
      runs: (current?.runs ?? 0) + 1,
      campaignId: !current || profit > current.bestProfit ? c.id : current.campaignId,
    };
  }

  const caseBest: Record<string, number> = {};
  for (const a of attempts) caseBest[a.caseSlug] = Math.max(caseBest[a.caseSlug] ?? 0, a.score ?? 0);
  const practice: Practice = { runs, cases: caseBest, dailyScores: dailies.map(d => d.correct), activeDays: [...activeDays], today };
  const total = points(practice);
  const todaysDaily = dailies.find(d => d.day === today) ?? null;
  const pointsToday =
    simDays.filter(d => istDayKey(d.createdAt) === today).length * POINTS.DAY +
    caseDays.filter(a => a.submittedAt && istDayKey(a.submittedAt) === today).reduce((s, a) => s + (a.score ?? 0), 0) +
    (todaysDaily?.correct ?? 0) * POINTS.DAILY_CORRECT;
  const monday = weekStart(today);
  const open = campaigns.find(c => c.status === 'ACTIVE' || c.status === 'PAUSED');

  return {
    today,
    points: total,
    rank: rankFor(total),
    goal: { points: pointsToday, of: DAILY_GOAL },
    week: Array.from({ length: 7 }, (_, i) => { const day = addDays(monday, i); return { day, active: activeDays.has(day), today: day === today }; }),
    daily: todaysDaily ? { correct: todaysDaily.correct } : null,
    badges: badges(practice),
    caseBest,
    /** The run to carry on with, if one is under way. */
    open: open ? { id: open.id, slug: (JSON.parse(open.configSnapshot) as CampaignConfigSnapshot).scenarioSlug ?? null, day: open.currentDay, of: open.totalDays } : null,
    guest,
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
