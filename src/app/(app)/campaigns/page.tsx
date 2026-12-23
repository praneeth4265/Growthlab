'use client';

import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useEffect, useState } from 'react';
import '@/components/run/run.css';
import './runs.css';

interface Run {
  id: string; title: string; status: string; currentDay: number; totalDays: number;
  finalScore: number | null; finalGrade: string | null; updatedAt: string;
}

const LINK: Record<string, string> = { COMPLETED: 'Read the report', DRAFT: 'Open the briefing', ABANDONED: 'Look back' };
const STATE: Record<string, string> = { ACTIVE: 'Running', PAUSED: 'On hold', COMPLETED: 'Finished', ABANDONED: 'Gave up', DRAFT: 'Not started' };
const href = (r: Run) => `/campaigns/${r.id}${r.status === 'COMPLETED' ? '/report' : r.status === 'DRAFT' ? '/briefing' : ''}`;

export default function MyRunsPage() {
  const router = useRouter();
  const [runs, setRuns] = useState<Run[] | null>(null);
  const [error, setError] = useState('');

  useEffect(() => {
    fetch('/api/campaigns')
      .then(async res => {
        if (res.status === 401) return router.replace('/sign-in?callbackUrl=/campaigns');
        if (!res.ok) throw new Error('Could not load your runs. Please refresh the page.');
        setRuns(await res.json());
      })
      .catch(e => setError((e as Error).message));
  }, [router]);

  return (
    <div className="runs">
      <header>
        <h1>My runs</h1>
        <Link href="/scenarios" className="btn btn-ink">Pick a campaign</Link>
      </header>
      {error && <p role="alert">{error}</p>}
      {!runs && !error && <p role="status">Opening your runs…</p>}
      {runs?.length === 0 && <p className="runs-none">Nothing here yet. Pick a campaign and run its first day; it is saved as you go.</p>}
      <ul>
        {runs?.map(r => (
          <li key={r.id} data-live={r.status === 'ACTIVE' || r.status === 'PAUSED'}>
            <Link href={href(r)}>
              <h2>{r.title}</h2>
              <span className="runs-days" style={{ '--n': r.totalDays } as React.CSSProperties} aria-hidden="true">
                {Array.from({ length: r.totalDays }, (_, i) => <i key={i} data-done={i < r.currentDay} />)}
              </span>
              <p>
                <b>{STATE[r.status] ?? r.status}</b>, day {r.currentDay} of {r.totalDays}{r.finalGrade && <>, grade {r.finalGrade} with {r.finalScore} points</>}
                <small>{new Date(r.updatedAt).toLocaleDateString('en-IN', { day: 'numeric', month: 'long', year: 'numeric' })}</small>
              </p>
              <span className="runs-go">{LINK[r.status] ?? 'Carry on'}</span>
            </Link>
          </li>
        ))}
      </ul>
    </div>
  );
}
