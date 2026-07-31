import { prisma } from './db';
import { simulateDay } from '../domain/simulation/engine';
import { calculateScore, evaluateDecision } from '../domain/simulation/scoring';
import { generateDebrief, generateDaySummary } from '../domain/simulation/explanations';
import { generateSimulationSeed } from '../lib/utils';
import { INDUSTRY_PRESETS, BUDGET_OPTIONS } from '../domain/simulation/constants';
import type {
  CampaignConfigSnapshot,
  DaySnapshot,
  DecisionInput,
  ActiveEvent,
  EventOccurrence,
  RuleEffectOutput,
  DecisionEvaluation,
  Industry,
  Difficulty,
} from '../domain/simulation/types';

/**
 * Create a new campaign (FR-04).
 */
export async function createCampaign(
  userId: string,
  params: {
    scenarioSlug?: string;
    title: string;
    industry: Industry;
    durationDays: number;
    totalBudget: number;
    audienceSize?: 'SMALL' | 'MEDIUM' | 'LARGE';
    landingPageQuality?: 'BASIC' | 'GOOD' | 'EXCELLENT';
    offerStrength?: 'WEAK' | 'STANDARD' | 'STRONG';
    difficulty?: Difficulty;
  },
) {
  let scenarioVersionId: string | undefined;
  let configSnapshot: CampaignConfigSnapshot;

  if (params.scenarioSlug) {
    const scenario = await prisma.scenario.findUnique({
      where: { slug: params.scenarioSlug },
      include: {
        versions: { orderBy: { version: 'desc' }, take: 1 },
      },
    });

    if (scenario && scenario.versions.length > 0) {
      const v = scenario.versions[0];
      scenarioVersionId = v.id;
      configSnapshot = JSON.parse(v.config) as CampaignConfigSnapshot;
      configSnapshot.scenarioTitle = v.title;
    } else {
      throw new Error('SCENARIO_NOT_FOUND');
    }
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
      allowedActions: [
        'DO_NOTHING',
        'REFRESH_CREATIVE',
        'CHANGE_AUDIENCE',
        'ADJUST_BUDGET',
        'IMPROVE_LANDING_PAGE',
        'LAUNCH_OFFER',
        'START_AB_TEST',
        'APPLY_AB_TEST_WINNER',
        'PAUSE',
      ],
      selectedEventVariantId: 'default',
      eventDefinitions: [],
    };
  }

  const simulationSeed = generateSimulationSeed();

  const campaign = await prisma.campaign.create({
    data: {
      userId,
      scenarioVersionId,
      title: params.title,
      status: 'DRAFT',
      currentDay: 0,
      totalDays: configSnapshot.durationDays,
      simulationSeed,
      engineVersion: '1.0.0',
      configSnapshot: JSON.stringify(configSnapshot),
    },
  });

  return campaign;
}

/**
 * Launch campaign idempotently — generates Day 1 (FR-06).
 */
export async function launchCampaign(campaignId: string) {
  const campaign = await prisma.campaign.findUnique({
    where: { id: campaignId },
    include: { days: true },
  });

  if (!campaign) throw new Error('NOT_FOUND');

  if (campaign.status === 'ACTIVE' && campaign.days.some((d: any) => d.dayNumber === 1)) {
    return campaign;
  }

  const config = JSON.parse(campaign.configSnapshot) as CampaignConfigSnapshot;

  const day0Snapshot: DaySnapshot = {
    dayNumber: 0,
    spend: 0,
    impressions: 0,
    reach: 0,
    clicks: 0,
    purchases: 0,
    revenue: 0,
    cpm: 0,
    ctrPercent: 0,
    cpc: 0,
    conversionRatePercent: 0,
    cpa: null,
    roas: 0,
    frequency: 0,
    hiddenState: { ...config.initialHiddenState },
  };

  const output = simulateDay({
    config,
    priorSnapshot: day0Snapshot,
    decision: { type: 'DO_NOTHING', payload: { type: 'DO_NOTHING' } },
    activeEvents: [],
    currentDay: 1,
    cumulativeSpend: 0,
    decisions: [],
  });

  const updatedCampaign = await prisma.$transaction(async (tx: any) => {
    const s = output.snapshot;

    const dayRecord = await tx.campaignDay.create({
      data: {
        campaignId,
        dayNumber: 1,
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
      },
    });

    for (const effect of output.ruleEffects) {
      await tx.ruleEffect.create({
        data: {
          campaignDayId: dayRecord.id,
          code: effect.code,
          category: effect.category,
          magnitude: effect.magnitude,
          explanation: effect.explanation,
          metadata: JSON.stringify(effect.metadata),
        },
      });
    }

    for (const ev of output.newEvents) {
      await tx.eventOccurrence.create({
        data: {
          campaignId,
          dayNumber: 1,
          eventKey: ev.eventKey,
          triggerType: ev.triggerType,
          visibleHeadline: ev.visibleHeadline,
          stateDelta: JSON.stringify(ev.stateDelta),
          durationDays: ev.durationDays,
        },
      });
    }

    return tx.campaign.update({
      where: { id: campaignId },
      data: {
        status: 'ACTIVE',
        currentDay: 1,
        startedAt: new Date(),
      },
    });
  });

  return updatedCampaign;
}

/**
 * Advance campaign by one day (FR-07).
 */
export async function advanceCampaign(
  campaignId: string,
  expectedCurrentDay: number,
  decisionInput: DecisionInput,
  idempotencyKey: string,
) {
  const existingDecision = await prisma.decision.findUnique({
    where: { idempotencyKey },
  });
  if (existingDecision) {
    return prisma.campaign.findUnique({
      where: { id: campaignId },
      include: { days: { orderBy: { dayNumber: 'asc' } }, decisions: true, events: true },
    });
  }

  const campaign = await prisma.campaign.findUnique({
    where: { id: campaignId },
    include: {
      days: { orderBy: { dayNumber: 'asc' } },
      decisions: { orderBy: { dayNumber: 'asc' } },
      events: true,
      experiments: { where: { status: 'RUNNING' } },
    },
  });

  if (!campaign) throw new Error('NOT_FOUND');
  if (campaign.status !== 'ACTIVE') throw new Error('CAMPAIGN_NOT_ACTIVE');
  if (campaign.currentDay !== expectedCurrentDay) {
    throw new Error('DAY_MISMATCH');
  }

  const config = JSON.parse(campaign.configSnapshot) as CampaignConfigSnapshot;
  const nextDayNumber = campaign.currentDay + 1;
  if (nextDayNumber > campaign.totalDays + 1) {
    throw new Error('CAMPAIGN_ALREADY_COMPLETED');
  }

  const lastDayRecord = campaign.days[campaign.days.length - 1];
  const priorSnapshot: DaySnapshot = {
    dayNumber: lastDayRecord.dayNumber,
    spend: lastDayRecord.spend,
    impressions: lastDayRecord.impressions,
    reach: lastDayRecord.reach,
    clicks: lastDayRecord.clicks,
    purchases: lastDayRecord.purchases,
    revenue: lastDayRecord.revenue,
    cpm: lastDayRecord.cpm,
    ctrPercent: lastDayRecord.ctrPercent,
    cpc: lastDayRecord.cpc,
    conversionRatePercent: lastDayRecord.conversionRatePercent,
    cpa: lastDayRecord.cpa,
    roas: lastDayRecord.roas,
    frequency: lastDayRecord.frequency,
    hiddenState: JSON.parse(lastDayRecord.hiddenState),
  };

  const cumulativeSpend = campaign.days.reduce((sum: number, d: any) => sum + d.spend, 0);

  const activeEvents: ActiveEvent[] = campaign.events
    .filter((e: any) => e.dayNumber + e.durationDays > campaign.currentDay)
    .map((e: any) => {
      const def = config.eventDefinitions.find((d: any) => d.key === e.eventKey);
      return {
        key: e.eventKey,
        stateDelta: JSON.parse(e.stateDelta),
        stateMultipliers: def?.stateMultipliers,
        daysRemaining: e.dayNumber + e.durationDays - campaign.currentDay,
        purchaseCap: def?.purchaseCap,
      };
    });

  const decisionHistory = campaign.decisions.map((d: any) => ({
    dayNumber: d.dayNumber,
    type: d.type as any,
    payload: JSON.parse(d.payload),
  }));

  const output = simulateDay({
    config,
    priorSnapshot,
    decision: decisionInput,
    activeEvents,
    currentDay: nextDayNumber,
    cumulativeSpend,
    decisions: decisionHistory,
  });

  const isFinalDay = nextDayNumber >= campaign.totalDays;

  const result = await prisma.$transaction(async (tx: any) => {
    await tx.decision.create({
      data: {
        campaignId,
        dayNumber: campaign.currentDay,
        type: decisionInput.type,
        payload: JSON.stringify(decisionInput.payload),
        idempotencyKey,
      },
    });

    const s = output.snapshot;
    const dayRecord = await tx.campaignDay.create({
      data: {
        campaignId,
        dayNumber: nextDayNumber,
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
      },
    });

    for (const effect of output.ruleEffects) {
      await tx.ruleEffect.create({
        data: {
          campaignDayId: dayRecord.id,
          code: effect.code,
          category: effect.category,
          magnitude: effect.magnitude,
          explanation: effect.explanation,
          metadata: JSON.stringify(effect.metadata),
        },
      });
    }

    for (const ev of output.newEvents) {
      await tx.eventOccurrence.create({
        data: {
          campaignId,
          dayNumber: nextDayNumber,
          eventKey: ev.eventKey,
          triggerType: ev.triggerType,
          visibleHeadline: ev.visibleHeadline,
          stateDelta: JSON.stringify(ev.stateDelta),
          durationDays: ev.durationDays,
        },
      });
    }

    let finalScore: number | undefined;
    let finalGrade: string | undefined;

    if (isFinalDay) {
      const allDays = await tx.campaignDay.findMany({
        where: { campaignId },
        orderBy: { dayNumber: 'asc' },
      });

      const daySnapshots: DaySnapshot[] = allDays.map((d: any) => ({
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
        hiddenState: JSON.parse(d.hiddenState),
      }));

      const allDecisions = [...decisionHistory, { dayNumber: campaign.currentDay, type: decisionInput.type, payload: decisionInput.payload }];
      const evaluations = allDecisions.map((d: any, idx: number) =>
        evaluateDecision(
          { type: d.type as any, payload: d.payload as any },
          d.dayNumber,
          daySnapshots[idx],
          daySnapshots[Math.min(idx + 3, daySnapshots.length - 1)],
          daySnapshots[idx].hiddenState.learningDays,
        ),
      );

      const scoreResult = calculateScore(
        config,
        daySnapshots,
        allDecisions.map((d: any) => ({ type: d.type as any, payload: d.payload as any })),
        evaluations,
        false,
        false,
        0,
      );

      finalScore = scoreResult.finalScore;
      finalGrade = scoreResult.grade;
    }

    return tx.campaign.update({
      where: { id: campaignId },
      data: {
        currentDay: nextDayNumber,
        status: isFinalDay ? 'COMPLETED' : 'ACTIVE',
        completedAt: isFinalDay ? new Date() : undefined,
        finalScore: isFinalDay ? finalScore : undefined,
        finalGrade: isFinalDay ? finalGrade : undefined,
      },
      include: {
        days: { orderBy: { dayNumber: 'asc' } },
        decisions: { orderBy: { dayNumber: 'asc' } },
        events: true,
      },
    });
  });

  return result;
}

/**
 * Get campaign state and history for command centre view.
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
      experiments: { include: { dayResults: true } },
    },
  });

  if (!campaign) return null;

  const config = JSON.parse(campaign.configSnapshot) as CampaignConfigSnapshot;

  return {
    campaign: {
      id: campaign.id,
      title: campaign.title,
      status: campaign.status,
      currentDay: campaign.currentDay,
      totalDays: campaign.totalDays,
      finalScore: campaign.finalScore,
      finalGrade: campaign.finalGrade,
      createdAt: campaign.createdAt,
    },
    config,
    days: campaign.days.map((d: any) => ({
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
      ruleEffects: d.ruleEffects.map((e: any) => ({
        code: e.code,
        category: e.category,
        explanation: e.explanation,
      })),
    })),
    decisions: campaign.decisions.map((d: any) => ({
      dayNumber: d.dayNumber,
      type: d.type,
      payload: JSON.parse(d.payload),
      createdAt: d.createdAt,
    })),
    events: campaign.events.map((e: any) => ({
      dayNumber: e.dayNumber,
      eventKey: e.eventKey,
      visibleHeadline: e.visibleHeadline,
    })),
  };
}

/**
 * Get completed campaign report with structured debrief (PRD §8).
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

  const config = JSON.parse(campaign.configSnapshot) as CampaignConfigSnapshot;

  const daySnapshots: DaySnapshot[] = campaign.days.map((d: any) => ({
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
    hiddenState: JSON.parse(d.hiddenState),
  }));

  const decisionInputs: DecisionInput[] = campaign.decisions.map((d: any) => ({
    type: d.type as any,
    payload: JSON.parse(d.payload),
  }));

  const evaluations: DecisionEvaluation[] = decisionInputs.map((d: any, idx: number) =>
    evaluateDecision(
      d,
      idx + 1,
      daySnapshots[idx],
      daySnapshots[Math.min(idx + 3, daySnapshots.length - 1)],
      daySnapshots[idx].hiddenState.learningDays,
    ),
  );

  const scoreBreakdown = calculateScore(
    config,
    daySnapshots,
    decisionInputs,
    evaluations,
    false,
    false,
    0,
  );

  const allEffects: RuleEffectOutput[][] = campaign.days.map((d: any) =>
    d.ruleEffects.map((e: any) => ({
      code: e.code,
      category: e.category as any,
      explanation: e.explanation,
      metadata: JSON.parse(e.metadata),
    })),
  );

  const debrief = generateDebrief(config, daySnapshots, evaluations, allEffects);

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
    snapshots: daySnapshots,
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

  const rows = state.days.map((day: any) => {
    const decision = state.decisions.find((d: any) => d.dayNumber === day.dayNumber - 1);
    const dayEvents = state.events.filter((e: any) => e.dayNumber === day.dayNumber);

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
      decision ? `${decision.type}` : 'DO_NOTHING',
      dayEvents.map((e: any) => e.visibleHeadline).join('; ') || 'None',
    ].join(',');
  });

  return [headers.join(','), ...rows].join('\n');
}
