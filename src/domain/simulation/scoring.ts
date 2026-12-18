// ─── Scoring System ──────────────────────────────────────────────────────────
// India D2C briefs are judged on DELIVERED-ORDER PROFIT. Legacy briefs keep
// the PRD §19 platform-ROAS components. Both are deterministic.

import type {
  DaySnapshot,
  DecisionInput,
  DecisionQuality,
  DecisionEvaluation,
  ScoreBreakdown,
  ScoreComponent,
  Grade,
  CampaignConfigSnapshot,
  DecisionType,
  DecisionPayload,
} from './types';
import {
  SCORE_COMPONENTS,
  D2C_SCORE_COMPONENTS,
  DECISION_POINTS,
  GRADE_THRESHOLDS,
  DIFFICULTY_SETTINGS,
  DECISION_QUALITY_THRESHOLDS,
} from './constants';
import { clamp } from './metrics';
import { learningResetReason } from './learning';

const inr = (n: number) => `${n < 0 ? '−' : ''}₹${Math.abs(Math.round(n)).toLocaleString('en-IN')}`;

/**
 * Calculate the full score breakdown for a completed campaign.
 * Unnecessary learning resets are the decisions evaluated as PREMATURE.
 */
export function calculateScore(
  config: CampaignConfigSnapshot,
  snapshots: DaySnapshot[],
  decisionEvaluations: DecisionEvaluation[],
): ScoreBreakdown {
  const components = config.d2c
    ? d2cComponents(config, snapshots, decisionEvaluations)
    : legacyComponents(config, snapshots, decisionEvaluations);

  const rawScore = components.reduce((sum, c) => sum + c.points, 0);
  const difficultyMultiplier = DIFFICULTY_SETTINGS[config.difficulty].scoreMultiplier;
  const finalScore = Math.min(Math.round(rawScore * difficultyMultiplier), SCORE_COMPONENTS.MAX_TOTAL);

  return {
    basis: config.d2c ? 'DELIVERED_PROFIT' : 'PLATFORM_ROAS',
    components,
    rawScore,
    difficultyMultiplier,
    finalScore,
    grade: getGrade(finalScore),
  };
}

function decisionCounts(evaluations: DecisionEvaluation[]): string {
  const count = (q: DecisionQuality) => evaluations.filter(e => e.quality === q).length;
  return `${count('HELPFUL')} helpful, ${count('NEUTRAL')} neutral, ${count('HARMFUL')} harmful, ${count('PREMATURE')} premature`;
}

function stewardship(config: CampaignConfigSnapshot, totalSpend: number, max: number): ScoreComponent {
  const utilisation = config.totalBudget > 0 ? totalSpend / config.totalBudget : 0;
  const raw = max - (Math.abs(utilisation - 0.9) / 0.3) * max;
  return {
    key: 'BUDGET_STEWARDSHIP',
    label: 'Budget stewardship',
    points: clamp(Math.round(raw), 0, max),
    max,
    detail: `Budget used: ${(utilisation * 100).toFixed(1)}% (target: 90%)`,
  };
}

function decisionComponent(evaluations: DecisionEvaluation[], max: number): ScoreComponent {
  const points = Math.min(evaluations.reduce((sum, e) => sum + DECISION_POINTS[e.quality], 0), max);
  return { key: 'DIAGNOSTIC_DECISIONS', label: 'Diagnostic decisions', points, max, detail: decisionCounts(evaluations) };
}

function learningComponent(evaluations: DecisionEvaluation[], max: number, penalty: number): ScoreComponent {
  const resets = evaluations.filter(e => e.quality === 'PREMATURE').length;
  return {
    key: 'LEARNING_DISCIPLINE',
    label: 'Learning discipline',
    points: clamp(max - penalty * resets, 0, max),
    max,
    detail: `${resets} unnecessary learning resets (−${penalty} each)`,
  };
}

/** India D2C: delivered profit 500, decisions 260, budget 140, learning 100. */
function d2cComponents(
  config: CampaignConfigSnapshot,
  snapshots: DaySnapshot[],
  evaluations: DecisionEvaluation[],
): ScoreComponent[] {
  const W = D2C_SCORE_COMPONENTS;
  const totalSpend = snapshots.reduce((s, d) => s + d.spend, 0);
  const totalProfit = snapshots.reduce((s, d) => s + (d.d2c?.deliveredProfit ?? 0), 0);
  const margin = totalSpend > 0 ? totalProfit / totalSpend : 0;
  const share = clamp((margin - W.PROFIT_MARGIN_FLOOR) / (W.PROFIT_MARGIN_CEILING - W.PROFIT_MARGIN_FLOOR), 0, 1);

  return [
    {
      key: 'DELIVERED_PROFIT',
      label: 'Delivered-order profit',
      points: Math.round(share * W.DELIVERED_PROFIT_MAX),
      max: W.DELIVERED_PROFIT_MAX,
      detail: `Profit after ads ${inr(totalProfit)} on ${inr(totalSpend)} spend (${(margin * 100).toFixed(1)}%). Full marks at +${W.PROFIT_MARGIN_CEILING * 100}%, zero at ${W.PROFIT_MARGIN_FLOOR * 100}%.`,
    },
    decisionComponent(evaluations, W.DIAGNOSTIC_DECISIONS_MAX),
    stewardship(config, totalSpend, W.BUDGET_STEWARDSHIP_MAX),
    learningComponent(evaluations, W.LEARNING_DISCIPLINE_MAX, 25),
  ];
}

/** Legacy PRD §19 components, judged on platform ROAS and CPA. */
function legacyComponents(
  config: CampaignConfigSnapshot,
  snapshots: DaySnapshot[],
  evaluations: DecisionEvaluation[],
): ScoreComponent[] {
  const totalSpend = snapshots.reduce((sum, s) => sum + s.spend, 0);
  const totalRevenue = snapshots.reduce((sum, s) => sum + s.revenue, 0);
  const totalPurchases = snapshots.reduce((sum, s) => sum + s.purchases, 0);
  const finalRoas = totalSpend > 0 ? totalRevenue / totalSpend : 0;
  const finalCpa = totalPurchases > 0 ? totalSpend / totalPurchases : null;

  const profitabilityRatio = Math.min(finalRoas / config.targets.targetRoas, 1.25);
  const efficiencyRatio = finalCpa !== null && finalCpa > 0 ? Math.min(config.targets.targetCpa / finalCpa, 1.25) : 0;

  return [
    {
      key: 'PROFITABILITY',
      label: 'Profitability (ROAS)',
      points: Math.round((profitabilityRatio / 1.25) * SCORE_COMPONENTS.PROFITABILITY_MAX),
      max: SCORE_COMPONENTS.PROFITABILITY_MAX,
      detail: `ROAS ${finalRoas.toFixed(2)}x vs target ${config.targets.targetRoas.toFixed(2)}x (ratio: ${profitabilityRatio.toFixed(3)})`,
    },
    {
      key: 'ACQUISITION_EFFICIENCY',
      label: 'Acquisition efficiency (CPA)',
      points: Math.round((efficiencyRatio / 1.25) * SCORE_COMPONENTS.ACQUISITION_EFFICIENCY_MAX),
      max: SCORE_COMPONENTS.ACQUISITION_EFFICIENCY_MAX,
      detail: finalCpa !== null ? `CPA ₹${finalCpa.toFixed(0)} vs target ₹${config.targets.targetCpa}` : 'No purchases — zero points',
    },
    stewardship(config, totalSpend, SCORE_COMPONENTS.BUDGET_STEWARDSHIP_MAX),
    decisionComponent(evaluations, SCORE_COMPONENTS.DIAGNOSTIC_DECISIONS_MAX),
    learningComponent(evaluations, SCORE_COMPONENTS.LEARNING_DISCIPLINE_MAX, 15),
  ];
}

// ─── Decision evaluation ─────────────────────────────────────────────────────

/**
 * The metric a decision is judged on over a window of days:
 * contribution per ₹ of ad spend for India D2C briefs (Σ contribution / Σ spend),
 * platform ROAS otherwise (Σ revenue / Σ spend). Paused days add nothing.
 */
function targetMetric(days: DaySnapshot[]): { value: number; cpa: number | null; label: string } {
  const spend = days.reduce((s, d) => s + d.spend, 0);
  const isD2c = days.some(d => d.d2c);
  if (isD2c) {
    const contribution = days.reduce((s, d) => s + (d.d2c?.deliveredContribution ?? 0), 0);
    const orders = days.reduce((s, d) => s + (d.d2c?.orders ?? 0), 0);
    return { value: spend > 0 ? contribution / spend : 0, cpa: orders > 0 ? spend / orders : null, label: 'Contribution per ₹ of ad spend' };
  }
  const revenue = days.reduce((s, d) => s + d.revenue, 0);
  const purchases = days.reduce((s, d) => s + d.purchases, 0);
  return { value: spend > 0 ? revenue / spend : 0, cpa: purchases > 0 ? spend / purchases : null, label: 'ROAS' };
}

/**
 * Evaluate a decision's quality from the target metric before and after it.
 * PRD §15. Accepts single days or windows of days (windows reduce noise).
 */
export function evaluateDecision(
  decision: DecisionInput,
  dayNumber: number,
  before: DaySnapshot | DaySnapshot[],
  after: DaySnapshot | DaySnapshot[],
  priorLearningDays: number,
): DecisionEvaluation {
  const b = targetMetric(Array.isArray(before) ? before : [before]);
  const a = targetMetric(Array.isArray(after) ? after : [after]);
  const change = b.value > 0 ? ((a.value - b.value) / b.value) * 100 : 0;
  const cpaChange = b.cpa && a.cpa && b.cpa > 0 ? ((a.cpa - b.cpa) / b.cpa) * 100 : 0;

  let quality: DecisionQuality;
  let explanation: string;

  if (resetsLearning(decision) && priorLearningDays < DECISION_QUALITY_THRESHOLDS.MIN_STABLE_DAYS) {
    quality = 'PREMATURE';
    explanation = `Learning reset action taken after only ${priorLearningDays} stable days (need ${DECISION_QUALITY_THRESHOLDS.MIN_STABLE_DAYS}).`;
  } else if (change >= DECISION_QUALITY_THRESHOLDS.HELPFUL_IMPROVEMENT && cpaChange <= DECISION_QUALITY_THRESHOLDS.HARMFUL_DETERIORATION) {
    quality = 'HELPFUL';
    explanation = `${b.label} improved by ${change.toFixed(1)}% without a significant rise in cost per order.`;
  } else if (change <= -DECISION_QUALITY_THRESHOLDS.HARMFUL_DETERIORATION) {
    quality = 'HARMFUL';
    explanation = `${b.label} fell by ${Math.abs(change).toFixed(1)}%.`;
  } else {
    quality = 'NEUTRAL';
    explanation = `${b.label} changed by ${change.toFixed(1)}% — no significant improvement or deterioration.`;
  }

  return {
    dayNumber,
    type: decision.type,
    quality,
    targetMetricBefore: b.value,
    targetMetricAfter: a.value,
    changePercent: change,
    explanation,
  };
}

/**
 * Evaluate every decision. A decision recorded at the end of day d compares
 * days d−2..d with days d+1..d+EVALUATION_WINDOW (clipped to the run), so a
 * single noisy day does not decide the label.
 */
export function evaluateAllDecisions(
  decisions: Array<{ dayNumber: number; type: DecisionType; payload: DecisionPayload }>,
  snapshots: DaySnapshot[],
): DecisionEvaluation[] {
  if (snapshots.length === 0) return [];
  const window = DECISION_QUALITY_THRESHOLDS.EVALUATION_WINDOW;

  return decisions.flatMap(d => {
    const decisionDay = snapshots.find(s => s.dayNumber === d.dayNumber);
    const before = snapshots.filter(s => s.dayNumber > d.dayNumber - window && s.dayNumber <= d.dayNumber);
    const after = snapshots.filter(s => s.dayNumber > d.dayNumber && s.dayNumber <= d.dayNumber + window);
    if (!decisionDay || before.length === 0 || after.length === 0) return [];
    return [evaluateDecision({ type: d.type, payload: d.payload }, d.dayNumber, before, after, decisionDay.hiddenState.learningDays)];
  });
}

/**
 * True when the decision resets the learning phase (see learning.ts).
 */
export function resetsLearning(decision: DecisionInput): boolean {
  return learningResetReason(decision) !== null;
}

/**
 * Get grade from final score.
 */
export function getGrade(score: number): Grade {
  for (const { grade, min } of GRADE_THRESHOLDS) {
    if (score >= min) return grade;
  }
  return 'E';
}
