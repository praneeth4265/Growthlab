import { randomUUID } from 'crypto';
import type { Prisma, PrismaClient } from '@prisma/client';
import { prisma } from './db';
import { META_EVENT, sanitizeProps, type EventName } from '../lib/tracking/events';
import { sendCapiEvent } from './meta-capi';
import type { RequestContext } from './request-context';

type Db = PrismaClient | Prisma.TransactionClient;

/**
 * Write a first-party event for a signed-in action. Pass the transaction
 * client so the event commits (or rolls back) with the action itself.
 */
export async function recordServerEvent(
  db: Db,
  name: EventName,
  userId: string,
  props: Record<string, unknown> = {},
): Promise<string> {
  const user = await db.user.findUnique({ where: { id: userId }, select: { consentAnalytics: true, consentAds: true } });
  const id = randomUUID();
  await db.trackingEvent.create({
    data: {
      id,
      name,
      userId,
      props: JSON.stringify(sanitizeProps(name, props)),
      consentAnalytics: user?.consentAnalytics ?? false,
      consentAds: user?.consentAds ?? false,
    },
  });
  return id;
}

/** Whether this event may go to Meta: a Meta event, ads consent, and an adult. */
export function isMetaEligible(name: EventName, adsConsent: boolean, isAdult: boolean): boolean {
  return Boolean(META_EVENT[name]) && adsConsent && isAdult;
}

/**
 * Send an already-recorded event to the Conversions API and store the result.
 * Call it inside `after()` so the response is not delayed.
 */
export async function dispatchMetaEvent(eventId: string, name: EventName, ctx: RequestContext, externalId: string | undefined) {
  const meta = META_EVENT[name];
  if (!meta) return;
  const row = await prisma.trackingEvent.findUnique({ where: { id: eventId }, select: { occurredAt: true } });
  if (!row) return;
  const status = await sendCapiEvent({
    eventName: meta.name,
    eventId,
    eventTime: row.occurredAt,
    sourceUrl: ctx.referer,
    ip: ctx.ip,
    userAgent: ctx.userAgent,
    fbp: ctx.fbp,
    fbc: ctx.fbc,
    externalId,
  });
  await prisma.trackingEvent.update({
    where: { id: eventId },
    data: { metaStatus: status, metaSentAt: status === 'SENT' ? new Date() : undefined },
  });
}
