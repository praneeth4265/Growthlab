'use client';

import { useState } from 'react';
import { Sparkles } from 'lucide-react';

interface Explanation {
  source: 'AI' | 'TEMPLATE';
  content: { headline: string; bullets: string[]; caveat: string };
}

/**
 * Optional AI explanation of a finished run. The text is rendered as plain
 * text, never HTML. Every number in it was checked against the run; if a draft
 * failed the check, the rule-based explanation is shown instead.
 */
export function AiExplanation({ campaignId }: { campaignId: string }) {
  const [state, setState] = useState<'idle' | 'loading' | 'done' | 'error'>('idle');
  const [data, setData] = useState<Explanation | null>(null);
  const [error, setError] = useState('');

  const load = async () => {
    setState('loading');
    setError('');
    try {
      const res = await fetch(`/api/campaigns/${campaignId}/ai-debrief`, { method: 'POST' });
      const json = await res.json();
      if (!res.ok) throw new Error(json.error || 'Could not create the explanation.');
      setData(json as Explanation);
      setState('done');
    } catch (e) {
      setError((e as Error).message);
      setState('error');
    }
  };

  return (
    <section aria-labelledby="ai-explanation-title" className="rounded-2xl bg-surface-1 border border-border-subtle p-6 space-y-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h2 id="ai-explanation-title" className="text-lg font-bold text-text-primary flex items-center gap-2">
          <Sparkles className="h-5 w-5 text-brand-400" aria-hidden="true" /> Explain my run in plain words
        </h2>
        {state !== 'done' && (
          <button type="button" onClick={() => void load()} disabled={state === 'loading'}
            className="rounded-xl bg-brand-500 px-4 py-2 text-sm font-bold text-white disabled:opacity-50">
            {state === 'loading' ? 'Writing…' : 'Explain'}
          </button>
        )}
      </div>
      {state === 'error' && <p role="alert" className="text-sm text-danger">{error}</p>}
      {data && (
        <div className="space-y-2" aria-live="polite">
          <p className="text-xs text-text-tertiary">
            {data.source === 'AI'
              ? 'AI-written explanation (Claude) of modelled numbers. Every number was checked against your run.'
              : 'Rule-based explanation. The AI explanation is unavailable for this run, so the simulator’s own summary is shown.'}
          </p>
          <p className="font-semibold text-text-primary">{data.content.headline}</p>
          <ul className="list-disc pl-5 space-y-1 text-sm text-text-secondary">
            {data.content.bullets.map((b, i) => <li key={i}>{b}</li>)}
          </ul>
          <p className="text-xs text-text-tertiary">{data.content.caveat}</p>
        </div>
      )}
    </section>
  );
}
