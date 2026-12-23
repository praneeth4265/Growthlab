'use client';

import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useCallback, useEffect, useRef, useState } from 'react';
import { Art, caseArt } from '@/components/art/art';
import { Kinetic } from '@/components/art/kinetic';

export interface DrumCase { slug: string; title: string; skill: string; symptom: string }

const DRIFT = -9; // degrees a second while nobody is touching it

/** Ten case files on a turning drum. It drifts by itself; drag, swipe, scroll sideways, click a file or use the buttons. */
export function CaseDrum({ cases }: { cases: DrumCase[] }) {
  const router = useRouter();
  const n = cases.length;
  const step = 360 / n;
  const drum = useRef<HTMLDivElement>(null);
  const view = useRef<HTMLDivElement>(null);
  const s = useRef({ angle: 0, velocity: 0, target: null as number | null, held: false, rest: 0, x: 0, t: 0, moved: 0, file: -1 });
  const [front, setFront] = useState(0);
  const [playing, setPlaying] = useState(true);
  const play = useRef(true);
  useEffect(() => { play.current = playing; }, [playing]);

  const aim = useCallback((i: number) => {
    const b = s.current;
    // The nearest way round to that file.
    const at = -i * step;
    b.target = at + Math.round((b.angle - at) / 360) * 360;
    b.rest = performance.now() + 6000;
  }, [step]);

  useEffect(() => {
    const el = view.current!;
    const still = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    let raf = 0;
    let last = 0;
    let shown = -1;
    const tick = (now: number) => {
      const b = s.current;
      const dt = Math.min((now - last) / 1000, 1 / 30);
      last = now;
      if (!b.held) {
        if (b.target !== null) {
          b.velocity += ((b.target - b.angle) * 62 - b.velocity * 11.5) * dt;
          if (still) { b.angle = b.target; b.velocity = 0; }
          if (Math.abs(b.velocity) < 0.3 && Math.abs(b.target - b.angle) < 0.03) { b.angle = b.target; b.velocity = 0; b.target = null; }
        } else if (Math.abs(b.velocity) > 26) {
          b.velocity *= Math.exp(-1.5 * dt); // thrown: coast, then settle on a file
          if (Math.abs(b.velocity) <= 26) { b.target = Math.round((b.angle + b.velocity * 0.25) / step) * step; b.rest = now + 6000; }
        } else if (!still && play.current && now > b.rest) {
          b.velocity += (DRIFT - b.velocity) * 2 * dt;
        } else b.velocity *= Math.exp(-6 * dt);
        b.angle += b.velocity * dt;
      }
      drum.current?.style.setProperty('--turn', `${b.angle.toFixed(3)}deg`);
      const i = ((Math.round(-b.angle / step) % n) + n) % n;
      if (i !== shown) setFront((shown = i));
      raf = requestAnimationFrame(tick);
    };
    const io = new IntersectionObserver(([e]) => {
      cancelAnimationFrame(raf);
      if (e.isIntersecting) { last = performance.now(); raf = requestAnimationFrame(tick); }
    });
    io.observe(el);
    // A sideways swipe on a trackpad turns it; ordinary scrolling still moves the page.
    const wheel = (e: WheelEvent) => {
      if (Math.abs(e.deltaX) <= Math.abs(e.deltaY)) return;
      e.preventDefault();
      s.current.target = null;
      s.current.velocity = Math.max(-520, Math.min(520, s.current.velocity - e.deltaX * 1.6));
    };
    el.addEventListener('wheel', wheel, { passive: false });
    return () => { io.disconnect(); cancelAnimationFrame(raf); el.removeEventListener('wheel', wheel); };
  }, [n, step]);

  const down = (e: React.PointerEvent) => {
    if (e.button !== 0) return;
    const file = (e.target as HTMLElement).closest<HTMLElement>('[data-file]');
    Object.assign(s.current, { held: true, target: null, velocity: 0, x: e.clientX, t: performance.now(), moved: 0, file: file ? Number(file.dataset.file) : -1 });
    e.currentTarget.setPointerCapture(e.pointerId);
  };
  const move = (e: React.PointerEvent) => {
    const b = s.current;
    if (!b.held) return;
    const now = performance.now();
    const dx = e.clientX - b.x;
    b.moved += Math.abs(dx);
    const d = dx * 0.17;
    b.angle += d;
    b.velocity = b.velocity * 0.5 + (d / Math.max((now - b.t) / 1000, 0.008)) * 0.5;
    b.x = e.clientX;
    b.t = now;
  };
  const up = () => {
    const b = s.current;
    if (!b.held) return;
    b.held = false;
    if (b.moved < 7) {
      // A click, not a drag: open the file in front, or bring another one round.
      b.velocity = 0;
      if (b.file === front) router.push(`/cases/${cases[front].slug}`);
      else aim(b.file >= 0 ? b.file : front);
      return;
    }
    if (performance.now() - b.t > 90) b.velocity = 0;
    b.velocity = Math.max(-900, Math.min(900, b.velocity));
    if (Math.abs(b.velocity) <= 26) aim(((Math.round(-b.angle / step) % n) + n) % n);
  };

  const c = cases[front];
  return (
    <section className="cases" aria-labelledby="cases-title">
      <Kinetic id="cases-title" lines={['Find out what broke', 'these ten campaigns']} />
      <div className="drum-view" ref={view} onPointerDown={down} onPointerMove={move} onPointerUp={up} onPointerCancel={up}>
        <div className="drum" ref={drum} style={{ '--n': n } as React.CSSProperties} aria-hidden="true">
          {cases.map((x, i) => (
            <div key={x.slug} className="drum-file" data-file={i} data-front={i === front} style={{ '--i': i } as React.CSSProperties}>
              <Art name={caseArt(x.slug)} sizes="(max-width: 56rem) 60vw, 24vw" />
              <strong>{x.title}</strong>
            </div>
          ))}
        </div>
      </div>
      <div className="case-front">
        <div className="case-steps">
          <button type="button" className="round" onClick={() => aim((front + n - 1) % n)} aria-label="Previous case"><Icon d="M12.5 4 6.5 10l6 6" /></button>
          <button type="button" className="round" onClick={() => aim((front + 1) % n)} aria-label="Next case"><Icon d="M7.5 4 13.5 10l-6 6" /></button>
          <button type="button" className="round" onClick={() => setPlaying(p => !p)} aria-label={playing ? 'Stop it turning' : 'Let it turn'}><Icon d={playing ? 'M7 4v12M13 4v12' : 'M6.5 4 15 10l-8.5 6z'} /></button>
        </div>
        <p><b>{c.title}.</b> {c.symptom}</p>
        <Link href={`/cases/${c.slug}`} className="btn btn-ink">Solve this case</Link>
      </div>
    </section>
  );
}

const Icon = ({ d }: { d: string }) => (
  <svg viewBox="0 0 20 20" width="20" height="20" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinejoin="round" aria-hidden="true"><path d={d} /></svg>
);
