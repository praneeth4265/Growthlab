'use client';

import Link from 'next/link';
import { Basket, Rail, Sieve } from '@lucasmarkes/hairline/react';

export interface HomeBrand { key: 'FASHION' | 'BEAUTY' | 'NUTRACEUTICALS'; name: string; product: string; price: string; briefs: Array<{ slug: string; label: string }> }

/** What each brand works with: hangers, a shopping basket, and the sieves powder goes through. */
const FIGURES = { FASHION: Rail, BEAUTY: Basket, NUTRACEUTICALS: Sieve } as const;
const LABELS = {
  FASHION: 'Line drawing of a garment rail; the hangers sway away from the pointer.',
  BEAUTY: 'Line drawing of a shopping basket that tilts towards the pointer.',
  NUTRACEUTICALS: 'Line drawing of stacked sieves; one lifts under the pointer.',
} as const;

export function Brands({ brands }: { brands: HomeBrand[] }) {
  return (
    <section className="brands" aria-labelledby="brands-title">
      <h2 id="brands-title">Three brands need someone to run their ads</h2>
      <div className="brand-list">
        {brands.map(b => {
          const Figure = FIGURES[b.key];
          return (
            <article key={b.key}>
              <Figure intensity={0.8} label={LABELS[b.key]} theme="light" />
              <h3>{b.name}</h3>
              <p>Sells {b.product} at {b.price}</p>
              <ul>{b.briefs.map(x => <li key={x.slug}><Link href={`/play/${x.slug}`}>{x.label}</Link></li>)}</ul>
            </article>
          );
        })}
      </div>
    </section>
  );
}
