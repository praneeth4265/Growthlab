import { randomUUID } from 'crypto';
import bcrypt from 'bcryptjs';
import { z } from 'zod';
import { after } from 'next/server';
import { prisma } from './db';
import { ServiceError, isUniqueConstraintError } from './http-errors';
import { passwordProblem } from '../lib/password';
import { CONSENT_VERSION } from '../lib/consent';
import { randomCode } from '../lib/codes';
import { automationsEnabled, enqueue } from './gtm/outbox';
import { META_EVENT, sanitizeProps } from '../lib/tracking/events';
import { dispatchMetaEvent, isMetaEligible } from './tracking';
import type { RequestContext } from './request-context';

// ─── Sign-up ─────────────────────────────────────────────────────────────────

export const registerSchema = z.strictObject({
  email: z.email('Enter a valid email address.').max(200),
  password: z.string().max(200),
  name: z.string().trim().min(1, 'Name is required.').max(100),
  /** Worked out in the browser from the date of birth, which is never sent. */
  isAdult: z.literal(true, 'You must be 18 or older to create an account.'),
  turnstileToken: z.string().max(4000).optional(),
}).superRefine((v, ctx) => {
  const problem = passwordProblem(v.password, v.email);
  if (problem) ctx.addIssue({ code: 'custom', path: ['password'], message: problem });
});

const emailTaken = () => new ServiceError('EMAIL_TAKEN', 409, 'An account with this email already exists.');

/**
 * After any new account: copy first-touch attribution and the cookie consent
 * choice, record sign_up (and invite_accepted), and send CompleteRegistration
 * to Meta when the person is an adult who allowed ads measurement.
 */
export async function onNewAccount(userId: string, ctx: RequestContext, method: 'credentials' | 'google', isAdult: boolean) {
  const consent = ctx.consent;
  const inviter = ctx.firstTouch?.ref
    ? await prisma.user.findUnique({ where: { inviteCode: ctx.firstTouch.ref }, select: { id: true } })
    : null;

  const eligible = isMetaEligible('sign_up', consent?.ads === true, isAdult);
  const eventId = randomUUID();
  await prisma.$transaction(async tx => {
    await tx.user.update({
      where: { id: userId },
      data: {
        firstTouch: ctx.firstTouch ? JSON.stringify(ctx.firstTouch) : null,
        consentAnalytics: consent?.analytics === true,
        consentAds: consent?.ads === true,
        consentVersion: consent ? CONSENT_VERSION : null,
        consentUpdatedAt: consent ? new Date() : null,
      },
    });
    await tx.trackingEvent.create({
      data: {
        id: eventId,
        name: 'sign_up',
        userId,
        anonId: ctx.anonId,
        props: JSON.stringify(sanitizeProps('sign_up', { method })),
        consentAnalytics: consent?.analytics === true,
        consentAds: consent?.ads === true,
        metaStatus: eligible ? 'PENDING' : 'NOT_ELIGIBLE',
      },
    });
    if (inviter && inviter.id !== userId) {
      await tx.trackingEvent.create({
        data: {
          id: randomUUID(),
          name: 'invite_accepted',
          userId,
          props: JSON.stringify({ channel: 'link' }),
          consentAnalytics: consent?.analytics === true,
          consentAds: consent?.ads === true,
        },
      });
    }
  });

  if (eligible) after(() => dispatchMetaEvent(eventId, 'sign_up', ctx, userId));
  return { eventId, metaEvent: eligible ? META_EVENT.sign_up!.name : null };
}

/** With `guestId`, the guest's own account becomes the new one, so their runs and streak carry on. */
export async function registerWithPassword(body: unknown, ctx: RequestContext, guestId?: string) {
  const input = registerSchema.parse(body);
  const email = input.email.toLowerCase();
  if (await prisma.user.findUnique({ where: { email } })) throw emailTaken();
  const data = { email, name: input.name, password: await bcrypt.hash(input.password, 12), role: 'USER', isAdult: true };
  const save = async () => {
    const claimed = guestId ? await prisma.user.updateMany({ where: { id: guestId, role: 'GUEST' }, data }) : null;
    return claimed?.count ? { id: guestId! } : prisma.user.create({ data });
  };
  // Two sign-ups for one email at the same moment: the second gets the same answer as a later one.
  const user = await save().catch(e => { throw isUniqueConstraintError(e) ? emailTaken() : e; });
  const tracking = await onNewAccount(user.id, ctx, 'credentials', true);
  return { id: user.id, ...tracking };
}

// ─── Age confirmation (Google accounts) ─────────────────────────────────────

/**
 * Google does not tell us a person's age, so Google accounts confirm it once.
 * Under 18: the account and everything in it is deleted.
 */
export async function confirmAge(userId: string, isAdult: boolean, ctx: RequestContext) {
  if (!isAdult) {
    await deleteAccount(userId);
    return { deleted: true };
  }
  await prisma.user.update({ where: { id: userId }, data: { isAdult: true } });

  // The sign-up event could not go to Meta before the age was known.
  const user = await prisma.user.findUniqueOrThrow({ where: { id: userId }, select: { consentAds: true } });
  if (user.consentAds) {
    const signUp = await prisma.trackingEvent.findFirst({ where: { userId, name: 'sign_up', metaStatus: 'NOT_ELIGIBLE' } });
    if (signUp) {
      await prisma.trackingEvent.update({ where: { id: signUp.id }, data: { metaStatus: 'PENDING' } });
      after(() => dispatchMetaEvent(signUp.id, 'sign_up', ctx, userId));
    }
  }
  return { deleted: false };
}

// ─── Consent ────────────────────────────────────────────────────────────────

export const consentSchema = z.strictObject({
  analytics: z.boolean(),
  ads: z.boolean(),
});

/** Keep a record of every choice; for signed-in people, also store it on the account. */
export async function recordConsent(userId: string | null, body: unknown, ctx: RequestContext) {
  const input = consentSchema.parse(body);
  await prisma.consentRecord.create({
    data: { userId, anonId: ctx.anonId, version: CONSENT_VERSION, analytics: input.analytics, ads: input.ads },
  });
  if (userId) {
    await prisma.user.update({
      where: { id: userId },
      data: { consentAnalytics: input.analytics, consentAds: input.ads, consentVersion: CONSENT_VERSION, consentUpdatedAt: new Date() },
    });
  }
}

// ─── Account settings ───────────────────────────────────────────────────────

export async function getAccount(userId: string) {
  const user = await prisma.user.findUnique({
    where: { id: userId },
    select: {
      email: true, name: true, role: true, isAdult: true, consentEmail: true, consentContact: true, consentAnalytics: true, consentAds: true,
      inviteCode: true, password: true, batch: { select: { name: true } },
      organisation: { select: { id: true, name: true, kind: true } },
    },
  });
  if (!user) throw new Error('UNAUTHORIZED');
  const { password, batch, ...rest } = user;
  return { ...rest, hasPassword: password !== null, batchName: batch?.name ?? null };
}

export const accountPatchSchema = z.strictObject({
  consentEmail: z.boolean().optional(),
  consentContact: z.boolean().optional(),
});

export async function updateAccount(userId: string, body: unknown) {
  const input = accountPatchSchema.parse(body);
  await prisma.user.update({ where: { id: userId }, data: input });
}

/** A short code for "?ref=CODE" invite links. Created once per person. */
export async function ensureInviteCode(userId: string): Promise<string> {
  const user = await prisma.user.findUniqueOrThrow({ where: { id: userId }, select: { inviteCode: true } });
  if (user.inviteCode) return user.inviteCode;
  for (let i = 0; i < 5; i++) {
    const code = randomCode(8);
    const updated = await prisma.user.updateMany({ where: { id: userId, inviteCode: null }, data: { inviteCode: code } }).catch(() => null);
    if (updated?.count) {
      await prisma.trackingEvent.create({ data: { id: randomUUID(), name: 'invite_link_created', userId, props: JSON.stringify({ channel: 'link' }) } });
      return code;
    }
    const again = await prisma.user.findUniqueOrThrow({ where: { id: userId }, select: { inviteCode: true } });
    if (again.inviteCode) return again.inviteCode;
  }
  throw new ServiceError('INVITE_FAILED', 500, 'Could not create an invite link. Please try again.');
}

/**
 * Delete the account and everything in it (runs, cases, batches it owns).
 * Event rows are kept without the user id, so totals stay correct but no
 * longer point at a person.
 */
export async function deleteAccount(userId: string) {
  const user = await prisma.user.findUnique({ where: { id: userId }, select: { email: true, crmSyncedAt: true, consentEmail: true } });
  await prisma.$transaction(async tx => {
    // Ask n8n to erase the contact from HubSpot and Brevo too.
    if (user && automationsEnabled() && (user.crmSyncedAt || user.consentEmail)) {
      await enqueue(tx, 'contact.delete', { email: user.email, reason: 'account_deleted' });
    }
    await tx.trackingEvent.updateMany({ where: { userId }, data: { userId: null, anonId: null } });
    await tx.consentRecord.updateMany({ where: { userId }, data: { userId: null, anonId: null } });
    await tx.scoreReview.deleteMany({ where: { userId } });
    // Messages about this person that were already sent still hold their email.
    if (user) await tx.outboxMessage.deleteMany({ where: { topic: 'contact.upsert', payload: { contains: JSON.stringify(user.email) } } });
    await tx.user.delete({ where: { id: userId } });
  });
}

