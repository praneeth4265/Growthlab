import type { MetadataRoute } from 'next';
import { BRIEFS } from '@/domain/briefs/catalogue';
import { siteUrl } from '@/lib/site-url';

export default function sitemap(): MetadataRoute.Sitemap {
  return ['/', '/demo', '/break-even', '/methodology', '/about', '/privacy', '/scenarios', ...BRIEFS.map(b => `/play/${b.slug}`)]
    .map(path => ({ url: new URL(path, siteUrl).href }));
}
