import type { Metadata } from 'next';
import { PublicHeader } from '@/components/shared/public-header';
import { DemoClient } from './demo-client';

export const metadata: Metadata = {
  title: 'Try a 7-day paid-ads simulation (free, no sign-up) | GrowthLab',
  description:
    'Run Meta-style ads for a fictional Indian fashion brand for 7 simulated days. See platform ROAS next to real profit after cash-on-delivery returns. Modelled, free, no account.',
};

export default function DemoPage() {
  return (
    <div className="min-h-screen bg-surface-0 text-text-primary">
      <PublicHeader />
      <main className="max-w-3xl mx-auto px-4 sm:px-6 py-8">
        <DemoClient />
      </main>
    </div>
  );
}
