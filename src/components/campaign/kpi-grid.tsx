'use client';

import { KpiCard } from './kpi-card';
import { formatCurrency, formatPercent, formatMultiplier } from '@/domain/simulation/metrics';

interface KpiGridProps {
  currentDayData: {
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
  };
  previousDayData?: {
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
  };
  currency?: string;
}

export function KpiGrid({ currentDayData: cur, previousDayData: prev, currency = 'INR' }: KpiGridProps) {
  return (
    <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-7 gap-3">
      <KpiCard
        label="ROAS"
        value={formatMultiplier(cur.roas)}
        formula="revenue / spend"
        explanation="Return on Ad Spend: Total revenue divided by daily ad spend. Measures efficiency."
        currentNum={cur.roas}
        previousNum={prev?.roas}
      />
      <KpiCard
        label="CPA"
        value={cur.cpa !== null ? formatCurrency(cur.cpa, currency) : '—'}
        formula="spend / purchases"
        explanation="Cost Per Acquisition: Total spend divided by total purchases. Displays '—' when zero purchases."
        currentNum={cur.cpa ?? undefined}
        previousNum={prev?.cpa ?? undefined}
        invertColor={true}
      />
      <KpiCard
        label="CTR"
        value={formatPercent(cur.ctrPercent)}
        formula="(clicks / impressions) * 100"
        explanation="Click-Through Rate: Percentage of ad impressions that resulted in a click."
        currentNum={cur.ctrPercent}
        previousNum={prev?.ctrPercent}
      />
      <KpiCard
        label="CPC"
        value={formatCurrency(cur.cpc, currency)}
        formula="spend / clicks"
        explanation="Cost Per Click: Average cost for each click on your ad."
        currentNum={cur.cpc}
        previousNum={prev?.cpc}
        invertColor={true}
      />
      <KpiCard
        label="CVR"
        value={formatPercent(cur.conversionRatePercent)}
        formula="(purchases / clicks) * 100"
        explanation="Conversion Rate: Percentage of clicks that resulted in a purchase."
        currentNum={cur.conversionRatePercent}
        previousNum={prev?.conversionRatePercent}
      />
      <KpiCard
        label="CPM"
        value={formatCurrency(cur.cpm, currency)}
        formula="(spend / impressions) * 1000"
        explanation="Cost Per Mille: Average cost for 1,000 ad impressions in the auction."
        currentNum={cur.cpm}
        previousNum={prev?.cpm}
        invertColor={true}
      />
      <KpiCard
        label="Frequency"
        value={formatMultiplier(cur.frequency)}
        formula="impressions / reach"
        explanation="Average number of times each unique person saw your ad."
        currentNum={cur.frequency}
        previousNum={prev?.frequency}
        invertColor={true}
      />

      <KpiCard
        label="Daily Spend"
        value={formatCurrency(cur.spend, currency)}
        formula="sum daily delivery cost"
        explanation="Total ad spend deployed on this simulation day."
        currentNum={cur.spend}
        previousNum={prev?.spend}
      />
      <KpiCard
        label="Impressions"
        value={cur.impressions.toLocaleString()}
        formula="simulated ad views"
        explanation="Total number of times your ad was displayed to users."
        currentNum={cur.impressions}
        previousNum={prev?.impressions}
      />
      <KpiCard
        label="Reach"
        value={cur.reach.toLocaleString()}
        formula="simulated unique people"
        explanation="Total number of unique individuals who saw your ad."
        currentNum={cur.reach}
        previousNum={prev?.reach}
      />
      <KpiCard
        label="Clicks"
        value={cur.clicks.toLocaleString()}
        formula="simulated user clicks"
        explanation="Total number of clicks on your ad."
        currentNum={cur.clicks}
        previousNum={prev?.clicks}
      />
      <KpiCard
        label="Purchases"
        value={cur.purchases.toLocaleString()}
        formula="simulated orders"
        explanation="Total completed purchases attributed to ad clicks."
        currentNum={cur.purchases}
        previousNum={prev?.purchases}
      />
      <KpiCard
        label="Revenue"
        value={formatCurrency(cur.revenue, currency)}
        formula="purchases * averageOrderValue"
        explanation="Total revenue generated from completed purchases."
        currentNum={cur.revenue}
        previousNum={prev?.revenue}
      />
    </div>
  );
}
