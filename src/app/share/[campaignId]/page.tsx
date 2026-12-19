import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import { PublicHeader } from '@/components/shared/public-header';
import { ModelledLabel } from '@/components/shared/modelled-label';
import { getShareSummary } from '@/server/campaign-service';
import { TrackOnMount } from '@/components/shared/track-on-mount';

const inr = (n: number) => `${n < 0 ? '−' : ''}₹${Math.abs(Math.round(n)).toLocaleString('en-IN')}`;

export async function generateMetadata({ params }: { params: Promise<{ campaignId: string }> }): Promise<Metadata> {
  const { campaignId } = await params;
  const s = await getShareSummary(campaignId);
  if (!s) return { title: 'Shared run | GrowthLab' };
  return {
    title: `${inr(s.deliveredProfit)} profit after ads on “${s.briefTitle}” | GrowthLab`,
    description: `Platform ROAS ${s.platformRoas.toFixed(2)}× against a true break-even of ${s.trueBreakEvenRoas?.toFixed(2) ?? '—'}×. Can you beat it on the same brief? Free paid-ads simulator, modelled results.`,
  };
}

export default async function SharePage({ params }: { params: Promise<{ campaignId: string }> }) {
  const { campaignId } = await params;
  const s = await getShareSummary(campaignId);
  if (!s) notFound();

  return (
    <div className="min-h-screen bg-surface-0 text-text-primary">
      <PublicHeader />
      <TrackOnMount name="share_card_viewed" params={{ content_type: 'run', item_id: campaignId }} />
      <main className="max-w-2xl mx-auto px-4 sm:px-6 py-10 space-y-6">
        <p className="text-xs font-semibold text-brand-400 uppercase tracking-wider">A finished 14-day run</p>
        <h1 className="text-2xl sm:text-3xl font-extrabold">{s.briefTitle}</h1>
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
          <div className="rounded-xl bg-surface-1 border border-border-subtle p-4">
            <p className="text-xs text-text-secondary">Profit after ads</p>
            <p className={`text-2xl font-extrabold font-mono ${s.deliveredProfit >= 0 ? 'text-success' : 'text-danger'}`}>{inr(s.deliveredProfit)}</p>
          </div>
          <div className="rounded-xl bg-surface-1 border border-border-subtle p-4">
            <p className="text-xs text-text-secondary">Platform ROAS vs true break-even</p>
            <p className="text-2xl font-extrabold font-mono">{s.platformRoas.toFixed(2)}× / {s.trueBreakEvenRoas?.toFixed(2) ?? '—'}×</p>
          </div>
          <div className="rounded-xl bg-surface-1 border border-border-subtle p-4">
            <p className="text-xs text-text-secondary">Score</p>
            <p className="text-2xl font-extrabold font-mono">{s.score} · {s.grade}</p>
          </div>
        </div>
        <ModelledLabel />
        <div className="rounded-2xl border border-brand-500/30 bg-brand-500/5 p-6 space-y-3">
          <p className="text-sm">Can you make more profit on the same brief? It is free.</p>
          <div className="flex flex-wrap gap-3">
            {s.briefSlug && (
              <Link href={`/play/${s.briefSlug}`} className="rounded-xl bg-gradient-to-r from-brand-500 to-accent-500 px-6 py-3 text-sm font-bold text-white">Play this brief</Link>
            )}
            <Link href="/demo" className="rounded-xl bg-surface-2 border border-border-subtle px-5 py-3 text-sm font-bold">Try the 7-day demo first</Link>
          </div>
        </div>
      </main>
    </div>
  );
}
