import { createHash } from 'crypto';
import { ANON_ID_COOKIE, CONSENT_COOKIE, parseConsent, readCookie, type Consent } from '../lib/consent';
import { FIRST_TOUCH_COOKIE, readFirstTouch, type FirstTouch } from '../lib/first-touch';

export interface RequestContext {
  ip?: string;
  userAgent?: string;
  consent: Consent | null;
  anonId?: string;
  firstTouch: FirstTouch | null;
  fbp?: string;
  fbc?: string;
  referer?: string;
}

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const FB_COOKIE = /^fb\.\d\.\d+\.[\w\-.]{1,200}$/;

/** Read what tracking and rate limits need from request headers. */
export function requestContext(headers: Headers): RequestContext {
  const cookie = headers.get('cookie') ?? '';
  const anonId = readCookie(cookie, ANON_ID_COOKIE);
  const fbp = readCookie(cookie, '_fbp');
  const fbc = readCookie(cookie, '_fbc');
  return {
    ip: headers.get('x-forwarded-for')?.split(',')[0]?.trim() || headers.get('x-real-ip') || undefined,
    userAgent: headers.get('user-agent')?.slice(0, 400) ?? undefined,
    consent: parseConsent(readCookie(cookie, CONSENT_COOKIE)),
    anonId: anonId && UUID.test(anonId) ? anonId : undefined,
    firstTouch: readFirstTouch(readCookie(cookie, FIRST_TOUCH_COOKIE)),
    fbp: fbp && FB_COOKIE.test(fbp) ? fbp : undefined,
    fbc: fbc && FB_COOKIE.test(fbc) ? fbc : undefined,
    referer: headers.get('referer')?.slice(0, 500) ?? undefined,
  };
}

/** A keyed hash of the IP address, so rate-limit rows never store the raw IP. */
export function ipKey(ip: string | undefined): string {
  return createHash('sha256').update(`${process.env.NEXTAUTH_SECRET ?? ''}:${ip ?? 'unknown'}`).digest('hex').slice(0, 32);
}
