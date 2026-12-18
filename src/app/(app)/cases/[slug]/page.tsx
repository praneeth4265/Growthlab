'use client';

import { use, useCallback, useEffect, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { Lock, Clock, CheckCircle2, XCircle } from 'lucide-react';
import type { EvidenceTable } from '@/domain/cases/engine';

interface PlayData {
  slug: string;
  code: string;
  title: string;
  skillLabel: string;
  difficulty: string;
  prompt: string;
  timeBudgetMinutes: number;
  rubric: string[];
  cards: Array<{ id: string; title: string; costMinutes: number }>;
  rootCauses: Array<{ id: string; text: string }>;
  actions: Array<{ id: string; text: string }>;
}

interface Result {
  score: { evidence: number; diagnosis: number; action: number; linking: number; total: number; details: string[] };
  reveal: string;
  rootCauses: Array<{ id: string; text: string; correct: boolean; why: string; chosen: boolean }>;
  actions: Array<{ id: string; text: string; rating: 'BEST' | 'ACCEPTABLE' | 'HARMFUL'; why: string; chosen: boolean }>;
  keyReports: string[];
}

function EvidenceView({ table }: { table: EvidenceTable }) {
  return (
    <div className="overflow-x-auto">
      <table className="w-full text-xs font-mono">
        <thead>
          <tr className="text-text-tertiary text-left">
            {table.columns.map(c => <th key={c} scope="col" className="py-1 pr-3 font-medium whitespace-nowrap">{c}</th>)}
          </tr>
        </thead>
        <tbody>
          {table.rows.map((row, i) => (
            <tr key={i} className="border-t border-border-subtle">
              {row.map((cell, j) => <td key={j} className="py-1.5 pr-3 text-text-primary whitespace-nowrap">{cell}</td>)}
            </tr>
          ))}
        </tbody>
      </table>
      {table.note && <p className="text-xs text-text-tertiary mt-2">{table.note}</p>}
    </div>
  );
}

export default function CasePlayPage({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = use(params);
  const router = useRouter();
  const [play, setPlay] = useState<PlayData | null>(null);
  const [attemptId, setAttemptId] = useState<string | null>(null);
  const [evidence, setEvidence] = useState<Record<string, EvidenceTable>>({});
  const [minutesUsed, setMinutesUsed] = useState(0);
  const [causes, setCauses] = useState<string[]>([]);
  const [links, setLinks] = useState<Record<string, string[]>>({});
  const [action, setAction] = useState('');
  const [justification, setJustification] = useState('');
  const [result, setResult] = useState<Result | null>(null);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  const start = useCallback(async () => {
    setError('');
    const playRes = await fetch(`/api/cases/${slug}`);
    if (playRes.status === 401) {
      router.replace(`/sign-in?callbackUrl=/cases/${slug}`);
      return;
    }
    if (!playRes.ok) {
      setError((await playRes.json()).error || 'Unable to load this case.');
      return;
    }
    setPlay(await playRes.json());
    const attemptRes = await fetch(`/api/cases/${slug}/attempts`, { method: 'POST' });
    if (!attemptRes.ok) {
      setError((await attemptRes.json()).error || 'Unable to start this case.');
      return;
    }
    const attempt = await attemptRes.json();
    setAttemptId(attempt.attemptId);
    setEvidence(attempt.evidence);
    setMinutesUsed(attempt.minutesUsed);
    setResult(null);
    setCauses([]);
    setLinks({});
    setAction('');
    setJustification('');
  }, [slug, router]);

  useEffect(() => {
    // Loading data on mount; the state updates happen after the awaits resolve.
    void start(); // eslint-disable-line react-hooks/set-state-in-effect
  }, [start]);

  const unlock = async (cardId: string) => {
    if (!attemptId) return;
    setBusy(true);
    setError('');
    try {
      const res = await fetch(`/api/case-attempts/${attemptId}/unlock`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ cardId }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error || 'Unable to open this report.');
        return;
      }
      setEvidence(prev => ({ ...prev, [cardId]: data.table }));
      setMinutesUsed(data.minutesUsed);
    } finally {
      setBusy(false);
    }
  };

  const toggleCause = (id: string) =>
    setCauses(prev => (prev.includes(id) ? prev.filter(c => c !== id) : [...prev, id]));

  const toggleLink = (cause: string, card: string) =>
    setLinks(prev => {
      const current = prev[cause] ?? [];
      return { ...prev, [cause]: current.includes(card) ? current.filter(c => c !== card) : [...current, card] };
    });

  const submit = async () => {
    if (!attemptId) return;
    setBusy(true);
    setError('');
    try {
      const res = await fetch(`/api/case-attempts/${attemptId}/submit`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ rootCauses: causes, links, action, justification }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error || 'Unable to submit.');
        return;
      }
      setResult(data);
      window.scrollTo({ top: 0, behavior: 'smooth' });
    } finally {
      setBusy(false);
    }
  };

  if (!play) {
    return <div className="text-center py-12 text-xs text-text-tertiary">{error || 'Loading case…'}</div>;
  }

  const unlockedIds = Object.keys(evidence);
  const timeLeft = play.timeBudgetMinutes - minutesUsed;

  if (result) {
    return (
      <div className="max-w-4xl mx-auto space-y-6 pb-12">
        <div className="rounded-3xl bg-surface-1 border border-border-subtle p-8 text-center space-y-2">
          <p className="text-xs uppercase tracking-wider text-brand-400 font-semibold">{play.code} · {play.title}</p>
          <p className="text-5xl font-extrabold text-text-primary">{result.score.total}<span className="text-2xl text-text-tertiary">/100</span></p>
          <p className="text-xs text-text-secondary">
            Evidence {result.score.evidence}/15 · Diagnosis {result.score.diagnosis}/40 · Action {result.score.action}/30 · Linking {result.score.linking}/15
          </p>
        </div>

        <section className="rounded-2xl bg-surface-1 border border-border-subtle p-6 space-y-2">
          <h2 className="text-lg font-bold text-text-primary">What really happened</h2>
          <p className="text-sm text-text-secondary">{result.reveal}</p>
          <p className="text-xs text-text-tertiary">Key reports: {result.keyReports.join(', ')}.</p>
          <ul className="text-xs text-text-tertiary list-disc pl-5">{result.score.details.map(d => <li key={d}>{d}</li>)}</ul>
        </section>

        <section className="rounded-2xl bg-surface-1 border border-border-subtle p-6 space-y-3">
          <h2 className="text-lg font-bold text-text-primary">Root causes</h2>
          {result.rootCauses.map(c => (
            <div key={c.id} className="flex gap-3 text-sm">
              {c.correct ? <CheckCircle2 className="h-5 w-5 text-success shrink-0" aria-label="Real cause" /> : <XCircle className="h-5 w-5 text-text-tertiary shrink-0" aria-label="Not a cause" />}
              <div>
                <p className="text-text-primary font-medium">{c.text}{c.chosen ? ' (you chose this)' : ''}</p>
                <p className="text-text-secondary text-xs">{c.why}</p>
              </div>
            </div>
          ))}
        </section>

        <section className="rounded-2xl bg-surface-1 border border-border-subtle p-6 space-y-3">
          <h2 className="text-lg font-bold text-text-primary">Actions</h2>
          {result.actions.map(a => (
            <div key={a.id} className="text-sm">
              <p className="text-text-primary font-medium">
                <span className={a.rating === 'BEST' ? 'text-success' : a.rating === 'HARMFUL' ? 'text-danger' : 'text-warning'}>{a.rating.toLowerCase()}</span>
                {' · '}{a.text}{a.chosen ? ' (you chose this)' : ''}
              </p>
              <p className="text-text-secondary text-xs">{a.why}</p>
            </div>
          ))}
        </section>

        <div className="flex flex-wrap gap-3">
          <button type="button" onClick={() => void start()} className="rounded-xl bg-gradient-to-r from-brand-500 to-accent-500 px-5 py-2.5 text-sm font-bold text-white">
            Try this case again
          </button>
          <Link href="/cases" className="rounded-xl bg-surface-2 border border-border-subtle px-5 py-2.5 text-sm font-bold text-text-primary">All cases</Link>
        </div>
      </div>
    );
  }

  return (
    <div className="max-w-5xl mx-auto space-y-6 pb-12">
      <div>
        <Link href="/cases" className="text-xs text-text-tertiary hover:text-text-primary">← All cases</Link>
        <p className="text-xs font-semibold text-brand-400 mt-2">{play.code} · {play.skillLabel} · {play.difficulty}</p>
        <h1 className="text-2xl font-extrabold text-text-primary">{play.title}</h1>
      </div>

      <section className="rounded-2xl border border-brand-500/30 bg-brand-500/5 p-6 space-y-3">
        <p className="text-base text-text-primary leading-relaxed">{play.prompt}</p>
        <details className="text-xs text-text-secondary">
          <summary className="cursor-pointer font-semibold">How this case is scored</summary>
          <ul className="list-disc pl-5 mt-2 space-y-1">{play.rubric.map(r => <li key={r}>{r}</li>)}</ul>
        </details>
        <p className="text-[10px] uppercase tracking-wider text-text-tertiary">Modelled · seeded from public benchmarks</p>
      </section>

      {error && <p role="alert" className="rounded-xl border border-danger/20 bg-danger/10 px-4 py-3 text-sm text-danger">{error}</p>}

      <section aria-labelledby="evidence-title" className="space-y-3">
        <div className="flex items-center justify-between">
          <h2 id="evidence-title" className="text-lg font-bold text-text-primary">1. Pull reports</h2>
          <span className="inline-flex items-center gap-1 text-xs font-mono text-text-secondary" aria-live="polite">
            <Clock className="h-4 w-4" aria-hidden="true" /> {timeLeft} of {play.timeBudgetMinutes} min left
          </span>
        </div>
        <div className="grid grid-cols-1 gap-3">
          {play.cards.map(card => (
            <div key={card.id} className="rounded-2xl bg-surface-1 border border-border-subtle p-4">
              <div className="flex items-center justify-between gap-3">
                <h3 className="text-sm font-bold text-text-primary">{card.title}</h3>
                {!evidence[card.id] && (
                  <button
                    type="button"
                    disabled={busy || timeLeft < card.costMinutes}
                    onClick={() => void unlock(card.id)}
                    className="inline-flex items-center gap-1.5 rounded-lg bg-surface-3 px-3 py-1.5 text-xs font-semibold text-text-primary disabled:opacity-40"
                  >
                    <Lock className="h-3.5 w-3.5" aria-hidden="true" /> Open ({card.costMinutes} min)
                  </button>
                )}
              </div>
              {evidence[card.id] && <div className="mt-3"><EvidenceView table={evidence[card.id]} /></div>}
            </div>
          ))}
        </div>
      </section>

      <section aria-labelledby="diagnosis-title" className="rounded-2xl bg-surface-1 border border-border-subtle p-6 space-y-4">
        <h2 id="diagnosis-title" className="text-lg font-bold text-text-primary">2. What is the root cause?</h2>
        <p className="text-xs text-text-secondary">Pick every cause you believe is real. Wrong picks cost points.</p>
        {play.rootCauses.map(c => (
          <div key={c.id} className="space-y-2">
            <label className="flex items-start gap-3 text-sm text-text-primary cursor-pointer">
              <input type="checkbox" className="mt-1 h-4 w-4" checked={causes.includes(c.id)} onChange={() => toggleCause(c.id)} />
              {c.text}
            </label>
            {causes.includes(c.id) && (
              <fieldset className="ml-7 text-xs text-text-secondary">
                <legend className="mb-1">Which reports support this?</legend>
                {unlockedIds.length === 0 && <p className="text-text-tertiary">Open a report first.</p>}
                <div className="flex flex-wrap gap-3">
                  {unlockedIds.map(id => (
                    <label key={id} className="inline-flex items-center gap-1.5 cursor-pointer">
                      <input type="checkbox" className="h-3.5 w-3.5" checked={(links[c.id] ?? []).includes(id)} onChange={() => toggleLink(c.id, id)} />
                      {play.cards.find(card => card.id === id)?.title}
                    </label>
                  ))}
                </div>
              </fieldset>
            )}
          </div>
        ))}
      </section>

      <section aria-labelledby="action-title" className="rounded-2xl bg-surface-1 border border-border-subtle p-6 space-y-3">
        <h2 id="action-title" className="text-lg font-bold text-text-primary">3. What do you do next?</h2>
        {play.actions.map(a => (
          <label key={a.id} className="flex items-start gap-3 text-sm text-text-primary cursor-pointer">
            <input type="radio" name="action" className="mt-1 h-4 w-4" checked={action === a.id} onChange={() => setAction(a.id)} />
            {a.text}
          </label>
        ))}
        <label className="block text-sm text-text-primary pt-2">
          In one line, why?
          <input
            type="text"
            maxLength={200}
            value={justification}
            onChange={e => setJustification(e.target.value)}
            className="mt-1 w-full rounded-xl bg-surface-2 border border-border-subtle px-3 py-2 text-sm text-text-primary"
            placeholder="Saved with your answer, not graded"
          />
        </label>
      </section>

      <button
        type="button"
        disabled={busy || causes.length === 0 || !action || justification.trim().length === 0}
        onClick={() => void submit()}
        className="w-full sm:w-auto rounded-xl bg-gradient-to-r from-brand-500 to-accent-500 px-6 py-3 text-sm font-bold text-white disabled:opacity-50"
      >
        Submit diagnosis
      </button>
    </div>
  );
}
