import { prisma } from '../src/server/db';
import bcrypt from 'bcryptjs';
import { INDUSTRY_PRESETS } from '../src/domain/simulation/constants';
import type { CampaignConfigSnapshot, EventDefinition } from '../src/domain/simulation/types';
import { BRIEFS } from '../src/domain/briefs/catalogue';

const SCENARIOS = [
  {
    slug: 'edtech-fatigue',
    title: 'EdTech Enrolment Recovery',
    summary: 'A 14-day EdTech campaign is suffering from frequency-driven fatigue. Diagnose CTR decay and refresh creative before fatigue worsens.',
    industry: 'EDTECH',
    difficulty: 'MEDIUM',
    durationDays: 14,
    totalBudget: 60000,
    learningOutcome: 'Identify creative fatigue through frequency vs CTR trend and use creative refresh to restore efficiency.',
    config: {
      engineVersion: '1.0.0',
      currency: 'INR',
      scenarioTitle: 'EdTech Enrolment Recovery',
      scenarioSlug: 'edtech-fatigue',
      industry: 'EDTECH',
      difficulty: 'MEDIUM',
      durationDays: 14,
      totalBudget: 60000,
      baselineDailyBudget: 4286,
      targets: {
        targetCpa: INDUSTRY_PRESETS.EDTECH.targetCpa,
        targetRoas: INDUSTRY_PRESETS.EDTECH.targetRoas,
        targetBudgetUtilisation: 0.90,
      },
      baseMetrics: {
        baseCpm: INDUSTRY_PRESETS.EDTECH.baseCpm,
        baseCtrPercent: INDUSTRY_PRESETS.EDTECH.baseCtrPercent,
        baseConversionRatePercent: INDUSTRY_PRESETS.EDTECH.baseConversionRatePercent,
      },
      initialHiddenState: {
        creativeQuality: 64,
        creativeFatigue: 8,
        audienceFit: 72,
        audienceSize: 180000,
        competitionPressure: 42,
        seasonalityIndex: 100,
        landingPageQuality: 70,
        offerStrength: 68,
        brandAwareness: 36,
        learningDays: 3,
        creativeAgeDays: 2,
        cumulativeReach: 24000,
        cumulativeImpressions: 48000,
        dailyBudget: 4286,
        averageOrderValue: INDUSTRY_PRESETS.EDTECH.averageOrderValue,
      },
      allowedActions: [
        'DO_NOTHING',
        'REFRESH_CREATIVE',
        'CHANGE_AUDIENCE',
        'ADJUST_BUDGET',
        'IMPROVE_LANDING_PAGE',
        'LAUNCH_OFFER',
        'PAUSE',
      ],
      selectedEventVariantId: 'default',
      eventDefinitions: [
        {
          key: 'competitor_sale',
          triggerType: 'SCHEDULED',
          scheduledDay: 4,
          stateDelta: { competitionPressure: 18 },
          durationDays: 3,
          visibleHeadline: 'A major competitor has launched a aggressive promotion.',
        },
        {
          key: 'demand_lift',
          triggerType: 'SCHEDULED',
          scheduledDay: 7,
          stateDelta: { seasonalityIndex: 22 },
          durationDays: 4,
          visibleHeadline: 'Seasonal demand is rising this week across EdTech categories.',
        },
        {
          key: 'checkout_friction',
          triggerType: 'SCHEDULED',
          scheduledDay: 10,
          stateDelta: { landingPageQuality: -35 },
          durationDays: 1,
          visibleHeadline: 'Customers are reporting checkout friction on the portal.',
        },
        {
          key: 'fatigue_warning',
          triggerType: 'CONDITIONAL',
          condition: {
            metric: 'frequency',
            operator: '>',
            threshold: 3.2,
            additionalCheck: 'NO_REFRESH_IN_FIVE_ACTIVE_DAYS',
          },
          stateDelta: { creativeFatigue: 10 },
          durationDays: 2,
          visibleHeadline: 'Ad engagement signals suggest creative is losing freshness.',
        },
      ] as EventDefinition[],
    } as CampaignConfigSnapshot,
  },
  {
    slug: 'fashion-post-click',
    title: 'Fashion Post-Click Bottleneck',
    summary: 'A 14-day fashion store has excellent CTR and click volume, but low purchase conversion. Fix the landing page and offer trade-offs.',
    industry: 'FASHION',
    difficulty: 'EASY',
    durationDays: 14,
    totalBudget: 30000,
    learningOutcome: 'Distinguish strong top-of-funnel traffic from post-click checkout friction and low landing page quality.',
    config: {
      engineVersion: '1.0.0',
      currency: 'INR',
      scenarioTitle: 'Fashion Post-Click Bottleneck',
      scenarioSlug: 'fashion-post-click',
      industry: 'FASHION',
      difficulty: 'EASY',
      durationDays: 14,
      totalBudget: 30000,
      baselineDailyBudget: 2142,
      targets: {
        targetCpa: INDUSTRY_PRESETS.FASHION.targetCpa,
        targetRoas: INDUSTRY_PRESETS.FASHION.targetRoas,
        targetBudgetUtilisation: 0.90,
      },
      baseMetrics: {
        baseCpm: INDUSTRY_PRESETS.FASHION.baseCpm,
        baseCtrPercent: INDUSTRY_PRESETS.FASHION.baseCtrPercent,
        baseConversionRatePercent: INDUSTRY_PRESETS.FASHION.baseConversionRatePercent,
      },
      initialHiddenState: {
        creativeQuality: 82,
        creativeFatigue: 5,
        audienceFit: 78,
        audienceSize: 250000,
        competitionPressure: 35,
        seasonalityIndex: 100,
        landingPageQuality: 38,
        offerStrength: 45,
        brandAwareness: 40,
        learningDays: 4,
        creativeAgeDays: 1,
        cumulativeReach: 15000,
        cumulativeImpressions: 25000,
        dailyBudget: 2142,
        averageOrderValue: INDUSTRY_PRESETS.FASHION.averageOrderValue,
      },
      allowedActions: [
        'DO_NOTHING',
        'REFRESH_CREATIVE',
        'CHANGE_AUDIENCE',
        'ADJUST_BUDGET',
        'IMPROVE_LANDING_PAGE',
        'LAUNCH_OFFER',
        'PAUSE',
      ],
      selectedEventVariantId: 'default',
      eventDefinitions: [
        {
          key: 'creator_mention',
          triggerType: 'SCHEDULED',
          scheduledDay: 5,
          stateDelta: { brandAwareness: 12 },
          durationDays: 4,
          visibleHeadline: 'A popular fashion creator highlighted your brand on social media.',
        },
      ] as EventDefinition[],
    } as CampaignConfigSnapshot,
  },
  {
    slug: 'skincare-competition',
    title: 'Skincare Auction Pressure',
    summary: 'A 21-day D2C skincare launch is hit by intense competitor bidding. Manage CPM spikes without destroying campaign learning.',
    industry: 'SKINCARE',
    difficulty: 'HARD',
    durationDays: 21,
    totalBudget: 100000,
    learningOutcome: 'Handle high competition pressure and auction cost increases through targeting refinement and offer strategy.',
    config: {
      engineVersion: '1.0.0',
      currency: 'INR',
      scenarioTitle: 'Skincare Auction Pressure',
      scenarioSlug: 'skincare-competition',
      industry: 'SKINCARE',
      difficulty: 'HARD',
      durationDays: 21,
      totalBudget: 100000,
      baselineDailyBudget: 4761,
      targets: {
        targetCpa: INDUSTRY_PRESETS.SKINCARE.targetCpa,
        targetRoas: INDUSTRY_PRESETS.SKINCARE.targetRoas,
        targetBudgetUtilisation: 0.90,
      },
      baseMetrics: {
        baseCpm: INDUSTRY_PRESETS.SKINCARE.baseCpm,
        baseCtrPercent: INDUSTRY_PRESETS.SKINCARE.baseCtrPercent,
        baseConversionRatePercent: INDUSTRY_PRESETS.SKINCARE.baseConversionRatePercent,
      },
      initialHiddenState: {
        creativeQuality: 70,
        creativeFatigue: 12,
        audienceFit: 65,
        audienceSize: 180000,
        competitionPressure: 78,
        seasonalityIndex: 110,
        landingPageQuality: 75,
        offerStrength: 60,
        brandAwareness: 50,
        learningDays: 2,
        creativeAgeDays: 3,
        cumulativeReach: 30000,
        cumulativeImpressions: 70000,
        dailyBudget: 4761,
        averageOrderValue: INDUSTRY_PRESETS.SKINCARE.averageOrderValue,
      },
      allowedActions: [
        'DO_NOTHING',
        'REFRESH_CREATIVE',
        'CHANGE_AUDIENCE',
        'ADJUST_BUDGET',
        'IMPROVE_LANDING_PAGE',
        'LAUNCH_OFFER',
        'PAUSE',
      ],
      selectedEventVariantId: 'default',
      eventDefinitions: [
        {
          key: 'competitor_sale',
          triggerType: 'SCHEDULED',
          scheduledDay: 3,
          stateDelta: { competitionPressure: 20 },
          durationDays: 5,
          visibleHeadline: 'Rival skincare brands are heavily bidding in the auction this week.',
        },
        {
          key: 'festival_demand',
          triggerType: 'SCHEDULED',
          scheduledDay: 12,
          stateDelta: { seasonalityIndex: 25 },
          durationDays: 4,
          visibleHeadline: 'Festive shopping surge is boosting category-wide demand.',
        },
      ] as EventDefinition[],
    } as CampaignConfigSnapshot,
  },
  {
    slug: 'restaurant-offer-margin',
    title: 'Restaurant Promotion Trade-off',
    summary: 'A 14-day local restaurant campaign needs to balance discount-driven volume against average order value erosion.',
    industry: 'RESTAURANT',
    difficulty: 'MEDIUM',
    durationDays: 14,
    totalBudget: 30000,
    learningOutcome: 'Evaluate the margin impact of promotional offers on ROAS vs total order volume.',
    config: {
      engineVersion: '1.0.0',
      currency: 'INR',
      scenarioTitle: 'Restaurant Promotion Trade-off',
      scenarioSlug: 'restaurant-offer-margin',
      industry: 'RESTAURANT',
      difficulty: 'MEDIUM',
      durationDays: 14,
      totalBudget: 30000,
      baselineDailyBudget: 2142,
      targets: {
        targetCpa: INDUSTRY_PRESETS.RESTAURANT.targetCpa,
        targetRoas: INDUSTRY_PRESETS.RESTAURANT.targetRoas,
        targetBudgetUtilisation: 0.90,
      },
      baseMetrics: {
        baseCpm: INDUSTRY_PRESETS.RESTAURANT.baseCpm,
        baseCtrPercent: INDUSTRY_PRESETS.RESTAURANT.baseCtrPercent,
        baseConversionRatePercent: INDUSTRY_PRESETS.RESTAURANT.baseConversionRatePercent,
      },
      initialHiddenState: {
        creativeQuality: 60,
        creativeFatigue: 15,
        audienceFit: 80,
        audienceSize: 80000,
        competitionPressure: 30,
        seasonalityIndex: 95,
        landingPageQuality: 65,
        offerStrength: 40,
        brandAwareness: 55,
        learningDays: 3,
        creativeAgeDays: 4,
        cumulativeReach: 12000,
        cumulativeImpressions: 28000,
        dailyBudget: 2142,
        averageOrderValue: INDUSTRY_PRESETS.RESTAURANT.averageOrderValue,
      },
      allowedActions: [
        'DO_NOTHING',
        'REFRESH_CREATIVE',
        'CHANGE_AUDIENCE',
        'ADJUST_BUDGET',
        'IMPROVE_LANDING_PAGE',
        'LAUNCH_OFFER',
        'PAUSE',
      ],
      selectedEventVariantId: 'default',
      eventDefinitions: [
        {
          key: 'stock_tightening',
          triggerType: 'SCHEDULED',
          scheduledDay: 8,
          stateDelta: { offerStrength: -10 },
          durationDays: 3,
          visibleHeadline: 'Kitchen inventory constraints are limiting peak-hour booking capacity.',
        },
      ] as EventDefinition[],
    } as CampaignConfigSnapshot,
  },
  {
    slug: 'fitness-ab-test',
    title: 'Fitness Creative Experimentation',
    summary: 'A 21-day fitness subscription campaign needs a proven creative winner. Run a controlled 3-day A/B test and apply the winner.',
    industry: 'FITNESS',
    difficulty: 'HARD',
    durationDays: 21,
    totalBudget: 60000,
    learningOutcome: 'Execute a disciplined A/B test, analyze directional simulation results, and apply the winning creative arm.',
    config: {
      engineVersion: '1.0.0',
      currency: 'INR',
      scenarioTitle: 'Fitness Creative Experimentation',
      scenarioSlug: 'fitness-ab-test',
      industry: 'FITNESS',
      difficulty: 'HARD',
      durationDays: 21,
      totalBudget: 60000,
      baselineDailyBudget: 2857,
      targets: {
        targetCpa: INDUSTRY_PRESETS.FITNESS.targetCpa,
        targetRoas: INDUSTRY_PRESETS.FITNESS.targetRoas,
        targetBudgetUtilisation: 0.90,
      },
      baseMetrics: {
        baseCpm: INDUSTRY_PRESETS.FITNESS.baseCpm,
        baseCtrPercent: INDUSTRY_PRESETS.FITNESS.baseCtrPercent,
        baseConversionRatePercent: INDUSTRY_PRESETS.FITNESS.baseConversionRatePercent,
      },
      initialHiddenState: {
        creativeQuality: 52,
        creativeFatigue: 20,
        audienceFit: 70,
        audienceSize: 220000,
        competitionPressure: 50,
        seasonalityIndex: 105,
        landingPageQuality: 72,
        offerStrength: 65,
        brandAwareness: 42,
        learningDays: 4,
        creativeAgeDays: 5,
        cumulativeReach: 25000,
        cumulativeImpressions: 65000,
        dailyBudget: 2857,
        averageOrderValue: INDUSTRY_PRESETS.FITNESS.averageOrderValue,
      },
      allowedActions: [
        'DO_NOTHING',
        'REFRESH_CREATIVE',
        'CHANGE_AUDIENCE',
        'ADJUST_BUDGET',
        'IMPROVE_LANDING_PAGE',
        'LAUNCH_OFFER',
        'PAUSE',
      ],
      selectedEventVariantId: 'default',
      eventDefinitions: [
        {
          key: 'new_year_resolution',
          triggerType: 'SCHEDULED',
          scheduledDay: 10,
          stateDelta: { seasonalityIndex: 20 },
          durationDays: 5,
          visibleHeadline: 'Fitness category interest is surging due to seasonal campaigns.',
        },
      ] as EventDefinition[],
    } as CampaignConfigSnapshot,
  },
];

/**
 * Older versions of this seed created accounts with passwords printed in the
 * pitch deck. If those accounts still use them, replace the password with a
 * random one and remove admin rights. Their campaigns are kept.
 */
async function lockLegacyAccounts() {
  const legacy = [
    { email: 'admin@growthlab.dev', publishedPassword: 'admin123456' },
    { email: 'demo@growthlab.dev', publishedPassword: 'demo123456' },
  ];

  for (const { email, publishedPassword } of legacy) {
    const user = await prisma.user.findUnique({ where: { email } });
    if (!user?.password) continue;
    if (!(await bcrypt.compare(publishedPassword, user.password))) continue;

    const randomPassword = crypto.randomUUID() + crypto.randomUUID();
    await prisma.user.update({
      where: { email },
      data: { password: await bcrypt.hash(randomPassword, 12), role: 'USER' },
    });
    console.log(`Locked legacy account with a published password: ${email}`);
  }
}

async function main() {
  console.log('Seeding GrowthLab database...');

  // 1. Lock legacy accounts whose passwords were published in older docs.
  await lockLegacyAccounts();

  // 2. Admin user: only from environment variables, never a hard-coded password.
  const adminEmail = process.env.SEED_ADMIN_EMAIL;
  const adminPasswordPlain = process.env.SEED_ADMIN_PASSWORD;
  if (adminEmail && adminPasswordPlain) {
    if (adminPasswordPlain.length < 12) {
      throw new Error('SEED_ADMIN_PASSWORD must be at least 12 characters.');
    }
    const admin = await prisma.user.upsert({
      where: { email: adminEmail },
      update: { role: 'ADMIN', isAdult: true },
      create: {
        email: adminEmail,
        name: 'Admin',
        password: await bcrypt.hash(adminPasswordPlain, 12),
        role: 'ADMIN',
        isAdult: true,
      },
    });
    console.log(`Admin user ready: ${admin.email}`);
  } else {
    console.log('No admin created (set SEED_ADMIN_EMAIL and SEED_ADMIN_PASSWORD to create one).');
  }

  // 3. Optional demo learner for local development only.
  const demoPassword = process.env.SEED_DEMO_PASSWORD;
  if (demoPassword && process.env.NODE_ENV !== 'production') {
    const demoUser = await prisma.user.upsert({
      where: { email: 'demo@growthlab.local' },
      update: { isAdult: true },
      create: {
        email: 'demo@growthlab.local',
        name: 'Demo Learner',
        password: await bcrypt.hash(demoPassword, 12),
        role: 'USER',
        isAdult: true,
      },
    });
    console.log(`Demo user ready: ${demoUser.email}`);
  }

  // 3. Seed Scenarios & Version 1
  for (const item of SCENARIOS) {
    const scenario = await prisma.scenario.upsert({
      where: { slug: item.slug },
      // Original GrowthLab scenarios are archived: kept for old campaigns, hidden from the catalogue.
      update: { title: item.title, status: 'ARCHIVED' },
      create: {
        slug: item.slug,
        title: item.title,
        status: 'ARCHIVED',
      },
    });

    await prisma.scenarioVersion.upsert({
      where: {
        scenarioId_version: {
          scenarioId: scenario.id,
          version: 1,
        },
      },
      update: {
        title: item.title,
        summary: item.summary,
        industry: item.industry,
        difficulty: item.difficulty,
        durationDays: item.durationDays,
        totalBudget: item.totalBudget,
        learningOutcome: item.learningOutcome,
        config: JSON.stringify(item.config),
        publishedAt: new Date(),
      },
      create: {
        scenarioId: scenario.id,
        version: 1,
        title: item.title,
        summary: item.summary,
        industry: item.industry,
        difficulty: item.difficulty,
        durationDays: item.durationDays,
        totalBudget: item.totalBudget,
        learningOutcome: item.learningOutcome,
        config: JSON.stringify(item.config),
        publishedAt: new Date(),
      },
    });

    console.log(`Seeded scenario: ${item.title} (${item.slug})`);
  }

  // 4. India D2C briefs (3 categories × 4 situations)
  for (const brief of BRIEFS) {
    const scenario = await prisma.scenario.upsert({
      where: { slug: brief.slug },
      update: { title: brief.title, status: 'PUBLISHED' },
      create: { slug: brief.slug, title: brief.title, status: 'PUBLISHED' },
    });
    const version = {
      title: brief.title,
      summary: brief.summary,
      industry: brief.category,
      difficulty: brief.difficulty,
      durationDays: brief.config.durationDays,
      totalBudget: brief.config.totalBudget,
      learningOutcome: brief.learningOutcome,
      config: JSON.stringify(brief.config),
      publishedAt: new Date(),
    };
    await prisma.scenarioVersion.upsert({
      where: { scenarioId_version: { scenarioId: scenario.id, version: 1 } },
      update: version,
      create: { scenarioId: scenario.id, version: 1, ...version },
    });
    console.log(`Seeded brief: ${brief.title} (${brief.slug})`);
  }

  console.log('Seeding complete!');
}

main()
  .catch((e) => {
    console.error(e);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
