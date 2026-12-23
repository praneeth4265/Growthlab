// ─── Rule-based run debrief ──────────────────────────────────────────────────
// Explains what actually happened in a run, in plain language, with every
// number computed here from the snapshots. No LLM. Later, an optional AI
// explanation may only restate numbers that appear in this output.

import type {
  CampaignConfigSnapshot,
  DaySnapshot,
  DecisionPayload,
  DecisionType,
} from './types';
import { learningResetReason } from './learning';
import { startingBreakEven } from './d2c';
import { DIFFICULTY_SETTINGS } from './constants';

/** "Rose 12%", or "held steady" when the change would round to 0%. */
export function efficiencyChange(before: number, after: number): string {
  const change = (after - before) / before;
  if (Math.abs(change) < 0.005) return 'Efficiency over the next 3 days held steady.';
  return `Efficiency over the next 3 days ${change > 0 ? 'rose' : 'fell'} ${pct(Math.abs(change))}.`;
}

export interface RunDebrief {
  /** Headline numbers for the report (India D2C briefs only). */
  totals: {
    spend: number;
    platformRoas: number;
    reportedPurchases: number;
    orders: number;
    deliveredOrders: number;
    rtoOrders: number;
    deliveredProfit: number;
    trueBreakEvenRoas: number | null;
  } | null;
  /** What happened and what it cost, in order of importance. */
  findings: string[];
  /** Three questions an interviewer would ask about this run. */
  interviewQuestions: string[];
}

type DecisionRecord = { dayNumber: number; type: DecisionType; payload: DecisionPayload };

const inr = (n: number) => `${n < 0 ? '−' : ''}₹${Math.abs(Math.round(n)).toLocaleString('en-IN')}`;
const pct = (n: number) => `${Math.round(n * 100)}%`;

const DECISION_LABEL: Record<DecisionType, string> = {
  DO_NOTHING: 'kept settings unchanged',
  REFRESH_CREATIVE: 'refreshed the creative',
  CHANGE_AUDIENCE: 'changed the audience',
  ADJUST_BUDGET: 'changed the budget',
  IMPROVE_LANDING_PAGE: 'improved the landing page',
  LAUNCH_OFFER: 'launched an offer',
  PAUSE: 'paused delivery',
  ENABLE_CAPI: 'turned on the Conversions API',
  PUSH_PREPAID: 'pushed prepaid payments',
  SHIFT_TIER_MIX: 'shifted city-tier targeting',
};

function describeDecision(d: DecisionRecord): string {
  if (d.type === 'ADJUST_BUDGET' && 'changePercent' in d.payload) {
    const c = d.payload.changePercent;
    return `${c > 0 ? 'raised' : 'cut'} the daily budget by ${Math.abs(c)}%`;
  }
  return DECISION_LABEL[d.type];
}

/** Contribution per ₹ of spend (D2C) or ROAS (legacy) over a set of days. */
function efficiency(days: DaySnapshot[]): number | null {
  const spend = days.reduce((s, d) => s + d.spend, 0);
  if (spend <= 0) return null;
  const value = days.some(d => d.d2c)
    ? days.reduce((s, d) => s + (d.d2c?.deliveredContribution ?? 0), 0)
    : days.reduce((s, d) => s + d.revenue, 0);
  return value / spend;
}

export function generateRunDebrief(
  config: CampaignConfigSnapshot,
  snapshots: DaySnapshot[],
  decisions: DecisionRecord[],
): RunDebrief {
  const findings: string[] = [];
  const questions: Array<{ priority: number; text: string }> = [];
  const days = snapshots.filter(s => s.dayNumber >= 1);
  const spend = days.reduce((s, d) => s + d.spend, 0);
  const isD2c = days.some(d => d.d2c);

  // 1. Platform view vs delivered profit
  let totals: RunDebrief['totals'] = null;
  if (isD2c) {
    const sum = (f: (d: DaySnapshot) => number) => days.reduce((s, d) => s + f(d), 0);
    const platformRevenue = sum(d => d.revenue);
    const be = startingBreakEven(config);
    totals = {
      spend,
      platformRoas: spend > 0 ? platformRevenue / spend : 0,
      reportedPurchases: sum(d => d.purchases),
      orders: sum(d => d.d2c?.orders ?? 0),
      deliveredOrders: sum(d => d.d2c?.deliveredOrders ?? 0),
      rtoOrders: sum(d => d.d2c?.rtoOrders ?? 0),
      deliveredProfit: sum(d => d.d2c?.deliveredProfit ?? 0),
      trueBreakEvenRoas: be?.trueBreakEvenRoas ?? null,
    };
    findings.push(
      `The ads dashboard showed ROAS ${totals.platformRoas.toFixed(2)}× on ${inr(spend)} spend. ` +
      `${totals.orders} orders were placed, ${totals.rtoOrders} came back, and ${totals.deliveredOrders} were delivered, ` +
      `for a profit after ads of ${inr(totals.deliveredProfit)}` +
      (totals.trueBreakEvenRoas !== null ? ` (true break-even ROAS was ${totals.trueBreakEvenRoas.toFixed(2)}×).` : '.'),
    );
    questions.push({
      priority: 1,
      text: `Your platform ROAS was ${totals.platformRoas.toFixed(2)}× but profit after ads was ${inr(totals.deliveredProfit)}. How would you explain that gap to the founder?`,
    });
  }

  // 2. Learning resets and what followed
  for (const d of decisions) {
    if (!learningResetReason({ type: d.type, payload: d.payload })) continue;
    const before = efficiency(days.filter(s => s.dayNumber > d.dayNumber - 3 && s.dayNumber <= d.dayNumber));
    const after = efficiency(days.filter(s => s.dayNumber > d.dayNumber && s.dayNumber <= d.dayNumber + 3));
    const exitDay = days.find(s => s.dayNumber > d.dayNumber && s.hiddenState.learning?.phase === 'ACTIVE')?.dayNumber;
    const learningText = exitDay
      ? `learning restarted and took ${exitDay - d.dayNumber} day${exitDay - d.dayNumber === 1 ? '' : 's'} to exit`
      : 'learning restarted and did not exit before the run ended';
    const effectText = before !== null && after !== null && before > 0 ? ` ${efficiencyChange(before, after)}` : '';
    findings.push(`On day ${d.dayNumber} you ${describeDecision(d)}: ${learningText}.${effectText}`);
    questions.push({
      priority: 2,
      text: `On day ${d.dayNumber} you ${describeDecision(d)} and learning restarted. Why does that happen, and when is it worth it?`,
    });
  }

  // 3. Learning Limited
  const limitedDays = days.filter(s => s.hiddenState.learning?.phase === 'LEARNING_LIMITED').length;
  if (limitedDays > 0) {
    findings.push(`The ad set spent ${limitedDays} day${limitedDays === 1 ? '' : 's'} in Learning Limited: not enough optimisation events to stabilise delivery.`);
    questions.push({ priority: 3, text: 'Your ad set went Learning Limited. What three changes would you consider, and what does each cost?' });
  }

  // 4. Tracking: days when the platform saw much less than the store
  if (isD2c) {
    // A tracking break: on two consecutive days with at least 16 orders between them, the platform
    // saw under half. Normal attribution noise (about 80% reported) essentially never does this.
    const lowPair = (x: DaySnapshot, y: DaySnapshot) => {
      const orders = (x.d2c?.orders ?? 0) + (y.d2c?.orders ?? 0);
      return orders >= 16 && (x.purchases + y.purchases) / orders < 0.5;
    };
    const flagged = new Set<number>();
    for (let i = 1; i < days.length; i++) {
      if (lowPair(days[i - 1], days[i])) {
        flagged.add(days[i - 1].dayNumber);
        flagged.add(days[i].dayNumber);
      }
    }
    const trackingDays = days.filter(s => flagged.has(s.dayNumber));
    if (trackingDays.length > 0) {
      const first = trackingDays[0];
      findings.push(
        `On ${trackingDays.length} day${trackingDays.length === 1 ? '' : 's'} (from day ${first.dayNumber}) the platform reported under half of the orders your store received. ` +
        'Decisions on those days were made on incomplete data.',
      );
      questions.push({ priority: 1, text: `On day ${first.dayNumber} reported purchases fell but store orders did not. How do you confirm a tracking problem, and what do you check first?` });
    }

    // 5. Returns and COD
    const rto = totals!.rtoOrders;
    if (rto > 0 && config.d2c) {
      const e = config.d2c.economics;
      const costPerReturn = e.packaging + e.rtoWriteOffShare * e.cogs + e.reverseShipping + e.forwardShipping;
      findings.push(`${rto} returned orders cost about ${inr(rto * costPerReturn)} in shipping, packaging and written-off stock, on top of the lost sale.`);
      if (!decisions.some(d => d.type === 'PUSH_PREPAID')) {
        questions.push({ priority: 3, text: 'Cash-on-delivery orders were returned far more often than prepaid ones. Would you push prepaid here? What would it cost you?' });
      }
    }
  }

  // 6. Frequency and creative
  const last = days[days.length - 1];
  const threshold = DIFFICULTY_SETTINGS[config.difficulty].fatigueThreshold;
  if (last && last.frequency > threshold) {
    const refreshed = decisions.some(d => d.type === 'REFRESH_CREATIVE');
    findings.push(`Frequency ended at ${last.frequency.toFixed(1)}, above the ${threshold} level where people start tuning ads out.${refreshed ? '' : ' The creative was never refreshed.'}`);
    questions.push({ priority: 4, text: `Frequency reached ${last.frequency.toFixed(1)}. How do you tell creative fatigue apart from audience saturation?` });
  }

  // 7. Festive or market cost shocks visible in CPM
  const cpms = days.filter(s => s.cpm > 0).map(s => s.cpm);
  if (cpms.length >= 4) {
    const minCpm = Math.min(...cpms);
    const maxCpm = Math.max(...cpms);
    if (maxCpm > minCpm * 1.4) {
      const peakDay = days.find(s => s.cpm === maxCpm)!.dayNumber;
      findings.push(`CPM ranged from ${inr(minCpm)} to ${inr(maxCpm)} (peak on day ${peakDay}). Rising auction costs, not your ads, explain part of the change.`);
      questions.push({ priority: 4, text: `CPM peaked on day ${peakDay}. How do you separate an auction-cost problem from a creative problem?` });
    }
  }

  if (findings.length === 0) {
    findings.push('No major problems were detected. Compare this run with a replay of the same brief to see which decisions mattered.');
  }

  // Always three questions: fill with general ones if the run was quiet.
  const fallback = [
    'Walk me through how you decided what to change each day. What signal did you trust most?',
    'If you had one more week and the same budget, what would you test first?',
    'Which metric would you report to the founder every morning, and why that one?',
  ];
  const ordered = questions.sort((a, b) => a.priority - b.priority).map(q => q.text);
  const interviewQuestions = [...new Set([...ordered, ...fallback])].slice(0, 3);

  return { totals, findings, interviewQuestions };
}
