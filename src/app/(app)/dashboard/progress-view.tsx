'use client';

import Link from 'next/link';
import { useCallback, useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import { Art } from '@/components/art/art';
import { DailyFive, readLocalDaily, saveDaily } from '@/components/habit/daily-five';
import type { getProgress } from '@/server/progress-service';
import './progress.css';

type Progress = Awaited<ReturnType<typeof getProgress>>;
export interface Stop { kind: 'campaign' | 'case'; slug: string; name: string; art: string }

const DAY = ['M', 'T', 'W', 'T', 'F', 'S', 'S'];

export function ProgressView({ stretches }: { stretches: Array<{ name: string; stops: Stop[] }> }) {
  const all = stretches.flatMap(s => s.stops);
  const router = useRouter();
  const [p, setP] = useState<Progress | null>(null);
  const [error, setError] = useState('');

  const load = useCallback(async () => {
    const res = await fetch('/api/progress');
    if (res.status === 401) return router.replace('/sign-in?callbackUrl=/dashboard');
    if (!res.ok) throw new Error('Could not load your progress. Please refresh the page.');
    const data = (await res.json()) as Progress;
    // A daily five played before there was an account is saved now.
    const local = readLocalDaily();
    if (!data.daily && local?.day === data.today && local.answers.length === 5 && (await saveDaily(local.day, local.answers))) {
      return setP(await (await fetch('/api/progress')).json());
    }
    setP(data);
  }, [router]);
  useEffect(() => {
    // Loading on mount; state changes only after the request comes back.
    load().catch(e => setError((e as Error).message)); // eslint-disable-line react-hooks/set-state-in-effect
  }, [load]);

  if (!p) return <p className="run-wait" role={error ? 'alert' : 'status'}>{error || 'Opening your progress…'}</p>;

  const done = (s: Stop) => (s.kind === 'campaign' ? Boolean(p.personalBests[s.slug]) : (p.caseBest[s.slug] ?? 0) >= 70);
  const next = all.find(s => !done(s));
  const count = all.filter(done).length;
  const goal = Math.min(p.goal.points / p.goal.of, 1);
  const open = p.open;
  const near = p.badges.filter(b => !b.earned).sort((a, b) => b.have / b.need - a.have / a.need)[0];
  const mood = p.streak.activeToday ? 'kabu-party' : p.streak.days > 0 ? 'kabu-hello' : 'kabu-asleep';

  return (
    <div className="progress">
      <header className="progress-top">
        <div className="progress-streak">
          <h1><strong>{p.streak.days}</strong> {p.streak.days === 1 ? 'day' : 'days'} in a row</h1>
          <ol className="week" aria-label="This week">
            {p.week.map((d, i) => <li key={d.day} data-on={d.active} data-today={d.today}><span className="sr-only">{d.day}: {d.active ? 'practised' : 'not yet'}</span><i aria-hidden="true" /><b aria-hidden="true">{DAY[i]}</b></li>)}
          </ol>
          <p>{p.streak.activeToday ? 'Today is done.' : p.streak.days ? 'Do today’s five to carry it on.' : 'Today’s five takes about a minute and starts a streak.'} {p.streak.restDayUsedThisWeek ? 'This week’s rest day is used.' : 'One rest day a week is free.'}</p>
        </div>
        <Art name={mood} sizes="(max-width: 56rem) 60vw, 22rem" eager className="progress-kabu" />
        <div className="progress-rank">
          <div className="goal-ring" style={{ '--v': goal } as React.CSSProperties} role="img" aria-label={`${p.goal.points} of ${p.goal.of} points today`}>
            <svg viewBox="0 0 120 120" aria-hidden="true"><circle cx="60" cy="60" r="50" /><circle cx="60" cy="60" r="50" pathLength={1} /></svg>
            <p><strong>{p.goal.points}</strong><span>of {p.goal.of} today</span></p>
          </div>
          <div>
            <h2>{p.rank.name}</h2>
            <div className="rank-bar" style={{ '--v': p.rank.share } as React.CSSProperties} aria-hidden="true"><i /></div>
            <p>{p.points.toLocaleString('en-IN')} points{p.rank.next && <>. {p.rank.toNext.toLocaleString('en-IN')} more to {p.rank.next.toLowerCase()}</>}</p>
          </div>
        </div>
      </header>

      {(open || next) && (
        <section className="progress-now" aria-label="Carry on">
          <Art name={open ? all.find(s => s.slug === open.slug)?.art ?? 'fashion-launch' : next!.art} sizes="(max-width: 56rem) 92vw, 28rem" />
          <div>
            {open
              ? <><h2>{all.find(s => s.slug === open.slug)?.name ?? 'Your campaign'}</h2><span className="days-left" aria-hidden="true" style={{ '--n': open.of } as React.CSSProperties}>{Array.from({ length: open.of }, (_, i) => <i key={i} data-on={i < open.day} />)}</span><p>Day {open.day} of {open.of}. {open.of - open.day} to go.</p><Link href={`/campaigns/${open.id}`} className="btn btn-ink">Carry on</Link></>
              : <><h2>{next!.name}</h2><p>{count} of {all.length} stops done.</p><Link href={next!.kind === 'case' ? `/cases/${next!.slug}` : `/play/${next!.slug}`} className="btn btn-ink">Go to the next stop</Link></>}
          </div>
        </section>
      )}

      <section className="progress-daily" aria-labelledby="daily-title">
        <h2 id="daily-title">{p.daily ? 'Today’s five' : 'Did these ads make money?'}</h2>
        <DailyFive key={p.today} signedIn onSaved={() => void load().catch(() => undefined)} />
      </section>

      <section className="path" aria-labelledby="path-title">
        <h2 id="path-title">The road</h2>
        {stretches.map((s, k) => (
          <div key={s.name} className="stretch" data-k={k}>
            <h3>{s.name}<span>{s.stops.filter(done).length} of {s.stops.length}</span></h3>
            <ol>
              {s.stops.map((stop, i) => {
                const best = stop.kind === 'campaign' ? p.personalBests[stop.slug] : undefined;
                const score = p.caseBest[stop.slug];
                const played = p.guest && (stop.kind === 'campaign' ? p.guest.campaigns : p.guest.cases);
                const locked = Boolean(played && played.length >= p.guest!.limit && !played.includes(stop.slug));
                return (
                  <li key={stop.slug} style={{ '--i': i } as React.CSSProperties} data-done={done(stop)} data-next={stop === next} data-locked={locked} data-kind={stop.kind}>
                    <Link href={locked ? '/sign-up?callbackUrl=/dashboard' : stop.kind === 'case' ? `/cases/${stop.slug}` : `/play/${stop.slug}`}>
                      <span className="stop"><Art name={stop.art} sizes="8.5rem" />{done(stop) && <Tick />}{locked && <Lock />}</span>
                      <b>{stop.name}</b>
                      <small>{locked ? 'Opens with a free account' : stop.kind === 'campaign' ? (best ? `Best ${best.bestProfit < 0 ? '−' : ''}₹${Math.abs(Math.round(best.bestProfit)).toLocaleString('en-IN')}` : '14 days') : score !== undefined ? `Best ${score} of 100` : 'Case'}</small>
                    </Link>
                  </li>
                );
              })}
            </ol>
          </div>
        ))}
      </section>

      <section className="badges" aria-labelledby="badges-title">
        <h2 id="badges-title">Badges</h2>
        {near && <p>Closest: {near.name.toLowerCase()}. {near.how}.</p>}
        <ul>
          {p.badges.map((b, i) => (
            <li key={b.id} data-on={b.earned}>
              <span className="medal" style={{ '--v': b.have / b.need, '--k': i } as React.CSSProperties} aria-hidden="true"><i><BadgeMark id={b.id} /></i></span>
              <b>{b.name}</b><small>{b.earned ? 'Earned' : b.need > 1 ? `${b.have} of ${b.need}` : b.how}</small>
            </li>
          ))}
        </ul>
      </section>
      <p className="run-note">A record of practice, not a certificate. Results are modelled, seeded from public benchmarks. <Link href="/methodology">See the sources</Link></p>
    </div>
  );
}

const Tick = () => <svg className="tick" viewBox="0 0 24 24" aria-label="Done"><circle cx="12" cy="12" r="12" /><path d="M6.5 12.5l3.6 3.6 7.4-8" /></svg>;
const Lock = () => <svg className="tick lock" viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="12" /><path d="M8.5 11V8.8a3.5 3.5 0 0 1 7 0V11M7 11h10v6.5H7z" /></svg>;

/** Solid cut shapes, one per badge. */
function BadgeMark({ id }: { id: string }) {
  const mark: Record<string, React.ReactNode> = {
    'first-day': <path d="M10 44a22 22 0 0 1 44 0zM30 6h4v12h-4zM8 18l3-3 8 8-3 3zM45 23l8-8 3 3-8 8zM4 48h56v6H4z" />,
    'in-the-black': <path d="M8 40h10v16H8zM22 30h10v26H22zM36 20h10v36H36zM50 8h8v48h-8z" />,
    'case-cracked': <path fillRule="evenodd" d="M28 6a22 22 0 1 0 12.500 40.100L54 59.600l5.600-5.600L46.100 40.500A22 22 0 0 0 28 6zm0 8a14 14 0 1 1 0 28 14 14 0 0 1 0-28z" />,
    'streak-3': <path d="M32 4c4 12 18 18 18 34a18 18 0 0 1-36 0c0-8 5-12 8-18 2 6 5 7 7 8 1-8 0-16 3-24z" />,
    'streak-7': <path d="M32 4c4 12 18 18 18 34a18 18 0 0 1-36 0c0-8 5-12 8-18 2 6 5 7 7 8 1-8 0-16 3-24zM6 58h52v4H6z" />,
    'three-brands': <path d="M20 8c3 4 21 4 24 0l14 8-6 14-7-3v31H19V27l-7 3-6-14z" />,
    diwali: <path d="M8 34h48c-3 14-12 20-24 20S11 48 8 34zM32 4c9 11 9 18 0 26-9-8-9-15 0-26z" />,
    'leak-fixed': <path fillRule="evenodd" d="M12 20h40l-5 38H17zm14 16v6h-6v6h6v6h6v-6h6v-6h-6v-6zM8 10h48v6H8z" />,
    spotless: <path d="M32 3l8.500 18 19.500 2.500-14.300 13.600L49.300 57 32 47.300 14.700 57l3.600-19.900L4 23.500 23.500 21z" />,
    'sharp-eye': <path fillRule="evenodd" d="M2 32c8-14 18-20 30-20s22 6 30 20c-8 14-18 20-30 20S10 46 2 32zm30-12a12 12 0 1 0 0 24 12 12 0 0 0 0-24zm0 6a6 6 0 1 1 0 12 6 6 0 0 1 0-12z" />,
  };
  return <svg viewBox="0 0 64 64" aria-hidden="true">{mark[id]}</svg>;
}
