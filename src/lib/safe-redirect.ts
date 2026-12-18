/**
 * The page to go to after signing in: the `callbackUrl` query parameter when
 * it is a same-site path, otherwise the dashboard. Rejects absolute URLs and
 * protocol-relative paths ("//evil.example") to prevent open redirects.
 */
export function safeCallbackPath(search: string, fallback = '/dashboard'): string {
  const value = new URLSearchParams(search).get('callbackUrl');
  if (!value) return fallback;
  if (!value.startsWith('/') || value.startsWith('//') || value.includes('\\')) return fallback;
  return value;
}
