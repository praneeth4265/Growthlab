/**
 * Cookie consent. Necessary cookies (sign-in, security, this choice) are always
 * on. Analytics and ads measurement are off until the visitor turns them on,
 * and can be turned off again from "Cookie settings" at any time.
 */
export const CONSENT_COOKIE = 'alr_consent';
export const ANON_ID_COOKIE = 'alr_aid';
/** Bump when the notice or the purposes change; visitors are asked again. */
export const CONSENT_VERSION = '2026-12-v1';
export const CONSENT_MAX_AGE = 60 * 60 * 24 * 180; // 180 days

export interface Consent {
  version: string;
  analytics: boolean;
  /** Ads measurement. Only offered to people who confirm they are 18 or older. */
  ads: boolean;
  at: string;
}

export function serializeConsent(c: Consent): string {
  return encodeURIComponent(JSON.stringify(c));
}

/** The stored choice, or null when there is none or it is for an older notice. */
export function parseConsent(raw: string | undefined | null): Consent | null {
  if (!raw) return null;
  try {
    const c = JSON.parse(decodeURIComponent(raw)) as Partial<Consent>;
    if (c.version !== CONSENT_VERSION) return null;
    return { version: c.version, analytics: c.analytics === true, ads: c.ads === true, at: String(c.at ?? '').slice(0, 40) };
  } catch {
    return null;
  }
}

export function readCookie(cookieHeader: string, name: string): string | undefined {
  for (const part of cookieHeader.split(';')) {
    const [k, ...v] = part.trim().split('=');
    if (k === name) return v.join('=');
  }
  return undefined;
}
