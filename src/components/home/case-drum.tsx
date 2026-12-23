'use client';

import Link from 'next/link';
import { useCallback, useEffect, useRef, useState } from 'react';

export interface DrumCase { slug: string; title: string; skill: string; symptom: string }

/** Ten case files on a drum. Drag it, throw it, or use the buttons; it coasts and settles on a file. */
export function CaseDrum({ cases }: { cases: DrumCase[] }) {
  const step = 360 / cases.length;
  const drum = useRef<HTMLDivElement>(null);
  const view = useRef<HTMLDivElement>(null);
  const s = useRef({ angle: 0, velocity: 0, target: 0, coasting: false, held: false, x: 0, t: 0, moved: 0, raf: 0, still: false });
  const [front, setFront] = useState(0);

  const paint = useCallback(() => {
    drum.current?.style.setProperty('--turn', `${s.current.angle}deg`);
    const i = ((Math.round(-s.current.angle / step) % cases.length) + cases.length) % cases.length;
    setFront(i);
  }, [cases.length, step]);

  const run = useCallback(() => {
    cancelAnimationFrame(s.current.raf);
    let last = performance.now();
    const tick = (now: number) => {
      const b = s.current;
      const dt = Math.min((now - last) / 1000, 1 / 30);
      last = now;
      if (b.held) return;
      if (b.coasting) {
        b.velocity *= Math.exp(-1.9 * dt);
        b.angle += b.velocity * dt;
        if (Math.abs(b.velocity) < 55) { b.coasting = false; b.target = Math.round((b.angle + b.velocity * 0.2) / step) * step; }
      } else {
        b.velocity += ((b.target - b.angle) * 60 - b.velocity * 11) * dt;
        b.angle += b.velocity * dt;
      }
      paint();
      if (!b.coasting && Math.abs(b.velocity) < 0.4 && Math.abs(b.target - b.angle) < 0.05) { b.angle = b.target; b.velocity = 0; paint(); return; }
      b.raf = requestAnimationFrame(tick);
    };
    s.current.raf = requestAnimationFrame(tick);
  }, [paint, step]);

  const go = useCallback((by: number) => {
    const b = s.current;
    b.coasting = false;
    b.target = Math.round(b.target / step) * step - by * step;
    if (b.still) { b.angle = b.target; paint(); } else run();
  }, [paint, run, step]);

  useEffect(() => {
    const b = s.current;
    b.still = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    const el = view.current;
    if (!el || b.still) return;
    // One throw as it first comes into view, to show that it turns.
    const io = new IntersectionObserver(([e]) => {
      if (!e.isIntersecting) return;
      io.disconnect();
      b.velocity = -420;
      b.coasting = true;
      run();
    }, { threshold: 0.45 });
    io.observe(el);
    return () => { io.disconnect(); cancelAnimationFrame(b.raf); };
  }, [run]);

  const down = (e: React.PointerEvent) => {
    if (e.button !== 0) return;
    Object.assign(s.current, { held: true, coasting: false, velocity: 0, x: e.clientX, t: performance.now(), moved: 0 });
    cancelAnimationFrame(s.current.raf);
  };
  const move = (e: React.PointerEvent) => {
    const b = s.current;
    if (!b.held) return;
    const now = performance.now();
    const dx = e.clientX - b.x;
    b.moved += Math.abs(dx);
    if (b.moved > 6 && !e.currentTarget.hasPointerCapture(e.pointerId)) e.currentTarget.setPointerCapture(e.pointerId);
    const d = dx * 0.16;
    b.angle += d;
    b.velocity = b.velocity * 0.55 + (d / Math.max((now - b.t) / 1000, 0.008)) * 0.45;
    b.x = e.clientX;
    b.t = now;
    paint();
  };
  const up = () => {
    const b = s.current;
    if (!b.held) return;
    b.held = false;
    if (performance.now() - b.t > 90) b.velocity = 0;
    b.velocity = Math.max(-900, Math.min(900, b.velocity));
    b.target = Math.round(b.angle / step) * step;
    b.coasting = Math.abs(b.velocity) > 55 && !b.still;
    run();
  };

  const c = cases[front];
  return (
    <section className="cases" aria-labelledby="cases-title">
      <h2 id="cases-title">Find out what broke these ten campaigns</h2>
      <div className="drum-view" ref={view} onPointerDown={down} onPointerMove={move} onPointerUp={up} onPointerCancel={up} onLostPointerCapture={up}>
        <div className="drum" ref={drum} style={{ '--n': cases.length } as React.CSSProperties} aria-hidden="true">
          {cases.map((x, i) => (
            <div key={x.slug} className="drum-file" data-front={i === front} style={{ '--i': i } as React.CSSProperties}>
              <strong>{x.title}</strong>
              <span>{x.skill}</span>
              <em>{i + 1}</em>
            </div>
          ))}
        </div>
      </div>
      <div className="case-front">
        <div className="case-steps">
          <button type="button" className="round" onClick={() => go(-1)} aria-label="Previous case"><Chevron flip /></button>
          <button type="button" className="round" onClick={() => go(1)} aria-label="Next case"><Chevron /></button>
        </div>
        <p aria-live="polite"><span className="sr-only">{c.title}. </span>{c.symptom}</p>
        <Link href={`/sign-up?callbackUrl=/cases/${c.slug}`} className="btn btn-ink">Take this case</Link>
      </div>
    </section>
  );
}

function Chevron({ flip }: { flip?: boolean }) {
  return (
    <svg viewBox="0 0 20 20" width="20" height="20" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true" style={flip ? { transform: 'scaleX(-1)' } : undefined}>
      <path d="M7.5 4 13.5 10l-6 6" />
    </svg>
  );
}
