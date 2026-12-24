import type { Campaign, CampaignDay } from '@prisma/client';
import { prisma } from './db';
import { ServiceError, isUniqueConstraintError } from './http-errors';
import { simulateDay, createDayZeroSnapshot } from '../domain/simulation/engine';
import { calculateScore, evaluateAllDecisions } from '../domain/simulation/scoring';
import { generateDebrief } from '../domain/simulation/explanations';
import { generateRunDebrief } from '../domain/simulation/debrief';
import { validateDecision } from '../domain/simulation/decisions';
import { activeEventsForDay } from '../domain/simulation/events';
import { ALLOWED_FROM, STATUS_AFTER, canTransition, canReplay } from '../domain/simulation/lifecycle';
import { INDUSTRY_PRESETS, ALL_DECISION_TYPES, CORE_DECISION_TYPES } from '../domain/simulation/constants';
import { generateSimulationSeed } from '../lib/utils';
import { toCampaignSummary, toPublicConfig, type CampaignSummary } from './campaign-dto';
import { countCalls, type Guess } from '../domain/retention/calls';
import { recordServerEvent } from './tracking';
import { scoreBand } from '../lib/tracking/events';
import type {
  CampaignConfigSnapshot,
  CampaignStatus,
  DaySnapshot,
  D2cDayResult,
  DecisionInput,
  DecisionPayload,
  DecisionType,
  HiddenState,
  LegacyIndustry,
  Difficulty,
  RuleEffectOutput,
  SimulationOutput,
} from '../domain/simulation/types';
import type { Prisma } from '@prisma/client';

// ─── Mapping helpers ─────────────────────────────────────────────────────────

function parseConfig(campaign: Campaign): CampaignConfigSnapshot {
  return JSON.parse(campaign.configSnapshot) as CampaignConfigSnapshot;
}

function toDaySnapshot(d: CampaignDay): DaySnapshot {
  return {
    dayNumber: d.dayNumber,
    spend: d.spend,
    impressions: d.impressions,
    reach: d.reach,
    clicks: d.clicks,
    purchases: d.purchases,
    revenue: d.revenue,
    cpm: d.cpm,
    ctrPercent: d.ctrPercent,
    cpc: d.cpc,
    conversionRatePercent: d.conversionRatePercent,
    cpa: d.cpa,
    roas: d.roas,
    frequency: d.frequency,
    hiddenState: JSON.parse(d.hiddenState) as HiddenState,
    ...(d.d2c ? { d2c: JSON.parse(d.d2c) as D2cDayResult } : {}),
  };
}

function toDecisionRecord(d: { dayNumber: number; type: string; payload: string }) {
  return {
    dayNumber: d.dayNumber,
    type: d.type as DecisionType,
    payload: JSON.parse(d.payload) as DecisionPayload,
  };
}

/** Persist one simulated day: snapshot, rule effects and new events. */
async function persistDay(
  tx: Prisma.TransactionClient,
  campaignId: string,
  dayNumber: number,
  output: SimulationOutput,
) {
  const s = output.snapshot;
  const dayRecord = await tx.campaignDay.create({
    data: {
      campaignId,
      dayNumber,
      spend: s.spend,
      impressions: s.impressions,
      reach: s.reach,
      clicks: s.clicks,
      purchases: s.purchases,
      revenue: s.revenue,
      cpm: s.cpm,
      ctrPercent: s.ctrPercent,
      cpc: s.cpc,
      conversionRatePercent: s.conversionRatePercent,
      cpa: s.cpa,
      roas: s.roas,
      frequency: s.frequency,
      hiddenState: JSON.stringify(s.hiddenState),
      d2c: s.d2c ? JSON.stringify(s.d2c) : null,
    },
  });

  if (output.ruleEffects.length > 0) {
    await tx.ruleEffect.createMany({
      data: output.ruleEffects.map(effect => ({
        campaignDayId: dayRecord.id,
        code: effect.code,
        category: effect.category,
        magnitude: effect.magnitude,
        explanation: effect.explanation,
        metadata: JSON.stringify(effect.metadata),
      })),
    });
  }

  if (output.newEvents.length > 0) {
    await tx.eventOccurrence.createMany({
      data: output.newEvents.map(ev => ({
        campaignId,
        dayNumber,
        eventKey: ev.eventKey,
        triggerType: ev.triggerType,
        visibleHeadline: ev.visibleHeadline,
        stateDelta: JSON.stringify(ev.stateDelta),
        durationDays: ev.durationDays,
      })),
    });
  }
}

function invalidTransition(status: string, action: string): ServiceError {
  return new ServiceError(
    'INVALID_STATUS_TRANSITION',
    409,
    `Cannot ${action.toLowerCase()} a campaign that is ${status.toLowerCase()}.`,
  );
}

// ─── Create (FR-04) ──────────────────────────────────────────────────────────

export async function createCampaign(
  userId: string,
  params: {
    scenarioSlug?: string;
    title: string;
    industry: LegacyIndustry;
    durationDays: number;
    totalBudget: number;
    audienceSize?: 'SMALL' | 'MEDIUM' | 'LARGE';
    landingPageQuality?: 'BASIC' | 'GOOD' | 'EXCELLENT';
    offerStrength?: 'WEAK' | 'STANDARD' | 'STRONG';
    difficulty?: Difficulty;
  },
): Promise<CampaignSummary> {
  let scenarioVersionId: string | undefined;
  let configSnapshot: CampaignConfigSnapshot;

  if (params.scenarioSlug) {
    const scenario = await prisma.scenario.findUnique({
      where: { slug: params.scenarioSlug },
      include: {
        versions: {
          where: { publishedAt: { not: null } },
          orderBy: { version: 'desc' },
          take: 1,
        },
      },
    });

    if (!scenario || scenario.status !== 'PUBLISHED' || scenario.versions.length === 0) {
      throw new ServiceError('SCENARIO_NOT_FOUND', 404, 'Scenario not found');
    }

    const v = scenario.versions[0];
    scenarioVersionId = v.id;
    configSnapshot = JSON.parse(v.config) as CampaignConfigSnapshot;
    configSnapshot.scenarioTitle = v.title;
    configSnapshot.scenarioSlug = scenario.slug;
  } else {
    const preset = INDUSTRY_PRESETS[params.industry];
    const diff = params.difficulty || 'MEDIUM';

    const audienceMult = params.audienceSize === 'SMALL' ? 0.5 : params.audienceSize === 'LARGE' ? 1.8 : 1.0;
    const landingScore = params.landingPageQuality === 'BASIC' ? 40 : params.landingPageQuality === 'EXCELLENT' ? 85 : 65;
    const offerScore = params.offerStrength === 'WEAK' ? 35 : params.offerStrength === 'STRONG' ? 82 : 60;

    const baselineDailyBudget = Math.round(params.totalBudget / params.durationDays);

    configSnapshot = {
      engineVersion: '1.0.0',
      currency: 'INR',
      scenarioTitle: params.title,
      industry: params.industry,
      difficulty: diff,
      durationDays: params.durationDays,
      totalBudget: params.totalBudget,
      baselineDailyBudget,
      targets: {
        targetCpa: preset.targetCpa,
        targetRoas: preset.targetRoas,
        targetBudgetUtilisation: 0.90,
      },
      baseMetrics: {
        baseCpm: preset.baseCpm,
        baseCtrPercent: preset.baseCtrPercent,
        baseConversionRatePercent: preset.baseConversionRatePercent,
      },
      initialHiddenState: {
        creativeQuality: 65,
        creativeFatigue: 5,
        audienceFit: 70,
        audienceSize: Math.round(preset.defaultAudienceSize * audienceMult),
        competitionPressure: 45,
        seasonalityIndex: 100,
        landingPageQuality: landingScore,
        offerStrength: offerScore,
        brandAwareness: 40,
        learningDays: 3,
        creativeAgeDays: 1,
        cumulativeReach: 0,
        cumulativeImpressions: 0,
        dailyBudget: baselineDailyBudget,
        averageOrderValue: preset.averageOrderValue,
      },
      allowedActions: [...CORE_DECISION_TYPES],
      selectedEventVariantId: 'default',
      eventDefinitions: [],
    };
  }

  // Drop actions this engine no longer supports (e.g. old A/B test entries in seeded configs).
  configSnapshot.allowedActions = configSnapshot.allowedActions.filter(a => ALL_DECISION_TYPES.includes(a));

  const campaign = await prisma.campaign.create({
    data: {
      userId,
      scenarioVersionId,
      title: params.title,
      status: 'DRAFT',
      currentDay: 0,
      totalDays: configSnapshot.durationDays,
      simulationSeed: generateSimulationSeed(),
      engineVersion: '1.0.0',
      configSnapshot: JSON.stringify(configSnapshot),
    },
  });

  return toCampaignSummary(campaign);
}

// ─── Launch (FR-06: Day 1 exactly once) ──────────────────────────────────────

export async function launchCampaign(campaignId: string): Promise<CampaignSummary> {
  const campaign = await prisma.campaign.findUnique({ where: { id: campaignId } });
  if (!campaign) throw new Error('NOT_FOUND');

  // Already launched: launching again is a no-op (idempotent).
  if (campaign.status !== 'DRAFT') {
    if (campaign.currentDay >= 1 && (campaign.status === 'ACTIVE' || campaign.status === 'PAUSED')) {
      return toCampaignSummary(campaign);
    }
    throw invalidTransition(campaign.status, 'launch');
  }

  const config = parseConfig(campaign);
  const output = simulateDay({
    config,
    priorSnapshot: createDayZeroSnapshot(config),
    decision: { type: 'DO_NOTHING', payload: { type: 'DO_NOTHING' } },
    activeEvents: [],
    currentDay: 1,
    cumulativeSpend: 0,
    decisions: [],
    seed: campaign.simulationSeed,
  });

  try {
    const updated = await prisma.$transaction(async (tx) => {
      // Claim the DRAFT -> ACTIVE transition first, so a concurrent launch cannot create a second Day 1.
      const claimed = await tx.campaign.updateMany({
        where: { id: campaignId, status: { in: [...ALLOWED_FROM.LAUNCH] } },
        data: { status: STATUS_AFTER.LAUNCH, currentDay: 1, startedAt: new Date() },
      });
      if (claimed.count === 0) throw new ServiceError('LAUNCH_CONFLICT', 409, 'Campaign was launched by another request.');

      await persistDay(tx, campaignId, 1, output);
      await recordServerEvent(tx, 'run_started', campaign.userId, { sim_id: campaignId, scenario_id: config.scenarioSlug ?? 'custom' });
      return tx.campaign.findUniqueOrThrow({ where: { id: campaignId } });
    });
    return toCampaignSummary(updated);
  } catch (error) {
    if (error instanceof ServiceError || isUniqueConstraintError(error)) {
      const current = await prisma.campaign.findUniqueOrThrow({ where: { id: campaignId } });
      if (current.currentDay >= 1) return toCampaignSummary(current);
    }
    throw error;
  }
}

// ─── Advance (FR-07: one decision and one next-day snapshot) ─────────────────

export async function advanceCampaign(
  campaignId: string,
  expectedCurrentDay: number,
  decisionInput: DecisionInput,
  idempotencyKey: string,
  guess?: Guess,
): Promise<CampaignSummary> {
  // Idempotent replay: the same key returns the current state of the same campaign.
  const existingDecision = await prisma.decision.findUnique({ where: { idempotencyKey } });
  if (existingDecision) {
    if (existingDecision.campaignId !== campaignId) {
      throw new ServiceError('IDEMPOTENCY_KEY_CONFLICT', 409, 'This idempotency key was already used for another campaign.');
    }
    const current = await prisma.campaign.findUniqueOrThrow({ where: { id: campaignId } });
    return toCampaignSummary(current);
  }

  const campaign = await prisma.campaign.findUnique({
    where: { id: campaignId },
    include: {
      days: { orderBy: { dayNumber: 'asc' } },
      decisions: { orderBy: { dayNumber: 'asc' } },
      events: true,
    },
  });

  if (!campaign) throw new Error('NOT_FOUND');
  if (!canTransition(campaign.status, 'ADVANCE')) throw invalidTransition(campaign.status, 'advance');
  if (campaign.currentDay !== expectedCurrentDay) {
    throw new ServiceError('DAY_MISMATCH', 409, 'Day mismatch — campaign state has advanced');
  }
  if (campaign.currentDay >= campaign.totalDays) {
    throw new ServiceError('CAMPAIGN_ALREADY_COMPLETED', 409, 'Campaign has already reached its final day.');
  }

  const config = parseConfig(campaign);
  const lastDayRecord = campaign.days[campaign.days.length - 1];
  if (!lastDayRecord) throw new ServiceError('NOT_LAUNCHED', 409, 'Campaign has not been launched.');
  const priorSnapshot = toDaySnapshot(lastDayRecord);
  const decisionHistory = campaign.decisions.map(toDecisionRecord);

  // Server-side validation: never trust the client (cooldowns, caps, allowed actions).
  const validation = validateDecision(
    decisionInput,
    campaign.currentDay,
    campaign.totalDays,
    priorSnapshot.hiddenState,
    decisionHistory,
    campaign.status as CampaignStatus,
    config.allowedActions,
  );
  if (!validation.valid) {
    throw new ServiceError('INVALID_DECISION', 422, validation.errors.join(' '), validation.errors);
  }

  const nextDayNumber = campaign.currentDay + 1;
  const cumulativeSpend = campaign.days.reduce((sum, d) => sum + d.spend, 0);
  const activeEvents = activeEventsForDay(
    campaign.events.map(e => ({
      dayNumber: e.dayNumber,
      eventKey: e.eventKey,
      durationDays: e.durationDays,
      stateDelta: JSON.parse(e.stateDelta) as Partial<Record<keyof HiddenState, number>>,
    })),
    config.eventDefinitions,
    nextDayNumber,
  );

  const output = simulateDay({
    config,
    priorSnapshot,
    decision: decisionInput,
    activeEvents,
    currentDay: nextDayNumber,
    cumulativeSpend,
    decisions: decisionHistory,
    seed: campaign.simulationSeed,
  });

  const isFinalDay = nextDayNumber >= campaign.totalDays;

  let finalScore: number | undefined;
  let finalGrade: string | undefined;
  if (isFinalDay) {
    const allSnapshots = [...campaign.days.map(toDaySnapshot), output.snapshot];
    const allDecisions = [...decisionHistory, { dayNumber: campaign.currentDay, type: decisionInput.type, payload: decisionInput.payload }];
    const scoreResult = calculateScore(config, allSnapshots, evaluateAllDecisions(allDecisions, allSnapshots));
    finalScore = scoreResult.finalScore;
    finalGrade = scoreResult.grade;
  }

  try {
    const updated = await prisma.$transaction(async (tx) => {
      // Optimistic lock: only one advance can move the campaign from this exact day.
      const claimed = await tx.campaign.updateMany({
        where: { id: campaignId, status: 'ACTIVE', currentDay: expectedCurrentDay },
        data: {
          currentDay: nextDayNumber,
          status: isFinalDay ? 'COMPLETED' : 'ACTIVE',
          completedAt: isFinalDay ? new Date() : undefined,
          finalScore: isFinalDay ? finalScore : undefined,
          finalGrade: isFinalDay ? finalGrade : undefined,
        },
      });
      if (claimed.count === 0) throw new ServiceError('DAY_MISMATCH', 409, 'Day mismatch — campaign state has advanced');

      await tx.decision.create({
        data: {
          campaignId,
          dayNumber: campaign.currentDay,
          type: decisionInput.type,
          payload: JSON.stringify(decisionInput.payload),
          guess,
          idempotencyKey,
        },
      });

      await persistDay(tx, campaignId, nextDayNumber, output);
      await recordServerEvent(tx, 'sim_day_completed', campaign.userId, { sim_id: campaignId, day_index: nextDayNumber });
      if (isFinalDay) {
        await recordServerEvent(tx, 'run_completed', campaign.userId, {
          sim_id: campaignId,
          success: (finalScore ?? 0) >= 70,
          score_band: scoreBand(finalScore ?? 0),
        });
      }
      return tx.campaign.findUniqueOrThrow({ where: { id: campaignId } });
    });
    return toCampaignSummary(updated);
  } catch (error) {
    if (isUniqueConstraintError(error)) {
      throw new ServiceError('DAY_MISMATCH', 409, 'Day mismatch — campaign state has advanced');
    }
    throw error;
  }
}

// ─── Replay (FR-09: a new campaign with the same config and seed) ────────────

/**
 * Start a fresh run of the same brief. The original campaign is untouched.
 * Same config snapshot and seed, so the starting conditions match exactly and
 * two players (or two attempts) can be compared fairly.
 */
export async function replayCampaign(campaignId: string): Promise<CampaignSummary> {
  const original = await prisma.campaign.findUnique({ where: { id: campaignId } });
  if (!original) throw new Error('NOT_FOUND');
  if (!canReplay(original.status)) {
    throw new ServiceError(
      'REPLAY_NOT_ALLOWED',
      409,
      'Finish or abandon this run before replaying it.',
    );
  }

  const config = parseConfig(original);
  config.allowedActions = config.allowedActions.filter(a => ALL_DECISION_TYPES.includes(a));

  const replay = await prisma.campaign.create({
    data: {
      userId: original.userId,
      scenarioVersionId: original.scenarioVersionId,
      title: original.title,
      status: 'DRAFT',
      currentDay: 0,
      totalDays: original.totalDays,
      simulationSeed: original.simulationSeed,
      engineVersion: original.engineVersion,
      configSnapshot: JSON.stringify(config),
    },
  });

  return toCampaignSummary(replay);
}

// ─── Pause / resume / abandon ────────────────────────────────────────────────

async function transition(
  campaignId: string,
  action: 'PAUSE' | 'RESUME' | 'ABANDON',
): Promise<CampaignSummary> {
  const result = await prisma.campaign.updateMany({
    where: { id: campaignId, status: { in: [...ALLOWED_FROM[action]] } },
    data: { status: STATUS_AFTER[action] },
  });

  const campaign = await prisma.campaign.findUnique({ where: { id: campaignId } });
  if (!campaign) throw new Error('NOT_FOUND');
  if (result.count === 0) throw invalidTransition(campaign.status, action);
  return toCampaignSummary(campaign);
}

export const pauseCampaign = (campaignId: string) => transition(campaignId, 'PAUSE');
export const resumeCampaign = (campaignId: string) => transition(campaignId, 'RESUME');
export const abandonCampaign = (campaignId: string) => transition(campaignId, 'ABANDON');

// ─── Read models ─────────────────────────────────────────────────────────────

/** A day as the learner may see it. */
function toVisibleDay(d: CampaignDay) {
  return {
    dayNumber: d.dayNumber,
    spend: d.spend,
    impressions: d.impressions,
    reach: d.reach,
    clicks: d.clicks,
    purchases: d.purchases,
    revenue: d.revenue,
    cpm: d.cpm,
    ctrPercent: d.ctrPercent,
    cpc: d.cpc,
    conversionRatePercent: d.conversionRatePercent,
    cpa: d.cpa,
    roas: d.roas,
    frequency: d.frequency,
    // Visible in real ad managers, so not hidden: the learning status for that day.
    learningPhase: (JSON.parse(d.hiddenState) as HiddenState).learning?.phase ?? null,
    // What the brand's store and couriers report: true orders, COD/prepaid, returns, delivered contribution.
    store: d.d2c ? (JSON.parse(d.d2c) as D2cDayResult) : null,
  };
}

/**
 * The run this one replays, day by day, or null for a first try. A replay keeps
 * the seed, so both had the same luck and only the choices differ. The player
 * has already seen these days, so showing them gives nothing away.
 */
async function getLastRun(campaign: { id: string; userId: string; simulationSeed: string; createdAt: Date }) {
  const last = await prisma.campaign.findFirst({
    where: { userId: campaign.userId, simulationSeed: campaign.simulationSeed, status: 'COMPLETED', id: { not: campaign.id }, createdAt: { lt: campaign.createdAt } },
    orderBy: { createdAt: 'desc' },
    include: { days: { orderBy: { dayNumber: 'asc' } } },
  });
  return last && last.days.map(toVisibleDay);
}

/**
 * Campaign state for the command centre. Contains only what the learner may
 * see while playing: no hidden state, base metrics or upcoming events.
 */
export async function getCampaignState(campaignId: string) {
  const campaign = await prisma.campaign.findUnique({
    where: { id: campaignId },
    include: {
      days: {
        orderBy: { dayNumber: 'asc' },
        include: { ruleEffects: true },
      },
      decisions: { orderBy: { dayNumber: 'asc' } },
      events: { orderBy: { dayNumber: 'asc' } },
    },
  });

  if (!campaign) return null;

  return {
    campaign: toCampaignSummary(campaign),
    lastRun: await getLastRun(campaign),
    config: toPublicConfig(parseConfig(campaign)),
    days: campaign.days.map(d => ({
      ...toVisibleDay(d),
      ruleEffects: d.ruleEffects.map(e => ({
        code: e.code,
        category: e.category,
        explanation: e.explanation,
      })),
    })),
    decisions: campaign.decisions.map(d => ({
      dayNumber: d.dayNumber,
      type: d.type,
      payload: JSON.parse(d.payload) as DecisionPayload,
      guess: d.guess,
      createdAt: d.createdAt,
    })),
    events: campaign.events.map(e => ({
      dayNumber: e.dayNumber,
      eventKey: e.eventKey,
      visibleHeadline: e.visibleHeadline,
    })),
  };
}

/**
 * Completed campaign report with structured debrief (PRD §8). Hidden factors
 * are revealed here, after the campaign has finished.
 */
export async function getCampaignReport(campaignId: string) {
  const campaign = await prisma.campaign.findUnique({
    where: { id: campaignId },
    include: {
      days: {
        orderBy: { dayNumber: 'asc' },
        include: { ruleEffects: true },
      },
      decisions: { orderBy: { dayNumber: 'asc' } },
      events: true,
    },
  });

  if (!campaign || campaign.status !== 'COMPLETED') {
    return null;
  }

  const config = parseConfig(campaign);
  const daySnapshots = campaign.days.map(toDaySnapshot);
  const decisions = campaign.decisions.map(toDecisionRecord);
  const evaluations = evaluateAllDecisions(decisions, daySnapshots);
  const scoreBreakdown = calculateScore(config, daySnapshots, evaluations);

  const allEffects: RuleEffectOutput[][] = campaign.days.map(d =>
    d.ruleEffects.map(e => ({
      code: e.code,
      category: e.category as RuleEffectOutput['category'],
      explanation: e.explanation,
      metadata: JSON.parse(e.metadata) as Record<string, unknown>,
    })),
  );

  const debrief = generateDebrief(config, daySnapshots, evaluations, allEffects);
  const runDebrief = generateRunDebrief(config, daySnapshots, decisions);

  const totalSpend = daySnapshots.reduce((sum, s) => sum + s.spend, 0);
  const totalRevenue = daySnapshots.reduce((sum, s) => sum + s.revenue, 0);
  const totalPurchases = daySnapshots.reduce((sum, s) => sum + s.purchases, 0);
  const finalRoas = totalSpend > 0 ? totalRevenue / totalSpend : 0;
  const finalCpa = totalPurchases > 0 ? totalSpend / totalPurchases : null;

  return {
    campaign: {
      id: campaign.id,
      title: campaign.title,
      completedAt: campaign.completedAt,
    },
    config,
    summary: {
      totalSpend,
      totalRevenue,
      totalPurchases,
      finalRoas,
      finalCpa,
      grade: scoreBreakdown.grade,
      score: scoreBreakdown.finalScore,
    },
    scoreBreakdown,
    debrief,
    runDebrief,
    snapshots: daySnapshots,
    calls: countCalls(daySnapshots.map(d => ({ dayNumber: d.dayNumber, profit: d.d2c?.deliveredProfit ?? null })), campaign.decisions),
    lastRun: await getLastRun(campaign),
  };
}

/**
 * Generate CSV export content for completed or active campaign (FR-18).
 */
export async function generateCampaignCsv(campaignId: string): Promise<string> {
  const state = await getCampaignState(campaignId);
  if (!state) throw new Error('NOT_FOUND');

  const headers = [
    'Day',
    'Spend (INR)',
    'Impressions',
    'Reach',
    'Clicks',
    'Purchases',
    'Revenue (INR)',
    'CPM (INR)',
    'CTR (%)',
    'CPC (INR)',
    'CVR (%)',
    'CPA (INR)',
    'ROAS',
    'Frequency',
    'Decision',
    'Visible Events',
  ];

  const csvCell = (value: string) => (/[",\n]/.test(value) ? `"${value.replace(/"/g, '""')}"` : value);

  const rows = state.days.map(day => {
    const decision = state.decisions.find(d => d.dayNumber === day.dayNumber - 1);
    const dayEvents = state.events.filter(e => e.dayNumber === day.dayNumber);

    return [
      day.dayNumber,
      day.spend.toFixed(2),
      day.impressions,
      day.reach,
      day.clicks,
      day.purchases,
      day.revenue.toFixed(2),
      day.cpm.toFixed(2),
      day.ctrPercent.toFixed(2),
      day.cpc.toFixed(2),
      day.conversionRatePercent.toFixed(2),
      day.cpa !== null ? day.cpa.toFixed(2) : 'N/A',
      day.roas.toFixed(2),
      day.frequency.toFixed(2),
      decision ? decision.type : 'DO_NOTHING',
      csvCell(dayEvents.map(e => e.visibleHeadline).join('; ') || 'None'),
    ].join(',');
  });

  return [headers.join(','), ...rows].join('\n');
}

// ─── Public share summary ────────────────────────────────────────────────────

export interface ShareSummary {
  briefTitle: string;
  briefSlug: string | null;
  days: number;
  deliveredProfit: number;
  platformRoas: number;
  trueBreakEvenRoas: number | null;
  spend: number;
  score: number;
  grade: string;
}

/**
 * What a public share link may show about a finished run: totals only, no
 * names, emails or decisions. Null unless the campaign is COMPLETED and is an
 * India D2C brief.
 */
export async function getShareSummary(campaignId: string): Promise<ShareSummary | null> {
  const campaign = await prisma.campaign.findUnique({
    where: { id: campaignId },
    include: { days: { orderBy: { dayNumber: 'asc' } }, decisions: { orderBy: { dayNumber: 'asc' } } },
  });
  if (!campaign || campaign.status !== 'COMPLETED' || campaign.finalScore === null) return null;
  const config = parseConfig(campaign);
  if (!config.d2c) return null;
  const debrief = generateRunDebrief(config, campaign.days.map(toDaySnapshot), campaign.decisions.map(toDecisionRecord));
  const t = debrief.totals!;
  return {
    briefTitle: config.scenarioTitle,
    briefSlug: config.scenarioSlug ?? null,
    days: campaign.currentDay,
    deliveredProfit: t.deliveredProfit,
    platformRoas: t.platformRoas,
    trueBreakEvenRoas: t.trueBreakEvenRoas,
    spend: t.spend,
    score: campaign.finalScore,
    grade: campaign.finalGrade ?? '',
  };
}
