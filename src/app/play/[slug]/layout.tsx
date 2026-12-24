import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { cache } from 'react';
import { getScenarioPreview } from '@/server/scenario-service';

type Props = { params: Promise<{ slug: string }>; children: React.ReactNode };
const brief = cache(getScenarioPreview);

/** People send these links to each other, so the preview names the campaign. */
export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const b = await brief((await params).slug);
  return b ? { title: `${b.title} | GrowthLab`, description: b.summary } : { title: 'Campaign | GrowthLab' };
}

export default async function PlayLayout({ params, children }: Props) {
  if (!(await brief((await params).slug))) notFound();
  return children;
}
