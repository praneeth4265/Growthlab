// ─── India D2C brief catalogue ───────────────────────────────────────────────
// 3 categories × 4 situations = 12 briefs, generated from data so every target
// comes from the break-even engine. All brands are fictional. Every number is
// modelled; sources and grades are in reports/Asli ROAS Lab elite plan.md §4.
//
// Calibration: category profiles hold OBSERVED benchmarks (what a dashboard
// would show at default settings). Base metrics are back-calculated through
// the engine's own multipliers so a default, out-of-learning campaign shows
// those observed values.

import type {
  CampaignConfigSnapshot,
  D2cCategory,
  D2cConfig,
  Difficulty,
  EventDefinition,
  HiddenState,
  TierMix,
} from '../simulation/types';
import { ALL_DECISION_TYPES } from '../simulation/constants';
import {
  calcAudienceClickMultiplier,
  calcAudienceConversionMultiplier,
  calcBrandClickMultiplier,
  calcBrandConversionMultiplier,
  calcCompetitionMultiplier,
  calcCreativeMultiplier,
  calcCreativeQualifiedClickMultiplier,
  calcFatigueCtrMultiplier,
  calcLandingMultiplier,
  calcOfferClickMultiplier,
  calcOfferConversionMultiplier,
  calcSeasonalityConversionMultiplier,
  calcSeasonalityCpmMultiplier,
  calcSeasonalityCtrMultiplier,
} from '../simulation/metrics';
import {
  festiveCpmSpikeEvent,
  startingBreakEven,
  tier3RtoSurgeEvent,
  tierRtoMultiplier,
} from '../simulation/d2c';
import { startLearning } from '../simulation/learning';

export type Situation = 'LAUNCH' | 'SCALE' | 'FESTIVE' | 'PROFIT_FIX';

export const SITUATIONS: readonly Situation[] = ['LAUNCH', 'SCALE', 'FESTIVE', 'PROFIT_FIX'];
export const CATEGORIES: readonly D2cCategory[] = ['FASHION', 'BEAUTY', 'NUTRACEUTICALS'];

/** Default city-tier mix of traffic. ESTIMATE. */
export const DEFAULT_TIER_MIX: TierMix = { METRO: 0.3, TIER_1: 0.3, TIER_2: 0.25, TIER_3: 0.15 };
/** Mix skewed to smaller towns, for the profit-fix briefs. ESTIMATE. */
const SMALL_TOWN_MIX: TierMix = { METRO: 0.15, TIER_1: 0.2, TIER_2: 0.35, TIER_3: 0.3 };

/** Blended COD RTO 0.22 and prepaid 0.03 at the default mix (research §4: ClickPost/Meesho, corrected defaults). */
const DEFAULT_BLENDED_COD_RTO = 0.22;
const DEFAULT_BLENDED_PREPAID_RTO = 0.03;

const DAILY_BUDGET = 10_000;
const DURATION_DAYS = 14;

interface CategoryProfile {
  brand: string;
  product: string;
  /** Price per order, GST-inclusive (₹). */
  price: number;
  economics: D2cConfig['economics'];
  codShare: number;
  observed: { cpm: number; ctrPercent: number; cvrPercent: number };
  audienceSize: number;
  /** Where each figure comes from, for the sources page. */
  sources: string[];
}

/**
 * Category profiles. Shared assumptions: gateway 2% + 18% GST on the fee
 * (Razorpay standard pricing [A]); courier COD fee ₹35 (≈ max(₹35, 1.5%) at
 * these prices [C]); incremental cost per RTO ≈ ₹180 = packaging + written-off
 * stock + reverse shipping (research §4, corrected from ₹350 [C]); attribution
 * 0.8 before the Conversions API (ESTIMATE).
 */
export const CATEGORY_PROFILES: Record<D2cCategory, CategoryProfile> = {
  FASHION: {
    brand: 'Saanjh Threads',
    product: 'cotton kurta sets',
    price: 1299,
    economics: {
      gstRate: 0.05, // apparel ≤ ₹2,500 per piece under GST 2.0 [A, verify CBIC text]
      cogs: 390, // ESTIMATE: ~30% of price
      packaging: 30,
      forwardShipping: 60, // 0.5 kg; Delhivery surface ₹32–110 by zone [A] → ESTIMATE
      reverseShipping: 80,
      codFee: 35,
      rtoWriteOffShare: 0.2,
      gatewayFeeRate: 0.02,
      gstOnGatewayFee: true,
      prepaidSurchargeRate: 0,
    },
    codShare: 0.4, // D2C fashion festive 2026 ≈ 39% COD (ClickPost) [C]
    observed: { cpm: 130, ctrPercent: 1.3, cvrPercent: 1.8 }, // CPM ₹130 inside the LOW-CONFIDENCE ₹60–300 range (seed ₹150); CTR 1.0–1.5% India agencies [C]; fashion CVR 1.8% (ClickPost) [C]
    audienceSize: 3_000_000,
    sources: ['GST 2.0 slabs', 'ClickPost COD share by category', 'ClickPost category CVR', 'India CPM/CTR agency ranges'],
  },
  BEAUTY: {
    brand: 'Neel Kesar Botanicals',
    product: 'face serums',
    price: 799,
    economics: {
      gstRate: 0.18, // make-up and skincare 18% under GST 2.0 [A, verify]
      cogs: 160, // ESTIMATE: ~20% of price
      packaging: 25,
      forwardShipping: 55,
      reverseShipping: 75,
      codFee: 35,
      rtoWriteOffShare: 0.3, // ESTIMATE: returned cosmetics are harder to resell
      gatewayFeeRate: 0.02,
      gstOnGatewayFee: true,
      prepaidSurchargeRate: 0,
    },
    codShare: 0.52, // cosmetics festive 2026 ≈ 52% COD (ClickPost) [C]
    observed: { cpm: 130, ctrPercent: 1.3, cvrPercent: 2.9 }, // beauty CVR 2.9% (ClickPost) [C]
    audienceSize: 2_500_000,
    sources: ['GST 2.0 slabs', 'ClickPost COD share by category', 'ClickPost category CVR', 'India CPM/CTR agency ranges'],
  },
  NUTRACEUTICALS: {
    brand: 'Dhanya Daily',
    product: 'plant-protein and gut-health powders',
    price: 999, // nutrition & wellness prepaid AOV ₹936 (ClickPost festive 2026) [C]
    economics: {
      gstRate: 0.05, // nutraceuticals cut to 5% (trade press, ministerial statement) [B, verify classification]
      cogs: 280, // ESTIMATE
      packaging: 30,
      forwardShipping: 60,
      reverseShipping: 80,
      codFee: 35,
      rtoWriteOffShare: 0.25, // ESTIMATE
      gatewayFeeRate: 0.02,
      gstOnGatewayFee: true,
      prepaidSurchargeRate: 0,
    },
    codShare: 0.48, // ESTIMATE: D2C festive 2026 average ≈ 48% COD (ClickPost) [C]
    observed: { cpm: 130, ctrPercent: 1.2, cvrPercent: 2.3 }, // CVR ESTIMATE inside the 1–3% range: no India nutraceutical figure found
    audienceSize: 2_000_000,
    sources: ['GST 2.0 slabs', 'ClickPost festive AOV', 'India CPM/CTR agency ranges'],
  },
};

interface SituationProfile {
  label: string;
  difficulty: Difficulty;
  title: (p: CategoryProfile) => string;
  summary: (p: CategoryProfile) => string;
  learningOutcome: string;
  /** Overrides on the starting state. */
  state: (p: CategoryProfile) => Partial<HiddenState>;
  codShare: (p: CategoryProfile) => number;
  tierMix: TierMix;
  events: EventDefinition[];
}

const SITUATION_PROFILES: Record<Situation, SituationProfile> = {
  LAUNCH: {
    label: 'Launch',
    difficulty: 'EASY',
    title: p => `${p.brand}: first two weeks of ads`,
    summary: p => `${p.brand} (a fictional brand) sells ${p.product} online and is starting paid social from zero. Exit the learning phase and find out whether each delivered order makes money.`,
    learningOutcome: 'Learning phase, true vs naive break-even ROAS, reading a fresh account.',
    state: () => ({ learningDays: 0, learning: startLearning() }),
    codShare: p => p.codShare,
    tierMix: DEFAULT_TIER_MIX,
    events: [],
  },
  SCALE: {
    label: 'Scale',
    difficulty: 'MEDIUM',
    title: p => `${p.brand}: the founder wants to double spend`,
    summary: p => `${p.brand} (a fictional brand) has run the same ${p.product} ads for weeks. The founder wants more orders this fortnight without losing money on them.`,
    learningOutcome: 'Budget scaling, learning resets, audience saturation and creative fatigue.',
    state: p => ({
      learningDays: 7,
      learning: { phase: 'ACTIVE', eventWindow: [], daysInPhase: 21 },
      creativeAgeDays: 18,
      creativeFatigue: 35,
      cumulativeReach: Math.round(p.audienceSize * 0.3),
      cumulativeImpressions: Math.round(p.audienceSize * 0.3 * 2.4),
    }),
    codShare: p => p.codShare,
    tierMix: DEFAULT_TIER_MIX,
    events: [],
  },
  FESTIVE: {
    label: 'Festive',
    difficulty: 'HARD',
    title: p => `${p.brand}: Diwali fortnight`,
    summary: p => `${p.brand} (a fictional brand) runs ${p.product} ads into Diwali. Auction prices will move and deliveries get harder. Protect delivered profit, not just platform ROAS.`,
    learningOutcome: 'Festive CPM spikes, budget pacing, RTO surges in smaller towns.',
    state: () => ({ learningDays: 7, learning: { phase: 'ACTIVE', eventWindow: [], daysInPhase: 14 } }),
    codShare: p => p.codShare,
    tierMix: DEFAULT_TIER_MIX,
    events: [festiveCpmSpikeEvent(5, 5, 35), tier3RtoSurgeEvent(8, 4, 60)],
  },
  PROFIT_FIX: {
    label: 'Profit fix',
    difficulty: 'MEDIUM',
    title: p => `${p.brand}: good ROAS, no profit`,
    summary: p => `${p.brand} (a fictional brand) sells mostly cash on delivery to smaller towns. The ads dashboard looks healthy, but the bank balance does not. Find out why and fix it.`,
    learningOutcome: 'COD and RTO economics, prepaid nudges, city-tier mix, attribution.',
    state: () => ({ learningDays: 7, learning: { phase: 'ACTIVE', eventWindow: [], daysInPhase: 14 } }),
    codShare: () => 0.68,
    tierMix: SMALL_TOWN_MIX,
    events: [],
  },
};

/** Starting hidden state shared by all briefs before situation overrides. */
function baseState(p: CategoryProfile): HiddenState {
  return {
    creativeQuality: 65,
    creativeFatigue: 5,
    audienceFit: 70,
    audienceSize: p.audienceSize,
    competitionPressure: 45,
    seasonalityIndex: 100,
    landingPageQuality: 65,
    offerStrength: 60,
    brandAwareness: 40,
    learningDays: 3,
    creativeAgeDays: 1,
    cumulativeReach: 0,
    cumulativeImpressions: 0,
    dailyBudget: DAILY_BUDGET,
    averageOrderValue: p.price,
  };
}

/**
 * Back-calculate base metrics so that a default, out-of-learning campaign
 * shows the category's observed CPM, CTR and CVR.
 */
export function calibrateBaseMetrics(
  observed: CategoryProfile['observed'],
  s: HiddenState,
): CampaignConfigSnapshot['baseMetrics'] {
  const cpmFactor = calcCompetitionMultiplier(s.competitionPressure) * calcSeasonalityCpmMultiplier(s.seasonalityIndex);
  const ctrFactor = calcCreativeMultiplier(s.creativeQuality)
    * calcAudienceClickMultiplier(s.audienceFit)
    * calcOfferClickMultiplier(s.offerStrength)
    * calcBrandClickMultiplier(s.brandAwareness)
    * calcFatigueCtrMultiplier(s.creativeFatigue)
    * calcSeasonalityCtrMultiplier(s.seasonalityIndex);
  const cvrFactor = calcLandingMultiplier(s.landingPageQuality)
    * calcAudienceConversionMultiplier(s.audienceFit)
    * calcOfferConversionMultiplier(s.offerStrength)
    * calcBrandConversionMultiplier(s.brandAwareness)
    * calcSeasonalityConversionMultiplier(s.seasonalityIndex)
    * calcCreativeQualifiedClickMultiplier(s.creativeQuality);
  return {
    baseCpm: round2(observed.cpm / cpmFactor),
    baseCtrPercent: round4(observed.ctrPercent / ctrFactor),
    baseConversionRatePercent: round4(observed.cvrPercent / cvrFactor),
  };
}

export interface BriefDefinition {
  slug: string;
  title: string;
  summary: string;
  learningOutcome: string;
  category: D2cCategory;
  situation: Situation;
  situationLabel: string;
  brand: string;
  difficulty: Difficulty;
  config: CampaignConfigSnapshot;
}

/** Build one brief. Targets come from the break-even engine at the starting order mix. */
export function buildBrief(category: D2cCategory, situation: Situation): BriefDefinition {
  const p = CATEGORY_PROFILES[category];
  const sit = SITUATION_PROFILES[situation];
  const defaultMult = tierRtoMultiplier(DEFAULT_TIER_MIX);

  const d2c: D2cConfig = {
    category,
    economics: { ...p.economics },
    codShare: sit.codShare(p),
    // Metro-level rates chosen so the DEFAULT mix gives blended COD RTO 0.22 and prepaid 0.03.
    metroCodRtoRate: round4(DEFAULT_BLENDED_COD_RTO / defaultMult),
    metroPrepaidRtoRate: round4(DEFAULT_BLENDED_PREPAID_RTO / defaultMult),
    tierMix: { ...sit.tierMix },
    attributionFactor: 0.8,
  };

  const calibrationState = baseState(p);
  const initialHiddenState: HiddenState = { ...calibrationState, ...sit.state(p) };
  const slug = `${category.toLowerCase()}-${situation.toLowerCase().replace('_', '-')}`;
  const title = sit.title(p);

  const config: CampaignConfigSnapshot = {
    engineVersion: '1.0.0',
    currency: 'INR',
    scenarioTitle: title,
    scenarioSlug: slug,
    industry: category,
    difficulty: sit.difficulty,
    durationDays: DURATION_DAYS,
    totalBudget: DAILY_BUDGET * DURATION_DAYS,
    baselineDailyBudget: DAILY_BUDGET,
    targets: { targetCpa: 0, targetRoas: 0, targetBudgetUtilisation: 0.9 },
    baseMetrics: calibrateBaseMetrics(p.observed, calibrationState),
    initialHiddenState,
    allowedActions: [...ALL_DECISION_TYPES],
    selectedEventVariantId: 'default',
    eventDefinitions: sit.events.map(e => ({ ...e })),
    d2c,
  };

  const be = startingBreakEven(config)!;
  config.targets = {
    targetCpa: Math.round(be.contributionPerOrder),
    targetRoas: be.trueBreakEvenRoas !== null ? round2(be.trueBreakEvenRoas) : 99,
    targetBudgetUtilisation: 0.9,
  };

  return {
    slug,
    title,
    summary: sit.summary(p),
    learningOutcome: sit.learningOutcome,
    category,
    situation,
    situationLabel: sit.label,
    brand: p.brand,
    difficulty: sit.difficulty,
    config,
  };
}

/** All 12 briefs. The 7-day demo uses fashion-launch. */
export const BRIEFS: BriefDefinition[] = CATEGORIES.flatMap(c => SITUATIONS.map(s => buildBrief(c, s)));

export const DEMO_BRIEF_SLUG = 'fashion-launch';

function round2(n: number): number {
  return Math.round(n * 100) / 100;
}
function round4(n: number): number {
  return Math.round(n * 10000) / 10000;
}
