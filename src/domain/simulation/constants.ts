// ─── Simulation Constants ────────────────────────────────────────────────────
// PRD §14 (Industry presets), §18 (Difficulty), §19 (Scoring)

import type { Difficulty, LegacyIndustry, IndustryPreset, DecisionType } from './types';

// ─── Industry Presets (PRD §14 table) ────────────────────────────────────────

export const INDUSTRY_PRESETS: Record<LegacyIndustry, IndustryPreset> = {
  FASHION: {
    industry: 'FASHION',
    label: 'E-commerce Fashion',
    baseCpm: 380,
    baseCtrPercent: 1.60,
    baseConversionRatePercent: 2.40,
    averageOrderValue: 1800,
    defaultAudienceSize: 250_000,
    targetCpa: 700,
    targetRoas: 2.60,
  },
  SKINCARE: {
    industry: 'SKINCARE',
    label: 'D2C Skincare',
    baseCpm: 430,
    baseCtrPercent: 1.45,
    baseConversionRatePercent: 2.80,
    averageOrderValue: 2200,
    defaultAudienceSize: 180_000,
    targetCpa: 780,
    targetRoas: 2.80,
  },
  EDTECH: {
    industry: 'EDTECH',
    label: 'EdTech Course',
    baseCpm: 340,
    baseCtrPercent: 1.25,
    baseConversionRatePercent: 1.80,
    averageOrderValue: 3500,
    defaultAudienceSize: 300_000,
    targetCpa: 1200,
    targetRoas: 2.90,
  },
  FITNESS: {
    industry: 'FITNESS',
    label: 'Fitness Subscription',
    baseCpm: 410,
    baseCtrPercent: 1.35,
    baseConversionRatePercent: 2.10,
    averageOrderValue: 1500,
    defaultAudienceSize: 220_000,
    targetCpa: 720,
    targetRoas: 2.10,
  },
  RESTAURANT: {
    industry: 'RESTAURANT',
    label: 'Local Restaurant',
    baseCpm: 260,
    baseCtrPercent: 1.80,
    baseConversionRatePercent: 3.20,
    averageOrderValue: 750,
    defaultAudienceSize: 80_000,
    targetCpa: 350,
    targetRoas: 2.10,
  },
};

// ─── Difficulty Settings (PRD §18) ───────────────────────────────────────────

export const DIFFICULTY_SETTINGS: Record<Difficulty, {
  fatigueThreshold: number;
  scoreMultiplier: number;
  hintsAvailable: boolean;
  maxEvents: number;
  label: string;
}> = {
  EASY: { fatigueThreshold: 4.0, scoreMultiplier: 1.00, hintsAvailable: true, maxEvents: 1, label: 'Easy' },
  MEDIUM: { fatigueThreshold: 3.2, scoreMultiplier: 1.15, hintsAvailable: true, maxEvents: 3, label: 'Medium' },
  HARD: { fatigueThreshold: 2.6, scoreMultiplier: 1.30, hintsAvailable: false, maxEvents: 4, label: 'Hard' },
  EXPERT: { fatigueThreshold: 2.2, scoreMultiplier: 1.50, hintsAvailable: false, maxEvents: 5, label: 'Expert' },
};

// ─── Scoring Constants (PRD §19) ─────────────────────────────────────────────

/** Score weights for India D2C briefs, judged on delivered-order profit. Sum = 1000. */
export const D2C_SCORE_COMPONENTS = {
  DELIVERED_PROFIT_MAX: 500,
  DIAGNOSTIC_DECISIONS_MAX: 260,
  BUDGET_STEWARDSHIP_MAX: 140,
  LEARNING_DISCIPLINE_MAX: 100,
  /** Profit as a share of ad spend that earns 0 and full points (linear between). */
  PROFIT_MARGIN_FLOOR: -0.3,
  PROFIT_MARGIN_CEILING: 0.3,
} as const;

export const SCORE_COMPONENTS = {
  PROFITABILITY_MAX: 300,
  ACQUISITION_EFFICIENCY_MAX: 220,
  BUDGET_STEWARDSHIP_MAX: 120,
  DIAGNOSTIC_DECISIONS_MAX: 220,
  LEARNING_DISCIPLINE_MAX: 60,
  MAX_TOTAL: 1000,
} as const;

export const DECISION_POINTS = {
  HELPFUL: 30,
  NEUTRAL: 12,
  HARMFUL: 0,
  PREMATURE: 5,
} as const;

export const GRADE_THRESHOLDS: Array<{ grade: 'S' | 'A' | 'B' | 'C' | 'D' | 'E'; min: number }> = [
  { grade: 'S', min: 900 },
  { grade: 'A', min: 780 },
  { grade: 'B', min: 650 },
  { grade: 'C', min: 500 },
  { grade: 'D', min: 350 },
  { grade: 'E', min: 0 },
];

// ─── Engine Clamps ───────────────────────────────────────────────────────────

export const CLAMPS = {
  CTR_MIN: 0.10,
  CTR_MAX: 8.00,
  CVR_MIN: 0.10,
  CVR_MAX: 15.00,
  FATIGUE_MIN: 0,
  FATIGUE_MAX: 100,
  SCORE_MIN: 0,
  SCORE_MAX: 100,
  UNIQUE_SHARE_MIN: 0.18,
  UNIQUE_SHARE_MAX: 0.92,
  COMPETITION_MULT_MIN: 0.80,
  COMPETITION_MULT_MAX: 1.55,
  SEASONALITY_CPM_MULT_MIN: 0.90,
  SEASONALITY_CPM_MULT_MAX: 1.27,
  SEASONALITY_CTR_MULT_MIN: 0.95,
  SEASONALITY_CTR_MULT_MAX: 1.04,
  SEASONALITY_CVR_MULT_MIN: 0.85,
  SEASONALITY_CVR_MULT_MAX: 1.26,
} as const;

// ─── Decision Constraints ────────────────────────────────────────────────────

export const DECISION_CONSTRAINTS = {
  REFRESH_CREATIVE_COOLDOWN: 3,       // once per 3 active days
  CREATIVE_QUALITY_MAX: 95,
  CHANGE_AUDIENCE_COOLDOWN: 4,        // once per 4 active days
  MIN_AUDIENCE_SIZE: 20_000,
  IMPROVE_LANDING_COOLDOWN: 4,        // once per 4 active days
  LANDING_PAGE_MAX: 95,
  MATERIAL_BUDGET_THRESHOLD: 0.20,    // >20% = material change
  MAX_BUDGET_MULTIPLIER: 2.0,         // cap at 2x remaining daily pace
  OFFER_DURATION_DAYS: 5,
  LEARNING_DAYS_MAX: 7,
} as const;

// ─── Creative Quality Uplift Values ──────────────────────────────────────────

export const CREATIVE_UPLIFT: Record<'MINOR' | 'MODERATE' | 'STRONG', number> = {
  MINOR: 12,
  MODERATE: 24,
  STRONG: 36,
};

// ─── Audience Change Effects ─────────────────────────────────────────────────

export const AUDIENCE_EFFECTS: Record<'BROADEN' | 'NARROW' | 'REFINE', {
  fitDelta: number;
  sizeMultiplier: number;
}> = {
  BROADEN: { fitDelta: -8, sizeMultiplier: 1.35 },
  NARROW: { fitDelta: 10, sizeMultiplier: 0.75 },
  REFINE: { fitDelta: 18, sizeMultiplier: 0.90 },
};

// ─── Landing Page Uplift Values ──────────────────────────────────────────────

export const LANDING_UPLIFT: Record<'MINOR' | 'MAJOR', number> = {
  MINOR: 10,
  MAJOR: 22,
};

// ─── Offer Effects ───────────────────────────────────────────────────────────

export const OFFER_EFFECTS: Record<10 | 15 | 20, {
  offerStrengthDelta: number;
  aovMultiplier: number;
}> = {
  10: { offerStrengthDelta: 12, aovMultiplier: 0.90 },
  15: { offerStrengthDelta: 20, aovMultiplier: 0.85 },
  20: { offerStrengthDelta: 28, aovMultiplier: 0.80 },
};

// ─── Budget Options ──────────────────────────────────────────────────────────

export const BUDGET_OPTIONS = {
  DURATIONS: [14, 21, 30] as const,
  AMOUNTS: [30_000, 60_000, 100_000] as const,
} as const;

// ─── Audience Size Options ───────────────────────────────────────────────────

export const AUDIENCE_SIZE_LABELS: Record<'SMALL' | 'MEDIUM' | 'LARGE', {
  multiplier: number;
  label: string;
}> = {
  SMALL: { multiplier: 0.5, label: 'Small' },
  MEDIUM: { multiplier: 1.0, label: 'Medium' },
  LARGE: { multiplier: 1.8, label: 'Large' },
};

// ─── Landing Page Quality Options ────────────────────────────────────────────

export const LANDING_PAGE_OPTIONS: Record<'BASIC' | 'GOOD' | 'EXCELLENT', {
  score: number;
  label: string;
}> = {
  BASIC: { score: 40, label: 'Basic' },
  GOOD: { score: 65, label: 'Good' },
  EXCELLENT: { score: 85, label: 'Excellent' },
};

// ─── Offer Strength Options ──────────────────────────────────────────────────

export const OFFER_STRENGTH_OPTIONS: Record<'WEAK' | 'STANDARD' | 'STRONG', {
  score: number;
  label: string;
}> = {
  WEAK: { score: 35, label: 'Weak' },
  STANDARD: { score: 60, label: 'Standard' },
  STRONG: { score: 82, label: 'Strong' },
};

// ─── All Possible Decision Types ─────────────────────────────────────────────

/** Decisions available in every scenario. */
export const CORE_DECISION_TYPES: DecisionType[] = [
  'DO_NOTHING',
  'REFRESH_CREATIVE',
  'CHANGE_AUDIENCE',
  'ADJUST_BUDGET',
  'IMPROVE_LANDING_PAGE',
  'LAUNCH_OFFER',
  'PAUSE',
];

/** Decisions that need the India D2C layer (config.d2c). */
export const D2C_DECISION_TYPES: DecisionType[] = ['ENABLE_CAPI', 'PUSH_PREPAID', 'SHIFT_TIER_MIX'];

/** Every decision the engine supports. */
export const ALL_DECISION_TYPES: DecisionType[] = [...CORE_DECISION_TYPES, ...D2C_DECISION_TYPES];

// ─── Decision Quality Thresholds (PRD §15) ───────────────────────────────────

export const DECISION_QUALITY_THRESHOLDS = {
  HELPFUL_IMPROVEMENT: 8,      // target metric improves >=8%
  HARMFUL_DETERIORATION: 8,    // target worsens >=8%
  ROAS_DETERIORATION: 12,      // ROAS deterioration >=12%
  MIN_STABLE_DAYS: 3,          // learning-reset before 3 stable days = premature
  EVALUATION_WINDOW: 3,        // evaluate after 3 simulated days
} as const;

// ─── Engine Version ──────────────────────────────────────────────────────────

export const ENGINE_VERSION = '1.0.0' as const;

// ─── Randomness (Milestone 2b) ───────────────────────────────────────────────

/**
 * Day-to-day CPM spread around the modelled median, as the sigma of a
 * log-normal. ESTIMATE: a teaching assumption (about ±12% on a typical day),
 * not a measured India figure.
 */
export const CPM_DAILY_SIGMA = 0.12;

/** Seed used for admin dry runs, so a scenario's preview is reproducible. */
export const DRY_RUN_SEED = 'dry-run-default-seed';
