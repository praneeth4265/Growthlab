import { describe, it, expect } from 'vitest';
import { BATCH_CODE, INVITE_CODE, randomCode } from '../../../src/lib/codes';

describe('batch codes', () => {
  it('use only unambiguous characters', () => {
    for (let i = 0; i < 200; i++) expect(randomCode(6)).toMatch(BATCH_CODE);
    expect('ABC1O0').not.toMatch(BATCH_CODE);
    expect(randomCode(8)).toMatch(INVITE_CODE);
  });
});
