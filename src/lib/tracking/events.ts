/**
 * The 15 first-party events. Names are snake_case and at most 40 characters.
 * Parameters never carry personal data, isAdult, date of birth, email or ₹ values.
 * Every event has a UUID event_id shared with GA4 and Meta for de-duplication.
 */
export const EVENT_NAMES = [
  'demo_started',
  'demo_completed',
  'sign_up',
  'run_started',
  'sim_day_completed',
  'run_completed',
  'case_started',
  'case_completed',
  'batch_created',
  'batch_joined',
  'invite_link_created',
  'invite_accepted',
  'share_card_created',
  'share_card_viewed',
  'planner_calculated',
] as const;
export type EventName = (typeof EVENT_NAMES)[number];

/** Events the browser may report. Everything else is written by the server next to the action. */
export const CLIENT_EVENTS = ['demo_started', 'demo_completed', 'share_card_created', 'share_card_viewed', 'planner_calculated'] as const satisfies readonly EventName[];
export type ClientEventName = (typeof CLIENT_EVENTS)[number];

/** GA4 recommended names where the meaning matches; otherwise the first-party name. */
export const GA4_EVENT: Partial<Record<EventName, string>> = {
  demo_started: 'tutorial_begin',
  demo_completed: 'tutorial_complete',
  sign_up: 'sign_up',
  run_started: 'level_start',
  run_completed: 'level_end',
  batch_joined: 'join_group',
  share_card_created: 'share',
};

/** Events sent to Meta (Pixel and Conversions API), only for consenting adults. Neutral names, no values. */
export const META_EVENT: Partial<Record<EventName, { name: string; standard: boolean }>> = {
  demo_completed: { name: 'DemoCompleted', standard: false },
  sign_up: { name: 'CompleteRegistration', standard: true },
};

/** Allowed parameters per event. Anything else is dropped. */
const PARAMS: Record<EventName, readonly string[]> = {
  demo_started: ['demo_id'],
  demo_completed: ['demo_id', 'duration_bucket'],
  sign_up: ['method'],
  run_started: ['sim_id', 'scenario_id', 'source'],
  sim_day_completed: ['sim_id', 'day_index'],
  run_completed: ['sim_id', 'success', 'score_band'],
  case_started: ['case_id'],
  case_completed: ['case_id', 'rubric_band'],
  batch_created: ['batch_size_bucket'],
  batch_joined: ['group_id'],
  invite_link_created: ['channel'],
  invite_accepted: ['channel'],
  share_card_created: ['method', 'content_type', 'item_id'],
  share_card_viewed: ['content_type', 'item_id'],
  planner_calculated: ['planner_type'],
};

const SAFE_VALUE = /^[\w\-.:]{1,100}$/;

export function isEventName(name: unknown): name is EventName {
  return typeof name === 'string' && (EVENT_NAMES as readonly string[]).includes(name);
}

export function isClientEvent(name: unknown): name is ClientEventName {
  return typeof name === 'string' && (CLIENT_EVENTS as readonly string[]).includes(name);
}

/** Keep only allowed keys with short, plain values (no spaces, @ or other personal-data shapes). */
export function sanitizeProps(name: EventName, props: unknown): Record<string, string | number | boolean> {
  const out: Record<string, string | number | boolean> = {};
  if (typeof props !== 'object' || props === null) return out;
  for (const key of PARAMS[name]) {
    const v = (props as Record<string, unknown>)[key];
    if (typeof v === 'number' && Number.isFinite(v)) out[key] = v;
    else if (typeof v === 'boolean') out[key] = v;
    else if (typeof v === 'string' && SAFE_VALUE.test(v)) out[key] = v;
  }
  return out;
}

/** Score band for a 0–100 score, so exact scores never leave the app. */
export function scoreBand(score: number): string {
  if (score >= 85) return '85_100';
  if (score >= 70) return '70_84';
  if (score >= 50) return '50_69';
  return '0_49';
}
