// ─── Decision Application ────────────────────────────────────────────────────
// PRD §15 — Each action type and its effects on hidden state

import type {
  DecisionInput,
  HiddenState,
  DecisionType,
  ActiveOffer,
  ActiveExperimentState,
  RefreshCreativePayload,
  ChangeAudiencePayload,
  AdjustBudgetPayload,
  ImproveLandingPagePayload,
  LaunchOfferPayload,
} from './types';
import {
  CREATIVE_UPLIFT,
  AUDIENCE_EFFECTS,
  LANDING_UPLIFT,
  OFFER_EFFECTS,
  DECISION_CONSTRAINTS,
} from './constants';
import { clamp } from './metrics';

export interface DecisionApplicationResult {
  hiddenState: HiddenState;
  learningReset: boolean;
  materialBudgetChange: boolean;
  effects: string[];
}

/**
 * Apply a decision to the hidden state, returning the new state and effects.
 * Pure function — no side effects.
 */
export function applyDecision(
  decision: DecisionInput,
  priorState: HiddenState,
  baselineDailyBudget: number,
): DecisionApplicationResult {
  const state = { ...priorState };
  if (state.activeOffer) {
    state.activeOffer = { ...state.activeOffer };
  }
  const effects: string[] = [];
  let learningReset = false;
  let materialBudgetChange = false;

  switch (decision.type) {
    case 'DO_NOTHING':
      effects.push('No changes made — continuing with current settings.');
      break;

    case 'REFRESH_CREATIVE': {
      const payload = decision.payload as RefreshCreativePayload;
      const uplift = CREATIVE_UPLIFT[payload.uplift];
      state.creativeQuality = Math.min(
        state.creativeQuality + uplift,
        DECISION_CONSTRAINTS.CREATIVE_QUALITY_MAX,
      );
      state.creativeFatigue = clamp(state.creativeFatigue - 45, 0, 100);
      state.creativeAgeDays = 1;
      effects.push(
        `Creative refreshed: quality +${uplift} (now ${state.creativeQuality}), fatigue reduced by 45, creative age reset.`,
      );
      break;
    }

    case 'CHANGE_AUDIENCE': {
      const payload = decision.payload as ChangeAudiencePayload;
      const effect = AUDIENCE_EFFECTS[payload.strategy];
      state.audienceFit = clamp(state.audienceFit + effect.fitDelta, 0, 100);
      state.audienceSize = Math.max(
        Math.floor(state.audienceSize * effect.sizeMultiplier),
        DECISION_CONSTRAINTS.MIN_AUDIENCE_SIZE,
      );
      state.cumulativeReach = 0;
      state.learningDays = 0;
      learningReset = true;
      effects.push(
        `Audience ${payload.strategy.toLowerCase()}: fit ${effect.fitDelta > 0 ? '+' : ''}${effect.fitDelta} (now ${state.audienceFit}), ` +
        `size ${effect.sizeMultiplier > 1 ? '+' : ''}${Math.round((effect.sizeMultiplier - 1) * 100)}% (now ${state.audienceSize.toLocaleString()}), ` +
        `reach and learning reset.`,
      );
      break;
    }

    case 'ADJUST_BUDGET': {
      const payload = decision.payload as AdjustBudgetPayload;
      const changePercent = payload.changePercent;
      const newBudget = state.dailyBudget * (1 + changePercent / 100);
      state.dailyBudget = Math.max(newBudget, 0);

      materialBudgetChange = Math.abs(changePercent) > DECISION_CONSTRAINTS.MATERIAL_BUDGET_THRESHOLD * 100;
      if (materialBudgetChange) {
        state.learningDays = 0;
        learningReset = true;
      }

      effects.push(
        `Budget adjusted by ${changePercent > 0 ? '+' : ''}${changePercent}% (now ₹${Math.round(state.dailyBudget).toLocaleString()}/day).` +
        (materialBudgetChange ? ' Material change — learning reset.' : ''),
      );
      break;
    }

    case 'IMPROVE_LANDING_PAGE': {
      const payload = decision.payload as ImproveLandingPagePayload;
      const uplift = LANDING_UPLIFT[payload.uplift];
      state.landingPageQuality = Math.min(
        state.landingPageQuality + uplift,
        DECISION_CONSTRAINTS.LANDING_PAGE_MAX,
      );
      effects.push(
        `Landing page improved: quality +${uplift} (now ${state.landingPageQuality}).`,
      );
      break;
    }

    case 'LAUNCH_OFFER': {
      const payload = decision.payload as LaunchOfferPayload;
      const offerEffect = OFFER_EFFECTS[payload.discountPercent];
      state.offerStrength = clamp(state.offerStrength + offerEffect.offerStrengthDelta, 0, 100);
      state.averageOrderValue = Math.round(state.averageOrderValue * offerEffect.aovMultiplier);
      state.activeOffer = {
        discountPercent: payload.discountPercent,
        daysRemaining: DECISION_CONSTRAINTS.OFFER_DURATION_DAYS,
        originalAOV: priorState.averageOrderValue,
      };
      effects.push(
        `Offer launched: ${payload.discountPercent}% discount. Offer strength +${offerEffect.offerStrengthDelta} (now ${state.offerStrength}), ` +
        `AOV reduced to ₹${state.averageOrderValue.toLocaleString()} for ${DECISION_CONSTRAINTS.OFFER_DURATION_DAYS} days.`,
      );
      break;
    }

    case 'START_AB_TEST':
      effects.push('A/B test started: 50/50 spend split for 3 active delivery days.');
      break;

    case 'APPLY_AB_TEST_WINNER':
      effects.push('A/B test winner applied.');
      break;

    case 'PAUSE':
      effects.push('Campaign paused — next day will have zero delivery.');
      break;
  }

  return { hiddenState: state, learningReset, materialBudgetChange, effects };
}

// ─── Decision Validation ─────────────────────────────────────────────────────

export interface DecisionValidationResult {
  valid: boolean;
  errors: string[];
}

export function validateDecision(
  decision: DecisionInput,
  currentDay: number,
  totalDays: number,
  hiddenState: HiddenState,
  recentDecisions: Array<{ dayNumber: number; type: DecisionType }>,
  hasActiveExperiment: boolean,
  hasCompletedExperiment: boolean,
  hasActiveOffer: boolean,
  campaignStatus: string,
): DecisionValidationResult {
  const errors: string[] = [];

  if (campaignStatus !== 'ACTIVE' && decision.type !== 'DO_NOTHING') {
    errors.push('Campaign is not active.');
    return { valid: false, errors };
  }

  // Count active days (non-paused) for cooldown calculations
  const activeDays = recentDecisions.filter(d => d.type !== 'PAUSE');

  switch (decision.type) {
    case 'DO_NOTHING':
      break;

    case 'REFRESH_CREATIVE': {
      const lastRefresh = findLastActionDay(recentDecisions, 'REFRESH_CREATIVE');
      const activeDaysSince = lastRefresh
        ? activeDays.filter(d => d.dayNumber > lastRefresh.dayNumber).length
        : Infinity;
      if (activeDaysSince < DECISION_CONSTRAINTS.REFRESH_CREATIVE_COOLDOWN) {
        errors.push(`Creative refresh available every ${DECISION_CONSTRAINTS.REFRESH_CREATIVE_COOLDOWN} active days. Wait ${DECISION_CONSTRAINTS.REFRESH_CREATIVE_COOLDOWN - activeDaysSince} more.`);
      }
      if (hiddenState.creativeQuality >= DECISION_CONSTRAINTS.CREATIVE_QUALITY_MAX) {
        errors.push(`Creative quality is already at maximum (${DECISION_CONSTRAINTS.CREATIVE_QUALITY_MAX}).`);
      }
      break;
    }

    case 'CHANGE_AUDIENCE': {
      const lastChange = findLastActionDay(recentDecisions, 'CHANGE_AUDIENCE');
      const activeDaysSince = lastChange
        ? activeDays.filter(d => d.dayNumber > lastChange.dayNumber).length
        : Infinity;
      if (activeDaysSince < DECISION_CONSTRAINTS.CHANGE_AUDIENCE_COOLDOWN) {
        errors.push(`Audience change available every ${DECISION_CONSTRAINTS.CHANGE_AUDIENCE_COOLDOWN} active days.`);
      }
      if (hiddenState.audienceSize < DECISION_CONSTRAINTS.MIN_AUDIENCE_SIZE) {
        errors.push(`Audience too small (minimum ${DECISION_CONSTRAINTS.MIN_AUDIENCE_SIZE.toLocaleString()}).`);
      }
      break;
    }

    case 'ADJUST_BUDGET':
      // Budget capped at 2x remaining daily pace — validated during engine execution
      break;

    case 'IMPROVE_LANDING_PAGE': {
      const lastImprove = findLastActionDay(recentDecisions, 'IMPROVE_LANDING_PAGE');
      const activeDaysSince = lastImprove
        ? activeDays.filter(d => d.dayNumber > lastImprove.dayNumber).length
        : Infinity;
      if (activeDaysSince < DECISION_CONSTRAINTS.IMPROVE_LANDING_COOLDOWN) {
        errors.push(`Landing page improvement available every ${DECISION_CONSTRAINTS.IMPROVE_LANDING_COOLDOWN} active days.`);
      }
      if (hiddenState.landingPageQuality >= DECISION_CONSTRAINTS.LANDING_PAGE_MAX) {
        errors.push(`Landing page quality is already at maximum (${DECISION_CONSTRAINTS.LANDING_PAGE_MAX}).`);
      }
      break;
    }

    case 'LAUNCH_OFFER':
      if (hasActiveOffer) {
        errors.push('An offer is already active. Wait for it to expire.');
      }
      break;

    case 'START_AB_TEST':
      if (hasActiveExperiment) {
        errors.push('An A/B test is already running.');
      }
      if (totalDays - currentDay < DECISION_CONSTRAINTS.AB_TEST_MIN_DAYS_REMAINING) {
        errors.push(`Need at least ${DECISION_CONSTRAINTS.AB_TEST_MIN_DAYS_REMAINING} days remaining for A/B test.`);
      }
      break;

    case 'APPLY_AB_TEST_WINNER':
      if (!hasCompletedExperiment) {
        errors.push('No completed A/B test to apply.');
      }
      break;

    case 'PAUSE':
      if (currentDay >= totalDays) {
        errors.push('Cannot pause on final day.');
      }
      break;
  }

  return { valid: errors.length === 0, errors };
}

function findLastActionDay(
  decisions: Array<{ dayNumber: number; type: DecisionType }>,
  type: DecisionType,
): { dayNumber: number; type: DecisionType } | undefined {
  return [...decisions].reverse().find(d => d.type === type);
}
