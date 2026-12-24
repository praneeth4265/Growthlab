/**
 * The page to go to after signing in: the `callbackUrl` query parameter when
 * it is a same-site path, otherwise the dashboard. Rejects anything a browser
 * could read as another site ("//evil.example", "/\evil.example") and control
 * characters, which browsers drop: "/<tab>/evil.example" becomes "//evil.example".
 */
export function safeCallbackPath(search: string, fallback = '/dashboard'): string {
  const value = new URLSearchParams(search).get('callbackUrl');
  if (!value || !/^\/(?![/\\])[^\\\u0000-\u001f\u007f]*$/.test(value)) return fallback;
  const base = 'https://same-site.invalid';
  try {
    return new URL(value, base).origin === base ? value : fallback;
  } catch {
    return fallback;
  }
}
