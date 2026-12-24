import { describe, expect, it } from 'vitest';
import { passwordProblem } from '../../../src/lib/password';

describe('passwordProblem', () => {
  it('accepts an ordinary password', () => {
    expect(passwordProblem('blue-tiffin-42')).toBeNull();
    expect(passwordProblem('x'.repeat(35) + 'yz' + 'ab'.repeat(17))).toBeNull(); // 71 bytes
  });
  it('rejects short, common and repeated ones', () => {
    for (const p of ['short1', 'password', 'Password123', '12345678', 'aaaaaaaaaa', 'abababababab']) expect(passwordProblem(p), p).not.toBeNull();
  });
  it('rejects what bcrypt would cut: more than 72 bytes, not characters', () => {
    expect(passwordProblem('abc'.repeat(24))).toBeNull(); // 72 bytes
    expect(passwordProblem('abc'.repeat(24) + 'd')).toMatch(/too long/);
    expect(passwordProblem('₹ab'.repeat(15))).toMatch(/too long/); // 45 characters, 75 bytes
  });
  it('rejects the email or its first part', () => {
    expect(passwordProblem('meera.shah@x.in', 'Meera.Shah@x.in')).not.toBeNull();
    expect(passwordProblem('meera.shah', 'meera.shah@x.in')).not.toBeNull();
  });
});
