import { prisma } from '../db';
import type { UserMetrics } from '../../domain/gtm/score';

/** A user is "activated" after a submitted case or a run that reached day 3. */
export const ACTIVATION_DAY = 3;

export async function activatedUserIds(userIds: string[]): Promise<Set<string>> {
  if (userIds.length === 0) return new Set();
  const [runs, cases] = await Promise.all([
    prisma.campaign.findMany({ where: { userId: { in: userIds }, currentDay: { gte: ACTIVATION_DAY } }, select: { userId: true }, distinct: ['userId'] }),
    prisma.caseAttempt.findMany({ where: { userId: { in: userIds }, status: 'SUBMITTED' }, select: { userId: true }, distinct: ['userId'] }),
  ]);
  return new Set([...runs.map(r => r.userId), ...cases.map(c => c.userId)]);
}

/** Usage numbers for scoring, computed from our own tables. */
export async function getUserMetrics(userId: string, now = new Date()): Promise<UserMetrics> {
  const user = await prisma.user.findUniqueOrThrow({
    where: { id: userId },
    select: { role: true, inviteCode: true, ownedBatches: { select: { _count: { select: { members: true } } } } },
  });
  const weekAgo = new Date(now.getTime() - 7 * 86_400_000);
  const invitees = user.inviteCode
    ? await prisma.user.findMany({ where: { firstTouch: { contains: `"ref":"${user.inviteCode}"` } }, select: { id: true } })
    : [];
  const [activated, completedRuns, casesCompleted, reportsShared, recent, invitedActivated] = await Promise.all([
    activatedUserIds([userId]),
    prisma.campaign.count({ where: { userId, status: 'COMPLETED' } }),
    prisma.caseAttempt.count({ where: { userId, status: 'SUBMITTED', score: { gte: 70 } } }),
    prisma.trackingEvent.count({ where: { userId, name: 'share_card_created' } }),
    prisma.trackingEvent.count({ where: { userId, occurredAt: { gte: weekAgo } } }),
    activatedUserIds(invitees.map(i => i.id)),
  ]);
  const batchSizes = user.ownedBatches.map(b => b._count.members);
  return {
    activated: activated.has(userId),
    completedRuns,
    casesCompleted,
    reportsShared,
    inviteSignups: invitees.length,
    inviteActivations: invitedActivated.size,
    isTrainer: user.role === 'TRAINER',
    batchCount: batchSizes.length,
    largestBatch: Math.max(0, ...batchSizes),
    activeLast7Days: recent > 0,
  };
}
