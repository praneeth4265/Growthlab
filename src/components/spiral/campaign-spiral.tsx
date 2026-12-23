'use client';

import { useRouter } from 'next/navigation';
import { useCallback, useEffect, useRef, useState } from 'react';
import { Art } from '@/components/art/art';
import { GuestDialog } from '@/components/auth/guest';
import { useReducedMotion } from './use-reduced-motion';

export interface CampaignChoice {
  slug: string;
  brand: string;
  art: string;
  /** What is going on, in a few words. */
  title: string;
  fullTitle: string;
  summary: string;
  difficulty: string;
  budget: string;
  need: string;
  shortcut: string;
}
interface Best { bestProfit: number; runs: number }

const TURN = 45; // degrees between two posters: eight to a full turn
const DROP = 0.52; // how far each hangs below the last, in poster heights
const inr = (n: number) => `${n < 0 ? '−' : ''}₹${Math.abs(Math.round(n)).toLocaleString('en-IN')}`;
const clamp = (n: number, a: number, b: number) => Math.min(Math.max(n, a), b);

/** Holds near whole numbers, so each poster gets a moment at the front. */
function dwell(p: number) {
  const whole = Math.floor(p);
  const f = p - whole;
  return whole + (f < 0.5 ? 4 * f ** 3 : 1 - 4 * (1 - f) ** 3);
}

/** Twelve campaign posters hung on a spiral. Scrolling or throwing it turns it; the front one can be run. */
export function CampaignSpiral({ items }: { items: CampaignChoice[] }) {
  const router = useRouter();
  const track = useRef<HTMLElement>(null);
  const helix = useRef<HTMLDivElement>(null);
  const still = useReducedMotion();
  const last = items.length - 1;
  const [front, setFront] = useState(0);
  const [bests, setBests] = useState<Record<string, Best>>({});
  const [starting, setStarting] = useState(false);
  const [error, setError] = useState('');
  const [ask, setAsk] = useState<{ full: string | null } | null>(null);
  const [guest, setGuest] = useState<{ limit: number; campaigns: string[] } | null>(null);

  useEffect(() => {
    fetch('/api/progress').then(r => (r.ok ? r.json() : null)).then(d => { if (d) { setBests(d.personalBests); setGuest(d.guest); } }).catch(() => undefined);
  }, []);

  const place = useCallback((p: number, lean: number) => {
    const el = helix.current;
    if (!el) return;
    el.style.transform = `translateY(calc(var(--w) * ${-p * DROP})) rotateX(${lean}deg) rotateY(${-p * TURN}deg)`;
    [...el.children].forEach((c, i) => {
      const away = (1 - Math.cos(((i - p) * TURN * Math.PI) / 180)) / 2;
      (c as HTMLElement).style.setProperty('--away', away.toFixed(3));
    });
  }, []);

  useEffect(() => { if (still) place(front, 0); }, [still, front, place]);

  // Scroll sets where the spiral wants to be; a loose spring gets it there, so it runs on a little.
  useEffect(() => {
    if (still) return;
    const el = track.current!;
    let raf = 0;
    let p = -1.4;
    let v = 0;
    let then = performance.now();
    let shown = -1;
    const tick = (now: number) => {
      const dt = Math.min((now - then) / 1000, 1 / 30);
      then = now;
      const r = el.getBoundingClientRect();
      const want = dwell(clamp(-r.top / (r.height - window.innerHeight), 0, 1) * last);
      v += ((want - p) * 40 - v * 10) * dt;
      p += v * dt;
      place(p, clamp(v * 2.2, -9, 9));
      // Posters cross the words between stops, so the words step aside until one settles.
      el.dataset.moving = String(Math.abs(p - Math.round(p)) > 0.16);
      const f = clamp(Math.round(p), 0, last);
      if (f !== shown) setFront((shown = f));
      raf = requestAnimationFrame(tick);
    };
    const io = new IntersectionObserver(([e]) => {
      cancelAnimationFrame(raf);
      if (e.isIntersecting) { then = performance.now(); raf = requestAnimationFrame(tick); }
    });
    io.observe(el);
    return () => { io.disconnect(); cancelAnimationFrame(raf); };
  }, [still, last, place]);

  const go = useCallback((i: number) => {
    const el = track.current;
    if (still || !el) return setFront(i);
    const top = window.scrollY + el.getBoundingClientRect().top;
    window.scrollTo({ top: top + (i / last) * (el.offsetHeight - window.innerHeight), behavior: 'smooth' });
  }, [still, last]);

  // Dragging sideways turns the spiral by scrolling the page, and letting go throws it.
  const drag = useRef({ on: false, x: 0, t: 0, v: 0, moved: 0, raf: 0 });
  const grab = (e: React.PointerEvent) => {
    if (still || e.button !== 0) return;
    cancelAnimationFrame(drag.current.raf);
    drag.current = { on: true, x: e.clientX, t: performance.now(), v: 0, moved: 0, raf: 0 };
  };
  useEffect(() => {
    if (still) return;
    const d = drag.current;
    const by = (px: number) => window.scrollBy({ top: px, behavior: 'instant' });
    const move = (e: PointerEvent) => {
      const g = drag.current;
      if (!g.on) return;
      const now = performance.now();
      const step = (g.x - e.clientX) * 2.1;
      g.v = g.v * 0.6 + (step / Math.max(now - g.t, 6)) * 0.4;
      g.moved += Math.abs(g.x - e.clientX);
      g.x = e.clientX;
      g.t = now;
      by(step);
    };
    const up = () => {
      const g = drag.current;
      if (!g.on) return;
      g.on = false;
      if (performance.now() - g.t > 90) g.v = 0;
      let then = performance.now();
      const glide = (now: number) => {
        by(g.v * (now - then));
        g.v *= 0.996 ** (now - then);
        then = now;
        if (Math.abs(g.v) > 0.05) g.raf = requestAnimationFrame(glide);
      };
      if (Math.abs(g.v) > 0.1) g.raf = requestAnimationFrame(glide);
    };
    const stop = () => cancelAnimationFrame(drag.current.raf);
    window.addEventListener('pointermove', move, { passive: true });
    window.addEventListener('pointerup', up);
    window.addEventListener('pointercancel', up);
    window.addEventListener('wheel', stop, { passive: true });
    return () => {
      cancelAnimationFrame(d.raf);
      window.removeEventListener('pointermove', move);
      window.removeEventListener('pointerup', up);
      window.removeEventListener('pointercancel', up);
      window.removeEventListener('wheel', stop);
    };
  }, [still]);

  const press = (i: number, el: HTMLElement) => {
    if (drag.current.moved > 8) return;
    if (i !== front) return go(i);
    // The front poster spins once on the spot.
    if (!still) el.firstElementChild?.animate([{ transform: 'rotateY(0)' }, { transform: 'rotateY(360deg)' }], { duration: 1300, easing: 'linear(0, 0.35 12%, 0.78 27%, 1.03 42%, 1.055 52%, 0.99 72%, 1)' });
  };

  const start = async (c: CampaignChoice) => {
    setStarting(true);
    setError('');
    try {
      const res = await fetch('/api/campaigns', {
        method: 'POST', headers: { 'Content-Type': 'application/json' },
        // Industry, length and budget are placeholders: the brief's own values are used.
        body: JSON.stringify({ scenarioSlug: c.slug, title: c.fullTitle, industry: 'FASHION', durationDays: 14, totalBudget: 140000 }),
      });
      if (res.status === 401) return setAsk({ full: null });
      const data = await res.json();
      if (data.code === 'GUEST_LIMIT') return setAsk({ full: data.error });
      if (!res.ok) throw new Error(data.error || 'Could not start this campaign.');
      router.push(`/campaigns/${data.id}/briefing`);
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setStarting(false);
    }
  };

  const c = items[front];
  const best = bests[c.slug];
  const locked = Boolean(guest && guest.campaigns.length >= guest.limit && !guest.campaigns.includes(c.slug));
  return (
    <section ref={track} className="spiral" data-still={still} style={{ '--n': items.length } as React.CSSProperties} aria-labelledby="spiral-title">
      <div className="spiral-stage" onPointerDown={grab}>
        <h1 id="spiral-title" className="sr-only">Pick a campaign to run</h1>
        <div className="spiral-view" aria-hidden="true">
          <div className="spiral-helix" ref={helix}>
            {items.map((it, i) => (
              <div key={it.slug} className="spiral-poster" style={{ '--i': i } as React.CSSProperties} onClick={e => press(i, e.currentTarget)}>
                <div><Art name={it.art} sizes="(max-width: 56rem) 66vw, 30vw" eager={i < 3} /></div>
              </div>
            ))}
          </div>
        </div>

        <div className="spiral-pick">
          <div aria-live="polite" key={c.slug} className="spiral-words">
            <p>{c.brand}</p>
            <h2>{c.title}</h2>
          </div>
          <button type="button" className="btn btn-ink" disabled={starting} onClick={() => void start(c)}>{starting ? 'Starting…' : locked ? 'Open all 12, free' : 'Run this campaign'}</button>
          {guest && <p className="spiral-guest">{locked ? 'You have run your two guest campaigns.' : `${guest.limit - guest.campaigns.length} of ${guest.limit} guest campaigns left.`}</p>}
          {error && <p role="alert" className="spiral-error">{error}</p>}
        </div>

        <div className="spiral-facts">
          <p>{c.summary}</p>
          <dl>
            <div><dt>Budget</dt><dd>{c.budget}</dd></div>
            <div><dt>Breaks even at</dt><dd>{c.need}</dd></div>
            <div><dt>Level</dt><dd>{c.difficulty}</dd></div>
          </dl>
          {best && <p>Your best in {best.runs} run{best.runs === 1 ? '' : 's'}: <strong>{inr(best.bestProfit)}</strong> after ads.</p>}
        </div>

        <GuestDialog open={ask !== null} full={ask?.full} back={`/play/${c.slug}`} onClose={() => setAsk(null)} onReady={async () => { setAsk(null); router.refresh(); await start(c); }} />

        <nav className="spiral-index" aria-label="All campaigns">
          <ol>
            {items.map((it, i) => (
              <li key={it.slug}><button type="button" aria-current={i === front} aria-label={`${it.brand}: ${it.title}`} onClick={() => go(i)}>{i + 1}</button></li>
            ))}
          </ol>
        </nav>
      </div>
    </section>
  );
}
