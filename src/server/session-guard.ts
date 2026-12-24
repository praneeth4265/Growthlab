import { createHash } from 'crypto';

export interface SessionAccount { role: string; isAdult: boolean; password: string | null }

/** Changes whenever the password does, without giving anything away about it. */
export function passwordMark(password: string | null): string {
  return createHash('sha256').update(`session:${password ?? ''}`).digest('base64url').slice(0, 16);
}

/**
 * Check a signed-in cookie against the account as it is now. Null ends the
 * session: the account is gone, or its password was changed or removed since.
 * Cookies from before the mark existed carry no `pw` and are let through.
 */
export function refreshToken<T extends Record<string, unknown>>(token: T, account: SessionAccount | null): T | null {
  if (!account) return null;
  if (token.pw !== undefined && token.pw !== passwordMark(account.password)) return null;
  return { ...token, role: account.role, isAdult: account.isAdult };
}
