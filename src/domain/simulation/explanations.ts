// ─── Rule-Based Explanations ─────────────────────────────────────────────────
// PRD §24 mandate: no AI coach, use structured engine effects

import type {
  RuleEffectOutput,
  DaySnapshot,
  DecisionEvaluation,
  HiddenState,
  CampaignConfigSnapshot,
  MaterialEffect,
  DecisionReview,
  HiddenFactorReveal,
} from './types';

/**
 * Generate a human-readable summary of what happened on a given day.
 */
export function generateDaySummary(
  ruleEffects: RuleEffectOutput[],
  snapshot: DaySnapshot,
  priorSnapshot: DaySnapshot | null,
): string {
  const lines: string[] = [];

  const decisionEffects = ruleEffects.filter(e => e.category === 'DECISION');
  for (const effect of decisionEffects) {
    lines.push(effect.explanation);
  }

  const eventEffects = ruleEffects.filter(e => e.category === 'EVENT');
  for (const effect of eventEffects) {
    lines.push(`📰 ${effect.explanation}`);
  }

  const learningEffects = ruleEffects.filter(e => e.category === 'LEARNING');
  for (const effect of learningEffects) {
    lines.push(`📚 ${effect.explanation}`);
  }

  const fatigueEffects = ruleEffects.filter(e => e.category === 'FATIGUE');
  for (const effect of fatigueEffects) {
    lines.push(`⚠️ ${effect.explanation}`);
  }

  if (priorSnapshot) {
    const roasChange = priorSnapshot.roas > 0
      ? ((snapshot.roas - priorSnapshot.roas) / priorSnapshot.roas) * 100
      : 0;

    if (Math.abs(roasChange) >= 5) {
      lines.push(
        roasChange > 0
          ? `📈 ROAS improved by ${roasChange.toFixed(1)}% to ${snapshot.roas.toFixed(2)}x`
          : `📉 ROAS declined by ${Math.abs(roasChange).toFixed(1)}% to ${snapshot.roas.toFixed(2)}x`,
      );
    }
  }

  return lines.join('\n');
}

/**
 * Generate debrief explanations for the final report.
 */
export function generateDebrief(
  config: CampaignConfigSnapshot,
  snapshots: DaySnapshot[],
  decisionEvaluations: DecisionEvaluation[],
  allEffects: RuleEffectOutput[][],
): {
  materialEffects: MaterialEffect[];
  decisionReviews: DecisionReview[];
  hiddenFactors: HiddenFactorReveal[];
  recommendations: string[];
} {
  const materialEffects = identifyMaterialEffects(snapshots, allEffects);

  const decisionReviews = decisionEvaluations.map(eval_ => ({
    dayNumber: eval_.dayNumber,
    action: eval_.type,
    observedPattern: describeObservedPattern(
      snapshots.find(s => s.dayNumber === eval_.dayNumber) || snapshots[0],
    ),
    result: eval_.explanation,
    quality: eval_.quality,
    roasChange: eval_.changePercent,
  }));

  const hiddenFactors = revealHiddenFactors(config, snapshots);
  const recommendations = generateRecommendations(config, snapshots, decisionEvaluations);

  return { materialEffects, decisionReviews, hiddenFactors, recommendations };
}

function identifyMaterialEffects(
  snapshots: DaySnapshot[],
  allEffects: RuleEffectOutput[][],
): MaterialEffect[] {
  const effects: MaterialEffect[] = [];
  const lastSnapshot = snapshots[snapshots.length - 1];
  const maxFatigue = Math.max(...snapshots.map(s => s.hiddenState.creativeFatigue));

  if (maxFatigue > 40) {
    effects.push({
      title: 'Creative Fatigue',
      description: `Creative fatigue peaked at ${maxFatigue.toFixed(0)}, reducing CTR effectiveness. ${maxFatigue > 60 ? 'A creative refresh was critical.' : 'Consider refreshing creative earlier.'}`,
      impact: 'negative',
      magnitude: `Peak fatigue: ${maxFatigue.toFixed(0)}/100`,
    });
  }

  const finalSaturation = lastSnapshot.hiddenState.cumulativeReach / lastSnapshot.hiddenState.audienceSize;
  if (finalSaturation > 0.6) {
    effects.push({
      title: 'Audience Saturation',
      description: `Reached ${(finalSaturation * 100).toFixed(0)}% of the audience, leading to higher frequency and diminishing returns.`,
      impact: 'negative',
      magnitude: `${(finalSaturation * 100).toFixed(0)}% saturation`,
    });
  }

  const competitionPressure = lastSnapshot.hiddenState.competitionPressure;
  if (competitionPressure > 60) {
    effects.push({
      title: 'Competition Pressure',
      description: `High competition (${competitionPressure}/100) drove CPM costs up, reducing overall efficiency.`,
      impact: 'negative',
      magnitude: `Competition: ${competitionPressure}/100`,
    });
  }

  const learningResets = snapshots.filter(
    (s, i) => i > 0 && s.hiddenState.learningDays < snapshots[i - 1].hiddenState.learningDays,
  ).length;
  if (learningResets > 1) {
    effects.push({
      title: 'Learning Phase Disruptions',
      description: `${learningResets} learning resets occurred, each causing temporary efficiency drops.`,
      impact: 'negative',
      magnitude: `${learningResets} resets`,
    });
  }

  const eventEffects = allEffects.flat().filter(e => e.category === 'EVENT');
  if (eventEffects.length > 0) {
    effects.push({
      title: 'Market Events',
      description: `${eventEffects.length} market event(s) affected campaign performance: ${eventEffects.map(e => e.explanation).join('; ')}`,
      impact: 'neutral',
      magnitude: `${eventEffects.length} events`,
    });
  }

  return effects;
}

function describeObservedPattern(snapshot: DaySnapshot): string {
  const patterns: string[] = [];

  if (snapshot.ctrPercent < 1.0) patterns.push('low CTR');
  if (snapshot.cpm > 500) patterns.push('high CPM');
  if (snapshot.conversionRatePercent < 1.5) patterns.push('weak conversion');
  if (snapshot.frequency > 3) patterns.push('rising frequency');
  if (snapshot.hiddenState.creativeFatigue > 40) patterns.push('creative fatigue');
  if (snapshot.roas < 1.5) patterns.push('low ROAS');

  return patterns.length > 0 ? patterns.join(', ') : 'stable performance';
}

function revealHiddenFactors(
  config: CampaignConfigSnapshot,
  snapshots: DaySnapshot[],
): HiddenFactorReveal[] {
  const initial = config.initialHiddenState;
  const final = snapshots[snapshots.length - 1].hiddenState;

  return [
    {
      name: 'Creative Quality',
      initialValue: initial.creativeQuality,
      finalValue: final.creativeQuality,
      impact: describeHiddenImpact('creativeQuality', initial.creativeQuality, final.creativeQuality),
    },
    {
      name: 'Audience Fit',
      initialValue: initial.audienceFit,
      finalValue: final.audienceFit,
      impact: describeHiddenImpact('audienceFit', initial.audienceFit, final.audienceFit),
    },
    {
      name: 'Landing Page Quality',
      initialValue: initial.landingPageQuality,
      finalValue: final.landingPageQuality,
      impact: describeHiddenImpact('landingPageQuality', initial.landingPageQuality, final.landingPageQuality),
    },
    {
      name: 'Competition Pressure',
      initialValue: initial.competitionPressure,
      finalValue: final.competitionPressure,
      impact: describeHiddenImpact('competitionPressure', initial.competitionPressure, final.competitionPressure),
    },
    {
      name: 'Brand Awareness',
      initialValue: initial.brandAwareness,
      finalValue: final.brandAwareness,
      impact: describeHiddenImpact('brandAwareness', initial.brandAwareness, final.brandAwareness),
    },
    {
      name: 'Offer Strength',
      initialValue: initial.offerStrength,
      finalValue: final.offerStrength,
      impact: describeHiddenImpact('offerStrength', initial.offerStrength, final.offerStrength),
    },
  ];
}

function describeHiddenImpact(key: string, initial: number, final: number): string {
  const delta = final - initial;
  const direction = delta > 0 ? 'increased' : delta < 0 ? 'decreased' : 'stayed the same';

  const impacts: Record<string, string> = {
    creativeQuality: `Creative quality ${direction} from ${initial} to ${final}. This affects click-through rate — higher quality means more relevant, engaging ads.`,
    audienceFit: `Audience targeting fit ${direction} from ${initial} to ${final}. Better fit means your ads reach people more likely to click and convert.`,
    landingPageQuality: `Landing page quality ${direction} from ${initial} to ${final}. Better landing pages convert more clicks into purchases.`,
    competitionPressure: `Auction competition ${direction} from ${initial} to ${final}. Higher competition drives up CPM costs.`,
    brandAwareness: `Brand awareness ${direction} from ${initial} to ${final}. Higher awareness helps both click rate and conversion rate.`,
    offerStrength: `Offer strength ${direction} from ${initial} to ${final}. Stronger offers drive higher conversion but may lower average order value.`,
  };

  return impacts[key] || `${key} ${direction} from ${initial} to ${final}.`;
}

function generateRecommendations(
  config: CampaignConfigSnapshot,
  snapshots: DaySnapshot[],
  evaluations: DecisionEvaluation[],
): string[] {
  const recommendations: string[] = [];
  const lastSnapshot = snapshots[snapshots.length - 1];

  const totalSpend = snapshots.reduce((s, snap) => s + snap.spend, 0);
  const totalRevenue = snapshots.reduce((s, snap) => s + snap.revenue, 0);
  const finalRoas = totalSpend > 0 ? totalRevenue / totalSpend : 0;

  if (finalRoas < config.targets.targetRoas * 0.8) {
    recommendations.push('Your ROAS fell below target. Focus on improving conversion rate through landing page optimisation and audience refinement.');
  }

  const harmful = evaluations.filter(e => e.quality === 'HARMFUL').length;
  if (harmful >= 2) {
    recommendations.push('Multiple decisions were harmful. Before making changes, diagnose whether the issue is traffic (CTR/CPC), conversion (CVR/CPA), or auction cost (CPM).');
  }

  if (!evaluations.some(e => e.type === 'START_AB_TEST')) {
    recommendations.push('Try running an A/B test to compare creative variations — it builds evidence before committing to changes.');
  }

  if (lastSnapshot.hiddenState.creativeFatigue > 50) {
    recommendations.push('Creative fatigue built up significantly. Refresh creative when frequency rises above the threshold for your difficulty level.');
  }

  return recommendations;
}
