import { expect, it } from 'vitest';
import { guestMayPlay } from '../../src/domain/retention/guest';

it('lets a guest play any two, and come back to both', () => {
  expect(guestMayPlay([], 'a')).toBe(true);
  expect(guestMayPlay(['a', 'a', 'a'], 'b')).toBe(true); // replays of one campaign use one place
  expect(guestMayPlay(['a', 'b'], 'c')).toBe(false);
  expect(guestMayPlay(['a', 'b'], 'a')).toBe(true);
});
