// ─── The 10 paid-ads diagnosis cases ─────────────────────────────────────────
// Each case is a seeded run of the same engine with one hidden root cause.
// Prompts quote numbers from the run. `validate` proves the data shows the cause.

import { buildBrief } from '../briefs/catalogue';
import { pixelBreakEvent, tier3RtoSurgeEvent } from '../simulation/d2c';
import { startingBreakEven } from '../simulation/d2c';
import type { CampaignConfigSnapshot, D2cCategory, DaySnapshot, EventDefinition } from '../simulation/types';
import type { Situation } from '../briefs/catalogue';
import type { CaseDefinition, CaseRun, RootCauseOption, ActionOption } from './types';

// ─── Helpers ─────────────────────────────────────────────────────────────────

const clone = <T>(x: T): T => JSON.parse(JSON.stringify(x)) as T;

/** A brief's config, copied, with the ad set already out of learning. */
function activeConfig(category: D2cCategory, situation: Situation, patch?: (c: CampaignConfigSnapshot) => void): CampaignConfigSnapshot {
  const cfg = clone(buildBrief(category, situation).config);
  cfg.initialHiddenState.learningDays = 7;
  cfg.initialHiddenState.learning = { phase: 'ACTIVE', eventWindow: [], daysInPhase: 14 };
  patch?.(cfg);
  return cfg;
}

const between = (run: CaseRun, from: number, to: number) => run.snapshots.filter(d => d.dayNumber >= from && d.dayNumber <= to);
const total = (days: DaySnapshot[], f: (d: DaySnapshot) => number) => days.reduce((s, d) => s + f(d), 0);
const perDay = (days: DaySnapshot[], f: (d: DaySnapshot) => number) => (days.length ? total(days, f) / days.length : 0);
const ratio = (days: DaySnapshot[], num: (d: DaySnapshot) => number, den: (d: DaySnapshot) => number) => {
  const d = total(days, den);
  return d > 0 ? total(days, num) / d : 0;
};
const roas = (days: DaySnapshot[]) => ratio(days, d => d.revenue, d => d.spend);
const cpm = (days: DaySnapshot[]) => ratio(days, d => d.spend * 1000, d => d.impressions);
const ctr = (days: DaySnapshot[]) => ratio(days, d => d.clicks * 100, d => d.impressions);
const cvr = (days: DaySnapshot[]) => ratio(days, d => (d.d2c?.orders ?? d.purchases) * 100, d => d.clicks);
const orders = (d: DaySnapshot) => d.d2c?.orders ?? d.purchases;
const profit = (d: DaySnapshot) => d.d2c?.deliveredProfit ?? 0;
const trueCpa = (days: DaySnapshot[]) => ratio(days, d => d.spend, orders);

const inr = (n: number) => `${n < 0 ? '−' : ''}₹${Math.abs(Math.round(n)).toLocaleString('en-IN')}`;
const x2 = (n: number) => n.toFixed(2);
const fail = (cond: boolean, msg: string) => (cond ? [] : [msg]);

function competitorSaleEvent(day: number, durationDays: number): EventDefinition {
  return {
    key: 'competitor_sale',
    triggerType: 'SCHEDULED',
    scheduledDay: day,
    stateDelta: { competitionPressure: 35 },
    durationDays,
    visibleHeadline: 'A large competitor launched a 40%-off sale across Instagram-style feeds.',
  };
}

function checkoutFrictionEvent(day: number, durationDays: number): EventDefinition {
  return {
    key: 'checkout_friction',
    triggerType: 'SCHEDULED',
    scheduledDay: day,
    stateDelta: { landingPageQuality: -40 },
    durationDays,
    visibleHeadline: 'Shoppers are posting about errors on the payment page.',
  };
}

// Shared distractor causes (wording reused across cases).
const tracking = (why: string): RootCauseOption => ({ id: 'tracking', text: 'The ad platform is under-counting purchases (tracking problem)', correct: false, why });
const fatigue = (why: string): RootCauseOption => ({ id: 'fatigue', text: 'The creative is fatigued: people have seen it too often', correct: false, why });
const auction = (why: string): RootCauseOption => ({ id: 'auction', text: 'Auction costs rose (more competition for the same people)', correct: false, why });
const landing = (why: string): RootCauseOption => ({ id: 'landing', text: 'The landing page or checkout is losing buyers', correct: false, why });

// ─── Cases ───────────────────────────────────────────────────────────────────

const C1: CaseDefinition = {
  slug: 'roas-that-lost-money',
  code: 'C1',
  title: 'The ROAS that lost money',
  skill: 'BREAK_EVEN',
  difficulty: 'EASY',
  seed: 'case-c1',
  setup: () => ({
    config: activeConfig('FASHION', 'PROFIT_FIX', c => {
      c.initialHiddenState.creativeQuality = 64;
      c.initialHiddenState.landingPageQuality = 64;
      c.d2c!.attributionFactor = 1;
    }),
    days: 10,
    script: {},
  }),
  prompt: run => {
    const days = between(run, 1, 10);
    return `Over 10 days the ads dashboard shows ROAS of ${x2(roas(days))}×, well above the 2× the founder calls healthy. Finance says the brand made ${inr(total(days, profit))} on these orders after ad spend. Which is right, and what do you do?`;
  },
  roles: { economics: 'KEY', cod: 'KEY', store: 'KEY', creative: 'DISTRACTOR', reach: 'DISTRACTOR' },
  rootCauses: [
    { id: 'cod_rto', text: 'Cash-on-delivery returns and costs push the true break-even ROAS above today’s ROAS', correct: true, why: 'Most orders are COD to smaller towns. Returns, reverse shipping and the COD fee mean each placed order earns far less than its price.', supportedBy: ['economics', 'cod', 'store'] },
    { id: 'naive', text: 'ROAS is below the simple break-even (price minus product, packaging and shipping)', correct: false, why: 'ROAS is above the naive break-even. That calculation ignores GST, returns and the COD fee, which is exactly why it misleads.' },
    fatigue('Click-through rate is steady and the creative is recent.'),
    tracking('Reported purchases are close to store orders here.'),
  ],
  actions: [
    { id: 'fix_mix', text: 'Push prepaid (5% off for paying online) and shift targeting toward metros and Tier 1, then judge on delivered profit', rating: 'BEST', why: 'This attacks the cause: fewer COD orders and fewer small-town returns raise contribution per order.' },
    { id: 'trim', text: 'Cut the budget by 20% while you fix unit economics', rating: 'ACCEPTABLE', why: 'Limits losses, but does not fix why each order loses money.' },
    { id: 'scale', text: 'Raise the budget 40%: ROAS is above 2×', rating: 'HARMFUL', why: 'Scaling a campaign that loses money on every delivered order loses money faster.' },
  ],
  reveal: run => {
    const be = startingBreakEven(run.config)!;
    return `True break-even ROAS for this brand is ${x2(be.trueBreakEvenRoas!)}× against a naive ${x2(be.naiveBreakEvenRoas!)}×. With ${Math.round(be.codShare * 100)}% COD and about ${Math.round(be.blendedRtoRate * 100)}% of orders returned, a placed order earns ${inr(be.contributionPerOrder)} before ads.`;
  },
  validate: run => {
    const days = between(run, 1, 10);
    const be = startingBreakEven(run.config)!;
    return [
      ...fail(roas(days) > be.naiveBreakEvenRoas!, 'ROAS should beat the naive break-even'),
      ...fail(total(days, profit) < 0, 'Delivered profit should be negative'),
      ...fail(roas(days) > 2, 'ROAS should look healthy (above 2×)'),
    ];
  },
};

const C2: CaseDefinition = {
  slug: 'roas-fell-overnight',
  code: 'C2',
  title: 'ROAS fell overnight',
  skill: 'TRACKING',
  difficulty: 'EASY',
  seed: 'case-c2',
  setup: () => ({
    config: activeConfig('FASHION', 'LAUNCH', c => { c.eventDefinitions = [pixelBreakEvent(6, 4, 0.4)]; }),
    days: 9,
    script: {},
  }),
  prompt: run => `Platform ROAS fell from ${x2(roas(between(run, 1, 5)))}× on days 1–5 to ${x2(roas(between(run, 6, 9)))}× on days 6–9. Nobody changed the campaign. The founder wants to cut spend today.`,
  roles: { store: 'KEY', news: 'KEY', reach: 'DISTRACTOR', creative: 'DISTRACTOR' },
  rootCauses: [
    { id: 'tracking', text: 'The ad platform is under-counting purchases (tracking problem)', correct: true, why: 'Store orders stayed steady while reported purchases fell sharply right after the site update. The pixel stopped firing on some orders.', supportedBy: ['store', 'news'] },
    { id: 'demand', text: 'Demand dropped: fewer people want the product', correct: false, why: 'Store orders did not fall, so demand did not drop.' },
    auction('CPM barely moved.'),
    fatigue('Click-through rate is steady.'),
  ],
  actions: [
    { id: 'fix_tracking', text: 'Check pixel and server events since the site update, turn on the Conversions API, and change nothing else until the data is fixed', rating: 'BEST', why: 'Fixes the measurement problem and avoids decisions on bad data.' },
    { id: 'hold', text: 'Hold all changes for two days and compare reported purchases with store orders', rating: 'ACCEPTABLE', why: 'Safe, but leaves the tracking broken and the algorithm optimising on missing events.' },
    { id: 'cut', text: 'Cut the budget by half to stop the losses', rating: 'HARMFUL', why: 'The campaign is selling as before. Cutting spend reacts to a reporting error and loses real sales.' },
  ],
  reveal: run => {
    const broken = between(run, 6, 9);
    return `On days 6–9 the platform reported ${total(broken, d => d.purchases)} purchases while the store received ${total(broken, orders)} orders. A site update broke the pixel on some orders.`;
  },
  validate: run => {
    const before = between(run, 1, 5);
    const after = between(run, 6, 9);
    return [
      ...fail(ratio(after, d => d.purchases, orders) < 0.5, 'Reported/actual should fall below 0.5 after the break'),
      ...fail(Math.abs(perDay(after, orders) / perDay(before, orders) - 1) < 0.3, 'Store orders should stay within 30%'),
      ...fail(roas(after) < roas(before) * 0.7, 'Platform ROAS should fall by 30% or more'),
    ];
  },
};

const C3: CaseDefinition = {
  slug: 'doubled-budget-cpa-exploded',
  code: 'C3',
  title: 'Doubled the budget, CPA exploded',
  skill: 'BUDGET_LEARNING',
  difficulty: 'MEDIUM',
  seed: 'case-c3',
  setup: () => ({
    config: activeConfig('FASHION', 'SCALE', c => {
      c.totalBudget = 300000;
      c.initialHiddenState.audienceSize = 900000;
      c.initialHiddenState.cumulativeReach = 270000;
      c.initialHiddenState.cumulativeImpressions = 648000;
    }),
    days: 10,
    script: {
      4: { type: 'ADJUST_BUDGET', payload: { type: 'ADJUST_BUDGET', changePercent: 40 } },
      5: { type: 'ADJUST_BUDGET', payload: { type: 'ADJUST_BUDGET', changePercent: 40 } },
    },
  }),
  prompt: run => `The founder asked to double spend, and the daily budget went from about ${inr(between(run, 1, 4)[0].spend)} to about ${inr(run.snapshots[run.snapshots.length - 1].spend)}. Cost per order rose from ${inr(trueCpa(between(run, 1, 4)))} on days 1–4 to ${inr(trueCpa(between(run, 6, 10)))} on days 6–10.`,
  roles: { changes: 'KEY', learning: 'KEY', reach: 'KEY', news: 'DISTRACTOR', cod: 'DISTRACTOR' },
  rootCauses: [
    { id: 'learning_reset', text: 'Two budget jumps of 40% restarted the learning phase', correct: true, why: 'Each jump above 20% is a significant edit: learning restarted and delivery was unstable while it relearned.', supportedBy: ['changes', 'learning'] },
    { id: 'saturation', text: 'The audience is small and already heavily reached', correct: true, why: 'A large share of the audience had already seen the ads, so extra budget bought repeat impressions, not new buyers.', supportedBy: ['reach'] },
    auction('No market event raised auction prices; CPM rose mainly from learning and budget pressure.'),
    tracking('Reported purchases track store orders as usual.'),
  ],
  actions: [
    { id: 'stepwise', text: 'Scale in steps of 20% or less, broaden the audience, and let learning finish between steps', rating: 'BEST', why: 'Grows spend without constant resets and gives the extra budget new people to reach.' },
    { id: 'hold', text: 'Hold the new budget steady and wait for learning to exit', rating: 'ACCEPTABLE', why: 'Stops further resets, but the audience is still too small for this budget.' },
    { id: 'whiplash', text: 'Cut the budget back to the old level today and launch a new creative and audience at the same time', rating: 'HARMFUL', why: 'Three significant edits at once restart learning again and make it impossible to tell what worked.' },
  ],
  reveal: run => `Budget rose 40% on two consecutive days (decided at the end of days 4 and 5), restarting learning each time, into an audience where ${Math.round((run.snapshots[3].hiddenState.cumulativeReach / run.snapshots[3].hiddenState.audienceSize) * 100)}% of people had already been reached.`,
  validate: run => [
    ...fail(run.decisions.length === 2, 'Both budget increases should apply'),
    ...fail(run.snapshots[4].hiddenState.learning?.phase === 'LEARNING', 'Learning should restart after the budget jump'),
    ...fail(trueCpa(between(run, 6, 10)) > trueCpa(between(run, 1, 4)) * 1.15, 'Cost per order should rise 15% or more'),
  ],
};

const C4: CaseDefinition = {
  slug: 'hero-creative-dying',
  code: 'C4',
  title: 'The hero creative is dying',
  skill: 'CREATIVE_FATIGUE',
  difficulty: 'EASY',
  seed: 'case-c4',
  setup: () => ({
    config: activeConfig('FASHION', 'SCALE', c => {
      c.initialHiddenState.audienceSize = 600000;
      c.initialHiddenState.cumulativeReach = 240000;
      c.initialHiddenState.cumulativeImpressions = 384000;
    }),
    days: 12,
    script: {},
  }),
  prompt: run => `Click-through rate fell from ${x2(ctr(between(run, 1, 3)))}% on days 1–3 to ${x2(ctr(between(run, 10, 12)))}% on days 10–12. Budget and targeting have not changed.`,
  roles: { creative: 'KEY', reach: 'KEY', platform: 'KEY', economics: 'DISTRACTOR', cod: 'DISTRACTOR' },
  rootCauses: [
    { id: 'fatigue', text: 'The creative is fatigued: people have seen it too often', correct: true, why: 'The same ad has run for weeks and frequency keeps climbing. Clicks fall as people tune it out.', supportedBy: ['creative', 'reach', 'platform'] },
    auction('CPM is broadly steady.'),
    landing('Conversion rate after the click is steady; the drop is in clicks.'),
    tracking('Clicks are counted by the platform directly; the fall is real.'),
  ],
  actions: [
    { id: 'refresh', text: 'Launch new creative with fresh hooks and angles', rating: 'BEST', why: 'Directly treats fatigue. Expect a short learning restart, which is worth it here.' },
    { id: 'broaden', text: 'Broaden the audience to reach new people with the same ad', rating: 'ACCEPTABLE', why: 'Lowers frequency for a while, but the ad itself is still worn out.' },
    { id: 'scale', text: 'Raise the budget 40% to win back volume', rating: 'HARMFUL', why: 'More spend on a fatigued ad pushes frequency higher and costs more per order.' },
  ],
  reveal: run => `The ad had been live for ${run.snapshots[0].hiddenState.creativeAgeDays} days at the start and frequency reached ${x2(run.snapshots[run.snapshots.length - 1].frequency)}. Nothing else changed.`,
  validate: run => [
    ...fail(ctr(between(run, 10, 12)) < ctr(between(run, 1, 3)) * 0.85, 'CTR should fall 15% or more'),
    ...fail(run.snapshots[11].frequency > run.snapshots[0].frequency, 'Frequency should rise'),
  ],
};

const C5: CaseDefinition = {
  slug: 'diwali-week',
  code: 'C5',
  title: 'Diwali week',
  skill: 'BUDGET_LEARNING',
  difficulty: 'HARD',
  seed: 'case-c5',
  setup: () => ({
    config: activeConfig('FASHION', 'FESTIVE', c => {
      c.eventDefinitions = c.eventDefinitions.map(e => (e.key === 'tier3_rto_surge' ? tier3RtoSurgeEvent(8, 4, 150) : e));
    }),
    days: 12,
    script: {},
  }),
  prompt: run => `During the festive fortnight, profit after ads went from ${inr(perDay(between(run, 1, 4), profit))} a day on days 1–4 to ${inr(perDay(between(run, 5, 12), profit))} a day on days 5–12. The team says “Diwali is just expensive”.`,
  roles: { platform: 'KEY', news: 'KEY', cod: 'KEY', creative: 'DISTRACTOR', learning: 'DISTRACTOR' },
  rootCauses: [
    { id: 'festive_cpm', text: 'Festive auction pressure pushed CPM up', correct: true, why: 'Every brand bids for the same shoppers in festive weeks, so impressions cost much more.', supportedBy: ['platform', 'news'] },
    { id: 'tier3_rto', text: 'Delivery problems in smaller towns raised returns', correct: true, why: 'Courier delays in smaller towns turned more COD orders into returns, cutting delivered profit.', supportedBy: ['cod', 'news'] },
    fatigue('Click-through rate holds up during the period.'),
    tracking('Reported purchases track store orders.'),
  ],
  actions: [
    { id: 'protect', text: 'Hold the budget flat, shift targeting toward metros and Tier 1 while couriers struggle, and judge each day on delivered profit', rating: 'BEST', why: 'Accepts the festive auction but avoids paying for orders likely to come back.' },
    { id: 'trim', text: 'Trim the budget by 20% on the most expensive days', rating: 'ACCEPTABLE', why: 'Reduces exposure to peak CPM, but ignores the returns problem.' },
    { id: 'chase', text: 'Raise the budget 40% to capture festive demand', rating: 'HARMFUL', why: 'Buys more of the most expensive, most-returned orders and restarts learning.' },
  ],
  reveal: run => `CPM averaged ${inr(cpm(between(run, 1, 4)))} on days 1–4 and ${inr(cpm(between(run, 5, 9)))} on days 5–9; the modelled return rate rose from ${Math.round(perDay(between(run, 1, 4), d => d.d2c!.rtoRate) * 100)}% to ${Math.round(perDay(between(run, 8, 11), d => d.d2c!.rtoRate) * 100)}% on days 8–11.`,
  validate: run => [
    ...fail(cpm(between(run, 5, 9)) > cpm(between(run, 1, 4)) * 1.25, 'CPM should rise 25% or more in the festive spike'),
    ...fail(perDay(between(run, 8, 11), d => d.d2c!.rtoRate) > perDay(between(run, 1, 4), d => d.d2c!.rtoRate) * 1.25, 'Return rate should rise 25% or more during the surge'),
  ],
};

const C6: CaseDefinition = {
  slug: 'clicks-cheap-sales-flat',
  code: 'C6',
  title: 'Clicks are cheap, sales are flat',
  skill: 'METRIC_DIAGNOSIS',
  difficulty: 'EASY',
  seed: 'case-c6',
  setup: () => ({
    config: activeConfig('BEAUTY', 'LAUNCH', c => { c.eventDefinitions = [checkoutFrictionEvent(5, 8)]; }),
    days: 10,
    script: {},
  }),
  prompt: run => `Clicks are steady at about ${Math.round(perDay(run.snapshots, d => d.clicks))} a day and cost per click has not moved, but orders fell from ${Math.round(perDay(between(run, 1, 4), orders))} a day on days 1–4 to ${Math.round(perDay(between(run, 5, 10), orders))} a day on days 5–10.`,
  roles: { platform: 'KEY', news: 'KEY', reach: 'DISTRACTOR', creative: 'DISTRACTOR' },
  rootCauses: [
    { id: 'landing', text: 'The landing page or checkout is losing buyers', correct: true, why: 'Clicks are unchanged but conversion rate fell sharply, and shoppers are reporting payment errors. The problem is after the click.', supportedBy: ['platform', 'news'] },
    fatigue('Click-through rate is steady, so people still respond to the ad.'),
    auction('CPM and cost per click are steady.'),
    { id: 'audience', text: 'The audience is the wrong fit', correct: false, why: 'Targeting did not change and conversion was healthy on days 1–4.' },
  ],
  actions: [
    { id: 'fix_checkout', text: 'Fix the landing page and checkout before changing anything in the ads', rating: 'BEST', why: 'The ads are doing their job; the store is losing the buyers.' },
    { id: 'pause', text: 'Cut or pause spend until checkout is fixed', rating: 'ACCEPTABLE', why: 'Stops paying for clicks that cannot convert, but loses momentum and learning.' },
    { id: 'new_creative', text: 'Launch new creative to get better clicks', rating: 'HARMFUL', why: 'Clicks were never the problem, and new creative restarts learning.' },
  ],
  reveal: run => `Conversion rate fell from ${x2(cvr(between(run, 1, 4)))}% to ${x2(cvr(between(run, 5, 10)))}% while click-through rate stayed at about ${x2(ctr(run.snapshots))}%. A payment-page error started on day 5.`,
  validate: run => [
    ...fail(Math.abs(ctr(between(run, 5, 10)) / ctr(between(run, 1, 4)) - 1) < 0.15, 'CTR should stay within 15%'),
    ...fail(cvr(between(run, 5, 10)) < cvr(between(run, 1, 4)) * 0.75, 'Conversion rate should fall 25% or more'),
  ],
};

const C7: CaseDefinition = {
  slug: 'cpm-jumped',
  code: 'C7',
  title: 'CPM jumped and nothing changed',
  skill: 'METRIC_DIAGNOSIS',
  difficulty: 'MEDIUM',
  seed: 'case-c7',
  setup: () => ({
    config: activeConfig('NUTRACEUTICALS', 'LAUNCH', c => { c.eventDefinitions = [competitorSaleEvent(5, 6)]; }),
    days: 10,
    script: {},
  }),
  prompt: run => `CPM rose from ${inr(cpm(between(run, 1, 4)))} on days 1–4 to ${inr(cpm(between(run, 5, 10)))} on days 5–10. The client wants new ads today.`,
  roles: { platform: 'KEY', news: 'KEY', creative: 'DISTRACTOR', reach: 'DISTRACTOR' },
  rootCauses: [
    { id: 'auction', text: 'Auction costs rose (more competition for the same people)', correct: true, why: 'A big competitor sale pushed up bids for the same shoppers. CTR held steady, so the ads still work.', supportedBy: ['platform', 'news'] },
    fatigue('CTR is steady and the creative is recent; fatigue shows up as falling clicks.'),
    tracking('Purchases track store orders.'),
    landing('Conversion rate after the click is steady.'),
  ],
  actions: [
    { id: 'hold', text: 'Keep the creative; hold or slightly trim budget and judge on cost per order against break-even until the sale ends', rating: 'BEST', why: 'The cause is outside the account and temporary. Changing working ads would only add a learning reset.' },
    { id: 'trim', text: 'Trim the budget by up to 20% while the competitor sale runs', rating: 'ACCEPTABLE', why: 'Reasonable cost control, though it may give up profitable orders.' },
    { id: 'rebuild', text: 'Replace the creative and change the audience now', rating: 'HARMFUL', why: 'Treats a market problem as a creative problem and restarts learning twice.' },
  ],
  reveal: run => `A competitor sale ran from day 5. CTR stayed around ${x2(ctr(run.snapshots))}% throughout; only auction cost changed.`,
  validate: run => [
    ...fail(cpm(between(run, 5, 10)) > cpm(between(run, 1, 4)) * 1.15, 'CPM should rise 15% or more'),
    ...fail(Math.abs(ctr(between(run, 5, 10)) / ctr(between(run, 1, 4)) - 1) < 0.15, 'CTR should stay within 15%'),
  ],
};

const C8: CaseDefinition = {
  slug: 'tier-3-expansion-backfired',
  code: 'C8',
  title: 'The Tier 3 expansion backfired',
  skill: 'BREAK_EVEN',
  difficulty: 'MEDIUM',
  seed: 'case-c8',
  setup: () => ({
    config: activeConfig('BEAUTY', 'LAUNCH'),
    days: 12,
    script: {
      2: { type: 'SHIFT_TIER_MIX', payload: { type: 'SHIFT_TIER_MIX', direction: 'TOWARD_TIER_2_3' } },
      7: { type: 'SHIFT_TIER_MIX', payload: { type: 'SHIFT_TIER_MIX', direction: 'TOWARD_TIER_2_3' } },
    },
  }),
  prompt: run => `The team expanded into smaller towns on days 2 and 7, expecting cheap reach. CPM barely moved (${inr(cpm(between(run, 1, 2)))} → ${inr(cpm(between(run, 8, 12)))}), and profit after ads went from ${inr(perDay(between(run, 1, 2), profit))} a day to ${inr(perDay(between(run, 8, 12), profit))} a day.`,
  roles: { cod: 'KEY', changes: 'KEY', store: 'KEY', learning: 'KEY', creative: 'DISTRACTOR', news: 'DISTRACTOR' },
  rootCauses: [
    { id: 'tier_rto', text: 'Orders from smaller towns come back far more often, so delivered profit fell', correct: true, why: 'Tier 2/3 orders are returned more often. Slightly cheaper impressions did not cover the extra returns.', supportedBy: ['cod', 'changes', 'store'] },
    { id: 'geo_learning', text: 'Each targeting change restarted the learning phase', correct: true, why: 'Changing geo targeting is a significant edit: learning restarted twice, with weaker efficiency each time.', supportedBy: ['changes', 'learning'] },
    auction('CPM did not rise.'),
    fatigue('Click-through rate is not the issue.'),
    tracking('Reported purchases track store orders.'),
  ],
  actions: [
    { id: 'rebalance', text: 'Shift targeting back toward metros and Tier 1, and push prepaid for small-town orders', rating: 'BEST', why: 'Cuts the returns that are eating the margin while keeping some reach.' },
    { id: 'prepaid', text: 'Push prepaid to cut COD returns, but keep the current targeting', rating: 'ACCEPTABLE', why: 'Helps, but the mix is still heavy on the highest-return towns.' },
    { id: 'expand', text: 'Expand further into Tier 3 because impressions are cheap', rating: 'HARMFUL', why: 'Cheap impressions are worthless if the orders come back.' },
  ],
  reveal: run => `The modelled return rate rose from ${Math.round(perDay(between(run, 1, 2), d => d.d2c!.rtoRate) * 100)}% to ${Math.round(perDay(between(run, 8, 12), d => d.d2c!.rtoRate) * 100)}% as traffic moved to Tier 2/3 towns.`,
  validate: run => [
    ...fail(run.decisions.length === 2, 'Both tier shifts should apply'),
    ...fail(perDay(between(run, 8, 12), d => d.d2c!.rtoRate) > perDay(between(run, 1, 2), d => d.d2c!.rtoRate) * 1.1, 'Return rate should rise'),
    ...fail(cpm(between(run, 8, 12)) < cpm(between(run, 1, 2)) * 1.05, 'CPM should not rise materially'),
    ...fail(run.snapshots[2].hiddenState.learning?.phase === 'LEARNING', 'Learning should restart after the first shift'),
    ...fail(perDay(between(run, 8, 12), profit) < perDay(between(run, 1, 2), profit), 'Profit per day should fall'),
  ],
};

const C9: CaseDefinition = {
  slug: 'stuck-in-learning-limited',
  code: 'C9',
  title: 'Stuck in Learning Limited',
  skill: 'BUDGET_LEARNING',
  difficulty: 'MEDIUM',
  seed: 'case-c9',
  setup: () => {
    const cfg = clone(buildBrief('NUTRACEUTICALS', 'LAUNCH').config);
    cfg.baselineDailyBudget = 3000;
    cfg.totalBudget = 42000;
    cfg.initialHiddenState.dailyBudget = 3000;
    return { config: cfg, days: 10, script: {} };
  },
  prompt: run => `Ten days in, the ad set says “Learning Limited”. It gets about ${Math.round(perDay(run.snapshots, d => d.purchases))} reported purchases a day on a ${inr(run.config.baselineDailyBudget)} daily budget.`,
  roles: { learning: 'KEY', economics: 'KEY', creative: 'DISTRACTOR', news: 'DISTRACTOR' },
  rootCauses: [
    { id: 'too_few_events', text: 'Too few optimisation events: the budget cannot buy ~50 purchases a week', correct: true, why: 'At this cost per purchase, the budget buys well under 50 purchases in 7 days, so the ad set cannot exit learning.', supportedBy: ['learning', 'economics'] },
    fatigue('The creative is new.'),
    tracking('Some purchases are missed, but even all store orders fall short of 50 a week.'),
    { id: 'broad', text: 'The audience is too broad', correct: false, why: 'Audience size is not the constraint; event volume is.' },
  ],
  actions: [
    { id: 'budget', text: 'Raise the budget toward the level needed for ~50 events a week, in steps of 20% or less', rating: 'BEST', why: 'More budget means more events; small steps avoid restarting learning.' },
    { id: 'capi', text: 'Turn on the Conversions API to recover missed purchase events', rating: 'ACCEPTABLE', why: 'Recovers some events and improves the signal, but cannot close a gap this large on its own.' },
    { id: 'churn', text: 'Change the creative and audience every day until it exits', rating: 'HARMFUL', why: 'Each change restarts learning, so it can never collect 50 events.' },
  ],
  reveal: run => {
    const be = startingBreakEven(run.config)!;
    return `At break-even cost per purchase (${inr(be.contributionPerOrder)}), about ${inr((be.contributionPerOrder * 50) / 7)} a day is needed for 50 events a week. The budget was ${inr(run.config.baselineDailyBudget)}.`;
  },
  validate: run => [
    ...fail(run.snapshots.slice(6).every(d => d.hiddenState.learning?.phase === 'LEARNING_LIMITED'), 'Should be Learning Limited from day 7'),
  ],
};

const C10: CaseDefinition = {
  slug: 'discount-that-hurt-profit',
  code: 'C10',
  title: 'The discount that hurt profit',
  skill: 'BREAK_EVEN',
  difficulty: 'MEDIUM',
  seed: 'case-c10-s4',
  setup: () => ({
    config: activeConfig('FASHION', 'LAUNCH'),
    days: 10,
    script: { 3: { type: 'LAUNCH_OFFER', payload: { type: 'LAUNCH_OFFER', discountPercent: 20 } } },
  }),
  prompt: run => `A 20% sitewide sale ran on days 4–7. Orders went from ${Math.round(perDay(between(run, 1, 3), orders))} to ${Math.round(perDay(between(run, 4, 7), orders))} a day, and the team wants to run it again.`,
  roles: { economics: 'KEY', store: 'KEY', changes: 'KEY', reach: 'DISTRACTOR', news: 'DISTRACTOR' },
  rootCauses: [
    { id: 'discount_margin', text: 'The discount cut contribution per order by more than it raised orders', correct: true, why: 'A 20% price cut comes almost entirely out of margin. More orders at a much lower contribution earned less in total.', supportedBy: ['economics', 'store', 'changes'] },
    fatigue('Clicks are not the issue.'),
    tracking('Reported purchases track store orders.'),
    auction('CPM did not change materially.'),
  ],
  actions: [
    { id: 'end_sale', text: 'End the sitewide discount; if needed, use a small prepaid-only nudge instead', rating: 'BEST', why: 'Restores margin; a prepaid nudge targets the costliest orders instead of discounting everyone.' },
    { id: 'trim', text: 'Keep the sale but cut the budget until margins recover', rating: 'ACCEPTABLE', why: 'Limits losses but keeps selling at a weak margin.' },
    { id: 'extend', text: 'Extend the sale and raise the budget because orders are up', rating: 'HARMFUL', why: 'More orders at a loss-making price lose more money.' },
  ],
  reveal: run => {
    const before = between(run, 1, 3);
    const during = between(run, 4, 7);
    const cpo = (days: DaySnapshot[]) => ratio(days, d => d.d2c!.deliveredContribution, orders);
    return `Contribution per order fell from ${inr(cpo(before))} to ${inr(cpo(during))} during the sale, while profit after ads went from ${inr(perDay(before, profit))} to ${inr(perDay(during, profit))} a day.`;
  },
  validate: run => {
    const before = between(run, 1, 3);
    const during = between(run, 4, 7);
    const cpo = (days: DaySnapshot[]) => ratio(days, d => d.d2c!.deliveredContribution, orders);
    return [
      ...fail(perDay(during, orders) > perDay(before, orders), 'Orders should rise during the sale'),
      ...fail(cpo(during) < cpo(before) * 0.75, 'Contribution per order should fall 25% or more'),
      ...fail(perDay(during, profit) < perDay(before, profit), 'Profit per day should fall'),
    ];
  },
};

export const CASES: CaseDefinition[] = [C1, C2, C3, C4, C5, C6, C7, C8, C9, C10];

export function getCase(slug: string): CaseDefinition | undefined {
  return CASES.find(c => c.slug === slug);
}

// Keep ActionOption referenced for readers of this file: every case lists exactly one BEST action.
export type { ActionOption };
