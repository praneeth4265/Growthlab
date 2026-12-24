'use client';

import dynamic from 'next/dynamic';
import Link from 'next/link';
import { useCallback, useEffect, useMemo, useRef, useState, useSyncExternalStore } from 'react';
import { Kinetic } from '@/components/art/kinetic';
import Antigravity from './antigravity';
import type { ParcelHandle } from './parcel-scene';
import type { ParcelPrint } from './parcel-textures';

const ParcelScene = dynamic(() => import('./parcel-scene'), { ssr: false });

const PEOPLE: Array<[string, string, ParcelPrint['payment']]> = [
  ['Meera', 'Pune', 'COD'], ['Arjun', 'Kochi', 'Prepaid'], ['Farah', 'Lucknow', 'COD'],
  ['Divya', 'Chennai', 'Prepaid'], ['Rohit', 'Indore', 'COD'], ['Sneha', 'Guwahati', 'Prepaid'],
  ['Imran', 'Bhopal', 'COD'], ['Kavya', 'Mysuru', 'Prepaid'], ['Harleen', 'Ludhiana', 'Prepaid'],
];
const COD_ONES = PEOPLE.flatMap(([, , pay], i) => (pay === 'COD' ? [i] : []));

/** Dots that show on the red ground: bottle green, haldi, pale vermilion. */
const FIELD = ['#0C3B2C', '#FFD200', '#FFC9B5'];

function useMedia(query: string) {
  return useSyncExternalStore(
    cb => { const m = window.matchMedia(query); m.addEventListener('change', cb); return () => m.removeEventListener('change', cb); },
    () => window.matchMedia(query).matches,
    () => false,
  );
}

function canUseWebgl(): boolean {
  try {
    const c = document.createElement('canvas');
    return Boolean(c.getContext('webgl2'));
  } catch {
    return false;
  }
}

export function Hero({ brand, price, returnCost, need }: { brand: string; price: string; returnCost: string; need: string }) {
  const still = useMedia('(prefers-reduced-motion: reduce)');
  const small = useMedia('(max-width: 56rem)');
  const stage = useRef<HTMLDivElement>(null);
  const handle = useRef<ParcelHandle | null>(null);
  const [setup, setSetup] = useState<{ returned: number; font: string } | null>(null);
  const [ready, setReady] = useState(false);
  const [active, setActive] = useState(true);
  const [focused, setFocused] = useState<number | null>(null);
  const [backs, setBacks] = useState<ReadonlySet<number>>(new Set());
  const [last, setLast] = useState<number | null>(null);

  // The scene loads after the page is readable, and only where it can run.
  useEffect(() => {
    if (!canUseWebgl()) return;
    let stop = false;
    const font = getComputedStyle(document.body).getPropertyValue('--font-anek').trim() || 'sans-serif';
    const start = () => void document.fonts.load(`700 40px ${font}`).catch(() => []).then(() => {
      if (!stop) setSetup({ returned: COD_ONES[Math.floor(Math.random() * COD_ONES.length)], font });
    });
    const idle = window.requestIdleCallback ? window.requestIdleCallback(start, { timeout: 900 }) : window.setTimeout(start, 200);
    return () => { stop = true; if (window.cancelIdleCallback) window.cancelIdleCallback(idle); else clearTimeout(idle); };
  }, []);

  useEffect(() => {
    const el = stage.current;
    if (!el) return;
    const io = new IntersectionObserver(([e]) => setActive(e.isIntersecting), { rootMargin: '80px' });
    io.observe(el);
    return () => io.disconnect();
  }, []);

  const returned = setup?.returned ?? 4;
  const prints = useMemo<ParcelPrint[]>(
    () => PEOPLE.map(([to, city, payment], i) => ({ to, city, payment, returned: i === returned, price, returnCost, brand })),
    [returned, price, returnCost, brand],
  );

  const onTurn = (i: number, back: boolean) => {
    setBacks(prev => { const next = new Set(prev); if (back) next.add(i); else next.delete(i); return next; });
    setLast(back ? i : null);
  };
  const onHandle = useCallback((h: ParcelHandle | null) => { handle.current = h; setReady(h !== null); }, []);
  const onCell = useCallback((w: number, h: number) => {
    stage.current?.style.setProperty('--cell-w', `${w}px`);
    stage.current?.style.setProperty('--cell-h', `${h}px`);
  }, []);
  const press = (i: number) => {
    if (handle.current) handle.current.push(i);
    else onTurn(i, !backs.has(i));
  };

  const found = backs.has(returned);
  const message = found
    ? `Found it. ${PEOPLE[returned][0]} paid nothing, the brand lost ${returnCost}, and the ads dashboard still counts a sale.`
    : last !== null
      ? `${PEOPLE[last][0]}’s was delivered. Keep looking.`
      : 'One of these nine came back. Flick them to find it.';

  return (
    <section className="hero" aria-labelledby="hero-title">
      <Antigravity
        className="hero-field" colors={FIELD} colorMode="flow" count={1000} magnetRadius={18} ringRadius={16}
        particleSize={small ? 2 : 1} autoAnimate clickRipple
      />
      <div className="hero-copy">
        <Kinetic as="h1" id="hero-title" lines={['2× ROAS.', 'Still losing', 'money.']} />
        <p className="hero-lede">{brand} needs {need} to break even, because parcels like these come back. Learn to catch it before your first client does.</p>
        <div className="actions">
          <Link href="/demo" className="btn btn-label">Run your first day</Link>
          <Link href="/scenarios" className="link">See the 12 campaigns</Link>
        </div>
        <p className="hero-free">Free, and no sign-up to start. For people 18 and over.</p>
      </div>
      <div className="hero-stage" ref={stage}>
        {setup && (
          <div className="hero-canvas" data-ready={ready}>
            <ParcelScene
              prints={prints} font={setup.font} still={still} focused={focused} active={active}
              onTurn={onTurn} onHandle={onHandle} onCell={onCell}
            />
          </div>
        )}
        {/* Real buttons: keyboard control over the scene, and the whole game where 3D cannot run. */}
        <div className="parcel-buttons" data-over={ready}>
          {PEOPLE.map(([to, city], i) => (
            <button
              key={to} type="button" aria-pressed={backs.has(i)} aria-label={`Turn the parcel for ${to}, ${city}`}
              onClick={() => press(i)} onFocus={() => setFocused(i)} onBlur={() => setFocused(null)}
              data-returned={backs.has(i) && i === returned}
            >
              <span>{backs.has(i) ? (i === returned ? 'Came back' : 'Delivered') : to}</span>
            </button>
          ))}
        </div>
      </div>
      <p className="hero-status" role="status" data-found={found}>{message}</p>
    </section>
  );
}
