'use client';

import { use, useEffect, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { DeadEnd } from '@/components/shared/dead-end';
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
    const data = await res.json().catch(() => ({}));
    // A guest needs a real account too; what they did as a guest moves into it.
    if (res.status === 401 || data.code === 'ACCOUNT_NEEDED') {
      router.push(`/sign-up?callbackUrl=${encodeURIComponent(`/join/${code}`)}`);
      return;
    }
    if (res.status === 403 && data.code === 'AGE_REQUIRED') {
      router.push(`/confirm-age?callbackUrl=${encodeURIComponent(`/join/${code}`)}`);
      return;
    }
    if (!res.ok) setError(data.error || 'Could not join the batch.');
    else setJoined(true);
    setBusy(false);
  };

  return (
    <div className="ui frame">
      <PublicHeader />
      <main className="doc">
        {!batchName && !error && <p className="text-sm text-text-tertiary">Checking the link…</p>}
        {error && batchName && <p role="alert" className="text-sm text-danger">{error}</p>}
        {error && !batchName && <DeadEnd title="This join link does not work">{error} Ask your trainer for a fresh link, or start on your own.</DeadEnd>}
        {batchName && !joined && (
          <>
            <h1 className="text-2xl font-extrabold">Join &ldquo;{batchName}&rdquo;</h1>
            <p className="text-sm text-text-secondary">
              Your trainer sees totals for the batch (members, runs completed, cases passed), never your individual results.
              Free, 18+ only.
            </p>
            <button type="button" onClick={() => void join()} disabled={busy}
              className="w-full rounded-xl bg-brand-500 px-6 py-3 text-sm font-bold text-white disabled:opacity-50">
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
