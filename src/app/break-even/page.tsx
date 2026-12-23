import type { Metadata } from 'next';
import { Suspense } from 'react';
import { PublicHeader } from '@/components/shared/public-header';
import { PlannerClient } from './planner-client';

export const metadata: Metadata = {
  title: 'True break-even ROAS calculator for Indian D2C | GrowthLab',
  description:
    'Work out the ROAS you really need after GST, cash-on-delivery returns, shipping and payment fees. Free, no sign-up. Modelled from public benchmarks.',
};

export default function BreakEvenPage() {
  return (
    <div className="ui frame">
      <PublicHeader />
      <main>
        <Suspense fallback={<p className="run-wait">Opening the planner…</p>}>
          <PlannerClient />
        </Suspense>
      </main>
    </div>
  );
}
