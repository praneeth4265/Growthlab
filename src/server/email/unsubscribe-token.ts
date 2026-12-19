import { createHmac, timingSafeEqual } from 'crypto';

/** A signed token so an email's unsubscribe link works without signing in. */
export function unsubscribeToken(userId: string, secret = process.env.NEXTAUTH_SECRET ?? ''): string {
  return createHmac('sha256', secret).update(`unsubscribe:${userId}`).digest('base64url').slice(0, 32);
}

export function verifyUnsubscribeToken(userId: string, token: string, secret = process.env.NEXTAUTH_SECRET ?? ''): boolean {
  if (!secret) return false;
  const expected = Buffer.from(unsubscribeToken(userId, secret));
  const given = Buffer.from(token);
  return expected.length === given.length && timingSafeEqual(expected, given);
}
