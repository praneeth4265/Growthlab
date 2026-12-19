import { prisma } from '../db';
import { scoreUser } from '../../domain/gtm/score';
import { after } from 'next/server';
import { automationsEnabled, drainOutbox, enqueue } from './outbox';
import { getUserMetrics } from './metrics';

/** HubSpot Free allows 1,000 contacts; stop syncing new ones before that. */
const hubspotCap = () => Number(process.env.HUBSPOT_CONTACT_CAP ?? 900);

/**
 * Decide what the CRM and email tool should know about a person, and queue it.
 * Only people who opted in are sent: HubSpot needs consentContact plus a
 * reason to talk (a score of 25+ or an organisation); Brevo needs consentEmail.
 * Sent: email, first name, organisation name and kind, score band and route.
 * Never sent: answers, scores of runs, events, age or date of birth.
 */
export async function syncContact(userId: string) {
  if (!automationsEnabled()) return { queued: false, reason: 'automations_off' };
  const user = await prisma.user.findUnique({
    where: { id: userId },
    select: { id: true, email: true, name: true, isAdult: true, consentContact: true, consentEmail: true, crmSyncedAt: true, organisation: { select: { name: true, kind: true } } },
  });
  if (!user || !user.isAdult) return { queued: false, reason: 'no_user' };

  if (!user.consentContact && !user.consentEmail) {
    // Consent withdrawn after an earlier sync: remove the contact downstream.
    if (user.crmSyncedAt) {
      await prisma.$transaction(async tx => {
        await enqueue(tx, 'contact.delete', { email: user.email, reason: 'consent_withdrawn' });
        await tx.user.update({ where: { id: user.id }, data: { crmSyncedAt: null } });
      });
      return { queued: true, reason: 'deleted' };
    }
    return { queued: false, reason: 'no_consent' };
  }

  const score = scoreUser(await getUserMetrics(user.id));
  const hubspotEligible = user.consentContact && (score.points >= 25 || user.organisation !== null);
  const underCap = user.crmSyncedAt !== null || (await prisma.user.count({ where: { crmSyncedAt: { not: null } } })) < hubspotCap();
  const toHubspot = hubspotEligible && underCap;
  const toBrevo = user.consentEmail;
  if (!toHubspot && !toBrevo) return { queued: false, reason: 'not_eligible' };

  await prisma.$transaction(async tx => {
    await enqueue(tx, 'contact.upsert', {
      email: user.email,
      firstName: user.name?.split(' ')[0] ?? null,
      organisation: user.organisation ? { name: user.organisation.name, kind: user.organisation.kind } : null,
      score: { points: score.points, band: score.band, route: score.route, segments: score.segments },
      consents: { contact: user.consentContact, weeklyEmail: user.consentEmail },
      destinations: { hubspot: toHubspot, brevo: toBrevo },
    });
    if (toHubspot) await tx.user.update({ where: { id: user.id }, data: { crmSyncedAt: new Date() } });
  });
  return { queued: true, reason: toHubspot ? 'hubspot' : 'brevo_only' };
}

/**
 * After a meaningful action, re-sync the contact and try to deliver the
 * outbox, without delaying the response. Failures stay queued for the cron.
 */
export function syncAfterResponse(userId: string) {
  after(async () => {
    try {
      await syncContact(userId);
      await drainOutbox({ limit: 10 });
    } catch (error) {
      console.error('Contact sync failed:', (error as Error).message);
    }
  });
}
