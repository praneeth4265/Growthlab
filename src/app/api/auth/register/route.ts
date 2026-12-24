import { NextResponse } from 'next/server';
import { errorResponse, readJson, ServiceError } from '@/server/http-errors';
import { registerWithPassword } from '@/server/account-service';
import { getAuthUser } from '@/server/permissions';
import { enforceRateLimit } from '@/server/rate-limit';
import { ipKey, requestContext } from '@/server/request-context';
import { verifyTurnstile } from '@/server/turnstile';

export async function POST(request: Request) {
  try {
    const ctx = requestContext(request.headers);
    // A classroom shares one address, so this only stops bulk sign-ups.
    await enforceRateLimit(`register:${ipKey(ctx.ip)}`, 40, 60 * 60);
    const body = (await readJson(request)) as { turnstileToken?: string };
    if (!(await verifyTurnstile(body?.turnstileToken, ctx.ip))) {
      throw new ServiceError('BOT_CHECK_FAILED', 400, 'The security check did not pass. Please try again.');
    }
    const current = await getAuthUser();
    const result = await registerWithPassword(body, ctx, current?.role === 'GUEST' ? current.id : undefined);
    return NextResponse.json(result, { status: 201 });
  } catch (error) {
    return errorResponse(error, 'Registration error');
  }
}
