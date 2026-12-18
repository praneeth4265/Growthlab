// ─── Ungated 7-day demo ──────────────────────────────────────────────────────
// Runs the real engine in the browser on the fashion launch brief, shortened
// to 7 days. No account, no server: state lives in the page (and optionally
// the browser's local storage). Pure functions only.

import { buildBrief, DEMO_BRIEF_SLUG } from '../briefs/catalogue';
import { simulateDay, createDayZeroSnapshot } from '../simulation/engine';
import { validateDecision } from '../simulation/decisions';
import { startingBreakEven, type StartingBreakEven } from '../simulation/d2c';
import type {
  ActiveEvent,
  CampaignConfigSnapshot,
  DaySnapshot,
  DecisionInput,
  DecisionPayload,
  DecisionType,
  RuleEffectOutput,
} from '../simulation/types';

export const DEMO_DAYS = 7;

/** The demo brief: fashion launch, 7 days, same daily budget. */
export function demoConfig(): CampaignConfigSnapshot {
  const brief = buildBrief('FASHION', 'LAUNCH');
  const cfg = JSON.parse(JSON.stringify(brief.config)) as CampaignConfigSnapshot;
  cfg.durationDays = DEMO_DAYS;
  cfg.totalBudget = cfg.baselineDailyBudget * DEMO_DAYS;
  cfg.scenarioSlug = DEMO_BRIEF_SLUG;
  return cfg;
}

/** A short list of choices for first-time players. */
export const DEMO_CHOICES: Array<{ id: string; label: string; hint: string; decision: DecisionInput }> = [
  { id: 'hold', label: 'Change nothing', hint: 'Let the ad set keep learning.', decision: { type: 'DO_NOTHING', payload: { type: 'DO_NOTHING' } } },
  { id: 'landing', label: 'Fix the landing page', hint: 'More of the clicks you pay for turn into orders.', decision: { type: 'IMPROVE_LANDING_PAGE', payload: { type: 'IMPROVE_LANDING_PAGE', uplift: 'MAJOR' } } },
  { id: 'creative', label: 'Launch a new creative', hint: 'Better ads earn more clicks. Restarts learning.', decision: { type: 'REFRESH_CREATIVE', payload: { type: 'REFRESH_CREATIVE', uplift: 'MODERATE' } } },
  { id: 'budget_up', label: 'Raise budget 40%', hint: 'More spend. A change this big restarts learning.', decision: { type: 'ADJUST_BUDGET', payload: { type: 'ADJUST_BUDGET', changePercent: 40 } } },
  { id: 'budget_down', label: 'Cut budget 20%', hint: 'Less spend, no learning restart.', decision: { type: 'ADJUST_BUDGET', payload: { type: 'ADJUST_BUDGET', changePercent: -20 } } },
  { id: 'prepaid', label: 'Push prepaid (5% off)', hint: 'Fewer COD orders, fewer returns, slightly lower margin.', decision: { type: 'PUSH_PREPAID', payload: { type: 'PUSH_PREPAID', discountPercent: 5 } } },
  { id: 'capi', label: 'Turn on Conversions API', hint: 'The platform sees more of your real orders.', decision: { type: 'ENABLE_CAPI', payload: { type: 'ENABLE_CAPI' } } },
];

export interface DemoState {
  seed: string;
  snapshots: DaySnapshot[];
  history: Array<{ dayNumber: number; type: DecisionType; payload: DecisionPayload }>;
  carried: ActiveEvent[];
  spent: number;
  /** Rule effects of the latest day, for feedback. */
  lastEffects: RuleEffectOutput[];
}

export function startDemo(seed: string): DemoState {
  const config = demoConfig();
  const out = simulateDay({
    config,
    priorSnapshot: createDayZeroSnapshot(config),
    decision: { type: 'DO_NOTHING', payload: { type: 'DO_NOTHING' } },
    activeEvents: [],
    currentDay: 1,
    cumulativeSpend: 0,
    decisions: [],
    seed,
  });
  return { seed, snapshots: [out.snapshot], history: [], carried: out.nextActiveEvents, spent: out.snapshot.spend, lastEffects: out.ruleEffects };
}

export function isDemoFinished(state: DemoState): boolean {
  return state.snapshots.length >= DEMO_DAYS;
}

/** Why a choice is unavailable today, or null if it can be used. */
export function choiceUnavailableReason(state: DemoState, decision: DecisionInput): string | null {
  const config = demoConfig();
  const day = state.snapshots.length;
  const result = validateDecision(decision, day, config.durationDays, state.snapshots[day - 1].hiddenState, state.history, 'ACTIVE', config.allowedActions);
  return result.valid ? null : result.errors[0];
}

/** Apply a decision at the end of the current day and simulate the next one. */
export function advanceDemo(state: DemoState, decision: DecisionInput): DemoState {
  if (isDemoFinished(state)) return state;
  const reason = choiceUnavailableReason(state, decision);
  if (reason) throw new Error(reason);

  const config = demoConfig();
  const day = state.snapshots.length;
  const history = [...state.history, { dayNumber: day, type: decision.type, payload: decision.payload }];
  const out = simulateDay({
    config,
    priorSnapshot: state.snapshots[day - 1],
    decision,
    activeEvents: state.carried,
    currentDay: day + 1,
    cumulativeSpend: state.spent,
    decisions: history,
    seed: state.seed,
  });
  return {
    seed: state.seed,
    snapshots: [...state.snapshots, out.snapshot],
    history,
    carried: out.nextActiveEvents,
    spent: state.spent + out.snapshot.spend,
    lastEffects: out.ruleEffects,
  };
}

export function demoBreakEven(): StartingBreakEven {
  return startingBreakEven(demoConfig())!;
}

// ─── Daily feedback ──────────────────────────────────────────────────────────

export interface DayFeedback {
  /** What changed today, in numbers from the run. */
  whatChanged: string;
  /** The main modelled reason. */
  why: string;
  /** One thing to try next. */
  tryNext: string;
}

const inr = (n: number) => `${n < 0 ? '−' : ''}₹${Math.abs(Math.round(n)).toLocaleString('en-IN')}`;

/**
 * Corrective feedback for a day: what changed, the main modelled cause, and
 * one thing to try next. Rules are checked in priority order.
 */
export function dayFeedback(
  today: DaySnapshot,
  yesterday: DaySnapshot | undefined,
  effects: RuleEffectOutput[],
  breakEven: StartingBreakEven,
): DayFeedback {
  const profit = today.d2c?.deliveredProfit ?? 0;
  const whatChanged = yesterday
    ? `Profit after ads was ${inr(profit)} today (${inr(yesterday.d2c?.deliveredProfit ?? 0)} yesterday). Platform ROAS ${today.roas.toFixed(2)}× (${yesterday.roas.toFixed(2)}× yesterday).`
    : `Day 1: profit after ads was ${inr(profit)} at a platform ROAS of ${today.roas.toFixed(2)}×.`;

  const codes = new Set(effects.map(e => e.code));
  const orders = today.d2c?.orders ?? today.purchases;
  const returned = today.d2c?.rtoOrders ?? 0;
  const trueBe = breakEven.trueBreakEvenRoas ?? Infinity;

  if (codes.has('LEARNING_RESET')) {
    return {
      whatChanged,
      why: 'Your change restarted the learning phase, so delivery costs a little more and converts a little worse for a few days.',
      tryNext: 'Avoid another big change until it settles, so you can see what your change actually did.',
    };
  }
  if (codes.has('LEARNING_EXITED')) {
    return {
      whatChanged,
      why: 'The ad set left the learning phase after about 50 purchases in a week, so delivery is now cheaper and steadier.',
      tryNext: 'Hold budget changes under 20% so it stays out of learning.',
    };
  }
  if (codes.has('LEARNING_LIMITED')) {
    return {
      whatChanged,
      why: 'Seven days without about 50 purchases: the ad set is Learning Limited.',
      tryNext: 'More purchases per week (a better landing page or more budget in steps under 20%) helps it exit.',
    };
  }
  if (today.d2c && orders >= 5 && returned / orders >= 0.25) {
    return {
      whatChanged,
      why: `${returned} of ${orders} orders came back. Returns cost shipping both ways and lose the sale.`,
      tryNext: 'Pushing prepaid cuts cash-on-delivery orders, which are returned far more often.',
    };
  }
  // Judge on delivered profit: the platform reports only part of the real orders.
  if (profit < 0) {
    return {
      whatChanged,
      why: `Delivered orders did not cover the ad spend today (platform ROAS ${today.roas.toFixed(2)}× against a true break-even of ${trueBe.toFixed(2)}×).`,
      tryNext: 'Convert more of the clicks you pay for (fix the landing page) or improve the ad before spending more.',
    };
  }
  if (today.roas < trueBe) {
    return {
      whatChanged,
      why: `Platform ROAS ${today.roas.toFixed(2)}× looks below true break-even (${trueBe.toFixed(2)}×), yet the store made a profit: the platform only sees part of your orders.`,
      tryNext: 'Turning on the Conversions API lets the platform see more of your real orders, so it reports and optimises better.',
    };
  }
  return {
    whatChanged,
    why: `Platform ROAS ${today.roas.toFixed(2)}× is above true break-even ${trueBe.toFixed(2)}×, so delivered orders are making money.`,
    tryNext: 'Scale carefully: budget steps of 20% or less avoid restarting learning.',
  };
}
