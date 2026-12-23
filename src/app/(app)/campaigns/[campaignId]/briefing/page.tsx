'use client';

import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { use, useEffect, useState } from 'react';
import { Art, briefArt } from '@/components/art/art';
import { BreakEven } from '@/components/campaign/break-even-card';
import type { CampaignSummary, PublicCampaignConfig } from '@/server/campaign-dto';

const inr = (n: number) => `₹${Math.round(n).toLocaleString('en-IN')}`;

export default function BriefingPage({ params }: { params: Promise<{ campaignId: string }> }) {
  const { campaignId } = use(params);
  const router = useRouter();
  const [state, setState] = useState<{ campaign: CampaignSummary; config: PublicCampaignConfig } | null>(null);
  const [launching, setLaunching] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    fetch(`/api/campaigns/${campaignId}`)
      .then(async res => {
        if (res.status === 401) return router.replace(`/sign-in?callbackUrl=/campaigns/${campaignId}/briefing`);
        const data = await res.json();
        if (!res.ok) throw new Error(data.error || 'Could not load this briefing.');
        setState(data);
      })
      .catch(e => setError((e as Error).message));
  }, [campaignId, router]);

  const launch = async () => {
    setError('');
    setLaunching(true);
    try {
      const res = await fetch(`/api/campaigns/${campaignId}/launch`, { method: 'POST' });
      if (!res.ok) throw new Error((await res.json()).error || 'Could not start day 1. Please try again.');
      router.push(`/campaigns/${campaignId}`);
    } catch (e) {
      setError((e as Error).message);
      setLaunching(false);
    }
  };

  if (!state) return <p className="run-wait" role={error ? 'alert' : 'status'}>{error || 'Opening the briefing…'}</p>;
  const { campaign, config } = state;
  const facts = [
    ['Budget', inr(config.totalBudget)], ['Length', `${config.durationDays} days`], ['Starts at', `${inr(config.baselineDailyBudget)} a day`],
    ['Target ROAS', `${config.targets.targetRoas}×`], ['Target cost per purchase', inr(config.targets.targetCpa)],
    ['Average order', inr(config.brief.averageOrderValue)], ['Audience', `${config.brief.audienceSize.toLocaleString('en-IN')} people`],
  ];
  return (
    <>
      {error && <p role="alert" className="run-alert">{error}</p>}
      <header className="brief-head has-art">
        <h1>{campaign.title}</h1>
        <Art name={briefArt(config.scenarioSlug)} sizes="(max-width: 56rem) 92vw, 34vw" eager />
        {config.breakEven && <BreakEven breakEven={config.breakEven} />}
      </header>
      <div className="brief-body">
        <dl>{facts.map(([k, v]) => <div key={k}><dt>{k}</dt><dd>{v}</dd></div>)}</dl>
        <div className="brief-go">
          {campaign.currentDay > 0
            ? <Link href={`/campaigns/${campaignId}`} className="btn btn-ink">Back to day {campaign.currentDay}</Link>
            : <button type="button" className="btn btn-ink" onClick={() => void launch()} disabled={launching}>{launching ? 'Running day 1…' : 'Run day 1'}</button>}
          <p>Day 1 runs on the brand&apos;s own settings. After that, you change one thing a day.</p>
        </div>
        <p className="run-note">Modelled. Seeded from public benchmarks. <Link href="/methodology">See the sources</Link></p>
      </div>
    </>
  );
}
