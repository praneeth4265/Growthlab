'use client';

import { use, useEffect, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { PublicHeader } from '@/components/shared/public-header';

/** A trainer's join link. Without an account, joining goes through sign-up and back. */
export default function JoinBatchPage({ params }: { params: Promise<{ code: string }> }) {
  const { code } = use(params);
  const router = useRouter();
  const [batchName, setBatchName] = useState<string | null>(null);
  const [error, setError] = useState('');
  const [joined, setJoined] = useState(false);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    let cancelled = false;
    fetch(`/api/batches/lookup?code=${encodeURIComponent(code)}`)
      .then(async res => {
        const data = await res.json();
        if (!res.ok) throw new Error(data.error || 'This join link is not valid.');
        return data as { name: string };
      })
      .then(d => { if (!cancelled) setBatchName(d.name); })
      .catch(e => { if (!cancelled) setError((e as Error).message); });
    return () => { cancelled = true; };
  }, [code]);

  const join = async () => {
    setBusy(true);
    setError('');
    const res = await fetch('/api/batches/join', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ code }) });
    if (res.status === 401) {
      router.push(`/sign-up?callbackUrl=${encodeURIComponent(`/join/${code}`)}`);
      return;
    }
    const data = await res.json();
    if (res.status === 403 && data.code === 'AGE_REQUIRED') {
      router.push(`/confirm-age?callbackUrl=${encodeURIComponent(`/join/${code}`)}`);
      return;
    }
    if (!res.ok) setError(data.error || 'Could not join the batch.');
    else setJoined(true);
    setBusy(false);
  };

  return (
    <div className="min-h-screen bg-surface-0 text-text-primary">
      <PublicHeader />
      <main className="max-w-md mx-auto px-4 py-12 space-y-5">
        {!batchName && !error && <p className="text-sm text-text-tertiary">Checking the link…</p>}
        {error && <p role="alert" className="text-sm text-danger">{error}</p>}
        {batchName && !joined && (
          <>
            <h1 className="text-2xl font-extrabold">Join &ldquo;{batchName}&rdquo;</h1>
            <p className="text-sm text-text-secondary">
              Your trainer sees totals for the batch (members, runs completed, cases passed), never your individual results.
              Free, 18+ only.
            </p>
            <button type="button" onClick={() => void join()} disabled={busy}
              className="w-full rounded-xl bg-gradient-to-r from-brand-500 to-accent-500 px-6 py-3 text-sm font-bold text-white disabled:opacity-50">
              {busy ? 'Joining…' : 'Join this batch'}
            </button>
          </>
        )}
        {joined && (
          <>
            <h1 className="text-2xl font-extrabold">You joined &ldquo;{batchName}&rdquo;</h1>
            <Link href="/dashboard" className="inline-block rounded-xl bg-brand-500 px-5 py-3 text-sm font-bold text-white">Go to your dashboard</Link>
          </>
        )}
      </main>
    </div>
  );
}
