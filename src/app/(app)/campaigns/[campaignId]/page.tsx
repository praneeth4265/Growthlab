'use client';

import { useEffect, useState, use } from 'react';
import { useRouter } from 'next/navigation';
import Link from 'next/link';
import { KpiGrid } from '@/components/campaign/kpi-grid';
import { MetricTrendChart } from '@/components/campaign/metric-trend-chart';
import { DecisionDesk } from '@/components/campaign/decision-desk';
import { EventFeed } from '@/components/campaign/event-feed';
import { CampaignTimeline } from '@/components/campaign/campaign-timeline';
import { ReplayButton } from '@/components/campaign/replay-button';
import { StoreView } from '@/components/campaign/store-view';
import type { DecisionInput } from '@/domain/simulation/types';
import {
  TrendingUp,
  Pause,
  Play,
  XCircle,
  Award,
  Calendar,
  DollarSign,
  AlertCircle,
} from 'lucide-react';

export default function CommandCentrePage({
  params,
}: {
  params: Promise<{ campaignId: string }>;
}) {
  const { campaignId } = use(params);
  const router = useRouter();
  const [state, setState] = useState<any | null>(null);
  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [activeTab, setActiveTab] = useState<'overview' | 'metrics' | 'decisions' | 'timeline'>('overview');
  const [error, setError] = useState('');

  const fetchState = async () => {
    try {
      const res = await fetch(`/api/campaigns/${campaignId}`);
      if (res.status === 401) {
        router.replace(`/sign-in?callbackUrl=/campaigns/${campaignId}`);
        return;
      }

      if (res.ok) {
        const data = await res.json();
        setState(data);
        if (data.campaign.status === 'COMPLETED') {
          router.push(`/campaigns/${campaignId}/report`);
        }
      } else {
        const data = await res.json();
        setError(data.error || 'Unable to load this campaign.');
      }
    } catch (e) {
      console.error(e);
      setError('Unable to load this campaign. Please try again.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchState();
  }, [campaignId, router]);

  const handleAdvance = async (decision: DecisionInput, idempotencyKey: string) => {
    setError('');
    setSubmitting(true);
    try {
      const res = await fetch(`/api/campaigns/${campaignId}/advance`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Idempotency-Key': idempotencyKey,
        },
        body: JSON.stringify({
          expectedCurrentDay: state.campaign.currentDay,
          decision,
        }),
      });

      if (res.ok) {
        await fetchState();
      } else {
        const errData = await res.json();
        setError(errData.error || 'Failed to advance day.');
      }
    } catch (e) {
      console.error(e);
      setError('Unable to advance the campaign. Please try again.');
    } finally {
      setSubmitting(false);
    }
  };

  const handleStatusChange = async (action: 'pause' | 'resume' | 'abandon') => {
    setError('');
    try {
      const res = await fetch(`/api/campaigns/${campaignId}/${action}`, { method: 'POST' });
      if (res.ok) {
        await fetchState();
        return;
      }

      const data = await res.json();
      setError(data.error || `Unable to ${action} this campaign.`);
    } catch (e) {
      console.error(e);
      setError(`Unable to ${action} this campaign. Please try again.`);
    }
  };

  if (loading) {
    return <div className="text-center py-12 text-xs text-text-tertiary">Loading campaign command centre...</div>;
  }

  if (!state) {
    return <div className="text-center py-12 text-xs text-danger">{error || 'Campaign state not found.'}</div>;
  }

  const { campaign, config, days, decisions, events } = state;
  const currentDayData = days[days.length - 1];
  const previousDayData = days.length > 1 ? days[days.length - 2] : undefined;

  const totalSpendSoFar = days.reduce((sum: number, d: any) => sum + d.spend, 0);
  const remainingBudget = Math.max(config.totalBudget - totalSpendSoFar, 0);

  return (
    <div className="max-w-7xl mx-auto space-y-6 animate-fade-in pb-12">
      {/* ─── Top Band (PRD §8) ─────────────────────────────────────────── */}
      <div className="rounded-2xl bg-surface-1 border border-border-subtle p-5 flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
          <div className="flex items-center gap-3">
            <h1 className="text-2xl font-extrabold text-text-primary">{campaign.title}</h1>
            <span className={`px-2.5 py-0.5 rounded-full text-xs font-bold ${
              campaign.status === 'ACTIVE' ? 'bg-success/15 text-success border border-success/20' :
              campaign.status === 'PAUSED' ? 'bg-warning/15 text-warning border border-warning/20' :
              'bg-surface-3 text-text-secondary'
            }`}>
              {campaign.status}
            </span>
          </div>
          <p className="text-xs text-text-secondary mt-1">
            {config.industry} • {config.difficulty} Difficulty • Purchase Objective
            {currentDayData?.learningPhase && (
              <span className="ml-2 px-2 py-0.5 rounded-full bg-surface-3 text-text-primary font-semibold">
                {currentDayData.learningPhase === 'ACTIVE' ? 'Active' : currentDayData.learningPhase === 'LEARNING_LIMITED' ? 'Learning Limited' : 'Learning'}
              </span>
            )}
          </p>
        </div>

        {/* Status Metrics */}
        <div className="flex items-center gap-6 text-xs font-mono border-t sm:border-t-0 pt-3 sm:pt-0 border-border-subtle">
          <div>
            <span className="text-text-tertiary block text-[10px] uppercase">Progress</span>
            <span className="font-bold text-text-primary text-sm">
              Day {campaign.currentDay} / {campaign.totalDays}
            </span>
          </div>
          <div>
            <span className="text-text-tertiary block text-[10px] uppercase">Budget Remaining</span>
            <span className="font-bold text-brand-400 text-sm">
              ₹{Math.round(remainingBudget).toLocaleString()}
            </span>
          </div>

          {/* Action Menu */}
          <div className="flex items-center gap-2">
            {campaign.status === 'ACTIVE' && (
              <button
                onClick={() => handleStatusChange('pause')}
                className="p-2 rounded-xl bg-surface-2 hover:bg-surface-3 text-text-secondary hover:text-text-primary transition-all"
                title="Pause Campaign"
              >
                <Pause className="h-4 w-4" />
              </button>
            )}
            {campaign.status === 'PAUSED' && (
              <button
                onClick={() => handleStatusChange('resume')}
                className="p-2 rounded-xl bg-success/20 text-success hover:bg-success/30 transition-all"
                title="Resume Campaign"
              >
                <Play className="h-4 w-4" />
              </button>
            )}
            {(campaign.status === 'ACTIVE' || campaign.status === 'PAUSED') && (
              <button
                onClick={() => {
                  if (confirm('Are you sure you want to abandon this campaign?')) {
                    handleStatusChange('abandon');
                  }
                }}
                className="p-2 rounded-xl bg-surface-2 hover:bg-danger/10 text-text-secondary hover:text-danger transition-all"
                title="Abandon Campaign"
              >
                <XCircle className="h-4 w-4" />
              </button>
            )}
            {campaign.status === 'ABANDONED' && <ReplayButton campaignId={campaign.id} />}
          </div>
        </div>
      </div>

      {error && (
        <p role="alert" className="rounded-xl border border-danger/20 bg-danger/10 px-4 py-3 text-sm text-danger">
          {error}
        </p>
      )}

      {/* ─── Section Navigation Tabs (PRD §6 & §8) ─────────────────────── */}
      <div className="flex items-center gap-2 border-b border-border-subtle pb-2 overflow-x-auto">
        {[
          { id: 'overview', label: 'Overview & Decisions' },
          { id: 'metrics', label: '13 KPI Grid' },
          { id: 'decisions', label: 'Decision Desk' },
          { id: 'timeline', label: 'Timeline' },
        ].map(tab => (
          <button
            key={tab.id}
            onClick={() => setActiveTab(tab.id as any)}
            className={`px-4 py-2 rounded-xl text-xs font-bold transition-all whitespace-nowrap ${
              activeTab === tab.id
                ? 'bg-brand-500 text-white shadow-md'
                : 'text-text-secondary hover:text-text-primary hover:bg-surface-2'
            }`}
          >
            {tab.label}
          </button>
        ))}
      </div>

      {/* ─── Tab Content ───────────────────────────────────────────────── */}
      {activeTab === 'overview' && (
        <div className="space-y-6">
          {/* Key 4 Highlights */}
          <KpiGrid currentDayData={currentDayData} previousDayData={previousDayData} />

          {/* India D2C briefs: platform view next to the store view */}
          <StoreView days={days} />

          {/* Trend Chart + Market Signals */}
          <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
            <div className="lg:col-span-2">
              <MetricTrendChart days={days} />
            </div>
            <div>
              <EventFeed events={events} />
            </div>
          </div>

          {/* Decision Desk */}
          {campaign.status === 'ACTIVE' && (
            <DecisionDesk
              currentDay={campaign.currentDay}
              totalDays={campaign.totalDays}
              allowedActions={config.allowedActions}
              onConfirmDecision={handleAdvance}
              isSubmitting={submitting}
            />
          )}
        </div>
      )}

      {activeTab === 'metrics' && (
        <div className="space-y-6">
          <KpiGrid currentDayData={currentDayData} previousDayData={previousDayData} />
          <MetricTrendChart days={days} />
        </div>
      )}

      {activeTab === 'decisions' && (
        <div>
          {campaign.status === 'ACTIVE' ? (
            <DecisionDesk
              currentDay={campaign.currentDay}
              totalDays={campaign.totalDays}
              allowedActions={config.allowedActions}
              onConfirmDecision={handleAdvance}
              isSubmitting={submitting}
            />
          ) : (
            <div className="p-8 text-center text-xs text-text-tertiary bg-surface-1 rounded-2xl border border-border-subtle">
              Campaign is {campaign.status}. Decision desk unavailable.
            </div>
          )}
        </div>
      )}

      {activeTab === 'timeline' && (
        <CampaignTimeline days={days} decisions={decisions} events={events} />
      )}
    </div>
  );
}
