'use client';

import { useEffect, useState, use } from 'react';
import { useRouter } from 'next/navigation';
import { Target, Rocket, ArrowRight } from 'lucide-react';
import type { CampaignSummary, PublicCampaignConfig } from '@/server/campaign-dto';
import { BreakEvenCard } from '@/components/campaign/break-even-card';

export default function CampaignBriefingPage({
  params,
}: {
  params: Promise<{ campaignId: string }>;
}) {
  const { campaignId } = use(params);
  const router = useRouter();
  const [state, setState] = useState<{ campaign: CampaignSummary; config: PublicCampaignConfig } | null>(null);
  const [loading, setLoading] = useState(true);
  const [launching, setLaunching] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    fetch(`/api/campaigns/${campaignId}`)
      .then(async (res) => {
        if (res.status === 401) {
          router.replace(`/sign-in?callbackUrl=/campaigns/${campaignId}/briefing`);
          return null;
        }
        if (!res.ok) {
          const data = await res.json();
          throw new Error(data.error || 'Unable to load the campaign briefing.');
        }
        return res.json();
      })
      .then(data => {
        if (data?.config) setState(data);
      })
      .catch((err) => {
        console.error(err);
        setError(err.message || 'Unable to load the campaign briefing.');
      })
      .finally(() => setLoading(false));
  }, [campaignId, router]);

  const handleLaunch = async () => {
    setError('');
    setLaunching(true);
    try {
      const res = await fetch(`/api/campaigns/${campaignId}/launch`, {
        method: 'POST',
      });

      if (res.ok) {
        router.push(`/campaigns/${campaignId}`);
        return;
      }

      const data = await res.json();
      setError(data.error || 'Unable to launch this campaign. Please try again.');
    } catch (e) {
      console.error(e);
      setError('Unable to launch this campaign. Please try again.');
    } finally {
      setLaunching(false);
    }
  };

  if (loading) {
    return <div className="text-center py-12 text-xs text-text-tertiary">Loading campaign briefing...</div>;
  }

  if (!state) {
    return <div className="text-center py-12 text-xs text-danger">{error || 'Campaign not found.'}</div>;
  }

  const config: PublicCampaignConfig = state.config;

  return (
    <div className="max-w-4xl mx-auto space-y-8 animate-fade-in">
      {/* Header */}
      <div>
        <span className="text-xs font-semibold text-brand-400 bg-brand-500/10 px-3 py-1 rounded-full uppercase tracking-wider">
          Campaign Briefing
        </span>
        <h1 className="text-3xl font-extrabold text-text-primary mt-2">{state.campaign.title}</h1>
        <p className="text-text-secondary text-sm mt-1">
          Review business goals, audience parameters, and performance targets before launching Day 1.
        </p>
      </div>

      {error && (
        <p role="alert" className="rounded-xl border border-danger/20 bg-danger/10 px-4 py-3 text-sm text-danger">
          {error}
        </p>
      )}

      {/* First thing shown for India D2C briefs: true vs naive break-even */}
      {config.breakEven && <BreakEvenCard breakEven={config.breakEven} />}

      {/* Grid of Brief Cards */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-6 text-xs">
        {/* Goals & Targets */}
        <div className="rounded-2xl bg-surface-1 border border-border-subtle p-6 space-y-4">
          <h3 className="text-base font-bold text-text-primary flex items-center gap-2">
            <Target className="h-4.5 w-4.5 text-brand-400" />
            Performance Targets
          </h3>
          <div className="space-y-3 font-mono">
            <div className="flex justify-between border-b border-border-subtle pb-2">
              <span className="text-text-secondary">Target ROAS:</span>
              <span className="text-brand-400 font-bold">{config.targets.targetRoas}x</span>
            </div>
            <div className="flex justify-between border-b border-border-subtle pb-2">
              <span className="text-text-secondary">Target CPA:</span>
              <span className="text-text-primary font-bold">₹{config.targets.targetCpa}</span>
            </div>
            <div className="flex justify-between border-b border-border-subtle pb-2">
              <span className="text-text-secondary">Total Budget:</span>
              <span className="text-text-primary font-bold">₹{config.totalBudget.toLocaleString()}</span>
            </div>
            <div className="flex justify-between">
              <span className="text-text-secondary">Duration:</span>
              <span className="text-text-primary font-bold">{config.durationDays} Days</span>
            </div>
          </div>
        </div>

        {/* Audience & Product */}
        <div className="rounded-2xl bg-surface-1 border border-border-subtle p-6 space-y-4">
          <h3 className="text-base font-bold text-text-primary">Market & Audience</h3>
          <div className="space-y-3">
            <div>
              <span className="text-text-tertiary block">Eligible Audience Size:</span>
              <span className="font-mono text-text-primary font-bold text-sm">
                {config.brief.audienceSize.toLocaleString()} people
              </span>
            </div>
            <div>
              <span className="text-text-tertiary block">Average Order Value (AOV):</span>
              <span className="font-mono text-text-primary font-bold text-sm">
                ₹{config.brief.averageOrderValue.toLocaleString()}
              </span>
            </div>
            <div>
              <span className="text-text-tertiary block">Objective:</span>
              <span className="font-semibold text-accent-400">Meta-style Paid Social Purchase Objective</span>
            </div>
          </div>
        </div>
      </div>

      {/* KPI Definition Tooltips Summary */}
      <div className="rounded-2xl bg-surface-1 border border-border-subtle p-6 space-y-3 text-xs">
        <h3 className="text-base font-bold text-text-primary">Core Metric Formulas</h3>
        <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-3 font-mono text-text-secondary">
          <div className="bg-surface-2 p-2.5 rounded-xl">CPM = (Spend / Impressions) * 1000</div>
          <div className="bg-surface-2 p-2.5 rounded-xl">CTR = (Clicks / Impressions) * 100</div>
          <div className="bg-surface-2 p-2.5 rounded-xl">CPC = Spend / Clicks</div>
          <div className="bg-surface-2 p-2.5 rounded-xl">CVR = (Purchases / Clicks) * 100</div>
          <div className="bg-surface-2 p-2.5 rounded-xl">CPA = Spend / Purchases</div>
          <div className="bg-surface-2 p-2.5 rounded-xl">ROAS = Revenue / Spend</div>
        </div>
      </div>

      {/* Launch CTA */}
      <div className="rounded-2xl bg-gradient-to-r from-brand-500/10 via-surface-1 to-accent-500/10 border border-border-subtle p-8 text-center space-y-4">
        <Rocket className="h-10 w-10 text-brand-400 mx-auto" />
        <div>
          <h3 className="text-xl font-bold text-text-primary">Ready to Launch Day 1?</h3>
          <p className="text-xs text-text-secondary max-w-md mx-auto mt-1">
            Launching creates Day 1 of delivery. You can observe Day 1 KPIs before making your first decision.
          </p>
        </div>
        <button
          type="button"
          onClick={handleLaunch}
          disabled={launching}
          className="inline-flex items-center gap-2 rounded-2xl bg-gradient-to-r from-brand-500 to-accent-500 px-8 py-3.5 text-base font-bold text-white shadow-xl shadow-brand-500/30 hover:scale-[1.02] active:scale-[0.98] disabled:opacity-50"
        >
          {launching ? 'Launching Day 1...' : 'Launch Campaign'}
          <ArrowRight className="h-5 w-5" />
        </button>
      </div>
    </div>
  );
}
