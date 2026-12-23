import { randomUUID } from 'crypto';
import { prisma } from './db';
import { ServiceError } from './http-errors';
import type { AuthUser } from './permissions';
import { GUEST_LIMIT, guestMayPlay } from '../domain/retention/guest';
import type { CampaignConfigSnapshot } from '../domain/simulation/types';

/** Unused guest accounts go after this long. */
const GUEST_KEPT_DAYS = 30;

/**
 * A guest is a real account with no name, email or password, so runs, cases and
 * the streak all work. Signing up fills in the same row, and nothing is lost.
 */
export async function createGuest() {
  return prisma.user.create({ data: { email: `guest-${randomUUID()}@guest.invalid`, role: 'GUEST', isAdult: true } });
}

/** Campaigns and cases a guest has opened. A campaign counts from day 1, a case from its first report. */
export async function guestPlayed(userId: string) {
  const [campaigns, attempts] = await Promise.all([
    prisma.campaign.findMany({ where: { userId, currentDay: { gt: 0 } }, select: { configSnapshot: true } }),
    prisma.caseAttempt.findMany({ where: { userId, OR: [{ status: 'SUBMITTED' }, { unlocked: { not: '[]' } }] }, select: { caseSlug: true } }),
  ]);
  return {
    limit: GUEST_LIMIT,
    campaigns: [...new Set(campaigns.map(c => (JSON.parse(c.configSnapshot) as CampaignConfigSnapshot).scenarioSlug ?? 'custom'))],
    cases: [...new Set(attempts.map(a => a.caseSlug))],
  };
}

const full = (what: string, all: string) =>
  new ServiceError('GUEST_LIMIT', 403, `You have played your two guest ${what}. A free account opens all ${all}, and what you have done so far comes with you.`);

export async function assertMayPlayCampaign(user: AuthUser, slug: string | undefined) {
  if (user.role !== 'GUEST') return;
  if (!slug) throw new ServiceError('GUEST_LIMIT', 403, 'Setting up your own campaign needs a free account.');
  if (!guestMayPlay((await guestPlayed(user.id)).campaigns, slug)) throw full('campaigns', 'twelve');
}

export async function assertMayPlayCase(user: AuthUser, slug: string) {
  if (user.role !== 'GUEST') return;
  if (!guestMayPlay((await guestPlayed(user.id)).cases, slug)) throw full('cases', 'ten');
}

/** Batches, invites and organisations belong to people who can be recognised again. */
export function assertAccount(user: AuthUser) {
  if (user.role === 'GUEST') throw new ServiceError('ACCOUNT_NEEDED', 403, 'This needs a free account.');
}

/** Delete guests who have not been back for a month. Their runs go with them. */
export async function deleteStaleGuests(now = new Date()) {
  const before = new Date(now.getTime() - GUEST_KEPT_DAYS * 86_400_000);
  const stale = await prisma.user.findMany({
    where: { role: 'GUEST', createdAt: { lt: before }, campaigns: { none: { updatedAt: { gte: before } } }, caseAttempts: { none: { createdAt: { gte: before } } }, dailyAnswers: { none: { createdAt: { gte: before } } } },
    select: { id: true }, take: 200,
  });
  const ids = stale.map(u => u.id);
  await prisma.$transaction([
    prisma.trackingEvent.updateMany({ where: { userId: { in: ids } }, data: { userId: null, anonId: null } }),
    prisma.consentRecord.updateMany({ where: { userId: { in: ids } }, data: { userId: null, anonId: null } }),
    prisma.user.deleteMany({ where: { id: { in: ids } } }),
  ]);
  return ids.length;
}
