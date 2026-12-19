import { describe, it, expect } from 'vitest';
import { unsubscribeToken, verifyUnsubscribeToken } from '../../../src/server/email/unsubscribe-token';

describe('unsubscribe token', () => {
  it('verifies only for the same user and secret', () => {
    const t = unsubscribeToken('user-1', 'secret-a');
    expect(verifyUnsubscribeToken('user-1', t, 'secret-a')).toBe(true);
    expect(verifyUnsubscribeToken('user-2', t, 'secret-a')).toBe(false);
    expect(verifyUnsubscribeToken('user-1', t, 'secret-b')).toBe(false);
    expect(verifyUnsubscribeToken('user-1', 'short', 'secret-a')).toBe(false);
    expect(verifyUnsubscribeToken('user-1', t, '')).toBe(false);
  });
});
