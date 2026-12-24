/**
 * Absolute base for share images and links: NEXT_PUBLIC_APP_URL in production
 * (for example https://your-domain), the Vercel production URL if set, else localhost.
 */
export const siteUrl =
  process.env.NEXT_PUBLIC_APP_URL
  ?? (process.env.VERCEL_PROJECT_PRODUCTION_URL ? `https://${process.env.VERCEL_PROJECT_PRODUCTION_URL}` : 'http://localhost:3000');
