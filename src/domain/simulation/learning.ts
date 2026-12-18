// ─── Learning phase (event counter) ──────────────────────────────────────────
// Meta-style learning, modelled per ad set (one ad set per campaign here):
//
//   LEARNING ──(≥ 50 optimisation events in the rolling last 7 delivered days)──▶ ACTIVE
//   LEARNING ──(7 delivered days without exiting)──▶ LEARNING_LIMITED
//   LEARNING_LIMITED ──(rolling 7-day events reach 50)──▶ ACTIVE
//   any phase ──(significant edit)──▶ LEARNING, counter cleared
//
// "About 50 optimisation events within 7 days of the last significant edit" is
// Meta's published guidance. The ">20% budget change" reset rule is a
// practitioner heuristic, not a Meta rule: label it "modelled" in the UI.

import type { DecisionInput, AdjustBudgetPayload, LearningPhase, LearningStatus } from './types';

export const LEARNING_EXIT_EVENTS = 50;
export const LEARNING_WINDOW_DAYS = 7;
/** Budget moves strictly above this (in either direction) reset learning. Modelled heuristic. */
export const MATERIAL_BUDGET_CHANGE_PERCENT = 20;

/**
 * Efficiency penalties while not ACTIVE. TEACHING ASSUMPTIONS, not Meta figures:
 * they make the cost of unstable delivery visible without dominating the run.
 */
export const LEARNING_CPM_MULTIPLIER: Record<LearningPhase, number> = {
  LEARNING: 1.08,
  LEARNING_LIMITED: 1.05,
  ACTIVE: 1.0,
};
export const LEARNING_CVR_MULTIPLIER: Record<LearningPhase, number> = {
  LEARNING: 0.92,
  LEARNING_LIMITED: 0.95,
  ACTIVE: 1.0,
};

export type LearningResetReason = 'BUDGET_CHANGE' | 'NEW_CREATIVE' | 'NEW_AUDIENCE' | 'OPTIMISATION_EVENT_CHANGE';

export type LearningTransition = 'EXITED_LEARNING' | 'BECAME_LIMITED';

/** A fresh learning phase: counter cleared. */
export function startLearning(): LearningStatus {
  return { phase: 'LEARNING', eventWindow: [], daysInPhase: 0 };
}

/** True when a budget change resets learning (strictly more than 20% up or down). */
export function budgetChangeResetsLearning(changePercent: number): boolean {
  return Math.abs(changePercent) > MATERIAL_BUDGET_CHANGE_PERCENT;
}

/** Why a decision resets learning, or null if it does not. */
export function learningResetReason(decision: DecisionInput): LearningResetReason | null {
  switch (decision.type) {
    case 'ADJUST_BUDGET':
      return budgetChangeResetsLearning((decision.payload as AdjustBudgetPayload).changePercent)
        ? 'BUDGET_CHANGE'
        : null;
    case 'REFRESH_CREATIVE':
      return 'NEW_CREATIVE';
    case 'CHANGE_AUDIENCE':
    case 'SHIFT_TIER_MIX': // geo targeting change
      return 'NEW_AUDIENCE';
    default:
      return null;
  }
}

/**
 * Learning status for states saved before the state machine existed: a
 * campaign with 7+ stable days counts as ACTIVE, otherwise as LEARNING.
 */
export function learningStatusFromLegacy(learningDays: number): LearningStatus {
  if (learningDays >= LEARNING_WINDOW_DAYS) {
    return { phase: 'ACTIVE', eventWindow: [], daysInPhase: learningDays };
  }
  return { phase: 'LEARNING', eventWindow: [], daysInPhase: Math.max(0, learningDays) };
}

/**
 * Record one delivered day's optimisation events and move the state machine.
 * Pure: returns a new status.
 */
export function advanceLearning(
  status: LearningStatus,
  eventsToday: number,
): { status: LearningStatus; transition?: LearningTransition } {
  const eventWindow = [...status.eventWindow, Math.max(0, eventsToday)].slice(-LEARNING_WINDOW_DAYS);
  const daysInPhase = status.daysInPhase + 1;

  if (status.phase === 'ACTIVE') {
    return { status: { phase: 'ACTIVE', eventWindow, daysInPhase } };
  }

  const eventsInWindow = eventWindow.reduce((sum, e) => sum + e, 0);
  if (eventsInWindow >= LEARNING_EXIT_EVENTS) {
    return { status: { phase: 'ACTIVE', eventWindow, daysInPhase }, transition: 'EXITED_LEARNING' };
  }

  if (status.phase === 'LEARNING' && daysInPhase >= LEARNING_WINDOW_DAYS) {
    return { status: { phase: 'LEARNING_LIMITED', eventWindow, daysInPhase }, transition: 'BECAME_LIMITED' };
  }

  return { status: { phase: status.phase, eventWindow, daysInPhase } };
}

/**
 * Daily budget needed to reach 50 optimisation events in 7 days at a target
 * CPA: targetCpa × 50 / 7.
 */
export function suggestedDailyBudget(targetCpa: number): number {
  return (targetCpa * LEARNING_EXIT_EVENTS) / LEARNING_WINDOW_DAYS;
}
