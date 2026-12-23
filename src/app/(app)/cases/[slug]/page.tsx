'use client';

import { use, useCallback, useEffect, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import type { EvidenceTable } from '@/domain/cases/engine';
import { GuestDialog } from '@/components/auth/guest';
import { Art, caseArt } from '@/components/art/art';
import { ScoreBars } from '@/components/run/score-bars';
import '@/components/run/run.css';
import '@/components/run/report.css';
import '../cases.css';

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

const RATING: Record<string, string> = { BEST: 'The best move', ACCEPTABLE: 'Would do', HARMFUL: 'Would hurt' };

function Evidence({ title, table }: { title: string; table: EvidenceTable }) {
  return (
    <>
      <div className="case-table" tabIndex={0} role="region" aria-label={title}>
        <table>
          <thead><tr>{table.columns.map(c => <th key={c} scope="col">{c}</th>)}</tr></thead>
          <tbody>{table.rows.map((row, i) => <tr key={i}>{row.map((cell, j) => <td key={j}>{cell}</td>)}</tr>)}</tbody>
        </table>
      </div>
      {table.note && <p>{table.note}</p>}
    </>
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
  const [full, setFull] = useState<string | null>(null);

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
      const data = await attemptRes.json();
      if (data.code === 'GUEST_LIMIT') setFull(data.error);
      else setError(data.error || 'Could not start this case.');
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

  if (!play) return <p className="run-wait" role={error ? 'alert' : 'status'}>{error || 'Opening the case…'}</p>;

  const opened = Object.keys(evidence);
  const timeLeft = play.timeBudgetMinutes - minutesUsed;
  const step = Math.min(...play.cards.map(k => k.costMinutes));
  const note = <p className="run-note">Modelled. Seeded from public benchmarks. <Link href="/methodology">See the sources</Link></p>;

  if (result) {
    const { score } = result;
    return (
      <div className="report">
        <div className="report-head">
          <Art name={result.score.total >= 70 ? 'kabu-party' : 'kabu-worried'} sizes="15rem" className="report-kabu" />
          <div>
            <h1>{play.title}</h1>
            <p className="report-money"><strong>{score.total}</strong><span>out of 100</span></p>
          </div>
          <div className="report-do">
            <button type="button" className="btn btn-ink" onClick={() => void start()}>Try it again</button>
            <Link href="/cases" className="btn btn-line">All cases</Link>
          </div>
        </div>
        <div className="report-body">
          <section className="report-two">
            <div>
              <h2>What really happened</h2>
              <p className="case-reveal">{result.reveal}</p>
              <p>The reports that showed it: {result.keyReports.join(', ')}.</p>
            </div>
            <div>
              <h2>Your score</h2>
              <ScoreBars parts={[
                { label: 'Evidence you opened', points: score.evidence, max: 15 }, { label: 'Causes you named', points: score.diagnosis, max: 40 },
                { label: 'What you would do', points: score.action, max: 30 }, { label: 'Matching evidence to causes', points: score.linking, max: 15 },
              ]} />
              <ul>{score.details.map(d => <li key={d}>{d}</li>)}</ul>
            </div>
          </section>
          <section className="report-two">
            <div>
              <h2>The causes</h2>
              <ul>
                {result.rootCauses.map(x => (
                  <li key={x.id} className="case-answer" data-good={x.correct}>
                    <p><b>{x.correct ? 'Real' : 'Not it'}{x.chosen && ', and you picked it'}</b></p><p>{x.text}</p><p>{x.why}</p>
                  </li>
                ))}
              </ul>
            </div>
            <div>
              <h2>The moves</h2>
              <ul>
                {result.actions.map(x => (
                  <li key={x.id} className="case-answer" data-good={x.rating === 'BEST'} data-bad={x.rating === 'HARMFUL'}>
                    <p><b>{RATING[x.rating]}{x.chosen && ', and you picked it'}</b></p><p>{x.text}</p><p>{x.why}</p>
                  </li>
                ))}
              </ul>
            </div>
          </section>
          {note}
        </div>
      </div>
    );
  }

  return (
    <div className="case">
      <header className="case-head">
        <div><h1>{play.title}</h1><p>{play.prompt}</p></div>
        <Art name={caseArt(slug)} sizes="(max-width: 56rem) 92vw, 26vw" eager />
      </header>
      {error && <p role="alert" className="run-alert">{error}</p>}
      <GuestDialog open={full !== null} full={full} back={`/cases/${slug}`} onClose={() => router.push('/cases')} onReady={() => undefined} />
      <div className="case-body">
        <section aria-labelledby="evidence-title">
          <div className="case-clock">
            <h2 id="evidence-title">Open the reports that matter</h2>
            <p aria-live="polite"><b>{timeLeft} minutes left</b> of {play.timeBudgetMinutes}</p>
            <div aria-hidden="true">{Array.from({ length: Math.round(play.timeBudgetMinutes / step) }, (_, i) => <i key={i} data-spent={i * step >= timeLeft} />)}</div>
          </div>
          <ul className="case-files">
            {play.cards.map(card => {
              const table = evidence[card.id];
              return (
                <li key={card.id} data-open={Boolean(table)}>
                  {table
                    ? <><h3>{card.title}</h3><Evidence title={card.title} table={table} /></>
                    : <button type="button" disabled={busy || timeLeft < card.costMinutes} onClick={() => void unlock(card.id)}><b>{card.title}</b><span>{timeLeft < card.costMinutes ? 'No time left' : `Open, ${card.costMinutes} minutes`}</span></button>}
                </li>
              );
            })}
          </ul>
        </section>

        <form className="desk case-sheet" onSubmit={e => { e.preventDefault(); void submit(); }}>
          <fieldset>
            <legend>What is the root cause?</legend>
            <p>Pick every one you believe. Wrong picks cost points.</p>
            {play.rootCauses.map(x => {
              const on = causes.includes(x.id);
              return (
                <div key={x.id} className="desk-row" data-on={on}>
                  <label><input type="checkbox" checked={on} onChange={() => toggleCause(x.id)} /><span>{x.text}</span></label>
                  {on && (
                    <fieldset className="desk-more">
                      <legend>Which reports show it?</legend>
                      {opened.length === 0 && <p>Open a report first.</p>}
                      {opened.map(id => (
                        <label key={id}>
                          <input type="checkbox" checked={(links[x.id] ?? []).includes(id)} onChange={() => toggleLink(x.id, id)} />
                          <span>{play.cards.find(k => k.id === id)?.title}</span>
                        </label>
                      ))}
                    </fieldset>
                  )}
                </div>
              );
            })}
          </fieldset>
          <fieldset>
            <legend>What do you do next?</legend>
            {play.actions.map(x => (
              <div key={x.id} className="desk-row" data-on={action === x.id}>
                <label><input type="radio" name="action" checked={action === x.id} onChange={() => setAction(x.id)} /><span>{x.text}</span></label>
              </div>
            ))}
          </fieldset>
          <label className="case-why">
            <b>Why, in one line?</b>
            <input type="text" maxLength={200} value={justification} onChange={e => setJustification(e.target.value)} />
            <small>Saved with your answer, not graded.</small>
          </label>
          <button type="submit" className="btn btn-ink" disabled={busy || causes.length === 0 || !action || justification.trim().length === 0}>{busy ? 'One moment…' : 'Hand it in'}</button>
          <details>
            <summary>How it is scored</summary>
            <ul>{play.rubric.map(r => <li key={r}>{r}</li>)}</ul>
          </details>
        </form>
        {note}
      </div>
    </div>
  );
}
