'use client';

import { Suspense, useState } from 'react';
import { useSearchParams } from 'next/navigation';
import { PublicHeader } from '@/components/shared/public-header';

function Unsubscribe() {
  const params = useSearchParams();
  const [state, setState] = useState<'idle' | 'busy' | 'done' | 'error'>('idle');

  // A button, not an automatic action: email scanners open links and must not unsubscribe anyone.
  const confirm = async () => {
    setState('busy');
    const res = await fetch('/api/email/unsubscribe', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ u: params.get('u') ?? '', t: params.get('t') ?? '' }),
    });
    setState(res.ok ? 'done' : 'error');
  };

  if (state === 'done') return <p role="status" className="text-sm text-success">Done. You will not get the weekly case email any more.</p>;
  return (
    <div className="space-y-4">
      <p className="text-sm text-text-secondary">Stop the weekly case-of-the-week email?</p>
      {state === 'error' && <p role="alert" className="text-sm text-danger">This link is not valid. You can also turn the email off in Settings.</p>}
      <button type="button" onClick={() => void confirm()} disabled={state === 'busy'}
        className="rounded-xl bg-brand-500 px-5 py-3 text-sm font-bold text-white disabled:opacity-50">
        {state === 'busy' ? 'Saving…' : 'Unsubscribe'}
      </button>
    </div>
  );
}

export default function UnsubscribePage() {
  return (
    <div className="min-h-screen bg-surface-0 text-text-primary">
      <PublicHeader />
      <main className="max-w-md mx-auto px-4 py-12 space-y-4">
        <h1 className="text-2xl font-extrabold">Email preferences</h1>
        <Suspense fallback={null}><Unsubscribe /></Suspense>
      </main>
    </div>
  );
}
