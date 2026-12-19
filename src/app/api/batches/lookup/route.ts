import { NextResponse } from 'next/server';
import { errorResponse } from '@/server/http-errors';
import { lookupBatch } from '@/server/batch-service';
import { enforceRateLimit } from '@/server/rate-limit';
import { ipKey, requestContext } from '@/server/request-context';

/** Public: the batch name behind a join code. Rate-limited so codes cannot be guessed in bulk. */
export async function GET(request: Request) {
  try {
    await enforceRateLimit(`batch-lookup:${ipKey(requestContext(request.headers).ip)}`, 30, 60 * 60);
    const code = new URL(request.url).searchParams.get('code') ?? '';
    const batch = await lookupBatch(code);
    if (!batch) return NextResponse.json({ error: 'No batch has this code.' }, { status: 404 });
    return NextResponse.json(batch);
  } catch (error) {
    return errorResponse(error, 'Error looking up batch');
  }
}
