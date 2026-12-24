import { NextResponse } from 'next/server';
import { errorResponse, readJson } from '@/server/http-errors';
import { getAuthUser } from '@/server/permissions';
import { recordConsent } from '@/server/account-service';
import { enforceRateLimit } from '@/server/rate-limit';
import { ipKey, requestContext } from '@/server/request-context';

/** Record a consent choice. The browser has already saved it in the consent cookie. */
export async function POST(request: Request) {
  try {
    const ctx = requestContext(request.headers);
    await enforceRateLimit(`consent:${ipKey(ctx.ip)}`, 30, 60);
    const user = await getAuthUser();
    await recordConsent(user?.id ?? null, await readJson(request), ctx);
    return NextResponse.json({ ok: true });
  } catch (error) {
    return errorResponse(error, 'Error recording consent');
  }
}
