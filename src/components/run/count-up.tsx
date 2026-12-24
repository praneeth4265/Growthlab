'use client';

import { useEffect, useRef, useState } from 'react';

const LENGTH = 500;

/** A figure that runs to its new value. Screen readers get only the final one. */
export function CountUp({ value, from, wait = 0, show }: { value: number; /** Where the first count starts; without it the first value simply appears. */ from?: number; wait?: number; show: (n: number) => string }) {
  const [now, setNow] = useState(from ?? value);
  const last = useRef(from ?? value);
  const delay = useRef(wait);
  useEffect(() => { delay.current = wait; }, [wait]);
  useEffect(() => {
    const start = last.current;
    if (start === value) return;
    const still = matchMedia('(prefers-reduced-motion: reduce)').matches;
    const t0 = performance.now() + (still ? 0 : delay.current);
    let frame = requestAnimationFrame(function step(t) {
      const p = still ? 1 : Math.min(Math.max((t - t0) / LENGTH, 0), 1);
      const at = p === 1 ? value : start + (value - start) * (1 - (1 - p) ** 3);
      last.current = at;
      setNow(at);
      if (p < 1) frame = requestAnimationFrame(step);
    });
    return () => cancelAnimationFrame(frame);
  }, [value]);
  return <><span aria-hidden="true" data-count>{show(now)}</span><span className="sr-only">{show(value)}</span></>;
}
