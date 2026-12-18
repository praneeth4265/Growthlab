// ─── Diagnosis cases: types ──────────────────────────────────────────────────

import type { CampaignConfigSnapshot, DaySnapshot, DecisionInput } from '../simulation/types';

/** The five interview skills the skill map tracks. */
export type SkillKey = 'METRIC_DIAGNOSIS' | 'BREAK_EVEN' | 'BUDGET_LEARNING' | 'CREATIVE_FATIGUE' | 'TRACKING';

export const SKILL_LABELS: Record<SkillKey, string> = {
  METRIC_DIAGNOSIS: 'Metric maths & diagnosis',
  BREAK_EVEN: 'Break-even & COD/RTO',
  BUDGET_LEARNING: 'Budget & learning phase',
  CREATIVE_FATIGUE: 'Creative testing & fatigue',
  TRACKING: 'Tracking & attribution',
};

/** Evidence views a learner can unlock. Every value is computed from the case's simulated run. */
export type EvidenceView =
  | 'PLATFORM_DAILY'
  | 'STORE_VS_PLATFORM'
  | 'UNIT_ECONOMICS'
  | 'LEARNING_STATUS'
  | 'REACH_FREQUENCY'
  | 'CREATIVE_DETAILS'
  | 'CHANGE_LOG'
  | 'MARKET_NEWS'
  | 'COD_RETURNS';

export type EvidenceRole = 'KEY' | 'NEUTRAL' | 'DISTRACTOR';

export interface EvidenceCardDefinition {
  id: string;
  view: EvidenceView;
  title: string;
  /** "Time" it costs to pull this report, in minutes. */
  costMinutes: number;
}

export interface CaseOption {
  id: string;
  text: string;
}

export interface RootCauseOption extends CaseOption {
  correct: boolean;
  /** Shown after submitting: why this is or is not the cause. */
  why: string;
  /** For correct causes: evidence cards that support it (used for the linking score). */
  supportedBy?: string[];
}

export interface ActionOption extends CaseOption {
  rating: 'BEST' | 'ACCEPTABLE' | 'HARMFUL';
  why: string;
}

/** A case's simulated run: config, scripted decisions and the resulting days. */
export interface CaseRun {
  config: CampaignConfigSnapshot;
  snapshots: DaySnapshot[];
  decisions: Array<{ dayNumber: number; decision: DecisionInput }>;
}

export interface CaseDefinition {
  slug: string;
  code: string; // C1..C10
  title: string;
  skill: SkillKey;
  difficulty: 'EASY' | 'MEDIUM' | 'HARD';
  /** Fixed seed: everyone sees the same data, so attempts are comparable. */
  seed: string;
  /** Build the run: config and scripted decisions (keyed by the day they are made). */
  setup: () => { config: CampaignConfigSnapshot; days: number; script: Record<number, DecisionInput> };
  /** The situation, written from the run's numbers. */
  prompt: (run: CaseRun) => string;
  /** Role of each evidence card in this case. Cards not listed are NEUTRAL. */
  roles: Partial<Record<string, EvidenceRole>>;
  rootCauses: RootCauseOption[];
  actions: ActionOption[];
  /** What really happened, revealed after submitting. */
  reveal: (run: CaseRun) => string;
  /** Checks that the simulated data really shows the hidden cause. Return failures; empty = OK. */
  validate: (run: CaseRun) => string[];
}

/** What a learner submits. */
export interface CaseAnswer {
  unlocked: string[];
  rootCauses: string[];
  /** For each chosen root cause, the evidence cards cited for it. */
  links: Record<string, string[]>;
  action: string;
  justification: string;
}

export interface CaseScore {
  evidence: number;   // /15
  diagnosis: number;  // /40
  action: number;     // /30
  linking: number;    // /15
  total: number;      // /100, capped at 50 if the action was harmful
  cappedByHarmfulAction: boolean;
  details: string[];
}
