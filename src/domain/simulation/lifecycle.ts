// ─── Campaign Lifecycle ──────────────────────────────────────────────────────
// PRD FR-05, FR-06, FR-08 — status values and allowed transitions.
// COMPLETED and ABANDONED are terminal: nothing can change them.

import type { CampaignStatus } from './types';

export type CampaignAction = 'LAUNCH' | 'ADVANCE' | 'PAUSE' | 'RESUME' | 'ABANDON';

/** Statuses each action may start from. */
export const ALLOWED_FROM: Record<CampaignAction, readonly CampaignStatus[]> = {
  LAUNCH: ['DRAFT'],
  ADVANCE: ['ACTIVE'],
  PAUSE: ['ACTIVE'],
  RESUME: ['PAUSED'],
  ABANDON: ['DRAFT', 'ACTIVE', 'PAUSED'],
};

/** Status after a successful action. ADVANCE may also end in COMPLETED on the final day. */
export const STATUS_AFTER: Record<Exclude<CampaignAction, 'ADVANCE'>, CampaignStatus> = {
  LAUNCH: 'ACTIVE',
  PAUSE: 'PAUSED',
  RESUME: 'ACTIVE',
  ABANDON: 'ABANDONED',
};

export function canTransition(status: string, action: CampaignAction): boolean {
  return (ALLOWED_FROM[action] as readonly string[]).includes(status);
}

export function isTerminal(status: string): boolean {
  return status === 'COMPLETED' || status === 'ABANDONED';
}

/**
 * A finished or abandoned run can be replayed. Replaying never changes the
 * original: it creates a new DRAFT campaign with the same config and seed (FR-09).
 */
export function canReplay(status: string): boolean {
  return isTerminal(status);
}
