'use client';

import { CONSENT_COOKIE, parseConsent, readCookie, type Consent } from '../consent';
import { GA4_EVENT, META_EVENT, type ClientEventName, type EventName } from './events';

type Params = Record<string, string | number | boolean>;

declare global {
  interface Window {
    dataLayer?: unknown[];
    fbq?: (...args: unknown[]) => void;
  }
}

export function currentConsent(): Consent | null {
  if (typeof document === 'undefined') return null;
  return parseConsent(readCookie(document.cookie, CONSENT_COOKIE));
}

/** Send one event to GA4 (via GTM) and the Meta Pixel, each only with its consent. */
function toTags(name: EventName, eventId: string, params: Params, metaAllowed: boolean) {
  const consent = currentConsent();
  if (consent?.analytics && window.dataLayer) {
    window.dataLayer.push({ event: GA4_EVENT[name] ?? name, event_id: eventId, ...params });
  }
  const meta = META_EVENT[name];
  if (meta && metaAllowed && consent?.ads && window.fbq) {
    // eventID matches the Conversions API event_id, so Meta counts it once.
    window.fbq(meta.standard ? 'track' : 'trackCustom', meta.name, {}, { eventID: eventId });
  }
}

/**
 * Report a browser event. Nothing is sent unless the visitor allowed analytics
 * or ads measurement. The server keeps the first-party record and sends the
 * Conversions API copy.
 */
export function track(name: ClientEventName, params: Params = {}) {
  const consent = currentConsent();
  if (!consent || (!consent.analytics && !consent.ads)) return;
  const eventId = crypto.randomUUID();
  toTags(name, eventId, params, true);
  void fetch('/api/events', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ eventId, name, props: params }),
    keepalive: true,
  }).catch(() => undefined);
}

/** Mirror an event the server already recorded (for example sign_up) to GA4 and the Pixel. */
export function mirrorServerEvent(name: EventName, eventId: string, params: Params = {}, metaAllowed = false) {
  toTags(name, eventId, params, metaAllowed);
}
