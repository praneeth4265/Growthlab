'use client';

import { use, useEffect, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { PublicHeader } from '@/components/shared/public-header';
import { BreakEven } from '@/components/campaign/break-even-card';
import type { StartingBreakEven } from '@/domain/simulation/d2c';

interface Preview {
  slug: string;
  title: string;
  summary: string;
  difficulty: string;
  durationDays: number;
  totalBudget: number;
  breakEven: StartingBreakEven | null;
}

/**
 * "Beat my profit on this brief": anyone with the link can start the same
 * brief. Without an account, the start button goes through sign-up and back.
 */
export default function PlayBriefPage({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = use(params);
  const router = useRouter();
  const [preview, setPreview] = useState<Preview | null>(null);
  const [error, setError] = useState('');
  const [starting, setStarting] = useState(false);

  useEffect(() => {
    let cancelled = false;
    fetch(`/api/scenarios/${slug}`)
      .then(async res => {
        if (!res.ok) throw new Error('This brief is not available.');
        return (await res.json()) as Preview;
      })
      .then(data => { if (!cancelled) setPreview(data); })
      .catch(e => { if (!cancelled) setError((e as Error).message); });
    return () => { cancelled = true; };
  }, [slug]);

  const start = async () => {
    setStarting(true);
    setError('');
    try {
      const res = await fetch('/api/campaigns', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        // industry, duration and budget are ignored for briefs: the brief's own config is used.
        body: JSON.stringify({ scenarioSlug: slug, title: preview?.title ?? 'Brief', industry: 'FASHION', durationDays: 14, totalBudget: 140000 }),
      });
      if (res.status === 401) {
        router.push(`/sign-up?callbackUrl=${encodeURIComponent(`/play/${slug}`)}`);
        return;
      }
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Unable to start this brief.');
      router.push(`/campaigns/${data.id}/briefing`);
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setStarting(false);
    }
  };

  return (
    <div className="ui frame">
      <PublicHeader />
      <main>
        {error && <p role="alert" className="run-alert">{error}</p>}
        {!preview && !error && <p className="run-wait" role="status">Opening the campaign…</p>}
        {preview && (
          <>
            <header className="brief-head">
              <h1>{preview.title}</h1>
              {preview.breakEven && <BreakEven breakEven={preview.breakEven} />}
            </header>
            <div className="brief-body">
              <p className="demo-lead">{preview.summary}</p>
              <div className="brief-go">
                <button type="button" className="btn btn-ink" onClick={() => void start()} disabled={starting}>{starting ? 'Starting…' : 'Run this campaign'}</button>
                <Link href="/demo">Try the 7-day demo first</Link>
              </div>
              <p className="run-note">
                {preview.durationDays} days, ₹{preview.totalBudget.toLocaleString('en-IN')} budget. You need a free account (18+) so your run is saved. Modelled. Seeded from public benchmarks. <Link href="/methodology">See the sources</Link>
              </p>
            </div>
          </>
        )}
      </main>
    </div>
  );
}
