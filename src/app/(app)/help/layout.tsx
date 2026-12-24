import type { Metadata } from 'next';

export const metadata: Metadata = { title: 'What the numbers mean | GrowthLab' };

export default function Layout({ children }: { children: React.ReactNode }) {
  return children;
}
