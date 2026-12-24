'use client';

import { useMemo, useRef, useState } from 'react';
import Link from 'next/link';
import { Art } from '@/components/art/art';
import { BreakEven } from '@/components/campaign/break-even-card';
import { inr, toRunDay } from '@/components/run/metrics';
import { RunBoard } from '@/components/run/run-board';
import { GuessStep } from '@/components/run/guess-step';
import { countCalls, type Guess } from '@/domain/retention/calls';
import {
  DEMO_CHOICES,
  DEMO_DAYS,
  advanceDemo,
  choiceUnavailableReason,
  dayFeedback,
  demoBreakEven,
  demoConfig,
  isDemoFinished,
  startDemo,
  type DemoState,
} from '@/domain/demo/demo';
import { generateRunDebrief } from '@/domain/simulation/debrief';
import { track } from '@/lib/tracking/client';

const DEMO_ID = 'fashion_7d';
const nowMs = () => Date.now();

/** How long the demo took, in coarse buckets; "resumed" when it was started on an earlier visit. */
function durationBucket(startedAt: number | null): string {
  if (startedAt === null) return 'resumed';
  const minutes = (Date.now() - startedAt) / 60_000;
  if (minutes < 5) return 'under_5m';
  if (minutes < 15) return '5_15m';
  return 'over_15m';
}

const STORAGE_KEY = 'asli-roas-demo-v1';

function loadSaved(): DemoState | null {
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    const saved = raw ? (JSON.parse(raw) as DemoState) : null;
    // Anything unreadable starts a new demo instead of breaking the page on every visit.
    return saved && saved.seed && Array.isArray(saved.snapshots) && saved.snapshots.length > 0 && Array.isArray(saved.history) ? saved : null;
  } catch {
    return null;
  }
}

function save(state: DemoState | null) {
  try {
    if (state) window.localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
    else window.localStorage.removeItem(STORAGE_KEY);
  } catch {
    // Storage can be unavailable (private mode); the demo still works without it.
  }
}

function newSeed(): string {
  const bytes = new Uint8Array(8);
  crypto.getRandomValues(bytes);
  return Array.from(bytes, b => b.toString(16).padStart(2, '0')).join('');
}

export function DemoClient() {
  const [state, setState] = useState<DemoState | null>(null);
  const [error, setError] = useState('');
  const [choiceId, setChoiceId] = useState('hold');
  const [asking, setAsking] = useState(false);
  const config = useMemo(() => demoConfig(), []);
  const breakEven = useMemo(() => demoBreakEven(), []);
  // When this visit started a fresh demo; null for a resumed one.
  const startedAt = useRef<number | null>(null);

  const begin = (resume: boolean) => {
    const saved = resume ? loadSaved() : null;
    const next = saved ?? startDemo(newSeed());
    if (!saved) {
      startedAt.current = nowMs();
      track('demo_started', { demo_id: DEMO_ID });
    }
    setState(next);
    save(next);
  };

  const choose = (decision: (typeof DEMO_CHOICES)[number]['decision'], guess?: Guess) => {
    if (!state) return;
    setAsking(false);
    try {
      const next = advanceDemo(state, decision, guess);
      if (isDemoFinished(next) && !isDemoFinished(state)) {
        track('demo_completed', {
          demo_id: DEMO_ID,
          duration_bucket: durationBucket(startedAt.current),
        });
      }
      setState(next);
      save(next);
      setError('');
      setChoiceId('hold');
      // The board brings itself back to the top; the end screen replaces it.
      if (isDemoFinished(next)) window.scrollTo({ top: 0, behavior: 'instant' });
    } catch (e) {
      setError((e as Error).message);
    }
  };

  const restart = () => {
    save(null);
    begin(false);
  };

  const note = <p className="run-note">Modelled. Seeded from public benchmarks. <Link href="/methodology">See the sources</Link></p>;

  if (!state) {
    return (
      <>
        <header className="brief-head has-art">
          <Art name="fashion-launch" sizes="(max-width: 56rem) 92vw, 34vw" eager />
          <h1>Run Saanjh Threads&apos; ads for 7 days</h1>
          <BreakEven breakEven={breakEven} />
        </header>
        <div className="brief-body">
          <p className="demo-lead">
            This fictional brand sells cotton kurta sets for {inr(config.initialHiddenState.averageOrderValue)} and starts with {inr(config.baselineDailyBudget)} a day.
            Each day you see what happened and change one thing. End the week with money left after ads.
          </p>
          <div className="brief-go">
            <button type="button" className="btn btn-ink" onClick={() => begin(true)}>Run day 1</button>
            <Link href="/break-even">Use your own numbers instead</Link>
          </div>
          {note}
        </div>
      </>
    );
  }

  const days = state.snapshots;
  const today = days[days.length - 1];

  if (isDemoFinished(state)) {
    const debrief = generateRunDebrief(config, days, state.history);
    const t = debrief.totals!;
    const calls = countCalls(days.map(d => ({ dayNumber: d.dayNumber, profit: d.d2c?.deliveredProfit ?? null })), state.history);
    return (
      <>
        <header className="brief-head has-art">
          <Art name={t.deliveredProfit >= 0 ? 'kabu-party' : 'kabu-worried'} sizes="(max-width: 56rem) 92vw, 34vw" />
          <h1>{t.deliveredProfit >= 0 ? 'You made' : 'You lost'} {inr(Math.abs(t.deliveredProfit))}</h1>
          <div className="even">
            <div><strong>{t.platformRoas.toFixed(2)}×</strong><p>is the ROAS the ads dashboard showed</p></div>
            <div><strong>{t.trueBreakEvenRoas === null ? 'None' : `${t.trueBreakEvenRoas.toFixed(2)}×`}</strong><p>is what this brand needed to break even</p></div>
          </div>
        </header>
        <div className="brief-body demo-end">
          <section>
            <h2>What happened</h2>
            {calls.of > 0 && <p className="calls"><b>You called {calls.right} of {calls.of} days.</b></p>}
            <ul>{debrief.findings.slice(0, 4).map(f => <li key={f}>{f}</li>)}</ul>
          </section>
          <section>
            <h2>An interviewer might ask</h2>
            <p>{debrief.interviewQuestions[0]}</p>
          </section>
          <div className="brief-go">
            <Link href="/scenarios" className="btn btn-ink">Pick a 14-day campaign</Link>
            <button type="button" className="btn btn-line" onClick={restart}>Play again</button>
            <p>You can run two as a guest.</p>
          </div>
          {note}
        </div>
      </>
    );
  }

  const feedback = dayFeedback(today, days[days.length - 2], state.lastEffects, breakEven);
  const next = days.length + 1;
  const choice = DEMO_CHOICES.find(c => c.id === choiceId)!;
  return (
    <RunBoard
      title="Saanjh Threads, 7-day demo" days={days.map(toRunDay)} totalDays={DEMO_DAYS} totalBudget={config.totalBudget} need={breakEven.trueBreakEvenRoas}
      decisions={state.history} simple={days.length <= 2}
      story={<div className="run-story"><p>{feedback.whatChanged}</p><p><b>Why:</b> {feedback.why}</p></div>}
    >
      <form className="desk" onSubmit={e => { e.preventDefault(); setAsking(true); }}>
        <fieldset>
          <legend>Change one thing before day {next}</legend>
          {DEMO_CHOICES.map(c => {
            const reason = choiceUnavailableReason(state, c.decision);
            const on = c.id === choiceId;
            return (
              <div key={c.id} className="desk-row" data-on={on}>
                <label>
                  <input type="radio" name="decision" checked={on} disabled={reason !== null} onChange={() => { setChoiceId(c.id); setAsking(false); }} />
                  <span>{c.label}</span>
                </label>
                {(on || reason) && <div className="desk-more"><p>{reason ?? c.hint}</p></div>}
              </div>
            );
          })}
        </fieldset>
        {error && <p role="alert">{error}</p>}
        {asking
          ? <GuessStep day={next} choice={choice.label} ask onRun={g => choose(choice.decision, g)} onBack={() => setAsking(false)} />
          : <button type="submit" className="btn btn-ink">Run day {next}</button>}
      </form>
    </RunBoard>
  );
}
