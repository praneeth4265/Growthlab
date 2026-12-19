import { createHash } from 'crypto';

/**
 * Meta Conversions API. Sends only neutral event names with no values, for
 * consenting adults. The event_id matches the browser Pixel's eventID so Meta
 * counts the event once.
 */
export interface CapiInput {
  eventName: string;
  eventId: string;
  eventTime: Date;
  sourceUrl?: string;
  ip?: string;
  userAgent?: string;
  fbp?: string;
  fbc?: string;
  /** Our own user or anonymous id; sent hashed. */
  externalId?: string;
}

/** Meta rejects a whole request if any event is older than 7 days. */
const MAX_EVENT_AGE_MS = 7 * 86_400_000;

export function sha256(value: string): string {
  return createHash('sha256').update(value.trim().toLowerCase()).digest('hex');
}

export function buildCapiBody(input: CapiInput, testEventCode?: string) {
  const userData: Record<string, unknown> = {};
  if (input.ip) userData.client_ip_address = input.ip;
  if (input.userAgent) userData.client_user_agent = input.userAgent;
  if (input.fbp) userData.fbp = input.fbp;
  if (input.fbc) userData.fbc = input.fbc;
  if (input.externalId) userData.external_id = [sha256(input.externalId)];
  return {
    data: [{
      event_name: input.eventName,
      event_time: Math.floor(input.eventTime.getTime() / 1000),
      event_id: input.eventId,
      action_source: 'website',
      ...(input.sourceUrl ? { event_source_url: input.sourceUrl } : {}),
      user_data: userData,
    }],
    ...(testEventCode ? { test_event_code: testEventCode } : {}),
  };
}

export type CapiStatus = 'SENT' | 'FAILED' | 'NOT_CONFIGURED';

export async function sendCapiEvent(input: CapiInput, now = new Date()): Promise<CapiStatus> {
  const pixelId = process.env.META_PIXEL_ID ?? process.env.NEXT_PUBLIC_META_PIXEL_ID;
  const token = process.env.META_CAPI_ACCESS_TOKEN;
  if (!pixelId || !token) return 'NOT_CONFIGURED';
  if (now.getTime() - input.eventTime.getTime() > MAX_EVENT_AGE_MS) return 'FAILED';

  const version = process.env.META_GRAPH_API_VERSION ?? 'v24.0';
  try {
    const res = await fetch(`https://graph.facebook.com/${version}/${pixelId}/events?access_token=${encodeURIComponent(token)}`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(buildCapiBody(input, process.env.META_TEST_EVENT_CODE || undefined)),
      signal: AbortSignal.timeout(5000),
    });
    if (!res.ok) {
      console.error('Conversions API error:', res.status, (await res.text()).slice(0, 300));
      return 'FAILED';
    }
    return 'SENT';
  } catch (error) {
    console.error('Conversions API request failed:', (error as Error).message);
    return 'FAILED';
  }
}
