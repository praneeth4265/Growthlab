import { describe, expect, it } from 'vitest';
import { passwordMark, refreshToken } from '../../../src/server/session-guard';

const account = { role: 'USER', isAdult: true, password: 'hash-1' };
const token = { id: 'u1', role: 'USER', isAdult: true, pw: passwordMark('hash-1') };

describe('refreshToken', () => {
  it('keeps a good session', () => expect(refreshToken(token, account)).toEqual(token));
  it('ends it when the account is gone', () => expect(refreshToken(token, null)).toBeNull());
  it('ends it when the password was changed, or removed by a Google sign-in', () => {
    expect(refreshToken(token, { ...account, password: 'hash-2' })).toBeNull();
    expect(refreshToken(token, { ...account, password: null })).toBeNull();
  });
  it('takes the role and age from the account, never from the cookie', () => {
    expect(refreshToken({ ...token, role: 'ADMIN' }, account)?.role).toBe('USER');
    expect(refreshToken(token, { ...account, isAdult: false })?.isAdult).toBe(false);
  });
  it('keeps cookies from before the mark existed', () => {
    expect(refreshToken({ id: 'u1', role: 'USER', isAdult: true }, account)).not.toBeNull();
  });
  it('does not contain the password hash', () => expect(passwordMark('hash-1')).not.toContain('hash'));
});
