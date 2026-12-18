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
    <div className="min-h-screen bg-surface-0 text-text-primary">
      <PublicHeader />
      <main className="max-w-6xl mx-auto px-4 sm:px-6 py-8 space-y-6">
        <div>
          <h1 className="text-2xl sm:text-3xl font-extrabold">What ROAS do you really need?</h1>
          <p className="text-sm text-text-secondary mt-2 max-w-2xl">
            A ROAS that looks healthy can still lose money once GST, cash-on-delivery returns, shipping and payment fees are counted.
            Enter your numbers or start from a category. Nothing you type leaves this page except through the link you choose to share.
          </p>
        </div>
        <Suspense fallback={<p className="text-xs text-text-tertiary">Loading the planner…</p>}>
          <PlannerClient />
        </Suspense>
      </main>
    </div>
  );
}
