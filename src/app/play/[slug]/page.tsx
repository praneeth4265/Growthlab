'use client';

import { use, useEffect, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { PublicHeader } from '@/components/shared/public-header';
import { BreakEvenCard } from '@/components/campaign/break-even-card';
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
    <div className="min-h-screen bg-surface-0 text-text-primary">
      <PublicHeader />
      <main className="max-w-3xl mx-auto px-4 sm:px-6 py-8 space-y-6">
        {!preview && !error && <p className="text-xs text-text-tertiary">Loading the brief…</p>}
        {error && <p role="alert" className="text-sm text-danger">{error}</p>}
        {preview && (
          <>
            <div>
              <p className="text-xs font-semibold text-brand-400 uppercase tracking-wider">
                Free brief · {preview.durationDays} days · ₹{preview.totalBudget.toLocaleString('en-IN')} budget · {preview.difficulty.toLowerCase()}
              </p>
              <h1 className="text-2xl sm:text-3xl font-extrabold mt-2">{preview.title}</h1>
              <p className="text-sm text-text-secondary mt-2">{preview.summary}</p>
            </div>
            {preview.breakEven && <BreakEvenCard breakEven={preview.breakEven} />}
            <div className="flex flex-wrap gap-3">
              <button
                type="button"
                onClick={() => void start()}
                disabled={starting}
                className="rounded-xl bg-gradient-to-r from-brand-500 to-accent-500 px-6 py-3 text-sm font-bold text-white disabled:opacity-50"
              >
                {starting ? 'Starting…' : 'Play this brief'}
              </button>
              <Link href="/demo" className="rounded-xl bg-surface-2 border border-border-subtle px-5 py-3 text-sm font-bold">Try the 7-day demo first</Link>
            </div>
            <p className="text-xs text-text-tertiary">You need a free account (18+) to play full briefs, so your runs are saved.</p>
          </>
        )}
      </main>
    </div>
  );
}
