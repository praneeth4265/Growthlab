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
  | 'START_AB_TEST'
  | 'APPLY_AB_TEST_WINNER'
  | 'PAUSE';

export type AllowedAction = DecisionType;

export type ExperimentStatus = 'RUNNING' | 'COMPLETE' | 'INCONCLUSIVE' | 'APPLIED';

export type EventTriggerType = 'SCHEDULED' | 'CONDITIONAL';

export type Difficulty = 'EASY' | 'MEDIUM' | 'HARD' | 'EXPERT';

export type Industry = 'FASHION' | 'SKINCARE' | 'EDTECH' | 'FITNESS' | 'RESTAURANT';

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
  | StartAbTestPayload
  | ApplyAbTestWinnerPayload
  | PausePayload;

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

export interface StartAbTestPayload {
  type: 'START_AB_TEST';
  variantUplift: 'MODERATE' | 'STRONG';
}

export interface ApplyAbTestWinnerPayload {
  type: 'APPLY_AB_TEST_WINNER';
  winner: 'CONTROL' | 'VARIANT';
}

export interface PausePayload {
  type: 'PAUSE';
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
  activeExperiment?: ActiveExperimentState;
}

export interface ActiveExperimentState {
  id: string;
  startedDay: number;
  activeDaysElapsed: number;
  controlCreativeQuality: number;
  variantCreativeQuality: number;
  controlResults: ExperimentArmTotals;
  variantResults: ExperimentArmTotals;
}

export interface ExperimentArmTotals {
  spend: number;
  impressions: number;
  clicks: number;
  purchases: number;
  revenue: number;
}

export interface SimulationOutput {
  snapshot: DaySnapshot;
  newEvents: EventOccurrence[];
  ruleEffects: RuleEffectOutput[];
  experimentDayResult?: ExperimentDayResultOutput;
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

export interface ExperimentDayResultOutput {
  experimentId: string;
  dayNumber: number;
  controlArm: ExperimentArmTotals;
  variantArm: ExperimentArmTotals;
  completed: boolean;
  result?: ExperimentResult;
}

export interface ExperimentResult {
  winner: 'CONTROL' | 'VARIANT' | 'INCONCLUSIVE';
  controlRoas: number;
  variantRoas: number;
  controlPurchases: number;
  variantPurchases: number;
}

// ─── Scoring ─────────────────────────────────────────────────────────────────

export interface ScoreBreakdown {
  profitability: { points: number; max: 300; detail: string };
  acquisitionEfficiency: { points: number; max: 220; detail: string };
  budgetStewardship: { points: number; max: 120; detail: string };
  diagnosticDecisions: { points: number; max: 220; detail: string };
  experimentDiscipline: { points: number; max: 80; detail: string };
  learningDiscipline: { points: number; max: 60; detail: string };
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
  industry: Industry;
  label: string;
  baseCpm: number;
  baseCtrPercent: number;
  baseConversionRatePercent: number;
  averageOrderValue: number;
  defaultAudienceSize: number;
  targetCpa: number;
  targetRoas: number;
}
