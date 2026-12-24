import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { CASES } from '@/domain/cases/catalogue';

type Props = { params: Promise<{ slug: string }>; children: React.ReactNode };

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { slug } = await params;
  return { title: `${CASES.find(c => c.slug === slug)?.title ?? 'Case'} | GrowthLab` };
}

export default async function CaseLayout({ params, children }: Props) {
  const { slug } = await params;
  if (!CASES.some(c => c.slug === slug)) notFound();
  return children;
}
