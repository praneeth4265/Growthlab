'use client';

import { useCallback, useEffect, useState } from 'react';

interface Metrics {
  windowDays: number;
  signups: number;
  activated: number;
  sources: Array<{ source: string; signups: number; activated: number; paid: boolean }>;
  invites: { linksCreated: number; accepted: number };
  cost: { spend: Record<string, number>; totalSpend: number; paidCostPerActivated: Record<string, number | null>; blendedCostPerActivated: number | null };
  tracking: Array<{ name: string; total: number; sent: number; pending: number; failed: number; notConfigured: number }>;
  outbox: { byStatus: Record<string, number>; dead: Array<{ id: string; topic: string; lastError: string | null; attempts: number }> };
  ai: { bySourceReason: Array<{ source: string; reason: string | null; count: number; inputTokens: number; outputTokens: number }>; withGateFailures: number };
  organisationReviewQueue: Array<{ id: string; name: string; kind: string; state: string | null }>;
}

interface ReviewRow { userId: string; firstName: string; role: string; organisation: string | null; points: number; route: string | null; reasons: string[]; verdict: string | null }
interface Review { top: ReviewRow[]; random: ReviewRow[]; verdicts: Array<{ sample: string; verdict: string; count: number }> }

const inr = (n: number | null | undefined) => (n === null || n === undefined ? '—' : `₹${Math.round(n).toLocaleString('en-IN')}`);
const pct = (a: number, b: number) => (b > 0 ? `${Math.round((a / b) * 100)}%` : '—');

const card = 'rounded-2xl bg-surface-1 border border-border-subtle p-5 space-y-3';
const th = 'text-left font-semibold text-text-primary p-2';
const td = 'p-2 text-text-secondary';

export default function AdminMetricsPage() {
  const [m, setM] = useState<Metrics | null>(null);
  const [review, setReview] = useState<Review | null>(null);
  const [days, setDays] = useState(30);
  const [error, setError] = useState('');
  const [spend, setSpend] = useState({ channel: 'META', day: '', amountInr: '' });

  const load = useCallback(() => {
    fetch(`/api/admin/metrics?days=${days}`)
      .then(r => (r.ok ? r.json() : Promise.reject(new Error(r.status === 403 ? 'Admins only.' : 'Could not load metrics.'))))
      .then(setM)
      .catch(e => setError((e as Error).message));
  }, [days]);

  useEffect(() => { load(); }, [load]);

  const loadReview = () => fetch('/api/admin/score-review').then(r => r.json()).then(setReview).catch(() => setError('Could not load the review.'));

  const addSpend = async (e: React.FormEvent) => {
    e.preventDefault();
    const res = await fetch('/api/admin/ad-spend', {
      method: 'POST', headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ channel: spend.channel, day: spend.day, amountInr: Number(spend.amountInr) }),
    });
    if (!res.ok) return setError('Could not save the spend.');
    setSpend({ ...spend, amountInr: '' });
    load();
  };

  const verdict = async (row: ReviewRow, sample: 'TOP' | 'RANDOM', v: 'YES' | 'NO') => {
    await fetch('/api/admin/score-review', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ userId: row.userId, sample, verdict: v }) });
    void loadReview();
  };

  const retryOutbox = async () => {
    const r = await fetch('/api/admin/outbox', { method: 'POST' });
    if (r.ok) load();
  };

  if (error) return <p role="alert" className="text-danger text-sm">{error}</p>;
  if (!m) return <p className="text-sm text-text-tertiary">Loading…</p>;

  return (
    <div className="max-w-6xl mx-auto space-y-6 animate-fade-in">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="text-3xl font-bold text-text-primary">Launch metrics</h1>
          <p className="text-sm text-text-secondary">Real numbers from our own tables. Activated = submitted a case or reached day 3 of a run.</p>
        </div>
        <label className="text-sm text-text-secondary">Window{' '}
          <select value={days} onChange={e => setDays(Number(e.target.value))} className="ml-1 rounded-lg bg-surface-2 border border-border-subtle px-2 py-1 text-text-primary">
            {[7, 14, 30, 90].map(d => <option key={d} value={d}>{d} days</option>)}
          </select>
        </label>
      </div>

      <div className="grid gap-4 grid-cols-2 lg:grid-cols-4">
        {[
          ['Sign-ups', String(m.signups)],
          ['Activated', `${m.activated} (${pct(m.activated, m.signups)})`],
          ['Blended cost per activated', inr(m.cost.blendedCostPerActivated)],
          ['Invites accepted', `${m.invites.accepted} of ${m.invites.linksCreated} links`],
        ].map(([label, value]) => (
          <div key={label} className={card}><p className="text-xs text-text-tertiary">{label}</p><p className="text-xl font-bold text-text-primary">{value}</p></div>
        ))}
      </div>

      <section className={card} aria-labelledby="src">
        <h2 id="src" className="font-bold text-text-primary">Sign-ups by first-touch source</h2>
        <div className="overflow-x-auto"><table className="w-full text-sm">
          <thead><tr><th className={th}>Source</th><th className={th}>Sign-ups</th><th className={th}>Activated</th><th className={th}>Rate</th></tr></thead>
          <tbody>{m.sources.map(s => (
            <tr key={s.source} className="border-t border-border-subtle"><td className={td}>{s.source}</td><td className={td}>{s.signups}</td><td className={td}>{s.activated}</td><td className={td}>{pct(s.activated, s.signups)}</td></tr>
          ))}</tbody>
        </table></div>
      </section>

      <section className={card} aria-labelledby="cost">
        <h2 id="cost" className="font-bold text-text-primary">Ad spend and cost per activated user</h2>
        <p className="text-sm text-text-secondary">
          Meta: {inr(m.cost.spend.META ?? 0)} → {inr(m.cost.paidCostPerActivated.META)} per paid activated user ·
          Google: {inr(m.cost.spend.GOOGLE ?? 0)} → {inr(m.cost.paidCostPerActivated.GOOGLE)} per paid activated user ·
          Blended: {inr(m.cost.totalSpend)} → {inr(m.cost.blendedCostPerActivated)} per activated user
        </p>
        <form onSubmit={addSpend} className="flex flex-wrap items-end gap-2 text-sm">
          <label className="text-text-secondary">Channel<select value={spend.channel} onChange={e => setSpend({ ...spend, channel: e.target.value })} className="block rounded-lg bg-surface-2 border border-border-subtle px-2 py-1.5 text-text-primary"><option>META</option><option>GOOGLE</option></select></label>
          <label className="text-text-secondary">Day<input type="date" required value={spend.day} onChange={e => setSpend({ ...spend, day: e.target.value })} className="block rounded-lg bg-surface-2 border border-border-subtle px-2 py-1 text-text-primary" /></label>
          <label className="text-text-secondary">Amount (₹)<input type="number" min="1" step="1" required value={spend.amountInr} onChange={e => setSpend({ ...spend, amountInr: e.target.value })} className="block w-32 rounded-lg bg-surface-2 border border-border-subtle px-2 py-1 text-text-primary" /></label>
          <button type="submit" className="rounded-lg bg-brand-500 px-3 py-1.5 font-semibold text-white">Add spend</button>
        </form>
      </section>

      <section className={card} aria-labelledby="trk">
        <h2 id="trk" className="font-bold text-text-primary">Tracking reconciliation</h2>
        <p className="text-xs text-text-tertiary">First-party log versus Conversions API. Only consenting adults are eligible, so &quot;sent&quot; is always lower than the total.</p>
        <div className="overflow-x-auto"><table className="w-full text-sm">
          <thead><tr><th className={th}>Event</th><th className={th}>Logged</th><th className={th}>Sent to Meta</th><th className={th}>Pending</th><th className={th}>Failed</th><th className={th}>Not configured</th></tr></thead>
          <tbody>{m.tracking.map(t => (
            <tr key={t.name} className="border-t border-border-subtle"><td className={td}>{t.name}</td><td className={td}>{t.total}</td><td className={td}>{t.sent}</td><td className={td}>{t.pending}</td><td className={td}>{t.failed}</td><td className={td}>{t.notConfigured}</td></tr>
          ))}</tbody>
        </table></div>
      </section>

      <div className="grid gap-4 lg:grid-cols-2">
        <section className={card} aria-labelledby="obx">
          <h2 id="obx" className="font-bold text-text-primary">Outbox to n8n</h2>
          <p className="text-sm text-text-secondary">{Object.entries(m.outbox.byStatus).map(([k, v]) => `${k.toLowerCase()}: ${v}`).join(' · ') || 'Empty'}</p>
          {m.outbox.dead.length > 0 && (
            <>
              <ul className="text-xs text-text-tertiary space-y-1">{m.outbox.dead.map(d => <li key={d.id}>{d.topic}: {d.lastError} ({d.attempts} tries)</li>)}</ul>
              <button type="button" onClick={() => void retryOutbox()} className="rounded-lg bg-surface-2 border border-border-subtle px-3 py-1.5 text-sm font-semibold text-text-primary">Retry dead messages</button>
            </>
          )}
        </section>
        <section className={card} aria-labelledby="ai">
          <h2 id="ai" className="font-bold text-text-primary">AI debriefs</h2>
          <ul className="text-sm text-text-secondary space-y-1">
            {m.ai.bySourceReason.map(a => <li key={`${a.source}-${a.reason}`}>{a.source}{a.reason ? ` (${a.reason})` : ''}: {a.count} · {a.inputTokens + a.outputTokens} tokens</li>)}
            <li>Debriefs where the fact-check gate rejected at least one draft: {m.ai.withGateFailures}</li>
          </ul>
        </section>
      </div>

      {m.organisationReviewQueue.length > 0 && (
        <section className={card} aria-labelledby="orgq">
          <h2 id="orgq" className="font-bold text-text-primary">Institutes to check by hand</h2>
          <ul className="text-sm text-text-secondary">{m.organisationReviewQueue.map(o => <li key={o.id}>{o.name}{o.state ? `, ${o.state}` : ''}</li>)}</ul>
        </section>
      )}

      <section className={card} aria-labelledby="rev">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h2 id="rev" className="font-bold text-text-primary">Scoring review: top 20 versus random 20</h2>
          <button type="button" onClick={() => void loadReview()} className="rounded-lg bg-surface-2 border border-border-subtle px-3 py-1.5 text-sm font-semibold text-text-primary">{review ? 'Refresh' : 'Load review'}</button>
        </div>
        <p className="text-xs text-text-tertiary">For each person: would a personal message be worth it? If the top list is not clearly better than the random list, the weights are wrong.</p>
        {review && (
          <>
            <p className="text-sm text-text-secondary">Verdicts so far: {review.verdicts.map(v => `${v.sample.toLowerCase()} ${v.verdict.toLowerCase()} ${v.count}`).join(' · ') || 'none'}</p>
            {(['TOP', 'RANDOM'] as const).map(sample => (
              <div key={sample} className="overflow-x-auto">
                <h3 className="text-sm font-semibold text-text-primary mt-2">{sample === 'TOP' ? 'Top 20' : 'Random 20'}</h3>
                <table className="w-full text-xs">
                  <thead><tr><th className={th}>Person</th><th className={th}>Score</th><th className={th}>Route</th><th className={th}>Why</th><th className={th}>Worth a message?</th></tr></thead>
                  <tbody>{(sample === 'TOP' ? review.top : review.random).map(r => (
                    <tr key={r.userId} className="border-t border-border-subtle align-top">
                      <td className={td}>{r.firstName} · {r.role.toLowerCase()}{r.organisation ? ` · ${r.organisation}` : ''}</td>
                      <td className={td}>{r.points}</td><td className={td}>{r.route ?? '—'}</td>
                      <td className={td}>{r.reasons.join(', ') || '—'}</td>
                      <td className={td}>
                        {r.verdict ? r.verdict.toLowerCase() : (
                          <span className="flex gap-1">
                            <button type="button" onClick={() => void verdict(r, sample, 'YES')} className="rounded bg-surface-2 px-2 py-0.5">Yes</button>
                            <button type="button" onClick={() => void verdict(r, sample, 'NO')} className="rounded bg-surface-2 px-2 py-0.5">No</button>
                          </span>
                        )}
                      </td>
                    </tr>
                  ))}</tbody>
                </table>
              </div>
            ))}
          </>
        )}
      </section>
    </div>
  );
}
