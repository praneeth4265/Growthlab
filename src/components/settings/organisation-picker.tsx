'use client';

import { useEffect, useState } from 'react';

type Kind = 'INSTITUTE' | 'COMPANY';
export interface PickedOrg { id: string; name: string; kind: string; state?: string | null }

/**
 * Optional: where the learner studies or works. Institutes come from the
 * AISHE list when we have it; anything else can be typed in.
 */
export function OrganisationPicker({ current, onSaved }: { current: PickedOrg | null; onSaved: (org: PickedOrg | null) => void }) {
  const [kind, setKind] = useState<Kind>((current?.kind as Kind) ?? 'INSTITUTE');
  const [q, setQ] = useState('');
  const [state, setState] = useState('');
  const [website, setWebsite] = useState('');
  const [results, setResults] = useState<PickedOrg[]>([]);
  const [error, setError] = useState('');
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (q.trim().length < 3) return;
    const t = setTimeout(() => {
      fetch(`/api/organisations/search?kind=${kind}&q=${encodeURIComponent(q)}`)
        .then(r => (r.ok ? r.json() : []))
        .then(setResults)
        .catch(() => setResults([]));
    }, 250);
    return () => clearTimeout(t);
  }, [q, kind]);

  const save = async (body: Record<string, unknown>) => {
    setSaving(true);
    setError('');
    const res = await fetch('/api/account/organisation', { method: 'PUT', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) });
    const data = await res.json();
    setSaving(false);
    if (!res.ok) return setError(data.error || 'Could not save.');
    onSaved(data.organisation as PickedOrg | null);
    setQ('');
    setResults([]);
  };

  if (current) {
    return (
      <div className="flex flex-wrap items-center gap-3 text-sm">
        <span className="text-text-primary">{current.name}</span>
        <button type="button" onClick={() => void save({ clear: true })} disabled={saving} className="text-brand-400 underline">Remove</button>
      </div>
    );
  }

  const input = 'w-full rounded-xl bg-surface-2 border border-border-subtle px-4 py-2 text-sm text-text-primary';
  return (
    <div className="space-y-3 text-sm">
      <fieldset className="flex flex-wrap gap-4">
        <legend className="sr-only">Type of organisation</legend>
        {(['INSTITUTE', 'COMPANY'] as const).map(k => (
          <label key={k} className="flex items-center gap-2 text-text-secondary">
            <input type="radio" name="org-kind" checked={kind === k} onChange={() => { setKind(k); setResults([]); }} />
            {k === 'INSTITUTE' ? 'College or institute' : 'Company (agency or brand)'}
          </label>
        ))}
      </fieldset>
      <label htmlFor="org-name" className="block text-text-secondary">Name</label>
      <input id="org-name" value={q} onChange={e => setQ(e.target.value)} maxLength={160} autoComplete="off" className={input}
        aria-controls="org-results" placeholder={kind === 'INSTITUTE' ? 'Start typing your college name' : 'Company name'} />
      {results.length > 0 && q.trim().length >= 3 && (
        <ul id="org-results" className="rounded-xl border border-border-subtle divide-y divide-border-subtle">
          {results.map(r => (
            <li key={r.id}>
              <button type="button" onClick={() => void save({ organisationId: r.id })} className="w-full text-left px-4 py-2 hover:bg-surface-2 text-text-primary">
                {r.name}{r.state ? <span className="text-text-tertiary">, {r.state}</span> : null}
              </button>
            </li>
          ))}
        </ul>
      )}
      <div className="grid gap-3 sm:grid-cols-2">
        <div>
          <label htmlFor="org-state" className="block text-text-secondary">State (optional)</label>
          <input id="org-state" value={state} onChange={e => setState(e.target.value)} maxLength={60} className={input} />
        </div>
        <div>
          <label htmlFor="org-site" className="block text-text-secondary">Website (optional)</label>
          <input id="org-site" value={website} onChange={e => setWebsite(e.target.value)} maxLength={200} className={input} placeholder="example.com" />
        </div>
      </div>
      {error && <p role="alert" className="text-danger">{error}</p>}
      <button type="button" disabled={saving || q.trim().length < 3}
        onClick={() => void save({ kind, name: q.trim(), ...(state ? { state } : {}), ...(website ? { website } : {}) })}
        className="rounded-xl bg-surface-2 border border-border-subtle px-4 py-2 font-semibold text-text-primary disabled:opacity-50">
        {saving ? 'Saving…' : 'Save as typed'}
      </button>
    </div>
  );
}
