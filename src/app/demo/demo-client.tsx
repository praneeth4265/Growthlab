'use client';

import { useMemo, useRef, useState } from 'react';
import Link from 'next/link';
import { BreakEvenCard } from '@/components/campaign/break-even-card';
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
import type { DaySnapshot } from '@/domain/simulation/types';

const STORAGE_KEY = 'asli-roas-demo-v1';

const inr = (n: number) => `${n < 0 ? '−' : ''}₹${Math.abs(Math.round(n)).toLocaleString('en-IN')}`;

function loadSaved(): DemoState | null {
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    return raw ? (JSON.parse(raw) as DemoState) : null;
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

function learningLabel(d: DaySnapshot): string {
  const phase = d.hiddenState.learning?.phase;
  return phase === 'ACTIVE' ? 'Active' : phase === 'LEARNING_LIMITED' ? 'Learning Limited' : 'Learning';
}

function Metric({ label, value, tone }: { label: string; value: string; tone?: 'good' | 'bad' }) {
  return (
    <div className="rounded-xl bg-surface-1 border border-border-subtle p-4">
      <p className="text-xs text-text-secondary">{label}</p>
      <p className={`text-2xl font-extrabold font-mono ${tone === 'good' ? 'text-success' : tone === 'bad' ? 'text-danger' : 'text-text-primary'}`}>{value}</p>
    </div>
  );
}

export function DemoClient() {
  const [state, setState] = useState<DemoState | null>(null);
  const [error, setError] = useState('');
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

  const choose = (decision: (typeof DEMO_CHOICES)[number]['decision']) => {
    if (!state) return;
    try {
      const next = advanceDemo(state, decision);
      if (isDemoFinished(next) && !isDemoFinished(state)) {
        track('demo_completed', {
          demo_id: DEMO_ID,
          duration_bucket: durationBucket(startedAt.current),
        });
      }
      setState(next);
      save(next);
      setError('');
      window.scrollTo({ top: 0, behavior: 'smooth' });
    } catch (e) {
      setError((e as Error).message);
    }
  };

  const restart = () => {
    save(null);
    begin(false);
  };

  // ── Intro ──────────────────────────────────────────────────────────────────
  if (!state) {
    return (
      <div className="space-y-6">
        <div>
          <p className="text-xs font-semibold text-brand-400 uppercase tracking-wider">Free demo · no sign-up · 7 simulated days</p>
          <h1 className="text-2xl sm:text-3xl font-extrabold mt-2">{config.scenarioTitle}</h1>
          <p className="text-sm text-text-secondary mt-2">
            Saanjh Threads (a fictional brand) sells cotton kurta sets for {inr(config.initialHiddenState.averageOrderValue)} and is starting
            Meta-style ads with {inr(config.baselineDailyBudget)} a day. Each day you see the results and make one change.
            Your goal: profit after ads on orders that actually get delivered.
          </p>
        </div>
        <BreakEvenCard breakEven={breakEven} />
        <div className="flex flex-wrap gap-3">
          <button type="button" onClick={() => begin(true)} className="rounded-xl bg-gradient-to-r from-brand-500 to-accent-500 px-6 py-3 text-sm font-bold text-white">
            Start day 1
          </button>
          <Link href="/break-even" className="rounded-xl bg-surface-2 border border-border-subtle px-5 py-3 text-sm font-bold text-text-primary">
            Check your own break-even first
          </Link>
        </div>
        <p className="text-[11px] text-text-tertiary">
          Modelled · seeded from public benchmarks. Not a forecast of real ad results. <Link href="/methodology" className="underline">How the model works</Link>.
        </p>
      </div>
    );
  }

  const days = state.snapshots;
  const today = days[days.length - 1];
  const yesterday = days.length > 1 ? days[days.length - 2] : undefined;
  const feedback = dayFeedback(today, yesterday, state.lastEffects, breakEven);
  const finished = isDemoFinished(state);
  const guided = days.length <= 2;

  // ── Finished ───────────────────────────────────────────────────────────────
  if (finished) {
    const debrief = generateRunDebrief(config, days, state.history);
    const t = debrief.totals!;
    return (
      <div className="space-y-6">
        <div>
          <p className="text-xs font-semibold text-brand-400 uppercase tracking-wider">Demo complete</p>
          <h1 className="text-2xl sm:text-3xl font-extrabold mt-2">
            Profit after ads: <span className={t.deliveredProfit >= 0 ? 'text-success' : 'text-danger'}>{inr(t.deliveredProfit)}</span>
          </h1>
          <p className="text-sm text-text-secondary mt-2">
            The ads dashboard showed ROAS {t.platformRoas.toFixed(2)}×. This brand needed {t.trueBreakEvenRoas?.toFixed(2)}× to break even on delivered orders.
          </p>
        </div>
        <section className="rounded-2xl bg-surface-1 border border-border-subtle p-6 space-y-2">
          <h2 className="text-lg font-bold">What happened</h2>
          <ul className="list-disc pl-5 space-y-1 text-sm text-text-secondary">{debrief.findings.slice(0, 4).map(f => <li key={f}>{f}</li>)}</ul>
        </section>
        <section className="rounded-2xl bg-surface-1 border border-border-subtle p-6 space-y-2">
          <h2 className="text-lg font-bold">An interviewer might ask you</h2>
          <p className="text-sm text-text-secondary">{debrief.interviewQuestions[0]}</p>
        </section>
        <div className="rounded-2xl border border-brand-500/30 bg-brand-500/5 p-6 space-y-3">
          <p className="text-sm text-text-primary">
            Keep going for free: 12 full 14-day briefs across fashion, beauty and nutraceuticals, and 10 interview-style diagnosis cases.
          </p>
          <div className="flex flex-wrap gap-3">
            <Link href="/sign-up" className="rounded-xl bg-gradient-to-r from-brand-500 to-accent-500 px-6 py-3 text-sm font-bold text-white">Create a free account</Link>
            <button type="button" onClick={restart} className="rounded-xl bg-surface-2 border border-border-subtle px-5 py-3 text-sm font-bold text-text-primary">Play the demo again</button>
          </div>
        </div>
      </div>
    );
  }

  // ── A day ──────────────────────────────────────────────────────────────────
  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-baseline justify-between gap-2">
        <h1 className="text-2xl font-extrabold">Day {days.length} of {DEMO_DAYS}</h1>
        <span className="rounded-full bg-surface-3 px-3 py-1 text-xs font-semibold">Ad set: {learningLabel(today)}</span>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-3 gap-3" aria-live="polite">
        <Metric label="Platform ROAS" value={`${today.roas.toFixed(2)}×`} />
        <Metric label="Cost per purchase (platform)" value={today.cpa !== null ? inr(today.cpa) : '—'} />
        <Metric label="Profit after ads today" value={inr(today.d2c?.deliveredProfit ?? 0)} tone={(today.d2c?.deliveredProfit ?? 0) >= 0 ? 'good' : 'bad'} />
      </div>

      {!guided && (
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
          <Metric label="CPM" value={inr(today.cpm)} />
          <Metric label="Click-through rate" value={`${today.ctrPercent.toFixed(2)}%`} />
          <Metric label="Orders · returned" value={`${today.d2c?.orders ?? 0} · ${today.d2c?.rtoOrders ?? 0}`} />
          <Metric label="Paid by COD" value={`${Math.round((today.d2c?.codShare ?? 0) * 100)}%`} />
        </div>
      )}

      <section className="rounded-2xl bg-surface-1 border border-border-subtle p-5 space-y-2 text-sm">
        <p className="text-text-primary">{feedback.whatChanged}</p>
        <p className="text-text-secondary"><span className="font-semibold text-text-primary">Why: </span>{feedback.why}</p>
        {guided && (
          <p className="text-xs text-text-tertiary">
            The first two days show three numbers. From day 3 you also see costs, clicks, returns and cash-on-delivery share.
          </p>
        )}
      </section>

      <section aria-labelledby="choose-title" className="space-y-3">
        <h2 id="choose-title" className="text-lg font-bold">What will you change before day {days.length + 1}?</h2>
        {error && <p role="alert" className="text-sm text-danger">{error}</p>}
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          {DEMO_CHOICES.map(c => {
            const reason = choiceUnavailableReason(state, c.decision);
            return (
              <button
                key={c.id}
                type="button"
                disabled={reason !== null}
                onClick={() => choose(c.decision)}
                className="text-left rounded-xl bg-surface-1 border border-border-subtle p-4 hover:border-brand-500/50 disabled:opacity-40 disabled:cursor-not-allowed"
              >
                <span className="block text-sm font-bold text-text-primary">{c.label}</span>
                <span className="block text-xs text-text-secondary mt-1">{reason ?? c.hint}</span>
              </button>
            );
          })}
        </div>
      </section>

      <p className="text-[11px] text-text-tertiary">
        Modelled · seeded from public benchmarks (<Link href="/methodology" className="underline">sources</Link>). Your progress is saved in this browser only.
      </p>
    </div>
  );
}
