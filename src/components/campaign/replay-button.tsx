'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';

/** Starts a new run of the same brief and opens its briefing. The finished run stays as it is. */
export function ReplayButton({ campaignId, className }: { campaignId: string; className?: string }) {
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  const handleReplay = async () => {
    setBusy(true);
    setError('');
    try {
      const res = await fetch(`/api/campaigns/${campaignId}/replay`, { method: 'POST' });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error || 'Unable to start a new run.');
        return;
      }
      router.push(`/campaigns/${data.id}/briefing`);
    } catch {
      setError('Unable to start a new run. Please try again.');
    } finally {
      setBusy(false);
    }
  };

  return (
    <span className="inline-flex flex-col items-center gap-1">
      <button
        type="button"
        onClick={handleReplay}
        disabled={busy}
        className={className ?? 'btn btn-line'}
      >
        {busy ? 'Starting…' : 'Play again'}
      </button>
      {error && <span role="alert" className="text-xs text-danger">{error}</span>}
    </span>
  );
}
