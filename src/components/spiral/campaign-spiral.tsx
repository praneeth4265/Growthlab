'use client';

import dynamic from 'next/dynamic';
import { useRouter } from 'next/navigation';
import { useCallback, useEffect, useRef, useState } from 'react';
import { useSceneReady, useReducedMotion } from './use-scene';

const SpiralScene = dynamic(() => import('./spiral-scene'), { ssr: false });

export interface CampaignChoice {
  slug: string;
  brand: string;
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

const inr = (n: number) => `${n < 0 ? '−' : ''}₹${Math.abs(Math.round(n)).toLocaleString('en-IN')}`;

/** Twelve campaigns on a parcel chute. Scrolling turns it; whichever is in front can be started. */
export function CampaignSpiral({ items }: { items: CampaignChoice[] }) {
  const router = useRouter();
  const track = useRef<HTMLElement>(null);
  const still = useReducedMotion();
  const { font, unsupported } = useSceneReady();
  const flat = still || unsupported;
  const [front, setFront] = useState(0);
  const [active, setActive] = useState(true);
  const [bests, setBests] = useState<Record<string, Best>>({});
  const [starting, setStarting] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    fetch('/api/progress').then(r => (r.ok ? r.json() : null)).then(d => d && setBests(d.personalBests)).catch(() => undefined);
  }, []);

  useEffect(() => {
    const el = track.current;
    if (!el) return;
    const io = new IntersectionObserver(([e]) => setActive(e.isIntersecting));
    io.observe(el);
    return () => io.disconnect();
  }, []);

  const go = useCallback((i: number) => {
    const el = track.current;
    if (flat || !el) return setFront(i);
    const top = window.scrollY + el.getBoundingClientRect().top;
    window.scrollTo({ top: top + (i / (items.length - 1)) * (el.offsetHeight - window.innerHeight), behavior: 'smooth' });
  }, [flat, items.length]);

  const start = async (c: CampaignChoice) => {
    setStarting(true);
    setError('');
    try {
      const res = await fetch('/api/campaigns', {
        method: 'POST', headers: { 'Content-Type': 'application/json' },
        // Industry, length and budget are placeholders: the brief's own values are used.
        body: JSON.stringify({ scenarioSlug: c.slug, title: c.fullTitle, industry: 'FASHION', durationDays: 14, totalBudget: 140000 }),
      });
      if (res.status === 401) return router.push(`/sign-up?callbackUrl=${encodeURIComponent('/scenarios')}`);
      const data = await res.json();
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
  const groups = [...new Set(items.map(i => i.brand))];
  return (
    <section ref={track} className="spiral" data-flat={flat} style={{ '--n': items.length } as React.CSSProperties} aria-labelledby="spiral-title">
      <div className="spiral-stage">
        {font && !unsupported && (
          <div className="spiral-canvas">
            <SpiralScene items={items} font={font} track={track} fixed={flat ? front : null} active={active} onFront={setFront} onPick={go} />
          </div>
        )}
        <div className="spiral-side">
          <h1 id="spiral-title" className="sr-only">Pick a campaign to run</h1>
          <div className="spiral-pick" aria-live="polite">
            <p className="spiral-brand">{c.brand}</p>
            <h2>{c.title}</h2>
            <p className="spiral-summary">{c.summary}</p>
            <dl>
              <div><dt>Budget</dt><dd>{c.budget}</dd></div>
              <div><dt>Breaks even at</dt><dd>{c.need}</dd></div>
              <div><dt>Level</dt><dd>{c.difficulty}</dd></div>
            </dl>
            <p className="spiral-best">
              {best ? <>Your best in {best.runs} run{best.runs === 1 ? '' : 's'}: <strong>{inr(best.bestProfit)}</strong> after ads. Beat it.</> : `14 days. The usual shortcut says ${c.shortcut}, which leaves out returns and GST.`}
            </p>
          </div>
          <button type="button" className="btn btn-ink" disabled={starting} onClick={() => void start(c)}>{starting ? 'Starting…' : 'Run this campaign'}</button>
          {error && <p role="alert" className="spiral-error">{error}</p>}
          <nav className="spiral-index" aria-label="All campaigns">
            {groups.map(brand => (
              <div key={brand}>
                <h3>{brand}</h3>
                <ol>
                  {items.map((it, i) => it.brand === brand && (
                    <li key={it.slug}><button type="button" aria-current={i === front} aria-label={`${it.brand}: ${it.title}`} onClick={() => go(i)}>{i + 1}</button></li>
                  ))}
                </ol>
              </div>
            ))}
          </nav>
        </div>
      </div>
    </section>
  );
}
