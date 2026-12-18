// ─── Decision Application ────────────────────────────────────────────────────
// PRD §15 — Each action type and its effects on hidden state

import type {
  DecisionInput,
  HiddenState,
  DecisionType,
  RefreshCreativePayload,
  ChangeAudiencePayload,
  AdjustBudgetPayload,
  ImproveLandingPagePayload,
  LaunchOfferPayload,
  PushPrepaidPayload,
  ShiftTierMixPayload,
} from './types';
import {
  CREATIVE_UPLIFT,
  AUDIENCE_EFFECTS,
  LANDING_UPLIFT,
  OFFER_EFFECTS,
  DECISION_CONSTRAINTS,
} from './constants';
import { clamp } from './metrics';
import { budgetChangeResetsLearning, learningResetReason } from './learning';
import { CAPI_ATTRIBUTION_FACTOR, PREPAID_PUSH_EFFECTS, shiftTierMix, smallTownShare } from './d2c';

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
        `Creative refreshed: quality +${uplift} (now ${state.creativeQuality}), fatigue reduced by 45, creative age reset. New creative restarts the learning phase.`,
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

      materialBudgetChange = budgetChangeResetsLearning(changePercent);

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

    case 'PAUSE':
      effects.push('Campaign paused — next day will have zero delivery.');
      break;

    case 'ENABLE_CAPI':
      state.capiEnabled = true;
      state.attributionFactor = Math.max(state.attributionFactor ?? 0, CAPI_ATTRIBUTION_FACTOR);
      effects.push(
        'Conversions API turned on: server-side purchase events now back up the browser pixel. ' +
        'Modelled as more purchases reported to the platform and a stronger optimisation signal (teaching device).',
      );
      break;

    case 'PUSH_PREPAID': {
      const payload = decision.payload as PushPrepaidPayload;
      const previous = PREPAID_PUSH_EFFECTS[(state.prepaidDiscountPercent ?? 0) as 0 | 5 | 10] ?? PREPAID_PUSH_EFFECTS[0];
      const next = PREPAID_PUSH_EFFECTS[payload.discountPercent];
      state.codShare = clamp((state.codShare ?? 0) - previous.codShareDelta + next.codShareDelta, 0, 1);
      state.prepaidDiscountPercent = payload.discountPercent;
      effects.push(
        `Prepaid nudge: ${payload.discountPercent}% off for paying online. COD share now ${Math.round(state.codShare * 100)}%. ` +
        'Fewer COD orders means fewer returns, but every prepaid order earns less and some shoppers drop off at checkout.',
      );
      break;
    }

    case 'SHIFT_TIER_MIX': {
      const payload = decision.payload as ShiftTierMixPayload;
      if (state.tierMix) state.tierMix = shiftTierMix(state.tierMix, payload.direction);
      const share = state.tierMix ? Math.round(smallTownShare(state.tierMix) * 100) : 0;
      effects.push(
        payload.direction === 'TOWARD_METRO'
          ? `Targeting shifted toward metros and Tier 1 cities (Tier 2/3 now ${share}% of traffic): pricier impressions, fewer returns. Geo change restarts learning.`
          : `Targeting shifted toward Tier 2/3 towns (now ${share}% of traffic): cheaper impressions, more returns. Geo change restarts learning.`,
      );
      break;
    }
  }

  // Single source of truth for significant edits: see learning.ts.
  const learningReset = learningResetReason(decision) !== null;

  return { hiddenState: state, learningReset, materialBudgetChange, effects };
}

// ─── Decision Validation ─────────────────────────────────────────────────────

export interface DecisionValidationResult {
  valid: boolean;
  errors: string[];
}

/**
 * Validate a decision made at the end of `currentDay` (it shapes day currentDay + 1).
 * Pure. The server must call this before running the engine.
 */
export function validateDecision(
  decision: DecisionInput,
  currentDay: number,
  totalDays: number,
  hiddenState: HiddenState,
  recentDecisions: Array<{ dayNumber: number; type: DecisionType }>,
  campaignStatus: string,
  allowedActions: DecisionType[],
): DecisionValidationResult {
  const errors: string[] = [];

  if (campaignStatus !== 'ACTIVE') {
    errors.push('Campaign is not active.');
    return { valid: false, errors };
  }

  if (currentDay >= totalDays) {
    errors.push('Campaign has already reached its final day.');
    return { valid: false, errors };
  }

  if (!allowedActions.includes(decision.type)) {
    errors.push(`"${decision.type}" is not allowed in this scenario.`);
    return { valid: false, errors };
  }

  if (decision.payload.type !== decision.type) {
    errors.push('Decision payload does not match the decision type.');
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
      if (hiddenState.activeOffer) {
        errors.push('An offer is already active. Wait for it to expire.');
      }
      break;

    case 'ENABLE_CAPI':
      if (hiddenState.codShare === undefined) errors.push('The Conversions API decision needs an India D2C brief.');
      if (hiddenState.capiEnabled) errors.push('The Conversions API is already on.');
      break;

    case 'PUSH_PREPAID': {
      if (hiddenState.codShare === undefined) errors.push('Prepaid nudges need an India D2C brief.');
      const { discountPercent } = decision.payload as PushPrepaidPayload;
      if ((hiddenState.prepaidDiscountPercent ?? 0) === discountPercent) {
        errors.push(`A ${discountPercent}% prepaid discount is already running.`);
      }
      break;
    }

    case 'SHIFT_TIER_MIX': {
      if (!hiddenState.tierMix) {
        errors.push('City-tier targeting needs an India D2C brief.');
        break;
      }
      const lastShift = findLastActionDay(recentDecisions, 'SHIFT_TIER_MIX');
      const activeDaysSince = lastShift
        ? activeDays.filter(d => d.dayNumber > lastShift.dayNumber).length
        : Infinity;
      if (activeDaysSince < DECISION_CONSTRAINTS.CHANGE_AUDIENCE_COOLDOWN) {
        errors.push(`City-tier targeting can change every ${DECISION_CONSTRAINTS.CHANGE_AUDIENCE_COOLDOWN} active days.`);
      }
      const { direction } = decision.payload as ShiftTierMixPayload;
      const small = smallTownShare(hiddenState.tierMix);
      if (direction === 'TOWARD_METRO' && small < 0.05) errors.push('Almost no Tier 2/3 traffic left to shift.');
      if (direction === 'TOWARD_TIER_2_3' && small > 0.95) errors.push('Almost no metro or Tier 1 traffic left to shift.');
      break;
    }

    case 'PAUSE':
      // The decision shapes the next day; pausing the final day is not allowed.
      if (currentDay + 1 >= totalDays) {
        errors.push('Cannot pause the final day.');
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
