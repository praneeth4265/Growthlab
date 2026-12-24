import type { MetadataRoute } from 'next';
import { siteUrl } from '@/lib/site-url';

/** Pages behind a sign-in have nothing to index. Shared runs are left out here (link previews need to read them) and marked noindex on the page. */
export default function robots(): MetadataRoute.Robots {
  return {
    rules: { userAgent: '*', allow: '/', disallow: ['/api/', '/admin/', '/campaigns', '/dashboard', '/settings', '/batches', '/confirm-age', '/unsubscribe'] },
    sitemap: new URL('/sitemap.xml', siteUrl).href,
  };
}
