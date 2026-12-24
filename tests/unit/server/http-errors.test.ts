import { describe, expect, it } from 'vitest';
import { errorResponse, readJson } from '../../../src/server/http-errors';

const post = (body: string) => new Request('http://x.test', { method: 'POST', body });

describe('readJson', () => {
  it('reads JSON', async () => expect(await readJson(post('{"a":1}'))).toEqual({ a: 1 }));
  it('turns broken or empty bodies into a 400, not a server error', async () => {
    for (const body of ['', '{"a":']) {
      const error = await readJson(post(body)).catch(e => e);
      expect(errorResponse(error, 'test').status).toBe(400);
    }
  });
});
