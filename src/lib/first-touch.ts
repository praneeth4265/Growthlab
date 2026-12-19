/**
 * First-touch attribution: where a visitor first came from. Saved once in a
 * first-party cookie (campaign parameters only, no identifiers) and copied to
 * the account at sign-up.
 */
export const FIRST_TOUCH_COOKIE = 'alr_ft';
export const FIRST_TOUCH_MAX_AGE = 60 * 60 * 24 * 90; // 90 days

const KEYS = ['utm_source', 'utm_medium', 'utm_campaign', 'utm_content', 'utm_term', 'ref'] as const;
type Key = (typeof KEYS)[number];

export interface FirstTouch extends Partial<Record<Key, string>> {
  landing: string;
  referrerHost?: string;
  at: string;
}

const SAFE = /^[\w\-.~+ ]{1,100}$/;

function clean(value: string | null | undefined): string | undefined {
  if (!value) return undefined;
  const v = value.trim().slice(0, 100);
  return SAFE.test(v) ? v : undefined;
}

export function parseFirstTouch(url: URL, referrer: string | null, at: Date): FirstTouch {
  const ft: FirstTouch = { landing: url.pathname.slice(0, 100), at: at.toISOString() };
  for (const k of KEYS) {
    const v = clean(url.searchParams.get(k));
    if (v) ft[k] = v;
  }
  if (referrer) {
    try {
      const host = new URL(referrer).hostname;
      if (host && host !== url.hostname) ft.referrerHost = clean(host);
    } catch {
      // Ignore malformed referrers.
    }
  }
  return ft;
}

export function readFirstTouch(raw: string | undefined): FirstTouch | null {
  if (!raw) return null;
  try {
    const data = JSON.parse(decodeURIComponent(raw)) as Record<string, unknown>;
    if (typeof data.landing !== 'string' || typeof data.at !== 'string') return null;
    const ft: FirstTouch = { landing: data.landing.slice(0, 100), at: data.at.slice(0, 40) };
    for (const k of [...KEYS, 'referrerHost'] as const) {
      const v = typeof data[k] === 'string' ? clean(data[k] as string) : undefined;
      if (v) ft[k] = v;
    }
    return ft;
  } catch {
    return null;
  }
}
