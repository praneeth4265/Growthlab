import { createHmac, timingSafeEqual } from 'crypto';

/**
 * Signed webhooks between the app and n8n, both directions.
 * Signature = hex HMAC-SHA256(secret, `${timestamp}.${body}`), sent with the
 * timestamp in headers. Receivers reject old timestamps to stop replays.
 */
export const SIGNATURE_HEADER = 'x-alr-signature';
export const TIMESTAMP_HEADER = 'x-alr-timestamp';
export const DELIVERY_HEADER = 'x-alr-delivery';
export const MAX_SKEW_SECONDS = 300;

export function signBody(secret: string, timestamp: number, body: string): string {
  return createHmac('sha256', secret).update(`${timestamp}.${body}`).digest('hex');
}

export function verifySignature(secret: string, timestamp: string | null, signature: string | null, body: string, nowSeconds: number): boolean {
  if (!secret || !timestamp || !signature || !/^\d{9,12}$/.test(timestamp) || !/^[0-9a-f]{64}$/.test(signature)) return false;
  if (Math.abs(nowSeconds - Number(timestamp)) > MAX_SKEW_SECONDS) return false;
  const expected = Buffer.from(signBody(secret, Number(timestamp), body), 'hex');
  return timingSafeEqual(expected, Buffer.from(signature, 'hex'));
}

/** Minutes to wait before retry n (1-based): 1, 2, 4 … capped at 6 hours. */
export function backoffMinutes(attempt: number): number {
  return Math.min(2 ** (attempt - 1), 360);
}

/** After this many failed attempts a message is marked DEAD and shown on the admin page. */
export const MAX_ATTEMPTS = 10;
