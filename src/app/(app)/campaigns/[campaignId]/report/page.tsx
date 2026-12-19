'use client';

import { useEffect, useState, use } from 'react';
import { useRouter } from 'next/navigation';
import { FinalScorecard } from '@/components/campaign/final-scorecard';
import { MetricTrendChart } from '@/components/campaign/metric-trend-chart';
import { RunDebriefPanel } from '@/components/campaign/run-debrief';
import { AiExplanation } from '@/components/campaign/ai-explanation';

export default function CampaignReportPage({
  params,
}: {
  params: Promise<{ campaignId: string }>;
}) {
  const { campaignId } = use(params);
  const router = useRouter();
  const [report, setReport] = useState<any | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  useEffect(() => {
    fetch(`/api/campaigns/${campaignId}/report`)
      .then(async (res) => {
        if (res.status === 401) {
          router.replace(`/sign-in?callbackUrl=/campaigns/${campaignId}/report`);
          return null;
        }
        if (!res.ok) {
          const data = await res.json();
          throw new Error(data.error || 'Unable to load this report.');
        }
        return res.json();
      })
      .then(data => {
        if (data?.scoreBreakdown) setReport(data);
      })
      .catch((err) => {
        console.error(err);
        setError(err.message || 'Unable to load this report.');
      })
      .finally(() => setLoading(false));
  }, [campaignId, router]);

  if (loading) {
    return <div className="text-center py-12 text-xs text-text-tertiary">Loading final report & debrief...</div>;
  }

  if (!report) {
    return (
      <div className="text-center py-12 text-xs text-danger">
        {error || 'Report unavailable. Campaign must be completed before viewing report.'}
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

      {report.runDebrief && <RunDebriefPanel debrief={report.runDebrief} />}

      <AiExplanation campaignId={campaignId} />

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
