// ─── Where a sign-up came from ───────────────────────────────────────────────
// From the first-touch record. Paid traffic must be tagged with a paid
// utm_medium (cpc, paid_social, …) so it is not confused with organic posts.

export type AdChannel = 'META' | 'GOOGLE';

const META_SOURCES = new Set(['meta', 'facebook', 'fb', 'instagram', 'ig']);
const GOOGLE_SOURCES = new Set(['google', 'adwords', 'gads']);
const PAID_MEDIUMS = new Set(['cpc', 'ppc', 'paid', 'paid_social', 'paidsocial', 'paid-social', 'ads', 'display']);

export interface FirstTouchLike {
  utm_source?: string;
  utm_medium?: string;
  ref?: string;
  referrerHost?: string;
}

export function attributeSource(ft: FirstTouchLike | null): { source: string; channel: AdChannel | null; paid: boolean } {
  if (!ft) return { source: 'unknown', channel: null, paid: false };
  const src = ft.utm_source?.toLowerCase();
  if (src) {
    const channel: AdChannel | null = META_SOURCES.has(src) ? 'META' : GOOGLE_SOURCES.has(src) ? 'GOOGLE' : null;
    const paid = channel !== null && PAID_MEDIUMS.has(ft.utm_medium?.toLowerCase() ?? '');
    return { source: channel ? `${channel.toLowerCase()}${paid ? ' (paid)' : ' (organic)'}` : src, channel, paid };
  }
  if (ft.ref) return { source: 'invite', channel: null, paid: false };
  if (ft.referrerHost) return { source: ft.referrerHost.replace(/^www\./, ''), channel: null, paid: false };
  return { source: 'direct', channel: null, paid: false };
}

/** Cost per activated user; null when nobody activated yet. */
export function costPerActivated(spend: number, activated: number): number | null {
  return activated > 0 ? spend / activated : null;
}
