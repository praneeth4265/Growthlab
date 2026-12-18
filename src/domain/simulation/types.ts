// ─── Simulation Domain Types ─────────────────────────────────────────────────
// PRD §12, §13, §14, §15, §16, §17

export type Role = 'USER' | 'ADMIN';

export type CampaignStatus = 'DRAFT' | 'ACTIVE' | 'PAUSED' | 'COMPLETED' | 'ABANDONED';

export type ScenarioStatus = 'DRAFT' | 'PUBLISHED' | 'ARCHIVED';

export type DecisionType =
  | 'DO_NOTHING'
  | 'REFRESH_CREATIVE'
  | 'CHANGE_AUDIENCE'
  | 'ADJUST_BUDGET'
  | 'IMPROVE_LANDING_PAGE'
  | 'LAUNCH_OFFER'
  | 'PAUSE'
  | 'ENABLE_CAPI'
  | 'PUSH_PREPAID'
  | 'SHIFT_TIER_MIX';

export type AllowedAction = DecisionType;

export type EventTriggerType = 'SCHEDULED' | 'CONDITIONAL';

export type Difficulty = 'EASY' | 'MEDIUM' | 'HARD' | 'EXPERT';

/** Industries of the original GrowthLab presets (custom practice). */
export type LegacyIndustry = 'FASHION' | 'SKINCARE' | 'EDTECH' | 'FITNESS' | 'RESTAURANT';
/** Every industry a campaign can have, including the India D2C brief categories. */
export type Industry = LegacyIndustry | 'BEAUTY' | 'NUTRACEUTICALS';

export type DecisionQuality = 'HELPFUL' | 'NEUTRAL' | 'HARMFUL' | 'PREMATURE';

export type Grade = 'S' | 'A' | 'B' | 'C' | 'D' | 'E';

// ─── Hidden State ────────────────────────────────────────────────────────────

export interface HiddenState {
  creativeQuality: number;     // 0..100
  creativeFatigue: number;     // 0..100
  audienceFit: number;         // 0..100
  audienceSize: number;        // eligible people count
  competitionPressure: number; // 0..100
  seasonalityIndex: number;    // 70..140; 100 = normal
  landingPageQuality: number;  // 0..100
  offerStrength: number;       // 0..100
  brandAwareness: number;      // 0..100
  learningDays: number;        // 0..7
  creativeAgeDays: number;     // current creative days
  cumulativeReach: number;     // unique reached count
  cumulativeImpressions: number; // total impressions
  dailyBudget: number;         // currency
  averageOrderValue: number;   // currency
  activeOffer?: ActiveOffer;
  /** Learning-phase state machine. Absent in older saved states; derived from learningDays then. */
  learning?: LearningStatus;

  // ── India D2C layer (present when the config has `d2c`; filled by normaliseD2cState) ──
  /** Share of orders paid cash on delivery, 0..1. */
  codShare?: number;
  /** Share of each city tier in delivered traffic. Sums to 1. */
  tierMix?: TierMix;
  /** Share of true purchases the ad platform reports, 0..1. */
  attributionFactor?: number;
  /** Conversions API turned on. */
  capiEnabled?: boolean;
  /** Prepaid discount offered at checkout, in percent (0 when none). */
  prepaidDiscountPercent?: number;
  /** Extra CPM in percent from events such as a festive spike (default 0). */
  cpmShockPercent?: number;
  /** Tracking health: 1 = pixel firing normally, lower when it breaks. */
  pixelHealth?: number;
  /** Extra Tier 3 RTO in percent from events (default 0). */
  rtoSurgePercent?: number;
}

export type CityTier = 'METRO' | 'TIER_1' | 'TIER_2' | 'TIER_3';
export type TierMix = Record<CityTier, number>;

export type D2cCategory = 'FASHION' | 'BEAUTY' | 'NUTRACEUTICALS';

/** Per-brand economics and order mix for the India D2C layer. Money in INR, rates as decimals. */
export interface D2cConfig {
  category: D2cCategory;
  /** Per-order unit economics (the price P is `initialHiddenState.averageOrderValue`, GST-inclusive). */
  economics: {
    gstRate: 0 | 0.05 | 0.18 | 0.4;
    cogs: number;
    packaging: number;
    forwardShipping: number;
    reverseShipping: number;
    codFee: number;
    rtoWriteOffShare: number;
    gatewayFeeRate: number;
    gstOnGatewayFee: boolean;
    prepaidSurchargeRate: number;
  };
  /** Starting share of COD orders. */
  codShare: number;
  /** RTO rates at the METRO tier; city-tier multipliers scale them. */
  metroCodRtoRate: number;
  metroPrepaidRtoRate: number;
  /** Starting city-tier mix. */
  tierMix: TierMix;
  /** Share of true purchases the platform reports before CAPI. */
  attributionFactor: number;
}

/** What the brand's store and logistics data show for one day. Not hidden: a real brand sees this. */
export interface D2cDayResult {
  /** True orders placed (the store's order count). */
  orders: number;
  codOrders: number;
  prepaidOrders: number;
  /** Orders the platform reported (shown as "purchases" in the ads dashboard). */
  reportedPurchases: number;
  rtoOrders: number;
  deliveredOrders: number;
  /** Net revenue (ex-GST) from delivered orders. */
  deliveredRevenue: number;
  /** Delivered revenue minus goods, packaging, shipping, RTO, COD and gateway costs. Before ad spend. */
  deliveredContribution: number;
  /** deliveredContribution − ad spend. */
  deliveredProfit: number;
  /** Blended RTO rate applied today (modelled). */
  rtoRate: number;
  codShare: number;
}

export type LearningPhase = 'LEARNING' | 'ACTIVE' | 'LEARNING_LIMITED';

export interface LearningStatus {
  phase: LearningPhase;
  /** Optimisation events per delivered day since the last reset, newest last, at most 7 entries. */
  eventWindow: number[];
  /** Delivered days since the last reset. */
  daysInPhase: number;
}

export interface ActiveOffer {
  discountPercent: number;   // 10 | 15 | 20
  daysRemaining: number;
  originalAOV: number;
}

// ─── Campaign Config Snapshot ────────────────────────────────────────────────

export interface CampaignConfigSnapshot {
  engineVersion: '1.0.0';
  currency: 'INR';
  scenarioTitle: string;
  scenarioSlug?: string;
  industry: Industry;
  difficulty: Difficulty;
  durationDays: number;
  totalBudget: number;
  baselineDailyBudget: number;
  targets: {
    targetCpa: number;
    targetRoas: number;
    targetBudgetUtilisation: number;
  };
  baseMetrics: {
    baseCpm: number;
    baseCtrPercent: number;
    baseConversionRatePercent: number;
  };
  initialHiddenState: HiddenState;
  allowedActions: DecisionType[];
  selectedEventVariantId: string;
  eventDefinitions: EventDefinition[];
  /** India D2C layer. Absent for legacy scenarios, which keep platform-only metrics. */
  d2c?: D2cConfig;
}

// ─── Event Definitions ───────────────────────────────────────────────────────

export interface EventDefinition {
  key: string;
  triggerType: EventTriggerType;
  scheduledDay?: number;
  condition?: EventCondition;
  stateDelta: Partial<Record<keyof HiddenState, number>>;
  stateMultipliers?: Partial<Record<keyof HiddenState, number>>;
  durationDays: number;
  visibleHeadline: string;
  purchaseCap?: number;
}

export interface EventCondition {
  metric: string;
  operator: '>' | '<' | '>=' | '<=' | '==';
  threshold: number;
  additionalCheck?: string;
}

export interface ActiveEvent {
  key: string;
  stateDelta: Partial<Record<keyof HiddenState, number>>;
  stateMultipliers?: Partial<Record<keyof HiddenState, number>>;
  daysRemaining: number;
  purchaseCap?: number;
}

// ─── Day Snapshot ────────────────────────────────────────────────────────────

export interface DaySnapshot {
  dayNumber: number;
  spend: number;
  impressions: number;
  reach: number;
  clicks: number;
  purchases: number;
  revenue: number;
  cpm: number;
  ctrPercent: number;
  cpc: number;
  conversionRatePercent: number;
  cpa: number | null;
  roas: number;
  frequency: number;
  hiddenState: HiddenState;
  /** Store and delivery results (India D2C configs only). */
  d2c?: D2cDayResult;
}

// ─── Decision ────────────────────────────────────────────────────────────────

export interface DecisionInput {
  type: DecisionType;
  payload: DecisionPayload;
}

export type DecisionPayload =
  | DoNothingPayload
  | RefreshCreativePayload
  | ChangeAudiencePayload
  | AdjustBudgetPayload
  | ImproveLandingPagePayload
  | LaunchOfferPayload
  | PausePayload
  | EnableCapiPayload
  | PushPrepaidPayload
  | ShiftTierMixPayload;

export interface DoNothingPayload {
  type: 'DO_NOTHING';
}

export interface RefreshCreativePayload {
  type: 'REFRESH_CREATIVE';
  uplift: 'MINOR' | 'MODERATE' | 'STRONG';
}

export interface ChangeAudiencePayload {
  type: 'CHANGE_AUDIENCE';
  strategy: 'BROADEN' | 'NARROW' | 'REFINE';
}

export interface AdjustBudgetPayload {
  type: 'ADJUST_BUDGET';
  changePercent: -20 | 10 | 20 | 40;
}

export interface ImproveLandingPagePayload {
  type: 'IMPROVE_LANDING_PAGE';
  uplift: 'MINOR' | 'MAJOR';
}

export interface LaunchOfferPayload {
  type: 'LAUNCH_OFFER';
  discountPercent: 10 | 15 | 20;
}

export interface PausePayload {
  type: 'PAUSE';
}

export interface EnableCapiPayload {
  type: 'ENABLE_CAPI';
}

export interface PushPrepaidPayload {
  type: 'PUSH_PREPAID';
  discountPercent: 5 | 10;
}

export interface ShiftTierMixPayload {
  type: 'SHIFT_TIER_MIX';
  direction: 'TOWARD_METRO' | 'TOWARD_TIER_2_3';
}

// ─── Simulation Input/Output ─────────────────────────────────────────────────

export interface SimulationInput {
  config: CampaignConfigSnapshot;
  priorSnapshot: DaySnapshot;
  decision: DecisionInput;
  activeEvents: ActiveEvent[];
  currentDay: number;
  cumulativeSpend: number;
  decisions: Array<{ dayNumber: number; type: DecisionType; payload: DecisionPayload }>;
  /** Campaign seed. All randomness is keyed by (seed, stream, day). */
  seed: string;
}

export interface SimulationOutput {
  /** Persisted day snapshot. `hiddenState` is the BASE state, without event modifiers. */
  snapshot: DaySnapshot;
  /** State the day's metrics were computed from: base state plus active event modifiers. Not persisted. */
  effectiveState: HiddenState;
  /** The model's expected rates before random variation. Not persisted. */
  modelled: { medianCpm: number; ctrPercent: number; conversionRatePercent: number };
  newEvents: EventOccurrence[];
  /** Events still active on the next day. */
  nextActiveEvents: ActiveEvent[];
  ruleEffects: RuleEffectOutput[];
  campaignCompleted: boolean;
}

export interface EventOccurrence {
  eventKey: string;
  triggerType: EventTriggerType;
  visibleHeadline: string;
  stateDelta: Partial<Record<keyof HiddenState, number>>;
  durationDays: number;
}

export interface RuleEffectOutput {
  code: string;
  category: 'DELIVERY' | 'ENGAGEMENT' | 'CONVERSION' | 'LEARNING' | 'EVENT' | 'DECISION' | 'FATIGUE';
  magnitude?: number;
  explanation: string;
  metadata: Record<string, unknown>;
}

// ─── Scoring ─────────────────────────────────────────────────────────────────

export interface ScoreComponent {
  key: 'DELIVERED_PROFIT' | 'PROFITABILITY' | 'ACQUISITION_EFFICIENCY' | 'BUDGET_STEWARDSHIP' | 'DIAGNOSTIC_DECISIONS' | 'LEARNING_DISCIPLINE';
  label: string;
  points: number;
  max: number;
  detail: string;
}

export interface ScoreBreakdown {
  /** What the run is judged on: delivered-order profit (India D2C briefs) or platform ROAS (legacy). */
  basis: 'DELIVERED_PROFIT' | 'PLATFORM_ROAS';
  components: ScoreComponent[];
  rawScore: number;
  difficultyMultiplier: number;
  finalScore: number;
  grade: Grade;
}

export interface DecisionEvaluation {
  dayNumber: number;
  type: DecisionType;
  quality: DecisionQuality;
  targetMetricBefore: number;
  targetMetricAfter: number;
  changePercent: number;
  explanation: string;
}

export interface MaterialEffect {
  title: string;
  description: string;
  impact: 'positive' | 'negative' | 'neutral';
  magnitude: string;
}

export interface DecisionReview {
  dayNumber: number;
  action: string;
  observedPattern: string;
  result: string;
  quality: string;
  roasChange: number;
}

export interface HiddenFactorReveal {
  name: string;
  initialValue: number;
  finalValue: number;
  impact: string;
}

export interface IndustryPreset {
  industry: LegacyIndustry;
  label: string;
  baseCpm: number;
  baseCtrPercent: number;
  baseConversionRatePercent: number;
  averageOrderValue: number;
  defaultAudienceSize: number;
  targetCpa: number;
  targetRoas: number;
}
