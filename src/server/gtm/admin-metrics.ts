import { createHash } from 'crypto';
import { z } from 'zod';
import { prisma } from '../db';
import { readFirstTouch } from '../../lib/first-touch';
import { attributeSource, costPerActivated } from '../../domain/gtm/attribution';
import { scoreUser } from '../../domain/gtm/score';
import { istDayKey } from '../../domain/retention/days';
import { activatedUserIds, getUserMetrics } from './metrics';

const DAY_MS = 86_400_000;

/** Everything the launch needs on one page, from our own tables. */
export async function getAdminMetrics(days = 30, now = new Date()) {
  const since = new Date(now.getTime() - days * DAY_MS);
  const users = await prisma.user.findMany({
    where: { createdAt: { gte: since } },
    select: { id: true, firstTouch: true, role: true },
  });
  const activated = await activatedUserIds(users.map(u => u.id));

  // Sign-ups and activation by source
  const bySource = new Map<string, { signups: number; activated: number; channel: string | null; paid: boolean }>();
  const paidActivated: Record<'META' | 'GOOGLE', number> = { META: 0, GOOGLE: 0 };
  for (const u of users) {
    const a = attributeSource(u.firstTouch ? readFirstTouch(encodeURIComponent(u.firstTouch)) : null);
    const row = bySource.get(a.source) ?? { signups: 0, activated: 0, channel: a.channel, paid: a.paid };
    row.signups++;
    if (activated.has(u.id)) {
      row.activated++;
      if (a.paid && a.channel) paidActivated[a.channel]++;
    }
    bySource.set(a.source, row);
  }

  // Spend and cost per activated user
  const sinceDay = istDayKey(since);
  const spend = await prisma.adSpend.groupBy({ by: ['channel'], where: { day: { gte: sinceDay } }, _sum: { amountInr: true } });
  const spendBy = Object.fromEntries(spend.map(s => [s.channel, s._sum.amountInr ?? 0])) as Record<string, number>;
  const totalSpend = Object.values(spendBy).reduce((a, b) => a + b, 0);

  // Tracking reconciliation: first-party log versus what reached Meta
  const events = await prisma.trackingEvent.groupBy({
    by: ['name', 'metaStatus'],
    where: { occurredAt: { gte: since } },
    _count: { _all: true },
  });
  const tracking = new Map<string, { total: number; sent: number; pending: number; failed: number; notConfigured: number }>();
  for (const e of events) {
    const row = tracking.get(e.name) ?? { total: 0, sent: 0, pending: 0, failed: 0, notConfigured: 0 };
    row.total += e._count._all;
    if (e.metaStatus === 'SENT') row.sent += e._count._all;
    if (e.metaStatus === 'PENDING') row.pending += e._count._all;
    if (e.metaStatus === 'FAILED') row.failed += e._count._all;
    if (e.metaStatus === 'NOT_CONFIGURED') row.notConfigured += e._count._all;
    tracking.set(e.name, row);
  }

  const [outbox, dead, ai, aiGateFailures, invitesCreated, invitesAccepted, reviewQueue] = await Promise.all([
    prisma.outboxMessage.groupBy({ by: ['status'], _count: { _all: true } }),
    prisma.outboxMessage.findMany({ where: { status: 'DEAD' }, select: { id: true, topic: true, lastError: true, attempts: true }, take: 20 }),
    prisma.aiDebrief.groupBy({ by: ['source', 'reason'], where: { createdAt: { gte: since } }, _count: { _all: true }, _sum: { inputTokens: true, outputTokens: true } }),
    prisma.aiDebrief.count({ where: { createdAt: { gte: since }, gateFailures: { not: '[]' } } }),
    prisma.trackingEvent.count({ where: { name: 'invite_link_created', occurredAt: { gte: since } } }),
    prisma.trackingEvent.count({ where: { name: 'invite_accepted', occurredAt: { gte: since } } }),
    prisma.organisation.findMany({ where: { matchStatus: 'REVIEW' }, select: { id: true, name: true, kind: true, state: true }, take: 20 }),
  ]);

  return {
    windowDays: days,
    signups: users.length,
    activated: activated.size,
    sources: [...bySource.entries()].map(([source, r]) => ({ source, ...r })).sort((a, b) => b.signups - a.signups),
    invites: { linksCreated: invitesCreated, accepted: invitesAccepted },
    cost: {
      spend: spendBy,
      totalSpend,
      paidCostPerActivated: {
        META: costPerActivated(spendBy.META ?? 0, paidActivated.META),
        GOOGLE: costPerActivated(spendBy.GOOGLE ?? 0, paidActivated.GOOGLE),
      },
      // No spend entered yet means "unknown", not ₹0.
      blendedCostPerActivated: totalSpend > 0 ? costPerActivated(totalSpend, activated.size) : null,
    },
    tracking: [...tracking.entries()].map(([name, r]) => ({ name, ...r })).sort((a, b) => b.total - a.total),
    outbox: { byStatus: Object.fromEntries(outbox.map(o => [o.status, o._count._all])), dead },
    ai: {
      bySourceReason: ai.map(a => ({ source: a.source, reason: a.reason, count: a._count._all, inputTokens: a._sum.inputTokens ?? 0, outputTokens: a._sum.outputTokens ?? 0 })),
      withGateFailures: aiGateFailures,
    },
    organisationReviewQueue: reviewQueue,
  };
}

/**
 * The top 20 by score next to a random 20 (the same 20 all day), for a manual
 * "is this person really worth a personal message?" review. Shows usage only.
 */
export async function getScoreReview(now = new Date()) {
  const recent = await prisma.user.findMany({
    where: { isAdult: true, createdAt: { gte: new Date(now.getTime() - 90 * DAY_MS) } },
    select: { id: true, name: true, role: true, organisation: { select: { name: true } } },
    take: 500,
  });
  const scored = await Promise.all(recent.map(async u => ({ user: u, score: scoreUser(await getUserMetrics(u.id, now)) })));
  const top = [...scored].sort((a, b) => b.score.points - a.score.points).slice(0, 20);
  const topIds = new Set(top.map(t => t.user.id));
  const day = istDayKey(now);
  const random = scored
    .filter(s => !topIds.has(s.user.id))
    .sort((a, b) => hash(a.user.id + day).localeCompare(hash(b.user.id + day)))
    .slice(0, 20);
  const reviews = await prisma.scoreReview.findMany({ where: { userId: { in: [...top, ...random].map(s => s.user.id) } }, orderBy: { createdAt: 'desc' } });
  const latest = new Map<string, string>();
  for (const r of reviews) if (!latest.has(`${r.userId}:${r.sample}`)) latest.set(`${r.userId}:${r.sample}`, r.verdict);

  const row = (sample: 'TOP' | 'RANDOM') => (s: (typeof scored)[number]) => ({
    userId: s.user.id,
    firstName: s.user.name?.split(' ')[0] ?? '—',
    role: s.user.role,
    organisation: s.user.organisation?.name ?? null,
    points: s.score.points,
    route: s.score.route,
    reasons: s.score.reasons,
    verdict: latest.get(`${s.user.id}:${sample}`) ?? null,
  });
  const verdicts = await prisma.scoreReview.groupBy({ by: ['sample', 'verdict'], _count: { _all: true } });
  return { top: top.map(row('TOP')), random: random.map(row('RANDOM')), verdicts: verdicts.map(v => ({ sample: v.sample, verdict: v.verdict, count: v._count._all })) };
}

const hash = (s: string) => createHash('sha256').update(s).digest('hex');

export const scoreReviewSchema = z.strictObject({
  userId: z.string().min(1).max(40),
  sample: z.enum(['TOP', 'RANDOM']),
  verdict: z.enum(['YES', 'NO']),
});

export async function recordScoreReview(body: unknown) {
  const input = scoreReviewSchema.parse(body);
  const score = scoreUser(await getUserMetrics(input.userId));
  await prisma.scoreReview.create({ data: { ...input, scoreAtReview: score.points } });
}

export const adSpendSchema = z.strictObject({
  channel: z.enum(['META', 'GOOGLE']),
  day: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
  amountInr: z.number().positive().max(1_000_000),
});

export async function addAdSpend(body: unknown) {
  const input = adSpendSchema.parse(body);
  await prisma.adSpend.create({ data: input });
}
