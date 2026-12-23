import { NextResponse } from 'next/server';
import { enforceRateLimit } from '@/server/rate-limit';
import { requireAuthUser } from '@/server/permissions';
import { assertMayPlayCase } from '@/server/guest-service';
import { startOrResumeAttempt } from '@/server/case-service';
import { errorResponse } from '@/server/http-errors';

/** Start a new attempt, or resume the open one. */
export async function POST(
  request: Request,
  { params }: { params: Promise<{ slug: string }> },
) {
  try {
    const user = await requireAuthUser();
    await enforceRateLimit(`case-attempt:${user.id}`, 60, 3600);
    const { slug } = await params;
    await assertMayPlayCase(user, slug);
    return NextResponse.json(await startOrResumeAttempt(user.id, slug));
  } catch (error) {
    return errorResponse(error, 'Error starting case attempt');
  }
}
