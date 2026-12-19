'use client';

import { useState } from 'react';
import { Share2 } from 'lucide-react';
import { track } from '@/lib/tracking/client';

/** Share a finished run: a public link with totals only and a preview image. */
export function ShareButton({ campaignId }: { campaignId: string }) {
  const [status, setStatus] = useState<'idle' | 'copied' | 'failed'>('idle');

  const share = async () => {
    const url = `${window.location.origin}/share/${campaignId}`;
    try {
      if (navigator.share) {
        await navigator.share({ title: 'My paid-ads simulation run', text: 'Can you beat my profit on this brief?', url });
        track('share_card_created', { method: 'native', content_type: 'run', item_id: campaignId });
        return;
      }
      await navigator.clipboard.writeText(url);
      track('share_card_created', { method: 'copy', content_type: 'run', item_id: campaignId });
      setStatus('copied');
    } catch (e) {
      // Closing the share sheet is not an error worth showing.
      if ((e as Error).name !== 'AbortError') setStatus('failed');
    }
  };

  return (
    <button
      type="button"
      onClick={() => void share()}
      className="inline-flex items-center gap-2 rounded-xl bg-surface-2 border border-border-subtle px-4 py-2 text-xs font-bold text-text-primary hover:border-brand-500/50 transition-all"
    >
      <Share2 className="h-4 w-4" aria-hidden="true" />
      {status === 'copied' ? 'Link copied' : status === 'failed' ? 'Could not copy the link' : 'Share result'}
    </button>
  );
}
