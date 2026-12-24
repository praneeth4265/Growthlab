'use client';

import Link from 'next/link';
import { useEffect, useRef, useState } from 'react';
import type { BillBrand } from './bill-data';

const PARTS = [['returns', 'Parcels that came back'], ['gst', 'GST'], ['goods', 'Product and box'], ['fees', 'Shipping and fees'], ['left', 'Left to pay for ads']] as const;
const inr = (n: number) => `₹${Math.round(n).toLocaleString('en-IN')}`;

/** Follows a value with a little inertia, so figures roll instead of jumping. */
function useRolling(value: number) {
  const [shown, setShown] = useState(value);
  const at = useRef(value);
  useEffect(() => {
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) { at.current = value; }
    let raf = 0;
    const tick = () => {
      at.current += (value - at.current) * 0.18;
      if (Math.abs(value - at.current) < Math.abs(value) * 0.0008) at.current = value;
      setShown(at.current);
      if (at.current !== value) raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [value]);
  return shown;
}

/** Where the price of one average order goes, from the same maths the simulator scores with. */
export function Bill({ brands }: { brands: BillBrand[] }) {
  const [key, setKey] = useState(brands[0].key);
  const [cod, setCod] = useState(brands[0].cod);
  const brand = brands.find(b => b.key === key)!;
  const row = brand.rows[cod];
  const r = { price: brand.price, left: row[4], need: row[5], naive: brand.naive, parts: PARTS.map(([k, l], i) => [k, l, row[i]] as const) };
  const left = useRolling(r.left);
  const need = useRolling(r.need);

  return (
    <section className="bill" aria-labelledby="bill-title">
      <h2 id="bill-title">
        {inr(r.price)} comes in, <span className="nowrap">{inr(left)} is left for ads</span>
      </h2>
      <div className="bill-bar" role="img" aria-label={r.parts.map(([, l, v]) => `${l} ${inr(v)}`).join(', ')}>
        {r.parts.map(([key, , v]) => <span key={key} data-part={key} style={{ '--share': v / r.price } as React.CSSProperties} />)}
      </div>
      <dl className="bill-lines">
        {r.parts.map(([key, label, v]) => (
          <div key={key} data-part={key}><dt>{label}</dt><dd>{inr(v)}</dd></div>
        ))}
      </dl>
      <div className="bill-controls">
        <fieldset className="pick">
          <legend>What are you selling?</legend>
          {brands.map(b => (
            <label key={b.key}>
              <input type="radio" name="bill-brand" checked={b.key === key} onChange={() => { setKey(b.key); setCod(b.cod); }} />
              <span>{b.label}</span>
            </label>
          ))}
        </fieldset>
        <label className="slider">
          <span>Orders paid in cash on delivery <output>{cod}%</output></span>
          <input type="range" aria-label="Orders paid in cash on delivery" min={0} max={100} step={1} value={cod} onChange={e => setCod(Number(e.target.value))}
            style={{ '--fill': `${cod}%` } as React.CSSProperties} />
        </label>
        <p className="bill-need">
          <strong>{need.toFixed(2)}×</strong>
          <span>is the ROAS you need to break even. The usual shortcut says {r.naive.toFixed(2)}×.</span>
        </p>
      </div>
      <p className="note">Modelled, seeded from public benchmarks. <Link href="/methodology">See the sources</Link> or <Link href="/break-even">use your own numbers</Link>.</p>
    </section>
  );
}
