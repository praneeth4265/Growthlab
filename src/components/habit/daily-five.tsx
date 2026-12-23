'use client';

import Link from 'next/link';
import { useCallback, useEffect, useRef, useState } from 'react';
import { Art } from '@/components/art/art';
import { dailyFive, scoreDailyFive, type DailyQuestion } from '@/domain/retention/daily';
import { istDayKey } from '@/domain/retention/days';
import './habit.css';

const KEY = 'daily-five';
const ART = { FASHION: 'fashion-launch', BEAUTY: 'beauty-launch', NUTRACEUTICALS: 'nutra-launch' } as const;
const pc = (n: number) => `${Math.round(n * 100)}%`;
const inr = (n: number) => `₹${Math.abs(Math.round(n)).toLocaleString('en-IN')}`;

/** Today's answers, kept in this browser until there is an account to save them to. */
export function readLocalDaily(): { day: string; answers: boolean[] } | null {
  try {
    const v = JSON.parse(localStorage.getItem(KEY) ?? 'null') as { day: string; answers: boolean[] } | null;
    return v && Array.isArray(v.answers) ? v : null;
  } catch { return null; }
}
const writeLocal = (day: string, answers: boolean[]) => { try { localStorage.setItem(KEY, JSON.stringify({ day, answers })); } catch { /* private window: the game still works */ } };

export async function saveDaily(day: string, answers: boolean[]): Promise<boolean> {
  const res = await fetch('/api/daily', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ day, answers }) });
  return res.ok;
}

/**
 * Five ad results, one at a time: did it make money? Throw the card left or
 * right, use the buttons, or the arrow keys. A minute a day keeps the streak.
 */
export function DailyFive({ onSaved, signedIn }: { onSaved?: () => void; signedIn: boolean }) {
  const [day, setDay] = useState<string | null>(null);
  const [questions, setQuestions] = useState<DailyQuestion[]>([]);
  const [answers, setAnswers] = useState<boolean[]>([]);
  const [shown, setShown] = useState<boolean | null>(null);
  const card = useRef<HTMLDivElement>(null);
  const drag = useRef({ on: false, x: 0, dx: 0, v: 0, t: 0 });

  // The day comes from the visitor's clock, so it is set after the page loads.
  useEffect(() => {
    const id = requestAnimationFrame(() => {
      const today = istDayKey(new Date());
      const saved = readLocalDaily();
      setDay(today);
      setQuestions(dailyFive(today));
      if (saved?.day === today) setAnswers(saved.answers);
    });
    return () => cancelAnimationFrame(id);
  }, []);

  const at = answers.length - (shown === null ? 0 : 1);
  const q = questions[at];

  const answer = useCallback((made: boolean, speed = 0) => {
    if (!day || shown !== null || answers.length >= 5) return;
    const next = [...answers, made];
    setAnswers(next);
    setShown(made);
    writeLocal(day, next);
    // The card leans into the throw, then comes back turned over.
    card.current?.animate(
      [{ transform: `translateX(${drag.current.dx}px) rotate(${drag.current.dx * 0.05}deg)` }, { transform: `translateX(${(made ? 1 : -1) * (60 + Math.min(Math.abs(speed) * 60, 90))}px) rotate(${made ? 7 : -7}deg)`, offset: 0.35 }, { transform: 'none' }],
      { duration: 620, easing: 'cubic-bezier(0.2, 0.8, 0.2, 1)' },
    );
    drag.current.dx = 0;
    if (next.length === 5) void saveDaily(day, next).then(ok => { if (ok) onSaved?.(); }).catch(() => undefined);
  }, [answers, day, onSaved, shown]);

  const lean = (dx: number) => {
    const el = card.current;
    if (!el) return;
    el.style.transform = dx ? `translateX(${dx}px) rotate(${dx * 0.05}deg)` : '';
    el.dataset.lean = dx > 40 ? 'made' : dx < -40 ? 'lost' : '';
  };
  const release = () => {
    const d = drag.current;
    if (!d.on) return;
    d.on = false;
    const thrown = Math.abs(d.dx) > 110 || (Math.abs(d.v) > 0.6 && Math.abs(d.dx) > 24);
    const made = d.dx > 0;
    lean(0);
    if (thrown) answer(made, d.v);
    else if (d.dx) { card.current?.animate([{ transform: `translateX(${d.dx}px) rotate(${d.dx * 0.05}deg)` }, { transform: 'none' }], { duration: 480, easing: 'linear(0, 0.7 25%, 1.06 48%, 0.98 70%, 1)' }); d.dx = 0; }
  };

  if (!day || (!q && answers.length < 5)) return <div className="daily" aria-busy="true" />;

  if (answers.length === 5 && shown === null) {
    const right = scoreDailyFive(day, answers);
    return (
      <div className="daily daily-done">
        <Art name={right >= 3 ? 'kabu-party' : 'kabu-worried'} sizes="20rem" />
        <div aria-live="polite">
          <p className="daily-score"><strong>{right}</strong> of 5</p>
          <Dots questions={questions} answers={answers} />
          <p>{right === 5 ? 'Nothing got past you.' : right >= 3 ? 'Good eye. Returns are what catch people out.' : 'These are hard. The returns column is where the money goes.'} {signedIn ? 'Saved. A new set comes tomorrow.' : 'A new set comes tomorrow.'}</p>
          {!signedIn && <Link href="/dashboard" className="btn btn-ink">Start a streak with this</Link>}
        </div>
      </div>
    );
  }

  const correct = shown !== null && shown === q.profit;
  return (
    <div className="daily" onKeyDown={e => { if (shown === null && e.key === 'ArrowLeft') answer(false); if (shown === null && e.key === 'ArrowRight') answer(true); }}>
      <Dots questions={questions} answers={answers} />
      <div
        className="daily-card" ref={card} data-shown={shown !== null}
        onPointerDown={e => { if (shown !== null) return; drag.current = { on: true, x: e.clientX, dx: 0, v: 0, t: performance.now() }; e.currentTarget.setPointerCapture(e.pointerId); }}
        onPointerMove={e => { const d = drag.current; if (!d.on) return; const dx = e.clientX - d.x, now = performance.now(); d.v = (dx - d.dx) / Math.max(now - d.t, 6); d.dx = dx; d.t = now; lean(dx); }}
        onPointerUp={release} onPointerCancel={release}
      >
        <Art name={ART[q.category]} sizes="22rem" />
        <div className="daily-facts">
          <p>{q.brand}</p>
          <p className="daily-roas"><strong>{q.roas.toFixed(1)}×</strong> ROAS</p>
          <Bar label="Cash on delivery" value={q.codShare} />
          <Bar label="Of those, sent back" value={q.codRtoRate} loss />
        </div>
        {shown !== null && (
          <div className="daily-answer" data-profit={q.profit} role="status">
            <strong>{q.profit ? 'Made' : 'Lost'} {inr(q.perOrder)}</strong>
            <span>on each order. It needed {q.breakEven.toFixed(2)}×.</span>
            <b>{correct ? 'You had it.' : 'That one got you.'}</b>
          </div>
        )}
      </div>
      {shown === null ? (
        <div className="daily-pick">
          <button type="button" className="btn daily-lost" onClick={() => answer(false)}>Lost money</button>
          <button type="button" className="btn btn-ink" onClick={() => answer(true)}>Made money</button>
        </div>
      ) : (
        <div className="daily-pick"><button type="button" className="btn btn-ink" autoFocus onClick={() => setShown(null)}>{answers.length === 5 ? 'See how you did' : 'Next one'}</button></div>
      )}
    </div>
  );
}

function Dots({ questions, answers }: { questions: DailyQuestion[]; answers: boolean[] }) {
  return (
    <ol className="daily-dots" aria-label={`${answers.length} of 5 answered`}>
      {questions.map((q, i) => <li key={i} data-state={i >= answers.length ? (i === answers.length ? 'now' : 'todo') : answers[i] === q.profit ? 'right' : 'wrong'} />)}
    </ol>
  );
}

function Bar({ label, value, loss }: { label: string; value: number; loss?: boolean }) {
  return <p className="daily-bar" data-loss={loss} style={{ '--v': value } as React.CSSProperties}><span>{label}</span><b>{pc(value)}</b><i aria-hidden="true" /></p>;
}
