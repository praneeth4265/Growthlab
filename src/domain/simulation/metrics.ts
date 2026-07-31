// ─── KPI Derivation and Utility Functions ────────────────────────────────────
// PRD §11, §14

import type { HiddenState } from './types';

/**
 * Clamp a value between min and max.
 */
export function clamp(value: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, value));
}

/**
 * scoreMultiplier(x, floor, ceiling) = floor + (x / 100) * (ceiling - floor)
 * PRD §13
 */
export function scoreMultiplier(x: number, floor: number, ceiling: number): number {
  return floor + (x / 100) * (ceiling - floor);
}

// ─── KPI Derivation Functions (PRD §11) ──────────────────────────────────────

export function calcFrequency(impressions: number, reach: number): number {
  return reach > 0 ? impressions / reach : 0;
}

export function calcCpm(spend: number, impressions: number): number {
  return impressions > 0 ? (spend / impressions) * 1000 : 0;
}

export function calcCtrPercent(clicks: number, impressions: number): number {
  return impressions > 0 ? (clicks / impressions) * 100 : 0;
}

export function calcCpc(spend: number, clicks: number): number {
  return clicks > 0 ? spend / clicks : 0;
}

export function calcCvrPercent(purchases: number, clicks: number): number {
  return clicks > 0 ? (purchases / clicks) * 100 : 0;
}

export function calcCpa(spend: number, purchases: number): number | null {
  return purchases > 0 ? spend / purchases : null;
}

export function calcRevenue(purchases: number, averageOrderValue: number): number {
  return purchases * averageOrderValue;
}

export function calcRoas(revenue: number, spend: number): number {
  return spend > 0 ? revenue / spend : 0;
}

// ─── KPI Invariant Validation (PRD §11) ──────────────────────────────────────

export interface KpiValidationResult {
  valid: boolean;
  violations: string[];
}

export function validateKpiInvariants(
  spend: number,
  impressions: number,
  reach: number,
  clicks: number,
  purchases: number,
  audienceSize: number,
): KpiValidationResult {
  const violations: string[] = [];

  if (spend < 0) violations.push('spend >= 0');
  if (impressions < 0) violations.push('impressions >= 0');
  if (reach < 0 || reach > audienceSize) violations.push('0 <= reach <= audienceSize');
  if (clicks < 0 || clicks > impressions) violations.push('0 <= clicks <= impressions');
  if (purchases < 0 || purchases > clicks) violations.push('0 <= purchases <= clicks');

  return { valid: violations.length === 0, violations };
}

// ─── Delivery Multiplier Calculations (PRD §14.A) ───────────────────────────

export function calcCompetitionMultiplier(competitionPressure: number): number {
  return clamp(0.75 + (competitionPressure / 100) * 0.80, 0.80, 1.55);
}

export function calcSeasonalityCpmMultiplier(seasonalityIndex: number): number {
  return clamp(0.85 + (seasonalityIndex / 100) * 0.30, 0.90, 1.27);
}

export function calcLearningCpmMultiplier(learningDays: number): number {
  if (learningDays < 3) return 1.08;
  if (learningDays < 7) return 1.03;
  return 1.00;
}

export function calcBudgetPressureMultiplier(dailyBudget: number, baselineDailyBudget: number): number {
  return dailyBudget > baselineDailyBudget * 1.20 ? 1.05 : 1.00;
}

// ─── CTR Multipliers (PRD §14.C) ────────────────────────────────────────────

export function calcCreativeMultiplier(creativeQuality: number): number {
  return scoreMultiplier(creativeQuality, 0.55, 1.35);
}

export function calcAudienceClickMultiplier(audienceFit: number): number {
  return scoreMultiplier(audienceFit, 0.70, 1.20);
}

export function calcOfferClickMultiplier(offerStrength: number): number {
  return scoreMultiplier(offerStrength, 0.82, 1.15);
}

export function calcBrandClickMultiplier(brandAwareness: number): number {
  return scoreMultiplier(brandAwareness, 0.88, 1.12);
}

export function calcFatigueCtrMultiplier(creativeFatigue: number): number {
  return clamp(1 - creativeFatigue / 180, 0.45, 1.00);
}

export function calcLearningCtrMultiplier(learningDays: number): number {
  return learningDays < 3 ? 0.94 : 1.00;
}

export function calcSeasonalityCtrMultiplier(seasonalityIndex: number): number {
  return clamp(0.90 + (seasonalityIndex / 100) * 0.10, 0.95, 1.04);
}

// ─── Conversion Multipliers (PRD §14.D) ─────────────────────────────────────

export function calcLandingMultiplier(landingPageQuality: number): number {
  return scoreMultiplier(landingPageQuality, 0.45, 1.30);
}

export function calcAudienceConversionMultiplier(audienceFit: number): number {
  return scoreMultiplier(audienceFit, 0.60, 1.35);
}

export function calcOfferConversionMultiplier(offerStrength: number): number {
  return scoreMultiplier(offerStrength, 0.60, 1.40);
}

export function calcBrandConversionMultiplier(brandAwareness: number): number {
  return scoreMultiplier(brandAwareness, 0.85, 1.12);
}

export function calcSeasonalityConversionMultiplier(seasonalityIndex: number): number {
  return clamp(0.70 + (seasonalityIndex / 100) * 0.40, 0.85, 1.26);
}

export function calcLearningConversionMultiplier(learningDays: number): number {
  return learningDays < 3 ? 0.92 : 1.00;
}

export function calcCreativeQualifiedClickMultiplier(creativeQuality: number): number {
  return scoreMultiplier(creativeQuality, 0.92, 1.08);
}

// ─── Reach/Frequency (PRD §14.B) ────────────────────────────────────────────

export function calcUniqueShare(
  priorFrequency: number,
  audienceSaturation: number,
): number {
  return clamp(
    0.92 - Math.max(priorFrequency - 1, 0) * 0.18 - audienceSaturation * 0.20,
    0.18,
    0.92,
  );
}

// ─── Fatigue Calculation (PRD §14.B) ─────────────────────────────────────────

export function calcFatigueGrowth(
  frequency: number,
  fatigueThreshold: number,
  creativeAgeDays: number,
  audienceSaturation: number,
): number {
  return (
    Math.max(frequency - fatigueThreshold, 0) * 9
    + creativeAgeDays * 0.65
    + (audienceSaturation > 0.70 ? 4 : 0)
  );
}

export function calcFatigueRecovery(lastActionIsRefresh: boolean): number {
  return lastActionIsRefresh ? 45 : 0;
}

// ─── Format Helpers ──────────────────────────────────────────────────────────

export function formatCurrency(amount: number, currency: string = 'INR'): string {
  return new Intl.NumberFormat('en-IN', {
    style: 'currency',
    currency,
    maximumFractionDigits: 0,
  }).format(amount);
}

export function formatPercent(value: number, decimals: number = 2): string {
  return `${value.toFixed(decimals)}%`;
}

export function formatMultiplier(value: number): string {
  return `${value.toFixed(2)}x`;
}

export function formatDelta(current: number, previous: number): {
  text: string;
  direction: 'up' | 'down' | 'flat';
  percent: number;
} {
  if (previous === 0) {
    return { text: 'New', direction: current > 0 ? 'up' : 'flat', percent: 0 };
  }
  const change = current - previous;
  const percent = (change / previous) * 100;
  const direction = Math.abs(percent) < 0.5 ? 'flat' : percent > 0 ? 'up' : 'down';
  const sign = change >= 0 ? '+' : '';
  return {
    text: `${sign}${percent.toFixed(1)}%`,
    direction,
    percent,
  };
}
