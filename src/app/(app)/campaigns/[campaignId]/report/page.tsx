'use client';

import { useEffect, useState, use } from 'react';
import { FinalScorecard } from '@/components/campaign/final-scorecard';
import { MetricTrendChart } from '@/components/campaign/metric-trend-chart';

export default function CampaignReportPage({
  params,
}: {
  params: Promise<{ campaignId: string }>;
}) {
  const { campaignId } = use(params);
  const [report, setReport] = useState<any | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    fetch(`/api/campaigns/${campaignId}/report`)
      .then(res => res.json())
      .then(data => {
        if (data.scoreBreakdown) setReport(data);
      })
      .catch(err => console.error(err))
      .finally(() => setLoading(false));
  }, [campaignId]);

  if (loading) {
    return <div className="text-center py-12 text-xs text-text-tertiary">Loading final report & debrief...</div>;
  }

  if (!report) {
    return (
      <div className="text-center py-12 text-xs text-danger">
        Report unavailable. Campaign must be completed before viewing report.
      </div>
    );
  }

  return (
    <div className="max-w-6xl mx-auto space-y-8 animate-fade-in pb-12">
      <div>
        <span className="text-xs font-semibold text-brand-400 bg-brand-500/10 px-3 py-1 rounded-full uppercase tracking-wider">
          Final Debrief & Report
        </span>
        <h1 className="text-3xl font-extrabold text-text-primary mt-2">{report.campaign.title}</h1>
        <p className="text-text-secondary text-sm mt-1">
          Review your final score, grade, causal decision evaluations, and revealed hidden drivers.
        </p>
      </div>

      <FinalScorecard
        scoreBreakdown={report.scoreBreakdown}
        debrief={report.debrief}
        campaignId={campaignId}
      />

      <div className="pt-6">
        <h3 className="text-lg font-bold text-text-primary mb-4">Full Campaign Performance Trend</h3>
        <MetricTrendChart days={report.snapshots} />
      </div>
    </div>
  );
}
