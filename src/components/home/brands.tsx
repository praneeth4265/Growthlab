'use client';

import Link from 'next/link';
import { useState } from 'react';
import { Art, campaignArt } from '@/components/art/art';
import { Kinetic } from '@/components/art/kinetic';

export interface HomeBrand { key: 'FASHION' | 'BEAUTY' | 'NUTRACEUTICALS'; name: string; product: string; price: string; briefs: Array<{ slug: string; label: string; situation: string }> }

/** Three brands, four situations each. Pointing at a situation changes the picture. */
export function Brands({ brands }: { brands: HomeBrand[] }) {
  return (
    <section className="brands" aria-labelledby="brands-title">
      <Kinetic id="brands-title" lines={['Three brands need', 'someone to run their ads']} />
      <div className="brand-list">{brands.map((b, i) => <Brand key={b.key} brand={b} start={[0, 2, 3][i]} />)}</div>
    </section>
  );
}

function Brand({ brand: b, start }: { brand: HomeBrand; start: number }) {
  const [at, setAt] = useState(start);
  return (
    <article>
      <div className="brand-art">
        {b.briefs.map((x, i) => <div key={x.slug} data-on={i === at}><Art name={campaignArt(b.key, x.situation)} sizes="(max-width: 56rem) 92vw, 30vw" /></div>)}
      </div>
      <h3>{b.name}</h3>
      <p>{b.product.charAt(0).toUpperCase() + b.product.slice(1)} at {b.price}</p>
      <ul>{b.briefs.map((x, i) => <li key={x.slug}><Link href={`/play/${x.slug}`} data-on={i === at} onPointerEnter={() => setAt(i)} onFocus={() => setAt(i)}>{x.label}</Link></li>)}</ul>
    </article>
  );
}
