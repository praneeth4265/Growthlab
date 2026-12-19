'use client';

import { useEffect, useState } from 'react';

interface Batch {
  id: string;
  name: string;
  code: string;
  members: number;
  runsCompleted: number;
  casesCompleted: number;
}

/**
 * For trainers: create a batch and share its join link. Shows totals only;
 * there is no list of learners.
 */
export default function BatchesPage() {
  const [batches, setBatches] = useState<Batch[] | null>(null);
  const [name, setName] = useState('');
  const [joinCode, setJoinCode] = useState('');
  const [error, setError] = useState('');
  const [message, setMessage] = useState('');
  const [origin, setOrigin] = useState('');

  const load = () =>
    fetch('/api/batches')
      .then(res => (res.ok ? res.json() : Promise.reject(new Error('Could not load your batches.'))))
      .then(setBatches)
      .catch(e => setError((e as Error).message));

  useEffect(() => {
    setOrigin(window.location.origin); // eslint-disable-line react-hooks/set-state-in-effect -- browser-only value
    void load();
  }, []);

  const create = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    const res = await fetch('/api/batches', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ name }) });
    const data = await res.json();
    if (!res.ok) return setError(data.error || 'Could not create the batch.');
    setName('');
    setMessage(`Batch "${data.name}" created. Share its join link below.`);
    void load();
  };

  const join = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    const res = await fetch('/api/batches/join', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ code: joinCode }) });
    const data = await res.json();
    if (!res.ok) return setError(data.error || 'Could not join the batch.');
    setJoinCode('');
    setMessage(`You joined "${data.name}".`);
  };

  const input = 'rounded-xl bg-surface-2 border border-border-subtle px-4 py-2 text-sm text-text-primary';
  const button = 'rounded-xl bg-brand-500 px-4 py-2 text-sm font-bold text-white disabled:opacity-50';

  return (
    <div className="max-w-4xl mx-auto space-y-6 animate-fade-in">
      <div>
        <h1 className="text-3xl font-bold text-text-primary">Batches</h1>
        <p className="text-text-secondary mt-1">Trainers: give your class one join link. You see totals for the batch, never individual learners.</p>
      </div>
      {error && <p role="alert" className="text-sm text-danger">{error}</p>}
      {message && <p role="status" className="text-sm text-success">{message}</p>}

      <div className="grid gap-4 sm:grid-cols-2">
        <form onSubmit={create} className="rounded-2xl bg-surface-1 border border-border-subtle p-5 space-y-3">
          <h2 className="font-bold text-text-primary">Create a batch</h2>
          <label htmlFor="batch-name" className="block text-sm text-text-secondary">Batch name</label>
          <input id="batch-name" value={name} onChange={e => setName(e.target.value)} maxLength={80} required placeholder="e.g. Jan 2027 performance marketing" className={`w-full ${input}`} />
          <button type="submit" disabled={name.trim().length < 2} className={button}>Create batch</button>
        </form>
        <form onSubmit={join} className="rounded-2xl bg-surface-1 border border-border-subtle p-5 space-y-3">
          <h2 className="font-bold text-text-primary">Join a batch</h2>
          <label htmlFor="join-code" className="block text-sm text-text-secondary">6-character code from your trainer</label>
          <input id="join-code" value={joinCode} onChange={e => setJoinCode(e.target.value.toUpperCase())} maxLength={6} required className={`w-full font-mono tracking-widest ${input}`} />
          <button type="submit" disabled={joinCode.length !== 6} className={button}>Join</button>
        </form>
      </div>

      <section aria-labelledby="mine" className="space-y-3">
        <h2 id="mine" className="text-lg font-bold text-text-primary">Your batches</h2>
        {batches === null && <p className="text-sm text-text-tertiary">Loading…</p>}
        {batches?.length === 0 && <p className="text-sm text-text-tertiary">You have not created a batch yet.</p>}
        <ul className="space-y-3">
          {batches?.map(b => (
            <li key={b.id} className="rounded-2xl bg-surface-1 border border-border-subtle p-5 space-y-2">
              <div className="flex flex-wrap items-baseline justify-between gap-2">
                <h3 className="font-bold text-text-primary">{b.name}</h3>
                <span className="font-mono text-sm tracking-widest text-brand-400">{b.code}</span>
              </div>
              <p className="text-sm text-text-secondary">
                {b.members} member{b.members === 1 ? '' : 's'} · {b.runsCompleted} run{b.runsCompleted === 1 ? '' : 's'} completed · {b.casesCompleted} case{b.casesCompleted === 1 ? '' : 's'} passed (70+)
              </p>
              <input readOnly value={`${origin}/join/${b.code}`} aria-label={`Join link for ${b.name}`} onFocus={e => e.target.select()} className={`w-full font-mono ${input}`} />
            </li>
          ))}
        </ul>
      </section>
    </div>
  );
}
