import type { Metadata } from 'next';

export const metadata: Metadata = { title: 'Admin | GrowthLab' };

export default function Layout({ children }: { children: React.ReactNode }) {
  return children;
}
