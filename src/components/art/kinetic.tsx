'use client';

import { useEffect, useRef } from 'react';

interface Props { lines: string[]; as?: 'h1' | 'h2'; id?: string; className?: string }

/**
 * A heading whose letters swell under the pointer and give way to each other.
 * Anek is a variable font, so this moves real weight and width, not a picture.
 */
export function Kinetic({ lines, as: Tag = 'h2', id, className }: Props) {
  const ref = useRef<HTMLHeadingElement>(null);
  useEffect(() => {
    const el = ref.current;
    if (!el || window.matchMedia('(prefers-reduced-motion: reduce), (hover: none)').matches) return;
    const letters = [...el.querySelectorAll<HTMLElement>('[data-l]')].map(node => ({ node, x: 0, y: 0, now: 0, v: 0 }));
    let raf = 0;
    let pointer: { x: number; y: number } | null = null;
    let reach = 120;
    const measure = () => {
      reach = parseFloat(getComputedStyle(el).fontSize) * 1.5;
      for (const l of letters) { const r = l.node.getBoundingClientRect(); l.x = r.left + r.width / 2; l.y = r.top + r.height / 2; }
    };
    let last = 0;
    const tick = (t: number) => {
      const dt = Math.min((t - last) / 1000, 1 / 30);
      last = t;
      let busy = false;
      for (const l of letters) {
        const want = pointer ? Math.max(0, 1 - Math.hypot(l.x - pointer.x, (l.y - pointer.y) * 0.9) / reach) ** 1.4 : 0;
        l.v += ((want - l.now) * 190 - l.v * 17) * dt;
        l.now += l.v * dt;
        if (Math.abs(l.v) > 0.004 || Math.abs(want - l.now) > 0.002) busy = true;
        const calm = pointer ? -7 : 0; // the rest squeeze up to make room
        l.node.style.fontStretch = `${(108 + calm * (1 - l.now) + 17 * l.now).toFixed(1)}%`;
        l.node.style.fontWeight = String(Math.round(700 + 100 * l.now));
        l.node.style.transform = `translateY(${(-0.075 * l.now).toFixed(4)}em)`;
        l.node.style.setProperty('--near', Math.max(0, l.now).toFixed(3));
      }
      if (busy || pointer) raf = requestAnimationFrame(tick);
      else { raf = 0; for (const l of letters) l.node.removeAttribute('style'); }
    };
    const go = () => { if (!raf) { last = performance.now(); raf = requestAnimationFrame(tick); } };
    const enter = () => { measure(); };
    const move = (e: PointerEvent) => { pointer = { x: e.clientX, y: e.clientY }; go(); };
    const leave = () => { pointer = null; go(); };
    el.addEventListener('pointerenter', enter);
    el.addEventListener('pointermove', move);
    el.addEventListener('pointerleave', leave);
    return () => { cancelAnimationFrame(raf); el.removeEventListener('pointerenter', enter); el.removeEventListener('pointermove', move); el.removeEventListener('pointerleave', leave); };
  }, []);
  return (
    <Tag ref={ref} id={id} className={`kinetic${className ? ` ${className}` : ''}`} aria-label={lines.join(' ')}>
      {lines.map(line => (
        <span key={line} aria-hidden="true" data-line>
          {line.split(' ').map((word, w) => (
            <span key={w} data-word>{[...word].map((ch, i) => <span key={i} data-l>{ch}</span>)}</span>
          ))}
        </span>
      ))}
    </Tag>
  );
}
