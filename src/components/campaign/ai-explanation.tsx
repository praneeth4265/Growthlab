'use client';

import { useState } from 'react';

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
    <div className="explain">
      {state !== 'done' && (
        <button type="button" className="btn btn-line" onClick={() => void load()} disabled={state === 'loading'}>
          {state === 'loading' ? 'Writing…' : 'Explain it in plain words'}
        </button>
      )}
      {state === 'error' && <p role="alert">{error}</p>}
      {data && (
        <div aria-live="polite" className="explain">
          <p><b>{data.content.headline}</b></p>
          <ul>{data.content.bullets.map((b, i) => <li key={i}>{b}</li>)}</ul>
          <small>
            {data.content.caveat}{' '}
            {data.source === 'AI'
              ? 'Written by AI (Claude) from modelled numbers; every number was checked against your run.'
              : 'Written by fixed rules, because the AI explanation is not available for this run.'}
          </small>
        </div>
      )}
    </div>
  );
}
