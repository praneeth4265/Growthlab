// ─── Scoring System ──────────────────────────────────────────────────────────
// PRD §19 — Six scoring components

import type {
  DaySnapshot,
  DecisionInput,
  DecisionQuality,
  DecisionEvaluation,
  ScoreBreakdown,
  Grade,
  CampaignConfigSnapshot,
  AdjustBudgetPayload,
  DecisionType,
  DecisionPayload,
} from './types';
import {
  SCORE_COMPONENTS,
  DECISION_POINTS,
  GRADE_THRESHOLDS,
  DIFFICULTY_SETTINGS,
  DECISION_QUALITY_THRESHOLDS,
  DECISION_CONSTRAINTS,
} from './constants';
import { clamp } from './metrics';

/**
 * Calculate the full score breakdown for a completed campaign.
 * Unnecessary learning resets are the decisions evaluated as PREMATURE.
 */
export function calculateScore(
  config: CampaignConfigSnapshot,
  snapshots: DaySnapshot[],
  decisionEvaluations: DecisionEvaluation[],
): ScoreBreakdown {
  const unnecessaryLearningResets = decisionEvaluations.filter(e => e.quality === 'PREMATURE').length;
  const totalSpend = snapshots.reduce((sum, s) => sum + s.spend, 0);
  const totalRevenue = snapshots.reduce((sum, s) => sum + s.revenue, 0);
  const totalPurchases = snapshots.reduce((sum, s) => sum + s.purchases, 0);

  const finalRoas = totalSpend > 0 ? totalRevenue / totalSpend : 0;
  const finalCpa = totalPurchases > 0 ? totalSpend / totalPurchases : null;
  const budgetUtilisation = totalSpend / config.totalBudget;

  // ── 1. Profitability (max 300) ────────────────────────────────────────────
  const profitabilityRatio = Math.min(finalRoas / config.targets.targetRoas, 1.25);
  const profitabilityPoints = Math.round((profitabilityRatio / 1.25) * SCORE_COMPONENTS.PROFITABILITY_MAX);
  const profitability = {
    points: profitabilityPoints,
    max: SCORE_COMPONENTS.PROFITABILITY_MAX as 300,
    detail: `ROAS ${finalRoas.toFixed(2)}x vs target ${config.targets.targetRoas.toFixed(2)}x (ratio: ${profitabilityRatio.toFixed(3)})`,
  };

  // ── 2. Acquisition efficiency (max 220) ───────────────────────────────────
  let acquisitionPoints = 0;
  if (finalCpa !== null && finalCpa > 0) {
    const efficiencyRatio = Math.min(config.targets.targetCpa / finalCpa, 1.25);
    acquisitionPoints = Math.round((efficiencyRatio / 1.25) * SCORE_COMPONENTS.ACQUISITION_EFFICIENCY_MAX);
  }
  const acquisitionEfficiency = {
    points: acquisitionPoints,
    max: SCORE_COMPONENTS.ACQUISITION_EFFICIENCY_MAX as 220,
    detail: finalCpa !== null
      ? `CPA ₹${finalCpa.toFixed(0)} vs target ₹${config.targets.targetCpa}`
      : 'No purchases — zero points',
  };

  // ── 3. Budget stewardship (max 120) ───────────────────────────────────────
  const stewardshipRaw = SCORE_COMPONENTS.BUDGET_STEWARDSHIP_MAX
    - (Math.abs(budgetUtilisation - 0.90) / 0.30) * SCORE_COMPONENTS.BUDGET_STEWARDSHIP_MAX;
  const budgetStewardship = {
    points: clamp(Math.round(stewardshipRaw), 0, SCORE_COMPONENTS.BUDGET_STEWARDSHIP_MAX),
    max: SCORE_COMPONENTS.BUDGET_STEWARDSHIP_MAX as 120,
    detail: `Budget utilisation: ${(budgetUtilisation * 100).toFixed(1)}% (target: 90%)`,
  };

  // ── 4. Diagnostic decisions (max 220) ─────────────────────────────────────
  let decisionPoints = 0;
  for (const evaluation of decisionEvaluations) {
    decisionPoints += DECISION_POINTS[evaluation.quality];
  }
  decisionPoints = Math.min(decisionPoints, SCORE_COMPONENTS.DIAGNOSTIC_DECISIONS_MAX);
  const diagnosticDecisions = {
    points: decisionPoints,
    max: SCORE_COMPONENTS.DIAGNOSTIC_DECISIONS_MAX as 220,
    detail: `${decisionEvaluations.filter(e => e.quality === 'HELPFUL').length} helpful, ${decisionEvaluations.filter(e => e.quality === 'NEUTRAL').length} neutral, ${decisionEvaluations.filter(e => e.quality === 'HARMFUL').length} harmful, ${decisionEvaluations.filter(e => e.quality === 'PREMATURE').length} premature`,
  };

  // ── 5. Learning discipline (max 60) ───────────────────────────────────────
  const learningPoints = clamp(
    SCORE_COMPONENTS.LEARNING_DISCIPLINE_MAX - 15 * unnecessaryLearningResets,
    0,
    SCORE_COMPONENTS.LEARNING_DISCIPLINE_MAX,
  );
  const learningDiscipline = {
    points: learningPoints,
    max: SCORE_COMPONENTS.LEARNING_DISCIPLINE_MAX as 60,
    detail: `${unnecessaryLearningResets} unnecessary learning resets (-15 each)`,
  };

  // ── Final score ───────────────────────────────────────────────────────────
  const rawScore = profitabilityPoints + acquisitionPoints + budgetStewardship.points
    + decisionPoints + learningPoints;
  const difficultyMultiplier = DIFFICULTY_SETTINGS[config.difficulty].scoreMultiplier;
  const finalScore = Math.min(Math.round(rawScore * difficultyMultiplier), SCORE_COMPONENTS.MAX_TOTAL);
  const grade = getGrade(finalScore);

  return {
    profitability,
    acquisitionEfficiency,
    budgetStewardship,
    diagnosticDecisions,
    learningDiscipline,
    rawScore,
    difficultyMultiplier,
    finalScore,
    grade,
  };
}

/**
 * Evaluate a decision's quality based on metric changes after 3 days.
 * PRD §15 — Decision quality after 3 simulated days/end
 */
export function evaluateDecision(
  decision: DecisionInput,
  dayNumber: number,
  snapshotBefore: DaySnapshot,
  snapshotAfter: DaySnapshot,
  priorLearningDays: number,
): DecisionEvaluation {
  // Primary target metric: ROAS
  const roasBefore = snapshotBefore.roas;
  const roasAfter = snapshotAfter.roas;
  const roasChange = roasBefore > 0 ? ((roasAfter - roasBefore) / roasBefore) * 100 : 0;

  // CPA change (lower is better)
  const cpaBefore = snapshotBefore.cpa;
  const cpaAfter = snapshotAfter.cpa;
  const cpaChange = cpaBefore && cpaAfter && cpaBefore > 0
    ? ((cpaAfter - cpaBefore) / cpaBefore) * 100
    : 0;

  let quality: DecisionQuality;
  let explanation: string;

  // Check premature: an action that actually resets learning, taken before 3 stable days
  if (resetsLearning(decision) && priorLearningDays < DECISION_QUALITY_THRESHOLDS.MIN_STABLE_DAYS) {
    quality = 'PREMATURE';
    explanation = `Learning reset action taken after only ${priorLearningDays} stable days (need ${DECISION_QUALITY_THRESHOLDS.MIN_STABLE_DAYS}).`;
  }
  // Helpful: target metric improves >=8% without CPA/ROAS deterioration >=8%
  else if (roasChange >= DECISION_QUALITY_THRESHOLDS.HELPFUL_IMPROVEMENT && cpaChange <= DECISION_QUALITY_THRESHOLDS.HARMFUL_DETERIORATION) {
    quality = 'HELPFUL';
    explanation = `ROAS improved by ${roasChange.toFixed(1)}% without significant CPA deterioration.`;
  }
  // Harmful: target worsens >=8% or ROAS deterioration >=12%
  else if (roasChange <= -DECISION_QUALITY_THRESHOLDS.HARMFUL_DETERIORATION || roasChange <= -DECISION_QUALITY_THRESHOLDS.ROAS_DETERIORATION) {
    quality = 'HARMFUL';
    explanation = `ROAS deteriorated by ${Math.abs(roasChange).toFixed(1)}%.`;
  }
  // Neutral: absolute target move <8%
  else {
    quality = 'NEUTRAL';
    explanation = `ROAS changed by ${roasChange.toFixed(1)}% — no significant improvement or deterioration.`;
  }

  return {
    dayNumber,
    type: decision.type,
    quality,
    targetMetricBefore: roasBefore,
    targetMetricAfter: roasAfter,
    changePercent: roasChange,
    explanation,
  };
}

/**
 * Evaluate every decision against the snapshots. A decision recorded at the
 * end of day d is compared from day d to day d + EVALUATION_WINDOW (or the
 * last day, if sooner).
 */
export function evaluateAllDecisions(
  decisions: Array<{ dayNumber: number; type: DecisionType; payload: DecisionPayload }>,
  snapshots: DaySnapshot[],
): DecisionEvaluation[] {
  if (snapshots.length === 0) return [];
  const byDay = new Map(snapshots.map(s => [s.dayNumber, s]));
  const lastDay = snapshots[snapshots.length - 1].dayNumber;

  return decisions.flatMap(d => {
    const before = byDay.get(d.dayNumber);
    const after = byDay.get(Math.min(d.dayNumber + DECISION_QUALITY_THRESHOLDS.EVALUATION_WINDOW, lastDay));
    if (!before || !after) return [];
    return [evaluateDecision(
      { type: d.type, payload: d.payload },
      d.dayNumber,
      before,
      after,
      before.hiddenState.learningDays,
    )];
  });
}

/**
 * True when the decision resets the learning phase: any audience change, or a
 * budget change larger than the material threshold (modelled heuristic).
 */
export function resetsLearning(decision: DecisionInput): boolean {
  if (decision.type === 'CHANGE_AUDIENCE') return true;
  if (decision.type === 'ADJUST_BUDGET') {
    const { changePercent } = decision.payload as AdjustBudgetPayload;
    return Math.abs(changePercent) > DECISION_CONSTRAINTS.MATERIAL_BUDGET_THRESHOLD * 100;
  }
  return false;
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
