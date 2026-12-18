import { NextResponse } from 'next/server';
import { requireAuthUser } from '@/server/permissions';
import { startOrResumeAttempt } from '@/server/case-service';
import { errorResponse } from '@/server/http-errors';

/** Start a new attempt, or resume the open one. */
export async function POST(
  request: Request,
  { params }: { params: Promise<{ slug: string }> },
) {
  try {
    const user = await requireAuthUser();
    const { slug } = await params;
    return NextResponse.json(await startOrResumeAttempt(user.id, slug));
  } catch (error) {
    return errorResponse(error, 'Error starting case attempt');
  }
}
