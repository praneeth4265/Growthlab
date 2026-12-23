import type { D2cDayResult, DaySnapshot, LearningPhase } from '@/domain/simulation/types';

/** One finished day, as the board shows it. */
export interface RunDay {
  dayNumber: number;
  spend: number; impressions: number; reach: number; clicks: number; purchases: number; revenue: number;
  cpm: number; ctrPercent: number; cpc: number; conversionRatePercent: number; cpa: number | null; roas: number; frequency: number;
  learningPhase: LearningPhase | null;
  store: D2cDayResult | null;
}

/** From the engine's own record of a day, as the demo and the report hold it. */
export const toRunDay = (d: DaySnapshot): RunDay => ({ ...d, learningPhase: d.hiddenState?.learning?.phase ?? null, store: d.d2c ?? null });

export const inr = (n: number) => `${n < 0 ? '−' : ''}₹${Math.abs(Math.round(n)).toLocaleString('en-IN')}`;
const count = (n: number) => Math.round(n).toLocaleString('en-IN');
const times = (n: number) => `${n.toFixed(2)}×`;
const percent = (n: number) => `${n.toFixed(2)}%`;

export interface Metric { key: string; label: string; meaning: string; get: (d: RunDay) => number | null; show: (n: number) => string }

export const PROFIT: Metric = {
  key: 'profit', label: 'Profit after ads', meaning: 'Money from delivered orders, minus every cost, minus ad spend.',
  get: d => d.store?.deliveredProfit ?? null, show: inr,
};

export const METRICS: Metric[] = [
  { key: 'roas', label: 'ROAS', meaning: 'Revenue the platform reports, divided by ad spend.', get: d => d.roas, show: times },
  { key: 'cpa', label: 'Cost per purchase (CPA)', meaning: 'Ad spend divided by purchases.', get: d => d.cpa, show: inr },
  { key: 'purchases', label: 'Purchases', meaning: 'Orders the platform says came from ads.', get: d => d.purchases, show: count },
  { key: 'revenue', label: 'Revenue', meaning: 'Purchases multiplied by the average order value.', get: d => d.revenue, show: inr },
  { key: 'cvr', label: 'Conversion rate (CVR)', meaning: 'Purchases divided by clicks.', get: d => d.conversionRatePercent, show: percent },
  { key: 'clicks', label: 'Clicks', meaning: 'How many times someone clicked the ads.', get: d => d.clicks, show: count },
  { key: 'ctr', label: 'Click rate (CTR)', meaning: 'Clicks divided by impressions.', get: d => d.ctrPercent, show: percent },
  { key: 'cpc', label: 'Cost per click (CPC)', meaning: 'Ad spend divided by clicks.', get: d => d.cpc, show: n => `₹${n.toFixed(2)}` },
  { key: 'cpm', label: 'Cost per 1,000 views (CPM)', meaning: 'Ad spend divided by impressions, times 1,000.', get: d => d.cpm, show: inr },
  { key: 'impressions', label: 'Impressions', meaning: 'How many times the ads were shown.', get: d => d.impressions, show: count },
  { key: 'reach', label: 'Reach', meaning: 'How many different people saw the ads.', get: d => d.reach, show: count },
  { key: 'frequency', label: 'Frequency', meaning: 'Times each person saw the ads, on average.', get: d => d.frequency, show: times },
  { key: 'spend', label: 'Ad spend', meaning: 'What the ads cost that day.', get: d => d.spend, show: inr },
];

export const PHASE: Record<LearningPhase, string> = { ACTIVE: 'learning finished', LEARNING: 'still learning', LEARNING_LIMITED: 'learning limited' };
